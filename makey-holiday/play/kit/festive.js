// MAKEY HOLIDAY — play/kit/festive.js
// Holiday props, effects and a remix ("BEND") panel for games built on the GameBender stage (stage25d.js).
// Everything is made through the stage (S.group, S.instanced, S.geo, S.mat, S.pin, S.onFrame, S.THREE), so
// S.destroy() frees it all. Style rules: docs/STYLE.md.
//
//   import { createStage25d } from '../kit/stage25d.js';
//   import * as F from '../kit/festive.js';
//   const S = createStage25d(root, kit, { ...F.stageLook('xmas2'), rail: [...], hud: [...], camera: F.CAMERA.winter });
//   const scene = F.winterBackdrop(S, { look: 'night' });
//   const snow  = F.snowfall(S, { count: 160 });
//   const tree  = F.xmasTree(S, { at: [0, 0, -3], h: 8, ornaments: 12, lit: false });
//   tree.setAllLit(true); tree.setLit(3, false); tree.ornamentAt(3)  // → Vector3 (for S.pin / S.burst)
//
// Every maker takes (S, opts) and returns { obj, ... }. Animated things animate themselves through S.onFrame
// (pass { auto: false } to drive them yourself with .update(dt, t)). Everything reads S.reducedMotion live:
// less motion = fewer, slower flakes, no rocket trails, steady (non-twinkling) lights, no chase.
// Draw calls: most props are ONE merged, vertex-colored mesh; repeated things are instanced; all glows are
// one THREE.Points each. A full winter scene with every prop is ~40 calls (budget 100).

/* ───────────────────────────── palette + bezel looks ───────────────────────────── */

export const INK = '#1f1a2e';

/** Holiday accents. They sit next to the brand tokens (shared/brand.css), not instead of them. */
export const HOLIDAY = Object.freeze({
  berry: '#e8112d',       // = --mm-red. Santa, ribbons, candy stripes
  berryDeep: '#a50c22',
  holly: '#1f9e5a',       // leaves, wreaths, the pine bezel
  pine: '#17784a',
  pineDeep: '#0b4a2a',
  pineLight: '#2fbf6e',
  snow: '#f5f9ff',        // snow is never pure white: it is a touch blue so white cards still pop
  snowShade: '#d6e3fa',
  frost: '#9fe0ff',
  ice: '#4cc3f0',
  gold: '#ffcf33',        // = --mm-yellow. stars, bells, coins
  goldDeep: '#e0a800',
  cocoa: '#8a4b2a',
  ginger: '#c97a3d',
  cream: '#fff4dc',
  candy: '#ff5fa2',       // = --mm-pink
  mint: '#8ef0d0',
  ember: '#ff8a1e',       // = --mm-orange. fire, window glow edges
  window: '#ffd66b',      // a lit window
  midnight: '#0b1240',
  plum: '#5b0ecc',        // = --path-ela
  bend: '#f84bf7',        // the remix / BEND color (GameBender "powers" pink)
});

/** Bulb / ornament / confetti mixes. */
export const BULBS = Object.freeze(['#ff3b4f', '#ffcf33', '#2ee6e6', '#8ec640', '#ff5fa2', '#ff8a1e']);
export const ORNAMENTS = Object.freeze(['#e8112d', '#ffcf33', '#2ee6e6', '#ff5fa2', '#f5f9ff', '#9a47ff', '#ff8a1e']);
export const SNOW_BURST = Object.freeze(['#ffffff', '#f5f9ff', '#cfefff', '#9fe0ff']);
export const GOLD_BURST = Object.freeze(['#ffcf33', '#ffe680', '#ffffff', '#e0a800']);
export const XMAS_BURST = Object.freeze(['#e8112d', '#1f9e5a', '#ffcf33', '#ffffff', '#2fbf6e']);

/** One bezel look per game. Pass to createStage25d via stageLook(key). hills = winterBackdrop far hills. */
export const FRAMES = Object.freeze({
  xmas1:   { name: 'Candy Red',     frame: '#e8112d', frameDark: '#7d0718', sky: ['#2b2f86', '#7b6fe0', '#ffc2d6'], ground: '#f2f7ff', look: 'dusk',  hills: ['#e4ecff', '#d2dcfb', '#f0d6f0', '#c9d4f5'] },
  xmas2:   { name: 'Pine Green',    frame: '#1f9e5a', frameDark: '#0b4a2a', sky: ['#0b1240', '#24418f', '#7fa6f0'], ground: '#e2ebfd', look: 'night', hills: ['#c4d2f6', '#b2c2ef', '#d4def8', '#a9b8ea'] },
  xmas3:   { name: 'Frost Blue',    frame: '#2fa8e8', frameDark: '#0b4f7d', sky: ['#56c2ff', '#c8eeff', '#fff2f7'], ground: '#f5f9ff', look: 'day',   hills: ['#ffffff', '#e2efff', '#d0e6ff', '#eef5ff'] },
  newyear: { name: 'Midnight Gold', frame: '#f5b400', frameDark: '#7a4d00', sky: ['#05081f', '#18206a', '#5a3aa8'], ground: '#c3cdf0', look: 'night', hills: ['#8f9bd6', '#7d89c9', '#a3aee0', '#6f7bbd'] },
  coding:  { name: 'Byte Orange',   frame: '#ff8a1e', frameDark: '#9a4508', sky: ['#3a2a8f', '#8a72e8', '#ffd2bf'], ground: '#eef4ff', look: 'dusk',  hills: ['#e4ecff', '#d8d2fb', '#f3dccd', '#c9d4f5'] },
  english: { name: 'Story Purple',  frame: '#7a2ee8', frameDark: '#3d0a8a', sky: ['#1c0c55', '#5b2fb8', '#ff9fcb'], ground: '#ebe7ff', look: 'dusk',  hills: ['#d9d2fb', '#c8bdf5', '#f0d2ec', '#bfb2ef'] },
  math:    { name: 'Aqua Count',    frame: '#0090b8', frameDark: '#004761', sky: ['#38b6e8', '#bfeaff', '#fff0dc'], ground: '#f2fbff', look: 'day',   hills: ['#ffffff', '#dff4ff', '#cbeeff', '#eef9ff'] },
});

/** Ready camera framings for a winter diorama (sky band visible above the hills). */
export const CAMERA = Object.freeze({
  winter: { fov: 24, tilt: 9, target: [0, 4.6, 0], fit: [31, 16.5], sway: 0.25 },
  close:  { fov: 26, tilt: 20, target: [0, 3.6, 1], fit: [24, 13.5], sway: 0.2 },
});

/** The createStage25d options for a FRAMES key: { frame, frameDark, sky, ground } (+ your extras). */
export function stageLook(key, extra = {}) {
  const f = FRAMES[key] || FRAMES.xmas1;
  return { frame: f.frame, frameDark: f.frameDark, sky: f.sky.slice(), ground: f.ground, ...extra };
}

/** Makey Makey keys a kid can assign in a key picker (F and G stay HINT and MENU). */
export const MAKEY_KEYS = Object.freeze(['up', 'down', 'left', 'right', 'space', 'click', 'w', 'a', 's', 'd']);
/** Kid-friendly key names for pins and cards: "← LEFT", "SPACE". */
export const KEY_WORD = Object.freeze({ up: '↑ UP', down: '↓ DOWN', left: '← LEFT', right: '→ RIGHT', space: 'SPACE', click: 'CLICK', w: 'W', a: 'A', s: 'S', d: 'D', f: 'F', g: 'G' });

/* ───────────────────────────── sounds ───────────────────────────── */

/** Short musical stings for kit.sfx (one note() call each, so they respect mute). Midi numbers. */
export const JINGLES = Object.freeze({
  bells:   [[76, 0.14], [76, 0.14], [76, 0.3], [0, 0.06], [76, 0.14], [76, 0.14], [76, 0.3], [0, 0.06], [76, 0.14], [79, 0.14], [72, 0.18], [74, 0.1], [76, 0.45]],
  twinkle: [[79, 0.08], [83, 0.08], [86, 0.08], [91, 0.22]],
  open:    [[72, 0.08], [76, 0.08], [79, 0.08], [84, 0.3]],
  ho:      [[55, 0.18], [0, 0.06], [55, 0.18], [0, 0.06], [60, 0.36]],
  boom:    [[48, 0.25], [60, 0.4]],
  midnight:[[72, 0.12], [76, 0.12], [79, 0.12], [84, 0.12], [88, 0.5]],
  off:     [[74, 0.1], [67, 0.2]],
});

/** Play a jingle on kit.sfx: playJingle(kit.sfx, 'bells'). A bell = triangle + a quiet sine 2 octaves up. */
export function playJingle(sfx, name = 'twinkle', { gain = 0.14, bell = true } = {}) {
  const seq = Array.isArray(name) ? name : JINGLES[name];
  if (!sfx || !seq) return 0;
  let t = 0;
  for (const [m, d] of seq) {
    if (m) {
      try { sfx.note(m, Math.max(0.12, d * 1.6), 'triangle', gain, t); if (bell) sfx.note(m + 24, Math.max(0.1, d), 'sine', gain * 0.35, t); } catch (_) { /* muted */ }
    }
    t += d;
  }
  return t;
}

/* ───────────────────────────── internals ───────────────────────────── */

const REG = new WeakMap();
/** Per-stage registry: textures we own and a cleanup hook that runs before S.destroy(). */
function reg(S) {
  let r = REG.get(S);
  if (r) return r;
  r = { tex: [], offs: [], vc: null, glow: null, dot: null, fw: null, css: false };
  REG.set(S, r);
  const destroy = S.destroy;
  S.destroy = function festiveDestroy(...a) {
    for (const off of r.offs.splice(0)) { try { off(); } catch (_) { /* gone */ } }
    for (const t of r.tex.splice(0)) { try { t.dispose(); } catch (_) { /* gone */ } }
    return destroy.apply(this, a);
  };
  return r;
}
const V = (a, d = [0, 0, 0]) => (Array.isArray(a) ? [a[0] || 0, a[1] || 0, a[2] || 0] : d.slice());

function canvasTex(S, size, draw) {
  const c = S.view.ownerDocument.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new S.THREE.CanvasTexture(c); t.colorSpace = S.THREE.SRGBColorSpace;
  reg(S).tex.push(t);
  return t;
}
function glowTex(S) {
  const r = reg(S);
  return r.glow || (r.glow = canvasTex(S, 64, (g, n) => {
    const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.85)');
    gr.addColorStop(0.45, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  }));
}
function dotTex(S) {
  const r = reg(S);
  return r.dot || (r.dot = canvasTex(S, 32, (g, n) => {
    const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  }));
}
/** The vertex-colored twin of S.mat(): same three-step toon ramp, so merged props match the kit's look. */
function vcMat(S) {
  const r = reg(S);
  if (!r.vc) r.vc = new S.THREE.MeshToonMaterial({ vertexColors: true, gradientMap: S.mat('#ffffff').gradientMap });
  return r.vc;
}

/**
 * Merge many parts into ONE vertex-colored geometry (one draw call).
 * parts: [{ g: fresh BufferGeometry (consumed + disposed), at, rot:[x,y,z], s: n|[x,y,z], color }]
 * A part without color keeps its own `color` attribute (e.g. the candy-cane spiral).
 */
export function mergeParts(S, parts) {
  const T = S.THREE;
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3(), c = new T.Color();
  const chunks = [];
  let total = 0;
  for (const pt of parts) {
    const g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
    p.set(...V(pt.at)); e.set(...V(pt.rot)); q.setFromEuler(e);
    if (Array.isArray(pt.s)) sc.set(pt.s[0], pt.s[1], pt.s[2]); else sc.setScalar(pt.s == null ? 1 : pt.s);
    m.compose(p, q, sc); g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    let col;
    if (pt.color == null && g.attributes.color) col = g.attributes.color.array;
    else { col = new Float32Array(n * 3); c.set(pt.color || '#ffffff'); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } }
    chunks.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, col, n });
    total += n;
    g.dispose(); pt.g.dispose();
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const ch of chunks) { pos.set(ch.pos, o * 3); nor.set(ch.nor, o * 3); col.set(ch.col, o * 3); o += ch.n; }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
/** mergeParts → a toon mesh added to parent (default scene). */
export function toy(S, parts, o = {}) {
  const mesh = new S.THREE.Mesh(mergeParts(S, parts), o.mat || vcMat(S));
  if (o.at) mesh.position.set(...V(o.at));
  (o.parent || S.scene).add(mesh);
  return mesh;
}
// fresh geometries for parts (never the cached S.geo ones: mergeParts disposes what it is given)
const G = {
  box: (S, w, h, d, r = 0) => (r > 0 ? S.geo.box(w, h, d, r).clone() : new S.THREE.BoxGeometry(w, h, d)),
  sph: (S, r, seg = 12) => new S.THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))),
  cyl: (S, rt, rb, h, seg = 14) => new S.THREE.CylinderGeometry(rt, rb, h, seg),
  cone: (S, r, h, seg = 9) => new S.THREE.ConeGeometry(r, h, seg),
  torus: (S, r, t, rs = 8, ts = 20) => new S.THREE.TorusGeometry(r, t, rs, ts),
};

/**
 * Soft glowing dots in one draw call (THREE.Points, additive). Used by lights, ornaments, windows, stars.
 * → { obj, set(i, x,y,z, color, k=1), dim(i, k), count(n), commit() }  k = brightness 0..1 (0 = off)
 */
export function glowPoints(S, max, o = {}) {
  const T = S.THREE;
  const g = new T.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), base = new Float32Array(max * 3);
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  // size is a world-space diameter: PointsMaterial wants it divided by tan(fov/2)
  const mt = new T.PointsMaterial({ size: (o.size || 1.4) / Math.tan((S.camera.fov * Math.PI) / 360), map: o.soft === false ? dotTex(S) : glowTex(S), vertexColors: true, transparent: true,
    depthWrite: false, blending: o.blend === 'normal' ? T.NormalBlending : T.AdditiveBlending, sizeAttenuation: true, opacity: o.opacity == null ? 1 : o.opacity });
  const pts = new T.Points(g, mt);
  pts.frustumCulled = false;
  pts.renderOrder = o.renderOrder == null ? 2 : o.renderOrder;
  (o.parent || S.scene).add(pts);
  g.setDrawRange(0, 0);
  const c = new T.Color();
  const api = {
    obj: pts, max,
    set(i, x, y, z, color = '#ffffff', k = 1) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      c.set(color); base[i * 3] = c.r; base[i * 3 + 1] = c.g; base[i * 3 + 2] = c.b;
      api.dim(i, k);
    },
    dim(i, k) { col[i * 3] = base[i * 3] * k; col[i * 3 + 1] = base[i * 3 + 1] * k; col[i * 3 + 2] = base[i * 3 + 2] * k; },
    count(n) { g.setDrawRange(0, Math.min(max, n)); },
    commit() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; },
  };
  return api;
}

function autoRun(S, o, update) {
  if (o.auto === false) return () => {};
  const off = S.onFrame(update);
  reg(S).offs.push(off);
  return off;
}
const darker = (S, hex, k) => '#' + new S.THREE.Color(hex).multiplyScalar(k).getHexString();

/* ───────────────────────────── weather + sky ───────────────────────────── */

/**
 * Falling snow: one Points draw. opts { count=160, area:[w,h,d]=[46,22,30], center:[0,0,-4], speed=1, size=0.34 }
 * Less motion → 35% of the flakes at 35% speed. → { obj, update, setAmount(0..1), setSpeed(k) }
 */
export function snowfall(S, o = {}) {
  const n0 = Math.max(1, Math.round((o.count == null ? 160 : o.count) * (S.tier === 'low' ? 0.6 : 1)));
  const [aw, ah, ad] = o.area || [46, 22, 30];
  const [cx, cy, cz] = V(o.center, [0, 0, -4]);
  const pts = glowPoints(S, n0, { size: o.size || 0.34, soft: false, blend: 'normal', parent: o.parent, renderOrder: 3 });
  const rnd = mulberry(o.seed || 7);
  const fl = [];
  for (let i = 0; i < n0; i++) fl.push({ x: (rnd() - 0.5) * aw, y: rnd() * ah, z: (rnd() - 0.5) * ad, v: 0.9 + rnd() * 1.3, ph: rnd() * 6.3, sw: 0.25 + rnd() * 0.6 });
  let amount = 1, speed = o.speed || 1;
  const color = o.color || '#ffffff';
  for (let i = 0; i < n0; i++) pts.set(i, 0, 0, 0, color, 1);
  function update(dt, t) {
    const rm = S.reducedMotion;
    const n = Math.round(n0 * amount * (rm ? 0.35 : 1));
    const sp = speed * (rm ? 0.35 : 1);
    for (let i = 0; i < n; i++) {
      const f = fl[i];
      f.y -= f.v * sp * dt;
      if (f.y < 0) { f.y += ah; f.x = (rnd() - 0.5) * aw; }
      const x = cx + f.x + Math.sin(t * 0.7 + f.ph) * f.sw;
      const ix = i * 3, P = pts.obj.geometry.attributes.position.array;
      P[ix] = x; P[ix + 1] = cy + f.y; P[ix + 2] = cz + f.z;
    }
    pts.count(n);
    pts.obj.geometry.attributes.position.needsUpdate = true;
  }
  update(0, 0); pts.commit();
  autoRun(S, o, update);
  return { obj: pts.obj, update, setAmount(k) { amount = Math.max(0, Math.min(1, k)); }, setSpeed(k) { speed = k; } };
}

/** Dim and tint the stage lights for a night or dusk scene (glows then pop). look: 'night' | 'dusk' | 'day' */
export function moodLight(S, look = 'night') {
  const L = { night: { hemi: [1.15, '#d0daff', '#7078c0'], sun: [1.1, '#c9d8ff'] }, dusk: { hemi: [1.45, '#ffe9f2', '#a99ad8'], sun: [1.6, '#ffe2c9'] }, day: { hemi: [1.6, '#ffffff', '#d8c8ff'], sun: [1.9, '#ffffff'] } }[look] || null;
  if (!L) return;
  S.scene.traverse((x) => {
    if (x.isHemisphereLight) { x.intensity = L.hemi[0]; x.color.set(L.hemi[1]); x.groundColor.set(L.hemi[2]); }
    else if (x.isDirectionalLight) { x.intensity = L.sun[0]; x.color.set(L.sun[1]); }
  });
}

/** Snow ground: a big snowy disc + soft drifts (2 draws). opts { color, r=90, drifts:[[x,z,r],…] } */
export function snowyGround(S, o = {}) {
  const T = S.THREE;
  const col = o.color || HOLIDAY.snow;
  const ground = new T.Mesh(new T.CircleGeometry(o.r || 90, 48).rotateX(-Math.PI / 2), S.mat(col));
  ground.userData.noCast = true;                     // receives the key light's shadows, never casts
  S.scene.add(ground);
  const spots = o.drifts || [[-17, -9, 3.2], [-12, -12, 2.4], [15, -10, 3], [20, -6, 2.6], [-22, -3, 2.8], [23, 1, 2.2], [-5, -14, 2.2], [7, -15, 2.6], [-19, 5, 2], [19, 7, 2.3]];
  const d = S.instanced(S.geo.sphere(1, 14), S.mat('#ffffff'), spots.length, { colors: true });
  spots.forEach(([x, z, r], i) => d.set(i, x, -r * 0.55, z, r * 1.5, r, r * 1.1, i, i % 2 ? col : '#ffffff'));
  d.count(spots.length); d.commit();
  return { obj: ground, drifts: d.mesh };
}

/**
 * The whole winter set: ground + drifts, far snowy hills, mountains with snow caps, a pine forest with snowy
 * tiers, and (night / dusk) a moon and twinkling stars placed in the visible sky. ~9 draws.
 * opts { look:'night'|'dusk'|'day', frame:'xmas2' (takes look, ground, hills from FRAMES), ground, hills,
 *        pines:[[x,z,scale],…] | false, mountains:true, stars:70, moon:true, light:true (moodLight) }
 */
export function winterBackdrop(S, o = {}) {
  const fr = FRAMES[o.frame] || null;
  const look = o.look || (fr && fr.look) || 'night';
  if (o.light !== false) moodLight(S, look);
  const groundCol = o.ground || (fr && fr.ground) || HOLIDAY.snow;
  const g = snowyGround(S, { color: groundCol, drifts: o.drifts });
  const night = look !== 'day';
  // far hills
  const hills = o.hills || (fr && fr.hills) || (night ? FRAMES.xmas2.hills : FRAMES.xmas3.hills);
  const hIns = S.instanced(S.geo.sphere(1, 14), S.mat('#ffffff'), 12, { colors: true });
  for (let i = 0; i < 12; i++) {
    const x = -72 + i * 13 + (i % 2) * 4, s = 9 + ((i * 7) % 5) * 2.2;
    hIns.set(i, x, -s * 0.3, -46 - (i % 3) * 6, s * 1.5, s * 0.55, s * 0.6, 0, hills[i % hills.length]);
  }
  hIns.count(12); hIns.commit(); hIns.mesh.userData.noCast = true;
  // mountains (rock + snow cap)
  if (o.mountains !== false) {
    const rock = night ? ['#5d6cb8', '#4b5aa6', '#6a78c2'] : ['#8fb3e8', '#7aa3df', '#a2c1ee'];
    const M = [[-62, -96, 11, 19], [-34, -104, 14, 24], [-8, -98, 9, 17], [20, -106, 15, 26], [50, -98, 11, 20], [78, -102, 9, 17]];
    const mr = S.instanced(S.geo.cone(1, 1, 7), S.mat('#ffffff'), M.length, { colors: true });
    const mc = S.instanced(S.geo.cone(1, 1, 7), S.mat('#ffffff'), M.length, { colors: true });
    M.forEach(([x, z, h, r], i) => {
      mr.set(i, x, h / 2 - 2, z, r, h, r, i * 0.4, rock[i % 3]);
      mc.set(i, x, h - 2 - h * 0.17 + 0.02, z, r * 0.35 * 1.02, h * 0.35, r * 0.35 * 1.02, i * 0.4, '#ffffff');
    });
    mr.count(M.length); mc.count(M.length); mr.commit(); mc.commit();
    mr.mesh.userData.noCast = mc.mesh.userData.noCast = true;
  }
  // pine forest: trunk + 3 green tiers + 3 snow caps per tree, 3 draws for the lot
  let pines = null;
  if (o.pines !== false) {
    const spots = o.pines || [[-19, -10, 1.1], [-23.5, -15, 1.3], [-15, -17, 0.9], [-27, -6, 1], [-30, -19, 1.4], [19, -11, 1.15], [24, -16, 1.35], [16, -19, 0.95], [28, -7, 1], [31, -20, 1.3], [-9, -24, 1], [10, -26, 1.1], [-36, -10, 1.2], [36, -12, 1.2]];
    const trunk = S.instanced(S.geo.cyl(0.3, 0.38, 1, 6), S.mat(HOLIDAY.cocoa), spots.length);
    const green = S.instanced(S.geo.cone(1, 1, 8), S.mat('#ffffff'), spots.length * 3, { colors: true });
    const caps = S.instanced(S.geo.cone(1, 1, 8), S.mat('#ffffff'), spots.length * 3, { colors: true });
    const greens = night ? ['#13704a', '#178256', '#1d9460'] : [HOLIDAY.pine, HOLIDAY.holly, HOLIDAY.pineLight];
    spots.forEach(([x, z, s], i) => {
      trunk.set(i, x, 0.5 * s, z, s, s, s);
      const tiers = [[2.2, 2.2, 1.0], [1.75, 2.0, 2.3], [1.25, 1.8, 3.45]];
      tiers.forEach(([r, h, y0], k) => {
        const ry = i * 0.9 + k * 0.5;
        green.set(i * 3 + k, x, (y0 + h / 2) * s, z, r * s, h * s, r * s, ry, greens[(i + k) % 3]);
        caps.set(i * 3 + k, x, (y0 + h * 0.72) * s, z, r * 0.5 * s, h * 0.45 * s, r * 0.5 * s, ry, k === 2 ? '#ffffff' : HOLIDAY.snow);
      });
    });
    trunk.count(spots.length); green.count(spots.length * 3); caps.count(spots.length * 3);
    trunk.commit(); green.commit(); caps.commit();
    pines = spots;
  }
  // moon + stars, placed in the sky the camera actually shows (unprojected from screen space)
  let stars = null, moon = null;
  const T = S.THREE;
  const sky = (u, v, depth = 0.9965) => new T.Vector3(u, v, depth).unproject(S.camera);
  S.camera.updateMatrixWorld();
  const hz = Math.max(-0.6, Math.min(0.85, new T.Vector3(0, 6, -95).project(S.camera).y));   // just above the far hills
  const skyV = (k) => hz + (1 - hz) * k;                                                      // k 0..1 up the visible sky band
  if (night && o.moon !== false) {
    const p = sky(o.moonAt ? o.moonAt[0] : 0.62, skyV(o.moonAt ? o.moonAt[1] : 0.55));
    moon = S.sphere(3.2, { seg: 20, at: [p.x, p.y, p.z], mat: S.mat('#fff6d8', { basic: true }) });
    const halo = glowPoints(S, 1, { size: 26 });
    halo.set(0, p.x, p.y, p.z, '#fff1c0', look === 'night' ? 0.55 : 0.35); halo.count(1); halo.commit();
  }
  if (night && o.stars !== 0) {
    const n = o.stars || 70;
    stars = glowPoints(S, n, { size: 2.6 });
    const rnd = mulberry(11);
    const tw = [];
    for (let i = 0; i < n; i++) {
      const p = sky(rnd() * 2 - 1, skyV(0.1 + rnd() * 0.9));
      const k = 0.35 + rnd() * 0.65;
      stars.set(i, p.x, p.y, p.z, rnd() < 0.2 ? '#ffe9a8' : '#dfe8ff', k);
      tw.push([k, rnd() * 6.3, 0.4 + rnd() * 0.8]);
    }
    stars.count(n); stars.commit();
    autoRun(S, o, (dt, t) => {
      if (S.reducedMotion) return;
      for (let i = 0; i < n; i++) { const [k, ph, f] = tw[i]; stars.dim(i, k * (0.7 + 0.3 * Math.sin(t * f + ph))); }  // ≤ 0.2 Hz: a slow shimmer, never a flash
      stars.obj.geometry.attributes.color.needsUpdate = true;
    });
  }
  return { ground: g.obj, look, pines, moon, stars: stars && stars.obj };
}

/* ───────────────────────────── props ───────────────────────────── */

/**
 * A Christmas tree in a red pot: one merged mesh + instanced ornaments + one glow draw + a star.
 * opts { at, h=7, ornaments=12, colors=ORNAMENTS, lit=true, star=true, pool=true, pot, parent, twinkle=true,
 *        bare=false (true: no ornament balls are drawn, but ornamentAt(i) still gives the n hook spots for your own ornaments) }
 * → { obj, count, setLit(i,on), setAllLit(on), isLit(i), litCount(), ornamentAt(i) → Vector3, top → Vector3, star, update }
 */
export function xmasTree(S, o = {}) {
  const T = S.THREE;
  const h = o.h || 7, s = h / 6;
  const g = S.group({ at: V(o.at), parent: o.parent });
  const tiers = [[2.3, 2.3, 1.15, HOLIDAY.pine], [1.85, 2.0, 2.4, HOLIDAY.holly], [1.35, 1.8, 3.5, HOLIDAY.pineLight]];
  const parts = [
    { g: G.cyl(S, 0.78, 0.6, 0.85, 16), at: [0, 0.42, 0], color: o.pot || HOLIDAY.berry },
    { g: G.cyl(S, 0.82, 0.82, 0.16, 16), at: [0, 0.78, 0], color: HOLIDAY.gold },
    { g: G.cyl(S, 0.26, 0.3, 0.7, 8), at: [0, 1.05, 0], color: HOLIDAY.cocoa },
  ];
  tiers.forEach(([r, th, y0, col], k) => {
    parts.push({ g: G.cone(S, r, th, 10), at: [0, y0 + th / 2, 0], rot: [0, k * 0.31, 0], color: col });
    // snow resting on the tier's rim: a ring of squashed lumps
    const lumps = 7;
    for (let j = 0; j < lumps; j++) {
      const a = (j / lumps) * Math.PI * 2 + k * 0.4;
      parts.push({ g: G.sph(S, 0.22, 8), at: [Math.sin(a) * r * 0.9, y0 + 0.12, Math.cos(a) * r * 0.9], s: [1.5, 0.42, 1.1], rot: [0, a, 0], color: j % 3 ? HOLIDAY.snow : '#ffffff' });
    }
  });
  toy(S, parts, { parent: g }).scale.setScalar(s);
  // ornaments
  const n = o.ornaments == null ? 12 : o.ornaments;
  const cols = o.colors || ORNAMENTS;
  const share = [0.42, 0.34, 0.24];
  const spots = [];
  let left = n;
  tiers.forEach(([r, th, y0], k) => {
    const m = k === 2 ? left : Math.round(n * share[k]);
    left -= m;
    for (let j = 0; j < m; j++) {
      const a = -1.25 + ((j + 0.5) / m) * 2.5 + (k % 2) * 0.18;
      const f = 0.12 + (j % 2) * 0.22;
      const rr = r * (1 - f) + 0.16;
      spots.push(new T.Vector3(Math.sin(a) * rr * s, (y0 + th * f) * s, Math.cos(a) * rr * s));
    }
  });
  const drawn = n && !o.bare;
  const orn = drawn ? S.instanced(S.geo.sphere(1, 10), S.mat('#ffffff'), n, { parent: g, colors: true }) : null;
  const glow = drawn ? glowPoints(S, n, { size: 1.5 * s, parent: g }) : null;
  const lit = new Array(n).fill(o.lit !== false);
  const paint = (i) => {
    if (!drawn) return;
    const c = cols[i % cols.length], p = spots[i];
    orn.set(i, p.x, p.y, p.z, 0.24 * s, 0.24 * s, 0.24 * s, 0, lit[i] ? c : darker(S, c, 0.55));
    glow.set(i, p.x, p.y, p.z, c, lit[i] ? 0.9 : 0);
  };
  if (drawn) { for (let i = 0; i < n; i++) paint(i); orn.count(n); glow.count(n); orn.commit(); glow.commit(); }
  // a warm pool of light on the snow under the tree while it is lit
  let pool = null;
  if (o.pool !== false) {
    const tex = canvasTex(S, 128, (c, n) => {
      const gr = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      gr.addColorStop(0, 'rgba(255,214,110,.55)'); gr.addColorStop(0.5, 'rgba(255,190,90,.22)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
      c.fillStyle = gr; c.fillRect(0, 0, n, n);
    });
    pool = new T.Mesh(new T.PlaneGeometry(9 * s, 7 * s).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    pool.position.y = 0.03; pool.renderOrder = -1;
    g.add(pool);
  }
  const topY = (3.5 + 1.8) * s;
  const st = o.star === false ? null : star(S, { at: [0, topY + 0.5 * s, 0], size: 0.75 * s, parent: g, lit: o.lit !== false });
  if (pool) pool.visible = o.lit !== false;
  function update(dt, t) {
    if (!drawn || S.reducedMotion || o.twinkle === false) return;
    for (let i = 0; i < n; i++) if (lit[i]) glow.dim(i, 0.72 + 0.28 * Math.sin(t * 2.1 + i * 1.7));   // 0.33 Hz swell
    glow.obj.geometry.attributes.color.needsUpdate = true;
  }
  autoRun(S, o, update);
  const api = {
    obj: g, count: n, star: st, update,
    setLit(i, on = true) { if (i < 0 || i >= n || lit[i] === !!on) return api; lit[i] = !!on; paint(i); if (drawn) { orn.commit(); glow.commit(); } return api; },
    setAllLit(on = true) { for (let i = 0; i < n; i++) { lit[i] = !!on; paint(i); } if (drawn) { orn.commit(); glow.commit(); } if (st) st.setLit(on); if (pool) pool.visible = !!on; return api; },
    isLit: (i) => !!lit[i],
    litCount: () => lit.filter(Boolean).length,
    ornamentAt(i, out = new T.Vector3()) { return g.localToWorld(out.copy(spots[i] || spots[0] || new T.Vector3(0, h * 0.5, 0))); },
    get top() { return g.localToWorld(new T.Vector3(0, topY + 0.6 * s, 0)); },
  };
  return api;
}

/** A chunky 5-point gold star with a glow. opts { at, size=1, color, parent, lit=true, spin=true } → { obj, setLit(on), update } */
export function star(S, o = {}) {
  const T = S.THREE;
  const size = o.size || 1;
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.46 : 1, a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new T.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
  geo.translate(0, 0, -0.14);
  const g = S.group({ at: V(o.at), parent: o.parent });
  const color = o.color || HOLIDAY.gold;
  const onMat = S.mat(color, { emissive: '#7a5200' }), offMat = S.mat(darker(S, color, 0.7));
  const mesh = new T.Mesh(geo, onMat);
  mesh.scale.setScalar(size);
  g.add(mesh);
  const halo = glowPoints(S, 1, { size: 4.2 * size, parent: g });
  halo.set(0, 0, 0, 0.3, '#ffe27a', 0.85); halo.count(1); halo.commit();
  let isLit = o.lit !== false;
  const setLit = (on) => { isLit = !!on; mesh.material = isLit ? onMat : offMat; halo.dim(0, isLit ? 0.85 : 0); halo.commit(); };
  setLit(isLit);
  function update(dt, t) { if (o.spin !== false) mesh.rotation.y = S.reducedMotion ? 0 : Math.sin(t * 0.9) * 0.45; }
  autoRun(S, o, update);
  return { obj: g, mesh, setLit, get lit() { return isLit; }, update };
}

/** Unit ribbon (a cross over a 1×1×1 box + a bow on top) for gifts. */
function ribbonParts(S, color, w = 1, h = 1, d = 1, bow = true) {
  const k = Math.min(w, d);
  const p = [
    { g: G.box(S, k * 0.2, h * 1.02, d * 1.03), color },
    { g: G.box(S, w * 1.03, h * 1.02, k * 0.2), color },
  ];
  if (bow) {
    p.push({ g: G.sph(S, k * 0.2, 10), at: [-k * 0.17, h / 2 + k * 0.1, 0], rot: [0, 0, 0.55], s: [1.35, 0.75, 0.6], color });
    p.push({ g: G.sph(S, k * 0.2, 10), at: [k * 0.17, h / 2 + k * 0.1, 0], rot: [0, 0, -0.55], s: [1.35, 0.75, 0.6], color });
    p.push({ g: G.sph(S, k * 0.09, 8), at: [0, h / 2 + k * 0.06, 0], color: darker(S, color, 0.85) });
  }
  return p;
}

/**
 * A wrapped present whose lid can pop (2 draws). opts { at, size=1.3, color, ribbon, ry, parent, tall=0.8 }
 * → { obj, lid, open() (lid hops up and tips over), close(), isOpen, top → Vector3 }
 */
export function gift(S, o = {}) {
  const T = S.THREE;
  const s = o.size || 1.3, color = o.color || HOLIDAY.berry, rib = o.ribbon || (color === HOLIDAY.gold ? HOLIDAY.berry : HOLIDAY.gold);
  const bh = s * (o.tall || 0.8), lh = s * 0.24;
  const g = S.group({ at: V(o.at), parent: o.parent });
  g.rotation.y = o.ry || 0;
  toy(S, [{ g: G.box(S, s, bh, s, s * 0.06), at: [0, bh / 2, 0], color }, ...ribbonParts(S, rib, s, bh, s, false).map((p) => ({ ...p, at: [0, bh / 2, 0] }))], { parent: g });
  const lid = S.group({ at: [0, bh + lh / 2 - 0.02, 0], parent: g });
  toy(S, [{ g: G.box(S, s * 1.08, lh, s * 1.08, lh * 0.3), color: darker(S, color, 0.92) }, ...ribbonParts(S, rib, s * 1.08, lh, s * 1.08, true)], { parent: lid });
  const rest = lid.position.clone();
  // a warm glow that wakes up inside an opened box
  const inside = glowPoints(S, 1, { size: 2.4 * s, parent: g });
  inside.set(0, 0, bh + 0.15, 0, '#ffd66b', 0); inside.count(1); inside.commit();
  let anim = null, open = false;
  autoRun(S, o, (dt) => {
    if (!anim) return;
    anim.t = Math.min(1, anim.t + dt / anim.dur);
    const k = anim.t, e = 1 - Math.pow(1 - k, 3);
    const hop = anim.to && !S.reducedMotion ? Math.sin(Math.PI * k) * s * 1.2 : 0;
    const a = anim.to ? e : 1 - e;                       // 0 = on the box, 1 = resting on the snow beside it
    lid.position.set(rest.x - a * s * 1.15, rest.y + (lh / 2 - rest.y) * a + hop, rest.z + a * s * 0.3);
    lid.rotation.set(0, a * 0.5, a * 0.22);
    inside.dim(0, (anim.to ? e : 1 - e) * 0.9); inside.commit();
    if (k >= 1) anim = null;
  });
  return {
    obj: g, lid,
    get isOpen() { return open; },
    open() { if (!open) { open = true; anim = { t: 0, dur: 0.6, to: true }; } },
    close() { if (open) { open = false; anim = { t: 0, dur: 0.35, to: false }; } },
    get top() { return g.localToWorld(new T.Vector3(0, bh + lh + 0.4, 0)); },
  };
}

/**
 * Many small wrapped boxes, 2 draws however many. opts { at, items:[[x,z,size,color,ry,ribbon?],…] | n, colors, ribbons, parent }
 */
export function giftPile(S, o = {}) {
  const T = S.THREE;
  const cols = o.colors || [HOLIDAY.berry, HOLIDAY.holly, HOLIDAY.ice, HOLIDAY.candy, HOLIDAY.gold, '#9a47ff'];
  const ribs = o.ribbons || [HOLIDAY.gold, HOLIDAY.berry, '#ffffff', HOLIDAY.gold, HOLIDAY.berry, HOLIDAY.gold];
  let items = o.items;
  if (!items) {
    const n = o.n || 5, rnd = mulberry(o.seed || 3);
    items = [];
    for (let i = 0; i < n; i++) items.push([(i - (n - 1) / 2) * 1.25 + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 1.2, 0.8 + rnd() * 0.6, cols[i % cols.length], rnd() * 1.2, ribs[i % ribs.length]]);
  }
  const g = S.group({ at: V(o.at), parent: o.parent });
  const body = S.instanced(S.geo.box(1, 1, 1, 0.06), S.mat('#ffffff'), items.length, { parent: g, colors: true });
  const ribGeo = mergeParts(S, ribbonParts(S, '#ffffff', 1, 1, 1, true));
  const rib = S.instanced(ribGeo, S.mat('#ffffff'), items.length, { parent: g, colors: true });
  items.forEach(([x, z, sz, c, ry, r], i) => {
    const hgt = sz * 0.85, y = hgt / 2 + (o.y || 0);
    body.set(i, x, y, z, sz, hgt, sz, ry || 0, c || cols[i % cols.length]);
    rib.set(i, x, y, z, sz, hgt, sz, ry || 0, r || (c === HOLIDAY.gold ? HOLIDAY.berry : HOLIDAY.gold));
  });
  body.count(items.length); rib.count(items.length); body.commit(); rib.commit();
  return { obj: g, items, center: new T.Vector3(...V(o.at)) };
}

/** A friendly snowman (1 draw). opts { at, h=3.6, scarf, hat, ry, parent } → { obj, wiggle() } */
export function snowman(S, o = {}) {
  const s = (o.h || 3.6) / 3.6;
  const snow = '#f4f8ff', coal = '#2a2438', scarf = o.scarf || HOLIDAY.berry, hat = o.hat || INK;
  const parts = [
    { g: G.sph(S, 1.0, 18), at: [0, 0.9, 0], s: [1, 0.9, 1], color: snow },
    { g: G.sph(S, 0.72, 16), at: [0, 2.1, 0], color: snow },
    { g: G.sph(S, 0.52, 16), at: [0, 3.0, 0], color: '#ffffff' },
    { g: G.cone(S, 0.09, 0.55, 8), at: [0, 3.0, 0.72], rot: [Math.PI / 2, 0, 0], color: HOLIDAY.ember },
    { g: G.sph(S, 0.075, 6), at: [-0.18, 3.12, 0.46], color: coal },
    { g: G.sph(S, 0.075, 6), at: [0.18, 3.12, 0.46], color: coal },
    { g: G.cyl(S, 0.6, 0.6, 0.08, 18), at: [0, 3.45, 0], color: hat },
    { g: G.cyl(S, 0.37, 0.4, 0.6, 16), at: [0, 3.78, 0], color: hat },
    { g: G.cyl(S, 0.41, 0.41, 0.13, 16), at: [0, 3.56, 0], color: scarf },
    { g: G.torus(S, 0.5, 0.13, 8, 18), at: [0, 2.62, 0], rot: [Math.PI / 2, 0, 0], color: scarf },
    { g: G.box(S, 0.3, 0.75, 0.12, 0.05), at: [0.32, 2.25, 0.58], rot: [0.2, 0, 0.25], color: scarf },
    { g: G.cyl(S, 0.045, 0.06, 1.3, 6), at: [-1.12, 2.45, 0], rot: [0, 0, 1.05], color: HOLIDAY.cocoa },
    { g: G.cyl(S, 0.045, 0.06, 1.3, 6), at: [1.12, 2.45, 0], rot: [0, 0, -1.05], color: HOLIDAY.cocoa },
  ];
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; parts.push({ g: G.sph(S, 0.05, 6), at: [Math.sin(a) * 0.26, 2.86 - Math.cos(a) * 0.07, 0.46], color: coal }); }
  for (let i = 0; i < 3; i++) parts.push({ g: G.sph(S, 0.08, 6), at: [0, 2.35 - i * 0.28, 0.68 - i * 0.02], color: coal });
  const g = S.group({ at: V(o.at), parent: o.parent });
  g.rotation.y = o.ry || 0;
  const mesh = toy(S, parts, { parent: g });
  mesh.scale.setScalar(s);
  let w = 0;
  autoRun(S, o, (dt, t) => { if (w > 0) { w = Math.max(0, w - dt); mesh.rotation.z = S.reducedMotion ? 0 : Math.sin(w * 18) * 0.08 * w; } });
  return { obj: g, mesh, wiggle() { w = 0.9; } };
}

/** A striped candy cane stuck in the snow (1 draw). opts { at, h=3, ry, stripes:[red, white], parent } */
export function candyCane(S, o = {}) {
  const T = S.THREE;
  const h = o.h || 3, r = h * 0.17, rad = h * 0.055, yb = h - r * 1.15;
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new T.Vector3(0, (yb * i) / 6, 0));
  for (let i = 1; i <= 10; i++) { const a = Math.PI - (i / 10) * (Math.PI + 0.55); pts.push(new T.Vector3(r + Math.cos(a) * r, yb + Math.sin(a) * r, 0)); }
  const curve = new T.CatmullRomCurve3(pts);
  const tubSeg = 48, radSeg = 10;
  const geo = new T.TubeGeometry(curve, tubSeg, rad, radSeg, false);
  const [c1, c2] = (o.stripes || [HOLIDAY.berry, '#ffffff']).map((x) => new T.Color(x));
  const len = curve.getLength(), bands = Math.round(len / (rad * 2.6));
  const col = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i <= tubSeg; i++) for (let j = 0; j <= radSeg; j++) {
    const v = i * (radSeg + 1) + j, c = Math.floor((i / tubSeg) * bands + j / radSeg) % 2 ? c2 : c1;
    col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  const g = S.group({ at: V(o.at), parent: o.parent });
  g.rotation.y = o.ry || 0;
  toy(S, [{ g: geo }, { g: G.sph(S, rad, 10), at: [0, 0, 0], color: '#ffffff' }, { g: G.sph(S, rad, 10), at: [pts[pts.length - 1].x, pts[pts.length - 1].y, 0], color: c1.getStyle() }], { parent: g });
  return { obj: g };
}

/**
 * A string of bulbs hung (with sag) through points. 3 draws: wire, bulbs, glows.
 * opts { points:[[x,y,z],…], count (bulbs, default ~1 per 1.2 units), colors=BULBS, sag=0.6, lit=true, size=1.3, parent }
 * → { obj, count, setLit(i,on,color?), setAll(on), isLit(i), chase(t,{speed=1.5,every=3}), bulbAt(i) }
 *   setLit(i, true, '#ff3b4f') also recolors that bulb (kept until you pass another color).
 *   chase(): call each frame; at most 1.5 steps/s (each bulb blinks ≤ 0.5 Hz). Less motion → steady, all on.
 */
export function stringLights(S, o = {}) {
  const T = S.THREE;
  const raw = (o.points || [[-6, 5, 0], [0, 5, 0], [6, 5, 0]]).map((p) => new T.Vector3(...V(p)));
  const sag = o.sag == null ? 0.6 : o.sag;
  const pts = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i];
    pts.push(new T.Vector3().lerpVectors(a, b, 0.5).add(new T.Vector3(0, -sag * a.distanceTo(b) / 6, 0)));
    pts.push(b);
  }
  const curve = new T.CatmullRomCurve3(pts);
  const len = curve.getLength();
  const n = o.count || Math.max(2, Math.round(len / 1.2));
  const g = S.group({ parent: o.parent });
  const wire = new T.Mesh(new T.TubeGeometry(curve, Math.max(16, Math.round(len * 3)), 0.05, 5, false), S.mat('#174a2c'));
  g.add(wire);
  const cols = o.colors || BULBS;
  const bulbs = S.instanced(S.geo.sphere(1, 8), S.mat('#ffffff', { basic: true }), n, { parent: g, colors: true });
  const glow = glowPoints(S, n, { size: o.size || 1.3, parent: g });
  const at = [], lit = new Array(n).fill(o.lit !== false), tint = [];
  for (let i = 0; i < n; i++) { const p = curve.getPointAt(n === 1 ? 0.5 : (i + 0.5) / n); p.y -= 0.16; at.push(p); }
  const paint = (i, on) => {
    const c = tint[i] || cols[i % cols.length], p = at[i];
    bulbs.set(i, p.x, p.y, p.z, 0.13, 0.2, 0.13, 0, on ? c : darker(S, c, 0.35));
    glow.set(i, p.x, p.y, p.z, c, on ? 1 : 0);
  };
  for (let i = 0; i < n; i++) paint(i, lit[i]);
  bulbs.count(n); glow.count(n); bulbs.commit(); glow.commit();
  let lastStep = -1;
  const api = {
    obj: g, count: n,
    setLit(i, on = true, color) { if (i >= 0 && i < n) { if (color) tint[i] = color; lit[i] = !!on; paint(i, lit[i]); bulbs.commit(); glow.commit(); } return api; },
    setAll(on = true) { for (let i = 0; i < n; i++) { lit[i] = !!on; paint(i, lit[i]); } bulbs.commit(); glow.commit(); lastStep = -1; return api; },
    isLit: (i) => !!lit[i],
    /** A gentle chase pattern over the bulbs that are lit (bulbs you switched off with setLit stay off). */
    chase(t, { speed = 1.5, every = 3 } = {}) {
      if (S.reducedMotion) { if (lastStep !== -2) { for (let i = 0; i < n; i++) if (lit[i]) paint(i, true); bulbs.commit(); glow.commit(); lastStep = -2; } return api; }
      const step = Math.floor(t * Math.min(1.5, speed));
      if (step === lastStep) return api;
      lastStep = step;
      for (let i = 0; i < n; i++) if (lit[i]) paint(i, (i + step) % every !== 0);
      bulbs.commit(); glow.commit();
      return api;
    },
    bulbAt(i, out = new T.Vector3()) { return g.localToWorld(out.copy(at[i] || at[0])); },
  };
  return api;
}

/**
 * A snowy cottage with a smoking chimney, wreath and warm windows. 3 draws (house, windows, smoke) + glow.
 * opts { at, w=4.6, d=3.4, h=2.8, wall, roof, door, lit=true, smoke=true, ry, parent } → { obj, setLit(on), chimneyTop → Vector3, door → Vector3 }
 */
export function houseWithChimney(S, o = {}) {
  const T = S.THREE;
  const w = o.w || 4.6, d = o.d || 3.4, h = o.h || 2.8, rh = h * 0.62;
  const wall = o.wall || HOLIDAY.ginger, roof = o.roof || HOLIDAY.berry, door = o.door || '#5a2a15';
  const g = S.group({ at: V(o.at), parent: o.parent });
  g.rotation.y = o.ry || 0;
  const prism = (hw, top, y0, len) => {
    const sh = new T.Shape(); sh.moveTo(-hw, y0); sh.lineTo(hw, y0); sh.lineTo(0, top); sh.lineTo(-hw, y0);
    const geo = new T.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len / 2); geo.rotateY(Math.PI / 2);
    return geo;
  };
  const fz = d / 2 + 0.06;
  const parts = [
    { g: G.box(S, w, h, d, 0.1), at: [0, h / 2, 0], color: wall },
    { g: G.box(S, w + 0.2, 0.3, d + 0.2, 0.08), at: [0, 0.15, 0], color: darker(S, wall, 0.8) },
    { g: prism(d / 2 + 0.45, rh, 0, w + 0.5), at: [0, h - 0.05, 0], color: roof },
    { g: prism(d / 2 + 0.38, rh + 0.22, 0.2, w + 0.62), at: [0, h - 0.05, 0], color: HOLIDAY.snow },
    { g: G.box(S, 0.62, 1.5, 0.62, 0.06), at: [w * 0.27, h + rh * 0.55, -d * 0.12], color: '#b5443a' },
    { g: G.box(S, 0.8, 0.22, 0.8, 0.08), at: [w * 0.27, h + rh * 0.55 + 0.8, -d * 0.12], color: '#ffffff' },
    { g: G.box(S, 0.95, 1.7, 0.16, 0.06), at: [-w * 0.2, 0.85 + 0.1, fz - 0.02], color: door },
    { g: G.sph(S, 0.07, 6), at: [-w * 0.2 + 0.3, 0.95, fz + 0.06], color: HOLIDAY.gold },
    { g: G.torus(S, 0.27, 0.09, 6, 16), at: [-w * 0.2, 1.4, fz + 0.08], color: HOLIDAY.holly },
    { g: G.sph(S, 0.09, 6), at: [-w * 0.2, 1.16, fz + 0.14], color: HOLIDAY.berry },
    { g: G.box(S, 1.12, 1.12, 0.12, 0.04), at: [w * 0.22, h * 0.56, fz - 0.03], color: '#ffffff' },
    { g: G.box(S, 0.1, 0.95, 0.06), at: [w * 0.22, h * 0.56, fz + 0.07], color: '#ffffff' },
    { g: G.box(S, 0.95, 0.1, 0.06), at: [w * 0.22, h * 0.56, fz + 0.07], color: '#ffffff' },
    { g: G.box(S, 1.3, 0.16, 0.36, 0.06), at: [w * 0.22, h * 0.56 - 0.62, fz + 0.1], color: HOLIDAY.snow },
  ];
  // icing drips along the front eave
  const drips = Math.round(w * 1.6);
  for (let i = 0; i < drips; i++) parts.push({ g: G.sph(S, 0.17, 7), at: [-w / 2 - 0.2 + (i + 0.5) * ((w + 0.4) / drips), h + 0.08, d / 2 + 0.42], s: [1, i % 2 ? 1.5 : 1.1, 0.8], color: '#ffffff' });
  toy(S, parts, { parent: g });
  // window panes: one mesh, material swapped when lit
  const paneOn = S.mat(HOLIDAY.window, { basic: true }), paneOff = S.mat('#2d3570');
  const panes = toy(S, [{ g: G.box(S, 0.94, 0.94, 0.06), at: [w * 0.22, h * 0.56, fz + 0.01] }], { parent: g, mat: paneOn });
  const glow = glowPoints(S, 2, { size: 3.4, parent: g });
  glow.set(0, w * 0.22, h * 0.56, fz + 0.4, '#ffc45a', 0.75);
  glow.set(1, -w * 0.2, 0.1, fz + 0.9, '#ffb347', 0.25);
  glow.count(2); glow.commit();
  // chimney smoke: rising puffs (instanced)
  const cx = w * 0.27, cy = h + rh * 0.55 + 0.95, cz = -d * 0.12;
  const NP = 6;
  const smoke = o.smoke === false ? null : S.instanced(S.geo.sphere(1, 9), S.mat('#e9ecf8'), NP, { parent: g });
  if (smoke) {
    autoRun(S, o, (dt, t) => {
      const rm = S.reducedMotion;
      for (let i = 0; i < NP; i++) {
        const k = ((t * (rm ? 0.08 : 0.22)) + i / NP) % 1;
        const r = 0.22 + k * 0.55;
        const sc = k < 0.85 ? r : r * (1 - (k - 0.85) / 0.15);
        smoke.set(i, cx + Math.sin(k * 5 + i) * 0.25 + k * 1.2, cy + k * 4, cz, sc);
      }
      smoke.count(NP); smoke.commit();
    });
  }
  let isLit = true;
  const api = {
    obj: g,
    setLit(on = true) { isLit = !!on; panes.material = isLit ? paneOn : paneOff; glow.dim(0, isLit ? 0.75 : 0); glow.dim(1, isLit ? 0.25 : 0); glow.commit(); return api; },
    get lit() { return isLit; },
    get chimneyTop() { return g.localToWorld(new T.Vector3(cx, cy, cz)); },
    get door() { return g.localToWorld(new T.Vector3(-w * 0.2, 0, fz + 0.6)); },
  };
  api.setLit(o.lit !== false);
  return api;
}

/** Santa's sleigh with a toy sack (1 draw). opts { at, color, trim, ry, scale=1, sack=true, parent } → { obj, update } */
export function sleigh(S, o = {}) {
  const T = S.THREE;
  const color = o.color || HOLIDAY.berry, trim = o.trim || HOLIDAY.gold;
  const sh = new T.Shape();
  sh.moveTo(-1.7, 0.55); sh.lineTo(-1.75, 1.95);
  sh.quadraticCurveTo(-1.6, 2.25, -1.2, 2.05); sh.lineTo(-0.6, 1.45);
  sh.lineTo(0.9, 1.35); sh.quadraticCurveTo(1.55, 1.35, 1.75, 1.95);
  sh.quadraticCurveTo(1.95, 2.45, 2.25, 2.2); sh.quadraticCurveTo(2.05, 1.2, 1.3, 0.6); sh.lineTo(-1.7, 0.55);
  const body = new T.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 8 });
  body.translate(0, 0, -0.85);
  const runner = (z) => {
    const c = new T.CatmullRomCurve3([[-2.1, 0.12, z], [1.4, 0.12, z], [2.25, 0.3, z], [2.55, 0.75, z], [2.25, 1.05, z]].map((p) => new T.Vector3(...p)));
    return new T.TubeGeometry(c, 30, 0.09, 6, false);
  };
  const parts = [
    { g: body, color },
    { g: G.box(S, 2.4, 0.16, 1.95, 0.06), at: [-0.35, 1.42, 0], color: trim },
    { g: G.box(S, 0.16, 0.5, 1.95, 0.06), at: [-1.7, 1.98, 0], color: trim },
    { g: runner(0.7), color: trim }, { g: runner(-0.7), color: trim },
  ];
  for (const x of [-1.2, 0.9]) for (const z of [0.7, -0.7]) parts.push({ g: G.cyl(S, 0.06, 0.06, 0.5, 6), at: [x, 0.38, z], color: trim });
  if (o.sack !== false) {
    parts.push({ g: G.sph(S, 0.8, 14), at: [-0.75, 2.05, 0], s: [1, 1.05, 0.95], color: '#b3743f' });
    parts.push({ g: G.cyl(S, 0.18, 0.3, 0.3, 10), at: [-0.75, 2.9, 0], color: '#9a6232' });
    parts.push({ g: G.box(S, 0.7, 0.6, 0.7, 0.05), at: [0.3, 1.8, 0.2], rot: [0, 0.3, 0.1], color: HOLIDAY.holly });
    parts.push({ g: G.box(S, 0.14, 0.62, 0.72), at: [0.3, 1.8, 0.2], rot: [0, 0.3, 0.1], color: HOLIDAY.gold });
    parts.push({ g: G.box(S, 0.55, 0.5, 0.55, 0.05), at: [0.55, 1.68, -0.45], rot: [0, -0.4, 0], color: HOLIDAY.ice });
  }
  const g = S.group({ at: V(o.at), parent: o.parent });
  g.rotation.y = o.ry || 0;
  const mesh = toy(S, parts, { parent: g });
  mesh.scale.setScalar(o.scale || 1);
  return { obj: g, mesh, update() {} };
}

/* ───────────────────────────── fireworks ───────────────────────────── */

function fwSystem(S) {
  const r = reg(S);
  if (r.fw) return r.fw;
  const MAX = S.tier === 'low' ? 260 : 520;
  const pts = glowPoints(S, MAX, { size: 1.15, renderOrder: 4 });
  const parts = [], rockets = [];
  const T = S.THREE, c = new T.Color();
  const P = pts.obj.geometry.attributes.position.array, C = pts.obj.geometry.attributes.color.array;
  const sys = { parts, rockets, explode: null };
  sys.explode = (x, y, z, o) => {
    const rm = S.reducedMotion;
    const n = Math.round((o.count || 54) * (S.tier === 'low' ? 0.5 : 1) * (rm ? 0.6 : 1));
    const cols = o.colors || [o.color || HOLIDAY.gold, '#ffffff'];
    const sp = (o.speed || 6.5) * (rm ? 0.45 : 1);
    for (let i = 0; i < n; i++) {
      if (parts.length >= MAX) parts.shift();
      // even directions on a sphere (fibonacci), flattened a touch toward the camera
      const k = (i + 0.5) / n, phi = Math.acos(1 - 2 * k), th = Math.PI * (1 + Math.sqrt(5)) * i;
      const v = sp * (0.85 + Math.random() * 0.3);
      parts.push({ x, y, z, vx: Math.sin(phi) * Math.cos(th) * v, vy: Math.cos(phi) * v, vz: Math.sin(phi) * Math.sin(th) * v * 0.5, life: 0, max: (o.life || 1.6) * (0.8 + Math.random() * 0.4), col: cols[i % cols.length], g: rm ? 0.4 : (o.gravity == null ? 3.2 : o.gravity) });
    }
  };
  const off = S.onFrame((dt) => {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const q = rockets[i];
      q.t += dt / q.dur;
      const k = Math.min(1, q.t), e = 1 - Math.pow(1 - k, 2);
      const x = q.from[0] + (q.to[0] - q.from[0]) * e, y = q.from[1] + (q.to[1] - q.from[1]) * e, z = q.from[2] + (q.to[2] - q.from[2]) * e;
      if (parts.length < MAX) parts.push({ x: x + (Math.random() - 0.5) * 0.1, y, z, vx: 0, vy: -0.6, vz: 0, life: 0, max: 0.45, col: '#ffd27a', g: 0 });
      if (k >= 1) { rockets.splice(i, 1); sys.explode(q.to[0], q.to[1], q.to[2], q.o); if (q.done) q.done(); }
    }
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt;
      if (q.life >= q.max) { parts.splice(i, 1); continue; }
      q.vy -= q.g * dt; const drag = 1 - 1.6 * dt; q.vx *= drag; q.vy *= drag; q.vz *= drag;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    for (const q of parts) {
      const a = q.life / q.max, k = a < 0.6 ? 1 : 1 - (a - 0.6) / 0.4;   // a smooth fade, no flicker
      c.set(q.col);
      P[n * 3] = q.x; P[n * 3 + 1] = q.y; P[n * 3 + 2] = q.z;
      C[n * 3] = c.r * k; C[n * 3 + 1] = c.g * k; C[n * 3 + 2] = c.b * k;
      n++;
    }
    pts.count(n);
    if (n || sys.was) pts.commit();
    sys.was = n;
  });
  r.offs.push(off);
  r.fw = sys;
  return sys;
}

/**
 * One firework: a rocket climbs from below `at` and blooms there (less motion: no rocket, a slow soft bloom).
 * opts { at=[0,12,-12], from (default 9 below at), color, colors, count=54, speed=6.5, life=1.6 s, gravity=3.2, rise=0.8 s,
 *        rocket=true (false: bloom in place, e.g. when your game draws its own rising shell) }
 *   Looks: willow = { speed: 4, life: 2.6, gravity: 5 }; crackle = { count: 90, speed: 8, life: 1 }; moon = { gravity: 0.6 }.
 * → Promise that resolves at the bloom (play a sound then: playJingle(kit.sfx, 'boom')). Don't launch more than
 * two a second; a finale is 4–6 spread over ~2 s.
 */
export function firework(S, o = {}) {
  const sys = fwSystem(S);
  const to = V(o.at, [0, 12, -12]);
  if (S.reducedMotion || o.rocket === false) { sys.explode(to[0], to[1], to[2], o); return Promise.resolve(); }
  const from = o.from ? V(o.from) : [to[0] + (Math.random() - 0.5) * 2, to[1] - 9, to[2]];
  return new Promise((done) => sys.rockets.push({ from, to, t: 0, dur: o.rise || 0.8, o, done }));
}

/* ───────────────────────────── labels on the stage ───────────────────────────── */

/**
 * A word pinned to a 3D spot: "OPEN" on the drawer the key opens. SAY IT ONCE: the key → action pair lives on the
 * rail only, so the pin shows just the word (or an icon), no keycap. Pass { key: true } for the rare spot that
 * really must show the key (a pad-test, a two-player legend); the rail is the place for it everywhere else.
 * keyPin(S, 'space', 'LIGHTS', tree.top, { anchor: 'bottom' }) → the S.pin record (set, show, remove)
 * A keycap that later game code puts into this pin (rec.set('<span class="s25-key">…')) stays hidden too.
 */
export function keyPin(S, key, label, target, o = {}) {
  ensureCss(S);
  const esc = (x) => String(x).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
  const face = S.keyFace ? S.keyFace(key) : esc(S.keycap(key));
  const html = o.key || !label ? `<span class="s25-key">${face}</span>${label ? ' ' + esc(label) : ''}` : esc(label);
  return S.pin(html, target, { html: true, cls: 's25-pill' + (o.key || !label ? '' : ' fx-keypin') + (o.ink ? ' s25-pill--ink' : '') + (o.cls ? ' ' + o.cls : ''), anchor: o.anchor || 'bottom', offset: o.offset });
}

const FONT = "'Fredoka','Nunito','Varela Round',system-ui,sans-serif";
// Soft plush panels, one family (Fredoka), vector keycaps (the stage turns text arrows into icons).
const CSS = `
.fx-dress .s25-frame::before{content:'';position:absolute;left:26px;right:26px;top:-7px;height:22px;pointer-events:none;z-index:0;
  background:radial-gradient(circle at 50% 0,#fff 0 10px,transparent 11px) 0 4px/30px 18px repeat-x,
    radial-gradient(circle at 50% 0,#fff 0 6px,transparent 7px) 15px 6px/30px 14px repeat-x,
    linear-gradient(#fff,#fff) 0 0/100% 9px no-repeat;border-radius:10px 10px 0 0;filter:drop-shadow(0 3px 0 rgba(0,0,0,.16))}
.fx-dress .s25-strip{position:relative;z-index:1}
.fx-dress .s25-card__kicker{background:var(--fx-kicker,#e8112d)}
.fx-dress .s25-card__title{color:var(--fx-title,#e8112d)}
.fx-keypin .s25-key{display:none}
.fx-bend{position:absolute;top:22px;right:16px;max-height:calc(100% - 38px);z-index:6;width:min(400px,48%);display:flex;flex-direction:column;gap:6px;padding:30px 14px 12px;
  background:#fff;color:${INK};border-radius:24px;box-shadow:0 14px 36px rgba(11,18,64,.45),inset 0 -4px 0 rgba(31,26,46,.07);font-family:${FONT};
  transform:translateX(calc(100% + 40px));transition:transform .3s cubic-bezier(.3,1.35,.6,1);pointer-events:none}
.fx-bend.is-open{transform:none}
.fx-bend--left{right:auto;left:16px;transform:translateX(calc(-100% - 40px))}
.fx-pads{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:5;padding:32px 26px 16px;background:#fff;color:${INK};
  border-radius:24px;box-shadow:0 14px 36px rgba(11,18,64,.45),inset 0 -4px 0 rgba(31,26,46,.07);text-align:center;font-family:${FONT};pointer-events:none}
.fx-pads__kick,.fx-bend__kick{position:absolute;top:-19px;left:20px;padding:6px 22px 8px 18px;background:#2ab573;color:#fff;border-radius:4px;
  clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,4% 50%);transform:rotate(-3deg);font-family:${FONT};font-weight:600;font-size:19px;letter-spacing:.02em;
  box-shadow:inset 0 -3px 0 rgba(0,0,0,.15);filter:drop-shadow(0 4px 6px rgba(11,18,64,.3))}
.fx-bend__kick{background:${HOLIDAY.bend}}
.fx-pads__grid{display:grid;grid-template-columns:repeat(3,auto);gap:10px;justify-content:center;margin:6px 0 12px}
.s25-tool.fx-tst{filter:saturate(.35) brightness(.9);outline:3px dashed rgba(255,255,255,.85);outline-offset:3px}
.s25-tool.fx-tst.is-nudge{outline:4px solid #ffcf33;animation:fx-nudge 1.4s ease-in-out infinite}
.s25-tool.fx-ok{filter:none;outline:3px solid #8ec640;outline-offset:3px}
.s25-tool.fx-ok::after{content:'✓';position:absolute;top:-8px;right:-6px;width:24px;height:24px;border-radius:50%;background:#8ec640;color:#fff;
  font:700 16px/24px system-ui,sans-serif;text-align:center;box-shadow:0 2px 0 #4f8a1a}
.fx-pads__cap.s25-key{min-width:64px;height:52px;font-size:17px;opacity:.45;border-radius:14px;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.2)}
.fx-pads__cap.s25-key .s25-ico{width:28px;height:28px}
.fx-pads__cap.is-on{opacity:1;background:#8ec640;color:#fff;box-shadow:0 5px 0 #4f8a1a,0 8px 14px rgba(11,18,64,.2)}
.fx-pads__cap.is-nudge{opacity:1;outline:4px solid #ffcf33;outline-offset:3px;animation:fx-nudge 1.4s ease-in-out infinite}
.s25[data-motion=reduced] .fx-pads__cap.is-nudge{animation:none}
@keyframes fx-nudge{50%{transform:scale(1.12)}}
.fx-pads__line{font-size:21px;font-weight:600}
.s25[data-motion=reduced] .fx-bend{transition:none}
.fx-bend__rows{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:4px;padding:2px 2px 6px 0}
.fx-bend__row{display:flex;align-items:center;gap:8px;min-height:48px;padding:4px 8px 4px 14px;border-radius:16px}
.fx-bend__row.is-sel{background:#fff4c2;box-shadow:inset 0 0 0 3px #ffcf33}
.fx-bend__label{flex:1;min-width:0;font-weight:600;font-size:20px;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fx-bend__val{display:inline-flex;align-items:center;justify-content:center;min-width:92px;padding:5px 14px;border-radius:999px;background:${INK};color:#fff;
  font-weight:600;font-size:18px;line-height:1.1;white-space:nowrap}
.fx-bend__val .s25-key{min-width:30px;height:26px;font-size:13px;margin:-2px 0;box-shadow:0 3px 0 #c9cede}
.fx-bend__val.is-bump{animation:s25-pop .3s ease-out}
.fx-bend__arrow{visibility:hidden}
.fx-bend__row.is-sel .fx-bend__arrow{visibility:visible}
.fx-bend__arrow.s25-key{min-width:30px;height:30px;padding:0 4px}
.fx-bend__foot{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;padding-top:8px;border-top:2px solid #eceef4;
  font-weight:600;font-size:16px;letter-spacing:.02em;color:#5f5a73}
.fx-bend__foot span{display:inline-flex;align-items:center;gap:5px}
.fx-bend__foot .s25-key{min-width:28px;height:26px;font-size:12px;padding:0 6px;box-shadow:0 3px 0 #c9cede}
`;
function ensureCss(S) {
  const r = reg(S);
  if (r.css) return;
  const st = S.view.ownerDocument.createElement('style');
  st.textContent = CSS;
  S.shell.appendChild(st);
  r.css = true;
}

/**
 * Holiday dressing for the bezel: a snow cap along the top of the frame and holiday card colors.
 * opts { snow=true, kicker (card ribbon color), title (card title color) }
 */
export function dressBezel(S, o = {}) {
  ensureCss(S);
  if (o.snow !== false) S.shell.classList.add('fx-dress');
  if (o.kicker) S.shell.style.setProperty('--fx-kicker', o.kicker);
  if (o.title) S.shell.style.setProperty('--fx-title', o.title);
}

/* ───────────────────────────── BEND panel (remix) ───────────────────────────── */

/**
 * A slide-out remix panel of live variables, driven only by Makey keys (↑↓ pick a row, ←→ change it,
 * closeKey closes). Rows: { id, label, values:[…] | { min, max, step }, value, onChange(v, row), format(v)?, type:'key'? }
 * A row with type:'key' picks from MAKEY_KEYS and shows keycaps. Arrays wrap around; ranges stop at the ends.
 * opts { title='SETTINGS', toggleKey (opens/closes, e.g. 'click'), closeKey='space', onOpen, onClose, onChange(id, v),
 *        store (ctx.store: values persist under storeKey='bend'), swapKeys=true (two key rows never share a key),
 *        side='right'|'left' (put it where your action is NOT), locked=false (bend.locked = true/false: e.g. locked during
 *        the pad check so CLICK can be tested without opening the panel) }
 * If a stage card opens while the panel is open, the panel closes itself; open() does nothing while a card is up.
 * → { el, open(), close(), toggle(), isOpen, busy, get(id), set(id, v), values(), reset(), select(i), destroy() }
 * GATING: create the panel BEFORE you register your own key handlers, then start every gameplay handler with
 * `if (bend.busy) return;`. busy = open, or the panel just used this very key press (so the SPACE that closes the
 * panel, or the CLICK that opens it, never also reaches the game). Key rows never offer F, G or the toggleKey.
 * set() is silent (no onChange); reset() restores the defaults and calls onChange for rows that changed.
 * Saved values (opts.store) are restored SILENTLY at creation: build your scene from bend.get(id) / bend.values().
 */
export function bendPanel(S, kit, rows, o = {}) {
  ensureCss(S);
  const doc = S.view.ownerDocument;
  const el = doc.createElement('aside');
  el.className = 'fx-bend' + (o.side === 'left' ? ' fx-bend--left' : '');
  el.setAttribute('aria-label', 'Settings: change the game');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('data-keys-ignore', '');
  const kick = doc.createElement('div'); kick.className = 'fx-bend__kick'; kick.textContent = o.title || 'SETTINGS';
  const list = doc.createElement('div'); list.className = 'fx-bend__rows';
  const foot = doc.createElement('div'); foot.className = 'fx-bend__foot';
  const closeKey = o.closeKey || 'space';
  const key = (k) => `<span class="s25-key">${S.keyFace ? S.keyFace(k) : S.keycap(k)}</span>`;
  foot.innerHTML = `<span>${key('up')}${key('down')} PICK</span><span>${key('left')}${key('right')} CHANGE</span><span>${key(closeKey)} DONE</span>`;
  el.append(kick, list, foot);
  S.view.appendChild(el);
  const R = rows.map((row) => {
    const r = { ...row };
    if (r.type === 'key' && !r.values) r.values = MAKEY_KEYS.filter((k) => k !== o.toggleKey);
    r.def = r.value;
    const line = doc.createElement('div'); line.className = 'fx-bend__row';
    const lab = doc.createElement('span'); lab.className = 'fx-bend__label'; lab.textContent = r.label || r.id;
    const la = doc.createElement('span'); la.className = 's25-key fx-bend__arrow'; la.innerHTML = S.keyFace ? S.keyFace('left') : '←';
    const val = doc.createElement('span'); val.className = 'fx-bend__val';
    const ra = doc.createElement('span'); ra.className = 's25-key fx-bend__arrow'; ra.innerHTML = S.keyFace ? S.keyFace('right') : '→';
    line.append(lab, la, val, ra);
    list.appendChild(line);
    r.el = line; r.valEl = val;
    return r;
  });
  const show = (r) => {
    const v = r.value;
    if (r.format) r.valEl.textContent = r.format(v);
    else if (r.type === 'key') r.valEl.innerHTML = key(v);
    else if (typeof v === 'boolean') r.valEl.textContent = v ? 'ON' : 'OFF';
    else r.valEl.textContent = String(v).toUpperCase();
  };
  // restore saved values (only ones that are still legal for the row)
  const storeKey = o.storeKey || 'bend';
  const legal = (r, v) => (Array.isArray(r.values) ? r.values.includes(v) : r.values ? typeof v === 'number' && v >= (r.values.min ?? 0) && v <= (r.values.max ?? 10) : v !== undefined);
  if (o.store) { let saved = null; try { saved = o.store.get(storeKey, null); } catch (_) { /* no store */ } if (saved && typeof saved === 'object') for (const r of R) if (legal(r, saved[r.id])) r.value = saved[r.id]; }
  const save = () => { if (o.store) try { o.store.set(storeKey, Object.fromEntries(R.map((r) => [r.id, r.value]))); } catch (_) { /* no store */ } };
  R.forEach(show);
  let sel = 0, isOpen = false, openedAt = -1, usedAt = -1e9, locked = !!o.locked;
  const stamp = () => { usedAt = (S.view.ownerDocument.defaultView || globalThis).performance.now(); };
  const paintSel = () => R.forEach((r, i) => r.el.classList.toggle('is-sel', i === sel));
  paintSel();
  const change = (dir) => {
    const r = R[sel]; if (!r) return;
    let v = r.value;
    if (Array.isArray(r.values)) { const i = Math.max(0, r.values.indexOf(v)); v = r.values[(i + dir + r.values.length) % r.values.length]; }
    else if (r.values) { const { min = 0, max = 10, step = 1 } = r.values; v = Math.max(min, Math.min(max, Math.round(((Number(v) || 0) + dir * step) / step) * step)); v = Number(v.toFixed(4)); }
    if (v === r.value) { try { kit.sfx.tick(); } catch (_) { /* muted */ } return; }
    const old = r.value;
    r.value = v; show(r);
    if (r.type === 'key' && o.swapKeys !== false) {          // the row that had this key takes our old one
      const other = R.find((x) => x !== r && x.type === 'key' && x.value === v);
      if (other) { other.value = old; show(other); if (other.onChange) other.onChange(old, other); if (o.onChange) o.onChange(other.id, old); }
    }
    save();
    r.valEl.classList.remove('is-bump'); void r.valEl.offsetWidth; r.valEl.classList.add('is-bump');
    try { kit.sfx.note(67 + dir * 5, 0.08, 'triangle', 0.12); } catch (_) { /* muted */ }
    if (r.onChange) r.onChange(v, r);
    if (o.onChange) o.onChange(r.id, v);
  };
  const now = () => S.time;
  const api = {
    el,
    get isOpen() { return isOpen; },
    get busy() { return isOpen || (S.view.ownerDocument.defaultView || globalThis).performance.now() - usedAt < 60; },
    get locked() { return locked; },
    set locked(v) { locked = !!v; if (locked) api.close(); },
    open() { if (isOpen || S.cardOpen || locked) return api; isOpen = true; openedAt = now(); el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false'); try { kit.sfx.sweep(400, 900, 0.18, 'triangle', 0.08); } catch (_) { /* muted */ } if (o.onOpen) o.onOpen(); return api; },
    close() { if (!isOpen) return api; isOpen = false; el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true'); try { kit.sfx.sweep(900, 400, 0.18, 'triangle', 0.08); } catch (_) { /* muted */ } if (o.onClose) o.onClose(); return api; },
    toggle() { return isOpen ? api.close() : api.open(); },
    select(i) { sel = Math.max(0, Math.min(R.length - 1, i)); paintSel(); return api; },
    get(id) { const r = R.find((x) => x.id === id); return r ? r.value : undefined; },
    set(id, v) { const r = R.find((x) => x.id === id); if (r) { r.value = v; show(r); save(); } return api; },
    values() { return Object.fromEntries(R.map((r) => [r.id, r.value])); },
    reset() { for (const r of R) if (r.value !== r.def) { r.value = r.def; show(r); if (r.onChange) r.onChange(r.value, r); if (o.onChange) o.onChange(r.id, r.value); } save(); return api; },
    destroy() { for (const off of offs.splice(0)) off(); el.remove(); },
  };
  const guard = () => isOpen && R.length && !S.cardOpen && now() - openedAt > 0.12;
  const offs = [
    kit.keys.on('up', () => { if (guard()) { api.select((sel - 1 + R.length) % R.length); try { kit.sfx.blip(); } catch (_) { /* muted */ } } }),
    kit.keys.on('down', () => { if (guard()) { api.select((sel + 1) % R.length); try { kit.sfx.blip(); } catch (_) { /* muted */ } } }),
    kit.keys.on('left', () => { if (guard()) change(-1); }),
    kit.keys.on('right', () => { if (guard()) change(1); }),
  ];
  if (closeKey !== o.toggleKey) offs.push(kit.keys.on(closeKey, () => { if (guard()) { stamp(); api.close(); } }));
  if (o.toggleKey) offs.push(kit.keys.on(o.toggleKey, () => { if (S.cardOpen || locked) return; stamp(); if (!isOpen) api.open(); else if (now() - openedAt > 0.12) api.close(); }));
  offs.push(S.onFrame(() => { if (isOpen && S.cardOpen) api.close(); }));
  reg(S).offs.push(() => { for (const off of offs.splice(0)) off(); });
  return api;
}

/* ───────────────────────────── PAD CHECK (intro) ───────────────────────────── */

const PAD_GRID = ['w', 'up', 'a', 'left', 'space', 'right', 's', 'down', 'd'];
/**
 * "Test your pads": the game's keycaps in board layout (W ↑ A / ← SPACE → / S ↓ D, CLICK last). Each press lights its
 * cap and calls sound(key). Resolves when every pad was touched, or on SPACE once SPACE is lit (first press tests,
 * second continues), or after idleS seconds with no press. A pad untouched for nudgeS gets a pulse + a caption.
 * Run it before your intro card and before your gameplay handlers go live (phase !== 'play').
 * opts { keys (default meta.controls), sound(key), idleS=15, nudgeS=8, title='TEST YOUR PADS', line, skip }
 * → Promise<{ tested: [keys], all: bool }>
 */
export function padCheck(S, kit, o = {}) {
  const keys = (o.keys || ['left', 'up', 'right', 'down', 'space']).filter((k) => MAKEY_KEYS.includes(k));
  if (o.skip || !keys.length) return Promise.resolve({ tested: [], all: false });
  ensureCss(S);
  // No box: the game's own buttons on the right are the test. Each waits with a pulsing ring and turns green with a
  // tick when its pad is touched; one caption line says what to do. (A game with no side buttons keeps the card.)
  const tools = {};
  const railEl = S.view.closest('.s25') && S.view.closest('.s25').querySelector('.s25-rail');
  if (railEl) for (const k of keys) { const b = railEl.querySelector(`.s25-tool[data-key="${k}"]`); if (b) tools[k] = b; }
  const need = keys.filter((k) => tools[k]);
  if (need.length >= 2) {
    const saying = o.line || 'Touch every pad!';
    const say = (t) => { try { kit.hud.caption(t, 60000); } catch (_) { /* no hud */ } };
    for (const k of need) tools[k].classList.add('fx-tst');
    say(saying);
    const on = new Set();
    let lastT = S.time, nudgeT = S.time, done = null;
    const offs = [];
    const p = new Promise((res) => { done = res; });
    const finish = (res) => {
      if (!done) return; const d = done; done = null; for (const off of offs.splice(0)) off();
      for (const k of need) tools[k].classList.remove('fx-tst', 'fx-ok', 'is-nudge');
      say(''); d(res);
    };
    offs.push(kit.keys.on(keys, (k) => {
      if (!done || S.cardOpen) return;
      lastT = nudgeT = S.time;
      if (k === 'space' && on.has('space') && on.size < need.length) { finish({ tested: [...on], all: false }); return; }
      if (!tools[k]) return;
      on.add(k); tools[k].classList.remove('is-nudge'); tools[k].classList.add('fx-ok');
      try { if (o.sound) o.sound(k); else kit.sfx.blip(); } catch (_) { /* muted */ }
      if (on.size === need.length) {
        say('All pads work!');
        try { S.shout('ALL PADS WORK!'); } catch (_) { /* no shout */ }
        kit.after(900).then(() => finish({ tested: [...on], all: true }));
      } else if (on.has('space')) say('Touch SPACE again to start.');
    }));
    offs.push(S.onFrame(() => {
      if (!done) return;
      if (S.time - lastT > (o.idleS || 15)) { finish({ tested: [...on], all: false }); return; }
      if (S.time - nudgeT > (o.nudgeS || 8)) {
        nudgeT = S.time;
        const k = need.find((x) => !on.has(x));
        if (k) { tools[k].classList.add('is-nudge'); say(`Is the ${KEY_WORD[k].replace(/^[^A-Z]+/, '')} clip on? Touch it!`); }
      }
    }));
    reg(S).offs.push(() => finish({ tested: [...on], all: false }));
    return p;
  }
  const doc = S.view.ownerDocument;
  const el = doc.createElement('div'); el.className = 'fx-pads'; el.setAttribute('data-keys-ignore', '');
  const caps = {};
  const gridEl = doc.createElement('div'); gridEl.className = 'fx-pads__grid';
  for (const k of PAD_GRID) {                       // always the board's 3×3; keys the game doesn't use are blank cells
    const c = doc.createElement('span');
    if (keys.includes(k)) { c.className = 's25-key fx-pads__cap'; if (S.keyFace) c.innerHTML = S.keyFace(k); else c.textContent = S.keycap(k); caps[k] = c; } else c.style.visibility = 'hidden';
    gridEl.appendChild(c);
  }
  if (keys.includes('click')) { const c = doc.createElement('span'); c.className = 's25-key fx-pads__cap'; c.textContent = S.keycap('click'); c.style.gridColumn = '1 / -1'; caps.click = c; gridEl.appendChild(c); }
  el.innerHTML = `<div class="fx-pads__kick">${o.title || 'TEST YOUR PADS'}</div>`;
  const line = doc.createElement('div'); line.className = 'fx-pads__line'; line.textContent = o.line || 'Touch every pad!';
  el.append(gridEl, line);
  S.view.appendChild(el);
  // fit the card to the view (phones, short landscape): transform-scale about its centre
  const fitPads = () => {
    const vw = S.view.clientWidth, vh = S.view.clientHeight;
    const z = Math.min(vh < 520 || vw < 600 ? 0.62 : 1, (vh - 24) / Math.max(1, el.offsetHeight), (vw - 24) / Math.max(1, el.offsetWidth));
    el.style.transform = `translate(-50%,-50%) scale(${Math.max(0.3, Math.min(1, z))})`;
  };
  fitPads();
  const on = new Set();
  let lastT = S.time, nudgeT = S.time, done = null;
  const finish = (res) => { if (!done) return; const d = done; done = null; for (const off of offs.splice(0)) off(); el.remove(); d(res); };
  const offs = [];
  const p = new Promise((res) => { done = res; });
  if (S.onResize) offs.push(S.onResize(fitPads));
  offs.push(kit.keys.on(keys, (k) => {
    if (!done || S.cardOpen) return;
    lastT = nudgeT = S.time;
    if (k === 'space' && on.has('space') && on.size < keys.length) { finish({ tested: [...on], all: false }); return; }
    on.add(k); caps[k].classList.add('is-on'); caps[k].classList.remove('is-nudge');
    try { if (o.sound) o.sound(k); else kit.sfx.blip(); } catch (_) { /* muted */ }
    if (on.size === keys.length) {
      line.textContent = 'ALL PADS WORK!';
      try { S.shout('ALL PADS WORK!'); } catch (_) { /* no shout */ }
      kit.after(900).then(() => finish({ tested: [...on], all: true }));
    } else if (on.has('space')) line.textContent = 'Touch SPACE again to start.';
  }));
  offs.push(S.onFrame(() => {
    if (!done) return;
    if (S.time - lastT > (o.idleS || 15)) { finish({ tested: [...on], all: false }); return; }
    if (S.time - nudgeT > (o.nudgeS || 8)) {
      nudgeT = S.time;
      const k = keys.find((x) => !on.has(x));
      if (k) { caps[k].classList.add('is-nudge'); kit.hud.caption(`Is the ${KEY_WORD[k].replace(/^[^A-Z]+/, '')} clip on? Touch it!`); }
    }
  }));
  reg(S).offs.push(() => finish({ tested: [...on], all: false }));
  return p;
}

/* ───────────────────────────── utils ───────────────────────────── */

/** Tiny seeded random (same scene every load, so screenshots are stable). */
export function mulberry(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export default {
  HOLIDAY, BULBS, ORNAMENTS, SNOW_BURST, GOLD_BURST, XMAS_BURST, FRAMES, CAMERA, MAKEY_KEYS, KEY_WORD, JINGLES, stageLook, playJingle,
  snowfall, moodLight, snowyGround, winterBackdrop, xmasTree, star, gift, giftPile, snowman, candyCane, stringLights, houseWithChimney,
  sleigh, firework, keyPin, dressBezel, bendPanel, padCheck, glowPoints, mergeParts, toy, mulberry,
};
