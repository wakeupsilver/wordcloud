// MAKEY HOLIDAY — play/games/holiday-world-fx.js
// One-draw effect systems for the overworld (WORLD-DESIGN §10.2 "one glow system", instanced everything):
// glow points (HDR, so bloom picks them up), touch ripples (the box-back concentric rings), smoke puffs,
// fireworks, snowfall with gusts, footprints in the snow, and sparkle trails.

import { THREE } from './holiday-world-render.js';

/** Soft round glow sprites in one THREE.Points draw. Colours may exceed 1 (HDR) to bloom. */
export function createGlows(scene, max = 512, o = {}) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 400 }, mul: { value: 1 } },
    vertexShader: `attribute float aSize; attribute vec3 color; varying vec3 vC; uniform float scale;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * scale / -mv.z; gl_Position = projectionMatrix * mv; if (aSize <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec3 vC; uniform float mul;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = exp(-d * d * 4.5) * (1.0 - smoothstep(0.8, 1.0, d)); float core = exp(-d * d * 40.0);
        gl_FragColor = vec4((vC * a + vec3(core) * min(1.0, max(vC.r, max(vC.g, vC.b))) * 0.6) * mul, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, fog: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 5;
  scene.add(pts);
  let used = 0;
  const c = new THREE.Color();
  const api = {
    obj: pts, mat,
    /** Reserve n slots → base index. */
    alloc(n) { const b = used; used = Math.min(max, used + n); g.setDrawRange(0, used); return b; },
    set(i, x, y, z, color, k = 1, s = 1) {
      if (i >= max) return;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      c.set(color); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
      size[i] = s;
    },
    move(i, x, y, z) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; },
    k(i, color, k) { c.set(color); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; },
    size(i, s) { size[i] = s; },
    hide(i) { size[i] = 0; },
    commit() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aSize.needsUpdate = true; },
    setScale(viewH, fov) { mat.uniforms.scale.value = viewH / (2 * Math.tan((fov * Math.PI) / 360)); },
    dispose() { g.dispose(); mat.dispose(); pts.removeFromParent(); },
  };
  return api;
}

/** The touch ripple: 3 concentric rings, orange outside, yellow inside, 0 → 1.6 u over 0.45 s (instanced). */
export function createRipples(scene, max = 24) {
  const geo = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, premultipliedAlpha: true });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 4;
  scene.add(mesh);
  const live = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), Sv = new THREE.Vector3(), C = new THREE.Color();
  const cols = ['#f16921', '#ffb020', '#ffdd17'];
  return {
    mesh,
    add(x, y, z, size = 1.6, colors = cols) { for (let k = 0; k < 3; k++) { if (live.length >= max) live.shift(); live.push({ x, y, z, t: -k * 0.07, size: size * (1 - k * 0.22), col: colors[k % colors.length] }); } },
    update(dt) {
      let n = 0;
      for (let i = live.length - 1; i >= 0; i--) { live[i].t += dt; if (live[i].t > 0.5) live.splice(i, 1); }
      for (const r of live) {
        if (r.t < 0) continue;
        const k = r.t / 0.5, s = 0.1 + r.size * (1 - Math.pow(1 - k, 2));
        P.set(r.x, r.y + 0.05, r.z); Sv.set(s, 1, s); m4.compose(P, q, Sv); mesh.setMatrixAt(n, m4);
        C.set(r.col).multiplyScalar(1.6 * (1 - k)); mesh.setColorAt(n, C); n++;
      }
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}

/** Smoke puffs (chimneys, train, café steam): rise 1 u/s, grow, fade in 2.5 s. */
export function createSmoke(scene, max = 36) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.85, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  mesh.count = 0; mesh.frustumCulled = false;
  scene.add(mesh);
  const live = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), Sv = new THREE.Vector3(), C = new THREE.Color();
  return {
    puff(x, y, z, o = {}) { if (live.length >= max) live.shift(); live.push({ x, y, z, t: 0, s: o.size || 0.45, col: o.color || '#f2f4ff', life: o.life || 2.5, vx: o.vx || 0.25, vy: o.vy || 1 }); },
    update(dt, wind = 0) {
      let n = 0;
      for (let i = live.length - 1; i >= 0; i--) { const p = live[i]; p.t += dt; p.y += p.vy * dt; p.x += (p.vx + wind) * dt; if (p.t > p.life) live.splice(i, 1); }
      for (const p of live) {
        const k = p.t / p.life, s = p.s * (0.5 + k * 1.6) * (k > 0.75 ? 1 - (k - 0.75) * 3.2 : 1);
        P.set(p.x, p.y, p.z); Sv.setScalar(Math.max(0.01, s)); m4.compose(P, q, Sv); mesh.setMatrixAt(n, m4);
        C.set(p.col); mesh.setColorAt(n, C); n++;
      }
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}

/** Fireworks + sparkle trails drawn with the shared glow points. */
export function createSparks(glows, max = 200) {
  const base = glows.alloc(max);
  const live = [];
  let slot = 0;
  const take = () => { const i = base + slot; slot = (slot + 1) % max; return i; };
  const api = {
    /** A rocket from `from` to `to`, then a bloom in `color`. Returns the seconds until the bloom. */
    firework(from, to, color, o = {}) {
      const i = take();
      const dur = o.dur || 1.0;
      live.push({ i, kind: 'rocket', from, to, t: 0, dur, color, n: o.reduced ? 18 : (o.n || 40), reduced: !!o.reduced, onBloom: o.onBloom });
      return dur;
    },
    bloom(at, color, n = 40, reduced = false) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, e = Math.acos(2 * Math.random() - 1), sp = (reduced ? 2.2 : 6) * (0.75 + Math.random() * 0.25);
        live.push({ i: take(), kind: 'spark', x: at[0], y: at[1], z: at[2], vx: Math.sin(e) * Math.cos(a) * sp, vy: Math.cos(e) * sp, vz: Math.sin(e) * Math.sin(a) * sp, t: 0, life: 1.4 + Math.random() * 0.6, color: k % 5 === 0 ? '#ffffff' : color });
      }
    },
    /** A short-lived sparkle at a point (trails, pickups). */
    sparkle(x, y, z, color = '#ffffff', life = 0.6, size = 0.5, k = 3) {
      live.push({ i: take(), kind: 'dot', x, y, z, t: 0, life, color, size, k });
    },
    update(dt) {
      for (let j = live.length - 1; j >= 0; j--) {
        const p = live[j];
        p.t += dt;
        if (p.kind === 'rocket') {
          const k = Math.min(1, p.t / p.dur), e = 1 - Math.pow(1 - k, 2);
          const x = p.from[0] + (p.to[0] - p.from[0]) * e, y = p.from[1] + (p.to[1] - p.from[1]) * e, z = p.from[2] + (p.to[2] - p.from[2]) * e;
          glows.set(p.i, x, y, z, '#fff2c0', 4, 0.7);
          if (Math.random() < 0.6) api.sparkle(x, y, z, '#ffcf80', 0.35, 0.35, 2.5);
          if (k >= 1) { glows.hide(p.i); live.splice(j, 1); api.bloom(p.to, p.color, p.n, p.reduced); if (p.onBloom) p.onBloom(); }
        } else if (p.kind === 'spark') {
          p.vy -= 3.2 * dt; p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const f = 1 - p.t / p.life;
          if (f <= 0) { glows.hide(p.i); live.splice(j, 1); continue; }
          glows.set(p.i, p.x, p.y, p.z, p.color, 3.2 * f, 0.55);
        } else {
          const f = 1 - p.t / p.life;
          if (f <= 0) { glows.hide(p.i); live.splice(j, 1); continue; }
          glows.set(p.i, p.x, p.y, p.z, p.color, p.k * f, p.size * (0.5 + f * 0.5));
        }
      }
    },
    get busy() { return live.length; },
  };
  return api;
}

/** Falling snow around the camera target (one Points draw). Gust slant, amount and flake size are live. */
export function createSnow(scene, n0 = 260) {
  const pos = new Float32Array(n0 * 3);
  const fl = [];
  for (let i = 0; i < n0; i++) fl.push({ x: (Math.random() - 0.5) * 60, y: Math.random() * 30, z: (Math.random() - 0.5) * 40, v: 0.6 + Math.random() * 0.6, ph: Math.random() * 6.3, sw: 0.3 + Math.random() * 0.5 });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 400 }, sz: { value: 0.16 } },
    vertexShader: 'uniform float scale; uniform float sz; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, sz * scale / -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.55, 1.0, d); gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * a * 0.9, a * 0.9);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, premultipliedAlpha: true,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false; pts.renderOrder = 6;
  scene.add(pts);
  let amount = 1, slant = 0, speed = 1, big = 1;
  return {
    obj: pts,
    set(o) { if (o.amount != null) amount = o.amount; if (o.slant != null) slant = o.slant; if (o.speed != null) speed = o.speed; if (o.big != null) big = o.big; },
    update(dt, t, cx, cz, reduced, viewH, fov) {
      mat.uniforms.scale.value = viewH / (2 * Math.tan((fov * Math.PI) / 360));
      mat.uniforms.sz.value = 0.16 * big;
      const n = Math.max(0, Math.min(n0, Math.round(n0 * amount * (reduced ? 0.4 : 1))));
      const sp = speed * (reduced ? 0.4 : 1);
      for (let i = 0; i < n; i++) {
        const f = fl[i];
        f.y -= f.v * sp * dt; f.x += slant * f.v * sp * dt;
        if (f.y < -1) { f.y += 30; f.x = (Math.random() - 0.5) * 60; }
        if (f.x > 30) f.x -= 60; if (f.x < -30) f.x += 60;
        pos[i * 3] = cx + f.x + Math.sin(t * 0.7 + f.ph) * f.sw; pos[i * 3 + 1] = f.y; pos[i * 3 + 2] = cz + f.z;
      }
      g.setDrawRange(0, n);
      g.attributes.position.needsUpdate = true;
    },
    dispose() { g.dispose(); mat.dispose(); pts.removeFromParent(); },
  };
}

/** Sneaker prints in the snow: a ring buffer of instanced ovals that fade back into the snow over `life` s. */
export function createPrints(scene, max = 160, life = 14) {
  const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.09, 0.15, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ShapeGeometry(sh, 10).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = false;
  mat.onBeforeCompile = (sh2) => { sh2.fragmentShader = sh2.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vColor.r; diffuseColor.rgb = vec3(0.70, 0.76, 0.92);'); };
  scene.add(mesh);
  const born = new Float32Array(max).fill(-1e9);
  let head = 0, count = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sv = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  return {
    add(x, y, z, yaw, t) {
      E.set(0, yaw, 0); q.setFromEuler(E); P.set(x, y + 0.015, z); m4.compose(P, q, Sv);
      mesh.setMatrixAt(head, m4); born[head] = t;
      head = (head + 1) % max; count = Math.min(max, count + 1); mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    },
    update(t) {
      for (let i = 0; i < count; i++) { const k = Math.max(0, 1 - (t - born[i]) / life); C.setRGB(k * 0.7, 0, 0); mesh.setColorAt(i, C); }
      if (count) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}
