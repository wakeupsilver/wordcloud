// MAKEY HOLIDAY — play/games/holiday-world-render.js
// The overworld's render pipeline (WORLD-DESIGN §7.1, §7.1b, §0B tiers): blue-hour lights, a sky-based PMREM
// environment, one soft shadow light that follows the camera target, Neutral tone mapping and an HDR composer
// (RenderPass → UnrealBloom (threshold 1.1) → "finish" (tilt-shift, vignette, grade, glitch, tint) → Output → SMAA/FXAA).
// Quality tiers: HIGH (2048² PCF-soft shadows, bloom at half res, SMAA, tilt-shift, pixel ratio ≤ 1.5),
// MID (1024² shadows every 2nd frame, bloom at quarter res, FXAA, ≤ 1.25), LOW (no composer, no shadow map, ratio 1).
// It takes over the stage's render call (S.setRender) and never touches anything the other games use.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

export { THREE };

const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1280, 720) },
    tilt: { value: 1.5 },            // max blur in px at the top/bottom bands (0 = off)
    vigDark: { value: 0.35 },
    vigTint: { value: new THREE.Color('#1a1450') },
    lift: { value: 0.06 },
    sat: { value: 1.08 },
    glitch: { value: 0 },            // 0..1 Glitch Cave
    time: { value: 0 },
    tint: { value: new THREE.Color('#ec1b31') },
    tintK: { value: 0 },             // 0..1 enter transition: the world tints to the game's bezel colour
    fade: { value: 0 },              // 0..1 to the tint colour (reduced-motion cross-fade, intro fade-in)
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 resolution; uniform float tilt, vigDark, lift, sat, glitch, time, tintK, fade;
    uniform vec3 vigTint, tint;
    varying vec2 vUv;
    vec3 tap(vec2 uv){ return texture2D(tDiffuse, uv).rgb; }
    void main(){
      vec2 uv = vUv;
      float b = 0.0;
      if (uv.y > 0.78) b = (uv.y - 0.78) / 0.22; else if (uv.y < 0.15) b = (0.15 - uv.y) / 0.15;
      b = clamp(b, 0.0, 1.0) * tilt / resolution.y;
      vec3 c;
      if (b > 0.0) {
        c = tap(uv) * 0.2;
        c += (tap(uv + vec2(0.0, b * 0.25)) + tap(uv - vec2(0.0, b * 0.25))) * 0.16;
        c += (tap(uv + vec2(0.0, b * 0.5)) + tap(uv - vec2(0.0, b * 0.5))) * 0.12;
        c += (tap(uv + vec2(0.0, b * 0.75)) + tap(uv - vec2(0.0, b * 0.75))) * 0.08;
        c += (tap(uv + vec2(0.0, b)) + tap(uv - vec2(0.0, b))) * 0.04;
      } else c = tap(uv);
      if (glitch > 0.0) {
        float off = 2.0 * glitch / resolution.x;
        c.r = mix(c.r, tap(uv + vec2(off, 0.0)).r, glitch);
        c.b = mix(c.b, tap(uv - vec2(off, 0.0)).b, glitch);
        float line = step(0.5, fract(uv.y * resolution.y / 4.0));
        c = mix(c, c * vec3(1.25, 0.55, 1.25) + vec3(0.25, 0.0, 0.25), glitch * 0.2 * line);
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);
      c += vigTint * lift * (1.0 - clamp(l, 0.0, 1.0)) * 0.5;
      vec2 d = (uv - 0.5) * vec2(1.1, 1.0);
      float v = smoothstep(0.28, 0.78, length(d));
      c = mix(c, c * vigTint * 2.2, v * vigDark);
      c = mix(c, c * 0.55 + tint * 0.6, tintK * 0.55);
      c = mix(c, tint, fade);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/**
 * @param S   the stage (createStage25d with { manualCamera, autoTier: false, antialias: false })
 * @param o   { tier: 'high'|'mid'|'low', locked: bool }
 */
export function createPipeline(S, o = {}) {
  const { renderer, scene, camera } = S;
  const win = S.view.ownerDocument.defaultView;
  let tier = o.tier || 'high';
  const locked = !!o.locked;
  const owned = [];
  const own = (x) => { owned.push(x); return x; };

  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = tier !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;

  // ── sky-ish background colour + fog (§7.1) ──
  scene.background = new THREE.Color('#0b1240');
  scene.fog = new THREE.Fog('#8a7fe0', 55, 170);
  camera.fov = 34; camera.near = 0.5; camera.far = 600; camera.updateProjectionMatrix();

  // ── lights: remove the stage's defaults, add the blue-hour rig ──
  const old = [];
  scene.traverse((x) => { if (x.isLight) old.push(x); });
  for (const l of old) l.removeFromParent();
  const hemi = new THREE.HemisphereLight('#c9d4ff', '#ffd6e4', 0.9);
  const key = new THREE.DirectionalLight('#e6ecff', 1.6);
  const KEYDIR = new THREE.Vector3(-0.45, 1, 0.55).normalize();
  key.castShadow = tier !== 'low';
  key.shadow.mapSize.set(tier === 'high' ? 2048 : 1024, tier === 'high' ? 2048 : 1024);
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  const sc = key.shadow.camera; sc.near = 1; sc.far = 160; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30;
  const rim = new THREE.DirectionalLight('#9fe0ff', 1.1);
  rim.position.set(0.2, 0.6, -1).multiplyScalar(50);
  scene.add(hemi, key, key.target, rim);

  // ── environment: a tiny blue-hour scene rendered into a PMREM (no RoomEnvironment) ──
  {
    const envScene = new THREE.Scene();
    const g = new THREE.SphereGeometry(50, 24, 12);
    const col = []; const p = g.attributes.position; const c = new THREE.Color();
    const stops = [[1, '#0b1240'], [0.45, '#2b2f86'], [0.2, '#7b6fe0'], [0.0, '#ffb3c9'], [-1, '#c9b8f0']];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50;
      let k = 0; while (k < stops.length - 2 && y < stops[k + 1][0]) k++;
      const [y0, c0] = stops[k], [y1, c1] = stops[k + 1];
      c.set(c0).lerp(new THREE.Color(c1), (y0 - y) / (y0 - y1 || 1));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    envScene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const sx of [-1, 1]) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(3), side: THREE.DoubleSide }));
      card.position.set(sx * 40, 2, -10); card.lookAt(0, 0, 0); envScene.add(card);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(envScene, 0, 0.1, 100);
    scene.environment = own(rt.texture);
    scene.environmentIntensity = tier === 'low' ? 0.2 : 0.35;
    pm.dispose();
    envScene.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
  }

  // ── composer ──
  let composer = null, renderPass = null, bloom = null, finish = null, aa = null, output = null;
  let vw = 2, vh = 2, mainCalls = 0, shadowFrame = 0;
  function buildComposer() {
    if (composer) { composer.dispose(); composer = null; }
    if (tier === 'low') return;
    const pr = renderer.getPixelRatio();
    composer = new EffectComposer(renderer);   // HalfFloat render targets (HDR)
    composer.setPixelRatio(pr);
    composer.setSize(vw, vh);
    renderPass = new RenderPass(scene, camera);
    const origRender = renderPass.render.bind(renderPass);
    renderPass.render = (...a) => { const c0 = renderer.info.render.calls; origRender(...a); mainCalls = renderer.info.render.calls - c0; };
    composer.addPass(renderPass);
    const bres = tier === 'high' ? new THREE.Vector2(vw, vh) : new THREE.Vector2(vw / 2, vh / 2);
    bloom = new UnrealBloomPass(bres, 0.5, 0.45, 1.1);
    composer.addPass(bloom);
    finish = new ShaderPass(FinishShader);
    finish.uniforms.tilt.value = tier === 'high' ? 1.5 : 0;
    composer.addPass(finish);
    output = new OutputPass();
    composer.addPass(output);
    if (tier === 'high') aa = new SMAAPass(vw * pr, vh * pr);
    else { aa = new ShaderPass(FXAAShader); aa.uniforms.resolution.value.set(1 / (vw * pr), 1 / (vh * pr)); }
    composer.addPass(aa);
  }
  const lowFx = { tintK: 0, fade: 0, tint: new THREE.Color('#ec1b31'), glitch: 0 };
  function resize(w, h) {
    vw = w; vh = h;
    if (!composer) return;
    const pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    finish.uniforms.resolution.value.set(w * pr, h * pr);
    if (aa && aa.uniforms && aa.uniforms.resolution) aa.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
  }
  function applyTier() {
    const pr = Math.min(win.devicePixelRatio || 1, tier === 'high' ? 1.5 : tier === 'mid' ? 1.25 : 1);
    renderer.setPixelRatio(pr);
    renderer.setSize(vw, vh, false);
    renderer.shadowMap.enabled = tier !== 'low';
    key.castShadow = tier !== 'low';
    const ms = tier === 'high' ? 2048 : 1024;
    if (key.shadow.mapSize.x !== ms) { key.shadow.mapSize.set(ms, ms); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
    renderer.shadowMap.autoUpdate = tier === 'high';
    renderer.shadowMap.needsUpdate = true;
    scene.environmentIntensity = tier === 'low' ? 0.2 : 0.35;
    scene.traverse((x) => { if (x.material) { const ms2 = Array.isArray(x.material) ? x.material : [x.material]; for (const m of ms2) m.needsUpdate = true; } });
    buildComposer();
    for (const fn of tierFns) { try { fn(tier); } catch (err) { console.error('[world] tier', err); } }
  }
  const tierFns = [];

  // ── per frame ──
  let fpsAcc = 0, fpsN = 0, slow = 0, fps = 60, lastNow = 0;
  const snap = new THREE.Vector3();
  function render(r, sc2, cam, realDt) {
    renderer.info.reset();
    const now = win.performance.now();
    if (lastNow) { fpsAcc += (now - lastNow) / 1000; fpsN++; }
    lastNow = now;
    if (fpsAcc >= 2) {
      fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
      if (!locked && tier !== 'low' && fps < (tier === 'high' ? 40 : 26)) { if (++slow >= 2) { slow = 0; setTier(tier === 'high' ? 'mid' : 'low'); } }
      else slow = 0;
    }
    if (tier === 'mid') { shadowFrame ^= 1; renderer.shadowMap.needsUpdate = shadowFrame === 0; }
    if (finish) finish.uniforms.time.value += realDt || 0;
    if (composer) composer.render(realDt);
    else { r.render(sc2, cam); mainCalls = renderer.info.render.calls; }
  }
  S.setRender(render);
  const offResize = S.onResize((w, h) => resize(w, h));
  vw = S.size.w; vh = S.size.h;
  applyTier();

  function setTier(t) {
    if (t === tier || !['high', 'mid', 'low'].includes(t)) return;
    tier = t;
    applyTier();
  }

  /** Keep the shadow box around the camera target (size grows for wide shots), snapped to shadow texels. */
  function followShadow(target, size) {
    const half = Math.max(24, Math.min(80, size / 2));
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix();
    const texel = (half * 2) / key.shadow.mapSize.x;
    snap.set(Math.round(target.x / texel) * texel, 0, Math.round(target.z / texel) * texel);
    key.target.position.copy(snap);
    key.position.copy(snap).addScaledVector(KEYDIR, 70);
    key.target.updateMatrixWorld();
  }

  return {
    get tier() { return tier; },
    setTier,
    onTier(fn) { tierFns.push(fn); return () => { const i = tierFns.indexOf(fn); if (i >= 0) tierFns.splice(i, 1); }; },
    followShadow,
    lights: { hemi, key, rim },
    /** Effects in the finish pass (and a cheap stand-in on LOW). */
    fx: {
      set glitch(v) { if (finish) finish.uniforms.glitch.value = v; lowFx.glitch = v; },
      set tintK(v) { if (finish) finish.uniforms.tintK.value = v; lowFx.tintK = v; },
      set fade(v) { if (finish) finish.uniforms.fade.value = v; lowFx.fade = v; },
      setTint(hex) { if (finish) finish.uniforms.tint.value.set(hex).convertSRGBToLinear(); lowFx.tint.set(hex); },
      get low() { return lowFx; },
    },
    stats() { return { calls: mainCalls, total: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(fps), tier }; },
    dispose() {
      offResize();
      S.setRender(null);
      if (composer) composer.dispose();
      for (const x of owned) { try { x.dispose(); } catch (_) { /* gone */ } }
    },
  };
}

// ───────────────────────────── materials + merged toys ─────────────────────────────

/** Vertex-coloured material buckets (§7.5): one material per bucket, shared by every merged prop. */
export function createMaterials() {
  const cache = new Map();
  const list = [];
  const keep = (k, m) => { cache.set(k, m); list.push(m); return m; };
  const B = {
    plush: { roughness: 0.82, metalness: 0 },
    paint: { roughness: 0.62, metalness: 0 },
    plastic: { roughness: 0.35, metalness: 0 },
    glossy: { roughness: 0.25, metalness: 0 },
    metal: { roughness: 0.3, metalness: 0.6 },
    snow: { roughness: 0.9, metalness: 0 },
  };
  const M = {
    /** A vertex-coloured Standard material for a bucket name. */
    vc(bucket = 'paint') {
      const k = 'vc|' + bucket;
      return cache.get(k) || keep(k, new THREE.MeshStandardMaterial({ vertexColors: true, ...(B[bucket] || B.paint) }));
    },
    /** Emissive (HDR) bucket: vertex colour × k, unlit, so it blooms when k > 1.1. */
    glow(k = 2) {
      const key = 'gl|' + k;
      return cache.get(key) || keep(key, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) }));
    },
    std(color, o = {}) {
      const key = 'std|' + color + '|' + JSON.stringify(o);
      if (cache.has(key)) return cache.get(key);
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.6, metalness: 0, ...o });
      if (o.emissive) m.emissive = new THREE.Color(o.emissive);
      return keep(key, m);
    },
    basic(color, o = {}) {
      const key = 'bas|' + color + '|' + JSON.stringify(o);
      return cache.get(key) || keep(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), ...o }));
    },
    own(m) { list.push(m); return m; },
    dispose() { for (const m of list) { try { m.dispose(); } catch (_) { /* gone */ } } cache.clear(); list.length = 0; },
  };
  return M;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();

/**
 * Merge parts into one mesh per material bucket (+ one emissive mesh per glow level). Returns a Group.
 * parts: [{ g: BufferGeometry (consumed), at, rot, s, color, m: 'paint'|'plastic'|'glossy'|'metal'|'plush'|'snow', e: k (emissive),
 *           grad: [bottomHex, topHex] (vertical colour ramp in the part's local y), ao: 0..0.25 (contact darkening) }]
 * o: { at, ry, parent, M (materials), base: groundY for AO, cast: true, receive: true, name }
 */
export function buildToy(parts, o) {
  const M = o.M;
  const groups = new Map();
  const base = o.base || 0;
  for (const pt of parts) {
    let g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
    pt.g.dispose();
    let bbMinY = 0, bbMaxY = 1;
    if (pt.grad) { g.computeBoundingBox(); bbMinY = g.boundingBox.min.y; bbMaxY = g.boundingBox.max.y; }
    _p.set(...(pt.at || [0, 0, 0])); _e.set(...(pt.rot || [0, 0, 0])); _q.setFromEuler(_e);
    if (Array.isArray(pt.s)) _s.set(pt.s[0], pt.s[1], pt.s[2]); else _s.setScalar(pt.s == null ? 1 : pt.s);
    _m.compose(_p, _q, _s);
    const lp = g.attributes.position;
    const localY = pt.grad ? Float32Array.from({ length: lp.count }, (_, i) => lp.getY(i)) : null;
    g.applyMatrix4(_m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    let col = null;
    if (pt.color == null && g.attributes.color) col = g.attributes.color.array.slice(0, n * 3);
    else {
      col = new Float32Array(n * 3);
      _c.set(pt.color || '#ffffff');
      if (pt.grad) _c2.set(pt.grad[1]);
      for (let i = 0; i < n; i++) {
        let r = _c.r, gg = _c.g, b = _c.b;
        if (pt.grad) { const k = (localY[i] - bbMinY) / ((bbMaxY - bbMinY) || 1); const lo = new THREE.Color(pt.grad[0]); r = lo.r + (_c2.r - lo.r) * k; gg = lo.g + (_c2.g - lo.g) * k; b = lo.b + (_c2.b - lo.b) * k; }
        col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
      }
    }
    // baked AO: darken near the ground (y < 0.6 u above the base) by up to 18 %
    if (!pt.e) {
      const P = g.attributes.position;
      const extra = pt.ao || 0;
      for (let i = 0; i < n; i++) {
        const y = P.getY(i) + (o.at ? o.at[1] || 0 : 0) - base;
        const t = Math.max(0, Math.min(1, y / 0.6));
        const k = 1 - (0.18 + extra) * (1 - t * t * (3 - 2 * t));
        col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k;
      }
    }
    const key = pt.e ? 'e' + pt.e : (pt.m || 'paint');
    if (!groups.has(key)) groups.set(key, []);
    const nor = g.attributes.normal.array;
    groups.get(key).push({ pos: g.attributes.position.array, nor, col, n });
    g.dispose();
  }
  const grp = new THREE.Group();
  if (o.name) grp.name = o.name;
  for (const [key, chunks] of groups) {
    let total = 0; for (const ch of chunks) total += ch.n;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let off = 0;
    for (const ch of chunks) { pos.set(ch.pos, off * 3); nor.set(ch.nor, off * 3); col.set(ch.col, off * 3); off += ch.n; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mat = key[0] === 'e' ? M.glow(Number(key.slice(1))) : M.vc(key);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = o.cast !== false && key[0] !== 'e';
    mesh.receiveShadow = o.receive !== false;
    grp.add(mesh);
  }
  if (o.at) grp.position.set(...o.at);
  if (o.ry) grp.rotation.y = o.ry;
  if (o.parent) o.parent.add(grp);
  return grp;
}
