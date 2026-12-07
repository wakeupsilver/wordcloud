// MAKEY HOLIDAY — play/games/tree-trim-duel.js  ·  "Tree Trim Showdown" (docs/GAME-DESIGN.md §4)
// Two trees, one garland pattern. Race Pip the elf (solo, the default) or a friend (2P: P1 = arrows, P2 = W A S D on the
// back pins) to trim your tree in the garland's order. SPACE is the shared foil HIGH-FIVE star that starts each round.
//   ← / A = RED ball · ↑ / W = gold STAR · → / D = blue BELL · ↓ / S = green candy CANE
// Levels: 1 Ornament Practice (guided, cannot fail) · 2 Copy the Garland · 3 What Comes Next? · 4 Snow Memory.
// Remix (BEND): "Decorate Anything": free trimming or a configurable race (HOOKS, RIVAL, PATTERN, BOUNCY, SHAKE TREE).
// CLICK or ⚙ opens SETTINGS there; SPACE = LIGHTS (OFF / ON / CHASE / TWINKLE).

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'tree-trim-duel', title: 'Tree Trim Showdown', pathway: 'holiday',
  controls: ['left', 'up', 'right', 'down', 'space'],
  p2Controls: ['w', 'a', 's', 'd'],
  modes: ['play', 'remix'],
};

/* ───────────────────────────── pure logic (Node-testable) ───────────────────────────── */

/** The four ornaments. Shapes AND colors differ, so the game works for color-blind players. */
export const ORN = Object.freeze({
  R: { word: 'RED', name: 'red ball', color: '#e8112d' },
  S: { word: 'STAR', name: '★ star', color: '#ffcf33' },
  B: { word: 'BELL', name: 'blue bell', color: '#2f7cf0' },
  C: { word: 'CANE', name: 'candy cane', color: '#119a46' },
});
export const LETTERS = ['R', 'S', 'B', 'C'];
/** Which key puts which ornament on, per player. P2's keys mirror P1's on the back of the board. */
export const KEYS = Object.freeze([
  Object.freeze({ R: 'left', S: 'up', B: 'right', C: 'down' }),
  Object.freeze({ R: 'a', S: 'w', B: 'd', C: 's' }),
]);
export const keyOf = (pi, L) => KEYS[pi][L];
export const letterOf = (key) => {
  for (let pi = 0; pi < 2; pi++) for (const L of LETTERS) if (KEYS[pi][L] === key) return { pi, L };
  return null;
};

export const LEVELS = Object.freeze([
  { name: 'Ornament Practice', kind: 'guide', rounds: 1, patterns: ['RSBCRSBC'] },
  { name: 'Copy the Garland', kind: 'copy', rounds: 3, pip: 1.8, patterns: ['RSRSRSRS', 'RRBRRBRR', 'RSBRSBRS', 'CBBCBBCB'] },
  { name: 'What Comes Next?', kind: 'next', rounds: 3, pip: 2.2, prefill: 4, units: ['RS', 'RRCC', 'RSB', 'RRB', 'CSSC', 'BCRS'] },
  { name: 'Snow Memory', kind: 'memory', rounds: 3, pip: 2.0, showMs: 4000, patterns: ['RSBRSB', 'CCRCCR', 'SBBSBB', 'RCSRCS', 'BSRRSB'] },
]);
/** Level 3: hook i (0–7) = unit[i % unit.length]. */
export const expand = (unit, n = 8) => Array.from({ length: n }, (_, i) => unit[i % unit.length]).join('');
/** Smallest repeating unit length of a pattern (the whole length when nothing repeats). */
export function periodOf(p) {
  for (let k = 1; k < p.length; k++) { let ok = true; for (let i = k; i < p.length; i++) if (p[i] !== p[i - k]) { ok = false; break; } if (ok && k <= p.length / 2) return k; }
  return p.length;
}
/** The 3 round patterns of a level (seeded shuffle). */
export function roundsFor(li, rnd = Math.random) {
  const L = LEVELS[li];
  const pool = (L.units ? L.units.map((u) => expand(u, 8)) : L.patterns).slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, L.rounds);
}
/** Remix patterns: a repeating unit expanded to n hooks. */
const REMIX_UNITS = ['RS', 'RSB', 'RRB', 'RRCC', 'CSSC', 'BCRS', 'RB', 'SC', 'RBC', 'SSB'];
export function remixPattern(n, rnd = Math.random) { return expand(REMIX_UNITS[Math.floor(rnd() * REMIX_UNITS.length)], n); }

export function selfTest() {
  const errs = [];
  const want3 = { RS: 'RSRSRSRS', RRCC: 'RRCCRRCC', RSB: 'RSBRSBRS', RRB: 'RRBRRBRR', CSSC: 'CSSCCSSC', BCRS: 'BCRSBCRS' };
  for (const [u, w] of Object.entries(want3)) if (expand(u) !== w) errs.push(`L3 unit ${u} → ${expand(u)} (want ${w})`);
  for (const u of LEVELS[2].units) if (!(u in want3)) errs.push('L3 unit not in spec: ' + u);
  LEVELS.forEach((L, li) => {
    const pats = L.units ? L.units.map((u) => expand(u)) : L.patterns;
    for (const p of pats) {
      if (![...p].every((c) => LETTERS.includes(c))) errs.push(`L${li + 1} bad letter in ${p}`);
      if (p.length !== (L.kind === 'memory' ? 6 : 8)) errs.push(`L${li + 1} length ${p} (${p.length})`);
    }
    if (pats.length < L.rounds) errs.push(`L${li + 1} needs ${L.rounds} patterns`);
  });
  if (LEVELS[0].patterns[0] !== 'RSBCRSBC') errs.push('L1 must be R S B C R S B C');
  if (periodOf('RSRSRSRS') !== 2 || periodOf('RRBRRBRR') !== 3 || periodOf('BSRRSB') !== 6) errs.push('periodOf');
  for (let pi = 0; pi < 2; pi++) for (const L of LETTERS) { const r = letterOf(keyOf(pi, L)); if (!r || r.pi !== pi || r.L !== L) errs.push('key map ' + pi + L); }
  const rr = roundsFor(1, () => 0.3); if (rr.length !== 3 || new Set(rr).size !== 3) errs.push('roundsFor');
  if (remixPattern(16).length !== 16) errs.push('remixPattern');
  return { ok: errs.length === 0, errors: errs };
}

/* ───────────────────────────── look ───────────────────────────── */

const INK = '#1f1a2e';
const PCOL = ['#2ee6e6', '#ff5fa2'];          // P1 cyan, P2 / Pip pink (GAME-DESIGN §1.4)
const TREE_X = 6.6, TREE_Z = -1.6, TREE_H = 7.4;
const BOARD_Z = 4.9, BOARD_Y = 1.2;
const PAD = { up: [0, 0.82], down: [0, -0.82], left: [-1.45, 0], right: [1.45, 0] };
const PAD_OF = { S: 'up', C: 'down', R: 'left', B: 'right' };
const NOTE = [0, 2, 4, 5, 7, 9, 11, 12];
const CSS = `
.ttd-tag{display:inline-flex;flex-direction:column;align-items:center;gap:2px;padding:4px 8px 4px;border-radius:18px;background:#fff;color:${INK};border:3px solid ${INK};
  box-shadow:3px 3px 0 ${INK};font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:22px;letter-spacing:.03em;line-height:1.1;white-space:nowrap}
.ttd-who{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;padding:3px 10px 2px;border-radius:999px;border:3px solid ${INK}}
.ttd-tag--p0 .ttd-who{background:${PCOL[0]}} .ttd-tag--p1 .ttd-who{background:${PCOL[1]}}
.ttd-row{display:inline-flex;align-items:center;gap:6px}
.ttd-wins{color:#e0a800;font-size:22px;-webkit-text-stroke:1px ${INK};letter-spacing:1px}
.ttd-lead{font-family:'Bungee','Arial Black',sans-serif;font-size:16px;padding:2px 8px 1px;border-radius:8px;background:#ffcf33;border:2px solid ${INK};transform:rotate(-4deg)}
.ttd-tag.is-done{background:#e9ffd6}
.ttd-capw{background:none;border:0;box-shadow:none;padding:0}
.ttd-capw .s25-key{min-width:38px;height:34px;font-size:17px}
.ttd-capw--p0 .s25-key{background:#d2fbfb} .ttd-capw--p1 .s25-key{background:#ffd6ec}
.s25-pill.is-want{background:#ffcf33}
.ttd-capw.is-want .s25-key{background:#ffcf33;outline:4px solid #fff;outline-offset:1px}
.ttd-msg{white-space:normal;max-width:min(330px,34vw);text-align:center;justify-content:center;font-size:19px;line-height:1.25;padding:5px 14px 6px}
.ttd-msg.is-new{animation:s25-pop .3s ease-out}
.ttd-q{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;padding:2px 11px 1px}
.ttd-hintword{font-size:19px;padding:2px 10px 3px}
.ttd-bub{font-family:'Bungee','Arial Black',sans-serif;font-size:30px;padding:4px 16px 6px}
.ttd-rhead{display:none;align-self:center;justify-self:center;padding:2px 10px 1px;border-radius:10px;border:3px solid ${INK};font-family:'Bungee','Arial Black',sans-serif;
  font-size:17px;color:${INK};box-shadow:2px 2px 0 ${INK}}
.ttd-2p .s25-rail{width:178px;display:grid;grid-template-columns:84px 84px;column-gap:10px;row-gap:7px;align-content:center;
  background:linear-gradient(90deg,rgba(46,230,230,.22) 0 84px,transparent 84px 94px,rgba(255,95,162,.25) 94px);border-radius:18px;padding:6px 0}
.ttd-2p .s25-rail .s25-tool{min-height:60px;max-height:84px;width:auto}
.ttd-2p .ttd-rhead{display:block}
.s25-rail .s25-tool.ttd-p2key{display:none}
.ttd-2p .s25-rail .s25-tool.ttd-p2key{display:flex}
.ttd-p2check .fx-pads__cap.is-on{background:${PCOL[1]}}
.ttd-p2check .fx-pads__kick{background:${PCOL[1]}}
`;

/** Pip the elf, drawn on a canvas (cast art is DOM-free; words stay DOM). */
function drawPip(g, W, H, mood) {
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7;
  const cx = W / 2;
  const fillStroke = (fill) => { g.fillStyle = fill; g.fill(); g.stroke(); };
  // legs (striped) + curly shoes
  for (const s of [-1, 1]) {
    g.beginPath(); g.rect(cx + s * 22 - 11, 262, 22, 34); fillStroke('#ffffff');
    g.fillStyle = '#e8112d'; for (let k = 0; k < 3; k++) g.fillRect(cx + s * 22 - 8, 266 + k * 11, 16, 5);
    g.beginPath(); g.moveTo(cx + s * 22 - 16, 296); g.quadraticCurveTo(cx + s * 22 + s * 30, 318, cx + s * 22 + s * 40, 292);
    g.quadraticCurveTo(cx + s * 22 + s * 18, 300, cx + s * 22 + 16 * s, 292); g.lineTo(cx + s * 22 - 16 * s, 292); g.closePath(); fillStroke('#1f9e5a');
    g.beginPath(); g.arc(cx + s * 22 + s * 40, 290, 5, 0, 7); fillStroke('#ffcf33');
  }
  // arms (mittens)
  const up = mood === 'proud' || mood === 'cheer';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + s * 40, 210);
    if (up) g.quadraticCurveTo(cx + s * 78, 190, cx + s * 84, 150); else g.quadraticCurveTo(cx + s * 70, 235, cx + s * 66, 258);
    g.lineWidth = 22; g.strokeStyle = INK; g.stroke(); g.lineWidth = 13; g.strokeStyle = '#1f9e5a'; g.stroke();
    g.lineWidth = 7; g.strokeStyle = INK;
    g.beginPath(); g.arc(up ? cx + s * 84 : cx + s * 66, up ? 146 : 262, 13, 0, 7); fillStroke('#e8112d');
  }
  // tunic
  g.beginPath(); g.moveTo(cx - 40, 196); g.lineTo(cx + 40, 196); g.lineTo(cx + 58, 268); g.quadraticCurveTo(cx, 280, cx - 58, 268); g.closePath(); fillStroke('#e8112d');
  g.beginPath(); g.rect(cx - 50, 238, 100, 14); fillStroke(INK);
  g.beginPath(); g.rect(cx - 11, 235, 22, 20); g.lineWidth = 5; fillStroke('#ffcf33'); g.lineWidth = 7;
  // zig-zag collar
  g.beginPath(); g.moveTo(cx - 46, 194);
  for (let i = 0; i <= 6; i++) g.lineTo(cx - 46 + i * 15.3, i % 2 ? 216 : 194);
  g.lineTo(cx + 46, 188); g.lineTo(cx - 46, 188); g.closePath(); fillStroke('#2fbf6e');
  // ears
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 46, 132); g.lineTo(cx + s * 92, 112); g.lineTo(cx + s * 50, 168); g.closePath(); fillStroke('#ffc9a6'); }
  // head
  g.beginPath(); g.arc(cx, 146, 52, 0, 7); fillStroke('#ffd9bd');
  g.fillStyle = 'rgba(255,95,130,.45)'; g.beginPath(); g.arc(cx - 30, 160, 11, 0, 7); g.fill(); g.beginPath(); g.arc(cx + 30, 160, 11, 0, 7); g.fill();
  // eyes + mouth by mood
  g.fillStyle = INK; g.lineWidth = 6;
  const eye = (x, y) => {
    if (mood === 'happy' || mood === 'proud' || mood === 'cheer') { g.beginPath(); g.arc(x, y + 4, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (mood === 'sleepy') { g.beginPath(); g.moveTo(x - 8, y + 2); g.lineTo(x + 8, y + 2); g.stroke(); }
    else if (mood === 'think') { g.beginPath(); g.arc(x + 3, y - 3, 6.5, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, y + 1, 4, 0, 7); g.fill(); }
  };
  eye(cx - 20, 140); eye(cx + 20, 140);
  g.beginPath();
  if (mood === 'oops') { g.arc(cx, 174, 8, 0, 7); g.stroke(); }
  else if (mood === 'think') { g.moveTo(cx - 10, 176); g.quadraticCurveTo(cx, 170, cx + 12, 174); g.stroke(); }
  else if (mood === 'sleepy') { g.arc(cx, 174, 5, 0, 7); g.stroke(); }
  else { g.arc(cx, 164, mood === 'proud' || mood === 'cheer' ? 20 : 15, 0.15 * Math.PI, 0.85 * Math.PI); if (mood === 'proud' || mood === 'cheer') { g.closePath(); g.fillStyle = '#a5122c'; g.fill(); } g.stroke(); }
  g.lineWidth = 7;
  g.beginPath(); g.arc(cx, 152, 6, 0, 7); fillStroke('#ffb08a');      // nose
  // hat: a floppy cone curling right, with a bell pom
  g.beginPath(); g.moveTo(cx - 58, 112); g.quadraticCurveTo(cx - 30, 20, cx + 30, 26); g.quadraticCurveTo(cx + 78, 34, cx + 96, 70);
  g.quadraticCurveTo(cx + 60, 50, cx + 40, 60); g.quadraticCurveTo(cx + 54, 90, cx + 58, 112); g.closePath(); fillStroke('#1f9e5a');
  g.beginPath(); g.moveTo(cx - 62, 104); g.quadraticCurveTo(cx, 90, cx + 62, 104); g.lineTo(cx + 62, 122); g.quadraticCurveTo(cx, 108, cx - 62, 122); g.closePath(); fillStroke('#e8112d');
  g.beginPath(); g.arc(cx + 98, 74, 13, 0, 7); fillStroke('#ffcf33');
  g.beginPath(); g.moveTo(cx + 92, 78); g.lineTo(cx + 104, 78); g.lineWidth = 4; g.stroke();
}

/* ───────────────────────────── the game ───────────────────────────── */

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const ts = () => Math.max(1, (kit.settings && kit.settings.timeScale) || 1);
  const rnd = kit.rng();
  let alive = true;
  let twoP = false;

  const ORN_RAIL = (pi) => LETTERS.map((L) => ({ key: keyOf(pi, L), label: ORN[L].word, color: L === 'S' ? '#e0a800' : ORN[L].color }));
  const order = ['R', 'S', 'B', 'C'];
  const railP1 = order.map((L) => ORN_RAIL(0).find((r) => r.key === keyOf(0, L)));
  const railP2 = order.map((L) => ORN_RAIL(1).find((r) => r.key === keyOf(1, L)));
  const S = createStage25d(root, kit, {
    ...F.stageLook('xmas3'),
    label: 'Two Christmas trees side by side on the snow, a garland showing an ornament pattern between them, a gold high-five star in the middle and Pip the elf',
    rail: [...railP1, { key: 'space', label: remix ? 'LIGHTS' : 'HI-FIVE', color: '#e0a800' },
      ...(remix ? [{ key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend }] : []), ...railP2],
    scanKeys: () => (twoP ? null : ['left', 'up', 'right', 'down', 'space', 'click']),
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: remix
      ? [{ id: 'round', label: 'LIGHTS', value: 'ON' }, { id: 'p0', label: 'YOU', value: '0/8' }, { id: 'p1', label: 'PIP', value: '0/8' }]
      : [{ id: 'round', label: 'ROUND', value: '1/1' }, { id: 'p0', label: 'YOU', value: '0/8' }, { id: 'p1', label: 'PIP', value: '0/8' }],
    camera: { fov: 24, tilt: 20, target: [0, 4.5, 0], fit: [26, 14], sway: 0.2 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.holly });
  const style = S.view.ownerDocument.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);

  // rail: two color-coded columns in 2P (P1 cyan, P2 pink)
  const railEl = S.shell.querySelector('.s25-rail');
  const railBtns = [...railEl.querySelectorAll('.s25-tool')];
  const nP1 = 4, nMid = remix ? 2 : 1;
  railBtns.slice(nP1 + nMid).forEach((b) => b.classList.add('ttd-p2key'));
  const head = (txt, col, c) => { const d = S.view.ownerDocument.createElement('div'); d.className = 'ttd-rhead'; d.textContent = txt; d.style.background = col; d.style.gridColumn = c; d.style.gridRow = '1'; return d; };
  railEl.prepend(head('P1', PCOL[0], '1'), head('P2', PCOL[1], '2'));
  railBtns.forEach((b, i) => {
    if (i < nP1) { b.style.gridColumn = '1'; b.style.gridRow = String(i + 2); }
    else if (i < nP1 + nMid) { b.style.gridColumn = '1 / span 2'; b.style.gridRow = String(6 + i - nP1); }
    else { b.style.gridColumn = '2'; b.style.gridRow = String(i - nP1 - nMid + 2); }
  });
  const relabel = (idx, txt) => { const l = S.shell.querySelectorAll('.s25-count__l')[idx]; if (l) l.textContent = txt; };

  /* ── the set ── */
  F.winterBackdrop(S, { frame: 'xmas3', pines: [[-19, -10, 1.1], [-23.5, -15, 1.3], [-27, -6, 1], [-30, -19, 1.4], [19, -11, 1.15], [24, -16, 1.35], [28, -7, 1], [31, -20, 1.3], [-36, -10, 1.2], [36, -12, 1.2], [-15.5, -20, 0.9], [16, -21, 0.95]] });
  const snow = F.snowfall(S, { count: 110 });
  F.giftPile(S, { at: [-12.2, 0, -4.6], n: 3, seed: 5 });
  F.giftPile(S, { at: [12.8, 0, -5.2], n: 3, seed: 9 });
  F.candyCane(S, { at: [-12.4, 0, 2.6], h: 2.8, ry: 0.3 });
  const rug = (col) => (c, w, h) => {
    c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h);
    c.fillStyle = col; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 6, h / 2 - 6, 0, 0, 7); c.fill();
    c.lineWidth = 10; c.strokeStyle = '#ffffff'; c.setLineDash([22, 16]); c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 26, h / 2 - 24, 0, 0, 7); c.stroke();
    c.setLineDash([]); c.lineWidth = 8; c.strokeStyle = INK; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 6, h / 2 - 6, 0, 0, 7); c.stroke();
  };
  const mats = [S.mat2d(7.4, 5.2, rug(PCOL[0]), { at: [-TREE_X, 0.04, TREE_Z + 0.4], transparent: true }), S.mat2d(7.4, 5.2, rug(PCOL[1]), { at: [TREE_X, 0.04, TREE_Z + 0.4], transparent: true })];
  mats.forEach((m) => { m.renderOrder = -2; });

  // hook spots: a spiral from the bottom to the top, on the front of the tree (local to the tree group)
  const tS = TREE_H / 6;
  const TIERS = [[2.3, 2.3, 1.15], [1.85, 2.0, 2.4], [1.35, 1.8, 3.5]];
  const radAt = (y) => Math.max(0, ...TIERS.map(([r, th, y0]) => (y >= y0 && y <= y0 + th ? r * (1 - (y - y0) / th) : 0)));
  const spotCache = new Map();
  function spotsFor(n) {
    if (spotCache.has(n)) return spotCache.get(n);
    const out = [];
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : i / (n - 1);
      const y = 1.45 + k * 3.05;
      const a = -1.0 + ((i * 0.382) % 1) * 2.0;
      const r = radAt(y) + 0.1;
      out.push(V3(Math.sin(a) * r * tS, y * tS - 0.25, Math.cos(a) * r * tS + 0.15));
    }
    spotCache.set(n, out);
    return out;
  }
  const topY = 5.3 * tS + 0.5 * tS;
  const trees = [-TREE_X, TREE_X].map((x) => F.xmasTree(S, { at: [x, 0, TREE_Z], h: TREE_H, ornaments: 0, bare: true, star: false, lit: true }));
  const topAnim = [{ y: topY }, { y: topY }];
  const toppers = trees.map((tr) => { const st = F.star(S, { at: [0, topY, 0], size: 0.7, parent: tr.obj, lit: true }); st.obj.visible = false; return st; });
  // string lights wrapping the front of each tree (dense points so the wire hugs the cone)
  const lightPts = [];
  [[1.75, -1.35, 1.35], [3.0, 1.25, -1.25], [4.15, -1.1, 1.1]].forEach(([y, a0, a1]) => {
    for (let j = 0; j <= 6; j++) { const a = a0 + (a1 - a0) * (j / 6), yy = y + (j / 6) * 0.35, r = radAt(yy) + 0.06; lightPts.push([Math.sin(a) * r * tS, yy * tS, Math.cos(a) * r * tS]); }
  });
  const strings = trees.map((tr) => F.stringLights(S, { points: lightPts, sag: 0.15, count: 15, size: 1.0, parent: tr.obj, lit: true }));
  const shadows = S.blobs(6);
  shadows.set(0, -TREE_X, TREE_Z, 2.8); shadows.set(1, TREE_X, TREE_Z, 2.8); shadows.count(2); shadows.commit();

  // the two "ornament boards": little Makey boards in each player's color, 4 foil pads in arrow layout
  const boards = [-TREE_X, TREE_X].map((x, pi) => {
    const grp = S.group({ at: [x, 0, BOARD_Z] });
    grp.rotation.x = -0.3;
    const pads = Object.values(PAD);
    F.toy(S, [
      { g: S.geo.box(4.85, 2.95, 0.36, 0.3).clone(), at: [0, BOARD_Y, -0.06], color: INK },
      { g: S.geo.box(4.6, 2.7, 0.4, 0.3).clone(), at: [0, BOARD_Y, 0], color: PCOL[pi] },
      ...pads.map(([px, py]) => ({ g: new T.CylinderGeometry(0.56, 0.56, 0.14, 22), at: [px, BOARD_Y + py, 0.2], rot: [Math.PI / 2, 0, 0], color: INK })),
      ...pads.map(([px, py]) => ({ g: new T.CylinderGeometry(0.49, 0.49, 0.14, 22), at: [px, BOARD_Y + py, 0.25], rot: [Math.PI / 2, 0, 0], color: '#e8eef8' })),
      { g: new T.CylinderGeometry(0.16, 0.2, 0.5, 8), at: [-1.6, 0.0, -0.3], color: INK },
      { g: new T.CylinderGeometry(0.16, 0.2, 0.5, 8), at: [1.6, 0.0, -0.3], color: INK },
    ], { parent: grp });
    return grp;
  });
  const padWorld = (pi, L, out = V3(0, 0, 0)) => { const [px, py] = PAD[PAD_OF[L]]; return boards[pi].localToWorld(out.set(px, BOARD_Y + py, 0.62)); };
  boards.forEach((b) => b.updateMatrixWorld(true));

  // HIGH-FIVE star pad, shared, in the middle
  F.toy(S, [
    { g: new T.CylinderGeometry(0.95, 1.15, 0.8, 18), at: [0, 0.4, 0], color: '#ffffff' },
    { g: new T.CylinderGeometry(0.98, 0.98, 0.2, 18), at: [0, 0.55, 0], color: F.HOLIDAY.berry },
    { g: new T.CylinderGeometry(0.3, 0.4, 0.9, 10), at: [0, 1.1, 0], color: F.HOLIDAY.goldDeep },
  ], { at: [0, 0, 3.4] });
  const hiStar = F.star(S, { at: [0, 2.35, 3.4], size: 1.05, lit: true });
  shadows.set(2, 0, 3.4, 1.3); shadows.count(3); shadows.commit();

  // garland rope between and above the trees
  const GX = 4.5, GY = 9.75, GZ = -2.6, GSAG = 0.75;
  const ropeY = (x) => GY - GSAG * (1 - (x / GX) * (x / GX));
  {
    const pts = []; for (let x = -5.4; x <= 5.41; x += 0.45) pts.push(V3(x, ropeY(x), GZ));
    const curve = new T.CatmullRomCurve3(pts);
    const rope = F.toy(S, [
      { g: new T.TubeGeometry(curve, 60, 0.12, 6, false), color: F.HOLIDAY.holly },
      { g: new T.SphereGeometry(0.28, 10, 8), at: [-5.45, ropeY(-5.45), GZ], color: F.HOLIDAY.berry },
      { g: new T.SphereGeometry(0.28, 10, 8), at: [5.45, ropeY(5.45), GZ], color: F.HOLIDAY.berry },
      { g: new T.ConeGeometry(0.3, 0.6, 8), at: [-5.75, ropeY(-5.45), GZ], rot: [0, 0, Math.PI / 2], color: F.HOLIDAY.berry },
      { g: new T.ConeGeometry(0.3, 0.6, 8), at: [-5.15, ropeY(-5.45), GZ], rot: [0, 0, -Math.PI / 2], color: F.HOLIDAY.berry },
      { g: new T.ConeGeometry(0.3, 0.6, 8), at: [5.15, ropeY(5.45), GZ], rot: [0, 0, Math.PI / 2], color: F.HOLIDAY.berry },
      { g: new T.ConeGeometry(0.3, 0.6, 8), at: [5.75, ropeY(5.45), GZ], rot: [0, 0, -Math.PI / 2], color: F.HOLIDAY.berry },
    ]);
    void rope;
  }
  const slotPos = (i, n, out = V3(0, 0, 0)) => { const x = n === 1 ? 0 : -GX + (2 * GX * i) / (n - 1); return out.set(x, ropeY(x) - 0.62, GZ); };

  /* ── ornament meshes: 4 instanced shapes shared by everything (+ snowballs) ── */
  const vc = new T.MeshToonMaterial({ vertexColors: true, gradientMap: S.mat('#ffffff').gradientMap, side: T.DoubleSide });
  const starShape = (() => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.23 : 0.52, a = Math.PI / 2 + (i * Math.PI) / 5; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return sh; })();
  const caneGeo = (() => {
    const pts = []; for (let i = 0; i <= 5; i++) pts.push(V3(0, -0.5 + (i / 5) * 0.66, 0));
    for (let i = 1; i <= 9; i++) { const a = Math.PI - (i / 9) * (Math.PI + 0.5); pts.push(V3(0.19 + Math.cos(a) * 0.19, 0.16 + Math.sin(a) * 0.19, 0)); }
    const curve = new T.CatmullRomCurve3(pts);
    const ts_ = 40, rs = 8, g = new T.TubeGeometry(curve, ts_, 0.12, rs, false);
    const col = new Float32Array(g.attributes.position.count * 3), c1 = new T.Color(ORN.C.color), c2 = new T.Color('#ffffff');
    for (let i = 0; i <= ts_; i++) for (let j = 0; j <= rs; j++) { const v = i * (rs + 1) + j, c = Math.floor(i / 3.6 + j / rs) % 2 ? c2 : c1; col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    return F.mergeParts(S, [{ g }, { g: new T.SphereGeometry(0.12, 8, 6), at: [0, -0.5, 0], color: ORN.C.color }, { g: new T.SphereGeometry(0.12, 8, 6), at: [pts[pts.length - 1].x, pts[pts.length - 1].y, 0], color: '#ffffff' }]);
  })();
  const GEO = {
    R: F.mergeParts(S, [
      { g: new T.SphereGeometry(0.42, 18, 12), color: ORN.R.color },
      { g: new T.TorusGeometry(0.42, 0.045, 6, 28), rot: [Math.PI / 2, 0, 0], color: '#ffcf33' },
      { g: new T.CylinderGeometry(0.12, 0.14, 0.16, 10), at: [0, 0.44, 0], color: '#ffcf33' },
      { g: new T.TorusGeometry(0.08, 0.03, 6, 12), at: [0, 0.56, 0], color: '#ffcf33' },
      { g: new T.SphereGeometry(0.09, 8, 6), at: [-0.17, 0.17, 0.33], color: '#ffffff' },
    ]),
    S: F.mergeParts(S, [
      { g: new T.ExtrudeGeometry(starShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 }).translate(0, 0, -0.08), color: ORN.S.color },
      { g: new T.SphereGeometry(0.11, 8, 6), at: [0, 0, 0.16], color: '#fff3b0' },
    ]),
    B: F.mergeParts(S, [
      { g: new T.LatheGeometry([V3(0, -0.34, 0), V3(0.44, -0.34, 0), V3(0.4, -0.24, 0), V3(0.29, -0.08, 0), V3(0.24, 0.14, 0), V3(0.2, 0.3, 0), V3(0.1, 0.38, 0), V3(0, 0.4, 0)], 18), color: ORN.B.color },
      { g: new T.TorusGeometry(0.42, 0.05, 6, 24), at: [0, -0.32, 0], rot: [Math.PI / 2, 0, 0], color: '#ffcf33' },
      { g: new T.SphereGeometry(0.11, 8, 6), at: [0, -0.42, 0], color: '#ffcf33' },
      { g: new T.TorusGeometry(0.08, 0.03, 6, 12), at: [0, 0.46, 0], color: '#ffcf33' },
      { g: new T.SphereGeometry(0.07, 8, 6), at: [-0.14, 0.12, 0.2], color: '#cfe2ff' },
    ]),
    C: caneGeo,
  };
  const MAXI = 110;
  const INST = {};
  for (const L of LETTERS) INST[L] = S.instanced(GEO[L], vc, MAXI, { colors: true });
  const snowInst = S.instanced(S.geo.sphere(1, 14), S.mat('#ffffff'), 20, {});
  const glow = F.glowPoints(S, 80, { size: 1.5 });
  const cnt = { R: 0, S: 0, B: 0, C: 0 };
  const WHITE = '#ffffff';
  function put(L, x, y, z, s, sy = s, ry = 0, rz = 0, col = WHITE) { const k = cnt[L]++; if (k < MAXI) INST[L].set(k, x, y, z, s, sy, s, ry, col, 0, rz); }
  let gN = 0;
  const addGlow = (p, col, k) => { if (gN < 80) glow.set(gN++, p.x, p.y, p.z, col, k); };

  /* ── state ── */
  const G = { phase: 'intro', li: 0, round: 0, completed: false, levelStars: [], lights: 'ON', chase: false, twinkle: false, presses: 0, lastPraise: -9 };
  let R = { n: 8, pattern: '', kind: 'guide', active: false, free: false, revealed: 0, covered: false, peekUntil: 0, prefill: 0, finishers: [], hintWalk: -1, hintUnit: false, roundsN: 1 };
  const mkP = (i) => ({ i, kind: i === 0 ? 'human' : 'pip', hooks: [], filled: 0, done: false, misses: 0, peeks: 0, lvMisses: 0, streak: 0, wins: 0, lvWins: 0, wig: 0, ghost: null, timer: 0, mistakeAt: -1, mistakeDone: false, speed: 1.8 });
  const P = [mkP(0), mkP(1)];
  const flyers = [];     // wrong ornaments bouncing back to the board, and shaken-off ornaments
  const isOn = (pl) => pl.kind !== 'off';

  /* ── Pip ── */
  const pip = S.sprite({ draw: drawPip, w: 256, h2: 320, height: 3.3, at: [11.1, 0, 0.9], mood: 'happy' });
  S.blob(pip.obj, { r: 0.9 });
  const setPipH = (h) => { pip.base.y = h; pip.base.x = h * 256 / 320; };
  const pipBubble = S.pin('?', () => V3(pip.obj.position.x - 0.4, 3.7, pip.obj.position.z), { cls: 's25-bubble ttd-bub', anchor: 'bottom' });
  pipBubble.show(false);

  /* ── DOM labels ── */
  const capPins = [0, 1].map((pi) => LETTERS.map((L) => {
    const side = PAD_OF[L];
    const off = side === 'left' ? [-36, 20] : side === 'right' ? [36, 20] : side === 'up' ? [40, -2] : [40, 2];
    return S.pin(`<span class="s25-key">${S.keycap(keyOf(pi, L))}</span>`, () => padWorld(pi, L), { html: true, cls: `ttd-capw ttd-capw--p${pi}`, anchor: 'center', offset: off });
  }));
  const tagPins = [0, 1].map((pi) => S.pin('', () => V3(pi ? 9.0 : -9.0, pi ? 5.0 : 4.6, TREE_Z), { html: true, cls: `ttd-tag ttd-tag--p${pi}`, anchor: pi ? 'bottom-left' : 'bottom-right' }));
  const hiPin = F.keyPin(S, 'space', remix ? 'LIGHTS' : 'HI-FIVE', V3(0, 3.75, 3.4), { anchor: 'bottom' });
  const gTitle = S.pin('', V3(0, 7.75, GZ), { cls: 's25-pill s25-pill--ink', anchor: 'center' });
  gTitle.show(false);
  const qPins = Array.from({ length: 16 }, (_, i) => S.pin('?', () => slotPos(i, R.n || 8), { cls: 's25-pill s25-pill--ink ttd-q', anchor: 'center' }));
  qPins.forEach((p) => p.show(false));
  const hintPill = S.pin('', V3(0, 0, 0), { cls: 's25-pill ttd-hintword', anchor: 'top' });
  // in-stage message bubble (between the trees, under the garland): instructions and sound captions live here so they
  // never cover a board or its keycaps, at any viewport size
  const msgPin = S.pin('', V3(0, 6.3, 0), { cls: 's25-pill s25-pill--read ttd-msg', anchor: 'center' });
  msgPin.show(false);
  let msgTok = 0;
  function msg(text, ms = 3200) {
    const my = ++msgTok;
    msgPin.set(text); msgPin.show(true);
    msgPin.inner.classList.remove('is-new'); void msgPin.inner.offsetWidth; msgPin.inner.classList.add('is-new');
    kit.after(ms).then(() => { if (alive && my === msgTok) msgPin.show(false); });
  }
  hintPill.show(false);


  function setTags() {
    const lead = R.active && !R.free && isOn(P[1]) && P[0].filled !== P[1].filled ? (P[0].filled > P[1].filled ? 0 : 1) : -1;
    for (const pl of P) {
      const who = pl.i === 0 ? (twoP ? 'P1' : 'YOU') : twoP ? 'P2' : 'PIP';
      const wins = remix || !pl.lvWins ? '' : `<span class="ttd-wins">${'★'.repeat(pl.lvWins)}</span>`;
      const ld = lead === pl.i && !pl.done ? '<span class="ttd-lead">LEAD!</span>' : '';
      const line2 = (wins + ld).trim() ? `<span class="ttd-row">${wins}${ld}</span>` : '';
      const show = pl.kind === 'off' ? `<span class="ttd-row"><span class="ttd-who">${who}</span> Zzz…</span>` : `<span class="ttd-row"><span class="ttd-who">${who}</span> ${pl.done ? 'DONE!' : pl.filled + '/' + R.n}</span>${line2}`;
      tagPins[pl.i].set(show, true);
      tagPins[pl.i].inner.classList.toggle('is-done', pl.done);
      S.hud.set('p' + pl.i, pl.kind === 'off' ? 'Zzz' : `${pl.filled}/${R.n}`);
    }
    capPins[1].forEach((p) => p.show(P[1].kind === 'human'));
  }

  /* ── ornament actions ── */
  const hookWorld = (pi, i, out = V3(0, 0, 0)) => trees[pi].obj.localToWorld(out.copy(spotsFor(R.n)[i] || spotsFor(R.n)[0]));
  const nowT = () => S.time;

  function placeOrn(pl, L, opts = {}) {
    const idx = pl.filled;
    const from = opts.from || padWorld(pl.i, L);
    pl.hooks[idx] = { L, t0: nowT(), from: from.clone(), land: nowT() + (S.reducedMotion ? 0.12 : 0.3) };
    pl.filled++;
    pl.ghost = null;
    if (!opts.silent) {
      sfx.note(60 + NOTE[idx % 8] + (idx >= 8 ? 12 : 0), 0.25, 'triangle', 0.16);
      sfx.note(84 + NOTE[idx % 8], 0.12, 'sine', 0.05, 0.02);
      const pi = pl.i;
      kit.after(S.reducedMotion ? 100 : 280).then(() => {
        if (!alive) return;
        const p = hookWorld(pi, idx);
        S.burst(p, { count: 10, colors: [ORN[L].color, ...F.GOLD_BURST], up: 3, speed: 2.5, size: 0.6, life: 0.6 });
      });
      S.hud.flash('p' + pl.i);
    }
    setTags();
  }
  function wrongOrn(pl, L, want, key) {
    pl.misses++; pl.lvMisses++; pl.streak = 0;
    pl.wig = 0.7;
    const to = hookWorld(pl.i, pl.filled);
    flyers.push({ kind: 'bounce', L, from: padWorld(pl.i, L), to, t0: nowT(), dur: 0.7 });
    pl.ghost = { L: want, until: nowT() + 1.0 };
    if (key) S.notYet(key, { right: keyOf(pl.i, want), shout: false });
    else sfx.sweep(520, 190, 0.28, 'sine', 0.1);
    sfx.sweep(300, 640, 0.18, 'triangle', 0.06, 0.12);    // the "boing" of the tree shaking it back
    msg(`${pl.i === 0 ? (twoP ? 'P1: ' : '') : twoP ? 'P2: ' : 'Pip: '}The tree wants a ${ORN[want].name} there`);
    if (pl.kind === 'pip') { pip.setMood('oops'); kit.after(900).then(() => alive && pip.setMood(R.kind === 'next' ? 'think' : 'happy')); }
  }

  function attempt(pi, L, key) {
    const pl = P[pi];
    if (!R.active || pl.done || pl.kind !== 'human') return;
    G.presses++;
    const want = R.free ? L : R.pattern[pl.filled];
    if (R.kind === 'guide' && L !== want) {          // level 1: nothing is ever "wrong", the right key just glows
      S.notYet(key, { right: keyOf(pi, want), pos: hookWorld(pi, pl.filled), shout: 'TRY ' + ORN[want].word + '!' });
      pl.wig = 0.5;
      pl.ghost = { L: want, until: nowT() + 1.0 };
      return;
    }
    if (L !== want) { wrongOrn(pl, L, want, key); setTags(); return; }
    placeOrn(pl, L);
    pl.streak++;
    const top = trees[pi].top;
    if (pl.streak >= 3 && pl.streak % 3 === 0 && !R.free) {
      S.shout(`x${pl.streak} COMBO!`, top.clone().add(V3(0, 0.6, 0)), { color: pi ? PCOL[1] : PCOL[0], size: 40 });
      F.playJingle(sfx, 'twinkle', { gain: 0.08 });
    } else if (nowT() - G.lastPraise > 3 && pl.filled > 1 && pl.filled < R.n) {
      G.lastPraise = nowT();
      S.shout(['NICE!', 'YES!', 'ZING!', 'SPARKLY!', 'SO FESTIVE!'][Math.floor(rnd() * 5)], hookWorld(pi, pl.filled - 1).add(V3(0, 1, 0)), { color: '#ffffff', size: 36 });
    }
    if (R.kind === 'guide' && P[1].kind === 'pip') P[1].timer = 0.55;     // Pip copies you in practice
    if (pl.filled >= R.n) finishTree(pl);
    guideGlow();
  }

  function finishTree(pl) {
    if (pl.done) return;
    pl.done = true;
    R.finishers.push(pl.i);
    const first = R.finishers.length === 1;
    const tr = trees[pl.i];
    const other = P[1 - pl.i];
    if (R.kind === 'guide' || R.free || !isOn(other)) {
      dropTopper(pl.i);
      S.shout('TREE DONE!', tr.top, { color: F.HOLIDAY.gold, size: 48 });
      sfx.win();
    } else if (first) {
      dropTopper(pl.i);
      pl.wins++; pl.lvWins++;
      S.shout('ROUND!', tr.top, { color: F.HOLIDAY.gold, size: 54 });
      S.bump(3);
      sfx.win();
      if (!other.done) kit.after(500).then(() => alive && R.active && !other.done && S.shout('KEEP GOING!', trees[other.i].top, { color: '#ffffff', size: 36 }));
      if (pl.kind === 'pip') { pip.setMood('proud'); pip.hop(0.7, 400); msg('Pip wins this round! Finish your tree.'); }
      else if (other.kind === 'pip') { pip.setMood('oops'); }
    } else {
      S.shout('DONE!', tr.top, { color: '#ffffff', size: 40 });
      F.playJingle(sfx, 'open', { gain: 0.1 });
    }
    if (pl.i === 0 && remix && !G.completed) { G.completed = true; ctx.progress(1, 'a tree trimmed'); ctx.complete({ stars: 3, score: R.n, data: { remix: true } }); }
    setTags();
    if (P.every((p) => !isOn(p) || p.done)) endRound();
  }
  function dropTopper(pi) {
    const st = toppers[pi];
    st.obj.visible = true;
    const o = topAnim[pi];
    o.y = topY + (S.reducedMotion ? 0 : 4);
    kit.tween(o, { y: topY }, S.reducedMotion ? 10 : 420, 'out').then(() => {
      if (!alive) return;
      S.burst(trees[pi].top, { count: 34, colors: F.GOLD_BURST, up: 5, speed: 4, size: 0.9 });
      F.playJingle(sfx, 'twinkle', { gain: 0.1 });
    });
  }

  /* ── garland + hints in the world ── */
  function guideGlow() {
    for (const k of [...meta.controls.slice(0, 4), ...meta.p2Controls]) S.rail.glow(k, false);
    capPins.forEach((row) => row.forEach((p) => p.inner.classList.remove('is-want')));
    if (!R.active || R.kind !== 'guide') return;
    for (const pl of P) if (pl.kind === 'human' && !pl.done) {
      const L = R.pattern[pl.filled];
      S.rail.glow(keyOf(pl.i, L), true);
      capPins[pl.i][LETTERS.indexOf(L)].inner.classList.add('is-want');
    }
  }
  function cover(on) {
    R.covered = on;
    if (on) { sfx.noise(0.4, { filter: 2600, gain: 0.1 }); for (let i = 0; i < R.n; i++) S.burst(slotPos(i, R.n), { count: 4, colors: F.SNOW_BURST, up: 2, speed: 1.5, size: 0.7 }); msg('[whoosh] Snow covers the garland! Trim from memory.'); }
  }
  function peek() {
    if (!R.active || R.kind !== 'memory') return false;
    if (!R.covered) { msg('The garland is still showing. Look!'); return true; }
    P[0].peeks++; if (twoP) P[1].peeks++;
    R.covered = false; sfx.sweep(900, 1400, 0.2, 'triangle', 0.08);
    msg('Peek! The snow melts for 2 seconds.');
    const my = R.id;
    kit.after(2000).then(() => { if (alive && R.id === my && R.active) cover(true); });
    return true;
  }
  let hints = null;
  function onHint() {
    if (!R.active) return;
    if (R.kind === 'memory') { peek(); return; }
    if (R.free) { msg('Any ornament key adds that ornament!'); return; }
    const pl = P[0];
    if (R.kind === 'guide') {
      for (const p of P) if (p.kind === 'human' && !p.done) { p.ghost = { L: R.pattern[p.filled], until: nowT() + 2 }; S.rail.flash(keyOf(p.i, R.pattern[p.filled])); }
      msg('Press the key that glows!');
      return;
    }
    if (!hints) return;
    hints.next();
    const step = hints.used;
    if (step === 1) { R.hintWalk = nowT(); sfx.blip(); }
    else if (step === 2) { R.hintUnit = true; R.hintWalk = -1; }
    else {
      for (const p of P) if (p.kind === 'human' && !p.done) {
        const L = R.pattern[p.filled];
        p.ghost = { L, until: nowT() + 2.2 };
        S.rail.glow(keyOf(p.i, L), true);
        capPins[p.i][LETTERS.indexOf(L)].inner.classList.add('is-want');
        kit.after(2200).then(() => { if (!alive) return; S.rail.glow(keyOf(p.i, L), false); capPins[p.i][LETTERS.indexOf(L)].inner.classList.remove('is-want'); });
      }
    }
  }

  /* ── rounds ── */
  let roundDone = null, hiDone = null;
  function clearTrees(fall = false) {
    for (const pl of P) {
      pl.hooks.forEach((h, i) => {
        if (!h) return;
        const p = hookWorld(pl.i, i);
        flyers.push(fall
          ? { kind: 'fall', L: h.L, p: p.clone(), v: V3((Math.random() - 0.5) * 5, 3 + Math.random() * 3, 1.5 + Math.random() * 2), t0: nowT(), dur: 1.6 }
          : { kind: 'pop', L: h.L, p: p.clone(), t0: nowT() + i * 0.03, dur: 0.3 });
      });
      pl.hooks = []; pl.filled = 0; pl.done = false; pl.ghost = null;
      toppers[pl.i].obj.visible = false;
    }
  }
  /** Runs one round; resolves when every active tree is full (or the round is aborted by a BEND change). */
  async function playRound(cfg) {
    const my = (R.id || 0) + 1;
    clearTrees(!!cfg.shake);
    R = { id: my, n: cfg.pattern.length, pattern: cfg.pattern, kind: cfg.kind, free: !!cfg.free, prefill: cfg.prefill || 0, active: false, revealed: 0, covered: false,
      finishers: [], hintWalk: -1, hintUnit: false, startT: nowT(), first: !!cfg.first, roundsN: cfg.roundsN || 1 };
    for (const pl of P) { pl.streak = 0; pl.filled = 0; pl.hooks = new Array(R.n).fill(null); pl.done = false; pl.misses = 0; }
    const pp = P[1];
    if (pp.kind === 'pip') {
      pp.speed = cfg.pipSpeed || 1.8;
      pp.timer = pp.speed * 1.2;
      pp.mistakeDone = R.kind === 'guide' || R.free;
      pp.mistakeAt = R.prefill + 1 + Math.floor(rnd() * Math.max(1, R.n - R.prefill - 2));
      pip.setMood(R.kind === 'next' ? 'think' : 'happy');
    }
    hints = kit.hint(R.kind === 'guide' ? ['Look at the garland: which ornament glows?', 'Find that ornament on your board.', 'Press the key that glows!']
      : R.kind === 'memory' ? ['Press F to peek at the garland for 2 seconds.']
      : R.free ? [] : ['Say the garland out loud: ' + [...R.pattern.slice(0, 4)].map((c) => ORN[c].word.toLowerCase()).join(', ') + '…', 'Find the part that repeats.', 'Look at your tree: a ghost shows the next one.']);
    gTitle.set(R.free ? 'YOUR GARLAND: DECORATE ANYTHING!' : { guide: 'COPY ONE AT A TIME', copy: 'COPY THE GARLAND!', next: 'WHAT COMES NEXT?', memory: 'REMEMBER IT!' }[R.kind]);
    G.titleOn = true;
    setTags();
    G.phase = 'reveal';
    G.chase = false;
    if (!R.free) {
      for (let i = 0; i < R.n; i++) {
        if (R.kind === 'guide') break;
        R.revealed = i + 1;
        sfx.note(72 + NOTE[i % 8], 0.08, 'triangle', 0.08);
        await kit.after(110);
        if (!alive || R.id !== my) return 'abort';
      }
      if (R.kind === 'guide') R.revealed = 0;
      for (let i = 0; i < R.prefill; i++) {
        for (const pl of P) if (isOn(pl)) placeOrn(pl, R.pattern[i], { silent: i > 0 });
        await kit.after(180);
        if (!alive || R.id !== my) return 'abort';
      }
    }
    if (R.kind !== 'guide' && !R.free) {
      S.shout('GO!', V3(0, 7.2, 0), { color: F.HOLIDAY.berry, size: 58 });
      sfx.chord([60, 64, 67], 0.4);
      sfx.say('Go!');
    } else if (!R.free) { msg('Press the key that glows!'); }
    R.active = true; R.startT = nowT();
    G.phase = 'race';
    if (!remix) S.rail.off('space', true);     // SPACE has no job mid-race: grey it so it doesn't look broken
    guideGlow();
    if (R.kind === 'memory') kit.after(cfg.showMs || 4000).then(() => { if (alive && R.id === my && R.active) cover(true); });
    return new Promise((res) => { roundDone = res; });
  }
  async function endRound() {
    if (!R.active) return;
    R.active = false;
    R.covered = false;
    G.phase = 'roundEnd';
    S.rail.off('space', false);
    guideGlow();
    G.chase = true;
    if (P[1].kind === 'pip') pip.setMood(R.finishers[0] === 1 ? 'proud' : 'cheer');
    F.playJingle(sfx, 'bells', { gain: 0.08 });
    S.burst(trees[0].top, { count: 20, colors: F.XMAS_BURST, up: 5 });
    if (isOn(P[1])) S.burst(trees[1].top, { count: 20, colors: F.XMAS_BURST, up: 5 });
    const done = roundDone; roundDone = null;
    await kit.after(1500);
    if (done) done('done');
  }
  function highFive(line) {
    G.phase = 'ready';
    S.rail.off('space', false);
    S.rail.glow('space', true);
    hiPin.inner.classList.add('is-want');
    msg(line || 'High-five! Both slap the SPACE star to start.');
    return new Promise((res) => { hiDone = res; });
  }
  function doHighFive() {
    S.rail.glow('space', false);
    sfx.drum('clap'); sfx.say('Up high!');
    S.shout('UP HIGH!', V3(0, 5.6, 3.4), { color: F.HOLIDAY.gold, size: 52 });
    S.burst(V3(0, 2.4, 3.4), { count: 30, colors: [...F.GOLD_BURST, PCOL[0], PCOL[1]], up: 6, speed: 5 });
    S.bump(3);
    popStar();
    if (P[1].kind === 'pip') pip.hop(0.6, 360);
    G.chase = false;
    const r = hiDone; hiDone = null;
    if (r) r();
  }
  const starPop = { k: 0 };
  function popStar() { starPop.k = 1; }

  /* ── levels (PLAY) ── */
  const pipLine = () => (twoP ? '' : ' Beat Pip the elf!');
  const LEVEL_LINES = [
    () => ['The garland lights one ornament at a time.', 'Press the key that glows on your board!'],
    () => ['Copy the whole garland onto your tree.', 'First full tree wins the round!' + pipLine()],
    () => ['Your tree has 4 ornaments already.', 'What comes next? Finish the pattern!'],
    () => ['Look hard: snow will cover the garland!', 'Trim it from memory. F peeks (2 s).'],
  ];
  async function runLevel(li) {
    G.li = li;
    const L = LEVELS[li];
    if (kit.hud.level) kit.hud.level(li + 1, LEVELS.length);
    for (const pl of P) { pl.lvMisses = 0; pl.lvWins = 0; pl.peeks = 0; }
    G.phase = 'card';
    R.n = L.kind === 'memory' ? 6 : 8;
    setTags();
    await S.card({ kicker: `LEVEL ${li + 1} OF ${LEVELS.length}`, title: L.name, lines: LEVEL_LINES[li](), keys: [{ key: 'space', label: 'GO', primary: true }] });
    if (!alive) return;
    const pats = roundsFor(li, rnd);
    for (let r = 0; r < L.rounds; r++) {
      G.round = r;
      S.hud.set('round', `${r + 1}/${L.rounds}`); S.hud.flash('round');
      await highFive(r === 0 ? 'First, high-five! Slap the SPACE star together.' : 'High-five to start the next round!');
      if (!alive) return;
      await playRound({ pattern: pats[r], kind: L.kind, prefill: L.prefill, pipSpeed: L.pip, showMs: L.showMs, first: r === 0, roundsN: L.rounds });
      if (!alive) return;
    }
    // stars: per player kit.rate(misses (+ peeks in L4), 1, 4); 2P → the better of the two
    const starsOf = (pl) => (L.kind === 'guide' ? 3 : kit.rate(pl.lvMisses + (L.kind === 'memory' ? pl.peeks : 0), 1, 4));
    const s0 = starsOf(P[0]), s1 = twoP ? starsOf(P[1]) : 0;
    const best = twoP ? Math.max(s0, s1) : s0;
    G.levelStars.push(best);
    ctx.progress((li + 1) / LEVELS.length, `level ${li + 1} done`);
    G.phase = 'card';
    const st = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
    const lines = L.kind === 'guide'
      ? ['Every ornament found its hook!', 'Next: a real race. Ready?']
      : twoP
        ? [`P1 ${st(s0)}   P2 ${st(s1)}`, `Rounds won: P1 ${P[0].lvWins} · P2 ${P[1].lvWins}`]
        : [`Rounds won: YOU ${P[0].lvWins} · PIP ${P[1].lvWins}`, s0 === 3 ? 'Super careful trimming!' : 'Fewer bounced ornaments = more stars.'];
    await S.card({ kicker: `LEVEL ${li + 1} DONE`, title: P[0].lvWins >= P[1].lvWins || twoP ? 'Trim Champ!' : 'Nice Tree!', stars: [best, 3], lines,
      keys: [{ key: 'space', label: li + 1 < LEVELS.length ? 'NEXT' : 'FINISH', primary: true }] });
  }
  async function finale() {
    G.phase = 'finale';
    G.chase = true;
    for (let i = 0; i < 2; i++) dropTopper(i);
    F.playJingle(sfx, 'bells');
    pip.setMood('cheer'); pip.hop(0.9, 420);
    for (let i = 0; i < 5 && alive; i++) {
      S.burst(trees[i % 2].top.add(V3(0, 0.5, 0)), { count: 36, colors: i % 2 ? F.XMAS_BURST : F.GOLD_BURST, up: 7, speed: 5, size: 1 });
      S.burst(V3(0, 10, GZ), { count: 18, colors: F.BULBS, up: 3, speed: 4 });
      await kit.after(380);
    }
    if (!alive || G.completed) return;
    const stars = Math.max(1, Math.round(G.levelStars.reduce((a, b) => a + b, 0) / Math.max(1, G.levelStars.length)));
    G.phase = 'card';
    await S.card({ kicker: 'MERRY MAKEY!', title: 'Tree Trim Stars', stars: [stars, 3],
      lines: [twoP ? `Rounds won: P1 ${P[0].wins} · P2 ${P[1].wins}` : `Rounds won: YOU ${P[0].wins} · PIP ${P[1].wins}`, { text: 'Copy, continue, remember: that is pattern power!', small: true }],
      keys: [{ key: 'space', label: 'DONE', primary: true }] });
    finish(stars);
  }
  function finish(stars) {
    if (G.completed) return;
    G.completed = true; G.phase = 'done';
    ctx.complete({ stars, score: P[0].wins * 100 + P[0].filled, data: { twoP, levelStars: G.levelStars } });
  }

  /* ── BEND (remix): Decorate Anything ── */
  let bend = null, toyRestart = false, pendingRestart = false;
  const RIVAL_SPEED = { SLEEPY: 3.0, NORMAL: 1.9, ZIPPY: 1.1 };
  if (remix) {
    const restart = () => { pendingRestart = true; };
    bend = F.bendPanel(S, kit, [
      { id: 'hooks', label: 'HOOKS', values: { min: 4, max: 16, step: 1 }, value: 8, onChange: restart },
      { id: 'rival', label: 'RIVAL', values: ['OFF', 'SLEEPY', 'NORMAL', 'ZIPPY', 'FRIEND'], value: 'OFF', onChange: restart, format: (v) => (v === 'FRIEND' ? 'P2 W A S D' : v === 'OFF' ? 'OFF' : 'PIP ' + v) },
      { id: 'pattern', label: 'PATTERN', values: ['COPY', 'NEXT', 'MEMORY', 'SURPRISE'], value: 'COPY', onChange: restart },
      { id: 'bouncy', label: 'BOUNCY', values: [false, true], value: false },
      { id: 'shake', label: 'SHAKE TREE', values: ['—', 'SHAKE!'], value: '—', onChange: (v) => { if (v === 'SHAKE!') { bend.set('shake', '—'); shake(); } } },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.set('reset', '—'); bend.reset(); restart(); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'right',
      onClose: () => { if (pendingRestart) { pendingRestart = false; toyRestart = true; } } });
  }
  function shake() {
    sfx.noise(0.35, { filter: 1600, gain: 0.12 }); sfx.sweep(700, 200, 0.4, 'triangle', 0.1);
    for (const pl of P) pl.wig = 0.7;
    S.shout('SHAKE!', V3(0, 7, 0), { color: F.HOLIDAY.berry, size: 50 });
    toyRestart = 'shake';
  }
  function applyRival() {
    const rv = bend.get('rival');
    twoP = rv === 'FRIEND';
    S.shell.classList.toggle('ttd-2p', twoP);
    P[1].kind = rv === 'OFF' ? 'off' : twoP ? 'human' : 'pip';
    pip.obj.visible = true;
    pip.setMood(rv === 'OFF' ? 'sleepy' : 'happy');
    relabel(2, twoP ? 'P2' : 'PIP'); relabel(1, twoP ? 'P1' : 'YOU');
    setPipH(twoP ? 2.9 : 3.3);
  }
  let firstL = null;
  async function toyLoop() {
    while (alive) {
      applyRival();
      const n = bend.get('hooks');
      const rv = bend.get('rival');
      let pat = bend.get('pattern');
      if (pat === 'SURPRISE') pat = ['COPY', 'NEXT', 'MEMORY'][Math.floor(rnd() * 3)];
      const free = rv === 'OFF';
      const kind = free ? 'copy' : { COPY: 'copy', NEXT: 'next', MEMORY: 'memory' }[pat];
      const shakeIt = toyRestart === 'shake';
      toyRestart = false;
      const round = playRound({ pattern: free ? 'R'.repeat(n) : remixPattern(n, rnd), free, kind, prefill: kind === 'next' ? Math.floor(n / 2) : 0, pipSpeed: RIVAL_SPEED[rv] || 1.9, showMs: 4000, shake: shakeIt });
      if (firstL && free && R.active) attempt(0, firstL, keyOf(0, firstL));     // the key that asked for a new tree is its first ornament
      firstL = null;
      const res = await Promise.race([
        round,
        new Promise((res2) => { const off = S.onFrame(() => { if (toyRestart || !alive) { off(); res2('abort'); } }); }),
      ]);
      if (!alive) return;
      if (res === 'abort') { R.active = false; roundDone = null; continue; }
      // a finished tree: lights show, then wait for a key (or a BEND change) and start fresh
      msg('Press any ornament key for a new tree!');
      G.phase = 'toyDone';
      await new Promise((res2) => { const off = S.onFrame(() => { if (toyRestart || !alive || G.toyNext) { off(); res2(); } }); });
      firstL = G.toyNext || null;
      G.toyNext = false;
      if (!toyRestart) toyRestart = 'shake';
    }
  }
  function cycleLights() {
    const seq = ['OFF', 'ON', 'CHASE', 'TWINKLE'];
    G.lights = seq[(seq.indexOf(G.lights) + 1) % seq.length];
    const on = G.lights !== 'OFF';
    for (const s of strings) s.setAll(on);
    for (const tr of trees) tr.obj.children.forEach((c) => { if (c.isMesh && c.material && c.material.map && c.renderOrder === -1) c.visible = on; });
    G.chase = G.lights === 'CHASE'; G.twinkle = G.lights === 'TWINKLE';
    S.hud.set('round', G.lights); S.hud.flash('round');
    if (on) { F.playJingle(sfx, 'twinkle'); S.burst(V3(0, 2.4, 3.4), { count: 16, colors: F.BULBS, up: 4 }); } else F.playJingle(sfx, 'off');
    popStar();
  }

  /* ── input ── */
  let spaceNagT = -99;
  const ok = () => alive && !S.cardOpen && !(bend && bend.busy);
  const offs = [
    keys.on(['left', 'up', 'right', 'down', 'w', 'a', 's', 'd'], (k) => {
      if (!ok()) return;
      const m = letterOf(k); if (!m) return;
      if (m.pi === 1 && P[1].kind !== 'human') return;     // back pins only play in 2P
      if (remix && (G.phase === 'toyDone' || (G.phase === 'roundEnd' && R.free))) { if (m.pi === 0) G.toyNext = m.L; return; }
      if (G.phase !== 'race') { if (G.phase === 'ready') { S.rail.glow('space', true); msg('High-five first: SPACE!'); } return; }
      attempt(m.pi, m.L, k);
    }),
    keys.on('space', () => {
      if (!ok()) return;
      if (remix) { if (G.phase === 'race' || G.phase === 'toyDone' || G.phase === 'reveal') cycleLights(); return; }
      if (G.phase === 'ready') { hiPin.inner.classList.remove('is-want'); doHighFive(); return; }
      if (G.phase === 'race') {     // a harmless twinkle, never a miss, plus a clear pointer to the arrows
        popStar(); sfx.note(79, 0.08, 'triangle', 0.08);
        const t = nowT();
        if (!(t - spaceNagT < 2.5)) {
          spaceNagT = t;
          msg('Trim with the ARROW keys! SPACE is for high-fives.', 2200);
          for (const a of ['left', 'up', 'right', 'down']) S.rail.flash(a);
        }
      }
    }),
    keys.on('f', () => { if (alive && !S.cardOpen && (G.phase === 'race')) onHint(); }),
  ];

  /* ── per frame: draw every ornament, glows, Pip ── */
  const _a = V3(0, 0, 0), _b = V3(0, 0, 0);
  S.onFrame((dt, t) => {
    const rm = S.reducedMotion;
    for (const L of LETTERS) cnt[L] = 0;
    gN = 0;
    const bouncy = !!(bend && bend.get('bouncy'));
    // trees: wiggle (2 cycles / 0.7 s ≈ 2.9 Hz, under 3 Hz) and their ornaments
    for (const pl of P) {
      const tr = trees[pl.i];
      if (pl.wig > 0) { pl.wig = Math.max(0, pl.wig - dt); tr.obj.rotation.z = rm ? 0 : Math.sin((0.7 - pl.wig) * Math.PI * 2 * (2 / 0.7)) * 0.105 * (pl.wig / 0.7); } else tr.obj.rotation.z = 0;
      tr.obj.updateMatrixWorld(true);
      const spots = spotsFor(R.n);
      for (let i = 0; i < pl.hooks.length; i++) {
        const h = pl.hooks[i]; if (!h) continue;
        hookWorld(pl.i, i, _a);
        let s = 0.8, sy = 0.8, x = _a.x, y = _a.y, z = _a.z;
        if (t < h.land) {
          const k = Math.max(0, Math.min(1, (t - h.t0) / (h.land - h.t0)));
          x = h.from.x + (_a.x - h.from.x) * k; z = h.from.z + (_a.z - h.from.z) * k;
          y = h.from.y + (_a.y - h.from.y) * k + (rm ? 0 : Math.sin(Math.PI * k) * 1.8);
          s = 0.86 - 0.06 * k; sy = s;
        } else {
          const e = t - h.land, amp = bouncy ? 0.5 : 0.32, dec = bouncy ? 2.2 : 6;
          const q = rm ? 0 : Math.exp(-e * dec) * Math.sin(e * 22) * amp + (bouncy && !rm ? Math.sin(t * 3 + i) * 0.05 : 0);
          s = 0.8 * (1 + q * 0.6); sy = 0.8 * (1 - q);
          addGlow(_a, ORN[h.L].color, 0.5);
        }
        put(h.L, x, y, z, s, sy, 0, rm ? 0 : Math.sin(t * 1.3 + i * 1.7) * 0.08 + tr.obj.rotation.z);
      }
      // next hook: a soft pulsing ring; ghost of the right ornament after a miss / hint
      if (R.active && isOn(pl) && !pl.done && pl.filled < R.n && spots[pl.filled]) {
        hookWorld(pl.i, pl.filled, _a);
        addGlow(_a, pl.i ? '#ffd0e6' : '#d0ffff', rm ? 0.7 : 0.45 + 0.35 * Math.sin(t * Math.PI * 2 * 0.9));
        if (pl.ghost && t < pl.ghost.until) {
          const k = rm ? 1 : 0.85 + 0.15 * Math.sin(t * Math.PI * 2 * 1.2);
          put(pl.ghost.L, _a.x, _a.y, _a.z + 0.15, 0.95 * k, 0.95 * k, 0, 0, '#dfe6ff');
          addGlow(_a, '#ffffff', 0.9);
        } else pl.ghost = null;
      }
    }
    // board piles (the ornaments you can grab), with a pop when used
    for (let pi = 0; pi < 2; pi++) for (const L of LETTERS) {
      padWorld(pi, L, _a);
      const lit = keys.isDown(keyOf(pi, L)) && (pi === 0 || P[1].kind === 'human');
      const s = lit ? 0.86 : 0.74;
      put(L, _a.x, _a.y + (lit && !rm ? 0.12 : 0), _a.z, s, s, rm ? 0 : Math.sin(t * 0.8 + pi + LETTERS.indexOf(L)) * 0.25, 0, pi === 1 && P[1].kind === 'off' ? '#9aa3b8' : WHITE);
    }
    // flying wrong ornaments (up to the hook, then back down to the board) and shaken / cleared ones
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i], e = t - f.t0;
      if (e > f.dur) { flyers.splice(i, 1); continue; }
      if (e < 0) { put(f.L, f.p.x, f.p.y, f.p.z, 0.68); continue; }
      const k = e / f.dur;
      if (f.kind === 'bounce') {
        const u = k < 0.5 ? k * 2 : (1 - k) * 2;          // 0 → 1 → 0
        _b.copy(f.from).lerp(f.to, u * 0.85);
        _b.y += rm ? 0 : Math.sin(Math.PI * u) * 1.2;
        put(f.L, _b.x, _b.y, _b.z, 0.7, 0.7, 0, rm ? 0 : e * 9);
      } else if (f.kind === 'pop') {
        put(f.L, f.p.x, f.p.y + k * 0.4, f.p.z, 0.68 * (1 - k));
      } else {                                              // fall + bounce on the snow
        if (!f.y0) { f.y0 = true; }
        f.v.y -= 20 * dt; f.p.addScaledVector(f.v, rm ? 0 : dt);
        if (f.p.y < 0.35) { f.p.y = 0.35; f.v.y = Math.abs(f.v.y) * 0.45; f.v.x *= 0.7; f.v.z *= 0.7; }
        const sh = k > 0.8 ? (1 - k) / 0.2 : 1;
        put(f.L, f.p.x, f.p.y, f.p.z, 0.68 * sh, 0.68 * sh, 0, rm ? 0 : e * 4);
      }
    }
    // garland
    let sn = 0;
    const n = R.n;
    for (let i = 0; i < 16; i++) {
      const q = qPins[i];
      if (R.free && i < n && G.phase !== 'card') {             // free trimming: the garland copies YOUR tree, as you make it
        const h = P[0].hooks[i];
        q.show(false);
        if (h) { slotPos(i, n, _a); const sz = Math.min(0.98, (2 * GX / Math.max(1, n - 1)) * 0.78); put(h.L, _a.x, _a.y, _a.z, sz, sz, 0, rm ? 0 : Math.sin(t * 1.1 + i * 0.7) * 0.06); }
        continue;
      }
      const L = R.pattern[i];
      if (i >= n || R.free || !L || G.phase === 'card' || G.phase === 'intro' || G.phase === 'pads' || G.phase === 'pads2') { q.show(false); continue; }
      slotPos(i, n, _a);
      const sway = rm ? 0 : Math.sin(t * 1.1 + i * 0.7) * 0.06;
      const sz = Math.min(0.98, (2 * GX / Math.max(1, n - 1)) * 0.78);
      let shown, ask = false;
      if (R.kind === 'guide') shown = i < Math.max(P[0].filled, twoP ? P[1].filled : 0) + 1 && i <= 7;
      else if (R.kind === 'next') { shown = i < R.revealed && i < R.prefill; ask = i >= R.prefill && i < R.revealed; }
      else shown = i < R.revealed;
      if (R.kind === 'guide') {
        // one at a time: the current one big and glowing, the earlier ones small
        const cur = P.filter((p) => p.kind === 'human' && !p.done).map((p) => p.filled);
        if (shown) {
          const isCur = cur.includes(i);
          put(L, _a.x, _a.y, _a.z, isCur ? sz * 1.25 : sz * 0.8, isCur ? sz * 1.25 : sz * 0.8, 0, sway);
          if (isCur) addGlow(_a, '#fff2a8', rm ? 0.9 : 0.6 + 0.3 * Math.sin(t * Math.PI * 2 * 0.8));
        }
        q.show(!shown && G.phase === 'race');
        continue;
      }
      // reveal pop
      const covered = R.covered && i >= R.prefill;
      if (shown && !covered) put(L, _a.x, _a.y, _a.z, sz, sz, 0, sway);
      if (covered && sn < 20) { snowInst.set(sn++, _a.x, _a.y + 0.05, _a.z + 0.1, sz * 0.78, sz * 0.7, sz * 0.7); }
      q.show(ask && !covered);
      // hint 1: a highlight walks the garland, hint 2: the repeating unit glows
      if (R.hintWalk > 0 && Math.floor((t - R.hintWalk) / 0.6) === i && !covered) addGlow(_a, '#ffe680', 1);
      if (R.hintUnit && i < periodOf(R.pattern) && !covered) addGlow(_a, '#ffe680', rm ? 0.9 : 0.6 + 0.3 * Math.sin(t * Math.PI * 2 * 0.5));
    }
    let hintOn = false;
    if (R.hintWalk > 0) {
      const wi = Math.floor((t - R.hintWalk) / 0.6);
      if (wi >= n) R.hintWalk = -1;
      else { hintOn = true; hintPill.retarget(slotPos(wi, n).add(V3(0, -0.75, 0))); hintPill.set(ORN[R.pattern[wi]].word); }
    } else if (R.hintUnit && R.active && !R.covered) {
      const per = periodOf(R.pattern);
      hintOn = true;
      hintPill.retarget(slotPos(0, n).lerp(slotPos(per - 1, n), 0.5).add(V3(0, -0.8, 0))); hintPill.set(per < n ? 'THIS PART REPEATS!' : 'NO REPEAT: READ IT ALL');
    }
    hintPill.show(hintOn);
    gTitle.show(!!G.titleOn && !hintOn);
    snowInst.count(sn); snowInst.commit();
    for (const L of LETTERS) { INST[L].count(Math.min(MAXI, cnt[L])); INST[L].commit(); }
    glow.count(gN); glow.commit();
    toppers.forEach((st, i) => { st.obj.position.y = topAnim[i].y; });
    // the high-five star pops
    if (starPop.k > 0) { starPop.k = Math.max(0, starPop.k - dt * 3); }
    hiStar.obj.scale.setScalar(1 + (rm ? 0 : Math.sin(starPop.k * Math.PI) * 0.45));
    // lights: chase at round ends (≤ 1.5 steps/s), twinkle = slow swaps (each bulb ≤ 0.35 Hz)
    if (G.chase) { strings[0].chase(t); strings[1].chase(t + 0.4); }
    else if (G.twinkle && !rm) { const step = Math.floor(t * 0.7); if (step !== G.twStep) { G.twStep = step; for (const s of strings) for (let i = 0; i < s.count; i++) s.setLit(i, (i * 7 + step) % 3 !== 0); } }
    else if (G.lastChase && G.lights !== 'OFF') { for (const s of strings) s.setAll(true); }
    G.lastChase = G.chase || G.twinkle;
    // Pip: plays his tree (solo), or copies you in practice
    const pp = P[1];
    if (R.active && pp.kind === 'pip' && !pp.done) {
      const want = R.pattern[pp.filled];
      if (R.kind === 'guide') {
        if (pp.filled < P[0].filled) { pp.timer -= dt; if (pp.timer <= 0) { placeOrn(pp, want); pip.hop(0.4, 300); pp.timer = 0.55; if (pp.filled >= R.n) finishTree(pp); } }
      } else {
        const hurry = P[0].done;
        pp.timer -= dt / ts() * (hurry ? 2.6 : 1);
        pipBubble.show(R.kind === 'next' && !hurry && pp.timer > 0.4);
        if (pp.timer <= 0) {
          if (!pp.mistakeDone && pp.filled === pp.mistakeAt) {
            pp.mistakeDone = true;
            const wrong = LETTERS.filter((x) => x !== want)[Math.floor(rnd() * 3)];
            wrongOrn(pp, wrong, want, null);
            pp.timer = pp.speed * 0.8;
          } else if (R.first && !remix && pp.filled === R.n - 1 && !P[0].done && t - R.startT < 20 * ts()) {
            pp.timer = 0.25;                                // the first round of a level always goes to the kid (unless they wait > 20 s)
          } else {
            placeOrn(pp, want); pip.hop(0.35, 280); pip.squash(0.15);
            pp.timer = pp.speed * (0.85 + rnd() * 0.3);
            if (pp.filled >= R.n) finishTree(pp);
          }
        }
      }
    } else pipBubble.show(false);
  });

  /* ── start ── */
  async function start() {
    setTags();
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => (k === 'space' ? sfx.drum('clap') : sfx.note(64 + meta.controls.indexOf(k) * 3, 0.16, 'triangle', 0.14)) });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    if (remix) {
      G.phase = 'intro';
      await S.card({ kicker: 'FREE PLAY · TREE TRIM', title: 'Decorate Anything', lines: ['Arrows add ornaments. SPACE switches the lights.', 'CLICK or ⚙ opens SETTINGS: more hooks, race Pip, bouncy!'],
        keys: [{ key: 'space', label: 'PLAY', primary: true }] });
      if (!alive) return;
      bend.locked = false;
      toyLoop();
      return;
    }
    G.phase = 'intro';
    const k = await S.card({ kicker: 'TREE TRIM SHOWDOWN', title: 'Trim the Tree!',
      lines: ['Make it from: foil-backed paper ornaments + a big foil star.', 'Copy the garland onto your tree first!', { text: 'Solo: race Pip the elf. 2 players: P1 arrows, P2 W A S D (both wear an EARTH bracelet).', small: true }],
      keys: [{ key: 'space', label: 'VS PIP', primary: true }, { key: 'down', label: '2 PLAYERS' }] });
    if (!alive) return;
    if (k === 'down') {
      twoP = true;
      S.shell.classList.add('ttd-2p');
      P[1].kind = 'human';
      relabel(1, 'P1'); relabel(2, 'P2');
      setPipH(2.9); pip.setMood('cheer');
      G.phase = 'pads2';
      S.shell.classList.add('ttd-p2check');
      await F.padCheck(S, kit, { keys: meta.p2Controls, title: 'PLAYER 2 PADS', line: 'Player 2: touch W, A, S and D!', idleS: 15,
        sound: (kk) => sfx.note(67 + meta.p2Controls.indexOf(kk) * 3, 0.16, 'triangle', 0.14) });
      S.shell.classList.remove('ttd-p2check');
      if (!alive) return;
    }
    setTags();
    const first = Math.max(0, Math.min(LEVELS.length - 1, (ctx.level || 1) - 1));
    for (let li = first; li < LEVELS.length; li++) { await runLevel(li); if (!alive || G.completed) return; }
    await finale();
  }

  const hooks = {
    state: () => ({
      phase: G.phase, mode: ctx.mode, level: G.li + 1, round: G.round + 1, twoP, kind: R.kind, free: R.free,
      pattern: R.pattern, n: R.n, filled: P[0].filled, p2filled: P[1].filled, p2kind: P[1].kind, covered: R.covered, active: R.active,
      misses: P[0].misses, wins: [P[0].wins, P[1].wins], levelStars: G.levelStars.slice(), completed: G.completed, card: S.cardOpen, presses: G.presses, stats: S.stats(),
    }),
    get level() { return G.li + 1; },
    win() { S.closeCard(); finish(3); },
    async bot() {
      const press = async (k, wait = 400) => { await keys.press(k, 40); await kit.after(wait); };
      let turn = 0;
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await keys.press(k, 40); await kit.after(90); } await kit.after(300); continue; }
        if (G.phase === 'pads2') { for (const k of meta.p2Controls) { if (G.phase !== 'pads2') break; await keys.press(k, 40); await kit.after(90); } await kit.after(300); continue; }
        if (G.phase === 'ready') { await press('space', 300); continue; }
        if (G.phase === 'toyDone') { await kit.after(200); continue; }
        if (G.phase === 'race' && R.active) {
          const live = P.filter((p) => p.kind === 'human' && !p.done);
          if (!live.length) { await kit.after(100); continue; }
          const pl = live[turn++ % live.length];
          const L = R.free ? LETTERS[pl.filled % 4] : R.pattern[pl.filled];
          await press(keyOf(pl.i, L), 400);
          continue;
        }
        await kit.after(120);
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
