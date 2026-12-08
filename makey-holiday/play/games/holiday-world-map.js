// MAKEY HOLIDAY — play/games/holiday-world-map.js
// The ground of Makey Holiday World (WORLD-DESIGN §2, §3): the floating Makey Makey board (snow on a red PCB slab),
// the cross pads, SPACE / CLICK circles and the EARTH strip, traces (paths) with vias, the frozen Trace River + rink,
// Up Hill with its candy steps, the Lantern Terrace, the sky (gradient dome, stars, ribbon aurora, doodle
// constellations), the three Banana Mountains with their clips and cables, the far ridge, the side forests and the
// lilac clouds under the board. Also the world's height function (heightAt) and walk rules (blocked).

import { THREE, buildToy } from './holiday-world-render.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ── Layout. The board is authored in a compact "source" layout and opened out by SPREAD: every zone (a world's mat +
// landmark, the plaza, the terrace, the rink, each bridge) keeps its own size and inner arrangement and moves out as one
// piece (anchor × SPREAD); the traces, arms and the open snow between zones scale with the board. ──
export const SPREAD = 2.2;            // ← the one knob for how open the board is (1 = the compact source layout)
const F = SPREAD, F1 = SPREAD - 1;
const ZONES = [
  { id: 'plaza', a: [-15, -2], r: 10.5 }, { id: 'jingle-jam', a: [-25, -2], r: 7.5 }, { id: 'midnight-launch', a: [-21, -13], r: 9 },
  { id: 'chimney-drop', a: [-4, -2], r: 8 }, { id: 'cocoa-count', a: [-15, 9.5], r: 9 }, { id: 'tree-trim-duel', a: [15, 3.2], r: 12 },
  { id: 'robo-reindeer', a: [27, 2.4], r: 9 }, { id: 'north-pole-post', a: [16, 16.6], r: 8 }, { id: 'terrace', a: [15, -16], r: 7.5 },
  { id: 'rink', a: [5, 4], r: 5 }, { id: 'b1', a: [5, -2], r: 3.6 }, { id: 'b2', a: [5, 10], r: 3.6 },
];
/** The [dx, dz] a zone moves by. */
export function zoneD(id) { const q = ZONES.find((zz) => zz.id === id); return q ? [q.a[0] * F1, q.a[1] * F1] : [0, 0]; }
/** The zone a source-layout point belongs to (nearest anchor whose radius holds it), or null for open board. */
export function zoneOf(x, z) {
  let best = null, bd = Infinity;
  for (const q of ZONES) { const d = Math.hypot(x - q.a[0], z - q.a[1]); if (d < q.r && d < bd) { bd = d; best = q.id; } }
  return best;
}
/** Source layout → world: inside a zone, shift with it; on the open board, scale. id: force a zone ('' = open board). */
export function spread(x, z, id) {
  const zid = id === undefined ? zoneOf(x, z) : id;
  if (zid) { const d = zoneD(zid); return [x + d[0], z + d[1]]; }
  return [x * F, z * F];
}
const zr = (id, o, keys) => { const d = zoneD(id); const r = { ...o }; for (const k of keys) r[k] += d[k[0] === 'x' || k.startsWith('rampX') ? 0 : 1]; return r; };

export const BOARD = { x0: -34 * F, x1: 34 * F, z0: -24 * F, z1: 20 * F, r: 6, h: 3 };
export const BW = BOARD.x1 - BOARD.x0, BH = BOARD.z1 - BOARD.z0;
export const WALK = { x0: BOARD.x0 + 3, x1: BOARD.x1 - 3, z0: BOARD.z0 + 3.5, z1: BOARD.z1 - 2.5 };
export const PLAZA = { x: -15 * F, z: -2 * F, r: 6 };
export const RINK = { x: 5 * F, z: 4 * F, rx: 4.5, rz: 3 };
export const HILL = zr('midnight-launch', { x0: -29, x1: -13, z0: -20, z1: -12, y: 2.4, slope: 1.6 }, ['x0', 'x1', 'z0', 'z1']);
export const STEPS = zr('midnight-launch', { x: -21, hw: 2.5, z0: -8, z1: -12 }, ['x', 'z0', 'z1']);
export const TERRACE = zr('terrace', { x0: 9, x1: 21, z0: -19, z1: -13, y: 1.2, slope: 1.0, rampX0: 13, rampX1: 17, rampZ0: -9 }, ['x0', 'x1', 'z0', 'z1', 'rampX0', 'rampX1', 'rampZ0']);
export const BRIDGES = [
  zr('b1', { id: 'resistor', x0: 2, x1: 8, z: -2, hw: 1.5, arch: 0.8 }, ['x0', 'x1', 'z']),
  zr('b2', { id: 'candy', x0: 2, x1: 8, z: 10, hw: 1.3, arch: 0.6 }, ['x0', 'x1', 'z']),
];
export const CIRCLES = [
  zr('tree-trim-duel', { id: 'space', x: 15, z: -2, r: 6, top: 0.3 }, ['x', 'z']),
  zr('robo-reindeer', { id: 'click', x: 27, z: -2, r: 5.2, top: 0.3 }, ['x', 'z']),
];
export const EARTH = { x0: -28 * F, x1: 28 * F, z0: 15 + zoneD('north-pole-post')[1], z1: 18 + zoneD('north-pole-post')[1], top: 0.2 };
/** Where Kip pops out on a plain start (between the plaza and the Cocoa mat). */
export const SPAWN = spread(-15, 10, 'plaza');

// The seven worlds, in badge order (the board's pads: ← ↑ → ↓ SPACE CLICK EARTH). WORLD-DESIGN §3.3 + review fixes.
const SRC_PLACES = [
  { id: 'jingle-jam', title: 'Jingle Jam', pad: 'left', color: '#ec1b31', lm: [-28, 0, -6.5], mat: [-25, 0.08, -2], top: 9.5, diy: 'Foil cupcake liners + jingle bells', ribbon: '#f16921' },
  { id: 'midnight-launch', title: 'Midnight Launch', pad: 'up', color: '#f5b400', lm: [-21, 2.4, -18.5], mat: [-21, 2.4, -13], top: 12, diy: 'Four foil squares, socks on', ribbon: '#2ab573' },
  { id: 'chimney-drop', title: 'Chimney Drop', pad: 'right', color: '#1f9e5a', lm: [-4, 0, -9], mat: [-4, 0.08, -2], top: 11, diy: 'Cardboard-box sleigh + foil gift', ribbon: '#f16921' },
  { id: 'cocoa-count', title: 'Cocoa Count Café', pad: 'down', color: '#108474', lm: [-22.5, 0, 6.5], mat: [-15, 0.08, 9.5], top: 6.5, diy: 'Metal spoon + foil marshmallows', ribbon: '#2ab573' },
  { id: 'tree-trim-duel', title: 'Tree Trim Showdown', pad: 'space', color: '#2fa8e8', lm: [15, 0.3, -3.5], mat: [15, 0.3, 3.2], top: 7.5, diy: 'Foil-backed paper ornaments', ribbon: '#f16921' },
  { id: 'robo-reindeer', title: 'Robo-Reindeer', pad: 'click', color: '#ff8a1e', lm: [27, 0, -4.5], mat: [27, 0.3, 2.4], top: 7.5, diy: 'Foil arrow cards + RUN pad', ribbon: '#2ab573' },
  { id: 'north-pole-post', title: 'North Pole Post', pad: 'earth', color: '#7a2ee8', lm: [16, 0, 12.5], mat: [16, 0.2, 16.6], top: 7, diy: 'Paper bags with foil patches', ribbon: '#f16921' },
];
export const PLACES = SRC_PLACES.map((p) => { const d = zoneD(p.id); return { ...p, lm: [p.lm[0] + d[0], p.lm[1], p.lm[2] + d[1]], mat: [p.mat[0] + d[0], p.mat[1], p.mat[2] + d[1]] }; });

// Path graph (traces). Nodes are trace corners; zips, hints and current pulses ride it.
const RING = [];
for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; RING.push([PLAZA.x + Math.cos(a) * 6.6, PLAZA.z + Math.sin(a) * 6.6]); }
const SRC_NODES = {
  r0: RING[0], r1: RING[1], r2: RING[2], r3: RING[3], r4: RING[4], r5: RING[5], r6: RING[6], r7: RING[7],
  jj: [-25, -2], up1: [-21, -8], mn: [-21, -13], cd: [-4, -2], b1w: [1.5, -2], b1e: [8.5, -2], sp1: [10, 0], sp2: [13.2, 3.2],
  tt: [15, 3.2], sc1: [20, 3.2], sc2: [20.8, 2.4], rr: [27, 2.4], cc: [-15, 9.5], cb1: [-12, 10], b2w: [1.5, 10], b2e: [8.5, 10],
  pe1: [13, 10], pe2: [13, 14.5], pe3: [14.6, 16.1], np: [16, 16.6], tr1: [15, -8.2], tr2: [15, -12.6], terr: [15, -15.5],
};
export const NODES = Object.fromEntries(Object.entries(SRC_NODES).map(([k, v]) => [k, /^r\d$/.test(k) ? v : [v[0] * F, v[1] * F]]));
// the North Pole leg ends on the EARTH strip: keep its last two corners with the zone (the strip moved with it)
{ const d = zoneD('north-pole-post'); NODES.pe3 = [14.6 * F, 16.1 + d[1]]; NODES.pe2 = [13 * F, 14.5 + d[1] - 1.2]; }
export const EDGES = [
  ['r0', 'r1'], ['r1', 'r2'], ['r2', 'r3'], ['r3', 'r4'], ['r4', 'r5'], ['r5', 'r6'], ['r6', 'r7'], ['r7', 'r0'],
  ['r4', 'jj'], ['r5', 'up1'], ['up1', 'mn'], ['r0', 'cd'], ['cd', 'b1w'], ['b1w', 'b1e'], ['b1e', 'sp1'], ['sp1', 'sp2'], ['sp2', 'tt'],
  ['tt', 'sc1'], ['sc1', 'sc2'], ['sc2', 'rr'], ['r2', 'cc'], ['cc', 'cb1'], ['cb1', 'b2w'], ['b2w', 'b2e'], ['b2e', 'pe1'], ['pe1', 'pe2'],
  ['pe2', 'pe3'], ['pe3', 'np'], ['sp1', 'tr1'], ['tr1', 'tr2'], ['tr2', 'terr'],
];
export const PLACE_NODE = { 'jingle-jam': 'jj', 'midnight-launch': 'mn', 'chimney-drop': 'cd', 'cocoa-count': 'cc', 'tree-trim-duel': 'tt', 'robo-reindeer': 'rr', 'north-pole-post': 'np' };

/** Shortest path on the trace graph between two node ids → [[x, z], …]. */
export function routeBetween(a, b) {
  const adj = {};
  for (const [p, q] of EDGES) { (adj[p] = adj[p] || []).push(q); (adj[q] = adj[q] || []).push(p); }
  const dist = { [a]: 0 }, prev = {}, todo = new Set(Object.keys(NODES));
  while (todo.size) {
    let u = null, best = Infinity;
    for (const n of todo) if ((dist[n] ?? Infinity) < best) { best = dist[n]; u = n; }
    if (u == null || u === b) break;
    todo.delete(u);
    for (const v of adj[u] || []) {
      const d = best + Math.hypot(NODES[u][0] - NODES[v][0], NODES[u][1] - NODES[v][1]);
      if (d < (dist[v] ?? Infinity)) { dist[v] = d; prev[v] = u; }
    }
  }
  const out = [];
  for (let n = b; n; n = prev[n]) { out.unshift(NODES[n].slice()); if (n === a) break; }
  return out;
}
/** The node closest to (x, z). */
export function nearestNode(x, z) {
  let best = null, bd = Infinity;
  for (const [k, [nx, nz]] of Object.entries(NODES)) { const d = Math.hypot(nx - x, nz - z); if (d < bd) { bd = d; best = k; } }
  return best;
}

// ───────────────────────────── height + walk rules ─────────────────────────────

export const riverX = (z) => 5 * F + 1.5 * Math.sin((2 * Math.PI * z) / (18 * F));
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function rinkE(x, z) { return Math.hypot((x - RINK.x) / RINK.rx, (z - RINK.z) / RINK.rz); }
/** 0 on dry snow … 1 on the ice (the river bed and the rink), with the bank in between. */
export function iceK(x, z) {
  if (z < BOARD.z0 + 1.8 || z > BOARD.z1 + 0.5) return 0;
  const dr = Math.abs(x - riverX(z)) - 2;            // < 0 inside the channel
  const de = (rinkE(x, z) - 1) * 3.2;                 // < 0 inside the rink
  const d = Math.min(dr, de);
  return 1 - smooth(d);                               // bank = 1 u
}
export function onIce(x, z) { return Math.abs(x - riverX(z)) < 2 || rinkE(x, z) < 1; }
function hillGround(x, z) {
  const dx = Math.max(HILL.x0 - x, 0, x - HILL.x1), dz = Math.max(HILL.z0 - z, 0, z - HILL.z1);
  const d = Math.hypot(dx, dz);
  return d >= HILL.slope ? 0 : HILL.y * (1 - smooth(d / HILL.slope));
}
function terraceGround(x, z) {
  const dx = Math.max(TERRACE.x0 - x, 0, x - TERRACE.x1), dz = Math.max(TERRACE.z0 - z, 0, z - TERRACE.z1);
  const d = Math.hypot(dx, dz);
  let h = d >= TERRACE.slope ? 0 : TERRACE.y * (1 - smooth(d / TERRACE.slope));
  if (x > TERRACE.rampX0 && x < TERRACE.rampX1 && z <= TERRACE.rampZ0 && z >= TERRACE.z1) h = Math.max(h, TERRACE.y * ((TERRACE.rampZ0 - z) / (TERRACE.rampZ0 - TERRACE.z1)));
  return h;
}
/** The visible ground (the displaced snow mesh): hill, terrace, river channel. */
export function groundY(x, z) {
  let h = Math.max(hillGround(x, z), terraceGround(x, z));
  const k = iceK(x, z);
  if (k > 0) h = h * (1 - k) - 0.38 * k;
  return h;
}
export function inSteps(x, z) { return Math.abs(x - STEPS.x) < STEPS.hw && z <= STEPS.z0 && z >= STEPS.z1; }
function stepTop(z) { const i = Math.min(3, Math.floor(STEPS.z0 - z)); return 0.6 * (i + 1); }
export function bridgeAt(x, z) { for (const b of BRIDGES) if (x > b.x0 && x < b.x1 && Math.abs(z - b.z) < b.hw) return b; return null; }
function bridgeY(b, x) { return b.arch * Math.sin((Math.PI * (x - b.x0)) / (b.x1 - b.x0)); }
function padTop(x, z) {
  for (const c of CIRCLES) if (Math.hypot(x - c.x, z - c.z) < c.r) return c.top;
  if (x > EARTH.x0 && x < EARTH.x1 && z > EARTH.z0 && z < EARTH.z1) return EARTH.top;
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r) return 0.1;
  if (armAt(x, z)) return 0.08;
  return 0;
}
let ARM_POLYS = null;
function armAt(x, z) {
  if (!ARM_POLYS) ARM_POLYS = ARMS.map((a) => stripPolygon(a.pts, 3));
  for (const p of ARM_POLYS) if (inPoly(x, z, p)) return true;
  return false;
}
/**
 * Where Kip's feet are: { y, kind: 'snow' | 'ice' | 'wood' | 'pad' | 'steps' }.
 * prevY decides "on the bridge" vs "on the ice under it".
 */
export function surfaceAt(x, z, prevY = 0) {
  const b = bridgeAt(x, z);
  if (b) { const by = bridgeY(b, x) + 0.12; if (prevY >= by - 0.5) return { y: by, kind: 'wood' }; }
  if (inSteps(x, z)) return { y: stepTop(z), kind: 'steps' };
  const g = groundY(x, z);
  if (onIce(x, z) && !(x > EARTH.x0 && x < EARTH.x1 && z > EARTH.z0 && z < EARTH.z1)) return { y: -0.3, kind: 'ice' };
  const p = padTop(x, z);
  if (p > 0 && g < 0.05) return { y: Math.max(p, g), kind: 'pad' };
  if (TERRACE && x > TERRACE.rampX0 && x < TERRACE.rampX1 && z <= TERRACE.rampZ0 && z >= TERRACE.z1) return { y: g, kind: 'wood' };
  return { y: Math.max(g, 0), kind: g > 0.05 ? 'snow' : (onTrace(x, z) ? 'trace' : 'snow') };
}
/** Slopes you cannot walk (the hill and terrace sides, except the steps and the ramp). */
export function blocked(x, z) {
  if (x < WALK.x0 || x > WALK.x1 || z < WALK.z0 || z > WALK.z1) return true;
  if (inSteps(x, z)) return false;
  const hx = Math.max(HILL.x0 - x, 0, x - HILL.x1), hz = Math.max(HILL.z0 - z, 0, z - HILL.z1);
  const hd = Math.hypot(hx, hz);
  if (hd > 0 && hd < HILL.slope) return true;
  if (x > TERRACE.rampX0 && x < TERRACE.rampX1 && z <= TERRACE.rampZ0 + 0.01 && z >= TERRACE.z1 - 0.01) return false;
  const tx = Math.max(TERRACE.x0 - x, 0, x - TERRACE.x1), tz = Math.max(TERRACE.z0 - z, 0, z - TERRACE.z1);
  const td = Math.hypot(tx, tz);
  if (td > 0 && td < TERRACE.slope) return true;
  return false;
}
// Traces on snow (drawn in the ground texture; Kip's steps tick on them).
let TRACE_SEGS = null;
function traceSegs() {
  if (TRACE_SEGS) return TRACE_SEGS;
  TRACE_SEGS = EDGES.map(([a, b]) => [NODES[a], NODES[b]]);
  return TRACE_SEGS;
}
export function onTrace(x, z) {
  for (const [[ax, az], [bx, bz]] of traceSegs()) {
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.8) return true;
  }
  return false;
}

// The cross arms: strips from the plaza to just past each arrow mat (the ↑ arm bends 45° left round the tree).
export const ARMS = [
  { pad: 'left', pts: [[-15, -2], [-27.4, -2]] },
  { pad: 'right', pts: [[-15, -2], [-1.6, -2]] },
  { pad: 'down', pts: [[-15, -2], [-15, 11.9]] },
  { pad: 'up', pts: [[-15, -2], [-21, -8], [-21, -8.1]] },
].map((a) => ({ ...a, pts: a.pts.map(([x, z]) => [x * F, z * F]) }));
// arm tips reach just past the (moved) mats
ARMS[0].pts[1][0] = PLACES[0].mat[0] - 2.4; ARMS[1].pts[1][0] = PLACES[2].mat[0] + 2.4; ARMS[2].pts[1][1] = PLACES[3].mat[2] + 2.4; ARMS[3].pts[2][1] = STEPS.z0 + 0.1;

function stripPolygon(pts, hw) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let nx = -dz, nz = dx;
    let k = hw;
    if (i > 0 && i < pts.length - 1) {    // miter
      const d0x = p[0] - a[0], d0z = p[1] - a[1], l0 = Math.hypot(d0x, d0z) || 1;
      const n0x = -d0z / l0, n0z = d0x / l0;
      const cos = n0x * nx + n0z * nz; k = hw / Math.max(0.5, cos);
    }
    L.push([p[0] + nx * k, p[1] + nz * k]); R.push([p[0] - nx * k, p[1] - nz * k]);
  }
  return L.concat(R.reverse());
}
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ───────────────────────────── helpers ─────────────────────────────

function rr(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvas(doc, w, h) { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundRectPts(x0, z0, x1, z1, r, seg = 12) {
  const pts = [];
  const corners = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, Math.PI / 2], [x0 + r, z0 + r, Math.PI], [x1 - r, z0 + r, Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return pts;
}
/** A tube along a curve whose radius varies: r(t) for t in 0..1. */
export function taperTube(curve, segs, radial, rFn, closedEnds = true) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(t, P);
    const r = rFn(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      N.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a)).normalize();
      pos.push(P.x + N.x * r, P.y + N.y * r, P.z + N.z * r); nor.push(N.x, N.y, N.z); uv.push(t, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (closedEnds) {
    for (const end of [0, segs]) {
      const t = end / segs; curve.getPointAt(t, P);
      const T = curve.getTangentAt(t).multiplyScalar(end === 0 ? -1 : 1);
      const c = pos.length / 3; pos.push(P.x, P.y, P.z); nor.push(T.x, T.y, T.z); uv.push(t, 0.5);
      const base = end * (radial + 1);
      for (let j = 0; j < radial; j++) { if (end === 0) idx.push(c, base + j + 1, base + j); else idx.push(c, base + j, base + j + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
export const rbox = (w, h, d, r = 0.1, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));

// ───────────────────────────── build ─────────────────────────────

/**
 * Build the ground, sky and backdrop. Returns handles the world animates:
 * { group, sky: { update(t, o) }, cables: [curve…], vias, holes, glowSlots, padTex… }
 */
export function buildMap(S, M, o = {}) {
  const doc = S.view.ownerDocument;
  const scene = S.scene;
  const tier = o.tier || 'high';
  const root = new THREE.Group(); root.name = 'map'; scene.add(root);
  const disposables = [];
  const tex = (t) => { disposables.push(t); return t; };
  const geo = (g) => { disposables.push(g); return g; };

  // ── 1. the ground texture (snow, AO rings, decorative PCB traces, the paths) ──
  const GW = tier === 'low' ? 1536 : 3072, GH = Math.round((GW * BH) / BW);
  const ppu = GW / BW;
  const gx = (x) => (x - BOARD.x0) * ppu, gz = (z) => (z - BOARD.z0) * ppu;
  const gc = canvas(doc, GW, GH), g = gc.getContext('2d');
  const R = rr(7);
  g.fillStyle = '#e2e9f8'; g.fillRect(0, 0, GW, GH);
  // soft mottling (wind-blown snow)
  for (let i = 0; i < 260; i++) {
    const x = R() * GW, y = R() * GH, r = (2 + R() * 7) * ppu;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, R() < 0.5 ? 'rgba(194,207,236,.22)' : 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(194,207,236,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // decorative PCB traces on the snow (the box-front look: thin, pale, 45° bends, round pads)
  g.lineCap = 'round'; g.lineJoin = 'round';
  const keepOut = (x, z) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < 9 || CIRCLES.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1) || (z > EARTH.z0 - 1 && z < EARTH.z1 + 1) || onIce(x, z) || Math.abs(x - riverX(z)) < 3.5;
  for (let i = 0; i < 150; i++) {
    let x = BOARD.x0 + 3 + R() * (BW - 6), z = BOARD.z0 + 3 + R() * (BH - 6);
    if (keepOut(x, z)) continue;
    g.strokeStyle = 'rgba(160,178,222,.42)'; g.lineWidth = 0.18 * ppu;
    g.beginPath(); g.moveTo(gx(x), gz(z));
    let dir = Math.floor(R() * 8);
    const n = 2 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const len = 1.5 + R() * 4;
      const a = (dir * Math.PI) / 4;
      x += Math.cos(a) * len; z += Math.sin(a) * len;
      g.lineTo(gx(x), gz(z));
      dir = (dir + (R() < 0.5 ? 1 : 7)) % 8;
    }
    g.stroke();
    g.fillStyle = '#e2e9f8'; g.strokeStyle = 'rgba(160,178,222,.55)'; g.lineWidth = 0.12 * ppu;
    g.beginPath(); g.arc(gx(x), gz(z), 0.32 * ppu, 0, 7); g.fill(); g.stroke();
  }
  // AO rings under the big landmarks (multiplied darkness, 30 %)
  const aoAt = [[-28, -6.5, 5], [-4, -9, 5.5], [-22.5, 6.5, 4.6], [27, -4.5, 4.4], [18, 13, 5.4], [11, 13.5, 2.4], [-15, -2, 5.5], [-21, -18.5, 4]].map(([x, z, r]) => [...spread(x, z), r]);
  for (const [x, z, r] of aoAt) {
    const gr = g.createRadialGradient(gx(x), gz(z), 0, gx(x), gz(z), r * ppu);
    gr.addColorStop(0, 'rgba(70,60,140,.30)'); gr.addColorStop(0.6, 'rgba(70,60,140,.14)'); gr.addColorStop(1, 'rgba(70,60,140,0)');
    g.fillStyle = gr; g.fillRect(gx(x) - r * ppu, gz(z) - r * ppu, r * 2 * ppu, r * 2 * ppu);
  }
  // the paths: 1.6 u traces pressed into the snow
  const drawTraces = (w, col) => {
    g.strokeStyle = col; g.lineWidth = w * ppu;
    for (const [a, b] of EDGES) { g.beginPath(); g.moveTo(gx(NODES[a][0]), gz(NODES[a][1])); g.lineTo(gx(NODES[b][0]), gz(NODES[b][1])); g.stroke(); }
  };
  drawTraces(1.85, '#9fb3e6'); drawTraces(1.45, '#b9caf2'); drawTraces(0.3, 'rgba(255,255,255,.35)');
  // ice cracks / river bed tint (under the ice the bed is deep blue)
  for (let z = BOARD.z0 + 2; z <= BOARD.z1 + 0.5; z += 0.25) {
    const x = riverX(z);
    g.fillStyle = '#7fa8e0'; g.fillRect(gx(x - 2.2), gz(z), 4.4 * ppu, 0.3 * ppu);
  }
  g.fillStyle = '#7fa8e0'; g.beginPath(); g.ellipse(gx(RINK.x), gz(RINK.z), RINK.rx * ppu, RINK.rz * ppu, 0, 0, 7); g.fill();
  const groundTex = tex(new THREE.CanvasTexture(gc)); groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 8;
  // roughness: snow 0.9 with tiny low-roughness glints (specular sparkle, never emissive)
  const rc = canvas(doc, GW / 2, GH / 2), rg = rc.getContext('2d');
  rg.fillStyle = 'rgb(232,232,232)'; rg.fillRect(0, 0, rc.width, rc.height);
  if (tier !== 'low') for (let i = 0; i < 9000; i++) { const v = 40 + Math.floor(R() * 80); rg.fillStyle = `rgb(${v},${v},${v})`; rg.fillRect(R() * rc.width, R() * rc.height, 1, 1); }
  const roughTex = tex(new THREE.CanvasTexture(rc));

  // ── 2. the snow top: a displaced grid clamped to the board's rounded outline ──
  {
    const step = tier === 'low' ? 1.0 : 0.6;
    const nx = Math.round(BW / step), nz = Math.round(BH / step);
    const pos = [], uv = [], idx = [];
    const inner = (x, z) => {
      const cx = Math.max(BOARD.x0 + BOARD.r, Math.min(BOARD.x1 - BOARD.r, x)), cz = Math.max(BOARD.z0 + BOARD.r, Math.min(BOARD.z1 - BOARD.r, z));
      const d = Math.hypot(x - cx, z - cz);
      if (d <= BOARD.r) return [x, z];
      return [cx + ((x - cx) / d) * BOARD.r, cz + ((z - cz) / d) * BOARD.r];
    };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [x, z] = inner(BOARD.x0 + i * step, BOARD.z0 + j * step);
      pos.push(x, groundY(x, z), z); uv.push((x - BOARD.x0) / BW, 1 - (z - BOARD.z0) / BH);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const gg = geo(new THREE.BufferGeometry());
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx); gg.computeVertexNormals();
    groundTex.flipY = true; roughTex.flipY = true;
    const snowMat = M.own(new THREE.MeshStandardMaterial({ map: groundTex, roughnessMap: roughTex, roughness: 1, metalness: 0, color: '#ffffff' }));
    const ground = new THREE.Mesh(gg, snowMat); ground.receiveShadow = true; ground.name = 'ground';
    root.add(ground);
  }

  // ── 3. the red PCB slab: cliff walls with silkscreen, a lip, and a pillowy snow overhang ──
  const outline = roundRectPts(BOARD.x0, BOARD.z0, BOARD.x1, BOARD.z1, BOARD.r, 12);
  {
    const sc2 = canvas(doc, 1024, 128), s = sc2.getContext('2d');
    // 24 u of cliff per tile, 3 u tall: lip, red, dark base, white silkscreen symbols + via dots, dark-red doodles
    s.fillStyle = '#ec1b31'; s.fillRect(0, 0, 1024, 128);
    const gr = s.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(0.75, 'rgba(0,0,0,.0)'); gr.addColorStop(1, 'rgba(60,0,10,.35)');
    s.fillStyle = gr; s.fillRect(0, 0, 1024, 128);
    s.fillStyle = '#ff3b4f'; s.fillRect(0, 0, 1024, 11);
    s.fillStyle = '#7d0718'; s.fillRect(0, 102, 1024, 26);
    const u = 1024 / 24;
    s.strokeStyle = 'rgba(255,255,255,.85)'; s.fillStyle = 'rgba(255,255,255,.85)'; s.lineWidth = 4; s.lineCap = 'round'; s.lineJoin = 'round';
    const sym = ['left', 'up', 'down', 'right', 'ring', 'ring', 'earth'];
    for (let i = 0; i < 4; i++) {
      const cx = (i * 6 + 3) * u, cy = 56, k = sym[i % sym.length];
      s.save(); s.translate(cx, cy);
      if (k === 'ring') { s.beginPath(); s.arc(0, 0, 18, 0, 7); s.stroke(); }
      else if (k === 'earth') { s.beginPath(); s.moveTo(0, -18); s.lineTo(0, 0); s.moveTo(-16, 0); s.lineTo(16, 0); s.moveTo(-10, 8); s.lineTo(10, 8); s.moveTo(-4, 16); s.lineTo(4, 16); s.stroke(); }
      else { const rot = { left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2, right: 0 }[k]; s.rotate(rot); s.beginPath(); s.moveTo(-18, -6); s.lineTo(4, -6); s.lineTo(4, -16); s.lineTo(20, 0); s.lineTo(4, 16); s.lineTo(4, 6); s.lineTo(-18, 6); s.closePath(); s.stroke(); }
      s.restore();
      // via dots and a thin trace between symbols
      s.beginPath(); s.moveTo(cx + 32, 56); s.lineTo(cx + 60, 56); s.lineTo(cx + 74, 40); s.lineTo(cx + 96, 40); s.stroke();
      s.beginPath(); s.arc(cx + 100, 40, 6, 0, 7); s.stroke();
      // dark-red doodle (line art, no words): banana / note / cloud / controller
      s.save(); s.strokeStyle = '#9c0a1f'; s.lineWidth = 3.5; s.translate(cx + 150, 64);
      if (i === 0) { s.beginPath(); s.moveTo(-30, -10); s.quadraticCurveTo(0, 30, 34, -14); s.quadraticCurveTo(4, 14, -30, -10); s.stroke(); }
      if (i === 1) { s.beginPath(); s.arc(-8, 18, 9, 0, 7); s.moveTo(1, 18); s.lineTo(1, -26); s.quadraticCurveTo(14, -18, 18, -6); s.stroke(); }
      if (i === 2) { s.beginPath(); for (let k2 = 0; k2 < 5; k2++) s.arc(-28 + k2 * 14, (k2 % 2) * 6 - 6, 11, Math.PI, 0); s.stroke(); s.beginPath(); s.arc(-30, 22, 4, 0, 7); s.arc(-38, 30, 2.5, 0, 7); s.stroke(); }
      if (i === 3) { s.beginPath(); s.rect(-34, -16, 68, 34); s.moveTo(-20, 1); s.lineTo(-8, 1); s.moveTo(-14, -5); s.lineTo(-14, 7); s.stroke(); s.beginPath(); s.arc(14, 1, 5, 0, 7); s.arc(26, 1, 5, 0, 7); s.stroke(); }
      s.restore();
    }
    const wallTex = tex(new THREE.CanvasTexture(sc2)); wallTex.colorSpace = THREE.SRGBColorSpace; wallTex.wrapS = THREE.RepeatWrapping; wallTex.anisotropy = 4;
    const pos = [], nor = [], uvs = [], idx = [];
    let acc = 0;
    const ring = outline.concat([outline[0]]);
    for (let i = 0; i < ring.length; i++) {
      if (i > 0) acc += Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]);
      const [x, z] = ring[i];
      const a = ring[Math.max(0, i - 1)], b = ring[Math.min(ring.length - 1, i + 1)];
      let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      for (const y of [0.02, -BOARD.h]) { pos.push(x + nx * 0.02, y, z + nz * 0.02); nor.push(nx, 0, nz); uvs.push(acc / 24, y > -1 ? 1 : 0); }
    }
    for (let i = 0; i < ring.length - 1; i++) { const a = i * 2, b = a + 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const wg = geo(new THREE.BufferGeometry());
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    wg.setIndex(idx);
    const wall = new THREE.Mesh(wg, M.own(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.42, metalness: 0 })));
    wall.receiveShadow = true; root.add(wall);
    // the underside
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
    const bottom = new THREE.Mesh(geo(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2)), M.std('#5a0412', { roughness: 0.8 }));
    bottom.position.y = -BOARD.h; root.add(bottom);
    // the snow lip: a fat tube along the edge, rolling over the cliff
    const lipPts = outline.map(([x, z]) => { const cx = Math.max(BOARD.x0 + BOARD.r, Math.min(BOARD.x1 - BOARD.r, x)), cz = Math.max(BOARD.z0 + BOARD.r, Math.min(BOARD.z1 - BOARD.r, z)); const d = Math.hypot(x - cx, z - cz) || 1; return new THREE.Vector3(cx + ((x - cx) / d) * (BOARD.r - 0.15), -0.05, cz + ((z - cz) / d) * (BOARD.r - 0.15)); });
    const lipCurve = new THREE.CatmullRomCurve3(lipPts, true);
    const lip = new THREE.Mesh(geo(new THREE.TubeGeometry(lipCurve, 260, 0.5, 10, true)), M.std('#e8eefb', { roughness: 0.85 }));
    lip.scale.y = 0.7; lip.receiveShadow = true; root.add(lip);
  }

  // ── 4. pads: the cross arms + plaza rug, SPACE / CLICK circles, EARTH strip (glossy red solder mask) ──
  const holes = [];       // decorative + mat clip holes: { x, y, z, r, mat? }
  {
    const PW = tier === 'low' ? 1536 : 3072, PH = Math.round((PW * BH) / BW), pp = PW / BW;
    const pc = canvas(doc, PW, PH), p = pc.getContext('2d');
    const px = (x) => (x - BOARD.x0) * pp, pz = (z) => (z - BOARD.z0) * pp;
    p.fillStyle = '#ec1b31'; p.fillRect(0, 0, PW, PH);
    // subtle solder-mask traces on the red
    p.strokeStyle = 'rgba(125,7,24,.35)'; p.lineWidth = 0.14 * pp; p.lineCap = 'round';
    for (let i = 0; i < 140; i++) { const x = BOARD.x0 + R() * BW, z = BOARD.z0 + R() * BH, d = (Math.floor(R() * 4) * Math.PI) / 2, l = 1 + R() * 3; p.beginPath(); p.moveTo(px(x), pz(z)); p.lineTo(px(x + Math.cos(d) * l), pz(z + Math.sin(d) * l)); p.stroke(); }
    // white arrow outlines on the arms (pointing outward, the mat at the tip)
    p.strokeStyle = '#ffffff'; p.lineWidth = 0.3 * pp; p.lineJoin = 'round';
    const arrow = (x, z, ang, len) => {
      p.save(); p.translate(px(x), pz(z)); p.rotate(ang); const s = pp;
      p.beginPath(); p.moveTo(-len * s, -1.2 * s); p.lineTo(0, -1.2 * s); p.lineTo(0, -2.4 * s); p.lineTo(2.6 * s, 0); p.lineTo(0, 2.4 * s); p.lineTo(0, 1.2 * s); p.lineTo(-len * s, 1.2 * s); p.closePath(); p.stroke();
      p.restore();
    };
    arrow(-22.6 * F, -2 * F, Math.PI, 1.8); arrow(-7.0 * F, -2 * F, 0, 2.2); arrow(-15 * F, 5.6 * F, Math.PI / 2, 1.2); arrow(-19.6 * F, -6.6 * F, -Math.PI * 0.75, 0.6);
    // plaza rug: a white ring
    p.strokeStyle = '#ffffff'; p.lineWidth = 0.35 * pp; p.beginPath(); p.arc(px(PLAZA.x), pz(PLAZA.z), (PLAZA.r - 0.55) * pp, 0, 7); p.stroke();
    // SPACE / CLICK: white ring + tin-silver rim
    for (const c of CIRCLES) {
      p.strokeStyle = '#ffffff'; p.lineWidth = 0.5 * pp; p.beginPath(); p.arc(px(c.x), pz(c.z), (c.r - 0.75) * pp, 0, 7); p.stroke();
      p.strokeStyle = '#c9ced8'; p.lineWidth = 0.4 * pp; p.beginPath(); p.arc(px(c.x), pz(c.z), (c.r - 0.2) * pp, 0, 7); p.stroke();
    }
    // EARTH: a white border line
    p.strokeStyle = 'rgba(255,255,255,.9)'; p.lineWidth = 0.18 * pp; p.strokeRect(px(EARTH.x0 + 0.4), pz(EARTH.z0 + 0.35), (EARTH.x1 - EARTH.x0 - 0.8) * pp, (EARTH.z1 - EARTH.z0 - 0.7) * pp);
    // snow dusting on the pad edges (soft white)
    const padTex = tex(new THREE.CanvasTexture(pc)); padTex.colorSpace = THREE.SRGBColorSpace; padTex.anisotropy = 8;
    const padMat = M.own(new THREE.MeshPhysicalMaterial({ map: padTex, roughness: 0.32, metalness: 0, clearcoat: tier === 'high' ? 0.5 : 0, clearcoatRoughness: 0.3 }));
    const worldUV = (g2) => { const P = g2.attributes.position, uv = []; for (let i = 0; i < P.count; i++) uv.push((P.getX(i) - BOARD.x0) / BW, 1 - (P.getZ(i) - BOARD.z0) / BH); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g2; };
    const extrude = (pts2, h, bevel = 0.05) => {
      const sh = new THREE.Shape(pts2.map(([x, z]) => new THREE.Vector2(x, -z)));
      const e = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, h - bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 40 });
      e.rotateX(-Math.PI / 2);      // shape y → -z, extrude z → y
      return worldUV(e);
    };
    const parts = [];
    for (const a of ARMS) { const poly = stripPolygon(a.pts, 3); parts.push(extrude(poly, 0.06)); }
    const circ = (x, z, r, n = 64) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);
    const plaza = extrude(circ(PLAZA.x, PLAZA.z, PLAZA.r, 72), 0.1); parts.push(plaza);
    for (const c of CIRCLES) { const e = extrude(circ(c.x, c.z, c.r, 72), 0.28, 0.08); parts.push(e); }
    const earthPts = roundRectPts(EARTH.x0, EARTH.z0, EARTH.x1, EARTH.z1, 1.2, 6);
    const eg = extrude(earthPts, 0.6, 0.08); eg.translate(0, -0.4, 0); parts.push(eg);
    for (const pg of parts) { const m = new THREE.Mesh(pg, padMat); m.receiveShadow = true; m.renderOrder = 0; root.add(m); disposables.push(pg); }
    // fixes for coplanar overlaps: lift the plaza a hair above the arms
    plaza.translate(0, 0.012, 0);
    // decorative clip holes: 2 per arm, 2 stacked per circle (the mats are the front ones), pairs on EARTH
    holes.push({ x: -21.8 * F, z: -2 * F, r: 0.8 }, { x: -9 * F, z: -2 * F, r: 0.8 }, { x: -19.9 * F, z: -5.7 * F, r: 0.7 });
    { const [hx, hz] = spread(15, -7.8, 'tree-trim-duel'); holes.push({ x: hx, z: hz, r: 1.2, y: 0.3 }); }
    const ez = (EARTH.z0 + EARTH.z1) / 2 + 0.1;
    for (let x = -26; x <= 26; x += 5) { if (x > 2 && x < 8) continue; if (Math.abs(x - 16) < 3) continue; holes.push({ x: x * F - 0.7, z: ez, r: 0.55, y: 0.2 }, { x: x * F + 0.7, z: ez, r: 0.55, y: 0.2 }); }
  }

  // ── 5. vias along the traces (tin-silver ring dots, instanced) ──
  const viaPts = [];
  for (const [a, b] of EDGES) {
    const [ax, az] = NODES[a], [bx, bz] = NODES[b];
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4));
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (bridgeAt(x, z) || onIce(x, z) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < 6.2) continue;
      if (viaPts.some(([vx, vz]) => Math.hypot(vx - x, vz - z) < 1.6)) continue;
      if (PLACES.some((pl) => Math.hypot(pl.mat[0] - x, pl.mat[2] - z) < 2.6)) continue;
      viaPts.push([x, z, surfaceAt(x, z).y]);
    }
  }
  {
    const vg = geo(new THREE.TorusGeometry(0.3, 0.09, 6, 16).rotateX(Math.PI / 2));
    const vm = new THREE.InstancedMesh(vg, M.std('#c9ced8', { roughness: 0.3, metalness: 0.6 }), viaPts.length);
    const m4 = new THREE.Matrix4();
    viaPts.forEach(([x, z, y], i) => { m4.makeTranslation(x, y + 0.03, z); vm.setMatrixAt(i, m4); });
    vm.receiveShadow = true; root.add(vm);
  }

  // ── 6. clip holes: tin-silver plated rings + dark wells (instanced); the mats are big ones with a game-colour rim ──
  for (const pl of PLACES) holes.push({ x: pl.mat[0], z: pl.mat[2], y: pl.mat[1], r: 2.0, mat: pl });
  holes.push({ x: SPAWN[0], z: SPAWN[1], y: 0.08, r: 1.1, spawn: true });
  let rimMesh = null;
  {
    // ring profile: a rounded plated collar (lathe), inner r 0.65, outer 1 (scaled per hole)
    const prof = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; prof.push(new THREE.Vector2(0.825 + Math.cos(a) * 0.175, Math.max(0, Math.sin(a) * 0.12))); }
    const ringG = geo(new THREE.LatheGeometry(prof, 40));
    const wellG = geo(new THREE.CircleGeometry(0.67, 32).rotateX(-Math.PI / 2));
    const rimG = geo(new THREE.RingGeometry(1.0, 1.075, 48).rotateX(-Math.PI / 2));
    const ringM = new THREE.InstancedMesh(ringG, M.std('#dfe3ea', { roughness: 0.22, metalness: 0.75 }), holes.length);
    const wellM = new THREE.InstancedMesh(wellG, M.std('#3a1020', { roughness: 0.9 }), holes.length);
    const mats = holes.filter((h) => h.mat);
    rimMesh = new THREE.InstancedMesh(rimG, M.own(new THREE.MeshBasicMaterial({ color: '#ffffff' })), mats.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), P = new THREE.Vector3();
    holes.forEach((h, i) => {
      const y = h.y != null ? h.y : surfaceAt(h.x, h.z).y;
      h.y = y;
      sc.set(h.r, h.r, h.r); P.set(h.x, y + 0.005, h.z); m4.compose(P, q, sc); ringM.setMatrixAt(i, m4);
      sc.set(h.r, 1, h.r); P.set(h.x, y + 0.012, h.z); m4.compose(P, q, sc); wellM.setMatrixAt(i, m4);
    });
    mats.forEach((h, i) => { sc.set(h.r, 1, h.r); P.set(h.x, h.y + 0.03, h.z); m4.compose(P, q, sc); rimMesh.setMatrixAt(i, m4); rimMesh.setColorAt(i, new THREE.Color(h.mat.color)); });
    ringM.receiveShadow = true; wellM.receiveShadow = true;
    root.add(ringM, wellM, rimMesh);
  }

  // ── 7. ice: river + rink (glassy physical), cracks texture, a moving sheen ──
  let sheen = null;
  {
    const ic = canvas(doc, 256, 256), ig = ic.getContext('2d');
    ig.fillStyle = '#bfe9ff'; ig.fillRect(0, 0, 256, 256);
    ig.strokeStyle = 'rgba(255,255,255,.75)'; ig.lineWidth = 2; ig.lineCap = 'round';
    for (let i = 0; i < 16; i++) { let x = R() * 256, y = R() * 256; ig.beginPath(); ig.moveTo(x, y); for (let k = 0; k < 3; k++) { const a = (Math.floor(R() * 8) * Math.PI) / 4; x += Math.cos(a) * 30; y += Math.sin(a) * 30; ig.lineTo(x, y); } ig.stroke(); ig.beginPath(); ig.arc(x, y, 3, 0, 7); ig.stroke(); }
    const iceTex = tex(new THREE.CanvasTexture(ic)); iceTex.colorSpace = THREE.SRGBColorSpace; iceTex.wrapS = iceTex.wrapT = THREE.RepeatWrapping;
    const pos = [], uv = [], idx = [];
    const zs = []; for (let z = BOARD.z0 + 1.8; z <= BOARD.z1 + 0.4; z += 0.5) zs.push(z);
    const cols = 14;
    zs.forEach((z, j) => {
      let xl = riverX(z) - 2.25, xr2 = riverX(z) + 2.25;
      const dz = (z - RINK.z) / (RINK.rz + 0.25);
      if (Math.abs(dz) < 1) { const w = (RINK.rx + 0.25) * Math.sqrt(1 - dz * dz); xl = Math.min(xl, RINK.x - w); xr2 = Math.max(xr2, RINK.x + w); }
      for (let i = 0; i <= cols; i++) { const x = xl + ((xr2 - xl) * i) / cols; pos.push(x, -0.3, z); uv.push(x / 6, z / 6); }
      if (j > 0) for (let i = 0; i < cols; i++) { const a = (j - 1) * (cols + 1) + i, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    });
    const ig2 = geo(new THREE.BufferGeometry());
    ig2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ig2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    ig2.setIndex(idx); ig2.computeVertexNormals();
    const iceMat = M.own(new THREE.MeshPhysicalMaterial({ map: iceTex, color: '#d8f2ff', roughness: 0.08, metalness: 0, clearcoat: tier === 'low' ? 0 : 1, clearcoatRoughness: 0.05, emissive: new THREE.Color('#3a8fd0'), emissiveIntensity: 0.22, envMapIntensity: 1.6 }));
    const ice = new THREE.Mesh(ig2, iceMat); ice.receiveShadow = true; ice.renderOrder = 1; root.add(ice);
    if (tier !== 'low') {
      const sg = geo(new THREE.PlaneGeometry(3.2, 0.5).rotateX(-Math.PI / 2));
      sheen = new THREE.Mesh(sg, M.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.3, 1.5), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })));
      sheen.position.set(riverX(0), -0.27, 0); sheen.rotation.y = 0.5; root.add(sheen);
    }
    // the icicle curtain where the river falls off the front cliff
    const icParts = [];
    for (let i = 0; i < 9; i++) { const x = riverX(BOARD.z1) - 2 + i * 0.5; icParts.push({ g: new THREE.ConeGeometry(0.16 + (i % 3) * 0.05, 0.9 + ((i * 7) % 5) * 0.35, 6), at: [x, -0.9 - ((i * 7) % 5) * 0.17, BOARD.z1 + 0.15], rot: [Math.PI, 0, 0], color: '#cfefff', m: 'glossy' }); }
    icParts.push({ g: new THREE.BoxGeometry(4.6, 0.5, 0.6), at: [riverX(BOARD.z1), -0.42, BOARD.z1], color: '#bfe9ff', m: 'glossy' });
    buildToy(icParts, { M, parent: root, cast: false });
  }

  // ── 8. Up Hill sides are in the ground mesh; its candy steps, the terrace stone face + ramp boards, bridges ──
  {
    const parts = [];
    for (let i = 0; i < 4; i++) {
      const top = 0.6 * (i + 1), z0 = STEPS.z0 - i, z1 = z0 - 1;
      parts.push({ g: rbox(5, top, 1.0, 0.08), at: [STEPS.x, top / 2, (z0 + z1) / 2], color: '#f5f9ff', m: 'snow' });
      // candy stripes on the riser (front face)
      for (let s = 0; s < 7; s++) parts.push({ g: new THREE.BoxGeometry(0.34, 0.5, 0.04), at: [STEPS.x - 2.1 + s * 0.7, top - 0.32, z0 + 0.01], rot: [0, 0, 0.5], color: s % 2 ? '#ffffff' : '#ec1b31', m: 'plastic' });
    }
    // terrace: a snowy stone platform face (the ground mesh carries the top), ramp boards
    for (let z = TERRACE.rampZ0 - 0.25; z > TERRACE.z1; z -= 0.5) {
      const y = TERRACE.y * ((TERRACE.rampZ0 - z) / (TERRACE.rampZ0 - TERRACE.z1));
      parts.push({ g: rbox(4.2, 0.14, 0.44, 0.04), at: [(TERRACE.rampX0 + TERRACE.rampX1) / 2, y + 0.06, z], rot: [Math.atan2(TERRACE.y, 4), 0, 0], color: (Math.round(z * 2) % 2) ? '#c99a5b' : '#b5864a', m: 'paint' });
    }
    for (const x of [TERRACE.rampX0 - 0.1, TERRACE.rampX1 + 0.1]) parts.push({ g: new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), at: [x, 1.2, (TERRACE.rampZ0 + TERRACE.z1) / 2], rot: [Math.PI / 2 + Math.atan2(1.2, 4), 0, 0], color: '#ffffff', m: 'plastic' });
    // bridges: Resistor Bridge (8 planks striped like resistor colour bands) and the Candy Bridge
    const bandCols = ['#8a4b2a', '#ec1b31', '#f16921', '#ffdd17', '#2ab573', '#2ea8ff', '#9a47ff', '#c9ced8'];
    for (const b of BRIDGES) {
      const n = 8, L = b.x1 - b.x0;
      for (let i = 0; i < n; i++) {
        const xa = b.x0 + (L * (i + 0.5)) / n, y = bridgeY(b, xa);
        const ang = Math.atan((b.arch * Math.PI / L) * Math.cos((Math.PI * (xa - b.x0)) / L));
        parts.push({ g: rbox(L / n - 0.06, 0.18, b.hw * 2, 0.05), at: [xa, y, b.z], rot: [0, 0, ang], color: '#e7c48d', m: 'paint' });
        if (b.id === 'resistor') parts.push({ g: new THREE.BoxGeometry(L / n - 0.3, 0.02, b.hw * 2 - 0.3), at: [xa, y + 0.1, b.z], rot: [0, 0, ang], color: bandCols[i], m: 'plastic' });
      }
      // rails: candy-striped posts + a rope rail
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 4; i++) {
          const x = b.x0 + (L * i) / 4, y = bridgeY(b, x);
          parts.push({ g: new THREE.CylinderGeometry(0.09, 0.09, 0.9, 8), at: [x, y + 0.45, b.z + side * (b.hw - 0.08)], color: i % 2 ? '#ffffff' : '#ec1b31', m: 'plastic' });
          parts.push({ g: new THREE.SphereGeometry(0.13, 10, 8), at: [x, y + 0.92, b.z + side * (b.hw - 0.08)], color: '#ffdd17', m: 'plastic' });
        }
        const pts = []; for (let i = 0; i <= 12; i++) { const x = b.x0 + (L * i) / 12; pts.push(new THREE.Vector3(x, bridgeY(b, x) + 0.82, b.z + side * (b.hw - 0.08))); }
        parts.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 6), color: b.id === 'candy' ? '#ff5fa2' : '#c9ced8', m: b.id === 'candy' ? 'plastic' : 'metal' });
      }
    }
    // back header pins (W A S D F G)
    const pinX = [-11.5, -9.2, -6.9, -4.6, -2.3, 0].map((x) => x + 5.75 - 5.75 * F);
    pinX.forEach((x, i) => {
      parts.push({ g: new THREE.CylinderGeometry(0.45, 0.5, 1.1, 18), at: [x, 0.55, -21.5 * F], color: '#c9ced8', m: 'metal' });
      parts.push({ g: new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), at: [x, 1.1, -21.5 * F], color: i < 4 ? '#ffffff' : '#ffdd17', m: 'plastic' });
    });
    buildToy(parts, { M, parent: root });
  }

  // ── 9. sky dome (gradient + a dark patch behind the clock tower), stars, aurora, doodle constellations ──
  const sky = {};
  {
    const skyMat = M.own(new THREE.ShaderMaterial({
      uniforms: { dark: { value: 0.3 }, darkDir: { value: new THREE.Vector3(-21, 18, -60).normalize() }, bright: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; uniform float dark; uniform vec3 darkDir; uniform float bright;
        vec3 c0 = vec3(0.0034,0.0065,0.0513); vec3 c1 = vec3(0.0242,0.0284,0.2384); vec3 c2 = vec3(0.1981,0.1590,0.7454); vec3 c3 = vec3(1.0,0.4508,0.5841); vec3 c4 = vec3(0.2582,0.2122,0.7454);
        void main(){
          float e = asin(clamp(vDir.y, -1.0, 1.0)) / 1.5708;   // 1 zenith, 0 horizon
          float s = 1.0 - e;
          vec3 c;
          if (e < 0.0) c = mix(c4, vec3(0.1, 0.06, 0.32), clamp(-e * 3.0, 0.0, 1.0));
          else if (s < 0.55) c = mix(c0, c1, s / 0.55);
          else if (s < 0.8) c = mix(c1, c2, (s - 0.55) / 0.25);
          else c = mix(c2, c3, smoothstep(0.86, 1.0, s));
          float d = max(0.0, dot(normalize(vDir), darkDir));
          c = mix(c, vec3(0.0015, 0.0025, 0.014), dark * smoothstep(0.82, 0.98, d));
          c *= 1.0 + bright * 0.25;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    const dome = new THREE.Mesh(geo(new THREE.SphereGeometry(220, 48, 24)), skyMat);
    dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);
    sky.mat = skyMat; sky.dome = dome;
    // stars
    const NS = tier === 'low' ? 220 : 500;
    const sp = [], sph = [];
    for (let i = 0; i < NS; i++) {
      const a = R() * Math.PI * 2, e = 0.12 + Math.pow(R(), 0.7) * 1.35;
      const y = Math.sin(Math.min(1.5, e)), r = Math.cos(Math.min(1.5, e));
      sp.push(Math.cos(a) * r * 200, y * 200, Math.sin(a) * r * 200); sph.push(R() * 6.28, 0.6 + R() * 1.6);
    }
    const sg = geo(new THREE.BufferGeometry());
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('aPh', new THREE.Float32BufferAttribute(sph, 2));
    const starMat = M.own(new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, px: { value: 1 } },
      vertexShader: 'attribute vec2 aPh; uniform float t; uniform float px; varying float vA; void main(){ vA = 0.55 + 0.45 * sin(t * 1.4 * aPh.y * 0.2 + aPh.x); gl_PointSize = (1.4 + aPh.y) * px; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(d)); gl_FragColor = vec4(vec3(1.4, 1.4, 1.6) * vA * a, a * vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; stars.renderOrder = -9; root.add(stars);
    sky.starMat = starMat;
    // aurora: 3 ribbons in one mesh, waved in the vertex shader
    const ap = [], auv = [], acol = [], aid = [];
    const ribbons = [{ y: 46, z: -125, w: 170, h: 16, c: '#2ab573', ph: 0 }, { y: 54, z: -135, w: 160, h: 13, c: '#f16921', ph: 2 }, { y: 62, z: -120, w: 120, h: 7, c: '#ff5fa2', ph: 4 }];
    let base = 0;
    for (const rb of ribbons) {
      const n = 48, c = new THREE.Color(rb.c);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= 1; j++) {
        ap.push(-rb.w / 2 + (rb.w * i) / n, rb.y + j * rb.h, rb.z); auv.push(i / n, j); acol.push(c.r, c.g, c.b, rb.ph);
      }
      for (let i = 0; i < n; i++) { const a = base + i * 2; aid.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      base += (n + 1) * 2;
    }
    const ag = geo(new THREE.BufferGeometry());
    ag.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3));
    ag.setAttribute('uv', new THREE.Float32BufferAttribute(auv, 2));
    ag.setAttribute('aCol', new THREE.Float32BufferAttribute(acol, 4));
    ag.setIndex(aid);
    const auroraMat = M.own(new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, k: { value: 0.3 }, wave: { value: 1 } },
      vertexShader: `attribute vec4 aCol; uniform float t; uniform float wave; varying vec2 vUv; varying vec3 vC;
        void main(){ vUv = uv; vC = aCol.rgb; vec3 p = position;
          float w = sin(uv.x * 9.0 + t * 0.35 + aCol.a) * 4.0 + sin(uv.x * 4.0 - t * 0.27 + aCol.a * 1.7) * 6.0;
          p.z += w * wave; p.y += sin(uv.x * 6.0 + t * 0.3 + aCol.a) * 2.0 * wave + uv.y * w * 0.15 * wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float k; uniform float t; varying vec2 vUv; varying vec3 vC;
        void main(){ float edge = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y)); float ends = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
          float streak = 0.75 + 0.25 * sin(vUv.x * 80.0 + t * 0.2);
          float a = edge * ends * streak * k; gl_FragColor = vec4(vC * 1.6 * a, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    }));
    const aurora = new THREE.Mesh(ag, auroraMat); aurora.frustumCulled = false; aurora.renderOrder = -8; root.add(aurora);
    sky.auroraMat = auroraMat;
    // doodle constellations: 5 line drawings on one atlas, revealed (wipe) as bells are found
    const atlas = drawDoodleAtlas(doc);
    const dTex = tex(new THREE.CanvasTexture(atlas)); dTex.colorSpace = THREE.NoColorSpace;
    const spots = [[-0.62, 0.33], [0.0, 0.3], [0.6, 0.34], [-0.32, 0.55], [0.34, 0.57]];   // [azimuth (rad, 0 = straight back), elevation]
    const dp = [], duv = [], dfill = [], dlu = [], didx = [];
    spots.forEach(([az, el], k) => {
      const cx = Math.sin(az) * Math.cos(el) * 180, cy = Math.sin(el) * 180, cz = -Math.cos(az) * Math.cos(el) * 180;
      const c = new THREE.Vector3(cx, cy, cz), n = c.clone().normalize().negate();
      const right = new THREE.Vector3(0, 1, 0).cross(n).normalize(), up = n.clone().cross(right).normalize().negate();
      const s = 30;
      const u0 = (k % 3) / 3, v0 = Math.floor(k / 3) / 2;
      [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]].forEach(([a, b, uu, vv]) => {
        const p = c.clone().addScaledVector(right, a * s).addScaledVector(up, b * s);
        dp.push(p.x, p.y, p.z); duv.push(u0 + uu / 3, 1 - (v0 + vv / 2)); dfill.push(k); dlu.push(uu);
      });
      const o0 = k * 4; didx.push(o0, o0 + 1, o0 + 2, o0, o0 + 2, o0 + 3);
    });
    const dg = geo(new THREE.BufferGeometry());
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    dg.setAttribute('uv', new THREE.Float32BufferAttribute(duv, 2));
    dg.setAttribute('aK', new THREE.Float32BufferAttribute(dfill, 1));
    dg.setAttribute('aLu', new THREE.Float32BufferAttribute(dlu, 1));
    dg.setIndex(didx);
    const doodleMat = M.own(new THREE.ShaderMaterial({
      uniforms: { map: { value: dTex }, fill: { value: new Array(5).fill(0) }, t: { value: 0 } },
      vertexShader: 'attribute float aK; attribute float aLu; varying vec2 vUv; varying float vK; varying float vL; void main(){ vUv = uv; vK = aK; vL = aLu; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform float fill[5]; uniform float t; varying vec2 vUv; varying float vK; varying float vL;
        void main(){ vec4 s = texture2D(map, vUv); int k = int(vK + 0.5); float f = 0.0;
          for (int i = 0; i < 5; i++) if (i == k) f = fill[i];
          float shown = smoothstep(vL - 0.1, vL, f * 1.1);
          float tw = 0.75 + 0.25 * sin(t * 1.3 + vK * 2.0);
          float a = max(s.r * shown * 0.85, s.g * (0.15 + 0.6 * f) * tw);
          gl_FragColor = vec4(vec3(1.25, 1.25, 1.4) * a, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    }));
    const doodles = new THREE.Mesh(dg, doodleMat); doodles.frustumCulled = false; doodles.renderOrder = -8; root.add(doodles);
    sky.doodleMat = doodleMat;
    // the darker sky patch behind the clock tower (Up Hill)
    sky.update = (t, o2 = {}) => {
      starMat.uniforms.t.value = t; starMat.uniforms.px.value = S.renderer.getPixelRatio();
      auroraMat.uniforms.t.value = t;
      auroraMat.uniforms.wave.value = o2.still ? 0 : 1;
      if (o2.aurora != null) auroraMat.uniforms.k.value = o2.aurora;
      doodleMat.uniforms.t.value = t;
    };
  }

  // ── 10. Banana Mountains + clips + cables + plugs (box-front order: orange, red, green) ──
  const cables = [];
  {
    const bananas = [
      { base: [-24 * F, -14, BOARD.z0 - 14], h: 30, tilt: -8, clip: '#f16921', plug: [-20 * F, 0, BOARD.z0 + 0.6] },
      { base: [4 * F, -14, BOARD.z0 - 18], h: 33, tilt: 4, clip: '#ec1b31', plug: [5 * F, 0, BOARD.z0 + 0.6] },
      { base: [28 * F, -14, BOARD.z0 - 14], h: 29, tilt: 10, clip: '#2ab573', plug: [24 * F, 0, BOARD.z0 + 0.6] },
    ];
    const parts = [];
    for (const b of bananas) {
      const [bx, by, bz] = b.base, tr = THREE.MathUtils.degToRad(b.tilt);
      // the banana: a curved, tapered body rising out of the void (peeled tip at the top)
      const pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(Math.sin(t * 1.1) * 4.5 - 2 * t, t * b.h, Math.sin(t * 2.2) * 1.2)); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const body = taperTube(curve, 40, 7, (t) => 3.6 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.8)), 0.55) * (1 - t * 0.3) + 0.6, true);
      const top = curve.getPointAt(1);
      const stem = new THREE.CylinderGeometry(0.55, 0.9, 2.4, 8); stem.translate(top.x, top.y + 1.0, top.z);
      const tip = new THREE.CylinderGeometry(0.62, 0.55, 0.5, 8); tip.translate(top.x, top.y + 2.4, top.z);
      const snowCurve = new THREE.CatmullRomCurve3(pts.slice(6).map((p) => p.clone()));
      const cap = taperTube(snowCurve, 12, 7, (t) => (3.6 * Math.pow(Math.sin(Math.PI * (0.12 + (0.75 + t * 0.25) * 0.8)), 0.55) * (1 - (0.75 + t * 0.25) * 0.3) + 0.6) + 0.18 - t * 0.1, true);
      const rot = [0, 0, -tr];
      parts.push({ g: body, at: b.base, rot, color: '#ffdd17', grad: ['#d9a400', '#ffe23a'], m: 'paint' });
      parts.push({ g: stem, at: b.base, rot, color: '#9a7a2a', m: 'paint' });
      parts.push({ g: tip, at: b.base, rot, color: '#6b4a1a', m: 'paint' });
      parts.push({ g: cap, at: b.base, rot, color: '#f5f9ff', m: 'snow' });
      // the giant clip (12 u) biting the banana at y 5..9 (world)
      const clipY = 7.5 - by;     // local height
      const local = curve.getPointAt(clipY / b.h);
      const m4 = new THREE.Matrix4().makeRotationZ(-tr);
      const cp = local.clone().applyMatrix4(m4).add(new THREE.Vector3(bx, by, bz));
      const side = b.tilt < 0 ? 1 : -1;
      const clipAt = [cp.x + side * 3.4, cp.y + 1.2, cp.z + 2.2];
      const clipRot = [0.25, side > 0 ? 0.3 : Math.PI - 0.3, side * 0.5];
      clipParts(parts, clipAt, clipRot, 12, b.clip);
      // cable from the clip's boot down to the plug at the board's back edge (catenary sag 5)
      const a = new THREE.Vector3(7.3, 0, 0).applyEuler(new THREE.Euler(...clipRot)).add(new THREE.Vector3(...clipAt));
      const pb = new THREE.Vector3(b.plug[0], 0.6, b.plug[2] - 1.6 - 3.7);
      const mid = a.clone().lerp(pb, 0.5); mid.y = Math.min(a.y, pb.y) - 5;
      const cc = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.45).setY(a.y - 2.5), mid, pb.clone().lerp(mid, 0.3).setY(pb.y - 1.6), pb]);
      parts.push({ g: new THREE.TubeGeometry(cc, 64, 0.5, 8), color: b.clip, m: 'plastic' });
      cables.push({ curve: cc, color: b.clip });
      // the plug: a 6 u clip biting the board edge
      clipParts(parts, [b.plug[0], 0.6, b.plug[2] - 1.6], [0, Math.PI / 2, 0.15], 6, b.clip);
    }
    buildToy(parts, { M, parent: root, base: -50 });
  }

  // ── 11. far ridge, side forests, the lilac clouds under the board ──
  {
    // far ridge (z −70): a lumpy lilac band
    const rg2 = new THREE.PlaneGeometry(480, 30, 120, 4);
    const P = rg2.attributes.position, col = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), yv = P.getY(i);
      const top = 12 + Math.sin(x * 0.045) * 6 + Math.sin(x * 0.13 + 1) * 2.5;
      const y = yv > 0 ? top : -15;
      P.setY(i, y);
      const c = new THREE.Color(yv > 0 ? '#c9c2f6' : '#8f86d8'); col.push(c.r, c.g, c.b);
    }
    rg2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    rg2.computeVertexNormals();
    const ridge = new THREE.Mesh(geo(rg2), M.vc('snow'));
    ridge.position.set(0, -6, BOARD.z0 - 58); root.add(ridge);
    // pines: one merged geometry (trunk + 3 snowy tiers), instanced everywhere
    const pine = [];
    pine.push({ g: new THREE.CylinderGeometry(0.18, 0.26, 1.2, 6), at: [0, 0.6, 0], color: '#6b3d22' });
    for (let k = 0; k < 3; k++) {
      const r = 1.6 - k * 0.42, y = 1.3 + k * 1.15;
      pine.push({ g: new THREE.ConeGeometry(r, 1.9, 9), at: [0, y + 0.95, 0], color: k % 2 ? '#17784a' : '#0b4a2a' });
      pine.push({ g: new THREE.ConeGeometry(r * 0.72, 0.75, 9), at: [0, y + 1.42, 0], color: '#eef4ff' });
    }
    const pg = buildToy(pine, { M });
    const pineGeo = pg.children[0].geometry; disposables.push(pineGeo);
    const spots = [];
    const RP = rr(11);
    for (let i = 0; i < 30; i++) { spots.push([BOARD.x0 - 4.5 - RP() * 7, BOARD.z0 + i * (BH / 29) + RP(), 1.0 + RP() * 0.8]); spots.push([BOARD.x1 + 4.5 + RP() * 7, BOARD.z0 + i * (BH / 29) + RP(), 1.0 + RP() * 0.8]); }
    for (let i = 0; i < 26; i++) spots.push([BOARD.x0 - 6 + i * ((BW + 12) / 25) + RP() * 2, BOARD.z0 - 3 - RP() * 4, 0.45 + RP() * 0.35]);
    for (let i = 0; i < 44; i++) spots.push([-210 + i * 10 + RP() * 5, BOARD.z0 - 52 - RP() * 6, 0.6 + RP() * 0.5, 1]);
    const NP = tier === 'low' ? Math.round(spots.length * 0.6) : spots.length;
    const pines = new THREE.InstancedMesh(pineGeo, M.vc('plush'), NP);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), P2 = new THREE.Vector3();
    for (let i = 0; i < NP; i++) {
      const [x, z, s, farF] = spots[i];
      const far = !!farF;
      // side pines stand on floating snow islands below the board top
      P2.set(x, far ? -1 + Math.sin(x * 0.045) * 4 : -3.2 + (Math.abs(x) > BOARD.x1 + 3 ? 0 : 0.2), z); sc.set(s * (far ? 2.2 : 1.6), s * (far ? 2.6 : 1.9), s * (far ? 2.2 : 1.6));
      q.setFromEuler(new THREE.Euler(0, RP() * 6, 0)); m4.compose(P2, q, sc); pines.setMatrixAt(i, m4);
    }
    pines.castShadow = false; pines.receiveShadow = true; root.add(pines);
    // snow islands under the side pines + clouds under the board (one instanced puff mesh)
    const puffs = [];
    for (let i = 0; i < 9; i++) puffs.push([BOARD.x0 - 7.5, -4.2, BOARD.z0 + 3 + i * ((BH - 6) / 8), 6, 1.6, '#e8eefb'], [BOARD.x1 + 7.5, -4.2, BOARD.z0 + 3 + i * ((BH - 6) / 8), 6, 1.6, '#e8eefb']);
    for (let i = 0; i < 7; i++) puffs.push([BOARD.x0 + i * (BW / 6), -5.2, BOARD.z0 - 5, 7, 1.6, '#e8eefb']);
    for (let i = 0; i < 11; i++) puffs.push([BOARD.x0 - 6 + i * ((BW + 12) / 10), -12 - (i % 3), BOARD.z0 + 20 + (i % 2) * 30, 12, 3.6, '#b9a8ee']);
    const pm = new THREE.InstancedMesh(geo(new THREE.SphereGeometry(1, 18, 12)), M.std('#ffffff', { roughness: 0.9 }), puffs.length);
    puffs.forEach(([x, y, z, sx, sy, c], i) => { P2.set(x, y, z); sc.set(sx, sy, sx * 0.8); q.identity(); m4.compose(P2, q, sc); pm.setMatrixAt(i, m4); pm.setColorAt(i, new THREE.Color(c)); });
    pm.receiveShadow = true; root.add(pm);
  }

  return {
    group: root, sky, cables, holes, rimMesh, sheen, viaPts,
    dispose() { for (const d of disposables) { try { d.dispose(); } catch (_) { /* gone */ } } },
  };
}

/** A toy alligator clip: coloured plastic boot + two tin-silver jaws with teeth. Long axis = local +x. */
export function clipParts(parts, at, rot, len, color) {
  const s = len / 12;
  const e = new THREE.Euler(...rot), q = new THREE.Quaternion().setFromEuler(e);
  const add = (g, p, r2, c, m) => {
    const local = new THREE.Vector3(...p).multiplyScalar(s).applyQuaternion(q).add(new THREE.Vector3(...at));
    const qq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r2 || [0, 0, 0]))));
    const er = new THREE.Euler().setFromQuaternion(qq);
    g.scale(s, s, s);
    parts.push({ g, at: [local.x, local.y, local.z], rot: [er.x, er.y, er.z], color: c, m });
  };
  // boot (the coloured insulating sleeve)
  add(rbox(6.5, 2.2, 2.2, 0.9, 3), [3.2, 0, 0], null, color, 'plastic');
  add(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 14), [6.8, 0, 0], [0, 0, Math.PI / 2], color, 'plastic');
  // jaws
  add(rbox(5.4, 0.55, 1.5, 0.22), [-2.4, 0.75, 0], [0, 0, -0.12], '#c9ced8', 'metal');
  add(rbox(5.4, 0.55, 1.5, 0.22), [-2.4, -0.75, 0], [0, 0, 0.12], '#c9ced8', 'metal');
  for (let i = 0; i < 5; i++) { add(new THREE.ConeGeometry(0.22, 0.45, 4), [-4.6 + i * 0.9, 0.28, 0], [Math.PI, 0, 0], '#9aa1b2', 'metal'); add(new THREE.ConeGeometry(0.22, 0.45, 4), [-4.6 + i * 0.9, -0.28, 0], null, '#9aa1b2', 'metal'); }
  add(new THREE.CylinderGeometry(0.4, 0.4, 1.8, 12), [0.4, 0, 0], [Math.PI / 2, 0, 0], '#9aa1b2', 'metal');
}

// The box-back doodles as white line art: R channel = strokes, G channel = constellation dots. 3 × 2 cells of 512.
function drawDoodleAtlas(doc) {
  const c = canvas(doc, 1536, 1024), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1536, 1024);
  const cell = (k, fn) => {
    const ox = (k % 3) * 512, oy = Math.floor(k / 3) * 512;
    g.save(); g.translate(ox + 256, oy + 256);
    g.strokeStyle = 'rgb(255,0,0)'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    const dots = [];
    fn(g, dots);
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r] of dots) { const gr = g.createRadialGradient(x, y, 0, x, y, r || 16); gr.addColorStop(0, 'rgb(0,255,0)'); gr.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r || 16, 0, 7); g.fill(); }
    g.restore();
  };
  // 0: "banana piano!" thought cloud with three banana keys
  cell(0, (g2, d) => {
    g2.beginPath(); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g2.arc(Math.cos(a) * 140, Math.sin(a) * 95, 62, a - 1.2, a + 1.2); } g2.stroke();
    for (let i = 0; i < 3; i++) { const x = -80 + i * 80; g2.beginPath(); g2.moveTo(x - 30, -40); g2.quadraticCurveTo(x - 50, 40, x + 10, 60); g2.quadraticCurveTo(x - 10, 20, x + 10, -50); g2.stroke(); d.push([x - 30, -40], [x + 10, 60]); }
    g2.beginPath(); g2.arc(-170, 170, 22, 0, 7); g2.stroke(); g2.beginPath(); g2.arc(-215, 215, 12, 0, 7); g2.stroke(); d.push([-170, 170], [140, -95], [-140, -95]);
  });
  // 1: a kid dancing on water-bowl pads
  cell(1, (g2, d) => {
    g2.beginPath(); g2.arc(0, -150, 34, 0, 7); g2.stroke();
    g2.beginPath(); g2.moveTo(0, -116); g2.lineTo(0, 10); g2.moveTo(0, -80); g2.lineTo(-90, -170); g2.moveTo(0, -80); g2.lineTo(80, -140); g2.lineTo(110, -190);
    g2.moveTo(0, 10); g2.lineTo(-70, 90); g2.lineTo(-110, 130); g2.moveTo(0, 10); g2.lineTo(60, 120); g2.stroke();
    for (const x of [-120, 70]) { g2.beginPath(); g2.ellipse(x, 160, 70, 22, 0, 0, Math.PI); g2.moveTo(x - 70, 160); g2.lineTo(x + 70, 160); g2.stroke(); }
    d.push([0, -150], [-90, -170], [110, -190], [-110, 130], [60, 120], [-120, 160], [70, 160]);
  });
  // 2: a laptop with a music note
  cell(2, (g2, d) => {
    g2.beginPath(); g2.moveTo(-150, 60); g2.lineTo(-150, -110); g2.lineTo(150, -110); g2.lineTo(150, 60); g2.closePath(); g2.stroke();
    g2.beginPath(); g2.moveTo(-190, 60); g2.lineTo(190, 60); g2.lineTo(220, 120); g2.lineTo(-220, 120); g2.closePath(); g2.stroke();
    g2.beginPath(); g2.arc(-20, 10, 26, 0, 7); g2.moveTo(6, 10); g2.lineTo(6, -80); g2.quadraticCurveTo(50, -60, 60, -30); g2.stroke();
    d.push([-150, -110], [150, -110], [-220, 120], [220, 120], [6, -80]);
  });
  // 3: cat selfie: a cat at a water bowl on a foil pad, a laptop camera
  cell(3, (g2, d) => {
    g2.beginPath(); g2.moveTo(-120, 80); g2.quadraticCurveTo(-130, -40, -60, -40); g2.lineTo(-40, -90); g2.lineTo(-20, -45); g2.lineTo(20, -45); g2.lineTo(40, -90); g2.lineTo(60, -40); g2.quadraticCurveTo(110, -20, 100, 80); g2.stroke();
    g2.beginPath(); g2.moveTo(100, 60); g2.quadraticCurveTo(190, 50, 170, -40); g2.stroke();
    g2.beginPath(); g2.ellipse(-10, 150, 90, 24, 0, 0, Math.PI * 2); g2.stroke();
    g2.beginPath(); g2.rect(140, -190, 90, 60); g2.moveTo(185, -130); g2.lineTo(185, -100); g2.stroke(); g2.beginPath(); g2.arc(185, -160, 14, 0, 7); g2.stroke();
    d.push([-40, -90], [40, -90], [170, -40], [-100, 150], [80, 150], [185, -160]);
  });
  // 4: a notepad game controller with alligator clips
  cell(4, (g2, d) => {
    g2.beginPath(); g2.rect(-170, -120, 340, 230); g2.stroke();
    for (let i = 0; i < 6; i++) { g2.beginPath(); g2.arc(-140 + i * 56, -132, 12, 0, 7); g2.stroke(); }
    g2.beginPath(); g2.moveTo(-110, 0); g2.lineTo(-50, 0); g2.moveTo(-80, -30); g2.lineTo(-80, 30); g2.stroke();
    g2.beginPath(); g2.arc(60, -10, 18, 0, 7); g2.arc(110, -10, 18, 0, 7); g2.stroke();
    g2.beginPath(); g2.moveTo(170, 60); g2.lineTo(230, 90); g2.lineTo(250, 160); g2.moveTo(-170, 60); g2.lineTo(-230, 100); g2.lineTo(-240, 170); g2.stroke();
    d.push([-170, -120], [170, -120], [-170, 110], [170, 110], [250, 160], [-240, 170]);
  });
  return c;
}
