// MAKEY HOLIDAY — play/games/chimney-drop.js  ·  "Chimney Drop" (docs/GAME-DESIGN.md §3)
// Fly Santa's sleigh over three snowy streets and drop each gift down the right chimney.
// The WORLD scrolls (houses move −x), the sleigh stays in the left third. ↑ ↓ change street (0.4 s glide),
// hold ← WHOA / → ZOOM, SPACE (or CLICK) drops. A glowing ring rides on the roofline at the gift's landing
// point (v · fall-time ahead of the sleigh): drop while it is GOLD and the gift is decided right then, then
// homes into that chimney. Passed wish houses come back on a LOOP-BACK lap, so every level always finishes.
// 2P "Twin Sleighs": P2 flies a pink sleigh with W/S = street, D = drop. BEND (remix): "Snow Night Free
// Flight": every house is a target, misses stack on roofs, each delivery lights 4 bulbs of a town string.
// Draw budget: 3 streets × 5 pooled houses (smoke:false, 3 draws each) + backdrop + sleighs ≈ 75 (≤ 100).

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'chimney-drop', title: 'Chimney Drop', pathway: 'holiday',
  controls: ['up', 'down', 'left', 'right', 'space', 'click'],
  holds: ['left', 'right'],
  modes: ['play', 'remix'],
  diy: "Build a sleigh! Sit in a box, tape foil reins to ← and →, a foil gift on SPACE, two foil stars on the box edges for ↑ ↓.",
};

/* ───────────────────────────── pure logic (exported, Node-testable) ───────────────────────────── */

export const SLOT = 9;                         // world units between house slots on a street
export const STREET_Z = [-5, 0, 5];            // BACK, MID, FRONT
export const STREET_OFF = [4.5, 0, 2.2];       // x stagger so the three rows don't line up in columns
export const STREET_NAME = ['BACK ST', 'MID ST', 'FRONT ST'];
export const POOL = 5;                         // houses per street (object pool)
export const VIEW = 22.5;                      // a slot is "on stage" while |X − W| < VIEW (5 slots × 9 = 45)
export const FLY_Y = 8.0;
export const FALL = 0.55;                      // seconds a gift falls (spec)
export const BASE_V = 3.0;                     // u/s → catch window 2 × 1.25 / 3.0 ≈ 830 ms (a house every 3 s)
export const CATCH = 1.25;                     // chimney x ± 1.25
export const DROP_GAP = 0.45;                  // seconds between two drops (L4 stockings)
const CHIM_Z = 0.25;                           // our chimney stack sits on the front slope (festive's own is hidden behind the snow ridge)
export const STACK_H = 2.3;                    // our instanced chimney stack (body height)

/** Five house looks per street; a pooled house keeps its look, slot k uses look k mod 5. */
export const STYLES = [
  [{ w: 4.4, h: 2.6, wall: '#c9b8f0', roof: '#3d5fbf' }, { w: 4.8, h: 2.95, wall: '#fff4dc', roof: '#e8112d' }, { w: 4.2, h: 2.3, wall: '#a9d4f5', roof: '#7a3db8' }, { w: 4.6, h: 2.8, wall: '#c97a3d', roof: '#17784a' }, { w: 4.5, h: 2.65, wall: '#f7b6c8', roof: '#2a6a8f' }],
  [{ w: 4.6, h: 2.65, wall: '#c97a3d', roof: '#e8112d' }, { w: 4.3, h: 3.0, wall: '#b8e6d4', roof: '#7a3db8' }, { w: 4.8, h: 2.4, wall: '#fff4dc', roof: '#17784a' }, { w: 4.4, h: 2.8, wall: '#f7b6c8', roof: '#3d5fbf' }, { w: 4.6, h: 2.5, wall: '#e8d2b0', roof: '#a50c22' }],
  [{ w: 4.5, h: 2.5, wall: '#fff4dc', roof: '#3d5fbf' }, { w: 4.4, h: 2.9, wall: '#c97a3d', roof: '#17784a' }, { w: 4.7, h: 2.65, wall: '#c9b8f0', roof: '#e8112d' }, { w: 4.3, h: 2.3, wall: '#b8e6d4', roof: '#a50c22' }, { w: 4.6, h: 2.95, wall: '#a9d4f5', roof: '#7a3db8' }],
];
const mod = (a, n) => ((a % n) + n) % n;
/** Top of our chimney stack for a house of wall height h: snow ridge (1.62 h + 0.17) + 0.7, + the cap. */
export const capY = (h) => 1.62 * h + 0.99;
/** World geometry of slot k on street s. */
export function slotGeo(s, k) {
  const st = STYLES[s][mod(k, POOL)];
  const X = k * SLOT + STREET_OFF[s];
  return { X, cx: X + st.w * 0.27, cy: capY(st.h), cz: STREET_Z[s] + CHIM_Z, st, roofY: st.h * 1.62 };
}
/** A deterministic scenery gap (no house) at ~1 in 6 slots. */
export function isGap(s, k) { const x = Math.sin(k * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x) < 0.17; }

/**
 * Levels. wishes: [slot, street, stockings] relative to the level's first slot. ease: the sleigh eases to 40 % over
 * wish chimneys (L4). guided: the sleigh stops over chimneys (L1). locks: keys that are not in play yet.
 */
export const LEVELS = [
  { name: 'Practice Night', guided: true, streets: [1], end: 7, locks: ['up', 'down', 'left', 'right'], rate: null,
    wishes: [[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 1], [5, 1, 1]],
    lines: ['The sleigh stops over the first two chimneys.', 'When the ring is GOLD, touch SPACE to drop!'] },
  { name: 'Main Street', streets: [1], end: 16, locks: ['up', 'down'], rate: [1, 4],
    wishes: [[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 1], [5, 1, 1], [6, 1, 1], [7, 1, 1], [8, 1, 1], [9, 1, 1], [10, 1, 1], [11, 1, 1], [12, 1, 1], [13, 1, 1], [14, 1, 1], [15, 1, 1]],
    lines: ['Now the sleigh keeps flying!', 'Drop when the ring is GOLD.', 'Hold ← WHOA to slow down, → ZOOM to speed up.'] },
  { name: 'Three Streets', streets: [0, 1, 2], end: 19, locks: [], rate: [2, 5], arrow: true,
    wishes: [[1, 1, 1], [2, 1, 1], [3, 0, 1], [4, 0, 1], [6, 1, 1], [7, 2, 1], [8, 2, 1], [9, 0, 1], [10, 0, 1], [12, 1, 1], [13, 1, 1], [14, 2, 1], [15, 0, 1], [16, 0, 1], [18, 1, 1]],
    lines: ['Wishes on three streets!', '↑ flies to the back street, ↓ to the front.', 'The arrow sign shows the next wish.'] },
  { name: 'Stocking Count', streets: [0, 1, 2], end: 16, locks: [], rate: [2, 6], arrow: true, ease: true,
    wishes: [[1, 1, 1], [2, 1, 2], [3, 1, 1], [4, 0, 3], [5, 0, 1], [7, 2, 2], [8, 2, 1], [9, 0, 2], [10, 0, 1], [12, 1, 3], [13, 1, 1], [14, 2, 3], [15, 2, 2]],
    lines: ['Count the stockings on each chimney.', 'Drop one gift for each stocking!', 'The sleigh slows down over wishes.'] },
];

/** Chimney x of every wish in a level (relative slots), sorted. */
export function wishPlan(li) {
  return LEVELS[li].wishes.map(([k, s, n]) => ({ k, s, n, cx: slotGeo(s, k).cx })).sort((a, b) => a.cx - b.cx);
}

/** Content checks (node: import('./chimney-drop.js').then(m => console.log(m.selfTest()))). */
export function selfTest() {
  const errors = [];
  const L = LEVELS;
  if (L[0].wishes.length !== 5) errors.push('L1 needs 5 wish houses');
  if (L[1].wishes.length < 14) errors.push('L2: a wish on (nearly) every house');
  if (L[2].wishes.length < 14 || new Set(L[2].wishes.map((w) => w[1])).size !== 3) errors.push('L3: 14+ wishes over 3 streets');
  if (!L[3].wishes.every((w) => w[2] >= 1 && w[2] <= 3) || !L[3].wishes.some((w) => w[2] === 3)) errors.push('L4: 1–3 stockings each');
  L.forEach((lv, li) => {
    const keys = new Set();
    for (const [k, s] of lv.wishes) { const id = s + ':' + k; if (keys.has(id)) errors.push(`L${li + 1} duplicate slot ${id}`); keys.add(id); if (!lv.streets.includes(s)) errors.push(`L${li + 1} wish on a locked street`); if (k >= lv.end) errors.push(`L${li + 1} wish after end`); }
    const plan = wishPlan(li);
    for (let i = 1; i < plan.length; i++) {
      const gap = plan[i].cx - plan[i - 1].cx;
      if (plan[i].s !== plan[i - 1].s && gap < 6) errors.push(`L${li + 1}: wishes on different streets ${gap.toFixed(1)} u apart (< 6)`);
      if (gap < 7) errors.push(`L${li + 1}: wishes too close (${gap.toFixed(1)} u)`);
    }
  });
  // timing: the catch window at base speed and at WHOA, and the L4 eased window for 3 calm drops
  const win = (2 * CATCH) / BASE_V, whoa = (2 * CATCH) / (BASE_V * 0.5), eased = (2 * CATCH) / (BASE_V * 0.4);
  if (win < 0.4) errors.push('catch window < 400 ms');
  if (whoa < 1.6) errors.push('WHOA window too short');
  if (eased < 2 * DROP_GAP + 0.6) errors.push('L4 eased window too short for 3 drops');
  // geometry: a pool of 5 never double-books (5 slots of 9 u span exactly the 45 u view)
  if (POOL * SLOT < 2 * VIEW) errors.push('pool too small for the view');
  STYLES.forEach((row) => row.forEach((st) => { if (capY(st.h) > FLY_Y - 1.2) errors.push('a chimney is too close to the sleigh'); }));
  return { ok: errors.length === 0, errors, window: { base: +win.toFixed(2), whoa: +whoa.toFixed(2), eased: +eased.toFixed(2) } };
}

/**
 * A reindeer, one merged toon mesh (≈ 20 parts, 1 draw). Shared builder (Robo-Reindeer's Bolt can import it).
 * opts { at, parent, nose (color), body, scale, collar } → THREE.Mesh, faces +x, hooves at y ≈ 0.
 */
export function buildReindeer(S, o = {}) {
  const T = S.THREE;
  const body = o.body || '#9a5a32', light = o.light || '#e0b27e', dark = '#5a3218', ant = o.antler || '#f0d9a8';
  const B = (w, h, d) => new T.BoxGeometry(w, h, d);
  const parts = [
    { g: S.geo.box(1.5, 0.72, 0.68, 0.18).clone(), at: [0, 1.25, 0], color: body },
    { g: B(1.0, 0.22, 0.5), at: [0, 0.94, 0], color: light },
    { g: S.geo.box(0.42, 0.75, 0.42, 0.12).clone(), at: [0.72, 1.62, 0], rot: [0, 0, -0.55], color: body },
    { g: S.geo.box(0.62, 0.46, 0.46, 0.14).clone(), at: [1.05, 2.02, 0], color: body },
    { g: S.geo.box(0.4, 0.3, 0.36, 0.1).clone(), at: [1.38, 1.9, 0], color: light },
    { g: new T.SphereGeometry(0.13, 10, 8), at: [1.6, 1.94, 0], color: o.nose || '#2a1a12' },
    { g: new T.SphereGeometry(0.06, 6, 5), at: [1.22, 2.12, 0.2], color: '#1f1a2e' },
    { g: new T.SphereGeometry(0.06, 6, 5), at: [1.22, 2.12, -0.2], color: '#1f1a2e' },
    { g: new T.ConeGeometry(0.1, 0.32, 6), at: [0.86, 2.24, 0.3], rot: [-1.1, 0, 0], color: dark },
    { g: new T.ConeGeometry(0.1, 0.32, 6), at: [0.86, 2.24, -0.3], rot: [1.1, 0, 0], color: dark },
    { g: new T.ConeGeometry(0.11, 0.25, 6), at: [-0.8, 1.42, 0], rot: [0, 0, 1.2], color: '#ffffff' },
    { g: new T.TorusGeometry(0.3, 0.07, 6, 16), at: [0.62, 1.55, 0], rot: [0, Math.PI / 2, -0.55], color: o.collar || F.HOLIDAY.berry },
    { g: new T.SphereGeometry(0.11, 8, 6), at: [0.84, 1.3, 0], color: F.HOLIDAY.gold },
  ];
  for (const z of [0.16, -0.16]) {        // branched antlers
    parts.push({ g: new T.CylinderGeometry(0.045, 0.06, 0.62, 6), at: [0.9, 2.5, z * 1.3], rot: [z > 0 ? -0.35 : 0.35, 0, 0.25], color: ant });
    parts.push({ g: new T.CylinderGeometry(0.035, 0.045, 0.32, 6), at: [1.05, 2.62, z * 1.6], rot: [z > 0 ? -0.2 : 0.2, 0, -0.7], color: ant });
    parts.push({ g: new T.CylinderGeometry(0.035, 0.045, 0.3, 6), at: [0.76, 2.72, z * 1.9], rot: [z > 0 ? -0.5 : 0.5, 0, 0.6], color: ant });
  }
  // flying pose: front legs reach forward, back legs stretch back
  for (const [x, z, r] of [[0.55, 0.2, 0.7], [0.55, -0.2, 0.55], [-0.55, 0.2, -0.75], [-0.55, -0.2, -0.6]]) {
    parts.push({ g: S.geo.box(0.17, 0.78, 0.17, 0.05).clone(), at: [x + Math.sin(r) * 0.3, 0.62, z], rot: [0, 0, r], color: body });
    parts.push({ g: B(0.2, 0.14, 0.2), at: [x + Math.sin(r) * 0.62, 0.3 + (1 - Math.cos(r)) * 0.3, z], rot: [0, 0, r], color: dark });
  }
  const mesh = F.toy(S, parts, { parent: o.parent, at: o.at });
  if (o.scale) mesh.scale.setScalar(o.scale);
  return mesh;
}

/* ───────────────────────────── the game ───────────────────────────── */

const CSS = `
.cd-wish{display:inline-flex;flex-direction:column;align-items:center;gap:2px;padding:5px 9px 4px;border-radius:16px;background:#fff;border:4px solid var(--sc,#ffcf33);box-shadow:0 0 0 3px #1f1a2e,4px 4px 0 3px #1f1a2e}
.cd-wish__row{display:flex;gap:2px}
.cd-wish__n{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:18px;line-height:1;color:#1f1a2e;letter-spacing:.03em}
.cd-wish--later{background:rgba(31,26,46,.7);border:0;box-shadow:none;padding:1px 8px 2px;border-radius:9px}
.cd-wish--later .cd-wish__n{color:#fff}
.cd-sock{display:block;width:30px;height:38px}
.cd-x2{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;padding:1px 6px;border-radius:8px;background:#1f1a2e;color:#ffcf33;margin-left:-2px}
.cd-zzz{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:18px;color:#e6ecff;padding:1px 9px 2px;border-radius:10px;background:rgba(31,26,46,.55)}
.cd-arrow{display:inline-flex;align-items:center;gap:6px;font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:20px;padding:4px 12px 5px;border-radius:999px;background:#fff;color:#1f1a2e;border:3px solid #1f1a2e;box-shadow:3px 3px 0 #1f1a2e}
.cd-arrow.is-p2{background:#ffd6e8}
.cd-arrow.is-flash{animation:cd-pop .6s ease-out 2}
.cd-tag{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;padding:2px 10px;border-radius:10px;border:3px solid #1f1a2e;color:#1f1a2e}
@keyframes cd-pop{40%{transform:scale(1.25)}}
.s25[data-motion=reduced] .cd-arrow.is-flash{animation:none;outline:4px dashed #ffcf33}
.cd-2p .s25-rail{display:grid;grid-template-columns:84px 84px;grid-auto-flow:row dense;grid-auto-rows:minmax(58px,1fr);width:176px;align-content:center}
.cd-2p .s25-tool{min-height:58px}
`;

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const P1C = '#2ee6e6', P2C = '#ff5fa2';
  const railDef = [
    { key: 'up', label: 'BACK ST', color: P1C }, { key: 'down', label: 'FRONT ST', color: P1C },
    { key: 'left', label: 'WHOA', color: '#8a72e8', hold: true }, { key: 'right', label: 'ZOOM', color: '#ff8a1e', hold: true },
    { key: 'space', label: 'DROP', color: '#e0a800' },
    remix ? { key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend } : { key: 'click', label: 'DROP', color: '#e0a800' },
    ...(remix ? [] : [{ key: 'w', label: 'BACK ST', color: P2C }, { key: 's', label: 'FRONT ST', color: P2C }, { key: 'd', label: 'DROP', color: P2C }]),
  ];
  const G = {
    phase: 'intro', li: 0, W: 0, v: 1.6, twoP: false, completed: false, presses: 0, gifts: 0, giftsGoal: 0,
    misses: [0, 0], loopPass: 0, levelStars: [], warp: false, slowmo: false, lessonHold: false, lessonStopped: false,
    route: null, doneT: -1, deliveries: 0, townLit: 0, townDone: false, helpUntil: 0,
  };
  let alive = true;
  const S = createStage25d(root, kit, {
    ...F.stageLook('xmas2'),
    label: "Santa's sleigh flies at night over three snowy streets of gingerbread houses. Drop gifts down the chimneys.",
    rail: railDef,
    scanKeys: () => railDef.filter((r) => railShown(r.key)).map((r) => r.key),
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'gifts', label: 'GIFTS', value: '0' }, { id: 'speed', label: 'SLEIGH', value: 'CRUISE' }, { id: 'town', label: 'TOWN', value: null }],
    camera: { fov: 26, tilt: 17, target: [0, 4.6, 0], fit: [30, 16], sway: 0.2 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.berry });
  const doc = S.view.ownerDocument;
  const style = doc.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);
  const railBtn = {};
  S.shell.querySelectorAll('.s25-tool').forEach((b, i) => { if (railDef[i]) railBtn[railDef[i].key] = b; });
  const railShown = (k) => { const b = railBtn[k]; return !!b && b.style.display !== 'none' && !b.classList.contains('is-off'); };
  for (const k of ['w', 's', 'd']) if (railBtn[k]) { railBtn[k].style.display = 'none'; railBtn[k].style.gridColumn = '2'; railBtn[k].style.gridRow = { w: '1', s: '2', d: '5' }[k]; }
  for (const k of ['up', 'down', 'left', 'right', 'space', 'click']) if (railBtn[k]) railBtn[k].style.gridColumn = '1';

  /* ── the set ── */
  F.winterBackdrop(S, { frame: 'xmas2', pines: false, drifts: [[0, -140, 1]], moonAt: [0.7, 0.35], stars: 60, ground: '#d3def8' });
  const rnd = F.mulberry(21);
  // scrolling pine forest behind the back street (perspective gives the parallax for free)
  const PINES = 26, PW = 96;
  const pine = { trunk: S.instanced(S.geo.cyl(0.3, 0.38, 1, 6), S.mat(F.HOLIDAY.cocoa), PINES), green: S.instanced(S.geo.cone(1, 1, 8), S.mat('#ffffff'), PINES * 3, { colors: true }), caps: S.instanced(S.geo.cone(1, 1, 8), S.mat('#ffffff'), PINES * 3, { colors: true }), list: [] };
  for (let i = 0; i < PINES; i++) pine.list.push({ x: -PW / 2 + (i + rnd() * 0.7) * (PW / PINES), z: -10 - rnd() * 13, s: 0.9 + rnd() * 0.6, c: i % 3 });
  // picket fences + lamp posts in the front yards (1 draw each)
  const PICK = 34, PK_W = 51;
  const pickets = S.instanced(S.geo.box(0.16, 0.9, 0.12, 0.04), S.mat('#f5f9ff'), PICK * 3);

  // houses: 3 streets × 5 (smoke off; our own shared smoke is 1 draw)
  const pools = STYLES.map((row, s) => row.map((st, i) => {
    const hs = F.houseWithChimney(S, { at: [0, 0, STREET_Z[s]], w: st.w, h: st.h, d: 3.4, wall: st.wall, roof: st.roof, lit: false, smoke: false });
    hs.obj.visible = false;
    const ph = { s, i, st, h: hs, data: null, ver: -1, pinKey: '', tmp: V3(0, 0, 0) };
    ph.pin = S.pin('', () => ph.tmp, { html: true, cls: 'cd-pinwrap', anchor: 'bottom' });
    ph.pin.inner.className = ''; ph.pin.show(false);
    return ph;
  }));
  const allPools = pools.flat();
  // our chimney stacks (festive's chimney hides behind the snow ridge when seen side-on): 1 instanced draw for all 15
  const stackGeo = F.mergeParts(S, [
    { g: S.geo.box(0.78, STACK_H, 0.78, 0.07).clone(), at: [0, STACK_H / 2, 0], color: '#b5443a' },
    { g: new T.BoxGeometry(0.82, 0.1, 0.82), at: [0, STACK_H * 0.42, 0], color: '#8f2f28' },
    { g: new T.BoxGeometry(0.82, 0.1, 0.82), at: [0, STACK_H * 0.7, 0], color: '#8f2f28' },
    { g: S.geo.box(1.02, 0.24, 1.02, 0.08).clone(), at: [0, STACK_H + 0.06, 0], color: '#ffffff' },
    { g: new T.BoxGeometry(0.5, 0.06, 0.5), at: [0, STACK_H + 0.17, 0], color: '#2a1a24' },
  ]);
  const vcMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: S.mat('#ffffff').gradientMap });
  const stacks = S.instanced(stackGeo, vcMat, allPools.length, { colors: true });
  // vertical light beacons over wish chimneys (1 additive instanced draw)
  const beamGeo = new T.CylinderGeometry(0.32, 0.55, 1, 14, 1, true).translate(0, 0.5, 0);
  const beams = S.instanced(beamGeo, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), allPools.length, { colors: true });
  beams.mesh.renderOrder = 3;
  // the streets the sleigh is not on are dimmed so its own street pops
  const dimCache = new Map();
  const dimOf = (m) => { if (!dimCache.has(m)) { const c = m.clone(); c.color = new T.Color('#8e97c4'); dimCache.set(m, c); } return dimCache.get(m); };
  for (const ph of allPools) { ph.body = ph.h.obj.children.find((c) => c.isMesh); ph.bodyMat = ph.body.material; ph.dim = false; }
  // shared chimney smoke (4 puffs per lit chimney)
  const smoke = S.instanced(S.geo.sphere(1, 9), S.mat('#e9ecf8'), allPools.length * 4);
  // soft glows: ring, beacons, porches, window flashes, Rudolph's nose (1 draw) + small sparks (1 draw)
  const glows = F.glowPoints(S, 40, { size: 2.6 });
  const GL = { ring: 0, beacon: 2, porch: 2 + 15, flash: 2 + 30, nose: 38 };
  const sparks = F.glowPoints(S, 140, { size: 0.55 });
  const TRAIL = 110, DOTS = 14;          // 0..109 trail, 110..123 drop-arc dots (7 per player)
  const trail = [];
  // flight snow: flakes ride the world + a little wind (1 draw)
  const SNOWN = 190;
  const snowPts = F.glowPoints(S, SNOWN, { size: 0.32, soft: false, blend: 'normal', renderOrder: 3 });
  const flakes = [];
  for (let i = 0; i < SNOWN; i++) { flakes.push({ x: rnd() * 56 - 28, y: rnd() * 20, z: -13 + rnd() * 24, v: 0.8 + rnd() * 1.2, ph: rnd() * 6.3 }); snowPts.set(i, 0, -50, 0, '#ffffff', 1); }
  const snowCfg = { amount: 0.6, wind: 1 };

  /* ── sleighs ── */
  const blobs = S.blobs(2);
  function makeSleigh(id) {
    const g = S.group({ at: [0, FLY_Y, 0] });
    const body = S.group({ parent: g });
    const sl = F.sleigh(S, { parent: body, scale: 0.8, color: id ? '#ff5fa2' : F.HOLIDAY.berry, trim: id ? '#ffffff' : F.HOLIDAY.gold });
    sl.obj.position.x = 0.6;                              // the sack sits over the group origin = the drop point
    const rider = F.toy(S, [
      { g: new T.CylinderGeometry(0.42, 0.55, 0.9, 12), at: [1.2, 1.95, 0], color: id ? '#7a3db8' : '#d0102a' },
      { g: new T.CylinderGeometry(0.56, 0.56, 0.14, 12), at: [1.2, 1.7, 0], color: '#1f1a2e' },
      { g: new T.BoxGeometry(0.2, 0.16, 0.08), at: [1.2, 1.7, 0.55], color: F.HOLIDAY.gold },
      { g: new T.SphereGeometry(0.34, 14, 10), at: [1.25, 2.62, 0], color: '#ffd2b0' },
      { g: new T.SphereGeometry(0.36, 14, 10), at: [1.42, 2.45, 0], s: [0.7, 1, 1.05], color: '#ffffff' },
      { g: new T.SphereGeometry(0.07, 6, 5), at: [1.55, 2.62, 0], color: '#ff9a8a' },
      { g: new T.ConeGeometry(0.34, 0.75, 12), at: [1.15, 3.12, 0], rot: [0, 0, 0.35], color: id ? '#7a3db8' : '#d0102a' },
      { g: new T.TorusGeometry(0.33, 0.09, 6, 16), at: [1.25, 2.86, 0], rot: [Math.PI / 2, 0, 0], color: '#ffffff' },
      { g: new T.SphereGeometry(0.13, 8, 6), at: [0.95, 3.42, 0], color: '#ffffff' },
      { g: new T.CylinderGeometry(0.11, 0.11, 0.7, 6), at: [1.62, 2.08, 0.32], rot: [0, 0, -1.2], color: id ? '#7a3db8' : '#d0102a' },
      { g: new T.CylinderGeometry(0.11, 0.11, 0.7, 6), at: [1.62, 2.08, -0.32], rot: [0, 0, -1.2], color: id ? '#7a3db8' : '#d0102a' },
      // reins to the two reindeer
      { g: new T.CylinderGeometry(0.03, 0.03, 2.6, 4), at: [3.2, 2.0, 0.3], rot: [0, 0, Math.PI / 2 - 0.04], color: '#5a2a15' },
      { g: new T.CylinderGeometry(0.03, 0.03, 2.6, 4), at: [3.2, 2.0, -0.3], rot: [0, 0, Math.PI / 2 - 0.04], color: '#5a2a15' },
      { g: new T.CylinderGeometry(0.03, 0.03, 1.9, 4), at: [5.3, 2.05, 0], rot: [0, 0, Math.PI / 2], color: '#5a2a15' },
    ], { parent: body });
    rider.scale.setScalar(0.8);
    const deer = [3.55, 5.35].map((x, j) => buildReindeer(S, { parent: body, at: [x, 0.65, 0], scale: 0.78, nose: id && j === 1 ? '#ff2030' : '#2a1a12', collar: id ? '#ff5fa2' : F.HOLIDAY.berry }));
    return { id, g, body, deer, street: 1, z: STREET_Z[1] + CHIM_Z, zFrom: 0, zTo: 0, glideT: 1, x: id ? 4 : -6, lastDrop: -9, queued: false, ring: null, hop: 0, flip: 0, visible: true };
  }
  const players = [makeSleigh(0), makeSleigh(1)];
  players[1].g.visible = false;
  const ringMatGold = new T.MeshBasicMaterial({ color: '#ffcf33', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false });
  const ringMatIdle = [new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }), new T.MeshBasicMaterial({ color: '#ffc2dd', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false })];
  const ringInk = new T.MeshBasicMaterial({ color: '#1f1a2e', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false });
  const inkGeo = new T.TorusGeometry(1, 0.3, 8, 44).rotateX(Math.PI / 2);
  const ringGeo = new T.TorusGeometry(1, 0.17, 8, 44).rotateX(Math.PI / 2);
  for (const p of players) {
    p.ringMesh = new T.Mesh(ringGeo, ringMatIdle[p.id]); p.ringMesh.renderOrder = 6; S.scene.add(p.ringMesh);
    p.ringInk = new T.Mesh(inkGeo, ringInk); p.ringInk.renderOrder = 5; p.ringInk.position.y = -0.04; p.ringMesh.add(p.ringInk);
    p.ring = { x: 0, y: 4.6, gold: false, house: null, offset: 9, near: null };
  }
  players[1].ringMesh.visible = false;
  const tagPins = players.map((p) => { const pin = S.pin(`<span class="cd-tag" style="background:${p.id ? P2C : P1C}">P${p.id + 1}</span>`, () => V3(p.x + 0.4, p.g.position.y + 3.4, p.z), { html: true, cls: 'cd-pinwrap', anchor: 'bottom' }); pin.inner.className = ''; pin.show(false); return pin; });

  /* ── gifts (instanced: box + ribbon + umbrella) ── */
  const GMAX = 44;
  const giftBody = S.instanced(S.geo.box(1, 1, 1, 0.08), S.mat('#ffffff'), GMAX, { colors: true });
  const ribGeo = F.mergeParts(S, [
    { g: new T.BoxGeometry(0.22, 1.03, 1.04) }, { g: new T.BoxGeometry(1.04, 1.03, 0.22) },
    { g: new T.SphereGeometry(0.2, 10, 7), at: [-0.17, 0.6, 0], rot: [0, 0, 0.55], s: [1.35, 0.75, 0.6] },
    { g: new T.SphereGeometry(0.2, 10, 7), at: [0.17, 0.6, 0], rot: [0, 0, -0.55], s: [1.35, 0.75, 0.6] },
  ]);
  const giftRib = S.instanced(ribGeo, S.mat('#ffffff'), GMAX, { colors: true });
  const umbGeo = F.mergeParts(S, [
    { g: new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 1.7, 0], s: [1, 0.55, 1], color: '#ffffff' },
    { g: new T.CylinderGeometry(0.05, 0.05, 1.5, 6), at: [0, 0.95, 0], color: '#5a2a15' },
  ]);
  const umbrellas = S.instanced(umbGeo, S.mat('#ffffff'), 16, { colors: true });
  umbrellas.mesh.visible = false;
  const GIFT_COLS = [F.HOLIDAY.berry, F.HOLIDAY.ice, F.HOLIDAY.holly, '#9a47ff', F.HOLIDAY.candy, F.HOLIDAY.gold];
  const gifts = [];     // { p, x, y, z, t, dur, state: 'fall'|'sink'|'juggle'|'bounce'|'held'|'stack', house, col, rib, size, ... }
  let giftSeq = 0;

  /* ── snowmen that catch the misses ── */
  const snowmen = [0, 1].map(() => { const m = F.snowman(S, { at: [0, 0, 0], h: 2.6, scarf: F.HOLIDAY.holly }); m.obj.visible = false; return { m, on: false, x: 0, z: 0, pop: 0 }; });
  let snowmanNext = 0;

  /* ── BEND: town strings, far on the hill (only in remix) ── */
  let strings = [];
  const STRING_COLS = ['#ff3b4f', '#ffcf33', '#2ee6e6', '#8ec640', '#ff5fa2', '#ff8a1e'];
  if (remix) {
    strings = [[-34, 8.6, -34, 0.9], [-30, 7.6, -30, 0.8], [-27, 6.6, -26, 0.7]].map(([x0, y, z, sag], i) => {
      const pts = []; for (let j = 0; j <= 4; j++) pts.push([x0 + j * (-x0 * 2) / 4, y + (j % 2 ? 1.2 : 0), z]);
      const sl = F.stringLights(S, { points: pts, count: 16, sag, lit: false, size: 2.0 });
      return { sl, next: 0, color: i };
    });
  }

  /* ── pins on the stage ── */
  const keyHtml = (k) => `<span class="s25-key">${S.keycap(k)}</span>`;
  const helpPin = S.pin('', () => V3(players[0].x + 5.6, players[0].g.position.y + 0.3, players[0].z), { html: true, cls: 's25-pill', anchor: 'left' });
  helpPin.show(false);
  const dropPin = F.keyPin(S, 'space', 'DROP', () => V3(players[0].ring.x, players[0].ring.y - 0.4, players[0].z + 0.8), { anchor: 'top' });
  dropPin.show(false);
  const arrowPins = players.map((p) => { const pin = S.pin('', () => V3(11, 5.8, STREET_Z[p.arrowStreet == null ? 1 : p.arrowStreet]), { html: true, cls: 'cd-arrow' + (p.id ? ' is-p2' : ''), anchor: 'right', offset: [0, p.id ? -48 : 0] }); pin.show(false); return pin; });

  /* ── BEND panel (created BEFORE our own key handlers) ── */
  let bend = null;
  const SIZE = { TINY: 0.55, NORMAL: 1.0, HUGE: 1.8 };
  const GRAV = { FLOATY: 1.05, NORMAL: FALL, HEAVY: 0.36 };
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'speed', label: 'SPEED', values: { min: 1, max: 6, step: 1 }, value: 3 },
      { id: 'size', label: 'CHIMNEY SIZE', values: ['TINY', 'NORMAL', 'HUGE'], value: 'NORMAL' },
      { id: 'gravity', label: 'GRAVITY', values: ['FLOATY', 'NORMAL', 'HEAVY'], value: 'NORMAL' },
      { id: 'snow', label: 'SNOW', values: ['NONE', 'FLURRY', 'BLIZZARD'], value: 'FLURRY', onChange: applySnow },
      { id: 'dropKey', label: 'DROP KEY', type: 'key', values: ['space', 'w', 'a', 's', 'd'], value: 'space', onChange: applyDropKey },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); bend.set('reset', '—'); applySnow(); applyDropKey(); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'left' });
  }
  const catchR = () => (remix ? SIZE[bend.get('size')] || 1 : CATCH);
  const fallT = () => (remix ? GRAV[bend.get('gravity')] || FALL : FALL);
  const dropKey = () => (remix ? bend.get('dropKey') || 'space' : 'space');
  function applySnow() {
    const v = remix ? bend.get('snow') : 'FLURRY';
    snowCfg.amount = { NONE: 0, FLURRY: 0.55, BLIZZARD: 1 }[v] ?? 0.55;
    snowCfg.wind = v === 'BLIZZARD' ? 2.4 : 1;
  }
  function applyDropKey() {
    if (!remix) return;
    const k = dropKey(), b = railBtn.space;
    if (b) b.querySelector('.s25-tool__glyph').textContent = S.keycap(k);
    dropPin.set(`${keyHtml(k)} DROP`);
  }
  applySnow();
  // the DROP rail button follows the DROP KEY row (mouse / one-switch drop)
  if (remix && railBtn.space) {
    const onDropBtn = (e) => { const k = dropKey(); if (k !== 'space') { e.stopImmediatePropagation(); e.preventDefault(); keys.press(k, 90); } };
    railBtn.space.addEventListener('click', onDropBtn, true);
    applyDropKey();
  }

  /* ── houses: per-slot data (cached while near the stage) ── */
  const cache = new Map();
  const keyOf = (s, k) => k * 4 + s;
  function makeData(s, k, wish) {
    const g = slotGeo(s, k);
    return { s, k, ...g, wish: !!wish, need: wish ? wish.n : 0, total: wish ? wish.n : 0, got: 0, owner: wish ? wish.owner || 0 : 0,
      passed: false, done: false, lit: !!wish, ver: 0, stack: [], doneT: -9, flashT: -9, guided: wish ? !!wish.guided : false, lesson: false };
  }
  function getHouse(s, k) {
    const id = keyOf(s, k);
    if (cache.has(id)) return cache.get(id);
    const d = isGap(s, k) ? null : makeData(s, k, null);
    if (d && remix) d.lit = false;
    cache.set(id, d);
    return d;
  }
  const visible = [];   // data on stage this frame (for rings / drops)
  function activeStreet(s) { return G.route ? G.route.streets.includes(s) : remix; }

  function stockingSvg(color, done) {
    return `<svg class="cd-sock" viewBox="0 0 22 28" aria-hidden="true"><path d="M5 5h10v9l4 4c2.6 2.6 1 7.5-2.8 7.5H10C6.6 25.5 4 23 4 19.6z" fill="${color}" stroke="#1f1a2e" stroke-width="2"/><rect x="3" y="1.5" width="14" height="5.5" rx="2.2" fill="#fff" stroke="#1f1a2e" stroke-width="2"/>${done ? '<path d="M7.5 16.5l3 3 6-7" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 16.5l3 3 6-7" fill="none" stroke="#1f9e5a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
  }
  function pinFor(d) {
    if (!d) return '';
    if (remix) return '';
    if (d.wish) {
      if (d.passed) return `<div class="cd-wish cd-wish--later"><span class="cd-wish__n">↺ LATER</span></div>`;
      const col = G.twoP ? (d.owner ? P2C : P1C) : F.HOLIDAY.berry;
      let row = '';
      for (let i = 0; i < d.total; i++) row += stockingSvg(col, i < d.got);
      const n = d.total > 1 && !d.done ? `<span class="cd-wish__n">${d.got} OF ${d.total}</span>` : '';
      return `<div class="cd-wish" style="--sc:${G.twoP ? col : '#ffcf33'}"><div class="cd-wish__row">${row}</div>${n}</div>`;
    }
    // sleeping houses: no pin (their dark windows already say asleep)
    return '';
  }

  /* ── helpers ── */
  const ts = () => Math.max(1, (kit.settings && kit.settings.timeScale) || 1);
  const rm = () => S.reducedMotion;
  const screenX = (d) => d.cx - G.W;
  const locked = (k) => !remix && G.route && G.route.locks.includes(k);
  function setRailLocks() {
    for (const k of ['up', 'down', 'left', 'right']) S.rail.off(k, !!locked(k));
    if (G.route && G.route.lessonOpen) S.rail.off('left', false);
    for (const k of ['w', 's']) S.rail.off(k, !!locked(k === 'w' ? 'up' : 'down'));
  }
  function showP2(on) {
    G.twoP = on;
    S.shell.classList.toggle('cd-2p', on);
    for (const k of ['w', 's', 'd']) if (railBtn[k]) railBtn[k].style.display = on ? '' : 'none';
    players[1].g.visible = on; players[1].ringMesh.visible = on;
    tagPins.forEach((pin) => pin.show(on));
    players[0].x = on ? -8 : -6; players[1].x = 4.5;
  }
  function pendingWishes() { return G.route ? G.route.wishes.filter((d) => d.need > 0 && !d.passed) : []; }
  function nextWishFor(p) {
    let best = null, bx = 1e9;
    for (const d of pendingWishes()) { if (d.owner !== p.id) continue; const x = screenX(d); if (x > p.x - catchR() - 0.3 && x < bx) { bx = x; best = d; } }
    return best;
  }

  /* ── level flow ── */
  function startLevel(li) {
    const L = LEVELS[li];
    G.li = li; G.loopPass = 0; G.misses = [0, 0]; G.slowmo = false; G.lessonStopped = false; G.lessonHold = false; G.doneT = -1;
    const baseK = Math.ceil((G.W + VIEW + 2) / SLOT);
    const route = { streets: L.streets.slice(), locks: L.locks.slice(), wishes: [], guided: !!L.guided, ease: !!L.ease, arrow: !!L.arrow, lessonOpen: false, endK: baseK + L.end };
    L.wishes.forEach(([k, s, n], i) => {
      const owner = G.twoP && !(L.guided && i === 3) ? i % 2 : 0;
      const d = makeData(s, baseK + k, { n, owner, guided: L.guided && i < 2 });   // L1: the first two houses stop for you, then just fly
      cache.set(keyOf(s, baseK + k), d);
      route.wishes.push(d);
    });
    // scenery slots on the play street(s) inside the level are never gaps (L2: 8 wishes among 12 houses)
    for (const s of L.streets) for (let k = baseK; k < baseK + L.end; k++) if (!cache.get(keyOf(s, k))) cache.set(keyOf(s, k), makeData(s, k, null));
    G.route = route;
    G.giftsGoal = route.wishes.reduce((a, d) => a + d.total, 0);
    G.gifts = 0;
    S.hud.set('gifts', `0/${G.giftsGoal}`);
    setRailLocks();
    G.warp = true;
    for (const p of players) { p.queued = false; }
    hints = kit.hint(li === 0
      ? ['Wait for the sleigh to stop. The ring turns gold!', 'When the ring is gold, touch SPACE.', 'Look: SPACE is glowing. Touch it now!']
      : ["Watch the ring on the roofs: drop when it's gold.", 'Hold ← WHOA to slow down.', 'Slow motion! Drop when DROP glows.']);
    G.helpUntil = S.time + (L.arrow ? 5 : 14) * ts();
    kit.hud.caption('[sleigh bells]');
    G.phase = 'play';
    return new Promise((res) => { G.levelDone = res; });
  }
  function startLoopBack() {
    const list = G.route.wishes.filter((d) => d.passed && d.need > 0 && !d.relooped);
    if (!list.length) return;
    G.loopPass++;
    let x = G.W + 17;
    for (const old of list) {
      old.relooped = true;
      const k = Math.ceil((x - STREET_OFF[old.s]) / SLOT);
      const d = makeData(old.s, k, { n: old.need, owner: old.owner, guided: G.loopPass >= 2 });
      d.total = old.total; d.got = old.got; d.need = old.need;
      cache.set(keyOf(old.s, k), d);
      G.route.wishes.push(d);
      x = d.X + 17;
    }
    if (G.loopPass === 1) G.route.ease = true;
    S.shout('LOOP-BACK!', V3(-2, 9, 0), { color: F.HOLIDAY.gold, size: 46 });
    kit.hud.caption(`Santa loops back for ${list.length} more ${list.length === 1 ? 'house' : 'houses'}!`);
    F.playJingle(sfx, 'ho', { gain: 0.12 });
    for (const p of players) if (p.g.visible && !rm()) p.flip = 1;
  }
  function checkLevelEnd() {
    if (!G.route || G.phase !== 'play' || remix) return;
    const inFlight = gifts.some((g) => g.state === 'fall' || g.state === 'sink');
    if (inFlight) return;
    const pend = pendingWishes();
    if (pend.length) return;
    if (G.route.wishes.some((d) => d.passed && d.need > 0 && !d.relooped)) { startLoopBack(); return; }
    if (G.route.wishes.every((d) => d.need === 0 || d.relooped)) {
      if (G.doneT < 0) G.doneT = S.time;
      else if (S.time - G.doneT > 1.3 * ts()) { G.phase = 'levelEnd'; const r = G.levelDone; G.levelDone = null; if (r) r(); }
    }
  }

  /* ── input ── */
  const act = (fn) => (k) => { if (!alive || G.phase !== 'play' || S.cardOpen) return; if (bend && bend.busy) return; G.presses++; fn(k); };
  function steer(p, dir, key) {
    if (locked(dir < 0 ? 'up' : 'down')) {
      S.notYet(key, { right: G.li === 0 ? 'space' : ['left', 'right'], shout: 'ONE STREET TONIGHT!' });
      p.hop = 0.5;
      return;
    }
    const ns = Math.max(0, Math.min(2, p.street + dir));
    if (ns === p.street) { p.hop = 0.4; sfx.tick(); return; }
    p.street = ns; p.zFrom = p.z; p.zTo = STREET_Z[ns] + CHIM_Z; p.glideT = 0;
    sfx.note(dir < 0 ? 79 : 72, 0.09, 'triangle', 0.12); sfx.note(dir < 0 ? 84 : 76, 0.12, 'sine', 0.05, 0.07);
    if (!rm()) sparkBurst(p, 6);
  }
  function drop(p, key) {
    const now = S.time;
    if (now - p.lastDrop < DROP_GAP) { p.queued = true; return; }      // a quick second press waits for the sack
    const r = p.ring;
    const guidedLevel = G.route && G.route.guided && !remix;
    void guidedLevel;   // every press drops: an early gift just misses (the snowman catches it) and the house comes round again
    p.lastDrop = now; p.hop = 1;
    sfx.sweep(900, 300, 0.4, 'triangle', 0.1);
    kit.hud.caption('[whoosh]', 900);
    const T0 = fallT();
    const col = GIFT_COLS[giftSeq % GIFT_COLS.length];
    const gift = { id: giftSeq++, p, x: p.x, y: FLY_Y + 1.3, z: p.z, y0: FLY_Y + 1.3, t: 0, dur: T0, state: 'fall', house: null, kind: 'miss', col, rib: col === F.HOLIDAY.gold ? F.HOLIDAY.berry : (giftSeq % 2 ? F.HOLIDAY.gold : '#ffffff'), size: 0.8, ry: (giftSeq * 0.7) % 3, umb: remix && bend.get('gravity') === 'FLOATY' };
    const h = r.near;
    if (r.gold && h) {
      gift.house = h; gift.kind = 'hit'; gift.yEnd = h.cy + 0.25;
      if (!remix) { h.need--; h.ver++; }
    } else if (h && !remix && h.wish && h.done && Math.abs(r.offset) <= catchR() && h.owner === p.id) {
      gift.house = h; gift.kind = 'juggle'; gift.yEnd = h.cy + 0.25;
    } else {
      // where does it land? a roof on this street under the drop point, or the snow
      const lx = p.x;
      const roof = visible.find((d) => d.s === p.street && Math.abs(d.X - G.W - lx) < d.st.w / 2 + 0.2);
      gift.roof = roof || null;
      gift.yEnd = roof ? roof.roofY + 0.3 : 0.35;
      // wrong street? flash the arrow pin and the right steer key
      if (!remix) {
        const w = pendingWishes().find((d) => d.owner === p.id && d.s !== p.street && Math.abs(screenX(d) - r.x) <= catchR() + 1);
        if (w) { flashArrow(p, w.s); S.rail.glow(p.id ? (w.s < p.street ? 'w' : 's') : (w.s < p.street ? 'up' : 'down'), true); const gk = p.id ? (w.s < p.street ? 'w' : 's') : (w.s < p.street ? 'up' : 'down'); kit.after(1500).then(() => alive && S.rail.glow(gk, false)); }
      }
    }
    gifts.push(gift);
  }
  function flashArrow(p, s) { const pin = arrowPins[p.id]; p.arrowStreet = s; pin.show(true); pin.inner.classList.remove('is-flash'); void pin.inner.offsetWidth; pin.inner.classList.add('is-flash'); }

  let hints = kit.hint([]);
  function onHint() {
    if (G.phase !== 'play' || remix) return;
    hints.next();
    const step = hints.used;
    const p = players[0];
    S.burst(V3(p.ring.x, p.ring.y + 0.3, p.z), { count: 14, colors: F.GOLD_BURST, up: 2, speed: 2, size: 0.6 });
    if (step === 2 && !locked('left')) { S.rail.glow('left', true); kit.after(4000).then(() => alive && S.rail.glow('left', false)); }
    if (step >= 3) { G.slowmo = true; kit.hud.message('Slow motion: drop when DROP glows!', 2200); }
  }

  const offs = [
    keys.on('up', act(() => steer(players[0], -1, 'up'))),
    keys.on('down', act(() => steer(players[0], 1, 'down'))),
    keys.on(['space', 'click', 'w', 'a', 's', 'd'], act((k) => {
      if (remix) { if (k === dropKey()) drop(players[0], k); return; }
      if (k === 'space' || k === 'click') return drop(players[0], k);
      if (!G.twoP) return;
      if (k === 'w') steer(players[1], -1, 'w'); else if (k === 's') steer(players[1], 1, 's'); else if (k === 'd') drop(players[1], 'd');
    })),
    keys.on(['left', 'right'], act((k) => {
      if (locked(k) && !(k === 'left' && G.route && G.route.lessonOpen)) { S.notYet(k, { right: 'space', shout: k === 'left' ? 'WHOA COMES LATER!' : 'ZOOM COMES LATER!' }); return; }
      sfx.sweep(k === 'left' ? 500 : 300, k === 'left' ? 260 : 700, 0.22, 'triangle', 0.08);
      kit.hud.caption(k === 'left' ? '[reins] Whoa!' : '[reins] Zoom!', 900);
    })),
    keys.on('f', () => onHint()),
  ];

  /* ── effects ── */
  function sparkBurst(p, n) {
    for (let i = 0; i < n; i++) trail.push({ x: p.x + (Math.random() - 0.5), y: p.g.position.y + 0.8 + Math.random(), z: p.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 2, vy: Math.random() * 1.5, life: 0, max: 0.6 + Math.random() * 0.4, c: Math.random() < 0.5 ? '#fff6c8' : '#9fe0ff' });
  }
  function deliver(g) {
    const h = g.house;
    const pos = V3(h.cx - G.W, h.cy + 0.2, h.cz);
    S.burst(pos, { count: 22, colors: ['#5d5d6e', '#8d8d9e', '#ffffff', '#cfd3e6'], up: 4, speed: 2.6, size: 0.7, life: 0.9 });
    sfx.drum('kick', 0.6); sfx.good(); sfx.note(48, 0.2, 'triangle', 0.14, 0.05);
    kit.hud.caption('[thump] Delivered!', 1100);
    h.flashT = S.time; h.got++; h.ver++;
    if (G.slowmo) G.slowmo = false;
    G.gifts++; G.deliveries++;
    S.hud.set('gifts', remix ? String(G.gifts) : `${G.gifts}/${G.giftsGoal}`); S.hud.flash('gifts');
    if (remix) {
      if (!h.lit) { h.lit = true; h.doneT = S.time; h.ver++; }
      lightTown(h.s);
      S.shout('THANK YOU!', V3(h.cx - G.W, h.cy + 1.6, h.cz), { color: '#ffffff', size: 34 });
      return;
    }
    if (h.got >= h.total) {
      h.done = true; h.doneT = S.time;
      S.shout('THANK YOU!', V3(h.cx - G.W, h.cy + 1.8, h.cz), { color: '#ffffff', size: 36 });
      if (!G.lastPraise || S.time - G.lastPraise > 3) { G.lastPraise = S.time; kit.after(380).then(() => alive && S.shout(['HO HO HO!', 'MERRY!', 'SPOT ON!', 'JOLLY!'][G.gifts % 4], V3(-2, 10, 0), { color: F.HOLIDAY.gold, size: 44 })); }
      F.playJingle(sfx, 'twinkle', { gain: 0.1 });
    } else S.shout(`${h.got} OF ${h.total}`, V3(h.cx - G.W, h.cy + 1.8, h.cz), { color: '#ffffff', size: 32 });
    if (h.guided || h.lesson) h.releaseAt = S.time + 0.5 * ts();
  }
  function lightTown(s) {
    if (!strings.length) return;
    let st = strings[s];
    if (st.next >= 16) st = strings.find((x) => x.next < 16) || st;
    if (st.next >= 16) { strings.forEach((x) => { x.next = 0; x.color = (x.color + 1) % STRING_COLS.length; }); st = strings[s]; }
    for (let i = 0; i < 4 && st.next < 16; i++) st.sl.setLit(st.next++, true, STRING_COLS[(st.color + i) % STRING_COLS.length]);
    G.townLit = strings.reduce((a, x) => a + x.next, 0);
    S.hud.set('town', Math.round((G.townLit / 48) * 100) + '%'); S.hud.flash('town');
    if (G.townLit >= 48 && !G.townDone) { G.townDone = true; townFinale(); }
  }
  async function townFinale() {
    F.playJingle(sfx, 'bells');
    S.shout('THE TOWN IS LIT!', null, { color: F.HOLIDAY.gold, size: 54 });
    for (let i = 0; i < 5; i++) { if (!alive) return; F.firework(S, { at: [-14 + i * 7, 15 + (i % 2) * 2, -30], colors: i % 2 ? F.BULBS : F.GOLD_BURST }).then(() => alive && F.playJingle(sfx, 'boom', { gain: 0.1, bell: false })); await kit.after(420); }
    await kit.after(800);
    if (!alive) return;
    if (!G.completed) {
      G.phase = 'card';
      await S.card({ kicker: 'FREE FLIGHT', title: 'Town Lit!', stars: [3, 3], lines: [`${G.gifts} gifts down the chimneys.`, 'Keep flying, or change the night with ⚙ SETTINGS!'], keys: [{ key: 'space', label: 'FLY ON', primary: true }] });
      finish(3, G.gifts * 10);
      if (alive) G.phase = 'play';
    }
  }
  function finish(stars, score) { if (G.completed) return; G.completed = true; ctx.complete({ stars, score }); }

  /* ── the frame ── */
  const tmp = V3(0, 0, 0);
  let bellT = 0, bellN = 0, cleanT = 0;
  S.onFrame((dt, t) => {
    if (!alive) return;
    const play = G.phase === 'play';
    const R = G.route;
    const cr = catchR(), FT = fallT();

    // 1. speed
    const base = remix ? 0.8 * (bend.get('speed') || 3) : BASE_V;
    let tgt = base, label = 'CRUISE';
    if (!play) { tgt = 1.6; label = 'CRUISE'; }
    else {
      const lessonOn = R && R.lessonOpen;
      if (keys.isDown('left') && (!locked('left') || lessonOn)) { tgt *= 0.5; label = 'WHOA'; }
      else if (keys.isDown('right') && !locked('right')) { tgt *= 1.5; label = 'ZOOM'; }
      if (R && (R.ease || G.slowmo)) {
        for (const d of pendingWishes()) {
          const p = players[d.owner]; const off = screenX(d) - G.v * FT - p.x;
          if (off > -cr && off < cr + 2.6) { tgt = Math.min(tgt, base * 0.4); if (label === 'CRUISE') label = 'EASY'; break; }
        }
      }
      tgt /= ts();
      // warp: bring the first wish of a level in quickly
      if (G.warp) {
        const pend = pendingWishes();
        const near = pend.length ? Math.min(...pend.map((d) => screenX(d) - players[d.owner].x)) : 0;
        if (pend.length && near > 15) { tgt = 7.5; label = 'ZOOM'; } else G.warp = false;
      }
    }
    G.v += (tgt - G.v) * Math.min(1, dt * (G.warp ? 1.6 : 3));
    // guided stops (L1 houses 1–3, loop-back pass ≥ 2) and the L1 WHOA lesson
    if (play && R && !remix) {
      for (const d of R.wishes) {
        if (!(d.guided || d.lesson)) continue;
        const holdStop = d.need > 0 || (d.releaseAt && S.time < d.releaseAt);
        if (!holdStop || d.passed) continue;
        const p = players[d.owner];
        const dx = screenX(d) - p.x;
        if (dx < -0.5) continue;
        if (d.lesson) {
          if (dx < 7 && !R.lessonOpen && d.need > 0) openLesson();
          if (R.lessonOpen && d.need > 0) {
            if (keys.isDown('left') && Math.abs(dx) < cr * 0.85) { G.lessonStopped = true; if (!G.lessonHold) { G.lessonHold = true; S.shout('WHOA!', V3(p.x + 2, FLY_Y + 3, p.z), { color: '#ffffff', size: 44 }); sfx.note(55, 0.3, 'triangle', 0.14); } }
            if (!G.lessonStopped && dx < 7) G.v = Math.min(G.v, (keys.isDown('left') ? 0.45 : 1.5) / ts());
            if (G.lessonStopped) G.v = 0;
          }
        }
        if (d.lesson && G.lessonStopped && d.need > 0) { label = 'STOP'; continue; }
        const cap = dx <= 0.03 ? 0 : Math.sqrt(2 * 2.2 * dx);
        if (G.v > cap) G.v = cap;
        if (G.v < 0.01 && dx < 0.6) { G.v = 0; label = 'STOP'; }
      }
    }
    if (G.v < 0) G.v = 0;
    G.W += G.v * dt;
    const v = G.v;
    if (play) S.hud.set('speed', label);

    // 2. sleighs
    for (const p of players) {
      if (!p.g.visible) continue;
      if (p.glideT < 1) { p.glideT = Math.min(1, p.glideT + dt / 0.4); const e = p.glideT < 0.5 ? 2 * p.glideT * p.glideT : 1 - Math.pow(-2 * p.glideT + 2, 2) / 2; p.z = p.zFrom + (p.zTo - p.zFrom) * e; }
      else p.z = STREET_Z[p.street] + CHIM_Z;
      p.hop = Math.max(0, p.hop - dt * 3);
      const still = rm();
      const bob = still ? 0 : Math.sin(t * 2.1 + p.id) * 0.16;
      p.g.position.set(p.x, FLY_Y + bob + Math.sin(p.hop * Math.PI) * 0.25, p.z);
      const glideV = p.glideT < 1 ? (p.zTo - p.zFrom) : 0;
      p.body.rotation.x = still ? 0 : -glideV * 0.08 * Math.sin(p.glideT * Math.PI);
      let pitch = still ? 0 : -(v - BASE_V) * 0.025 + Math.sin(t * 1.3 + p.id) * 0.02;
      if (p.flip > 0) { p.flip = Math.max(0, p.flip - dt / 1.3); pitch += (1 - p.flip) * Math.PI * 2; p.g.position.y += Math.sin((1 - p.flip) * Math.PI) * 1.4; }
      p.body.rotation.z = pitch;
      p.deer.forEach((m, j) => { m.position.y = 0.65 + (still ? 0 : Math.sin(t * 7 + j * 1.7 + p.id) * 0.13); m.rotation.z = still ? 0 : Math.sin(t * 7 + j * 1.7 + 0.8) * 0.07; });
      if (p.queued && S.time - p.lastDrop >= DROP_GAP) { p.queued = false; if (play && !S.cardOpen) drop(p, p.id ? 'd' : 'space'); }
    }

    // 3. houses: pool assignment
    visible.length = 0;
    let nStack = 0;
    for (const ph of allPools) ph.used = false;
    for (let s = 0; s < 3; s++) {
      const k0 = Math.ceil((G.W - VIEW - STREET_OFF[s]) / SLOT), k1 = Math.floor((G.W + VIEW - STREET_OFF[s] - 1e-6) / SLOT);
      for (let k = k0; k <= k1; k++) {
        const d = getHouse(s, k);
        if (!d) continue;
        const ph = pools[s][mod(k, POOL)];
        ph.used = true; visible.push(d);
        if (ph.data !== d) { ph.data = d; ph.ver = -1; }
        const x = d.X - G.W;
        ph.h.obj.visible = true; ph.h.obj.position.x = x;
        if (ph.ver !== d.ver || ph.litNow !== d.lit) { ph.h.setLit(d.lit); ph.litNow = d.lit; ph.ver = d.ver; }
        const html = pinFor(d);
        if (html !== ph.pinKey) { ph.pinKey = html; ph.pin.set(html); ph.pin.show(!!html); }
        ph.tmp.set(d.cx - G.W, d.cy + 1.25, d.cz);
        const dim = play && !players.some((p) => p.g.visible && p.street === s);
        if (dim !== ph.dim) { ph.dim = dim; ph.body.material = dim ? dimOf(ph.bodyMat) : ph.bodyMat; }
        stacks.set(nStack++, d.cx - G.W, d.cy - 0.12 - STACK_H - 0.06, d.cz, 1, 1, 1, 0, dim ? '#8e97c4' : '#ffffff');
      }
    }
    stacks.count(nStack); stacks.commit();
    for (const ph of allPools) if (!ph.used && ph.h.obj.visible) { ph.h.obj.visible = false; ph.data = null; ph.pin.show(false); ph.pinKey = ''; }
    // beacons, porches, flashes, smoke
    let sm = 0, nb = 0;
    allPools.forEach((ph, i) => {
      const d = ph.used ? ph.data : null;
      const x = d ? d.X - G.W : 0;
      if (d && d.wish && d.need > 0 && !d.passed && !remix) {
        const col = G.twoP ? (d.owner ? P2C : P1C) : '#ffd66b';
        const k = rm() ? 0.85 : 0.75 + 0.25 * Math.sin(t * 2 + i);
        glows.set(GL.beacon + i, d.cx - G.W, d.cy + 0.3, d.cz, col, k);
        beams.set(nb++, d.cx - G.W, d.cy + 0.15, d.cz, 1, 3.2, 1, 0, new T.Color(col).multiplyScalar(k));
      } else glows.set(GL.beacon + i, 0, -40, 0, '#000000', 0);
      const warm = d && (d.done || (remix && d.lit));
      const wishLit = d && d.wish && d.need > 0 && !d.passed && !remix;
      if (warm) glows.set(GL.porch + i, x - d.st.w * 0.2, 1.0, STREET_Z[d.s] + 2.4, '#ffb347', 0.55);
      else if (wishLit) glows.set(GL.porch + i, x + d.st.w * 0.22, d.st.h * 0.56, STREET_Z[d.s] + 2.1, '#ffc45a', rm() ? 0.9 : 0.8 + 0.15 * Math.sin(t * 2 + i));
      else glows.set(GL.porch + i, 0, -40, 0, '#000000', 0);
      if (d && warm) {
        const age = t - d.doneT;
        for (let j = 0; j < 4; j++) {
          const kk = ((t * (rm() ? 0.08 : 0.24)) + j / 4) % 1;
          const r = (0.2 + kk * 0.5) * Math.min(1, age * 1.5);
          const sc = kk < 0.8 ? r : r * (1 - (kk - 0.8) / 0.2);
          smoke.set(sm++, d.cx - G.W + Math.sin(kk * 5 + j) * 0.2 - kk * 1.6, d.cy + 0.3 + kk * 3.2, d.cz, sc, sc, sc);
        }
      }
    });
    smoke.count(sm); smoke.mesh.visible = sm > 0; smoke.commit();
    beams.count(nb); beams.mesh.visible = nb > 0; beams.commit();
    for (let i = 0; i < 6; i++) {
      const d = visible.filter((x) => t - x.flashT < 0.8)[i];
      if (d) glows.set(GL.flash + i, d.X - G.W + d.st.w * 0.22, d.st.h * 0.56, STREET_Z[d.s] + 2.1, '#ffd66b', 1.1 * (1 - (t - d.flashT) / 0.8));
      else glows.set(GL.flash + i, 0, -40, 0, '#000000', 0);
    }

    // 4. rings (the landing point rides v · fall-time ahead of the sleigh)
    players.forEach((p, i) => {
      const r = p.ring;
      if (!p.g.visible) { glows.set(GL.ring + i, 0, -40, 0, '#000', 0); return; }
      r.x = p.x + v * FT;
      let best = null, bo = 1e9;
      for (const d of visible) { if (d.s !== p.street) continue; const o = d.cx - G.W - r.x; if (Math.abs(o) < Math.abs(bo)) { bo = o; best = d; } }
      r.near = best; r.offset = bo;
      const isTarget = best && (remix ? true : best.wish && best.need > 0 && !best.passed && best.owner === p.id);
      r.gold = !!(play && isTarget && Math.abs(bo) <= cr);
      const ty = best && Math.abs(bo) < 4 ? best.cy + 0.12 : (best ? best.roofY + 0.4 : 4.6);
      r.y += (ty - r.y) * Math.min(1, dt * 8);
      p.ringMesh.position.set(r.x, r.y, p.z);
      const pulse = r.gold && !rm() ? 1 + 0.08 * Math.sin(t * 6) : 1;
      p.ringMesh.scale.set(cr * pulse, 1, cr * pulse);
      p.ringMesh.material = r.gold ? ringMatGold : ringMatIdle[p.id];
      p.ringMesh.visible = play;
      glows.set(GL.ring + i, r.x, r.y + 0.1, p.z, r.gold ? '#ffcf33' : '#9fe0ff', play ? (r.gold ? 0.9 : 0.18) : 0);
      // the arc of dots the gift will follow (in the world's frame)
      for (let j = 0; j < 7; j++) {
        const f = (j + 1) / 8;
        const y0 = p.g.position.y + 1.1, y = y0 - (y0 - r.y) * f * f;
        sparks.set(TRAIL + i * 7 + j, p.x + v * FT * f, y, p.z, r.gold ? '#ffe680' : '#ffffff', play ? (r.gold ? 0.9 : 0.3) : 0);
      }
      S.rail.glow(p.id ? 'd' : 'space', r.gold && (R && (R.guided || G.slowmo || G.loopPass >= 2)) ? true : false);
    });
    glows.set(GL.nose, players[1].x + 0.6 + 5.35 * 0.8 + 1.6 * 0.78 * 0.8, players[1].g.position.y + 1.94 * 0.78 * 0.8 + 0.5, players[1].z, '#ff3040', players[1].g.visible ? 0.7 : 0);
    glows.count(40); glows.commit();

    // 5. gifts
    let gi = 0, ui = 0;
    for (let n = gifts.length - 1; n >= 0; n--) {
      const g = gifts[n];
      g.t += dt;
      if (g.state === 'fall') {
        const k = Math.min(1, g.t / g.dur);
        g.y = g.umb ? g.y0 - (g.y0 - g.yEnd) * k : g.y0 - (g.y0 - g.yEnd) * k * k;
        if (g.house) { const e = k * k * (3 - 2 * k); g.x = g.p.x + (g.house.cx - G.W - g.p.x) * e; g.z = g.p.z + (g.house.cz - g.p.z) * e; }
        else if (g.umb) g.x = g.p.x + Math.sin(g.t * 4) * 0.25;
        if (k >= 1) {
          g.t = 0;
          if (g.kind === 'hit') { g.state = 'sink'; deliver(g); }
          else if (g.kind === 'juggle') { g.state = 'juggle'; S.shout('JUGGLE!', V3(g.x, g.y + 1.5, g.z), { color: '#ffffff', size: 36 }); kit.hud.caption('A kid caught the extra gift and juggles it!'); sfx.note(72, 0.1, 'triangle', 0.12); G.misses[g.p.id]++; }
          else landMiss(g);
        }
      } else if (g.state === 'sink') {
        const h = g.house; const k = Math.min(1, g.t / 0.3);
        g.x = h.cx - G.W; g.y = h.cy + 0.25 - k * 0.9; g.size = 0.8 * (1 - k * 0.8);
        if (k >= 1) { gifts.splice(n, 1); continue; }
      } else if (g.state === 'juggle') {
        const h = g.house; const k = g.t / 1.2;
        g.x = h.cx - G.W + Math.sin(g.t * 9) * 0.3; g.y = h.cy + 0.3 + Math.abs(Math.sin(g.t * Math.PI * 2.5)) * 1.1 * (1 - k);
        if (k >= 1) { gifts.splice(n, 1); continue; }
      } else if (g.state === 'bounce') {
        const k = Math.min(1, g.t / g.dur);
        const sm2 = snowmen[g.man];
        const tx = sm2.x + 0.05, ty = 1.95, tz = sm2.z + 0.75;
        g.x = g.bx + (tx - g.bx) * k - G.v * 0; g.z = g.bz + (tz - g.bz) * k;
        g.y = g.by + (ty - g.by) * k + Math.sin(k * Math.PI) * g.arc;
        g.bx -= G.v * dt;
        if (k >= 1) { g.state = 'held'; sm2.m.wiggle(); }
      } else if (g.state === 'held') {
        const sm2 = snowmen[g.man];
        g.x = sm2.x + 0.05; g.y = 1.95; g.z = sm2.z + 0.75;
        if (!sm2.on || sm2.x < -26) { gifts.splice(n, 1); continue; }
      } else if (g.state === 'gone') { gifts.splice(n, 1); continue;
      } else if (g.state === 'stack') {
        const h = g.house;
        g.x = h.X - G.W + g.lx; g.y = h.roofY + 0.3 + g.level * 0.55;
        if (g.x < -28) { gifts.splice(n, 1); continue; }
      }
      if (gi < GMAX) {
        const sz = g.size;
        giftBody.set(gi, g.x, g.y, g.z, sz, sz * 0.85, sz, g.ry + g.t * (g.state === 'fall' && !rm() ? 3 : 0), g.col);
        giftRib.set(gi, g.x, g.y, g.z, sz, sz * 0.85, sz, g.ry + g.t * (g.state === 'fall' && !rm() ? 3 : 0), g.rib);
        gi++;
        if (g.umb && g.state === 'fall' && ui < 16) { umbrellas.set(ui++, g.x, g.y + 0.2, g.z, 0.55, 0.55, 0.55, 0, GIFT_COLS[(g.id + 2) % 6]); }
      }
    }
    giftBody.count(gi); giftRib.count(gi); giftBody.commit(); giftRib.commit();
    umbrellas.count(ui); umbrellas.mesh.visible = ui > 0; umbrellas.commit();

    // 6. snowmen ride the world
    for (const sm2 of snowmen) {
      if (!sm2.on) continue;
      sm2.x -= G.v * dt; sm2.pop = Math.min(1, sm2.pop + dt / 0.3);
      const e = sm2.pop < 1 ? 1 - Math.pow(1 - sm2.pop, 3) : 1;
      sm2.m.obj.position.set(sm2.x, -2.6 * (1 - e), sm2.z);
      if (sm2.x < -26) { sm2.on = false; sm2.m.obj.visible = false; }
    }

    // 7. passed wish houses → loop-back
    if (play && R && !remix) {
      for (const d of R.wishes) {
        if (d.need <= 0 || d.passed || d.guided || d.lesson) continue;
        const p = players[d.owner];
        if (screenX(d) < p.x - cr - 0.2) {
          d.passed = true; d.ver++; G.misses[d.owner]++;
          sfx.miss();
          if (G.slowmo) G.slowmo = false;
        }
        if (d.need === 0 && G.slowmo) G.slowmo = false;
      }
      checkLevelEnd();
    }

    // 8. trail sparkles, contact shadows, help pins, arrows
    const rate = rm() ? 6 : 34;
    for (const p of players) {
      if (!p.g.visible) continue;
      p.emit = (p.emit || 0) + dt * rate * (0.5 + Math.min(2, v / BASE_V));
      while (p.emit >= 1 && trail.length < TRAIL) { p.emit -= 1; trail.push({ x: p.x - 1.4 + Math.random() * 0.4, y: p.g.position.y + 0.3 + Math.random() * 0.6, z: p.z + (Math.random() - 0.5) * 0.8, vx: -0.4, vy: -0.25 - Math.random() * 0.3, life: 0, max: 0.9 + Math.random() * 0.8, c: Math.random() < 0.3 ? '#9fe0ff' : '#ffe680' }); }
      if (p.emit > 3) p.emit = 0;
      const under = visible.find((d) => d.s === p.street && Math.abs(d.X - G.W - p.x) < d.st.w / 2 + 0.3);
      blobs.set(p.id, p.x + 1.2, p.z + 0.2, under ? 1.5 : 1.1, under ? under.roofY + 0.05 : 0.04);
    }
    blobs.count(G.twoP ? 2 : 1); blobs.commit();
    for (let i = trail.length - 1; i >= 0; i--) { const q = trail[i]; q.life += dt; if (q.life >= q.max) { trail.splice(i, 1); continue; } q.x += (q.vx - v) * dt; q.y += q.vy * dt; }
    for (let i = 0; i < TRAIL; i++) { const q = trail[i]; if (q) sparks.set(i, q.x, q.y, q.z, q.c, (1 - q.life / q.max) * 0.95); else sparks.set(i, 0, -40, 0, '#000', 0); }
    sparks.count(TRAIL + DOTS); sparks.commit();
    // snow
    const nSnow = Math.round(SNOWN * snowCfg.amount * (rm() ? 0.35 : 1));
    const SP = snowPts.obj.geometry.attributes.position.array;
    for (let i = 0; i < nSnow; i++) {
      const f = flakes[i];
      f.x -= (v * 0.95 + 0.5 * snowCfg.wind) * dt; f.y -= f.v * dt * (rm() ? 0.45 : 1);
      if (f.x < -28) f.x += 56;
      if (f.y < 0) { f.y += 20; f.x = Math.random() * 56 - 28; }
      SP[i * 3] = f.x + Math.sin(t * 0.7 + f.ph) * 0.3; SP[i * 3 + 1] = f.y; SP[i * 3 + 2] = f.z;
    }
    snowPts.count(nSnow); snowPts.obj.geometry.attributes.position.needsUpdate = true;
    // pines + pickets
    pine.list.forEach((q, i) => {
      const x = mod(q.x - G.W + PW / 2, PW) - PW / 2, s = q.s;
      pine.trunk.set(i, x, 0.5 * s, q.z, s, s, s);
      [[2.2, 2.2, 1.0], [1.75, 2.0, 2.3], [1.25, 1.8, 3.45]].forEach(([r, h, y0], k) => {
        pine.green.set(i * 3 + k, x, (y0 + h / 2) * s, q.z, r * s, h * s, r * s, i * 0.9 + k * 0.5, ['#13704a', '#178256', '#1d9460'][(q.c + k) % 3]);
        pine.caps.set(i * 3 + k, x, (y0 + h * 0.72) * s, q.z, r * 0.5 * s, h * 0.45 * s, r * 0.5 * s, i * 0.9 + k * 0.5, '#f5f9ff');
      });
    });
    pine.trunk.count(PINES); pine.green.count(PINES * 3); pine.caps.count(PINES * 3); pine.trunk.commit(); pine.green.commit(); pine.caps.commit();
    let pk = 0;
    for (let s = 0; s < 3; s++) for (let j = 0; j < PICK; j++) { const x = mod(j * (PK_W / PICK) - G.W + PK_W / 2 + s, PK_W) - PK_W / 2; pickets.set(pk++, x, 0.45, STREET_Z[s] + 2.9, 1, 1, 1); }
    pickets.count(pk); pickets.commit();
    // pins: help + arrows + drop
    const p0 = players[0];
    if (play && R && !remix) {
      const help = R.lessonOpen && G.route.wishes.some((d) => d.lesson && d.need > 0) ? `${keyHtml('left')} hold WHOA` : S.time < G.helpUntil ? helpText() : '';
      helpPin.show(!!help); if (help && help !== G.helpHtml) { G.helpHtml = help; helpPin.set(help); }
      dropPin.show(G.li <= 1 && p0.ring.gold);
      players.forEach((p, i) => {
        const pin = arrowPins[i];
        if (!p.g.visible || !R.arrow) { pin.show(false); return; }
        const w = nextWishFor(p);
        if (!w) { pin.show(false); return; }
        p.arrowStreet = w.s;
        const up = p.id ? 'w' : 'up', dn = p.id ? 's' : 'down';
        const html = w.s === p.street ? `✓ ${STREET_NAME[w.s]}` : `${keyHtml(w.s < p.street ? up : dn)}${Math.abs(w.s - p.street) > 1 ? '<span class="cd-x2">×2</span>' : ''} ${STREET_NAME[w.s]}`;
        if (pin.lastHtml !== html) { pin.lastHtml = html; pin.set(html); }
        pin.show(true);
      });
    } else if (remix && play) {
      helpPin.show(S.time < G.helpUntil && !bend.isOpen); dropPin.show(S.time < G.helpUntil && !bend.isOpen);
      arrowPins.forEach((pin) => pin.show(false));
    } else { helpPin.show(false); dropPin.show(false); arrowPins.forEach((pin) => pin.show(false)); }

    // 9. sleigh bells
    if (play && v > 0.25) {
      bellT += dt * Math.min(2, 0.6 + v / BASE_V * 0.5);
      if (bellT >= 0.375) { bellT -= 0.375; bellN++; const whoa = label === 'WHOA' || label === 'EASY'; sfx.drum('hat', whoa ? 0.18 : 0.4); if (bellN % 2) sfx.note(bellN % 4 === 1 ? 91 : 88, 0.06, 'sine', whoa ? 0.012 : 0.025); }
    }
    // 10. forget slots far behind
    cleanT += dt;
    if (cleanT > 2) { cleanT = 0; for (const [id, d] of cache) { const s = mod(id, 4), k = (id - s) / 4; if (slotGeo(s, k).X - G.W < -40) cache.delete(id); } }
  });

  function helpText() {
    if (remix) return `${keyHtml('up')}${keyHtml('down')} STREET · ${keyHtml('left')}${keyHtml('right')} SPEED`;
    if (G.li === 0) return 'SPACE when the ring is GOLD';
    if (G.li === 1) return `hold ${keyHtml('left')} WHOA · ${keyHtml('right')} ZOOM`;
    if (G.li === 2) return `${keyHtml('up')}${keyHtml('down')} CHANGE STREET`;
    return 'one gift per stocking';
  }
  function openLesson() {
    const R = G.route;
    R.lessonOpen = true;
    S.rail.off('left', false); S.rail.glow('left', true);
    kit.hud.message('Hold ← WHOA to stop over the chimney!', 3500);
    F.playJingle(sfx, 'ho', { gain: 0.1 });
    kit.after(4500).then(() => alive && S.rail.glow('left', false));
  }
  function landMiss(g) {
    const p = g.p;
    if (!remix || !g.roof) { if (!remix) G.misses[p.id]++; }
    sfx.drum('kick', 0.35);
    if (remix && g.roof) {
      // BEND: gifts stack on roofs
      const h = g.roof;
      g.state = 'stack'; g.house = h; g.lx = g.x - (h.X - G.W); g.level = h.stack.length; h.stack.push(g.id);
      if (bend.get('gravity') === 'HEAVY' && !rm()) S.bump(2);
      S.shout('STACKED!', V3(g.x, g.y + 1.2, g.z), { color: '#ffffff', size: 28 });
      if (h.stack.length > 3) g.state = 'gone';
      return;
    }
    // bounce off the roof, slide into the front yard: a snowman pops up and catches it
    const sm2 = snowmen[snowmanNext]; snowmanNext = (snowmanNext + 1) % snowmen.length;
    for (const other of gifts) if (other.state === 'held' && other.man === snowmen.indexOf(sm2)) other.state = 'gone';
    sm2.on = true; sm2.pop = 0; sm2.x = g.x + 1.4 + G.v * 0.5; sm2.z = STREET_Z[p.street] + 2.0;
    sm2.m.obj.visible = true; sm2.m.obj.rotation.y = -0.3;
    g.state = 'bounce'; g.t = 0; g.dur = 0.65; g.bx = g.x; g.by = g.y; g.bz = g.z; g.arc = g.roof ? 1.2 : 1.6;
    if (remix && bend.get('gravity') === 'HEAVY') g.arc = 2.6;
    g.man = snowmen.indexOf(sm2);
    S.burst(V3(g.x, g.y, g.z), { count: 12, colors: F.SNOW_BURST, up: 3, speed: 2, size: 0.5 });
    sfx.noise(0.15, { filter: 3000, gain: 0.08 });
    kit.hud.caption('Snowman caught it!', 1500);
    kit.after(450).then(() => alive && S.shout('CAUGHT IT!', V3(sm2.x, 4.2, sm2.z), { color: '#9fe0ff', size: 30 }));
  }

  /* ── flow ── */
  async function start() {
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false), sound: padSound });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    if (remix) {
      await S.card({ kicker: 'FREE FLIGHT', title: 'Snow Night', lines: ['Every house wants a gift tonight!', 'Each gift lights 4 bulbs in the town.', { text: 'CLICK or ⚙ opens SETTINGS: speed, gravity, snow and more.', small: true }], keys: [{ key: 'space', label: 'FLY', primary: true }] });
      if (!alive) return;
      bend.locked = false;
      G.route = null; G.phase = 'play'; G.helpUntil = S.time + 12;
      S.hud.set('gifts', '0'); S.hud.set('town', '0%');
      kit.hud.caption('[sleigh bells]');
      kit.hud.message('CLICK or ⚙ opens SETTINGS', 2600);
      return;
    }
    const pick = await S.card({ kicker: 'CHIMNEY DROP', title: "Santa's Night Run", lines: [{ text: 'Make it from: a box sleigh, foil reins on ← → and a foil gift on SPACE.', small: true }, 'Fly over the roofs. Drop each gift', 'when the ring turns GOLD!'], keys: [{ key: 'space', label: 'PLAY', primary: true }, { key: 'down', label: '2 PLAYERS' }] });
    if (!alive) return;
    if (pick === 'down') {
      showP2(true);
      G.phase = 'pads2';
      await F.padCheck(S, kit, { keys: ['w', 's', 'd'], title: 'PLAYER 2 PADS', line: 'Back pins: W S D', sound: padSound });
      if (!alive) return;
      await S.card({ kicker: 'TWIN SLEIGHS', title: 'Two Sleighs', lines: ['P1: ↑ ↓ street, SPACE drops (cyan stockings).', 'P2: W S street, D drops (pink stockings).', { text: '← WHOA and → ZOOM steer both. Both players hold an earth clip.', small: true }], keys: [{ key: 'space', label: 'GO', primary: true }] });
      if (!alive) return;
    }
    const first = Math.max(0, Math.min(LEVELS.length - 1, (ctx.level || 1) - 1));
    for (let li = first; li < LEVELS.length; li++) {
      const L = LEVELS[li];
      G.phase = 'card'; G.route = null; setRailLocks();
      await S.card({ kicker: `LEVEL ${li + 1} OF ${LEVELS.length}`, title: L.name, lines: L.lines, keys: [{ key: 'space', label: 'FLY', primary: true }] });
      if (!alive) return;
      await startLevel(li);
      if (!alive) return;
      const stars = [0, 1].map((id) => (L.rate ? kit.rate(G.misses[id], L.rate[0], L.rate[1]) : 3));
      const best = G.twoP ? Math.max(...stars) : stars[0];
      G.levelStars.push(best);
      ctx.progress((li + 1) / LEVELS.length, `${L.name}: ${best} stars`);
      F.playJingle(sfx, li === LEVELS.length - 1 ? 'bells' : 'open');
      S.burst(V3(players[0].x, FLY_Y + 2, players[0].z), { count: 30, colors: F.XMAS_BURST, up: 5, speed: 4 });
      await kit.after(500);
      if (!alive) return;
      G.phase = 'card';
      const lines = G.twoP ? [`P1 ${'★'.repeat(stars[0])} · P2 ${'★'.repeat(stars[1])}`, `${G.gifts} gifts delivered together!`]
        : [`${G.gifts} gifts down ${G.route.wishes.filter((d) => !d.relooped).length} chimneys.`, best < 3 ? (L.rate ? 'Hold ← WHOA to make more gold drops.' : '') : 'Every drop on the gold ring!'];
      if (li < LEVELS.length - 1) await S.card({ kicker: `LEVEL ${li + 1} DONE`, title: ['Nice Flying!', 'Street Done!', 'Town Done!', 'All Delivered!'][li], stars: [best, 3], lines, keys: [{ key: 'space', label: 'NEXT', primary: true }] });
      if (!alive) return;
    }
    // finale
    G.phase = 'finale'; G.route = null; setRailLocks();
    F.playJingle(sfx, 'bells');
    for (let i = 0; i < 5; i++) { if (!alive) return; F.firework(S, { at: [-12 + i * 6, 14 + (i % 2) * 2.5, -26], colors: i % 2 ? F.XMAS_BURST : F.GOLD_BURST }).then(() => alive && F.playJingle(sfx, 'boom', { gain: 0.1, bell: false })); await kit.after(430); }
    await kit.after(700);
    if (!alive) return;
    const avg = Math.round(G.levelStars.reduce((a, b) => a + b, 0) / Math.max(1, G.levelStars.length));
    await S.card({ kicker: 'MERRY MAKEY!', title: 'All Delivered!', stars: [avg, 3], lines: ['Every house got its gifts tonight.', { text: 'Ho ho ho! Tap ⚙ for a free flight with your own settings.', small: true }], keys: [{ key: 'space', label: 'DONE', primary: true }] });
    finish(avg, G.deliveries * 10);
  }
  function padSound(k) {
    if (k === 'left') sfx.sweep(500, 260, 0.2, 'triangle', 0.1);
    else if (k === 'right') sfx.sweep(300, 700, 0.2, 'triangle', 0.1);
    else if (k === 'space' || k === 'click' || k === 'd') sfx.sweep(900, 300, 0.3, 'triangle', 0.1);
    else sfx.note({ up: 84, down: 79, w: 86, s: 81 }[k] || 76, 0.16, 'triangle', 0.13);
  }

  /* ── hooks ── */
  const hooks = {
    state: () => ({
      phase: G.phase, level: G.li + 1, twoP: G.twoP, W: +G.W.toFixed(2), v: +G.v.toFixed(2), gifts: G.gifts, goal: G.giftsGoal, misses: G.misses.slice(),
      loopPass: G.loopPass, street: players[0].street, gold: players[0].ring.gold, offset: +players[0].ring.offset.toFixed(2), completed: G.completed,
      pending: pendingWishes().length, inFlight: gifts.filter((g) => g.state === 'fall').length, card: S.cardOpen, presses: G.presses,
      town: G.townLit, deliveries: G.deliveries, stats: S.stats(),
    }),
    get level() { return G.li + 1; },
    win() { S.closeCard(); G.phase = 'done'; finish(3, G.deliveries * 10); },
    async bot() {
      const wait = (ms) => kit.after(ms);
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads' || G.phase === 'pads2') {
          const ks = G.phase === 'pads' ? meta.controls : ['w', 's', 'd'];
          const ph = G.phase;
          for (const k of ks) { if (G.phase !== ph) break; await keys.press(k, 40); await wait(90); }
          await wait(300); continue;
        }
        if (G.phase !== 'play') { await wait(100); continue; }
        const p = players[0];
        if (remix) {
          if (p.ring.gold && Math.abs(p.ring.offset) <= 0.5 * catchR() && S.time - p.lastDrop > DROP_GAP + 0.1) { await keys.press(dropKey(), 40); await wait(120); continue; }
          await wait(25); continue;
        }
        const w = nextWishFor(p);
        if (w && w.s !== p.street && p.glideT >= 1) { await keys.press(w.s < p.street ? 'up' : 'down', 40); await wait(120); continue; }
        if (p.ring.gold && p.ring.offset < (p.ring.near && p.ring.near.need > 1 ? 0.9 : 0.5) && p.ring.offset > -0.8 && S.time - p.lastDrop > DROP_GAP + 0.05 && !p.queued) { await keys.press('space', 40); await wait(520); continue; }
        await wait(25);
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false;
      for (const off of offs) off();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
