// MAKEY HOLIDAY — play/games/holiday-world.js  ·  "Makey Holiday World"
// The arcade's front door: a giant Makey Makey board you walk around as Kip the Keycap (WORLD-DESIGN.md, Build Card
// §0B wins). Seven landmarks stand on the board's pads; walk into a silver clip hole and SPACE goes into that game.
// CLICK zips along the traces to the next world, F hints, G opens the menu. Coming back (?from=<id>) pops Kip out
// of that world's hole and flies its stars home.
//
// Modules: -render (pipeline, materials, merged toys), -map (the board, sky, mountains), -props (landmarks, plaza,
// actors, collectibles), -fx (glows, snow, smoke, sparks, prints), -kip (the hero), -audio (music + SFX), -ui (DOM).

import { createStage25d } from '../kit/stage25d.js';
import { THREE, createPipeline, createMaterials } from './holiday-world-render.js';
import { buildMap, PLACES, PLAZA, NODES, EDGES, PLACE_NODE, routeBetween, nearestNode, surfaceAt, blocked, bridgeAt, riverX, RINK, SPAWN, BOARD, WALK, BRIDGES, TERRACE, spread, SPREAD } from './holiday-world-map.js';
import { createGlows, createRipples, createSmoke, createSparks, createSnow, createPrints } from './holiday-world-fx.js';
import { buildProps } from './holiday-world-props.js';
import { buildKip } from './holiday-world-kip.js';
import { createMusic } from './holiday-world-audio.js';
import { createUI } from './holiday-world-ui.js';

export const meta = {
  id: 'holiday-world', title: 'Makey Holiday World', pathway: 'start',
  controls: ['left', 'right', 'up', 'down', 'space', 'click'],
  holds: ['left', 'right', 'up', 'down'],
  modes: ['play'],
};

const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(v, 0, 1);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp01(k), 3);
const BADGE_ORDER = PLACES.map((p) => p.id);
const CHOIR = [-5.5 * SPREAD, 12.3 * SPREAD];
const MAT_IN = 1.3, MAT_OUT = 1.5;
const GO_GUARD = 0.35;
const CAM_FOV = 34;
const MN = PLACES.find((p) => p.id === 'midnight-launch'), RR = PLACES.find((p) => p.id === 'robo-reindeer');

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys;
  const doc = root.ownerDocument, win = doc.defaultView;
  const params = new URLSearchParams(win.location.search);
  const store = ctx.store || { get: (k, d) => d, set() {} };
  const sget = (k, d) => { try { const v = store.get(k, d); return v == null ? d : v; } catch (_) { return d; } };
  const sset = (k, v) => { try { store.set(k, v); } catch (_) { /* storage blocked */ } };
  const qp = params.get('quality');
  const autoT = () => { const cores = (win.navigator && win.navigator.hardwareConcurrency) || 4, mem = (win.navigator && win.navigator.deviceMemory) || 8; const touch = !!(win.matchMedia && win.matchMedia('(pointer:coarse)').matches); return cores <= 2 || mem <= 2 ? 'low' : touch || cores <= 4 || mem <= 4 || kit.lowPower ? 'mid' : 'high'; };   // phones/tablets start at mid: smooth beats shiny
  const tier0 = qp === 'high' || qp === 'mid' || qp === 'low' ? qp : autoT();
  const fromId = (() => { const f = params.get('from'); return PLACES.some((p) => p.id === f) ? f : null; })();
  let alive = true;
  const offs = [];
  const timers = [];
  const later = (ms, fn) => { const id = win.setTimeout(() => { if (alive) fn(); }, ms / Math.max(1, kit.speed || 1)); timers.push(id); return id; };

  // ───────────────────────── stage + pipeline ─────────────────────────
  const S = createStage25d(root, kit, {
    frame: '#ec1b31', frameDark: '#7d0718',
    label: 'Makey Holiday World: a giant snowy Makey Makey board with seven game landmarks, a Christmas tree plaza and Kip the keycap',
    rail: [], quality: tier0 === 'low' ? 'low' : 'high', manualCamera: true, autoTier: false, antialias: false,
    camera: { fov: CAM_FOV, tilt: 34, target: [SPAWN[0], 1.2, SPAWN[1]], fit: [40, 22.5], sway: 0 },
  });
  const scene = S.scene, camera = S.camera;
  const pipe = createPipeline(S, { tier: tier0, locked: !!qp });
  const M = createMaterials();
  const reduced = () => S.reducedMotion;
  const glows = createGlows(scene, 900);
  const ripples = createRipples(scene);
  const smoke = createSmoke(scene, 40);
  const sparks = createSparks(glows, 260);
  const snow = createSnow(scene, tier0 === 'low' ? 120 : 260);
  const prints = createPrints(scene, 160, 14);
  const map = buildMap(S, M, { tier: tier0 });
  const ui = createUI(S, kit, { places: PLACES, zip: (id, enter) => zipTo(id, enter), press: (k, ms) => (keys.pressDirect ? keys.pressDirect(k, ms) : keys.press(k, ms)), hold: (k, on) => { if (on) keys.pressDirect ? keys.pressDirect(k, Infinity) : keys.press(k, Infinity); else keys.release(k); } });
  pipe.onTier((t) => { S.shell.dataset.tier = t; });
  S.shell.dataset.tier = pipe.tier;

  // ───────────────────────── sound + captions ─────────────────────────
  let kipRef = null;
  const capLast = {};
  const CAP = { firework: '[fireworks]', whistle: '[train whistle]', clip: '[clip snaps in]', candle: '[a candle is lit]', choir: '[the snowmen sing]' };
  const music = createMusic(kit, {
    env: () => (kipRef ? { zones: PLACES.map((p) => ({ id: p.id, d: Math.hypot(kipRef.x - p.mat[0], kipRef.z - p.mat[2]) })), lantern: Math.hypot(kipRef.x - P.terrace.center[0], kipRef.z - P.terrace.center[1]) } : null),
  });
  music.enabled = sget('music', true) !== false;
  if (kit.showMusicVolume) kit.showMusicVolume();
  // Back from a game (same page): the audio is already unlocked, so the bed comes straight back, no key needed.
  try { const c = kit.sfx && kit.sfx.context; if (c && c.state === 'running') music.start(); } catch (_) { /* no audio */ }
  function sound(name, arg) {
    let a = arg;
    if (Array.isArray(arg) && kipRef) {   // positional: ambient cap by distance
      const d = Math.hypot(arg[0] - kipRef.x, arg[2] - kipRef.z);
      if (name === 'firework') a = clamp01(1.15 - d / 40);
      else if (name === 'whistle') { if (d > 14) return; a = clamp01(1.2 - d / 14); }
      else if (d > 9) return;
      else a = undefined;
      if (name === 'firework' && a < 0.15) return;
    } else if (name === 'servo' && kipRef && Math.hypot(kipRef.x - RR.lm[0], kipRef.z - RR.lm[2]) > 9) return;
    const cap = music.play(name, a);
    if (cap && sget('captions', false)) {
      const now = S.time;
      if (!capLast[cap] || now - capLast[cap] > 4) { capLast[cap] = now; try { kit.hud.caption(CAP[cap], 2200); } catch (_) { /* no hud */ } }
    }
  }
  const speak = (text) => { try { if (sget('captions', false)) kit.sfx.say(text); else Object.getPrototypeOf(kit.sfx).say.call(kit.sfx, text); } catch (_) { /* no speech */ } };

  // ───────────────────────── props ─────────────────────────
  const W = {
    M, scene, glows, smoke, sparks, ripples, doc, tier: tier0, reduced,
    sound, shout: (text, pos) => ui.shout(text, pos, 40),
    burst: (pos, colors, n) => S.burst(new THREE.Vector3(...pos), { count: n || 24, colors, up: 6, speed: 5 }),
    numberPop: (text, pos) => ui.numberPop(text, pos),
    letters: (list) => list.forEach(([x, y, z, c], i) => later(i * 160, () => sparks.firework(spread(11, 14.8, 'north-pole-post').flatMap((v, k) => (k ? [3.4, v] : [v])), [x, y, z], c, { dur: 0.55, n: 14, reduced: reduced() }))),
  };
  const P = buildProps(W);
  const LM = P.LM;
  const colliders = P.colliders;

  // ───────────────────────── Kip ─────────────────────────
  const kip = buildKip(M, scene, { windK: () => gust });
  const K = kip.st;
  kipRef = K;
  S.blob(kip.root, { r: 0.75, opacity: 0.45 });

  // ───────────────────────── persistent state ─────────────────────────
  const best = () => sget('best', {}) || {};
  const starsOf = (id) => Math.max(0, Math.min(3, best()[id] || 0));
  const isPlayed = (id) => starsOf(id) > 0;
  const shownMap = sget('shown', {}) || {};
  const bellsGot = new Set(sget('bells', []) || []);
  const geltGot = new Set(sget('gelt', []) || []);
  let hatsOn = sget('hat', null);
  let onboarded = !!sget('onboarded', false);
  let everClipped = onboarded;
  P.collect.bells.forEach((b) => { if (bellsGot.has(b.i)) b.got = true; });
  P.collect.gelt.forEach((g) => { if (geltGot.has(g.i)) g.got = true; });
  P.terrace.lit = geltGot.size;
  if (geltGot.size >= 8) P.terrace.lanterns.show(12);

  // ───────────────────────── trace overlays (played = steady game colour) + guidance pulses ─────────────────────────
  const ringIds = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'];
  const homeRoute = {};
  for (const p of PLACES) {
    let bestR = null;
    for (const r of ringIds) { const rt = routeBetween(PLACE_NODE[p.id], r); const L = pathLen(rt); if (!bestR || L < bestR.L) bestR = { rt, L }; }
    homeRoute[p.id] = [[p.mat[0], p.mat[2]], ...bestR.rt];
  }
  const traceMeshes = {};
  for (const p of PLACES) {
    const pts = homeRoute[p.id];
    const pos = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * 0.28, nz = (dx / L) * 0.28;
      const n = Math.max(1, Math.ceil(L / 1.5));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = ax + dx * t0, z0 = az + dz * t0, x1 = ax + dx * t1, z1 = az + dz * t1;
        const y0 = surfaceAt(x0, z0, 9).y + 0.05, y1 = surfaceAt(x1, z1, 9).y + 0.05;
        pos.push(x0 - nx, y0, z0 - nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz, x0 - nx, y0, z0 - nz, x1 + nx, y1, z1 + nz, x0 + nx, y0, z0 + nz);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const col = new THREE.Color(p.color).multiplyScalar(0.9);
    const m = new THREE.Mesh(g, M.own(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
    m.renderOrder = 1; m.visible = isPlayed(p.id) && (shownMap[p.id] || 0) > 0; m.receiveShadow = false;
    scene.add(m); traceMeshes[p.id] = m;
  }
  function pathLen(rt) { let L = 0; for (let i = 0; i < rt.length - 1; i++) L += Math.hypot(rt[i + 1][0] - rt[i][0], rt[i + 1][1] - rt[i][1]); return L; }
  // pulses: a gold head + 3 trailing glows riding a polyline
  const PULSES = 40, pulseBase = glows.alloc(PULSES * 4);
  const pulses = [];
  function pulse(pts3, o = {}) {
    if (pulses.length >= PULSES) return;
    const segs = []; let L = 0;
    for (let i = 0; i < pts3.length - 1; i++) { const a = pts3[i], b = pts3[i + 1]; const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); segs.push({ a, b, l, at: L }); L += l; }
    if (L < 0.1) return;
    const slot = freeSlot(); if (slot < 0) return;
    pulses.push({ slot, segs, L, s: -(o.delay || 0) * (o.speed || 18), speed: o.speed || 18, color: o.color || '#ffcf33', k: o.k || 3.2, size: o.size || 1.6, onEnd: o.onEnd, trail: o.trail !== false });
  }
  function freeSlot() { for (let i = 0; i < PULSES; i++) if (!pulses.some((p) => p.slot === i)) return i; return -1; }
  function pointAt(p, s, out) {
    s = clamp(s, 0, p.L);
    for (const sg of p.segs) if (s <= sg.at + sg.l + 1e-6) { const k = sg.l ? (s - sg.at) / sg.l : 0; out[0] = sg.a[0] + (sg.b[0] - sg.a[0]) * k; out[1] = sg.a[1] + (sg.b[1] - sg.a[1]) * k; out[2] = sg.a[2] + (sg.b[2] - sg.a[2]) * k; return out; }
    const e = p.segs[p.segs.length - 1].b; out[0] = e[0]; out[1] = e[1]; out[2] = e[2]; return out;
  }
  const _pt = [0, 0, 0];
  function stepPulses(dt) {
    for (let j = pulses.length - 1; j >= 0; j--) {
      const p = pulses[j];
      p.s += p.speed * dt;
      const b = pulseBase + p.slot * 4;
      if (p.s < 0) { for (let k = 0; k < 4; k++) glows.hide(b + k); continue; }
      for (let k = 0; k < 4; k++) {
        if (k && !p.trail) { glows.hide(b + k); continue; }
        const s = p.s - k * 0.45;
        if (s < 0 || s > p.L) { glows.hide(b + k); continue; }
        pointAt(p, s, _pt);
        glows.set(b + k, _pt[0], _pt[1] + 0.25, _pt[2], k ? p.color : '#ffffff', k ? p.k * (1 - k * 0.25) : p.k * 1.2, k ? p.size * (1 - k * 0.2) : p.size * 0.6);
      }
      if (p.s - 1.4 > p.L) { for (let k = 0; k < 4; k++) glows.hide(b + k); pulses.splice(j, 1); if (p.onEnd) p.onEnd(); }
    }
  }
  const to3 = (pts2, y = 0.05) => pts2.map(([x, z]) => [x, surfaceAt(x, z, 9).y + y, z]);
  function routeFrom(x, z, id) {
    const n = nearestNode(x, z);
    const rt = routeBetween(n, PLACE_NODE[id]);
    const pl = PLACES.find((p) => p.id === id);
    return [[x, z], ...rt, [pl.mat[0], pl.mat[2]]];
  }

  // ───────────────────────── suggestion + hole glows ─────────────────────────
  function suggested() {
    const un = PLACES.filter((p) => !isPlayed(p.id));
    const list = un.length ? un : PLACES;
    let b = null, bd = 1e9;
    for (const p of list) { const d = Math.hypot(K.x - p.mat[0], K.z - p.mat[2]); if (d < bd) { bd = d; b = p; } }
    return b;
  }
  const holeGlow = glows.alloc(PLACES.length);
  let suggest = null;

  // ───────────────────────── camera rig ─────────────────────────
  const cam = { tilt: 34, span: 40, tx: SPAWN[0], ty: 1.2, tz: SPAWN[1] - 2, yawOff: 0, rate: 4 };
  const camT = new THREE.Vector3(SPAWN[0], 1.2, SPAWN[1]);
  let viewW = S.size.w, viewH = S.size.h;
  offs.push(S.onResize((w, h) => { viewW = w; viewH = h; glows.setScale(h * S.renderer.getPixelRatio(), CAM_FOV); }));
  glows.setScale(viewH * S.renderer.getPixelRatio(), CAM_FOV);
  let craneT = 0, skyBeat = null, nudge = null, idleT = 0, camOverride = null;
  const lead = { x: 0, z: 0 };
  // Hero-follow: Kip sits a little below the frame centre, the camera trails him smoothly with a light lead in the
  // walk direction and stays pulled back so there is open snow round him. Landmarks and clip-ins only lean the frame.
  function desiredCam(dt) {
    const phone = viewH < 480;
    // phones: Kip at the middle of the small frame (not low in it, where thumbs and the browser bar sit)
    let tilt = 34, span = 40, tx = K.x, ty = 1.0 + Math.max(0, K.y), tz = K.z - (phone ? 0.6 : 2.0);
    let rate = 3;
    if (!reduced()) {
      const ice = K.surf === 'ice';
      const lk = (ice ? 0.22 : 0.16) * (phone ? 0.5 : 1), lc = (ice ? 3 : 2.4) * (phone ? 0.5 : 1);
      const lx = clamp(K.vx * lk, -lc, lc), lz = clamp(K.vz * lk, -lc, lc);
      lead.x += (lx - lead.x) * Math.min(1, dt * 1.6); lead.z += (lz - lead.z) * Math.min(1, dt * 1.6);
      tx += lead.x; tz += lead.z * 0.8;
    }
    // back-of-board: a touch lower so the Banana Mountains rise behind
    if (K.z < BOARD.z0 * 0.4) { const k = clamp01((BOARD.z0 * 0.4 - K.z) / 14); tilt = lerp(tilt, 28, k); }
    // near a landmark: lean the frame a little toward it, never away from Kip
    const nearP = nearestPlace(10);
    if (nearP && mode !== 'ride') {
      const k = smooth(1 - Math.hypot(K.x - nearP.mat[0], K.z - nearP.mat[2]) / 10);
      tilt = lerp(tilt, 31, k); span = lerp(span, 36, k);
      tx = lerp(tx, nearP.lm[0], 0.14 * k); tz = lerp(tz, nearP.lm[2], 0.18 * k); ty = Math.max(ty, nearP.top * 0.3 * k);
    }
    if (mode === 'clip' && clipP) {
      if (clipP.id === 'midnight-launch') { tilt = 22; span = 34; tx = lerp(K.x, clipP.lm[0], 0.35); tz = lerp(K.z, clipP.lm[2], 0.4) - 0.5; ty = 4.2; }
      else { tilt = 29; span = 36; tx = lerp(K.x, clipP.lm[0], 0.3); tz = lerp(K.z, clipP.lm[2], 0.3) - 0.8; ty = Math.max(ty, 0.35 * clipP.top); }
    }
    if (mode === 'ride') { tilt = 18; span = 24; ty = 1.6; }
    if (mode === 'enter' && clipP) { tilt = 22; span = 16; tx = clipP.mat[0]; tz = clipP.mat[2] - 1; ty = clipP.mat[1] + 1.5; rate = 3; }
    if (nudge) { const k = Math.sin(clamp01(nudge.t / 1.2) * Math.PI) * 0.3; tx = lerp(tx, nudge.x, k); tz = lerp(tz, nudge.z, k); }
    const crane = craneT > 0 || skyBeat;
    if (crane) { tilt = 14; span = 52; if (skyBeat) { tx = skyBeat.x; tz = skyBeat.z; ty = 6; } else { ty = 6; } rate = 1.5; }
    tx = clamp(tx, WALK.x0 + 8, WALK.x1 - 8); tz = clamp(tz, WALK.z0 + 4, WALK.z1 - 2);
    return { tilt, span, tx, ty, tz, rate };
  }
  function placeCam(dt, t, snap) {
    let d;
    if (camOverride) d = camOverride;
    else d = desiredCam(dt);
    const k = snap ? 1 : 1 - Math.exp(-dt * (d.rate || 4) * (camBack > 0 ? 2.5 : 1));
    cam.tilt += (d.tilt - cam.tilt) * k; cam.span += (d.span - cam.span) * k;
    const kt = snap ? 1 : 1 - Math.exp(-dt * (camOverride ? 6 : mode === 'walk' ? 4.2 : 3.2));
    cam.tx += (d.tx - cam.tx) * kt; cam.ty += (d.ty - cam.ty) * kt; cam.tz += (d.tz - cam.tz) * kt;
    const aspect = Math.max(0.5, viewW / Math.max(1, viewH));
    // phones: closer on Kip (the small screen needs a bigger hero to steer)
    const dist = (cam.span / 2) / (Math.tan(17 * D2R) * aspect) * (viewH < 480 && !camOverride ? 0.72 : 1);   // a held shot (intro) frames the same on phones
    // occlusion: rise (steeper tilt) just enough to see Kip over whatever is in the way, eased ~0.4 s each way
    if (!snap && !camOverride) { const need = occNeed(cam.tilt, dist, dt); occRaise += (need - occRaise) * (1 - Math.exp(-dt * (need > occRaise ? 7 : 4))); }
    else if (snap) occRaise = 0;
    const tr = Math.min(70, cam.tilt + occRaise) * D2R;
    let yaw = 0;
    if (mode === 'clip' && !reduced()) yaw = Math.sin(t * 0.1) * 4 * D2R;
    cam.yawOff += (yaw - cam.yawOff) * Math.min(1, dt * 2);
    const sway = !reduced() && pipe.tier === 'high' ? Math.sin(t * TAU * 0.07) * 0.15 : 0;
    const ox = Math.sin(cam.yawOff) * Math.cos(tr) * dist, oz = Math.cos(cam.yawOff) * Math.cos(tr) * dist;
    camT.set(cam.tx + sway, cam.ty, cam.tz);
    camera.position.set(camT.x + ox, camT.y + Math.sin(tr) * dist, camT.z + oz);
    camera.lookAt(camT);
    // hard rule while walking: Kip never leaves the middle of the frame, whatever the leans and clamps want
    if (!snap && !camOverride && mode === 'walk' && !(craneT > 0 || skyBeat)) {
      const v = kipV.set(K.x, K.y + 0.8, K.z).project(camera);
      const lim = viewH < 480 ? 0.3 : 0.5, out = Math.max(Math.abs(v.x), Math.abs(v.y)) - lim;
      if (out > 0) {
        const f = Math.min(1, out / (1 - lim) * 2 + dt * 3);
        cam.tx += (K.x - cam.tx) * f; cam.tz += (K.z - (viewH < 480 ? 0.6 : 2) - cam.tz) * f;
        camT.set(cam.tx + sway, cam.ty, cam.tz);
        camera.position.set(camT.x + ox, camT.y + Math.sin(tr) * dist, camT.z + oz);
        camera.lookAt(camT);
      }
    }
    pipe.followShadow(camT, cam.span * 1.25);
  }
  const kipV = new THREE.Vector3();
  let camBack = 0;
  function nearestPlace(r) {
    let b = null, bd = r;
    for (const p of PLACES) { const d = Math.hypot(K.x - p.mat[0], K.z - p.mat[2]); if (d < bd) { bd = d; b = p; } }
    return b;
  }

  // ───────────────────────── occlusion: never see-through — the camera lifts over what hides Kip ─────────────────────────
  let occRaise = 0, occHold = 0, occLast = 0;
  /** Is the line from a camera at this tilt to Kip (and, clipped in, to the mat) blocked by a tall prop? */
  function occBlocked(tiltDeg, dist) {
    const tr = tiltDeg * D2R;
    const cx = cam.tx + Math.sin(cam.yawOff) * Math.cos(tr) * dist, cy = cam.ty + Math.sin(tr) * dist, cz = cam.tz + Math.cos(cam.yawOff) * Math.cos(tr) * dist;
    const targets = [[K.x, K.y + 0.6, K.z]];
    if (mode === 'clip' && clipP) targets.push([clipP.mat[0], clipP.mat[1] + 0.2, clipP.mat[2]]);
    for (const oc of P.occluders) {
      for (const [x, y, z] of targets) {
        const dx = x - cx, dz = z - cz, L2 = dx * dx + dz * dz || 1;
        const t = ((oc.x - cx) * dx + (oc.z - cz) * dz) / L2;
        if (t <= 0 || t > 0.985) continue;
        const px = cx + dx * t, pz = cz + dz * t, py = cy + (y - cy) * t;
        if (Math.hypot(px - oc.x, pz - oc.z) < oc.r && py < oc.top + 0.3) return true;
      }
    }
    return false;
  }
  /** Extra tilt (degrees) needed for a clear view; held 0.5 s after it clears so the camera doesn't bob. */
  function occNeed(baseTilt, dist, dt) {
    if (mode === 'intro' || mode === 'enter' || mode === 'ride' || K.hidden) return 0;
    let need = 0;
    for (let add = 0; add <= 14; add += 2) { if (!occBlocked(baseTilt + add, dist)) { need = add; break; } need = 14; }   // gentle lift only (never top-down)
    if (need > 0) { occLast = need + 4; occHold = 0.5; return occLast; }
    if (occHold > 0) { occHold -= dt; return occLast; }
    return 0;
  }

  // ───────────────────────── controller state ─────────────────────────
  let mode = 'walk';               // intro | walk | clip | enter | pop | zip | ride
  let clipP = null, clipT = 0, spaceAtClip = false, goArmed = false, goShownAt = 0;
  K.x = SPAWN[0]; K.z = SPAWN[1]; K.y = 0.1; K.vx = 0; K.vz = 0; K.yaw = 0; K.surf = 'snow';
  let holdT = 0, hop = null, bumpCD = 0, stepAcc = 0, printSide = 1, printAcc = 0, spin = 0, runPuff = 0, iceSpray = 0;
  let firstMove = false, gust = 0;
  let zip = null, enterT = 0, popT = -1, ride = null;
  let bend = 'normal';
  const bendK = { hop: 1.1, hopDur: 0.5, scale: 1 };
  const G = { noNavigate: false };
  const viaCD = new Map();
  let lastViaBeat = -1, beatN = 0;
  let plank = -1, plankRun = null, pianoDone = !!sget('piano', false);
  let choirIdx = 0, choirDone = !!sget('choir', false);
  let glitchT = 0, caveDone = !!sget('cave', false);
  let dreidelBell = false;
  let hintIdx = 0, hintLastT = -99;
  let idleStage = 0;

  // ───────────────────────── intro / return ─────────────────────────
  let introT = -1, returnFor = null;
  const sessionKey = 'makeyholiday.intro.v1';
  const seenIntro = (() => { try { return win.sessionStorage.getItem(sessionKey) === '1'; } catch (_) { return false; } })();
  let fadeK = 0;

  function startIntro() {
    mode = 'intro'; introT = 0; K.hidden = true;
    try { win.sessionStorage.setItem(sessionKey, '1'); } catch (_) { /* private mode */ }
    Object.assign(cam, INTRO[0][1]);
    ui.skip(true); ui.rail('hidden');
  }
  // The opening (≈5 s): the whole world from high up while the circuit lights, a swoop low over the river while
  // the Piano Bridge plays its rainbow run, then a glide into the plaza where Kip pops out.
  const PB = BRIDGES[0], PBX = (PB.x0 + PB.x1) / 2;
  const INTRO = [
    [0.0, { tilt: 52, span: 178, tx: 0, ty: 0, tz: (BOARD.z0 + BOARD.z1) / 2 }],
    [1.3, { tilt: 47, span: 160, tx: 4, ty: 0, tz: (BOARD.z0 + BOARD.z1) / 2 - 2 }],
    [2.3, { tilt: 24, span: 36, tx: PBX, ty: 1.2, tz: PB.z }],
    [3.1, { tilt: 24, span: 34, tx: PBX - 3, ty: 1.2, tz: PB.z }],
    [4.3, { tilt: 30, span: 46, tx: SPAWN[0] + 3, ty: 1.4, tz: SPAWN[1] - 4 }],
    [5.0, { tilt: 34, span: 40, tx: SPAWN[0], ty: 1.1, tz: SPAWN[1] - 2 }],
  ];
  const PIANO = [65, 67, 69, 70, 72, 74, 76, 77], RAINBOW = ['#ec1b31', '#f16921', '#ffdd17', '#8ec640', '#2ab573', '#2ea8ff', '#5b5bff', '#9a47ff'];
  const introFired = new Set();
  function stepIntro(dt) {
    introT += dt;
    let a = INTRO[0], b = INTRO[INTRO.length - 1];
    for (let i = 0; i < INTRO.length - 1; i++) if (introT >= INTRO[i][0] && introT < INTRO[i + 1][0]) { a = INTRO[i]; b = INTRO[i + 1]; break; }
    const k = introT >= b[0] ? 1 : smooth((introT - a[0]) / (b[0] - a[0] || 1));
    const o = {}; for (const key of ['tilt', 'span', 'tx', 'ty', 'tz']) o[key] = lerp(a[1][key], b[1][key], k);
    camOverride = { ...o, rate: 30 };
    const once = (id, at, fn) => { if (introT >= at && !introFired.has(id)) { introFired.add(id); fn(); } };
    [0, 0.625, 1.25].forEach((at, i) => once('zap' + i, at + 0.1, () => { cablePulse(i, false); sound('zap', i); }));
    once('wave', 0.9, traceWave);
    // the Piano Bridge plays itself as the camera skims it: 8 planks, 8 notes, a rainbow burst on each
    PIANO.forEach((n, i) => once('plank' + i, 2.05 + i * 0.11, () => {
      sound('plank', n);
      W.burst([PB.x0 + (i + 0.5) * (PB.x1 - PB.x0) / 8, 0.9 + PB.arch, PB.z], [RAINBOW[i], '#ffffff'], 12);
    }));
    once('piano', 3.0, () => W.burst([PBX, 2.2, PB.z], RAINBOW, 36));
    once('topper', 4.3, () => P.plaza.topper.press(1));
    // Kip pops out: the fly-in is over, so the camera is handed back to the follow cam (and SKIP goes)
    once('pop', 5.0, () => { introT = -1; camOverride = null; ui.skip(false); popOut(SPAWN[0], SPAWN[1]); });
    if (introT >= 5.4) endIntro();
  }
  function endIntro() {
    if (mode !== 'intro' && mode !== 'pop') return;
    introT = -1; camOverride = null; ui.skip(false);
    if (mode === 'intro') popOut(SPAWN[0], SPAWN[1]);
  }
  function skipIntro() {
    if (mode !== 'intro') return;
    introFired.add('pop');
    camOverride = null; ui.skip(false); introT = -1;
    popOut(SPAWN[0], SPAWN[1]);
  }
  function traceWave() {
    for (const [a, b] of EDGES) {
      const A = NODES[a], B = NODES[b];
      const zb = Math.min(A[1], B[1]);
      const from = A[1] < B[1] ? A : B, to = A[1] < B[1] ? B : A;
      pulse(to3([from, to], 0.1), { delay: ((zb + 24) / 44) * 1.2, speed: 16, k: 2.6, size: 1.3, trail: true });
    }
  }
  function cablePulse(i, thenTrace) {
    const c = map.cables[i]; if (!c) return;
    const pts = []; for (let k = 0; k <= 16; k++) { const v = c.curve.getPointAt(k / 16); pts.push([v.x, v.y + 0.5, v.z]); }
    const plug = pts[pts.length - 1];
    pulse(pts, { speed: 28, k: 3.4, size: 2.4, onEnd: () => {
      if (!thenTrace || !suggest || reduced()) return;
      const pl = suggest;
      const n0 = nearestNode(plug[0], BOARD.z0 + 4);
      const rt = routeBetween(n0, PLACE_NODE[pl.id]);
      pulse(to3([[plug[0], -23], ...rt, [pl.mat[0], pl.mat[2]]], 0.1), { speed: 18, onEnd: () => sparks.sparkle(pl.mat[0], pl.mat[1] + 0.6, pl.mat[2], '#ffcf33', 0.6, 1.2, 3) });
    } });
  }
  function popOut(x, z) {
    mode = 'pop'; popT = 0; K.hidden = false; K.x = x; K.z = z; K.vx = K.vz = 0; K.yaw = 0;
    K.y = surfaceAt(x, z, 9).y - 1; kip.resetRope();
    sound('boing');
    W.burst([x, 0.6, z], ['#ec1b31', '#ffdd17', '#ffffff', '#2ab573'], 22);
    ripples.add(x, surfaceAt(x, z, 9).y + 0.05, z, 1.8);
  }
  function startReturn(id) {
    const p = PLACES.find((q) => q.id === id);
    K.x = p.mat[0] + 0.2; K.z = p.mat[2] + 0.2;
    // the camera starts in the near-landmark framing
    cam.tilt = 26; cam.span = 30; cam.tx = p.mat[0]; cam.ty = p.top * 0.5; cam.tz = lerp(p.mat[2] - 1.2, p.lm[2], 0.35);
    popOut(K.x, K.z);
    sound('return');
    returnFor = p;
  }
  function afterPop() {
    if (returnFor) {
      const p = returnFor; returnFor = null;
      clipIn(p, true);
      later(500, () => starFlight(p));
    } else ui.rail('walk', { learn: !onboarded && !firstMove });
  }
  function starFlight(p) {
    const now = starsOf(p.id), was = shownMap[p.id] || 0;
    if (now <= was) return;
    const firstTime = was === 0;
    const vr = ui.viewRect(), br = ui.badgeRect(p.id);
    for (let i = was; i < now; i++) {
      later((i - was) * 350, () => {
        sound('star', i);
        const pt = S.project([p.lm[0], p.top + 1, p.lm[2]]);
        const st = doc.createElement('div');
        st.innerHTML = '<svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true"><path fill="#ffdd17" stroke="#b07a00" stroke-width="2" d="M20 4l4.8 10 10.9 1.3-8 7.5 2.1 10.8L20 28.3l-9.8 5.3 2.1-10.8-8-7.5L15.2 14z"/></svg>';
        st.style.cssText = `position:absolute;left:${pt.x - 22}px;top:${pt.y - 22}px;z-index:7;pointer-events:none;transition:transform .9s cubic-bezier(.5,-0.2,.6,1),opacity .2s .85s`;
        S.view.appendChild(st);
        const tx = br ? br.left + br.width / 2 - vr.left - pt.x : -pt.x, ty = br ? br.top + br.height / 2 - vr.top - pt.y : -pt.y;
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => { st.style.transform = `translate(${tx}px,${ty}px) scale(.45)`; st.style.opacity = '0'; }));
        win.setTimeout(() => st.remove(), 1300);
        W.burst([p.lm[0], p.top + 1, p.lm[2]], ['#ffdd17', '#ffffff', p.color], 14);
      });
    }
    later((now - was) * 350 + 900, () => {
      shownMap[p.id] = now; sset('shown', shownMap);
      refreshBadges();
      if (firstTime) circuitComplete(p);
    });
  }
  function circuitComplete(p) {
    const pts = to3(homeRoute[p.id], 0.12);
    pulse(pts, { speed: 14, color: p.color, k: 3.4, size: 2, onEnd: () => { traceMeshes[p.id].visible = true; } });
    sound('circuit');
    ui.checkPop(p.id);
    refreshLamps();
    P.plaza.topper.press(1);
    later(1600, () => { if (PLACES.every((q) => isPlayed(q.id)) && !sget('finale', false)) grandCircuit(); });
  }
  function grandCircuit() {
    sset('finale', true);
    skyBeat = { x: PLAZA.x, z: PLAZA.z - 6, t: 6 };
    P.plaza.topper.press(2);
    music.finale(); sound('finale');
    for (const p of PLACES) { traceMeshes[p.id].visible = true; pulse(to3([...homeRoute[p.id]].reverse(), 0.12), { speed: 16, color: p.color, k: 3.2 }); }
    [0, 1, 2].forEach((i) => later(i * 300, () => cablePulse(i, false)));
    for (let i = 0; i < 6; i++) later(900 + i * 450, () => { const x = MN.lm[0] - 10 + Math.random() * 20; sparks.firework([MN.lm[0], 4, MN.lm[2]], [x, 13 + Math.random() * 3, MN.lm[2] - 6], ['#ec1b31', '#ffdd17', '#2ab573', '#f16921', '#2ea8ff', '#ff5fa2'][i], { dur: 1, n: reduced() ? 18 : 46, reduced: reduced(), onBloom: () => sound('firework', [x, 14, MN.lm[2] - 6]) }); });
    auroraBoost = 8;
    ui.hero("You're an inventor!", 3600);
  }
  let auroraBoost = 0;

  // ───────────────────────── clip in / out / GO / enter ─────────────────────────
  function clipIn(p, quiet) {
    mode = 'clip'; clipP = p; clipT = S.time; goArmed = false; spaceAtClip = keys.isDown('space');
    K.clipped = true;
    if (!quiet) { sound('clip'); ripples.add(p.mat[0], p.mat[1] + 0.05, p.mat[2], 2.2); }
    sparks.sparkle(p.mat[0], p.mat[1] + 0.3, p.mat[2], '#ffffff', 0.5, 1.4, 3);
    if (LM[p.id] && !quiet) LM[p.id].react();
    music.sing(p.id);
    ui.goShow(p, starsOf(p.id), { wait: true });
    ui.rail('clip', { wait: true });
    // say it once: no GO box over the scene. The world's name rides on its sign; the rail's big GO button is the action.
    ui.sign(null); ui.sign(p, starsOf(p.id), [p.lm[0], p.top + 0.6, p.lm[2]]);
    ui.walkPin(null);
    if (!everClipped) { everClipped = true; }
    if (!onboarded) { onboarded = true; sset('onboarded', true); }
    goShownAt = S.time;
  }
  function unclip() {
    if (mode !== 'clip') return;
    mode = 'walk'; clipP = null; K.clipped = false; K.tailTo = null;
    sound('unclip');
    ui.goHide(); ui.spacePin(null); ui.rail('walk');
  }
  function goIn() {
    if (mode !== 'clip' || !clipP || !goArmed) return false;
    mode = 'enter'; enterT = 0;
    sset('wentIn', true);
    sound('enter');
    music.fadeOut(0.6);
    ui.goHide(); ui.rail('hidden'); ui.spacePin(null);
    pipe.fx.setTint(clipP.color);
    const id = clipP.id;
    if (G.noNavigate) return true;
    later(1200, () => {
      const url = `index.html?game=${encodeURIComponent(id)}&from=holiday-world`;
      if (typeof win.__mmwGo === 'function') win.__mmwGo(url); else win.location.href = url;   // same page: audio stays unlocked
    });
    return true;
  }
  function enterGame(p) {   // from the menu: walk-free entry (still the 1.2 s transition)
    if (mode === 'enter') return;
    clipP = p; mode = 'clip'; goArmed = true; K.x = p.mat[0]; K.z = p.mat[2];
    goIn();
  }

  // ───────────────────────── CLICK zip / F hint / G menu ─────────────────────────
  function zipTo(id, enter) {
    if (!alive || ui.menu.open || !['walk', 'clip'].includes(mode)) return;
    if (mode === 'clip' && clipP && clipP.id === id) { if (enter && goArmed && S.time - clipT >= GO_GUARD) goIn(); return; }
    zipNext(PLACES.find((p) => p.id === id));
  }
  function zipNext(to) {
    let fromIdx = -1;
    if (mode === 'clip' && clipP) fromIdx = BADGE_ORDER.indexOf(clipP.id);
    let dest = to || null;
    if (dest) { /* chosen */ } else if (fromIdx >= 0) dest = PLACES[(fromIdx + 1) % 7];
    else if (Math.hypot(K.x - PLAZA.x, K.z - PLAZA.z) < 9.5) dest = PLACES.find((p) => !isPlayed(p.id)) || PLACES[0];
    else { const n = nearestPlace(99); dest = PLACES[(BADGE_ORDER.indexOf(n.id) + 1) % 7]; }
    if (mode === 'clip') { ui.goHide(); K.clipped = false; clipP = null; }
    const pts = routeFrom(K.x, K.z, dest.id);
    // drop leading nodes that point backwards
    const p3 = to3(pts, 0);
    zip = { pts: p3, s: 0, L: 0, dest };
    for (let i = 0; i < p3.length - 1; i++) zip.L += Math.hypot(p3[i + 1][0] - p3[i][0], p3[i + 1][2] - p3[i][2]);
    zip.segs = { segs: p3.slice(0, -1).map((a, i) => { const b = p3[i + 1]; return { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }; }), L: 0 };
    let acc = 0; for (const sg of zip.segs.segs) { sg.at = acc; acc += sg.l; } zip.segs.L = acc; zip.L = acc;
    mode = 'zip'; sound('zip');
    ui.rail('walk');
    refreshBadges(dest.id);
  }
  function hint() {
    if (mode === 'clip' && clipP) { speak(`${clipP.title}. ${clipP.diy}.`); ui.goDiyHi(); return; }
    if (mode !== 'walk') return;
    const spot = secretSpot();
    if (spot) { speak(spot.riddle); return; }
    const un = PLACES.filter((p) => !isPlayed(p.id));
    const list = (un.length ? un : PLACES).slice().sort((a, b) => Math.hypot(K.x - a.mat[0], K.z - a.mat[2]) - Math.hypot(K.x - b.mat[0], K.z - b.mat[2]));
    if (S.time - hintLastT < 6) hintIdx = (hintIdx + 1) % list.length; else hintIdx = 0;
    hintLastT = S.time;
    const p = list[hintIdx];
    sound('hint');
    sparks.sparkle(kip.tailEnd.x, kip.tailEnd.y + 0.2, kip.tailEnd.z, '#ffcf33', 0.6, 1.2, 4);
    pulse(to3(routeFrom(K.x, K.z, p.id), 0.12), { speed: 20, k: 3.6, size: 1.8 });
    nudge = { x: p.mat[0], z: p.mat[2], t: 0 };
    forcedSign = { p, t: 3 };
  }
  let forcedSign = null;
  let releaseMenu = null;
  function menuItems() {
    const items = PLACES.map((p) => ({ kind: 'game', p, label: p.title, icon: ({ 'jingle-jam': 'bell', 'midnight-launch': 'clock', 'chimney-drop': 'sleigh', 'cocoa-count': 'mug', 'tree-trim-duel': 'trees', 'robo-reindeer': 'robot', 'north-pole-post': 'mailbox' })[p.id], color: p.color, stars: starsOf(p.id) }));
    items.push({ sep: true });
    items.push({ kind: 'music', label: 'Music', icon: 'note', color: '#2ab573', value: music.enabled ? 'ON' : 'OFF' });
    items.push({ kind: 'captions', label: 'Captions', icon: 'cc', color: '#108474', value: sget('captions', false) ? 'ON' : 'OFF' });
    items.push({ kind: 'intro', label: 'See intro again', icon: 'play', color: '#f16921' });
    if (bellsGot.size + skyBellsGot() >= 24) items.push({ kind: 'aurora', label: 'Aurora Concert', icon: 'aurora', color: '#5b0ecc' });
    if (sget('finale', false)) items.push({ kind: 'finale', label: 'Grand Circuit', icon: 'star', color: '#ec1b31' });
    items.push({ kind: 'easy', label: 'Easier controls', icon: 'ease', color: '#2ea8ff' });
    items.push({ kind: 'list', label: 'All games (list)', icon: 'list', color: '#1f1a2e' });
    return items;
  }
  function openMenu() {
    if (ui.menu.open || mode === 'enter') return;
    music.duck(0.5);
    ui.menu.show(menuItems(), pickMenu);
    releaseMenu = keys.capture((name, type) => {
      if (type === 'down') ui.lit(name, true); else { ui.lit(name, false); return; }
      if (name === 'up' || name === 'left') ui.menu.move(-1);
      else if (name === 'down' || name === 'right') ui.menu.move(1);
      else if (name === 'space' || name === 'click') ui.menu.pick();
      else if (name === 'g') closeMenu();
    });
  }
  function closeMenu() {
    if (!ui.menu.open) return;
    ui.menu.hide(); music.duck(1);
    if (releaseMenu) { const r = releaseMenu; releaseMenu = null; r(); }
    for (const k of ['up', 'down', 'left', 'right', 'space', 'click', 'g']) ui.lit(k, false);
  }
  function pickMenu(it) {
    if (it.kind === 'game') { closeMenu(); enterGame(it.p); }
    else if (it.kind === 'music') { music.enabled = !music.enabled; sset('music', music.enabled); if (music.enabled) music.start(); ui.menu.refresh(menuItems()); }
    else if (it.kind === 'captions') { sset('captions', !sget('captions', false)); ui.menu.refresh(menuItems()); }
    else if (it.kind === 'intro') { closeMenu(); if (mode === 'clip') unclip(); startIntro(); introFired.clear(); }
    else if (it.kind === 'aurora') { closeMenu(); auroraConcert(); }
    else if (it.kind === 'finale') { closeMenu(); grandCircuit(); }
    else if (it.kind === 'easy') { closeMenu(); try { kit.openSettings(); } catch (_) { /* old kit */ } }
    else if (it.kind === 'list') { closeMenu(); if (!G.noNavigate) win.location.href = '../games.html'; }
  }

  // ───────────────────────── secrets ─────────────────────────
  function secretSpot() {
    const sp = [];
    const sec = P.secrets;
    if (Math.hypot(K.x - sec.bend.x, K.z - sec.bend.z) < 1.4) sp.push({ id: 'bend', click: true, riddle: 'Press CLICK to bend the world!' });
    if (sec.rack.obj.visible && Math.hypot(K.x - sec.rack.x, K.z - sec.rack.z) < 1.6) sp.push({ id: 'rack', click: true, space: totalBells() >= 12, riddle: 'Press CLICK to try on a hat!' });
    if (totalBells() >= 18 && Math.hypot(K.x - P.train.rideSpot[0], K.z - P.train.rideSpot[1]) < 1.4) sp.push({ id: 'train', space: true, riddle: 'Press SPACE to ride the train!' });
    if (Math.hypot(K.x - P.terrace.dreidel.x, K.z - P.terrace.dreidel.z) < 2.2) sp.push({ id: 'dreidel', space: true, riddle: 'Press SPACE to spin the dreidel!' });
    if (Math.hypot(K.x - CHOIR[0], K.z - CHOIR[1]) < 3) sp.push({ id: 'choir', riddle: 'The snowmen like to sing in order…' });
    return sp[0] || null;
  }
  const BENDS = [['big', 'BIG SNOW'], ['moon', 'MOON HOPS'], ['tiny', 'TINY KIP'], ['normal', 'NORMAL']];
  function cycleBend() {
    const i = (BENDS.findIndex((b) => b[0] === bend) + 1) % BENDS.length;
    bend = BENDS[i][0];
    bendK.hop = bend === 'moon' ? 2.5 : 1.1; bendK.hopDur = bend === 'moon' ? 1.2 : 0.5; bendK.scale = bend === 'tiny' ? 0.6 : 1;
    snow.set({ amount: bend === 'big' ? 2.5 : 1, big: bend === 'big' ? 1.8 : 1 });
    sound('bend'); ui.toast('invader', BENDS[i][1], { pink: true });
    P.secrets.bend.setLit(true); later(600, () => P.secrets.bend.setLit(false));
  }
  const HAT_ORDER = ['none', 'santa', 'antlers', 'party', 'pink'];
  function unlockedHats() { const n = totalBells(); const l = ['none']; if (n >= 6) l.push('santa'); if (n >= 18) l.push('antlers', 'party'); if (caveDone) l.push('pink'); return l; }
  function setHat(h) { hatsOn = h; kip.setHat(h); sset('hat', h); }
  function cycleHat() { const l = unlockedHats(); const i = (l.indexOf(hatsOn || 'none') + 1) % l.length; setHat(l[i]); sound('boing'); ui.toast('hat', ({ none: 'NO HAT', santa: 'SANTA HAT', antlers: 'ANTLERS', party: 'PARTY HAT', pink: 'PINK KEYCAP' })[l[i]], { color: '#2ab573' }); }
  let globeT = 0;
  function snowGlobe() { globeT = 1.2; sound('globe'); snowBoost = 3; }
  let snowBoost = 0;
  function startRide() {
    ride = { a0: P.train.angle(), laps: 0 }; mode = 'ride'; P.train.setPassenger(true); sound('whistle', [K.x, 0, K.z]);
    ui.rail('walk');
  }
  function endRide() {
    if (mode !== 'ride') return;
    mode = 'walk'; ride = null;
    const R = P.train.R + 1.6, a = P.train.angle() - 0.25;
    K.x = PLAZA.x + Math.cos(a) * R; K.z = PLAZA.z + Math.sin(a) * R;
    hop = { t: 0, dur: 0.5, h: 1.1 };
    sound('hop');
  }

  // ───────────────────────── collectibles ─────────────────────────
  const skyBellsGot = () => P.collect.bells.filter((b) => b.sky && b.got).length;
  const totalBells = () => P.collect.bells.filter((b) => b.got).length;
  let bellStreak = 0, bellStreakT = -99;
  function collectBell(b) {
    b.got = true;
    bellsGot.add(b.i); sset('bells', [...bellsGot]);
    if (S.time - bellStreakT < 8) bellStreak++; else bellStreak = 0;
    bellStreakT = S.time;
    sound('bell', bellStreak);
    sparks.sparkle(b.x, b.y, b.z, '#ffffff', 0.3, 2.4, 4);
    for (let i = 0; i < 6; i++) sparks.sparkle(b.x + (Math.random() - 0.5), b.y + Math.random(), b.z + (Math.random() - 0.5), '#ffdd17', 0.5, 0.5, 3);
    const n = totalBells();
    ui.counter('bell', n, 24);
    if (n % 5 === 0 && n <= 25) { const ci = n / 5 - 1; if (ci < 5) fillConstellation(ci); }
    if (n === 6) { later(900, () => { setHat('santa'); P.secrets.rack.obj.visible = true; ui.toast('hat', 'SANTA HAT', { color: '#ec1b31' }); sound('unlock'); }); }
    if (n === 12) later(900, () => { ui.toast('globe', 'SNOW GLOBE', { color: '#2ea8ff' }); sound('unlock'); });
    if (n === 18) later(900, () => { setHat('antlers'); P.train.setPassenger(true); ui.toast('train', 'TRAIN RIDE', { color: '#ec1b31' }); sound('unlock'); });
    if (n === 24) later(1200, () => { ui.toast('aurora', 'AURORA CONCERT', { color: '#5b0ecc' }); sound('unlock'); auroraConcert(); });
  }
  const fill = [0, 0, 0, 0, 0], fillTarget = [0, 0, 0, 0, 0];
  { const n = totalBells(); for (let i = 0; i < 5; i++) if (n >= (i + 1) * 5) { fill[i] = 1; fillTarget[i] = 1; } }
  function fillConstellation(i) { fillTarget[i] = 1; sound('constellation'); skyBeat = { x: K.x, z: K.z - 6, t: 2.5 }; }
  function collectGelt(g) {
    g.got = true; geltGot.add(g.i); sset('gelt', [...geltGot]);
    sound('gelt');
    for (let i = 0; i < 8; i++) sparks.sparkle(g.x + (Math.random() - 0.5) * 0.8, g.y + Math.random() * 0.6, g.z + (Math.random() - 0.5) * 0.8, i % 2 ? '#2ea8ff' : '#ffffff', 0.5, 0.5, 3);
    ui.counter('gelt', geltGot.size, 8);
    later(400, () => { P.terrace.lit = geltGot.size; });
    if (geltGot.size === 8) later(1200, lanternCeremony);
  }
  function lanternCeremony() {
    skyBeat = { x: (TERRACE.x0 + TERRACE.x1) / 2, z: (TERRACE.z0 + TERRACE.z1) / 2, t: 5 };
    sound('lantern');
    for (let i = 1; i <= 12; i++) later(i * 260, () => P.terrace.lanterns.show(i));
    later(400, () => P.terrace.dreidel.spin(16));
    ui.toast('star', 'LANTERNS', { color: '#2ea8ff' });
  }
  function auroraConcert() {
    skyBeat = { x: -2, z: BOARD.z0 * 0.45, t: 6 };
    auroraBoost = 10;
    for (let i = 0; i < 5; i++) fillTarget[i] = 1;
    for (let i = 0; i < 6; i++) later(600 + i * 500, () => { const x = MN.lm[0] - 12 + Math.random() * 24; sparks.firework([MN.lm[0], 4, MN.lm[2]], [x, 13 + Math.random() * 3, MN.lm[2] - 6], ['#f16921', '#2ab573', '#ff5fa2', '#ffdd17', '#2ea8ff', '#ec1b31'][i], { dur: 1, n: reduced() ? 18 : 46, reduced: reduced(), onBloom: () => sound('firework', [x, 14, MN.lm[2] - 6]) }); });
    music.finale();
  }

  // ───────────────────────── keys ─────────────────────────
  let anyKeyT = 0;
  const walkAt = new THREE.Vector3();
  offs.push(keys.any((name, type) => {
    ui.lit(name, type === 'down');
    if (type !== 'down') return;
    music.start();
    anyKeyT = S.time; idleT = 0; idleStage = 0;
    if (craneT > 0) { craneT = 0; camBack = 0.4; }
    if (mode === 'intro') { skipIntro(); return; }
    if (['left', 'right', 'up', 'down'].includes(name) && !firstMove && mode === 'walk') {
      firstMove = true; ui.walkPin(null); ui.rail('walk');
      if (suggest && !reduced()) pulse(to3(routeFrom(K.x, K.z, suggest.id), 0.12), { speed: 18 });
    }
    if (mode === 'ride' && ['left', 'right', 'up', 'down'].includes(name)) endRide();
  }));
  offs.push(keys.on('space', () => {
    if (ui.menu.open || mode === 'enter' || mode === 'intro') return;
    if (mode === 'clip') {
      const live = goArmed && S.time - clipT >= GO_GUARD;
      if (live) goIn();
      return;
    }
    if (mode !== 'walk') return;
    const spot = secretSpot();
    if (spot && spot.space) {
      if (spot.id === 'train') { startRide(); return; }
      if (spot.id === 'dreidel') { P.terrace.dreidel.spin(14 + Math.random() * 6); sound('dreidel'); if (!dreidelBell) { dreidelBell = true; W.burst([P.terrace.dreidel.x, 3, P.terrace.dreidel.z], ['#2ea8ff', '#ffffff', '#d9dde6'], 18); } return; }
      if (spot.id === 'rack') { snowGlobe(); return; }
    }
    startHop();
  }));
  offs.push(keys.onUp('space', () => { if (mode === 'clip') spaceAtClip = false; }));
  offs.push(keys.on('click', () => {
    if (ui.menu.open || mode === 'enter' || mode === 'intro' || mode === 'pop') return;
    if (mode === 'walk') {
      const spot = secretSpot();
      if (spot && spot.click) { if (spot.id === 'bend') cycleBend(); else if (spot.id === 'rack') cycleHat(); return; }
    }
    if (mode === 'walk' || mode === 'clip') zipNext();
  }));
  offs.push(keys.on('f', () => { if (!ui.menu.open && alive) hint(); }));
  offs.push(keys.on('g', () => { if (!alive) return; if (ui.menu.open) closeMenu(); else openMenu(); }));

  function startHop() {
    if (hop) return;
    hop = { t: 0, dur: bendK.hopDur, h: bendK.hop };
    K.squash = 0.7;
    sound('hop');
  }

  // ───────────────────────── beat clock → the world ─────────────────────────
  let lampK = 0;
  offs.push(music.onBeat((n, lb) => {
    beatN = n;
    const s = { energy: 0.3, visible: true };
    for (const p of PLACES) {
      const d = Math.hypot(K.x - p.mat[0], K.z - p.mat[2]);
      s.energy = d < 16 ? 1 : 0.3;
      s.visible = Math.hypot(camT.x - p.lm[0], camT.z - p.lm[2]) < 42;
      const lm = LM[p.id]; if (lm && lm.onBeat) { try { lm.onBeat(n, lb, s); } catch (err) { console.error('[world] onBeat', p.id, err); } }
    }
    if (n % 4 === 0) {
      lampK = 1;
      const bar = Math.floor(n / 4);
      const ci = bar % 4;
      if (ci < 3 && !reduced() && mode !== 'intro') cablePulse(ci, true);
    }
  }));

  // ───────────────────────── badges ─────────────────────────
  function refreshBadges(hereId) {
    const here = hereId || (mode === 'clip' && clipP ? clipP.id : (nearestPlace(9) || {}).id);
    let n = 0;
    for (const p of PLACES) {
      const played = isPlayed(p.id) && (shownMap[p.id] || 0) > 0;
      if (played) n++;
      ui.setBadge(p.id, { played, stars: Math.min(starsOf(p.id), shownMap[p.id] || 0), here: here === p.id, next: suggest && suggest.id === p.id && here !== p.id, angle: suggest && suggest.id === p.id ? compassAngle(p) : null });
    }
    ui.setCount(n);
  }
  function compassAngle(p) {
    const a = S.project([p.mat[0], p.mat[1], p.mat[2]]), b = S.project([K.x, K.y, K.z]);
    return Math.atan2(a.x - b.x, -(a.y - b.y)) / D2R;
  }
  function refreshLamps() { P.plaza.topper.setLamps(PLACES.map((p) => ((shownMap[p.id] || 0) > 0 ? p.color : null))); }
  // first-time load: a game completed elsewhere (or before) counts once its stars have been shown
  refreshLamps();

  // ───────────────────────── the frame ─────────────────────────
  let lastBadgeT = 0, shootT = 25 + Math.random() * 15, weatherT = 0, giftCD = 0, stillT = 0, trainPuff = 0;
  const tmpV = new THREE.Vector3();
  offs.push(S.onFrame((dt, t) => {
    if (!alive) return;
    music.update(dt);
    if (mode === 'intro') stepIntro(dt);
    suggest = suggested();
    stepKip(dt, t);
    if (camBack > 0) camBack -= dt;
    // idle → crane (5 s, never clipped in, never before the first clip-in)
    idleT += dt;
    const anyDown = ['left', 'right', 'up', 'down', 'space', 'click'].some((k) => keys.isDown(k));
    if (anyDown) idleT = 0;
    if (mode === 'walk' && everClipped && idleT > 5 && !ui.menu.open) craneT = 1; else if (craneT > 0 && (mode !== 'walk' || idleT < 5)) { craneT = 0; camBack = 0.4; }
    if (skyBeat) { skyBeat.t -= dt; if (skyBeat.t <= 0) skyBeat = null; }
    if (nudge) { nudge.t += dt; if (nudge.t > 1.2) nudge = null; }
    placeCam(dt, t, false);
    // landmarks + life
    const sv = { energy: 1, visible: true };
    for (const p of PLACES) { const lm = LM[p.id]; if (!lm) continue; sv.visible = Math.hypot(camT.x - p.lm[0], camT.z - p.lm[2]) < 42; try { lm.update(dt, t, sv); } catch (err) { console.error('[world] lm', p.id, err); } }
    P.plaza.updateTree(dt, t, Math.max(0, Math.cos(music.beatPhase * TAU)) * ((beatN % 2) === 0 ? 1 : 0.3));
    P.plaza.updateGifts(dt);
    const tr = P.train.update(dt, mode === 'ride' ? null : K, mode === 'ride');
    trainPuff -= dt;
    if (tr.moving && trainPuff <= 0) { trainPuff = 0.5; const e = tr.engine; smoke.puff(e.x, 2.0, e.z, { size: 0.35, life: 2 }); }
    lampK = Math.max(0, lampK - dt / 0.3); P.lamps.pulse(lampK);
    P.terrace.updateFlames(t);
    const face = P.terrace.updateDreidel(dt, t); if (face >= 0) W.burst([P.terrace.dreidel.x, 2.6, P.terrace.dreidel.z], ['#2ea8ff', '#ffffff'], 6 + face * 4);
    P.secrets.updateSnowmen(dt);
    P.actors.update(dt, t, K, sv);
    P.collect.update(dt, t, K);
    // hole glows: guidance gold on the suggested world, soft white once played
    PLACES.forEach((p, i) => {
      const [x, y, z] = p.mat;
      if (suggest && p.id === suggest.id && !(mode === 'clip' && clipP === p)) glows.set(holeGlow + i, x, y + 0.35, z, '#ffcf33', 1.5 + (reduced() ? 0 : 0.5 * Math.sin(t * TAU * 0.7)), 4.2);
      else if (isPlayed(p.id)) glows.set(holeGlow + i, x, y + 0.3, z, '#ffffff', 0.55, 3.4);
      else glows.hide(holeGlow + i);
    });
    // effects
    stepPulses(dt);
    sparks.update(dt);
    ripples.update(dt);
    smoke.update(dt, gust * 1.5);
    prints.update(t);
    weather(dt, t);
    snow.update(dt, t, camT.x, camT.z, reduced(), viewH * S.renderer.getPixelRatio(), CAM_FOV);
    for (let i = 0; i < 5; i++) if (fill[i] < fillTarget[i]) fill[i] = Math.min(fillTarget[i], fill[i] + dt / 2);
    const dm = map.sky.doodleMat; if (dm) for (let i = 0; i < 5; i++) dm.uniforms.fill.value[i] = fill[i];
    auroraBoost = Math.max(0, auroraBoost - dt);
    map.sky.update(t, { still: reduced(), aurora: auroraBoost > 0 ? 0.6 : weatherAurora });
    shootingStars(dt);
    // the GO guard: SPACE must be up at the clip-in, and ≥ 350 ms must pass
    if (mode === 'clip') {
      const wait = !(S.time - clipT >= GO_GUARD && !spaceAtClip);
      if (!wait && !goArmed) { goArmed = true; ui.goWait(false); ui.rail('clip'); }
      // onboarding: after 2 s on the mat without SPACE, the SPACE key bounces over Kip
      if (goArmed && S.time - Math.max(goShownAt, anyKeyT) > (sget('wentIn', false) ? 6 : 1.5)) ui.spacePin(tmpV.set(K.x, K.y + 2.2, K.z)); else ui.spacePin(null);
      // docking: Kip low on screen → dock away from him
      const kp = S.project([K.x, K.y, K.z]);
      ui.goDock(kp.y > viewH * 0.7 ? (kp.x < viewW / 2 ? 'right' : 'left') : null);
    }
    // nearest ribbon sign (none while the GO prompt is up)
    if (forcedSign) { forcedSign.t -= dt; if (forcedSign.t <= 0) forcedSign = null; }
    if (mode === 'walk' || mode === 'zip' || mode === 'ride') {
      const np = forcedSign ? forcedSign.p : nearestPlace(9);
      const cur = np;
      if (cur) ui.sign(cur, Math.min(starsOf(cur.id), shownMap[cur.id] || 0), [cur.lm[0], cur.top + 0.6, cur.lm[2]]);
      else if (!nearestPlace(12)) ui.sign(null);
    }
    // glitch cave
    if (glitchT > 0) { glitchT -= dt; pipe.fx.glitch = reduced() ? 0 : clamp01(glitchT / 4) * 1; ui.fade('#f84bf7', reduced() ? 0.18 * clamp01(glitchT) : 0); if (glitchT <= 0) { pipe.fx.glitch = 0; ui.fade('#f84bf7', 0); } }
    // enter transition (1.2 s): Kip dives into the hole, the world tints to the game's colour
    if (mode === 'enter') {
      enterT += dt;
      const k = clamp01(enterT / 1.2);
      pipe.fx.tintK = k; pipe.fx.fade = clamp01((enterT - 0.8) / 0.4);
      ui.fade(clipP ? clipP.color : '#0b1240', pipe.tier === 'low' ? k * 0.85 : 0);
    } else if (fadeK > 0) { fadeK = Math.max(0, fadeK - dt / 0.6); ui.fade('#0b1240', fadeK); }
    if (t - lastBadgeT > 0.15) { lastBadgeT = t; refreshBadges(); }
    glows.commit();
  }));

  function stepKip(dt, t) {
    bumpCD -= dt; giftCD -= dt;
    const inputOK = !ui.menu.open && (mode === 'walk' || mode === 'clip');
    let ix = 0, iz = 0;
    if (inputOK) { ix = (keys.isDown('right') ? 1 : 0) - (keys.isDown('left') ? 1 : 0); iz = (keys.isDown('down') ? 1 : 0) - (keys.isDown('up') ? 1 : 0); }
    const il = Math.hypot(ix, iz);
    if (il) { ix /= il; iz /= il; holdT += dt; stillT = 0; } else { holdT = 0; stillT += dt; }
    K.scale += (bendK.scale - K.scale) * Math.min(1, dt * 6);
    if (mode === 'pop') {
      popT += dt / 0.5;
      const k = Math.min(1, popT);
      const gy = surfaceAt(K.x, K.z, 9).y;
      K.y = gy + (k < 0.5 ? -1 + easeOut(k / 0.5) * 2.6 : 1.6 * (1 - ((k - 0.5) / 0.5) ** 2));
      K.yaw += dt * 12 * (1 - k);
      if (k >= 1) { K.y = gy; K.squash = 0.75; sound('land'); mode = 'walk'; K.yaw = 0; afterPop(); }
      kip.update(dt, t, groundAt, reduced());
      return;
    }
    if (mode === 'intro') { K.hidden = true; kip.update(dt, t, groundAt, reduced()); return; }
    if (mode === 'zip') {
      zip.s += 40 * dt;
      pointAt(zip.segs, zip.s, _pt);
      const px = K.x, pz = K.z;
      K.x = _pt[0]; K.z = _pt[2]; K.y = surfaceAt(K.x, K.z, K.y).y + 0.3;
      if (Math.hypot(K.x - px, K.z - pz) > 1e-3) K.yaw = Math.atan2(K.x - px, K.z - pz);
      K.speed = 24; K.run = true; K.vx = (K.x - px) / Math.max(dt, 1e-4); K.vz = (K.z - pz) / Math.max(dt, 1e-4);
      sparks.sparkle(K.x, K.y + 0.2, K.z, '#ffcf33', 0.5, 0.9, 3);
      if (zip.s >= zip.L) { const d = zip.dest; zip = null; K.vx = K.vz = 0; K.y = surfaceAt(K.x, K.z, 9).y; mode = 'walk'; clipIn(d); }
      kip.update(dt, t, groundAt, reduced());
      return;
    }
    if (mode === 'ride') {
      const cars = P.train.cars, car = cars[5] && cars[5].visible ? cars[5] : cars[4];
      K.x = car.position.x; K.z = car.position.z; K.y = 1.45; K.yaw = car.rotation.y + Math.PI / 2; K.speed = 0;
      K.vx = K.vz = 0;
      if (ride) { const a = P.train.angle(); const da = ((a - ride.a0) % TAU + TAU) % TAU; if (da < ride.last) ride.laps++; ride.last = da; if (ride.laps >= 1) endRide(); }
      kip.update(dt, t, groundAt, reduced());
      return;
    }
    if (mode === 'enter') {
      const k = clamp01(enterT / 0.7);
      K.x += (clipP.mat[0] - K.x) * Math.min(1, dt * 8); K.z += (clipP.mat[2] - K.z) * Math.min(1, dt * 8);
      K.y = clipP.mat[1] + Math.sin(k * Math.PI) * 1.4 - (k >= 1 ? (enterT - 0.7) * 6 : 0);
      K.hidden = enterT > 0.95;
      kip.update(dt, t, groundAt, reduced());
      return;
    }
    // walk / clip
    const surf = surfaceAt(K.x, K.z, K.y);
    const ice = surf.kind === 'ice';
    K.surf = surf.kind;
    // a gentle run ramp: brisk at once, easing up to a fast run after ~1.5 s of holding (crossing the board ≈ 7 s)
    const runK = ice ? 0 : smooth((holdT - 0.35) / 1.3);
    const run = runK > 0.5;
    // phones: the camera is closer, so the same speed reads as a blur; walk a bit slower there
    const vmax = (ice ? 19 : lerp(13, 21, runK)) * (bend === 'tiny' ? 0.8 : 1) * (viewH < 480 ? 0.72 : 1);
    const acc = ice ? 18 : 80, brk = ice ? 1.6 : 90;
    if (il) {
      const tx = ix * vmax, tz = iz * vmax;
      const dx = tx - K.vx, dz = tz - K.vz, dl = Math.hypot(dx, dz), step = acc * dt;
      if (dl <= step) { K.vx = tx; K.vz = tz; } else { K.vx += (dx / dl) * step; K.vz += (dz / dl) * step; }
      // spin on ice: opposite arrow at speed
      if (ice && spin <= 0 && (K.vx * ix + K.vz * iz) < -5) { spin = 0.6; sound('shhk'); }
    } else {
      const sp = Math.hypot(K.vx, K.vz);
      if (sp > 0) { const ns = Math.max(0, sp - brk * dt); K.vx *= ns / sp; K.vz *= ns / sp; }
    }
    // clipped in with no input: settle into the hole
    if (mode === 'clip' && !il && clipP) { K.x += (clipP.mat[0] + 0.2 - K.x) * Math.min(1, dt * 4); K.z += (clipP.mat[2] + 0.2 - K.z) * Math.min(1, dt * 4); }
    let nx = K.x + K.vx * dt, nz = K.z + K.vz * dt;
    // colliders
    const kr = 0.55 * K.scale;
    let bumped = null;
    for (const c of colliders) {
      const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), rr = c.r + kr;
      if (d < rr) {
        const ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0;
        nx = c.x + ux * rr; nz = c.z + uz * rr;
        const vn = K.vx * ux + K.vz * uz; if (vn < 0) { K.vx -= vn * ux * 1.3; K.vz -= vn * uz * 1.3; }
        if (-vn > 3) bumped = c;
      }
    }
    // gifts at the tree's foot
    for (let i = 0; i < P.plaza.gifts.length; i++) {
      const g = P.plaza.gifts[i]; const dx = nx - g.x, dz = nz - g.z, d = Math.hypot(dx, dz), rr = g.s * 0.55 + kr;
      if (d < rr && d > 1e-4) { nx = g.x + (dx / d) * rr; nz = g.z + (dz / d) * rr; if (giftCD <= 0 && P.plaza.bumpGift(i)) { giftCD = 0.3; sound('gift'); } }
    }
    // slopes + bounds: slide along
    if (blocked(nx, nz)) {
      if (!blocked(nx, K.z)) { nz = K.z; K.vz = 0; }
      else if (!blocked(K.x, nz)) { nx = K.x; K.vx = 0; }
      else { nx = K.x; nz = K.z; K.vx = K.vz = 0; }
    }
    if (bumped && bumpCD <= 0) {
      bumpCD = 0.4; K.squash = 0.8; sound('bump');
      sparks.sparkle(nx, K.y + 1.2, nz, '#ffdd17', 0.5, 0.6, 3); sparks.sparkle(nx + 0.3, K.y + 1.4, nz, '#ffffff', 0.5, 0.5, 3);
      if (bumped.snowman) bumpSnowman(bumped);
    }
    const moved = Math.hypot(nx - K.x, nz - K.z);
    K.x = nx; K.z = nz;
    K.speed = moved / Math.max(dt, 1e-4); K.run = run && K.speed > 15;
    // heading
    if (spin > 0) { spin -= dt; K.yaw += dt * (TAU * 2 / 0.6); }
    else if (K.speed > 0.5 || il) {
      const want = il ? Math.atan2(ix, iz) : Math.atan2(K.vx, K.vz);
      let d = ((want - K.yaw + Math.PI * 3) % TAU) - Math.PI;
      if (Math.abs(d) > 2.8 && il) K.squash = 1.15;
      K.yaw += clamp(d, -16 * dt, 16 * dt);
    }
    // height: ground smoothing + hop
    const s2 = surfaceAt(K.x, K.z, K.y);
    let base = K.baseY == null ? s2.y : K.baseY;
    base += (s2.y - base) * Math.min(1, dt / 0.08);
    K.baseY = base;
    let hy = 0;
    if (hop) {
      hop.t += dt;
      const k = hop.t / hop.dur;
      hy = k < 0.5 ? (1 - Math.pow(1 - k * 2, 2)) * hop.h : (1 - Math.pow((k - 0.5) * 2, 2)) * hop.h;
      K.squash = k < 0.5 ? 1.15 : 1.05;
      if (k >= 1) {
        hop = null; hy = 0; K.squash = 0.8; sound(s2.kind === 'ice' ? 'shhk' : 'land');
        smoke.puff(K.x, base + 0.1, K.z, { size: 0.35, life: 0.8, vy: 0.4 });
        if (s2.kind === 'ice' && !reduced()) spin = 0.6;
      }
    }
    K.y = base + hy; K.air = hy > 0.05 ? 1 : 0;
    // steps, prints, sounds
    if (K.speed > 0.6 && !hop) {
      stepAcc += K.speed * dt;
      const per = (K.run ? 0.2 : 0.26) * K.speed;
      if (stepAcc > per && s2.kind !== 'ice') {
        stepAcc = 0;
        if (s2.kind === 'wood' || s2.kind === 'steps') sound('wood');
        else if (s2.kind === 'trace' || s2.kind === 'pad') sound('traceStep');
        else sound('step', printSide > 0 ? 1 : 0);
      }
      printAcc += moved;
      if (printAcc > 0.45 && s2.kind === 'snow' && K.y < 0.3) {
        printAcc = 0; printSide = -printSide;
        const ox = Math.cos(K.yaw) * 0.16 * printSide, oz = -Math.sin(K.yaw) * 0.16 * printSide;
        prints.add(K.x + ox, s2.y, K.z + oz, K.yaw, t);
      }
      if (K.run) { runPuff -= dt; if (runPuff <= 0) { runPuff = 0.15; smoke.puff(K.x - Math.sin(K.yaw) * 0.5, base + 0.1, K.z - Math.cos(K.yaw) * 0.5, { size: 0.22, life: 0.6, vy: 0.5, color: '#ffffff' }); } }
      if (s2.kind === 'ice' && K.speed > 6) { iceSpray -= dt; if (iceSpray <= 0) { iceSpray = 0.05; sparks.sparkle(K.x - Math.sin(K.yaw) * 0.4, base + 0.1, K.z - Math.cos(K.yaw) * 0.4, '#ffffff', 0.4, 0.35, 2); } }
    }
    // vias: pentatonic ticks, ≤ 1 per beat
    for (const [vx, vz] of map.viaPts) {
      if (Math.abs(vx - K.x) < 0.5 && Math.abs(vz - K.z) < 0.5) { const key = vx * 1000 + vz; if (!viaCD.has(key) || t - viaCD.get(key) > 1) { viaCD.set(key, t); if (lastViaBeat !== beatN) { lastViaBeat = beatN; sound('via', Math.floor(Math.abs(vx + vz))); } } }
    }
    // banana piano bridge (the resistor bridge's 8 planks)
    const b = bridgeAt(K.x, K.z);
    if (b && b.id === 'resistor' && s2.kind === 'wood') {
      const pi = clamp(Math.floor((K.x - b.x0) / ((b.x1 - b.x0) / 8)), 0, 7);
      if (pi !== plank) { plank = pi; sound('plank', [65, 67, 69, 70, 72, 74, 76, 77][pi]); if (!plankRun) plankRun = new Set(); plankRun.add(pi); }
      if (plankRun && plankRun.size === 8 && !pianoDone) { pianoDone = true; sset('piano', true); W.burst([(BRIDGES[0].x0 + BRIDGES[0].x1) / 2, 2, BRIDGES[0].z], ['#ec1b31', '#f16921', '#ffdd17', '#2ab573', '#2ea8ff', '#9a47ff'], 40); ui.toast('note', 'PIANO BRIDGE', { color: '#2ab573' }); sound('unlock'); }
    } else { plank = -1; plankRun = null; }
    // glitch cave: walk into the icefall
    if (Math.hypot(K.x - P.secrets.cave.x, K.z - P.secrets.cave.zIn) < 2.2 && glitchT <= 0) {
      glitchT = 4; sound('glitch');
      if (!caveDone) { caveDone = true; sset('cave', true); later(800, () => { setHat('pink'); ui.toast('invader', 'PINK KEYCAP', { pink: true }); sound('unlock'); }); }
    }
    // collectibles
    for (const bl of P.collect.bells) {
      if (bl.got || (bl.sky && !bl.dropped)) continue;
      if (bl.fall != null && bl.fall < 1) continue;
      if (Math.hypot(bl.x - K.x, bl.z - K.z) < 1.1 && Math.abs(bl.y - (K.y + 0.8)) < 1.4) collectBell(bl);
    }
    for (const g of P.collect.gelt) if (!g.got && Math.hypot(g.x - K.x, g.z - K.z) < 1.1 && Math.abs(g.y - (K.y + 0.6)) < 1.4) collectGelt(g);
    // mats: clip in / out
    if (mode === 'walk' && !hop) {
      for (const p of PLACES) if (Math.hypot(K.x - p.mat[0], K.z - p.mat[2]) < MAT_IN && Math.abs(K.y - p.mat[1]) < 0.6) { clipIn(p); break; }
    } else if (mode === 'clip' && clipP && Math.hypot(K.x - clipP.mat[0], K.z - clipP.mat[2]) > MAT_OUT) unclip();
    if (mode === 'clip' && clipP) K.tailTo = tmpTail.set(clipP.mat[0], clipP.mat[1] + 0.08, clipP.mat[2]); else K.tailTo = null;
    // idles
    if (mode === 'walk' && !il && !hop) idles(dt, t); else { K.eyeX = 0; idleStage = 0; ui.walkPin(null); }
    K.vx = moved > 0 ? K.vx : K.vx; K.vz = K.vz;
    kip.update(dt, t, groundAt, reduced());
  }
  const tmpTail = new THREE.Vector3();
  function groundAt(x, z) { return surfaceAt(x, z, 9).y; }
  function bumpSnowman(c) {
    const men = P.secrets.snowmen;
    const i = men.findIndex((m) => m.x === c.x && m.z === c.z);
    if (i < 0) return;
    men[i].wob = 0;
    sound('choir', [65, 69, 72][i]);
    if (choirDone) return;
    if (i === choirIdx) choirIdx++; else choirIdx = i === 0 ? 1 : 0;
    if (choirIdx === 3) {
      choirDone = true; sset('choir', true);
      later(500, () => { music.play('choir', 65); music.play('choir', 69); music.play('choir', 72); men.forEach((m) => { m.hat.visible = true; m.wob = 0; }); ui.toast('note', 'SNOW CHOIR', { color: '#2ab573' }); });
    }
  }
  if (choirDone) P.secrets.snowmen.forEach((m) => { m.hat.visible = true; });
  if (totalBells() >= 6) P.secrets.rack.obj.visible = true;
  if (totalBells() >= 18) P.train.setPassenger(true);
  if (hatsOn) kip.setHat(hatsOn);
  function idles(dt, t) {
    const it = S.time - anyKeyT;
    K.eyeX = it > 3 && it < 7 ? Math.sin((it - 3) * 2.2) : 0;
    if (it > 7 && idleStage < 1) { idleStage = 1; sparks.sparkle(K.x, K.y + 1.6, K.z, '#ffffff', 1.2, 0.4, 2); later(1100, () => { if (idleStage === 1) { sound('sneeze'); K.squash = 0.85; smoke.puff(K.x, K.y + 1.5, K.z, { size: 0.25, life: 0.6, vy: 0.6, color: '#ffffff' }); } }); }
    if (it > 12 && idleStage < 2) { idleStage = 2; for (let i = 0; i < 4; i++) later(i * 625, () => { if (idleStage === 2) { K.squash = 0.82; sound('tap'); ripples.add(K.x, K.y + 0.05, K.z, 1.2); } }); }
    if (it > 30 && idleStage < 3) { idleStage = 3; if (suggest) pulse(to3(routeFrom(K.x, K.z, suggest.id), 0.12), { speed: 16 }); }
    // wordless nudge: the arrow keycaps circle Kip while he waits; soon at first, rarely once the player has walked
    ui.walkPin(it > (firstMove ? 16 : 1.2) ? walkAt.set(K.x, K.y + 0.6, K.z) : null);
  }

  // ───────────────────────── weather + shooting stars ─────────────────────────
  let weatherAurora = 0.3, gustSaid = false;
  function weather(dt) {
    weatherT = (weatherT + dt) % 180;
    let amount = 1, slant = 0, aur = 0.3;
    if (!reduced()) {
      if (weatherT >= 90 && weatherT < 102) { amount = 1.6; slant = 0.45; if (!gustSaid) { gustSaid = true; sound('wind'); } }
      else if (weatherT >= 102 && weatherT < 152) { amount = 0.2; aur = 0.5; gustSaid = false; }
    }
    gust += ((slant > 0 ? 1 : 0) - gust) * Math.min(1, dt * 1.5);
    snowBoost = Math.max(0, snowBoost - dt * 1.5);
    snow.set({ amount: (bend === 'big' ? 2.5 : amount) + snowBoost, slant, speed: globeT > 0 ? -1.5 : 1 });
    if (globeT > 0) { globeT -= dt; if (!reduced()) S.bump(2); }
    weatherAurora += (aur - weatherAurora) * Math.min(1, dt * 0.5);
  }
  const shootBase = glows.alloc(6);
  let shoot = null;
  function shootingStars(dt) {
    shootT -= dt * (weatherT >= 102 && weatherT < 152 ? 1.6 : 1);
    if (shootT <= 0 && !shoot && mode !== 'intro') {
      shootT = 25 + Math.random() * 15;
      shoot = { t: 0, x0: -90 + Math.random() * 60, y0: 95, z: -170, dir: 1 };
      sound('shooting');
    }
    if (!shoot) return;
    shoot.t += dt / 1.2;
    const k = shoot.t;
    for (let i = 0; i < 6; i++) {
      const kk = k - i * 0.04;
      if (kk < 0 || kk > 1) { glows.hide(shootBase + i); continue; }
      glows.set(shootBase + i, shoot.x0 + kk * 110, shoot.y0 - kk * 30 + Math.sin(kk * 9) * (i ? 1.5 : 0), shoot.z, i ? '#ffe9a8' : '#ffffff', (i ? 2.4 : 4) * (1 - i * 0.12), (i ? 3 : 5) * (1 - i * 0.1));
    }
    if (k >= 1.25) {
      for (let i = 0; i < 6; i++) glows.hide(shootBase + i);
      shoot = null;
      // a wish: standing still under a shooting star drops a Banana Bell near Kip (max 3)
      if (mode === 'walk' && stillT > 1) {
        const b = P.collect.bells.find((x) => x.sky && !x.dropped && !x.got);
        if (b) {
          for (let tries = 0; tries < 20; tries++) {
            const a = Math.random() * TAU, r = 3 + Math.random() * 5, x = K.x + Math.cos(a) * r, z = K.z + Math.sin(a) * r;
            if (blocked(x, z)) continue;
            const s = surfaceAt(x, z, 9); if (s.kind === 'ice') continue;
            if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.6)) continue;
            b.x = x; b.z = z; b.y = s.y + 1; b.dropped = true; b.fall = 0;
            break;
          }
        }
      }
    }
  }

  // ───────────────────────── host bar touches (icons, labels) ─────────────────────────
  if (kit.el) {
    const t = kit.el.querySelector('.mmk-hud__title'); if (t) { t.setAttribute('aria-label', 'Makey Holiday World'); t.title = 'Makey Holiday World'; t.setAttribute('role', 'img'); }
    const label = () => {
      const s = kit.el.querySelector('.mmk-iconbtn--sound'); if (s) { s.setAttribute('aria-label', 'Sound on/off'); s.title = 'Sound on/off'; }
      const p = kit.el.querySelector('.mmk-iconbtn--pause'); if (p) { p.setAttribute('aria-label', 'Pause'); p.title = 'Pause'; }
    };
    label();
    const sb = kit.el.querySelector('.mmk-iconbtn--sound');
    if (sb) { sb.addEventListener('click', label); offs.push(() => sb.removeEventListener('click', label)); }
  }
  ctx.progress && ctx.progress(0, 'world');
  // ── start: the fly-over (first visit this session), a return from a game, or a plain pop-out ──
  if (fromId) startReturn(fromId);
  else if (!seenIntro && !reduced()) startIntro();
  else { popOut(SPAWN[0], SPAWN[1]); if (reduced()) fadeK = 1; }
  refreshBadges();

  // ───────────────────────── test hooks ─────────────────────────
  let isoSave = null;
  window.__game = {
    level: 1,
    state: () => ({ scr: (() => { const v = new THREE.Vector3(K.x, K.y + 0.8, K.z).project(camera); return [+v.x.toFixed(2), +v.y.toFixed(2)]; })(), x: +K.x.toFixed(2), y: +K.y.toFixed(2), z: +K.z.toFixed(2), mode, clipped: clipP && clipP.id, goLive: mode === 'clip' && goArmed && S.time - clipT >= GO_GUARD, suggested: suggest && suggest.id, bells: totalBells(), gelt: geltGot.size, played: PLACES.filter((p) => isPlayed(p.id)).map((p) => p.id), stats: pipe.stats() }),
    stats: () => pipe.stats(),
    win: () => { ctx.complete({ stars: 3 }); },
    /** Screenshots (cover images): hold the camera at {tilt, span, tx, ty, tz}; null hands it back to the follow cam. */
    camera: (o) => { camOverride = o ? { rate: 30, ...o } : null; },
    /** Cover images: show only Kip (and the lights) on a flat key colour, or put the world back. */
    isolateKip: (color) => {
      if (color) {
        const keep = new Set(kip.parts);
        isoSave = { bg: scene.background, fog: scene.fog, vis: scene.children.map((o) => [o, o.visible]) };
        for (const o of scene.children) if (!keep.has(o) && !o.isLight) o.visible = false;
        scene.background = new THREE.Color(color); scene.fog = null;
      } else if (isoSave) {
        for (const [o, v] of isoSave.vis) o.visible = v;
        scene.background = isoSave.bg; scene.fog = isoSave.fog; isoSave = null;
      }
    },
    /** Cover-image staging: raw access to the scene (screenshot scripts only). */
    debug: () => ({ scene, camera, P, THREE, kip }),
    board: () => ({ B: { ...BOARD }, bridges: BRIDGES.map((b) => ({ ...b })), plaza: PLAZA && PLAZA.slice ? PLAZA.slice() : PLAZA, z0: BOARD.z0, spawn: SPAWN.slice(), places: PLACES.map((p) => ({ id: p.id, mat: p.mat.slice(), lm: p.lm.slice() })) }),
    /** Walks Kip onto the nearest mat with held arrows (like a kid), waits for the GO guard, presses SPACE. */
    async bot() {
      G.noNavigate = true;
      const sleep = (ms) => new Promise((r) => win.setTimeout(r, ms));
      for (let i = 0; i < 80 && alive && mode === 'intro'; i++) { await keys.press('f', 60); await sleep(250); }
      for (let i = 0; i < 40 && alive && mode !== 'walk' && mode !== 'clip'; i++) await sleep(200);
      const target = PLACES.find((p) => p.id === 'cocoa-count');
      for (let i = 0; i < 600 && alive && !(mode === 'clip' && clipP === target); i++) {
        if (mode === 'clip' && clipP !== target) { await keys.press('up', 200); continue; }
        const dx = target.mat[0] - K.x, dz = target.mat[2] - K.z;
        const key = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
        await keys.press(key, clamp((Math.max(Math.abs(dx), Math.abs(dz)) / 10) * 800 / Math.max(1, kit.speed || 1), 40, 400));
      }
      for (let i = 0; i < 100 && alive && !(mode === 'clip' && goArmed && S.time - clipT >= GO_GUARD); i++) await sleep(100);
      await keys.press('space', 80);
      for (let i = 0; i < 30 && alive && mode !== 'enter'; i++) await sleep(100);
      ctx.complete({ stars: 3 });
      return { entered: mode === 'enter' };
    },
  };

  return {
    destroy() {
      if (!alive) return;
      alive = false;
      for (const id of timers) win.clearTimeout(id);
      if (releaseMenu) { try { releaseMenu(); } catch (_) { /* gone */ } }
      for (const off of offs) { try { off(); } catch (_) { /* gone */ } }
      music.destroy();
      ui.destroy();
      for (const m of Object.values(traceMeshes)) m.geometry.dispose();
      P.dispose(); map.dispose(); kip.dispose();
      for (const fx of [glows, ripples, smoke, snow, prints]) { try { fx.dispose(); } catch (_) { /* gone */ } }
      pipe.dispose(); M.dispose();
      S.destroy();
      if (window.__game) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
