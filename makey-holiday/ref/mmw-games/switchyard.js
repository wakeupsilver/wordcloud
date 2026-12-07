// MAKEY MAKEY WORLD — play/games/switchyard.js  ·  "Close the Loop" (sci-01, 4-PS3-2)
// Spec: docs/curriculum/games/switchyard.md. Content: web/data/quests/sci-01.json → play.config.
// Look: docs/design/07 (2.5D toybox in a GameBender bezel) on the shared stage, play/kit/stage25d.js.
//
// The Spark Works yard is a toy diorama: a chunky cable track leaves the board's KEY pad, runs past sleepy
// lamps and through gaps, and must come all the way back to the EARTH bar. The player fills the gaps with
// props (foil, an apple slice, a person…) and HOLDS their real key. Spark critters with eyes sit all along
// every wire.
//
// The dot rule (spec §1, do not break it): critters sit still and dim from the start. When the loop is
// complete AND the key is held, every critter starts running at the same instant, the same way round. With a
// gap, NO critter travels anywhere: they all freeze, the ones at the gap's edges peer over the edge and the
// ones behind stand on tiptoe to look (a confused huddle, in place), and the lamps keep snoring. Never animate
// a spark travelling out of the board on its own.
//
// Pure, DOM-free functions are exported for Node tests (spec §11): parsePath, startSlots, trayOf, isComplete,
// firstGap, traceWords, cycleOptions, solvableFix, checkYard, selfTest
// (node -e "import('./web/play/games/switchyard.js').then(m=>console.log(m.selfTest()))").

import { createStage25d } from '../kit/stage25d.js';

export const meta = {
  id: 'switchyard', title: 'Close the Loop', pathway: 'sci',
  controls: ['left', 'right', 'up', 'down', 'space', 'click'],
  modes: ['play', 'remix'],
};

// ─────────────────────────────────────────── pure logic ───────────────────────────────────────────
export const DEFAULT_PARTS = {
  empty: { label: 'nothing', bridge: 'no' }, air: { label: 'not touching', bridge: 'no' },
  wire: { label: 'wire', bridge: 'great' }, foil: { label: 'foil', bridge: 'great' }, spoon: { label: 'metal spoon', bridge: 'great' },
  apple: { label: 'apple slice', bridge: 'so-so' }, dough: { label: 'play dough', bridge: 'so-so' }, person: { label: 'a person', bridge: 'so-so' },
  hands: { label: 'holding hands', bridge: 'so-so' }, sharedSpoon: { label: 'both hold one spoon', bridge: 'great' },
  plasticFork: { label: 'plastic fork', bridge: 'no' }, rubberBand: { label: 'rubber band', bridge: 'no' }, craftStick: { label: 'dry craft stick', bridge: 'no' },
};
const EMPTYISH = new Set(['empty', 'air']);     // "no part": never goes back into the tray
// Stage-coordinate polylines (960 × 540 spec stage) from KEY (170,380) to EARTH (170,460) — spec §3.
const K = [170, 380], E = [170, 460];
export const SHAPES = {
  'ring-small': [K, [170, 200], [520, 200], [520, 460], E],
  ring: [K, [170, 140], [760, 140], [760, 460], E],
  bean: [K, [170, 120], [480, 120], [480, 240], [800, 240], [800, 460], E],
  'long-u': [K, [170, 110], [840, 110], [840, 460], E],
  'yard-big': [K, [170, 90], [420, 90], [420, 220], [640, 220], [640, 90], [860, 90], [860, 460], E],
};
const STEP = 4, DOT_GAP = 40, DOT_SPEED = 60, TRACE_SPEED = 200, GAP_HALF = 30, BRANCH_STEP = 70;

const bridgeOf = (parts, id) => ((parts && parts[id]) || { bridge: 'no' }).bridge !== 'no';
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
/** "lamp:A" → { kind: 'lamp', arg: 'A' } for every entry of a path list. */
export const parsePath = (path) => (path || []).map((raw) => { const [kind, arg] = String(raw).split(':'); return { kind, arg }; });
/** Every slot id (main path and branches) → its starting part. */
export function startSlots(puzzle) {
  const o = {};
  const add = (e) => { if (e.kind === 'slot' && !(e.arg in o)) o[e.arg] = (puzzle.slots && puzzle.slots[e.arg] && puzzle.slots[e.arg].start) || 'empty'; };
  parsePath(puzzle.path).forEach(add);
  for (const b of puzzle.branches || []) parsePath(b.path).forEach(add);
  return o;
}
/** The puzzle's spare parts: its tray plus every slot's own tray list. */
export function trayOf(puzzle) {
  const t = [...(puzzle.tray || [])];
  for (const sid of Object.keys(puzzle.slots || {})) for (const x of (puzzle.slots[sid].tray || [])) t.push(x);
  return t;
}
const partOfEl = (e, slots) => (e.kind === 'slot' ? (slots[e.arg] || 'empty') : e.kind === 'fixed' ? e.arg : null);
/** Index (in puzzle.path) of the first main-path slot/fixed part that is not a bridge, or -1 (spec §4). */
export function firstGap(puzzle, slots, parts = DEFAULT_PARTS) {
  const els = parsePath(puzzle.path);
  for (let i = 0; i < els.length; i++) { const p = partOfEl(els[i], slots); if (p != null && !bridgeOf(parts, p)) return i; }
  return -1;
}
export const isComplete = (puzzle, slots, parts = DEFAULT_PARTS) => firstGap(puzzle, slots, parts) < 0;
function wordFor(e, slots, parts) {
  if (e.kind === 'wire') return 'Wire.';
  if (e.kind === 'lamp') return 'Lamp.';
  if (e.kind === 'counter') return 'Counter.';
  if (e.kind === 'fan') return 'Fan.';
  const p = partOfEl(e, slots);
  return `${cap(((parts && parts[p]) || { label: p }).label)}.`;
}
/** Ohm's trace, word by word: "Key. Wire. Lamp. Apple slice. … EARTH. Home." or stops at "Gap here." */
export function traceWords(puzzle, slots, parts = DEFAULT_PARTS) {
  const w = ['Key.'];
  const gi = firstGap(puzzle, slots, parts);
  const els = parsePath(puzzle.path);
  for (let i = 0; i < els.length; i++) {
    w.push(wordFor(els[i], slots, parts));
    if (i === gi) { w.push('Gap here.'); return w; }
  }
  w.push('EARTH. Home.');
  return w;
}
/** UP/DOWN ring for one slot: "nothing", then every part now in the tray or in that slot, in the parts-table order. */
export function cycleOptions(slots, slotId, tray, parts = DEFAULT_PARTS) {
  const own = slots[slotId];
  const pool = EMPTYISH.has(own) ? tray : tray.concat([own]);
  return ['empty', ...Object.keys(parts).filter((x) => !EMPTYISH.has(x) && pool.includes(x))];
}
/** A fix puzzle can be solved with its tray (bridges parked in dead ends count as spares). */
export function solvableFix(puzzle, parts = DEFAULT_PARTS) {
  const slots = startSlots(puzzle), els = parsePath(puzzle.path);
  if (els.some((e) => e.kind === 'fixed' && !bridgeOf(parts, e.arg))) return false;
  const main = new Set(els.filter((e) => e.kind === 'slot').map((e) => e.arg));
  const need = [...main].filter((id) => !bridgeOf(parts, slots[id])).length;
  const spare = trayOf(puzzle).filter((x) => bridgeOf(parts, x)).length + Object.entries(slots).filter(([id, p]) => !main.has(id) && bridgeOf(parts, p)).length;
  return need <= spare;
}
/** Remix rule (spec §8): exactly one main-path slot is not a bridge, and the tray can fix it. */
export function checkYard(yard, parts = DEFAULT_PARTS) {
  const els = parsePath(yard.path);
  const gaps = els.filter((e) => e.kind === 'slot' && !bridgeOf(parts, (yard.slots || {})[e.arg] && yard.slots[e.arg].start)).length;
  const fixable = (yard.tray || []).some((x) => bridgeOf(parts, x));
  return { ok: gaps === 1 && fixable, gaps, fixable };
}
/** Content checks (spec §11). Returns [] when everything passes. */
export function selfTest(config) {
  const f = [];
  const parts = Object.assign({}, DEFAULT_PARTS, (config && config.parts) || {});
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  const t = { path: ['wire', 'lamp:A', 'slot:a', 'wire'], slots: { a: { start: 'empty' } }, tray: ['plasticFork', 'apple'] };
  eq(isComplete(t, { a: 'empty' }), false, 'empty slot is a gap');
  eq(isComplete(t, { a: 'apple' }), true, 'apple is a so-so bridge');
  eq(isComplete(t, { a: 'plasticFork' }), false, 'plastic is not a bridge');
  eq(firstGap(t, { a: 'empty' }), 2, 'firstGap');
  eq(traceWords(t, { a: 'plasticFork' }), ['Key.', 'Wire.', 'Lamp.', 'Plastic fork.', 'Gap here.'], 'traceWords gap');
  eq(traceWords(t, { a: 'apple' }).slice(-1), ['EARTH. Home.'], 'traceWords home');
  eq(cycleOptions({ a: 'empty' }, 'a', ['plasticFork', 'apple']), ['empty', 'apple', 'plasticFork'], 'cycleOptions');
  eq(checkYard({ path: ['slot:a', 'lamp:A', 'slot:b'], slots: { a: { start: 'wire' }, b: { start: 'rubberBand' } }, tray: ['wire'] }).ok, true, 'checkYard one gap');
  for (const lv of (config && config.levels) || []) {
    (lv.puzzles || []).forEach((pz, i) => {
      const id = `${lv.id}.${i + 1}`;
      if (!SHAPES[pz.shape]) f.push(`${id}: unknown shape ${pz.shape}`);
      const all = [...parsePath(pz.path), ...(pz.branches || []).flatMap((b) => parsePath(b.path))];
      for (const e of all) if (e.kind === 'fixed' && !parts[e.arg]) f.push(`${id}: unknown part ${e.arg}`);
      for (const x of [...trayOf(pz), ...Object.values(startSlots(pz))]) if (!parts[x]) f.push(`${id}: unknown part ${x}`);
      const slots = startSlots(pz);
      if (pz.type === 'fix') {
        if (isComplete(pz, slots, parts)) f.push(`${id}: fix puzzle is already complete`);
        if (!solvableFix(pz, parts)) f.push(`${id}: fix puzzle cannot be solved with its tray`);
      }
      if (pz.type === 'predict' && (isComplete(pz, slots, parts) ? 'loop' : 'gap') !== pz.answer) f.push(`${id}: predict answer is not the truth`);
      if (lv.id === 6) {
        const bad = parsePath(pz.path).filter((e) => (e.kind === 'slot' || e.kind === 'fixed') && !bridgeOf(parts, partOfEl(e, slots))).length;
        if (bad !== 3) f.push(`${id}: level 6 should start with 3 main-path gaps, has ${bad}`);
      }
    });
  }
  return f;
}

// Resample a polyline every STEP px so "point at arc length s" is an array lookup.
function resample(poly) {
  const pts = [];
  for (let i = 0; i < poly.length - 1; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP));
    for (let k = 0; k < n; k++) pts.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  pts.push(poly[poly.length - 1].slice());
  return pts;
}
/** Distance from (x, y) to a polyline. */
function distToPoly(poly, x, y) {
  let best = Infinity;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    best = Math.min(best, Math.hypot(ax + dx * u - x, ay + dy * u - y));
  }
  return best;
}
/** Straight wire pieces of a polyline with the gap intervals [s0, s1] cut out: [[ax, ay, bx, by], …]. */
function wirePieces(poly, gaps) {
  const out = [];
  let s = 0;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    let ivs = [[s, s + len]];
    for (const [g0, g1] of gaps) {
      const nx = [];
      for (const [a, b] of ivs) { if (g1 <= a || g0 >= b) nx.push([a, b]); else { if (g0 > a) nx.push([a, g0]); if (g1 < b) nx.push([g1, b]); } }
      ivs = nx;
    }
    for (const [a, b] of ivs) if (b - a > 1) {
      const u0 = (a - s) / len, u1 = (b - s) / len;
      out.push([ax + (bx - ax) * u0, ay + (by - ay) * u0, ax + (bx - ax) * u1, ay + (by - ay) * u1]);
    }
    s += len;
  }
  return out;
}

// ─────────────────────────────────────────── look ───────────────────────────────────────────
const U = 40, UZ = 33;                               // stage px per world unit (depth is stretched: the camera foreshortens it)
const wx = (sx) => (sx - 480) / U, wz = (sy) => (sy - 290) / UZ;
const INK = '#1f1a2e';
const CRIT_Y = 0.62, PROP_Y = 0.08;
const OHM = [12.7, 0, -1.6], STATIC_HOME = [11.6, 0, 6.3];
const BOARD = { x: -10.2, z: 3.95, keyX: -8.95, earthX: -8.45 };
const TRAY_Z = 8.0;
const SKIN = ['#8d5524', '#e0ac69', '#5c3a21', '#c68642', '#f1c27d'];
const SHIRT = ['#2ee6e6', '#ff8a1e', '#9a47ff', '#8ec640', '#ff5fa2'];
const NUM = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];

const GAME_CSS = `
.sy-top{position:absolute;top:12px;left:16px;display:flex;align-items:center;gap:10px;max-width:58%;white-space:normal;text-align:left;z-index:2;pointer-events:none}
.sy-top b{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:18px;color:#fff;background:#bf590e;border:3px solid ${INK};border-radius:9px;padding:2px 8px 3px;white-space:nowrap}
.sy-part{font-size:20px;padding:3px 12px 4px}
.sy-part.is-no{border-style:dashed;background:#efe9fb}
.sy-part.is-empty{border-style:dotted;background:${INK};color:#fff;border-color:#fff}
.sy-part.is-sel{background:#ffcf33;color:${INK};border-color:${INK};border-style:solid;transform:scale(1.12)}
.sy-part.is-sel.is-no{border-style:dashed}
.sy-part.is-gap{outline:4px dotted #ff5fa2;outline-offset:3px}
.sy-part.is-pop{animation:s25-pop .3s ease-out}
.sy-game .s25-tool__label{font-size:14px;letter-spacing:0}
.sy-gappill{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;padding:2px 12px 3px;background:#ff5fa2;color:#fff;border-color:${INK};animation:sy-gap 1s ease-in-out infinite}
@keyframes sy-gap{50%{transform:scale(1.14);box-shadow:3px 3px 0 ${INK},0 0 0 5px rgba(255,95,162,.35)}}
.s25[data-motion=reduced] .sy-gappill{animation:none}
.sy-part .s25-key{height:24px;min-width:26px;font-size:12px;padding:0 5px}
.sy-trayitem{background:#ffe2b8}
.sy-lamp{font-size:19px;padding:2px 11px 3px}
.sy-lamp.is-on{background:#ffe14d}
.sy-lamp.is-dead{background:#d9d3e6;color:#5f5f6b;border-style:dashed}
.sy-z{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:sy-z 2.2s ease-out infinite}
.sy-z span{display:inline-block;animation:sy-z2 2.2s ease-in-out infinite}
.sy-z span:nth-child(2){font-size:20px;animation-delay:.35s}.sy-z span:nth-child(3){font-size:15px;animation-delay:.7s}
@keyframes sy-z{0%{opacity:0;transform:translate(0,6px)}25%,75%{opacity:1}100%{opacity:0;transform:translate(10px,-16px)}}
@keyframes sy-z2{50%{transform:translateY(-6px) rotate(-12deg)}}
.s25[data-motion=reduced] .sy-z,.s25[data-motion=reduced] .sy-z span{animation:none}
.sy-q{font-family:'Bungee','Arial Black',sans-serif;font-size:30px;color:#ffcf33;-webkit-text-stroke:2.5px ${INK};paint-order:stroke fill;animation:sy-q .7s ease-in-out infinite alternate}
@keyframes sy-q{from{transform:rotate(-14deg) scale(.9)}to{transform:rotate(12deg) scale(1.1)}}
.s25[data-motion=reduced] .sy-q{animation:none}
.sy-word{font-size:20px;padding:2px 10px 3px;background:#2ee6e6;animation:sy-word 2.6s ease-out forwards}
.sy-word.is-gap{background:#ff5fa2;color:#fff;font-size:24px;animation:s25-pop .35s ease-out}
.sy-word.is-home{background:#8ec640;color:#173300;font-size:24px}
@keyframes sy-word{0%{transform:scale(.5);opacity:0}12%{transform:scale(1.1);opacity:1}20%{transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
.s25[data-motion=reduced] .sy-word{animation:none}
.sy-choices{display:grid;gap:12px;pointer-events:none}
.sy-choice{display:flex;align-items:center;justify-content:center;gap:10px;min-width:170px;padding:10px 18px 12px;border-radius:18px;background:#fff;color:${INK};
  border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:30px;transition:transform .15s,background .15s}
.sy-choice.is-word{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:21px;min-width:200px}
.sy-choice.is-sel{background:#ffcf33;transform:scale(1.1) rotate(-2deg)}
.sy-choice.is-dim{opacity:.55}
.sy-choice .s25-key{font-size:14px}
.sy-ask{max-width:460px;white-space:normal;text-align:center;font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:22px;letter-spacing:0;padding:6px 16px 8px}
.sy-hold{position:absolute;left:16px;bottom:14px;display:flex;align-items:center;gap:8px;padding:4px 10px 5px 6px;font-size:20px;z-index:2;pointer-events:none}
.sy-hold__bar{position:relative;width:96px;height:16px;border-radius:9px;background:#e9e3f5;border:3px solid ${INK};overflow:hidden}
.sy-hold__bar i{position:absolute;inset:0;width:0;background:#8ec640}
.sy-hold__n{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;min-width:84px}
.sy-hold.is-on{background:#ffe14d}
.sy-board{font-size:19px;padding:2px 10px 3px}
.sy-you{background:${INK};color:#fff;border-color:#fff;font-size:17px;padding:1px 9px 2px}
.sy-count{display:grid;place-items:center;min-width:58px;height:52px;padding:0 8px;border-radius:12px;background:#2a2340;color:#2ee6e6;border:4px solid ${INK};
  font-family:'Bungee','Arial Black',sans-serif;font-size:32px;box-shadow:0 4px 0 ${INK}}
.sy-arrow{font-family:'Bungee',sans-serif;font-size:46px;color:#ffcf33;-webkit-text-stroke:3px ${INK};paint-order:stroke fill;animation:sy-bob .6s ease-in-out infinite}
.sy-arrow.is-static{color:#9a47ff;font-size:56px}
@keyframes sy-bob{50%{transform:translateY(-9px)}}
.s25[data-motion=reduced] .sy-arrow{animation:none}
.sy-tray{display:flex;align-items:center;gap:6px;font-family:'Bungee','Arial Black',sans-serif;font-size:18px;background:#bf590e;color:#fff;padding:3px 12px 4px}
.sy-static{max-width:270px;font-size:22px;padding:10px 14px 12px}
.sy-static .s25-bubble__who{background:#9a47ff;color:#fff}
.sy-ohm{max-width:430px}
.sy-ohm .s25-bubble__who{background:#8ec640;color:#173300}
.sy-sign{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;background:#e8112d;color:#fff;transform:rotate(-3deg)}
.sy-break{font-family:'Bungee',sans-serif;font-size:16px;background:#8ec640;color:#173300;padding:2px 9px 3px}
.sy-inset{position:absolute;left:16px;top:66px;width:330px;padding:12px 14px 12px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};
  font-family:'Lexend',sans-serif;font-weight:600;font-size:19px;line-height:1.3;animation:s25-pop .3s ease-out;z-index:3}
.sy-inset__k{font-family:'Fjalla One',sans-serif;font-size:16px;letter-spacing:.05em;color:#bf590e}
.sy-inset svg{display:block;width:100%;height:auto;margin-top:6px}
`;

const FALLBACK = {
  model: { holdMs: 2000 },
  parts: DEFAULT_PARTS,
  levels: [{ id: 1, name: 'One wire', newIdea: 'A loop goes out and comes all the way back.', puzzles: [{ type: 'fix', shape: 'ring', path: ['wire', 'lamp:A', 'slot:a', 'wire'],
    slots: { a: { start: 'empty' } }, tray: ['plasticFork', 'foil'], after: 'Foil is a bridge. Plastic is not.' }] }],
  feedbackLines: { gap: 'Open circuit! Nothing moved. Let\'s trace it.', lit: 'The loop is complete. Every dot moves at once.',
    letGo: 'You let go, so the loop has a gap.', notBridge: '{part} is not a bridge.', deadEnd: 'That path never comes home.',
    predictRight: 'You predicted it. What made you think so?', predictSurprise: 'A surprise! What happened instead?' },
  hints: {}, captions: {},
  remix: { shapes: ['ring', 'bean', 'long-u'], partsAllowed: ['wire', 'foil', 'spoon', 'apple', 'dough', 'person', 'plasticFork', 'rubberBand', 'craftStick', 'empty'], saveKey: 'myYards', maxSaved: 5 },
};

export function mount(root, ctx) {
  const { kit } = ctx;
  const { keys, sfx, hud } = kit;
  const C = Object.assign({}, FALLBACK, ctx.config || {});
  const parts = Object.assign({}, DEFAULT_PARTS, C.parts || {});
  const lines = Object.assign({}, FALLBACK.feedbackLines, C.feedbackLines || {});
  const caps = C.captions || {};
  const levels = (Array.isArray(C.levels) && C.levels.length ? C.levels : FALLBACK.levels).filter((l) => Array.isArray(l.puzzles));
  const holdDefault = (C.model && C.model.holdMs) || 2000;
  // easier controls: Easy input shortens the hold to 1 s (read per puzzle, so a change applies from the next one)
  const holdFor = (ms) => (kit.settings.easyInput ? Math.min(ms, 1000) : ms);
  const remixCfg = Object.assign({}, FALLBACK.remix, C.remix || {});
  const partOf = (id) => parts[id] || { label: String(id), bridge: 'no' };
  const isBridge = (id) => partOf(id).bridge !== 'no';
  const RM = kit.reducedMotion;
  const isRemix = ctx.mode === 'remix';
  const qTitle = (ctx.quest && ctx.quest.title) || meta.title;

  // ── stage ──
  const S = createStage25d(root, kit, {
    frame: '#ff8a1e', frameDark: '#9a4508',
    label: 'Spark Works yard: a toy circuit track from the board\'s KEY pad round to EARTH, with spark critters, sleepy lamps and gaps to fill',
    rail: [
      // ←/→ choose which slot; ↑/↓ change the part in that slot (QA: both ↑ and ↓ used to say just "PART").
      { key: 'left', label: 'PREV SLOT', color: '#2ee6e6' }, { key: 'right', label: 'NEXT SLOT', color: '#14b8c4' },
      { key: 'up', label: 'NEXT PART', color: '#ff5fa2' }, { key: 'down', label: 'PREV PART', color: '#9a47ff' },
      { key: 'space', label: 'HOLD', color: '#e8112d', hold: true }, { key: 'click', label: 'TRACE', color: '#6fae2a' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'loops', label: 'LOOPS', value: 0 }, { id: 'combo', label: 'STREAK', value: null }, { id: 'traced', label: 'TRACED', value: '★0' }, { id: 'breaks', label: 'BREAKS', value: null }],
    camera: { fov: 24, tilt: 38, target: [0.8, 1.0, 0.4], fit: [28.5, 15.2], sway: 0.25 },
    sky: ['#68d8ff', '#cdf3ff', '#ffe3c8'], ground: '#ffe2bf',
  });
  const T = S.THREE;
  const style = document.createElement('style'); style.textContent = GAME_CSS; S.shell.appendChild(style);
  S.shell.classList.add('sy-game');
  const mine = [];                      // textures/geometries made here (disposed in destroy)
  const V3 = (x, y, z) => new T.Vector3(x, y, z);

  S.backdrop({
    hills: ['#ffb36b', '#ff8fb8', '#b6a6ff', '#8ee6b8'],
    trees: [[-17, -10], [-21, -13], [17, -11], [21, -8.5], [-24, -6], [24, -14], [-13, -14], [14, -15.5]],
    clouds: 5,
  });
  // Spark Works skyline: chunky factory blocks with roofs, a white stripe, lit windows and smokestacks, and a
  // hedge in front (instanced: a handful of draws for the whole back layer).
  {
    const B = [[-9.5, -13, 5, 3.4, 2.6, '#ff8a1e', '#bf590e'], [-3.6, -14, 4.4, 5, 2.6, '#9a47ff', '#5b0ecc'], [2.2, -13.5, 5, 3, 2.6, '#2ee6e6', '#0080a9'],
      [7.9, -14, 4.2, 4.2, 2.6, '#ff5fa2', '#c2306f'], [-15, -12.5, 4, 2.4, 2.2, '#ffcf33', '#bf8f00'], [13.6, -12.5, 4.4, 2.8, 2.2, '#8ec640', '#4f8a14']];
    const blocks = S.instanced(S.geo.box(1, 1, 1, 0.12), S.mat('#ffffff'), 8, { colors: true });
    const roofs = S.instanced(S.geo.box(1, 1, 1, 0.1), S.mat('#ffffff'), 8, { colors: true });
    const stripes = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffffff'), 8);
    const wins = S.instanced(S.geo.box(0.62, 0.7, 0.12, 0.05), S.mat('#fff2a0', { basic: true }), 60);
    let wn = 0;
    B.forEach(([x, z, w, h, d, c, dk], i) => {
      blocks.set(i, x, h / 2, z, w, h, d, 0, c);
      roofs.set(i, x, h + 0.18, z, w + 0.4, 0.36, d + 0.4, 0, dk);
      stripes.set(i, x, h * 0.62, z, w + 0.04, 0.32, d + 0.04);
      const cols = Math.max(2, Math.floor(w / 1.4)), rows = Math.max(1, Math.floor((h * 0.5) / 1.1));
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols && wn < 60; k++) wins.set(wn++, x - w / 2 + (k + 0.5) * (w / cols), 0.75 + r * 1.05, z + d / 2 + 0.02);
    });
    [blocks, roofs, stripes].forEach((m) => { m.count(B.length); m.commit(); });
    wins.count(wn); wins.commit();
    const stacks = S.instanced(S.geo.cyl(0.5, 0.62, 1, 10), S.mat('#e8112d'), 4);
    [[-4.6, -14, 8], [-2.4, -14, 6.8], [8.4, -14, 6.6]].forEach(([x, z, h], i) => stacks.set(i, x, h / 2, z, 1, h, 1));
    stacks.count(3); stacks.commit();
    const hedge = S.instanced(S.geo.box(2.6, 1.1, 1.2, 0.45), S.mat('#3fcf8e'), 16);
    for (let i = 0; i < 14; i++) hedge.set(i, -17 + i * 2.55, 0.55, -10.2 - (i % 2) * 0.25, 1, 0.85 + (i % 3) * 0.12, 1);
    hedge.count(14); hedge.commit();
    S.pin('SPARK WORKS', V3(4.6, 1.0, -9.9), { cls: 's25-pill sy-sign', anchor: 'bottom' });
  }
  const puffs = S.instanced(S.geo.sphere(1, 9), S.mat('#ffffff'), 9);
  // The yard mat: mint with our own circuit traces and a red rim (brand), under the whole track.
  S.mat2d(24.4, 17.4, (g, w, h) => {
    g.fillStyle = '#c9f5e3'; g.beginPath(); g.roundRect(0, 0, w, h, 60); g.fill();
    g.strokeStyle = '#a6e9cf'; g.lineWidth = 9; g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const y = 40 + ((i * 97) % (h - 80)), x = 30 + ((i * 211) % (w - 220)), d = i % 2 ? 36 : -36;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 110, y); g.lineTo(x + 146, y + d); g.lineTo(x + 250, y + d); g.stroke();
      g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 250, y + d, 9, 0, 7); g.fillStyle = '#a6e9cf'; g.fill();
    }
    g.strokeStyle = '#e8112d'; g.lineWidth = 14; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 52); g.stroke();
  }, { at: [-1.4, 0.03, 0.15], px: 36 });

  // ── the board (the source box: "a very good listener") ──
  const boardG = S.group({ at: [BOARD.x, 0, BOARD.z] });
  S.box(3.4, 0.55, 5.0, { r: 0.28, color: '#e8112d', parent: boardG, at: [0, 0.3, 0] });
  S.box(3.0, 0.08, 4.6, { r: 0.04, color: '#c40e26', parent: boardG, at: [0, 0.6, 0] });
  const keyPad = S.cyl(0.62, 0.66, 0.24, { color: '#ffffff', parent: boardG, at: [BOARD.keyX - BOARD.x, 0.7, wz(K[1]) - BOARD.z], seg: 22 });
  const keyPadMat = S.mat('#ffffff').clone(); keyPad.material = keyPadMat;
  S.box(2.9, 0.16, 0.58, { r: 0.07, color: '#d9dde8', parent: boardG, at: [-0.15, 0.68, wz(E[1]) - BOARD.z] });     // the EARTH bar (F8)
  // the board's eyes (drawn with the shared eye instances each frame) + little rubber feet
  const feet = S.instanced(S.geo.cyl(0.32, 0.36, 0.2, 10), S.mat(INK), 4);
  [[-1.4, -2.1], [1.4, -2.1], [-1.4, 2.1], [1.4, 2.1]].forEach(([x, z], i) => feet.set(i, BOARD.x + x, 0.06, BOARD.z + z));
  feet.count(4); feet.commit();
  // the PLAYER's finger on the KEY pad: down while the key is held (you are part of the loop)
  const hand = S.sprite({ draw: drawHand, w: 256, h2: 256, height: 2.3, at: [BOARD.keyX + 0.15, 1.6, wz(K[1]) + 0.2], bob: 0.05 });
  hand.obj.center.set(0.5, 0.02);
  const keyPill = S.pin('KEY', () => V3(BOARD.keyX + 0.75, 0.6, wz(K[1]) + 0.45), { cls: 's25-pill sy-board', anchor: 'top' });
  const earthPill = S.pin('EARTH', () => V3(BOARD.x - 0.4, 0.7, wz(E[1]) + 0.55), { cls: 's25-pill sy-board', anchor: 'top' });
  const youPill = S.pin('YOU', () => V3(hand.obj.position.x + 0.2, hand.obj.position.y + 2.3, hand.obj.position.z), { cls: 's25-pill sy-you', anchor: 'bottom' });
  const holdEl = document.createElement('div'); holdEl.className = 's25-pill sy-hold';
  holdEl.innerHTML = '<span class="s25-key">SPACE</span><span class="sy-hold__n">HOLD</span><span class="sy-hold__bar"><i></i></span>';
  const holdN = holdEl.querySelector('.sy-hold__n'), holdBar = holdEl.querySelector('.sy-hold__bar i');
  S.view.appendChild(holdEl);
  const holdPin = { show(on) { holdEl.style.display = on ? '' : 'none'; } };

  // ── Ohm, Static, the tray shelf, the gate ──
  const ohm = S.sprite({ cast: 'ohm', mood: 'happy', height: 4.6, at: OHM });
  ohm.obj.userData.floor = 0; S.blob(ohm.obj, { r: 1.5 });
  const stat = S.sprite({ cast: 'static', mood: 'happy', height: 1.9, at: STATIC_HOME });
  stat.obj.userData.floor = 0; S.blob(stat.obj, { r: 0.8 });
  const shelf = S.group({ at: [0, 0, TRAY_Z] });
  S.box(14.5, 0.36, 1.6, { r: 0.16, color: '#c98a4b', parent: shelf, at: [0.8, 0.18, 0] });
  S.box(14.5, 0.5, 0.2, { r: 0.08, color: '#a8682f', parent: shelf, at: [0.8, 0.45, 0.72] });
  const trayTag = S.pin('TRAY', () => V3(-6.0, 0.5, TRAY_Z - 0.3), { cls: 's25-pill sy-tray', anchor: 'bottom' });
  const gate = S.group({ at: [-9.2, 0, -9.2] });
  S.box(0.7, 4.6, 0.7, { r: 0.2, color: '#e8112d', parent: gate, at: [-2.6, 2.3, 0] });
  S.box(0.7, 4.6, 0.7, { r: 0.2, color: '#e8112d', parent: gate, at: [2.6, 2.3, 0] });
  S.box(6.2, 0.7, 0.7, { r: 0.2, color: '#ffcf33', parent: gate, at: [0, 4.7, 0] });
  const doorL = S.group({ parent: gate, at: [-2.25, 0, 0] }), doorR = S.group({ parent: gate, at: [2.25, 0, 0] });
  S.box(2.2, 3.6, 0.25, { r: 0.1, color: '#2a2340', parent: doorL, at: [1.1, 2.0, 0] });
  S.box(2.2, 3.6, 0.25, { r: 0.1, color: '#2a2340', parent: doorR, at: [-1.1, 2.0, 0] });
  gate.visible = false;
  const gateS = { open: 0 };

  // Speech: Ohm (the guide) and Static (the not-villain).
  const bubble = document.createElement('div'); bubble.className = 's25-bubble sy-ohm';
  bubble.innerHTML = '<span class="s25-bubble__who">OHM</span><span class="sy-say"></span>';
  const sayEl = bubble.querySelector('.sy-say');
  const bubblePin = S.pin(bubble, () => V3(OHM[0] + 1.4, 4.75, OHM[2]), { anchor: 'bottom-right', offset: [0, 0] });
  const sbub = document.createElement('div'); sbub.className = 's25-bubble sy-static';
  sbub.innerHTML = '<span class="s25-bubble__who">STATIC</span><span class="sy-say"></span>';
  const sSayEl = sbub.querySelector('.sy-say');
  // Static's bubble sits above him, or below him when he is up in the back of the yard (Ohm's bubble lives there).
  const sOff = [0, 0];
  const sBubblePin = S.pin(sbub, () => V3(stat.obj.position.x, 2.3, stat.obj.position.z), { anchor: 'bottom', get offset() { const z = stat.obj.position.z; sOff[0] = stat.obj.position.x > 8 ? -70 : 0; sOff[1] = z < 1 ? 150 : -4; return sOff; } });
  sBubblePin.show(false);
  const topEl = document.createElement('div'); topEl.className = 's25-pill s25-pill--big s25-pill--read sy-top'; S.view.appendChild(topEl);

  // ── shared instanced meshes: wires, joints, plugs, critters, eyes, rays ──
  const MAXW = 90;
  const wireOut = S.instanced(S.geo.box(1, 0.26, 0.64), S.mat(INK), MAXW);
  const wireCore = S.instanced(S.geo.box(1, 0.3, 0.36), S.mat('#ffffff'), MAXW, { colors: true });
  const jointOut = S.instanced(S.geo.cyl(0.32, 0.32, 0.26, 14), S.mat(INK), 40);
  const jointCore = S.instanced(S.geo.cyl(0.18, 0.18, 0.3, 12), S.mat('#ffffff'), 40, { colors: true });
  const plugs = S.instanced(S.geo.cyl(0.3, 0.34, 0.34, 12), S.mat('#c9ced9'), 40);
  const MAXC = 110;
  const critBody = S.instanced(S.geo.sphere(0.34, 14), S.mat('#ffffff'), MAXC, { colors: true });
  const critTuft = S.instanced(S.geo.cone(0.12, 0.34, 5), S.mat('#ff8a1e'), MAXC);
  const whites = S.instanced(S.geo.sphere(0.12, 8), S.mat('#ffffff', { basic: true }), MAXC * 2 + 20);
  const pupils = S.instanced(S.geo.sphere(0.07, 6), S.mat(INK, { basic: true }), MAXC * 2 + 20);
  const rays = S.instanced(S.geo.box(0.12, 0.5, 0.12), S.mat('#ffe14d', { basic: true }), 48);
  const ringGeo = new T.TorusGeometry(1.0, 0.09, 8, 36); mine.push(ringGeo);
  const selRing = new T.Mesh(ringGeo, S.mat('#ffcf33', { basic: true })); selRing.rotation.x = Math.PI / 2; S.scene.add(selRing); selRing.visible = false;
  const gapRing = new T.Mesh(ringGeo, S.mat('#ff5fa2', { basic: true })); gapRing.rotation.x = Math.PI / 2; S.scene.add(gapRing); gapRing.visible = false;
  // The open-gap marker (see buildVisuals): a pink dashed hole lying on the ground. One shared material, so
  // every open gap pulses together, in place (opacity + a small scale; nothing travels).
  const gapMarkProto = S.mat2d(3.3, 2.3, (g, w, hh) => {
    g.clearRect(0, 0, w, hh);
    g.fillStyle = 'rgba(255,47,134,.62)'; g.beginPath(); g.roundRect(10, 10, w - 20, hh - 20, 30); g.fill();
    g.setLineDash([22, 14]); g.lineWidth = 12; g.lineCap = 'round'; g.strokeStyle = '#1f1a2e'; g.stroke();
  }, { transparent: true });
  gapMarkProto.material = new T.MeshBasicMaterial({ map: gapMarkProto.material.map, transparent: true, depthWrite: false }); // unlit: full pink
  mine.push(gapMarkProto.material);
  gapMarkProto.visible = false; gapMarkProto.renderOrder = 3;
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,150,1)'); gr.addColorStop(0.45, 'rgba(255,220,90,.45)'); gr.addColorStop(1, 'rgba(255,220,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); mine.push(t); return t;
  })();

  // ── lamp rigs (pooled), counters, fan ──
  const lamps = [];
  for (let i = 0; i < 4; i++) {
    const g = S.group(); g.visible = false;
    S.cyl(0.46, 0.56, 0.5, { color: '#7d8aa3', parent: g, at: [0, 0.25, 0], seg: 14 });
    S.cyl(0.34, 0.4, 0.3, { color: '#c9ced9', parent: g, at: [0, 0.62, 0], seg: 14 });
    const glassMat = S.mat('#d2c8f0').clone();
    const body = S.group({ parent: g, at: [0, 0.8, 0] });
    const glass = new T.Mesh(S.geo.sphere(0.7, 18), glassMat); glass.position.y = 0.58; body.add(glass);
    const mouth = S.sphere(0.1, { color: INK, parent: body, at: [0, 0.42, 0.64], seg: 8 });
    const haloMat = new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
    const halo = new T.Sprite(haloMat); halo.position.y = 1.4; halo.scale.set(0.01, 0.01, 1); g.add(halo);
    lamps.push({ g, body, glass, glassMat, mouth, halo, haloMat, el: null, glow: 0, pin: null, zpin: null, wake: 0 });
  }
  const counters = [];
  for (let i = 0; i < 3; i++) {
    const g = S.group(); g.visible = false;
    S.box(1.35, 0.9, 1.0, { r: 0.18, color: '#2a2340', parent: g, at: [0, 0.45, 0] });
    S.box(1.0, 0.2, 0.8, { r: 0.08, color: '#2ee6e6', parent: g, at: [0, 0.95, 0] });
    counters.push({ g, el: null, pin: null, digit: null });
  }
  const fan = S.group(); fan.visible = false;
  S.cyl(0.12, 0.14, 2.0, { color: '#d9d3e6', parent: fan, at: [0, 1.0, 0], seg: 8 });
  const fanHead = S.group({ parent: fan, at: [0, 2.0, 0.15] });
  ['#ff5fa2', '#ffcf33', '#2ee6e6', '#8ec640'].forEach((c, k) => { const piv = S.group({ parent: fanHead }); piv.rotation.z = k * Math.PI / 2; S.box(0.42, 1.0, 0.08, { r: 0.04, color: c, parent: piv, at: [0, 0.5, 0] }); });
  S.sphere(0.16, { color: INK, parent: fanHead, at: [0, 0, 0.06] });

  // ── part props: little toys built from primitives, laid along the wire (local x = along the wire) ──
  const halfCyl = new T.CylinderGeometry(0.62, 0.62, 0.26, 18, 1, false, 0, Math.PI); mine.push(halfCyl);
  const halfCylIn = new T.CylinderGeometry(0.5, 0.5, 0.3, 18, 1, false, 0, Math.PI); mine.push(halfCylIn);
  const torus = new T.TorusGeometry(0.46, 0.08, 6, 22); mine.push(torus);
  function makePart(id, k = 0) {
    const g = new T.Group();
    const at = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
    const mesh = (geo, color) => new T.Mesh(geo, S.mat(color));
    const skin = (n) => SKIN[(k + n) % SKIN.length];
    switch (id) {
      case 'wire':
        at(mesh(S.geo.box(1.5, 0.34, 0.7, 0.12), INK), 0, 0.17, 0); g.userData.core = at(mesh(S.geo.box(1.52, 0.38, 0.44, 0.1), '#ff8a1e'), 0, 0.2, 0);
        for (const x of [-0.78, 0.78]) at(mesh(S.geo.box(0.42, 0.42, 0.62, 0.12), '#e8112d'), x, 0.24, 0);   // clip ends
        break;
      case 'foil':
        at(mesh(S.geo.box(1.85, 0.12, 0.95, 0.05), '#c9ced9'), 0, 0.08, 0);
        at(mesh(S.geo.box(0.7, 0.1, 0.5, 0.04), '#f4f6fb'), -0.35, 0.16, 0.12).rotation.y = 0.5;
        at(mesh(S.geo.box(0.6, 0.1, 0.4, 0.04), '#eef0f6'), 0.45, 0.15, -0.15).rotation.y = -0.4; break;
      case 'spoon': case 'sharedSpoon':
        at(mesh(S.geo.box(1.3, 0.12, 0.22, 0.05), '#c9ced9'), -0.25, 0.2, 0);
        at(mesh(S.geo.sphere(0.4, 12), '#e4e8f0'), 0.55, 0.18, 0).scale.set(1.15, 0.35, 0.85);
        if (id === 'sharedSpoon') { at(mesh(S.geo.sphere(0.24, 10), skin(0)), -0.85, 0.32, 0); at(mesh(S.geo.sphere(0.24, 10), skin(2)), 0.2, 0.36, 0.05); }
        break;
      case 'apple': {
        const o = at(new T.Mesh(halfCyl, S.mat('#e8112d')), 0, 0.14, 0.2); o.rotation.y = Math.PI / 2 * 0 + Math.PI;
        const i2 = at(new T.Mesh(halfCylIn, S.mat('#fff1c9')), 0, 0.15, 0.2); i2.rotation.y = Math.PI;
        at(mesh(S.geo.sphere(0.07, 6), '#5c3a21'), -0.15, 0.32, -0.1); at(mesh(S.geo.sphere(0.07, 6), '#5c3a21'), 0.15, 0.32, -0.1); break;
      }
      case 'dough':
        at(mesh(S.geo.sphere(0.6, 14), '#ff5fa2'), -0.15, 0.25, 0).scale.set(1.25, 0.55, 0.9);
        at(mesh(S.geo.sphere(0.36, 12), '#ff8fc0'), 0.45, 0.25, 0.1).scale.set(1, 0.6, 1); break;
      case 'person': {
        at(mesh(S.geo.cyl(0.26, 0.36, 0.95, 12), SHIRT[k % SHIRT.length]), 0, 0.5, 0);
        at(mesh(S.geo.sphere(0.32, 12), skin(0)), 0, 1.25, 0);
        at(mesh(S.geo.box(1.8, 0.16, 0.18, 0.06), SHIRT[k % SHIRT.length]), 0, 0.85, 0);
        at(mesh(S.geo.sphere(0.14, 8), skin(0)), -0.92, 0.85, 0); at(mesh(S.geo.sphere(0.14, 8), skin(0)), 0.92, 0.85, 0);
        g.userData.person = true; break;
      }
      case 'hands':
        at(mesh(S.geo.box(0.85, 0.2, 0.22, 0.08), skin(1)), -0.5, 0.35, 0).rotation.z = 0.25;
        at(mesh(S.geo.box(0.85, 0.2, 0.22, 0.08), skin(3)), 0.5, 0.35, 0).rotation.z = -0.25;
        at(mesh(S.geo.sphere(0.24, 10), skin(1)), -0.07, 0.5, 0); at(mesh(S.geo.sphere(0.22, 10), skin(3)), 0.12, 0.48, 0.06); break;
      case 'plasticFork':
        at(mesh(S.geo.box(1.0, 0.12, 0.2, 0.05), '#2ee6e6'), -0.45, 0.16, 0);
        at(mesh(S.geo.box(0.32, 0.12, 0.5, 0.05), '#2ee6e6'), 0.2, 0.16, 0);
        for (const z of [-0.18, 0, 0.18]) at(mesh(S.geo.box(0.5, 0.1, 0.08), '#2ee6e6'), 0.6, 0.16, z); break;
      case 'rubberBand': { const o = at(new T.Mesh(torus, S.mat('#9a47ff')), 0, 0.12, 0); o.rotation.x = Math.PI / 2; o.scale.set(1.6, 0.8, 1); break; }
      case 'craftStick': at(mesh(S.geo.box(1.75, 0.12, 0.38, 0.06), '#e9c98f'), 0, 0.1, 0); break;
      case 'air':
        for (const [x, s] of [[-0.35, 0.22], [0.05, 0.3], [0.42, 0.2]]) at(new T.Mesh(S.geo.sphere(1, 10), S.mat('#ffffff', { transparent: true, opacity: 0.7 })), x, 0.7, 0).scale.setScalar(s);
        break;
      default: break;
    }
    return g;
  }

  // ── game state ──
  const G = {
    level: Math.min(Math.max(ctx.level || 1, 1), levels.length), pz: 0, phase: 'boot', P: null,
    tracedFirst: 0, breaksL5: 0, predictions: [], completed: false, tests: 0, streak: 0, loops: 0,
    toy: false, toyDone: false, rung: 0, rungAt: -99, idle: 0, fails: 0, levelTraced: [], mood: 'happy', moodT: 0, sSay: 0, inset: null,
  };
  let run = 0, alive = true;
  const pz = () => G.P;

  function say(text, mood, ms) {
    sayEl.textContent = text || '';
    bubblePin.show(!!text);
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    if (mood) setMood(mood);
    if (text) hud.describe(text);
    if (ms) { const my = ++G.sayN; kit.after(ms, () => { if (G.sayN === my) bubblePin.show(false); }); } else G.sayN++;
  }
  G.sayN = 0;
  function setMood(m, hold = 2.4) { ohm.setMood(m); G.moodT = hold; }
  function staticSay(text, ms = 3500) {
    sSayEl.textContent = text || ''; sBubblePin.show(!!text);
    if (text) { const my = ++G.sSay; kit.after(ms, () => { if (G.sSay === my) sBubblePin.show(false); }); }
  }
  const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));

  // ── build a live puzzle from data (layout in spec stage px, drawn in world units) ──
  function build(def) {
    const poly = SHAPES[def.shape] || SHAPES.ring;
    const samples = resample(poly);
    const L = (samples.length - 1) * STEP;
    const at = (s) => samples[Math.max(0, Math.min(samples.length - 1, Math.round(s / STEP)))];
    const tangent = (s) => { const a = at(Math.max(0, s - 8)), c = at(Math.min(L, s + 8)); return Math.atan2(-(c[1] - a[1]), c[0] - a[0]); };
    const N = def.path.length;
    const slots = {};
    const els = parsePath(def.path).map(({ kind, arg }, i) => {
      const s = ((i + 0.5) / N) * L;
      const e = { kind, arg, s, pos: at(s), ry: tangent(s), i, main: true };
      if (kind === 'slot') { slots[arg] = slots[arg] || { id: arg, part: (def.slots && def.slots[arg] && def.slots[arg].start) || 'empty', el: e }; e.slot = slots[arg]; }
      return e;
    });
    // Branches: dead ends leaving at element `at`, at a right angle, away from the loop's middle.
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const branches = (def.branches || []).map((b) => {
      const base = els[b.at] ? els[b.at].pos : samples[0];
      const a = at(Math.max(0, els[b.at].s - 8)), c = at(Math.min(L, els[b.at].s + 8));
      let nx = -(c[1] - a[1]), ny = c[0] - a[0];
      if (Math.abs(nx) >= Math.abs(ny)) { nx = Math.sign(nx) || 1; ny = 0; } else { ny = Math.sign(ny) || 1; nx = 0; }
      if ((base[0] + nx * 10 - mid[0]) ** 2 + (base[1] + ny * 10 - mid[1]) ** 2 < (base[0] - mid[0]) ** 2 + (base[1] - mid[1]) ** 2) { nx = -nx; ny = -ny; }
      // Pick the first axis direction (away from the middle first) that stays on the yard and never runs along
      // or across the loop's own wire: a dead end must look like a dead end.
      const reach = BRANCH_STEP * b.path.length;
      const clearance = (dx, dy) => {
        const ex = base[0] + dx * reach, ey = base[1] + dy * reach;
        if (ex < 40 || ex > 920 || ey < 30 || ey > 470) return -1;
        let c = Infinity;
        for (let d = 44; d <= reach; d += 8) c = Math.min(c, distToPoly(poly, base[0] + dx * d, base[1] + dy * d));
        return c;
      };
      // sideways (x) dead ends read best through the tilted camera; depth-wise ones hide behind lamps
      const tries = [[nx, ny], [-nx, -ny], [ny, nx], [-ny, -nx]].map(([dx, dy], k) => ({ d: [dx, dy], c: clearance(dx, dy), k }))
        .filter((o) => o.c >= 34).sort((A, B) => (Math.abs(B.d[0]) - Math.abs(A.d[0])) || (A.k - B.k));
      const pick = tries.length ? tries[0].d : [nx, ny];
      nx = pick[0]; ny = pick[1];
      const bry = Math.atan2(-ny, nx);
      const bel = parsePath(b.path).map(({ kind, arg }, k) => {
        const e = { kind, arg, pos: [base[0] + nx * BRANCH_STEP * (k + 1), base[1] + ny * BRANCH_STEP * (k + 1)], ry: bry, main: false, bs: BRANCH_STEP * (k + 1) };
        if (kind === 'slot') { slots[arg] = { id: arg, part: (def.slots && def.slots[arg] && def.slots[arg].start) || 'empty', el: e }; e.slot = slots[arg]; }
        return e;
      });
      return { base, end: bel.length ? bel[bel.length - 1].pos : base, els: bel, dir: [nx, ny], len: reach };
    });
    const slotOrder = [...els.filter((e) => e.slot), ...branches.flatMap((b) => b.els.filter((e) => e.slot))].map((e) => e.slot)
      .filter((s, i, arr) => arr.indexOf(s) === i);
    const tray = trayOf(def);
    const gapS = els.filter((e) => e.kind === 'slot' || e.kind === 'fixed').map((e) => e.s);
    const solidS = els.filter((e) => e.kind === 'lamp' || e.kind === 'counter' || e.kind === 'fan').map((e) => e.s);
    const dots = [];
    for (let s = DOT_GAP / 2; s < L; s += DOT_GAP) dots.push(s);
    return { def, poly, samples, L, at, els, slots, slotOrder, sel: 0, tray, branches, gapS, solidS, dots,
      holdMs: holdFor(def.holdMs || holdDefault), offset: 0, held: 0, running: false, silence: 0, trace: null,
      choice: def.type === 'count' ? 0 : 1, locked: false, breaks: new Set(), counts: 0,
      tested: false, traced: false, confused: 0, failed: false, script: def.guided && Array.isArray(def.script) ? 0 : -1, solved: false, notice: null, revealed: {} };
  }
  const slotMap = (p) => Object.fromEntries(Object.values(p.slots).map((s) => [s.id, s.part]));
  function partAt(e) { return e.kind === 'slot' ? e.slot.part : e.kind === 'fixed' ? e.arg : null; }
  function firstGapEl(p) { const i = firstGap(p.def, slotMap(p), parts); return i < 0 ? null : p.els[i]; }
  const complete = (p) => !firstGapEl(p);

  // ── visuals for the live puzzle ──
  let Y = null;     // { group, pins: [], slotVis: {id: {...}}, fixedVis: [], trayVis: [] }
  const W = (pt, y = 0) => V3(wx(pt[0]), y, wz(pt[1]));
  function clearVisuals() {
    clearChips();
    if (!Y) return;
    for (const pn of Y.pins) pn.remove();
    S.scene.remove(Y.group);
    for (const l of lamps) { l.g.visible = false; l.el = null; }
    for (const c of counters) { c.g.visible = false; c.el = null; }
    fan.visible = false;
    selRing.visible = false; gapRing.visible = false;
    Y = null;
  }
  function addPin(content, target, o) { const pn = S.pin(content, target, o); Y.pins.push(pn); return pn; }
  function buildVisuals(p) {
    clearVisuals();
    Y = { group: S.group(), pins: [], slotVis: {}, fixedVis: [], trayVis: [], qPins: [], lampN: 0 };
    // wires: main loop (with gaps cut out under every slot/fixed part) + leads to the board + branches
    const segs = [], joints = [], plugAt = [];
    const gaps = p.gapS.map((s) => [s - GAP_HALF, s + GAP_HALF]);
    for (const w of wirePieces(p.poly, gaps)) segs.push({ w, main: true });
    p.poly.slice(1, -1).forEach((pt, i) => { const s = p.poly.slice(0, i + 2).reduce((a, q, j, arr) => a + (j ? Math.hypot(q[0] - arr[j - 1][0], q[1] - arr[j - 1][1]) : 0), 0); if (!gaps.some(([a, b]) => s > a - 4 && s < b + 4)) joints.push({ pt, main: true }); });
    for (const s of p.gapS) { plugAt.push(p.at(s - GAP_HALF), p.at(s + GAP_HALF)); }
    for (const b of p.branches) {
      const bgaps = b.els.filter((e) => e.kind === 'slot' || e.kind === 'fixed').map((e) => [e.bs - GAP_HALF, e.bs + GAP_HALF]);
      for (const w of wirePieces([b.base, b.end], bgaps)) segs.push({ w, main: false });
      for (const e of b.els) if (e.kind === 'slot' || e.kind === 'fixed') { const [nx, ny] = b.dir; plugAt.push([e.pos[0] - nx * GAP_HALF, e.pos[1] - ny * GAP_HALF], [e.pos[0] + nx * GAP_HALF, e.pos[1] + ny * GAP_HALF]); }
      joints.push({ pt: b.base, main: true });
    }
    Y.segs = segs; Y.joints = joints;
    // leads from the board pads to the loop ends (crossed when the leads are swapped)
    const kP = [BOARD.keyX, wz(K[1])], eP = [BOARD.earthX, wz(E[1])];
    const lead = (a, b, y) => Y.leads.push({ a, b, y });
    Y.leads = [];
    if (p.def.swapLeads) { lead(kP, [wx(E[0]) + 0.2, wz(E[1])], 0); lead(eP, [wx(K[0]) + 0.2, wz(K[1])], 0.35); } else { lead(kP, [wx(K[0]) + 0.2, wz(K[1])], 0); lead(eP, [wx(E[0]) + 0.2, wz(E[1])], 0); }
    plugs.count(0);
    plugAt.forEach((pt, i) => plugs.set(i, wx(pt[0]), 0.17, wz(pt[1])));
    plugs.count(plugAt.length); plugs.commit();
    // elements
    let lampI = 0, cntI = 0, slotK = 0;
    const allEls = [...p.els, ...p.branches.flatMap((b) => b.els)];
    for (const e of allEls) {
      const pos = W(e.pos);
      if (e.kind === 'lamp' && lampI < lamps.length) {
        const L0 = lamps[lampI++]; L0.el = e; L0.g.visible = true; L0.g.position.copy(pos); L0.glow = 0; L0.wake = 0;
        const big = e.arg === 'GATE'; L0.g.scale.setScalar(big ? 1.3 : 1);
        L0.dead = e.arg === 'decoy' || !e.main;
        const name = L0.dead ? 'DEAD END' : big ? 'GATE' : `LAMP ${e.arg}`;
        L0.pin = L0.dead ? addPin(name, () => V3(L0.g.position.x, 2.4, L0.g.position.z), { cls: 's25-pill sy-lamp is-dead', anchor: 'bottom' })
          : addPin(name, () => V3(L0.g.position.x, 0.2, L0.g.position.z + 1.05), { cls: 's25-pill sy-lamp', anchor: 'top' });
        L0.zpin = addPin('<span>Z</span><span>z</span><span>z</span>', () => V3(L0.g.position.x + 0.55, 2.35 * L0.g.scale.y, L0.g.position.z), { cls: 'sy-z', html: true, anchor: 'bottom-left' });
      } else if (e.kind === 'counter' && cntI < counters.length) {
        const c = counters[cntI++]; c.el = e; c.g.visible = true; c.g.position.copy(pos); c.g.rotation.y = e.ry;
        c.digit = document.createElement('div'); c.digit.className = 'sy-count'; c.digit.textContent = '0';
        c.pin = addPin(c.digit, () => V3(c.g.position.x, 1.2, c.g.position.z), { anchor: 'bottom' });
      } else if (e.kind === 'fan') {
        fan.visible = true; fan.position.copy(pos);
        addPin('FAN', () => V3(fan.position.x, 0.2, fan.position.z + 0.9), { cls: 's25-pill sy-lamp', anchor: 'top' });
      } else if (e.kind === 'slot' || e.kind === 'fixed') {
        const vis = { e, g: S.group({ parent: Y.group, at: [pos.x, 0, pos.z] }), prop: null, pop: 0, k: slotK++ };
        vis.g.rotation.y = e.ry;
        vis.base = S.box(1.95, 0.1, 1.3, { r: 0.05, color: e.kind === 'fixed' ? '#8a8399' : '#3a344d', parent: vis.g, at: [0, 0.05, 0] });
        if (e.kind === 'slot' && e.main) {
          // An open gap must read as OPEN at a glance (QA): the cable visibly stops, a pink dashed hole pulses
          // in place and a GAP pill sits over it. Nothing travels: spec §1 (no dot moves while there is a gap).
          vis.gapMark = gapMarkProto.clone(); vis.gapMark.visible = false; vis.gapMark.position.set(0, 0.17, 0); vis.g.add(vis.gapMark);
          vis.gapPin = addPin('GAP', () => V3(vis.g.position.x, 1.15, vis.g.position.z), { cls: 's25-pill sy-gappill', anchor: 'bottom' });
          vis.gapPin.show(false);
        }
        const pill = document.createElement('div'); pill.className = 's25-pill sy-part';
        vis.pill = pill;
        vis.pin = addPin(pill, () => V3(vis.g.position.x, 0.1, vis.g.position.z + 0.85), { anchor: 'top' });
        if (e.kind === 'slot') { Y.slotVis[e.slot.id] = vis; }
        else Y.fixedVis.push(vis);
        setProp(vis, partAt(e), false);
      }
    }
    Y.lampN = lampI;
    renderTray(false);
    refreshPills();
  }
  function setProp(vis, id, animate = true) {
    if (vis.prop) vis.g.remove(vis.prop);
    vis.prop = makePart(id, vis.k + (vis.e.kind === 'fixed' ? 2 : 0));
    vis.g.add(vis.prop);
    vis.part = id;
    vis.prop.position.y = PROP_Y;
    if (animate && !RM) { vis.drop = 1; vis.prop.position.y = 2.2; }
    vis.pop = 0.35;
  }
  function renderTray(animate) {
    if (!Y) return;
    for (const tv of Y.trayVis) { S.scene.remove(tv.g); tv.pin.remove(); Y.pins.splice(Y.pins.indexOf(tv.pin), 1); }
    Y.trayVis = [];
    const p = pz();
    const items = p ? p.tray.filter((x) => !EMPTYISH.has(x)) : [];
    const showShelf = !!(p && (items.length || p.def.type === 'fix' || p.def.type === 'break')) && !G.toy && G.phase !== 'maker';
    trayTag.show(showShelf); shelf.visible = showShelf;
    items.forEach((id, i) => {
      const x = 0.8 + (i - (items.length - 1) / 2) * (items.length >= 4 ? 3.6 : 4.7);
      const g = S.group({ at: [x, 0.4, TRAY_Z - 0.25] });
      const prop = makePart(id, i + 3); prop.scale.setScalar(1.05); prop.rotation.x = 0.55; g.add(prop);
      if (animate && !RM) { prop.position.y = 2; kit.tween(prop.position, { y: 0 }, 380, 'bounce'); }
      const pin = addPin(partOf(id).label, () => V3(x, 0.45, TRAY_Z + 0.78), { cls: 's25-pill sy-part sy-trayitem' });
      Y.trayVis.push({ g, pin, id });
    });
  }
  function refreshPills() {
    const p = pz(); if (!p || !Y) return;
    const selSlot = (G.phase === 'fix' || G.phase === 'maker') && !G.toy ? p.slotOrder[p.sel] : null;
    for (const vis of [...Object.values(Y.slotVis), ...Y.fixedVis]) {
      const part = partAt(vis.e), empty = EMPTYISH.has(part);
      const sel = vis.e.slot && vis.e.slot === selSlot;
      const revealed = !isBridge(part) && (p.revealed[vis.e.slot ? vis.e.slot.id : 'f' + vis.e.i] || vis.e === p.notice);
      const label = partOf(part).label;
      vis.pill.className = 's25-pill sy-part' + (empty ? ' is-empty' : revealed ? ' is-no' : '') + (sel ? ' is-sel' : '') + (vis.e === p.notice ? ' is-gap' : '');
      vis.pill.innerHTML = (sel ? '<span class="s25-key">↑</span>' : '') + esc(empty ? (part === 'air' ? 'not touching' : '? nothing') : label) + (sel ? '<span class="s25-key">↓</span>' : '');
      if (vis.gapMark) {
        const open = empty && showGapMarks();
        vis.gapMark.visible = open; vis.gapPin.show(open); vis.base.visible = !open;
      }
    }
  }
  // Empty main-path slots are marked while you build or break (not in PREDICT, where spotting it is the task,
  // and not in a friend's remix yard, where the gap is meant to be hidden).
  const showGapMarks = () => G.phase === 'fix' && !G.toy && !G.remixPlaying;
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

  // ── choices (predict / count) ──
  let choiceWrap = null, choicePin = null;
  function showChoices(p) {
    hideChoices();
    if (p.def.type !== 'predict' && p.def.type !== 'count') return;
    choiceWrap = document.createElement('div'); choiceWrap.className = 'sy-choices';
    const xs = p.poly.map((q) => q[0]), ys = p.poly.map((q) => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (p.def.type === 'count') {
      choiceWrap.style.gridTemplateColumns = '1fr 1fr';
      (p.def.choices || []).forEach((ch) => { const d = document.createElement('div'); d.className = 'sy-choice is-word'; d.textContent = ch; choiceWrap.appendChild(d); });
    } else {
      choiceWrap.style.gridTemplateColumns = '1fr 1fr';
      for (const [w, k] of [['GAP', '←'], ['LOOP', '→']]) {
        const d = document.createElement('div'); d.className = 'sy-choice';
        d.innerHTML = k === '←' ? `<span class="s25-key">${k}</span>${w}` : `${w}<span class="s25-key">${k}</span>`;
        choiceWrap.appendChild(d);
      }
    }
    choicePin = S.pin(choiceWrap, () => V3(wx(cx), 0.5, wz(cy) + 0.2));
    updateChoices();
  }
  function hideChoices() { if (choicePin) { choicePin.remove(); choicePin = null; choiceWrap = null; } }
  function updateChoices() {
    const p = pz(); if (!choiceWrap || !p) return;
    [...choiceWrap.children].forEach((d, i) => {
      d.classList.toggle('is-sel', i === p.choice);
      d.classList.toggle('is-dim', p.locked && i !== p.choice);
      if (p.locked && i === p.choice && !d.dataset.ok) { d.dataset.ok = 1; d.append(' ✓'); }
    });
  }

  // ── level / puzzle flow ──
  async function start() {
    const my = ++run;
    G.phase = 'cards';
    hud.level(0, 0);
    if (isRemix) return remixStart(my);
    if (G.level === 1 && G.pz === 0 && !G.toyDone) return toy();
    await S.card({ kind: 'intro', kicker: 'SPARK WORKS', title: 'Close the loop!', lines: ['Fill the gaps. Then HOLD your key.', { text: 'BUILDER: ← → pick a slot, ↑ ↓ change its part. PLAYER: hold the KEY pad (SPACE).', small: true }],
      keys: [{ key: 'space', label: 'LET\'S GO', primary: true }] });
    if (my !== run) return;
    levelStart(my);
  }
  // Toy first (Look & Feel v2): a closed toy loop with two lamps and a fan to poke, no goal, ~15 s.
  function toy() {
    G.toy = true; G.toyT = 0; G.toyTests = 0; G.toyEnding = false;
    G.P = build({ type: 'fix', shape: 'ring', path: ['wire', 'lamp:A', 'wire', 'fan:1', 'wire', 'lamp:B', 'wire'] });
    buildVisuals(G.P);
    G.phase = 'fix';
    hud.title(`${qTitle} · free play`);
    topEl.innerHTML = '<b>FREE PLAY</b> Hold SPACE. Let go. Again!';
    railFor();
    say('A toy loop! Hold SPACE and watch the sparks run.', 'happy');
    S.rail.glow('space', true);
  }
  async function endToy() {
    const my = run;
    G.toyEnding = true; G.toy = false; G.toyDone = true; G.phase = 'cards';
    S.rail.glow('space', false);
    await S.card({ kind: 'toyEnd', kicker: 'SPARK WORKS', title: 'Now fix the yard!', lines: ['Some loops have gaps. Fill them, then HOLD your key.', { text: 'BUILDER: ← → pick a slot, ↑ ↓ change its part. PLAYER: hold the KEY pad (SPACE).', small: true }],
      keys: [{ key: 'space', label: 'LET\'S GO', primary: true }] });
    if (my !== run) return;
    levelStart(my);
  }
  async function levelStart(my) {
    const lv = levels[G.level - 1];
    hud.level(G.level, levels.length);
    hud.title(`${qTitle} · ${lv.name}`);
    G.phase = 'cards';
    G.levelTraced = [];
    await S.card({ kind: 'levelIntro', kicker: `LEVEL ${G.level} OF ${levels.length}`, title: lv.name, lines: [lv.newIdea || ''], keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (my !== run) return;
    startPuzzle();
  }
  function startPuzzle() {
    const lv = levels[G.level - 1];
    G.P = build(lv.puzzles[G.pz]);
    const p = G.P, t = p.def.type;
    buildVisuals(p);
    gate.visible = G.level === levels.length && !isRemix; gateS.open = 0;
    G.rung = 0; G.rungAt = -99; G.idle = 0; G.fails = 0;
    G.hintType = (C.hints && C.hints[t]) ? t : 'fix';
    hideHelp();
    G.phase = t === 'predict' || t === 'count' ? 'choose' : 'fix';
    showChoices(p);
    refreshPills();
    topEl.innerHTML = topText(p);
    S.hud.set('breaks', t === 'break' ? `${p.breaks.size}/${p.def.need || 2}` : null);
    railFor();
    if (p.script >= 0) say(p.def.script[0].say, 'happy');
    else say(p.def.ask || (t === 'fix' ? 'Fill every gap, then hold your key.' : ''), 'happy');
    twist(p);
    guideGlow();
  }
  function topText(p) {
    const t = p.def.type;
    if (t === 'predict') return p.locked ? '<b>PREDICT</b> Now HOLD your key to find out.' : '<b>PREDICT</b> Will it light? Pick GAP or LOOP.';
    if (t === 'count') return p.locked ? '<b>COUNT</b> HOLD your key and watch.' : '<b>COUNT</b> Which counter counts the most?';
    if (t === 'break') return `<b>BREAK IT</b> Take out ONE wire. Find ${p.def.need || 2} places.`;
    if (G.remixPlaying) return '<b>FRIEND\'S YARD</b> Find the hidden gap.';
    return '<b>FIX</b> Fill the gaps. Then HOLD your key.';
  }
  function railFor() {
    const p = pz();
    const choose = G.phase === 'choose';
    const fixy = (G.phase === 'fix' || G.phase === 'maker') && p && p.slotOrder.length && !G.toy;
    S.rail.off('left', !(choose || fixy)); S.rail.off('right', !(choose || fixy));
    S.rail.off('up', !fixy); S.rail.off('down', !fixy);
    S.rail.off('click', !!G.toy);
  }
  function guideGlow() {
    for (const k of ['left', 'right', 'up', 'down', 'space', 'click']) S.rail.glow(k, false);
    const p = pz(); if (!p) return;
    if (G.toy) { S.rail.glow('space', true); return; }
    const w = scriptWait();
    if (w === 'space-held' || w === 'lit' || w === 'next') S.rail.glow('space', true);
    else if (w === 'slot-filled') S.rail.glow('up', true);
    else if (G.phase === 'choose') S.rail.glow('space', true);
  }

  // A little surprise at the start of each burst (v2: bursts with twists). Cosmetic only.
  function twist(p) {
    if (RM || G.remixPlaying) return;
    if (G.level === levels.length && G.pz === 0) return staticTangles(p);
    const n = (G.level * 7 + G.pz * 3) % 4;
    if (n === 0) { // DELIVERY: the parts drop in from the sky
      for (const vis of Object.values(Y.slotVis)) { vis.drop = 1.2; vis.prop.position.y = 3; }
      renderTray(true);
      S.shout('DELIVERY!', V3(0, 3, 4), { color: '#2ee6e6', size: 44 }); sfx.sweep(1200, 400, 0.35, 'triangle', 0.07); S.bump(3);
    } else if (n === 1) staticPhotobomb();
    else if (n === 2) { // the lamps yawn
      for (const l of lamps) if (l.el) l.wake = 1;
      S.shout('YAWN…', lamps[0].el ? lamps[0].g.position.clone().add(V3(0, 3, 0)) : null, { color: '#ffe14d', size: 40 });
      sfx.sweep(300, 180, 0.6, 'sine', 0.08);
    } else { ohm.hop(1.1); S.shout('GO!', V3(OHM[0], 5.4, OHM[2]), { color: '#8ec640', size: 48 }); sfx.chord([67, 72], 0.2, 'triangle', 0.1); G.blinkAll = 0.25; }
  }
  async function staticPhotobomb() {
    const p = stat.obj.position;
    stat.setMood('proud'); stat.hop(1.2, 380);
    sfx.sweep(900, 1400, 0.15, 'square', 0.05);
    await kit.tween(p, { x: -7, z: 6.2 }, 700, 'inOut');
    staticSay('Hee hee! Nice yard.', 1600);
    stat.hop(1.0);
    await kit.after(500);
    await kit.tween(p, { x: STATIC_HOME[0], z: STATIC_HOME[2] }, 700, 'inOut');
    stat.setMood('happy');
  }
  async function staticTangles(p) {
    const my = run;
    staticSay('I tangled it! Hee hee.', 3000);
    stat.setMood('proud');
    S.shout('TANGLED!', V3(0, 3.4, 0), { color: '#9a47ff', size: 52 });
    const bad = p.els.filter((e) => (e.kind === 'slot' || e.kind === 'fixed') && !isBridge(partAt(e)));
    if (p.slots.x) bad.push(p.slots.x.el);
    const sp = stat.obj.position;
    for (const e of bad) {
      if (my !== run) return;
      const w = W(e.pos);
      await kit.tween(sp, { x: w.x + 0.9, z: w.z + 1.1 }, 380, 'inOut');
      stat.hop(1.0); S.burst(V3(w.x, 0.8, w.z), { count: 14, colors: ['#9a47ff', '#ffffff', '#ff5fa2'] }); sfx.noise(0.12, { filter: 3000, gain: 0.06 });
      await kit.after(160);
    }
    if (my !== run) return;
    await kit.tween(sp, { x: STATIC_HOME[0], z: STATIC_HOME[2] }, 600, 'inOut');
    stat.setMood('happy');
  }

  async function solved() {
    const my = run, p = pz();
    if (p.solved) return;
    p.solved = true;
    const tf = !!(p.traced && p.tracedBeforeTest);
    if (tf) G.tracedFirst++;
    G.levelTraced.push(tf);
    G.streak = p.failed ? 0 : G.streak + 1;
    G.loops++;
    S.hud.set('loops', G.loops); S.hud.flash('loops');
    S.hud.set('traced', '★' + G.tracedFirst); if (tf) S.hud.flash('traced');
    S.hud.set('combo', G.streak >= 2 ? 'x' + G.streak : null); if (G.streak >= 2) S.hud.flash('combo');
    G.phase = 'cards';
    hideHelp();
    hud.caption('', 1);
    S.hitPause(110); S.bump(5);
    setMood('proud', 4); ohm.hop(1.2, 420);
    const gateLvl = G.level === levels.length && !isRemix;
    if (gateLvl) await openGate();
    else {
      S.shout(['LOOP!', 'LIT!', 'SPARK ON!', 'HOME!'][(G.loops + G.pz) % 4], V3(0, 3.5, 0), { color: '#ffe14d', size: 66 });
      for (const l of lamps) if (l.el && !l.dead) S.burst(l.g.position.clone().add(V3(0, 1.6, 0)), { count: 26, up: 8 });
      sfx.good(); sfx.chord([60, 64, 67, 72], 0.5, 'triangle', 0.14, 0.12);
    }
    await kit.after(1000);
    if (my !== run) return;
    if (isRemix) return remixSolved(my);
    const lv = levels[G.level - 1];
    const L = [p.def.after || ''];
    if (p.def.type === 'predict' && p.guess) L.push({ text: `You said: ${p.guess.toUpperCase()}. It was: ${p.def.answer === 'loop' ? 'a LOOP' : 'a GAP'}.`, small: true });
    if (tf) L.push({ text: 'You traced it before testing. Like a real engineer!', small: true });
    const k = await S.card({ kind: 'after', kicker: `YARD ${G.pz + 1} OF ${lv.puzzles.length}`, title: kit.praise(), lines: L,
      keys: [{ key: 'space', label: 'NEXT', primary: true }] });
    if (my !== run) return;
    void k;
    G.pz++;
    if (G.pz < lv.puzzles.length) return startPuzzle();
    ctx.progress(G.level / levels.length, `level ${G.level} done`);
    if (G.level < levels.length) {
      const n = G.levelTraced.filter(Boolean).length;
      const stars = 2 + (n * 2 >= G.levelTraced.length ? 1 : 0);
      sfx.win();
      await S.card({ kind: 'levelDone', kicker: `LEVEL ${G.level} DONE`, title: lv.name, stars: [stars, 3],
        lines: [lv.newIdea || '', { text: `Traced before testing: ${n} of ${G.levelTraced.length}.${stars < 3 ? ' Press CLICK to trace first!' : ''}`, small: true }],
        keys: [{ key: 'space', label: 'NEXT LEVEL', primary: true }] });
      if (my !== run) return;
      G.level++; G.pz = 0;
      return levelStart(my);
    }
    finish();
  }
  async function openGate() {
    gate.visible = true;
    hud.caption(caps.gate || 'clunk: the gate lamp comes on', 2200);
    sfx.note(36, 0.8, 'triangle', 0.25); sfx.drum('kick', 1);
    await kit.tween(gateS, { open: 1 }, RM ? 10 : 900, 'out');
    S.shout('GATE OPEN!', V3(-6, 6, -7), { color: '#8ec640', size: 64 });
    S.burst(V3(-9.2, 4, -7), { count: 60, up: 10, speed: 9 });
    sfx.win();
  }
  async function finish() {
    const my = run;
    const stars = 1 + (G.tracedFirst >= 4 ? 1 : 0) + (G.breaksL5 >= 3 ? 1 : 0);
    G.phase = 'done';
    if (!G.completed) {
      G.completed = true;
      ctx.complete({ stars, data: { tracedFirst: G.tracedFirst, breaks: G.breaksL5, predictions: G.predictions } });
    }
    setMood('proud', 10);
    await kit.cards.finish({ stars, title: 'The gate is open!', lines: ['You were part of every loop.', stars < 3 ? 'Stars: trace before you test, and find a third break.' : 'Every star! Trace, test, fix.'] });
    if (my !== run || !alive) return;
    G.level = 1; G.pz = 0; G.tracedFirst = 0; G.breaksL5 = 0; G.loops = 0; G.streak = 0;
    S.hud.set('loops', 0); S.hud.set('traced', '★0'); S.hud.set('combo', null);
    start();
  }

  // ── input ──
  function scriptWait() { const p = pz(); return p && p.script >= 0 && p.def.script[p.script] ? p.def.script[p.script].wait : null; }
  function scriptEvent(evt) {
    const p = pz();
    if (!p || p.script < 0 || scriptWait() !== evt) return;
    p.script++;
    const step = p.def.script[p.script];
    if (step) say(step.say, evt === 'space-held' ? 'surprised' : 'happy'); else p.script = -1;
    guideGlow();
  }
  const canAct = () => !S.cardOpen && !kit.cards.open && G.phase !== 'cards' && G.phase !== 'done';
  function moveSel(d) {
    const p = pz(); if (!p || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'choose' && !p.locked) {
      const n = p.def.type === 'count' ? (p.def.choices || []).length : 2;
      p.choice = (p.choice + d + n) % n; sfx.note(67 + p.choice * 2, 0.07, 'triangle', 0.14);
      updateChoices(); return;
    }
    if ((G.phase !== 'fix' && G.phase !== 'maker') || !p.slotOrder.length || G.toy) { sfx.tick(); return; }
    p.sel = (p.sel + d + p.slotOrder.length) % p.slotOrder.length;
    sfx.note(64 + p.sel * 2, 0.07, 'triangle', 0.14);
    const vis = Y.slotVis[p.slotOrder[p.sel].id]; if (vis) vis.pop = 0.25;
    refreshPills();
  }
  function cyclePart(d) {
    const p = pz(); if (!p || !canAct()) return;
    G.idle = 0;
    if ((G.phase !== 'fix' && G.phase !== 'maker') || p.running || G.toy) { sfx.tick(); return; }
    const slot = p.slotOrder[p.sel]; if (!slot) return;
    if (p.trace) p.trace = null;          // changing a part stops Ohm's trace: the yard changed
    clearChips();
    if (p.confused > 0) { p.confused = 0; hideQ(); }
    let next;
    if (G.phase === 'maker') {
      const avail = remixCfg.partsAllowed.filter((x) => parts[x]);
      const cur = Math.max(0, avail.indexOf(slot.part));
      next = avail[(cur + d + avail.length) % avail.length];
    } else {
      const avail = cycleOptions(slotMap(p), slot.id, p.tray, parts);
      const cur = EMPTYISH.has(slot.part) ? 0 : avail.indexOf(slot.part);
      next = avail[(cur + d + avail.length) % avail.length];
      if (!EMPTYISH.has(slot.part)) p.tray.push(slot.part);
      if (!EMPTYISH.has(next)) p.tray.splice(p.tray.indexOf(next), 1);
    }
    if (next === 'empty' && slot.part === 'air' && G.phase !== 'maker') next = 'air';    // the air gap stays "not touching"
    slot.part = next;
    p.notice = null; delete p.revealed[slot.id];
    gapRing.visible = false;             // the old "gap here" ring is stale once a part changes (it read as a gap over a filled slot)
    const vis = Y.slotVis[slot.id];
    setProp(vis, next, true);
    S.burst(V3(vis.g.position.x, 0.6, vis.g.position.z), { count: 10, up: 4, speed: 3, size: 0.7, colors: ['#ffffff', '#ffcf33', '#ff8a1e'] });
    sfx.note(60 + (Object.keys(parts).indexOf(next) % 12) * 2, 0.1, 'triangle', 0.16);
    hud.caption(caps.place || 'click: a part drops in', 1100);
    renderTray(false);
    refreshPills();
    if (p.def.type === 'break') {
      const out = p.slotOrder.filter((s) => EMPTYISH.has(s.part)).length;
      if (out > 1) say('One gap is enough. Put one back.', 'puzzled');
    }
    if (isBridge(next) && slot.el.main) scriptEvent('slot-filled');
  }
  function pressSpace() {
    const p = pz(); if (!p || !canAct()) return;
    G.idle = 0;
    if (scriptWait() === 'next') { scriptEvent('next'); return; }
    if (G.phase === 'choose' && !p.locked) {
      p.locked = true; sfx.good();
      p.guess = p.def.type === 'predict' ? (p.choice ? 'loop' : 'gap') : null;
      if (p.def.type === 'predict') G.predictions.push({ id: `${G.level}.${G.pz + 1}`, guess: p.guess, truth: p.def.answer });
      say('Hold your key to find out.', 'surprised');
      G.phase = 'fix';
      updateChoices(); topEl.innerHTML = topText(p); railFor(); guideGlow();
      return;
    }
    if ((G.phase !== 'fix' && G.phase !== 'maker') || p.silence > 0) return;
    if (p.trace) p.trace = null;          // testing stops the trace
    clearChips();
    G.tests++;
    if (G.toy) G.toyTests++;
    if (!p.tested && p.traced) p.tracedBeforeTest = true;
    p.tested = true;
    // what was tested is now known: non-bridges get their dashed outline
    for (const s of Object.values(p.slots)) if (!isBridge(s.part)) p.revealed[s.id] = true;
    for (const e of p.els) if (e.kind === 'fixed' && !isBridge(e.arg)) p.revealed['f' + e.i] = true;
    hideQ();
    if (complete(p)) {
      p.running = true; p.held = 0; p.lastSec = 0; p.confused = 0; p.notice = null; hideQ();
      hud.caption(caps.hold || 'hum: the loop is closed', 0);
      say(G.toy ? 'Every spark runs at once! Now let go.' : lines.lit, 'proud');
      S.bump(3); S.hitPause(60);
      sfx.chord([48, 55, 60], 0.35, 'triangle', 0.12);
      for (const l of lamps) if (l.el && !l.dead) S.burst(l.g.position.clone().add(V3(0, 1.5, 0)), { count: 16, up: 6, colors: ['#ffe14d', '#ffffff', '#ffcf33'] });
      stat.setMood('worried'); stat.squash(0.3);
      if (!G.toy && Math.random() < 0.5) staticSay(['Aw. It works.', 'Hmph. Shiny.', 'No fair!'][G.tests % 3], 1500);
    } else {
      // Real silence for 600 ms: nothing moves anywhere. Then the confused huddle and the trace.
      p.silence = 0.6; p.failed = true; G.fails++;
      hud.caption(caps.nothing || 'silence: nothing moves', 2000);
    }
    refreshPills();
  }
  function releaseSpace() {
    const p = pz(); if (!p) return;
    if (scriptWait() === 'space-held' && p.tested) scriptEvent('space-held');
    if (p.running && !p.solved) {
      p.running = false;
      setMood('happy');
      stat.setMood('happy');
      if (G.toy) say('They all stopped at once. You let go, so the loop opened!', 'surprised');
      else if (p.held * 1000 < p.holdMs && !p.letGoSaid) { p.letGoSaid = true; say(lines.letGo, 'surprised'); }
      hud.caption('', 1);
    }
  }
  function startTrace(auto) {
    const p = pz(); if (!p || p.running || p.trace || !canAct() && !auto || G.toy) return;
    if (G.phase === 'maker') return makerReady();
    G.idle = 0;
    if (p.def.type === 'break' && p.breaks.size >= (p.def.need || 2) && !auto) { G.breaksL5 = Math.max(G.breaksL5, p.breaks.size); return solved(); }
    p.traced = true;
    p.trace = { s: 0, words: ['Key.'], next: 0, stop: firstGapEl(p) };
    if (!auto) hideQ();
    wordChip('Key.', V3(BOARD.keyX, 1.2, wz(K[1])));
    sfx.tick();
    hud.caption(caps.trace || 'tap, tap, tap: Ohm traces the path', 2500);
    say('Key.', 'happy');
  }
  const chips = new Set();
  function wordChip(text, pos, cls = '') {
    const pn = S.pin(text, pos, { cls: 's25-pill sy-word ' + cls, anchor: 'bottom' });
    chips.add(pn);
    kit.after(cls ? 4200 : 2600, () => { pn.remove(); chips.delete(pn); });
  }
  function clearChips() { for (const pn of chips) pn.remove(); chips.clear(); }
  const offs = [
    keys.on(['left', 'a'], () => moveSel(-1)), keys.on(['right', 'd'], () => moveSel(1)),
    keys.on(['up', 'w'], () => cyclePart(1)), keys.on(['down', 's'], () => cyclePart(-1)),
    keys.on('space', pressSpace), keys.onUp('space', releaseSpace),
    keys.on('click', () => startTrace(false)),
    keys.on('f', onHint),
    keys.on('space', () => { keyPadPress = 1; }),
  ];
  let keyPadPress = 0;

  // ── simulation (game time) ──
  function step(dt) {
    const p = pz(); if (!p) return;
    if (G.toy) { G.toyT += dt / (kit.settings.timeScale || 1); if ((G.toyT > 15 || G.toyTests >= 3) && !p.running && !G.toyEnding && canAct()) { endToy(); return; } }
    if (p.confused > 0) { p.confused -= dt; if (p.confused <= 0) hideQ(); }
    if (G.moodT > 0) { G.moodT -= dt; if (G.moodT <= 0) ohm.setMood('happy'); }
    if (p.silence > 0) {
      p.silence -= dt;
      if (p.silence <= 0) {
        confusedHuddle(p);
        say(lines.gap, 'puzzled');
        if (p.def.type === 'break') logBreak(p);
        else if (p.def.type === 'predict') return truth(p, 'gap');
        else startTrace(true);
      }
    }
    if (p.running) {
      if (!keys.isDown('space')) { releaseSpace(); return; }
      p.offset = (p.offset + DOT_SPEED * dt) % DOT_GAP;
      p.held += dt;
      p.counts += (dt * DOT_SPEED) / DOT_GAP;
      const sec = Math.floor(p.held);
      if (sec !== p.lastSec && !G.toy) { p.lastSec = sec; if (sec >= 1 && sec * 1000 <= p.holdMs) { S.shout(NUM[sec - 1] + '!', V3(BOARD.x, 2.6, BOARD.z - 2), { color: '#8ec640', size: 40 }); sfx.note(72 + sec * 2, 0.12, 'triangle', 0.12); } }
      if (Math.floor(p.held * 2) !== Math.floor((p.held - dt) * 2)) sfx.note(45, 0.5, 'sine', 0.08);
      if (p.held * 1000 >= p.holdMs && !p.solved && !G.toy) {
        if (p.script >= 0) scriptEvent('lit');
        if (p.def.type === 'predict') return truth(p, 'loop');
        if (p.def.type === 'count') { say(p.choice === p.def.answer ? lines.predictRight : 'Look! They all count the same.', 'proud'); return solved(); }
        if (p.def.type === 'break') return;          // lit is not the goal here
        if (p.script < 0) solved();
      }
    }
    if (p.trace) {
      const t = p.trace;
      t.s += TRACE_SPEED * dt;
      while (t.next < p.els.length && p.els[t.next].s <= t.s) {
        const e = p.els[t.next];
        const word = e.kind === 'wire' ? 'Wire.' : e.kind === 'lamp' ? 'Lamp.' : e.kind === 'counter' ? 'Counter.' : e.kind === 'fan' ? 'Fan.' : `${cap(partOf(partAt(e)).label)}.`;
        t.words.push(word);
        if (t.words.length > 7) t.words.shift();
        sfx.note(76 + (t.next % 5), 0.04, 'sine', 0.08);
        if (e === t.stop) {
          wordChip('Gap here!', W(e.pos, 1.4), 'is-gap');
          t.words.push('Gap here.');
          const pt = partAt(e);
          const deadEnd = p.branches.some((b) => b.els.some((x) => x.slot && isBridge(x.slot.part)));
          say(t.words.slice(-2).join(' ') + ' ' + (deadEnd ? lines.deadEnd : !EMPTYISH.has(pt) ? fill(lines.notBridge, { part: cap(partOf(pt).label) }) : ''), 'puzzled');
          p.notice = e; p.revealed[e.slot ? e.slot.id : 'f' + e.i] = true;
          if (deadEnd) { const b = p.branches.find((bb) => bb.els.some((x) => x.slot && isBridge(x.slot.part))); if (b) S.shout('DEAD END', W(b.end, 2.4), { color: '#ff5fa2', size: 34 }); }
          sfx.sweep(600, 300, 0.2, 'triangle', 0.1);
          p.trace = null; refreshPills(); return;
        }
        wordChip(word, W(e.pos, 1.3));
        t.next++;
      }
      say(t.words.join(' '));
      if (t.s >= p.L) { t.words.push('EARTH. Home.'); wordChip('EARTH. Home!', V3(BOARD.earthX, 1.2, wz(E[1])), 'is-home'); say('…EARTH. Home! The path comes all the way back.', 'proud'); sfx.good(); p.trace = null; }
    }
  }
  function logBreak(p) {
    const out = p.slotOrder.filter((s) => EMPTYISH.has(s.part));
    if (out.length !== 1) return;
    const fresh = !p.breaks.has(out[0].id);
    p.breaks.add(out[0].id);
    S.hud.set('breaks', `${p.breaks.size}/${p.def.need || 2}`); S.hud.flash('breaks');
    const vis = Y.slotVis[out[0].id];
    if (fresh && vis) { vis.breakPin = addPin(`BREAK ${p.breaks.size} ✓`, () => V3(vis.g.position.x, 1.6, vis.g.position.z), { cls: 's25-pill sy-break', anchor: 'bottom' }); S.shout('BOTH DARK!', V3(0, 3, 0), { color: '#ff5fa2', size: 44 }); }
    say(`Break ${p.breaks.size}: both lamps dark.`, 'surprised');
    if (p.breaks.size >= (p.def.bonus || 3)) { G.breaksL5 = p.breaks.size; solved(); }
    else if (p.breaks.size >= (p.def.need || 2)) { say(`Break ${p.breaks.size}! Bonus star: one more place. Or CLICK to go on.`, 'proud'); S.rail.glow('click', true); }
  }
  function truth(p, result) {
    const guess = p.choice ? 'loop' : 'gap';
    say(guess === result ? lines.predictRight : lines.predictSurprise, guess === result ? 'proud' : 'surprised');
    if (result === 'gap') startTrace(true);
    kit.after(result === 'gap' ? 1400 : 0, () => solved());
  }
  // The gap reaction: everybody freezes where they are. The critters at a gap's edges peer over it, the next
  // ones stand on tiptoe to look; "?" pops over the edge critters. Nobody travels (the dot rule).
  function confusedHuddle(p) {
    p.confused = 2.8;
    hideQ();
    const g = firstGapEl(p);
    const sPos = g ? g.s : null;
    if (g) {
      for (const side of [-1, 1]) for (const k of [22, 62]) {
        const pt = p.at(Math.max(0, Math.min(p.L, sPos + side * (GAP_HALF + k))));
        Y.qPins.push(S.pin(k > 30 ? '?' : '?!', () => V3(wx(pt[0]), k > 30 ? 1.9 : 1.4, wz(pt[1])), { cls: 'sy-q', anchor: 'bottom' }));
      }
      gapRing.visible = true; gapRing.position.copy(W(g.pos, 0.14)); gapRing.scale.setScalar(1.15);
      S.shout(['OPEN CIRCUIT!', 'HUH?', 'STUCK!'][G.tests % 3], W(g.pos, 2.4), { color: '#ff5fa2', size: 44 });
    }
    sfx.sweep(220, 520, 0.12, 'triangle', 0.1); sfx.sweep(520, 180, 0.22, 'triangle', 0.09, 0.12);   // boing
    S.bump(2);
    stat.setMood('proud'); stat.hop(0.9);
    if (!G.toy) staticSay(['Hee hee! Nothing moved!', 'A gap! My favorite.', 'Stuck! Hee hee.'][G.tests % 3], 1800);
    if (G.fails >= 2 && G.rung === 0 && !p.def.guided) { G.rung = 1; G.rungAt = kit.time; staticPoint(); }
  }
  function hideQ() { if (Y) { for (const q of Y.qPins) q.remove(); Y.qPins = []; } if (pz() && !pz().notice) gapRing.visible = false; }

  // ── hints (F): Static's four rungs, five seconds apart ──
  function hintTarget() {
    const p = pz(); if (!p) return null;
    if (p.def.type === 'break') { const s = p.slotOrder.find((x) => !p.breaks.has(x.id)); return s ? s.el : null; }
    const g = firstGapEl(p);
    if (g) return g;
    return null;
  }
  let arrowPin = null;
  async function staticPoint() {
    const e = hintTarget();
    const w = e ? W(e.pos) : V3(BOARD.keyX, 0, wz(K[1]));
    const sp = stat.obj.position;
    G.pointing = (G.pointing || 0) + 1;
    const my = G.pointing;
    stat.setMood('surprised');
    sfx.sweep(700, 1200, 0.12, 'square', 0.04);
    await kit.tween(sp, { x: w.x + 1.1, z: w.z + 1.2 }, 480, 'inOut');
    stat.hop(0.9);
    if (arrowPin) arrowPin.remove();
    arrowPin = S.pin('↓', V3(w.x, 2.2, w.z), { cls: 'sy-arrow is-static', anchor: 'bottom' });
    if (e && e.slot) { const i = pz().slotOrder.indexOf(e.slot); if (i >= 0) { pz().sel = i; refreshPills(); } }
    const fixing = e && e.slot && G.phase === 'fix' && !isBridge(e.slot.part);
    staticSay(fixing ? 'Look here! ↑ NEXT PART fills it.' : 'Look here!', fixing ? 3200 : 2000);
    await kit.after(2800);
    if (my !== G.pointing) return;
    if (arrowPin) { arrowPin.remove(); arrowPin = null; }
    await kit.tween(sp, { x: STATIC_HOME[0], z: STATIC_HOME[2] }, 520, 'inOut');
    stat.setMood('happy');
  }
  function onHint() {
    const p = pz();
    if (G.toy) { say('Hold SPACE. Then let go. Watch the sparks!', 'happy'); return; }
    if (!p || !canAct() || G.phase === 'maker') return;
    if (G.rung > 0 && kit.time - G.rungAt < 5) { stat.squash(0.3); staticSay('Wait for it…', 1200); return; }
    const lad = (C.hints && (C.hints[G.hintType] || C.hints.fix)) || [];
    if (G.rung >= 4) { staticSay(lad[3] || 'You can do it!', 3500); return; }
    G.rung++; G.rungAt = kit.time;
    if (G.rung === 1) staticPoint();
    else if (G.rung === 2) staticSay(lad[1] || 'Put your finger on KEY. Follow the path.', 6000);
    else if (G.rung === 3) showInset(lad[2] || 'Watch Ohm fix a different yard.');
    else { staticSay(lad[3] || 'I did one step. You do the next.', 6000); staticStep(); }
  }
  async function staticStep() {
    const p = pz(), my = run;
    await kit.after(600);
    if (my !== run || pz() !== p) return;
    if (G.phase === 'choose' || p.def.type === 'predict' || p.def.type === 'count') return startTrace(true);
    if (p.def.type === 'break') {
      const s = p.slotOrder.find((x) => !p.breaks.has(x.id) && !EMPTYISH.has(x.part)); if (!s) return;
      p.sel = p.slotOrder.indexOf(s); while (!EMPTYISH.has(s.part)) cyclePart(-1);
      return;
    }
    const gap = p.slotOrder.find((s) => s.el.main && !isBridge(s.part));
    if (!gap) return;
    if (!p.tray.some(isBridge)) {
      const parked = p.slotOrder.find((s) => !s.el.main && isBridge(s.part));
      if (parked) { p.sel = p.slotOrder.indexOf(parked); for (let k = 0; k < 12 && !EMPTYISH.has(parked.part); k++) cyclePart(-1); }
    }
    p.sel = p.slotOrder.indexOf(gap);
    for (let k = 0; k < 12 && !isBridge(gap.part); k++) cyclePart(1);
    S.burst(W(gap.el.pos, 1), { count: 18, colors: ['#9a47ff', '#ffffff'] });
  }
  function showInset(text) {
    hideHelp();
    const box = document.createElement('div'); box.className = 'sy-inset';
    const anim = RM ? '' : '<animateMotion dur="2.4s" repeatCount="indefinite" keyPoints="0;0.62;0.62" keyTimes="0;0.7;1" calcMode="linear"><mpath href="#sy-ip"/></animateMotion>';
    box.innerHTML = `<div class="sy-inset__k">OHM SHOWS YOU</div><div class="sy-inset__t"></div>
      <svg viewBox="0 0 300 130" aria-hidden="true"><path id="sy-ip" d="M30 100V20H270V100H30" fill="none" stroke="none"/>
      <path d="M30 100V20H200M236 20H270V100H30" fill="none" stroke="#1f1a2e" stroke-width="12" stroke-linecap="round"/>
      <path d="M30 100V20H200M236 20H270V100H30" fill="none" stroke="#ff8a1e" stroke-width="6" stroke-linecap="round"/>
      <rect x="10" y="88" width="40" height="32" rx="8" fill="#e8112d" stroke="#1f1a2e" stroke-width="3"/>
      <circle cx="150" cy="20" r="14" fill="#e8e2f5" stroke="#1f1a2e" stroke-width="3"/>
      <text x="218" y="48" text-anchor="middle" font-family="Bungee,Arial Black" font-size="16" fill="#ff5fa2">GAP</text>
      <circle r="9" fill="#2ee6e6" stroke="#1f1a2e" stroke-width="3" cx="${RM ? 200 : 0}" cy="${RM ? 20 : 0}">${anim}</circle></svg>`;
    box.querySelector('.sy-inset__t').textContent = text;
    S.view.appendChild(box);
    G.inset = box;
    const mine2 = box;
    kit.after(9000, () => { if (G.inset === mine2) hideHelp(); });
  }
  function hideHelp() { if (G.inset) { G.inset.remove(); G.inset = null; } if (arrowPin) { arrowPin.remove(); arrowPin = null; } }

  // ── remix: Yard Maker (spec §8) ──
  async function remixStart(my) {
    hud.title(`${qTitle} · Yard Maker`);
    G.P = null; clearVisuals();
    const saved = ctx.store.get(remixCfg.saveKey, []) || [];
    G.phase = 'cards';
    topEl.innerHTML = '<b>YARD MAKER</b> Hide ONE gap for a friend.';
    const k = await S.card({ kind: 'remixIntro', kicker: 'REMIX', title: 'Yard Maker', lines: [remixCfg.ask || 'Make a yard for a friend. Hide exactly ONE gap.', { text: '← → pick a slot, ↑ ↓ change its part. CLICK when it is ready.', small: true },
      saved.length ? { text: `Saved yards: ${saved.length}.`, small: true } : null],
    keys: [{ key: 'space', label: 'MAKE ONE', primary: true }].concat(saved.length ? [{ key: 'down', label: 'PLAY NEWEST' }] : []) });
    if (my !== run) return;
    if (k === 'down' && saved.length) return playYard(my, saved[0]);
    G.shapeI = G.shapeI || 0;
    maker(my);
  }
  function makerDef(shape) {
    return { type: 'fix', shape, path: ['slot:a', 'slot:b', 'lamp:A', 'slot:c', 'slot:d', 'slot:e'],
      slots: { a: { start: 'wire' }, b: { start: 'wire' }, c: { start: 'wire' }, d: { start: 'wire' }, e: { start: 'wire' } }, tray: [] };
  }
  function maker() {
    const shapes = (remixCfg.shapes || ['ring']).filter((s) => SHAPES[s]);
    const shape = shapes[(G.shapeI || 0) % shapes.length];
    G.P = build(makerDef(shape));
    G.phase = 'maker'; G.remixPlaying = false;
    buildVisuals(G.P);
    topEl.innerHTML = `<b>YARD MAKER</b> Hide ONE gap. CLICK when ready.`;
    railFor(); guideGlow();
    say('Pick a slot. Swap in a sneaky part. Then CLICK.', 'happy');
    hud.level(0, 0);
  }
  function makerReady() {
    const p = pz();
    const yard = { shape: p.def.shape, path: p.def.path, slots: Object.fromEntries(Object.values(p.slots).map((s) => [s.id, { start: s.part }])) };
    const gaps = checkYard({ ...yard, tray: ['wire'] }).gaps;
    if (gaps !== 1) { say(gaps ? `I found ${gaps} gaps. Hide exactly ONE.` : 'No gaps yet. Swap ONE wire for something sneaky.', 'puzzled'); sfx.miss(); return; }
    const r = kit.rng(String(Date.now()));
    const decoys = r.shuffle(remixCfg.partsAllowed.filter((x) => parts[x] && !isBridge(x) && !EMPTYISH.has(x))).slice(0, 2);
    yard.tray = ['wire', ...decoys];
    const saved = (ctx.store.get(remixCfg.saveKey, []) || []).slice(0, (remixCfg.maxSaved || 5) - 1);
    saved.unshift(yard);
    ctx.store.set(remixCfg.saveKey, saved);
    sfx.good(); S.burst(V3(0, 2, 0), { count: 40, up: 8 }); S.shout('SAVED!', V3(0, 3, 0), { color: '#8ec640', size: 56 });
    const my = run;
    G.phase = 'cards';
    S.card({ kind: 'yardSaved', kicker: 'YARD SAVED', title: 'A sneaky yard!', lines: ['A friend gets a wire and two decoys.', { text: 'They hold their key to test it.', small: true }],
      keys: [{ key: 'space', label: 'PLAY IT', primary: true }, { key: 'down', label: 'MAKE ANOTHER' }] }).then((k) => {
      if (my !== run) return;
      if (k === 'down') { G.shapeI = (G.shapeI || 0) + 1; return maker(); }
      playYard(my, yard);
    });
  }
  function playYard(my, yard) {
    const def = { type: 'fix', shape: yard.shape, path: yard.path, slots: yard.slots, tray: yard.tray, after: 'You found the hidden gap!' };
    G.remixPlaying = true;
    G.P = build(def);
    buildVisuals(G.P);
    G.phase = 'fix';
    topEl.innerHTML = topText(G.P);
    railFor(); guideGlow();
    say('Somebody hid a gap. Trace it, fix it, then hold your key.', 'happy');
  }
  function remixSolved() {
    if (!G.completed) { G.completed = true; ctx.progress(1, 'yard fixed'); ctx.complete({ stars: 3, score: 1, data: { remix: true } }); }
    G.remixPlaying = false;
    G.shapeI = (G.shapeI || 0) + 1;
    maker();
  }

  // ── per-frame visuals ──
  let beatN = 0;
  const stopBeat = kit.every(250, () => {
    if (S.cardOpen || kit.cards.open || G.phase === 'done') return;
    const n = beatN++ % 8;
    const p = pz();
    const layer = G.toy ? 0 : (isRemix ? 2 : G.level) + (G.streak >= 3 ? 1 : 0);
    if (n % 4 === 0) sfx.drum('kick', 0.3);
    if (layer >= 2 && n % 2 === 1) sfx.drum('hat', 0.13);
    if (layer >= 3 && n === 4) sfx.drum('snare', 0.2);
    if (layer >= 4 && (n === 0 || n === 3 || n === 6)) sfx.note([36, 36, 43][(n / 3) | 0] || 36, 0.16, 'triangle', 0.07);
    if (layer >= 5 && (n === 2 || n === 6)) sfx.drum('clap', 0.16);
    if (p && p.running && n % 2 === 0) sfx.note([72, 76, 79, 84][(n / 2) | 0], 0.06, 'sine', 0.03);   // the loop sings
  });
  let eyeN = 0;
  function eye(x, y, z, s, closed, lx = 0, ly = 0, cross = 0) {
    whites.set(eyeN, x, y, z, s, closed ? s * 0.15 : s, s * 0.5);
    pupils.set(eyeN, x + (lx + cross) * s * 0.35, y + ly * s * 0.35, z + 0.07 * s, s, closed ? 0.05 : s, s * 0.6);
    eyeN++;
  }
  const _ld = [0, 0];
  S.onFrame((dt, t) => {
    step(dt);
    const p = pz();
    eyeN = 0;
    // wires
    let wn = 0, jn = 0;
    const live = p && p.running;
    const coreCol = live ? '#ffe14d' : '#ff8a1e';
    if (p && Y) {
      for (const sg of Y.segs) {
        const [ax, ay, bx, by] = sg.w;
        const x0 = wx(ax), z0 = wz(ay), x1 = wx(bx), z1 = wz(by);
        const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
        wireOut.set(wn, (x0 + x1) / 2, 0.13, (z0 + z1) / 2, len, 1, 1, ry);
        wireCore.set(wn, (x0 + x1) / 2, 0.15, (z0 + z1) / 2, len, 1, 1, ry, sg.main ? coreCol : '#ff8a1e');
        wn++;
      }
      for (const ld of Y.leads) {
        const [x0, z0] = ld.a, [x1, z1] = ld.b;
        const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
        wireOut.set(wn, (x0 + x1) / 2, 0.55 + ld.y, (z0 + z1) / 2, len, 1, 1, ry);
        wireCore.set(wn, (x0 + x1) / 2, 0.57 + ld.y, (z0 + z1) / 2, len, 1, 1, ry, coreCol);
        wn++;
      }
      for (const j of Y.joints) { jointOut.set(jn, wx(j.pt[0]), 0.13, wz(j.pt[1])); jointCore.set(jn, wx(j.pt[0]), 0.15, wz(j.pt[1]), 1, 1, 1, 0, j.main ? coreCol : '#ff8a1e'); jn++; }
    }
    wireOut.count(wn); wireCore.count(wn); jointOut.count(jn); jointCore.count(jn);
    wireOut.commit(); wireCore.commit(); jointOut.commit(); jointCore.commit();

    // spark critters
    let cn = 0;
    G.blinkAll = Math.max(0, (G.blinkAll || 0) - dt);
    if (p && Y) {
      const dir = p.def.swapLeads ? -1 : 1;
      const travel = live && !RM;
      const off = travel ? p.offset * dir : 0;
      const huh = p.confused > 0;
      const g = huh ? firstGapEl(p) : null;
      const pulse = live && RM ? Math.max(0, Math.sin(t * Math.PI * 2)) * 0.18 : 0;
      for (let i = 0; i < p.dots.length && cn < MAXC; i++) {
        const s = (p.dots[i] + off + p.L * 2) % p.L;
        if (p.gapS.some((gs) => Math.abs(gs - s) < GAP_HALF + 6)) continue;
        if (p.solidS.some((ss) => Math.abs(ss - s) < 20)) continue;
        const [sx, sy] = p.at(s);
        const [qx, qy] = p.at(Math.max(0, Math.min(p.L, s + 6 * dir)));
        let x = wx(sx), z = wz(sy), y = CRIT_Y, sc = 1, rz = 0, rx = 0;
        let lx = 0, ly = 0, cross = 0, closed = !live && !huh;
        const blink = ((t * 0.7 + i * 0.37) % 4) < 0.12 || G.blinkAll > 0;
        if (live) {
          const ddx = wx(qx) - x, ddz = wz(qy) - z, dl = Math.hypot(ddx, ddz) || 1;
          lx = ddx / dl; ly = -ddz / dl;
          if (travel) y += Math.abs(Math.sin(t * 14 + i)) * 0.18;
          sc = 1.08 + pulse;
          closed = blink;
        } else if (huh) {
          // edge critters lean over the gap; the next ones stand on tiptoe; everyone looks around (no travel)
          const d = g ? s - g.s : 999;
          const ad = Math.abs(d) - GAP_HALF;
          if (g && ad < 50) {
                        const [tx, ty] = p.at(g.s);
            const ddx = wx(tx) - x, ddz = wz(ty) - z, dl = Math.hypot(ddx, ddz) || 1;
            lx = ddx / dl; ly = -ddz / dl - 0.4;
            if (!RM) {
              if (ad < 30) { x += ddx / dl * 0.16; z += ddz / dl * 0.16; rz = -(ddx / dl) * 0.5; rx = (ddz / dl) * 0.5; y += 0.04 + Math.sin(t * 22 + i) * 0.03; sc = 1.12; }   // peering over the edge
              else { y += 0.32 + Math.abs(Math.sin(t * 8 + i)) * 0.12; sc = 1.06; }                                                                       // tiptoe to see
            }
          } else {
            cross = Math.sin(t * 5 + i) > 0 ? 0.5 : -0.5;
            lx = Math.cos(t * 3 + i * 1.3) * 0.6; ly = 0.3;
            if (!RM) rz = Math.sin(t * 16 + i) * 0.12;
          }
        } else if (!RM) { y += Math.sin(t * 2 + i * 1.7) * 0.02; }
        const col = live ? '#ffe14d' : huh ? '#ffd23d' : '#e2c766';
        critBody.set(cn, x, y, z, sc, sc * (live && travel ? 0.92 : 1), sc, 0, col, rx, rz);
        critTuft.set(cn, x + rz * -0.3, y + 0.34 * sc, z - 0.02, sc, sc, sc, i, null, 0.25 + rx, -0.25 + rz);
        eye(x - 0.12 * sc, y + 0.1 * sc, z + 0.29 * sc, sc, closed && !huh, lx, ly, cross);
        eye(x + 0.12 * sc, y + 0.1 * sc, z + 0.29 * sc, sc, closed && !huh, lx, ly, -cross);
        cn++;
      }
      // dead-end critters: they never move (no loop there); bored, watching the main loop
      for (const b of p.branches) {
        for (let d = 30; d < b.len - 20 && cn < MAXC; d += DOT_GAP) {
          if (b.els.some((e) => (e.kind === 'slot' || e.kind === 'fixed' || e.kind === 'lamp') && Math.abs(e.bs - d) < GAP_HALF + 8)) continue;
          const x = wx(b.base[0] + b.dir[0] * d), z = wz(b.base[1] + b.dir[1] * d), y = CRIT_Y;
          critBody.set(cn, x, y, z, 0.95, 0.95, 0.95, 0, '#d8c37a');
          critTuft.set(cn, x, y + 0.29, z, 0.95, 0.95, 0.95, 0, null, 0.25, -0.25);
          eye(x - 0.1, y + 0.07, z + 0.23, 0.95, !live, -b.dir[0], b.dir[1]); eye(x + 0.1, y + 0.07, z + 0.23, 0.95, !live, -b.dir[0], b.dir[1]);
          cn++;
        }
      }
    }
    critBody.count(cn); critTuft.count(cn); critBody.commit(); critTuft.commit();

    // lamps: wake together, glow fades in over 300 ms, dance while lit; snore (Zz) while dark
    let rn = 0;
    for (const l of lamps) {
      if (!l.el) continue;
      const lit = live && !l.dead;
      l.glow += ((lit ? 1 : 0) - l.glow) * Math.min(1, dt / 0.12);
      l.wake = Math.max(0, l.wake - dt * 0.8);
      const gl = l.glow;
      l.glassMat.color.set(gl > 0.5 ? '#fff2a0' : '#d2c8f0');
      l.glassMat.emissive.setRGB(gl * 0.75, gl * 0.62, gl * 0.18);
      l.haloMat.opacity = gl * 0.9;
      const hs = 0.01 + gl * 4.2; l.halo.scale.set(hs, hs, 1);
      const dance = lit && !RM;
      l.body.position.y = 0.8 + (dance ? Math.abs(Math.sin(t * 9)) * 0.25 : 0) + (l.wake > 0 && !RM ? Math.sin(l.wake * Math.PI) * 0.3 : 0);
      l.body.rotation.z = dance ? Math.sin(t * 9) * 0.14 : (l.dead ? 0.1 : 0);
      l.body.scale.set(1 + (l.wake > 0 ? Math.sin(l.wake * Math.PI) * 0.12 : 0), 1 - (l.wake > 0 ? Math.sin(l.wake * Math.PI) * -0.18 : 0), 1);
      l.mouth.scale.set(lit ? 1.9 : 1, lit ? 0.7 : (l.wake > 0 ? 2 : 0.9 + Math.sin(t * 1.6) * 0.25), 0.5);
      const gp = l.glass.getWorldPosition(_tmpV), sc = l.g.scale.x;
      const sleepy = !lit;
      eye(gp.x - 0.24 * sc, gp.y + 0.14 * sc, gp.z + 0.6 * sc, 1.25 * sc, sleepy && l.wake <= 0.1);
      eye(gp.x + 0.24 * sc, gp.y + 0.14 * sc, gp.z + 0.6 * sc, 1.25 * sc, sleepy && l.wake <= 0.1);
      if (l.zpin) l.zpin.show(!lit && gl < 0.1);
      if (l.pin) l.pin.inner.classList.toggle('is-on', lit);
      if (gl > 0.4 && rn < 40) {
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4 + (RM ? 0 : t * 1.2);
          rays.set(rn++, gp.x + Math.cos(a) * 1.15 * sc, gp.y + Math.sin(a) * 1.15 * sc, gp.z, sc * gl, sc * gl * (1 + 0.2 * Math.sin(t * 6 + k)), sc * gl, 0, null, 0, a - Math.PI / 2);
        }
      }
    }
    rays.count(rn); rays.commit();
    // counters: every counter shows the same number (the same current all the way round)
    for (const c of counters) if (c.el && p) { const v = String(Math.floor(p.counts)); if (c.digit.textContent !== v) c.digit.textContent = v; }
    // fan (toy loop): spins only while the loop runs
    if (fan.visible) { G.fanV = (G.fanV || 0) + ((live ? 9 : 0) - (G.fanV || 0)) * Math.min(1, dt * 3); fanHead.rotation.z -= G.fanV * dt * (RM ? 0.3 : 1); }
    // the board: eyes look along the loop; the KEY pad dips while held; the finger presses it
    const held = keys.isDown('space') && canAct();
    keyPadPress = Math.max(0, keyPadPress - dt * 5);
    keyPad.position.y = 0.7 - (held ? 0.08 : 0) - Math.sin(keyPadPress * Math.PI) * 0.05;
    keyPadMat.color.set(live ? '#ffe14d' : held ? '#ffd6e7' : '#ffffff');
    keyPadMat.emissive.setRGB(live ? 0.4 : 0, live ? 0.32 : 0, 0);
    const hy = held ? 0.62 : 1.5 + (RM ? 0 : Math.sin(t * 2.4) * 0.12);
    hand.setBase(hand.obj.position.y + (hy - hand.obj.position.y) * Math.min(1, dt * 18));
    eye(BOARD.x - 0.95, 0.78, BOARD.z + 0.05, 3.0, ((t * 0.5) % 5) < 0.1, live ? 1 : 0.4, 0.7);
    eye(BOARD.x - 0.05, 0.78, BOARD.z + 0.05, 3.0, ((t * 0.5) % 5) < 0.1, live ? 1 : 0.4, 0.7);
    whites.count(eyeN); pupils.count(eyeN); whites.commit(); pupils.commit();
    // hold meter
    if (p && !G.toy && (G.phase === 'fix' || G.phase === 'maker')) {
      const k = live ? Math.min(1, (p.held * 1000) / p.holdMs) : 0;
      holdBar.style.width = Math.round(k * 100) + '%';
      const txt = live ? (NUM[Math.min(NUM.length - 1, Math.floor(p.held))] + '…') : 'HOLD';
      if (holdN.textContent !== txt) holdN.textContent = txt;
      holdEl.classList.toggle('is-on', !!live);
      holdPin.show(true);
    } else holdPin.show(G.toy);
    // selection ring + arrow
    const selSlot = p && (G.phase === 'fix' || G.phase === 'maker') && !G.toy && p.slotOrder[p.sel];
    if (selSlot && Y && Y.slotVis[selSlot.id]) {
      const vis = Y.slotVis[selSlot.id];
      selRing.visible = true; selRing.position.set(vis.g.position.x, 0.14, vis.g.position.z);
      selRing.scale.setScalar(1 + (RM ? 0 : Math.sin(t * 6) * 0.06));
    } else selRing.visible = false;
    gapMarkProto.material.opacity = RM ? 1 : 0.8 + 0.2 * Math.sin(t * 5);
    if (Y) for (const vis of Object.values(Y.slotVis)) if (vis.gapMark && vis.gapMark.visible) vis.gapMark.scale.setScalar(RM ? 1 : 1 + 0.05 * Math.sin(t * 5));
    if (p && p.notice && Y) { gapRing.visible = true; gapRing.position.copy(W(p.notice.pos, 0.15)); gapRing.scale.setScalar(1.15 + (RM ? 0 : Math.sin(t * 4) * 0.08)); }
    // slot props: drop in with a bounce, pop
    if (Y) for (const vis of [...Object.values(Y.slotVis), ...Y.fixedVis]) {
      if (vis.drop > 0) { vis.drop = Math.max(0, vis.drop - dt * 3); vis.prop.position.y = PROP_Y + (vis.drop > 0 ? 2.2 * vis.drop * vis.drop : 0); }
      vis.pop = Math.max(0, vis.pop - dt);
      const q = RM ? 0 : Math.sin(Math.min(1, vis.pop / 0.35) * Math.PI) * 0.3;
      vis.prop.scale.set(1 + q * 0.6, 1 - q * 0.5, 1 + q * 0.6);
      if (vis.prop.userData.core) vis.prop.userData.core.material = S.mat(live && vis.e.main ? '#ffe14d' : '#ff8a1e');
      if (vis.prop.userData.person && vis.drop <= 0) vis.prop.position.y = PROP_Y + (live && vis.e.main && !RM ? Math.abs(Math.sin(t * 8 + vis.k)) * 0.15 : 0);
    }
    // trace marker: Ohm's finger walks the path
    if (p && p.trace) { const [sx, sy] = p.at(Math.min(p.L, p.trace.s)); traceMk.obj.visible = true; traceMk.obj.position.set(wx(sx), traceMk.obj.position.y, wz(sy) + 0.1); }
    else traceMk.obj.visible = false;
    // Ohm cheers while the loop runs; Static sulks
    if (live && !RM && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { ohm.hop(0.5, 300); }
    // gate
    if (gate.visible) { doorL.rotation.y = -gateS.open * 1.6; doorR.rotation.y = gateS.open * 1.6; }
    // smoke puffs from the stacks
    for (let i = 0; i < 9; i++) {
      const k = ((t * 0.18 + i / 3) % 1), sx2 = [-4.6, -2.4, 8.4][i % 3], top = [8, 6.8, 6.6][i % 3];
      const sz = 0.5 + k * 1.3;
      puffs.set(i, sx2 + k * 1.6, top + 0.4 + k * 3.2, -14, sz, sz, sz);
    }
    puffs.count(9); puffs.commit();
    // idle: rung 1 by itself after 20 s
    if (p && !G.toy && (G.phase === 'fix' || G.phase === 'choose') && !p.running && !p.trace && canAct() && !p.def.guided && G.phase !== 'maker') {
      G.idle += dt;
      if (G.idle > 20) { G.idle = 0; if (G.rung === 0) { G.rung = 1; G.rungAt = kit.time; } staticPoint(); }
    }
  });
  const _tmpV = new T.Vector3();
  const traceMk = S.sprite({ draw: drawFinger, w: 256, h2: 256, height: 1.7, at: [0, 0.4, 0], bob: 0.12 });
  traceMk.obj.visible = false;

  // ── keys + test hooks ──
  const hooks = {
    state: () => {
      const p = pz();
      return { level: G.level, puzzle: G.pz, phase: G.phase, type: p && p.def.type, complete: p ? complete(p) : false,
        slots: p ? p.slotOrder.map((s) => `${s.id}:${s.part}`) : [], tray: p ? p.tray.slice() : [], selected: p && p.slotOrder[p.sel] ? p.slotOrder[p.sel].id : null,
        held: p ? Math.round(p.held * 1000) : 0, running: !!(p && p.running), confused: !!(p && p.confused > 0), tracing: !!(p && p.trace), toy: G.toy,
        completed: G.completed, mode: ctx.mode, card: S.cardKind || (kit.cards.open ? 'kit' : null), stats: S.stats() };
    },
    get level() { return G.level; },
    win() { run++; S.closeCard(); kit.cards.close(); G.tracedFirst = 4; G.breaksL5 = 3; G.completed = false; finish(); },
    /** Plays legitimately with key presses. bot({ until: (state) => bool }) stops early (for screenshots). */
    async bot(o = {}) {
      const holdReal = () => (pz().holdMs + 400) / kit.speed + 150;
      while (alive && !G.completed) {
        if (o.until && o.until(hooks.state())) return false;
        const p = pz();
        if (kit.cards.open || S.cardOpen) { await kit.tap('space', 300); continue; }
        if (G.toy) { await keys.press('space', 700 / kit.speed + 100); await kit.after(400); continue; }
        if (!p || G.phase === 'cards' || p.trace || p.silence > 0 || p.solved) { await kit.after(150); continue; }
        if (G.phase === 'maker') {
          const c = p.slots.c;
          if (p.slotOrder[p.sel] !== c) { await kit.tap('right', 150); continue; }
          if (isBridge(c.part)) { await kit.tap('down', 150); continue; }
          await kit.tap('click', 300); continue;
        }
        const w = scriptWait();
        if (w === 'space-held') { await keys.press('space', 300); await kit.after(400); continue; }
        if (w === 'next') { await kit.tap('space', 300); continue; }
        const type = p.def.type;
        if (G.phase === 'choose') {
          const want = type === 'count' ? p.def.answer : (p.def.answer === 'loop' ? 1 : 0);
          if (p.choice !== want) { await kit.tap('right', 200); continue; }
          if (!p.traced) { await kit.tap('click', 200); while (pz() === p && p.trace) await kit.after(150); }
          await kit.tap('space', 300); continue;
        }
        if (type === 'predict' || type === 'count') { await keys.press('space', holdReal()); await kit.after(500); continue; }
        if (type === 'break') {
          if (!p.traced) { await kit.tap('click', 200); while (pz() === p && p.trace) await kit.after(150); continue; }
          const target = p.slotOrder.find((s) => !p.breaks.has(s.id));
          if (!target) { await kit.after(200); continue; }
          const out = p.slotOrder.find((s) => EMPTYISH.has(s.part));
          if (out && out !== target) { await selectSlot(p, out); await kit.tap('up', 150); continue; }
          if (!out) { await selectSlot(p, target); await kit.tap('down', 150); continue; }
          await keys.press('space', 900 / kit.speed + 200); await kit.after(400);
          continue;
        }
        if (!p.traced) { await kit.tap('click', 200); while (pz() === p && p.trace) await kit.after(150); continue; }
        const gap = p.slotOrder.find((s) => s.el.main && !isBridge(s.part));
        if (gap) {
          if (!p.tray.some(isBridge)) {
            const parked = p.slotOrder.find((s) => !s.el.main && isBridge(s.part));
            if (parked) { await selectSlot(p, parked); for (let k = 0; k < 10 && !EMPTYISH.has(parked.part); k++) await kit.tap('down', 120); continue; }
          }
          await selectSlot(p, gap);
          for (let k = 0; k < 10 && !isBridge(gap.part); k++) await kit.tap('up', 120);
          continue;
        }
        await keys.press('space', holdReal()); await kit.after(400);
      }
      return G.completed;
    },
  };
  async function selectSlot(p, slot) { for (let k = 0; k < 10 && p.slotOrder[p.sel] !== slot; k++) await kit.tap('right', 120); }

  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false; run++;
      stopBeat();
      for (const off of offs) off();
      hideHelp(); hideChoices(); clearVisuals();
      S.destroy();
      for (const x of mine) { try { x.dispose(); } catch (_) { /* gone */ } }
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}

// ── sprite art (our own drawings) ──
/** The PLAYER's hand, one finger pointing down at the KEY pad (simple, never gendered). */
function drawHand(g, w, h) {
  g.save(); g.translate(w / 2, h); g.lineJoin = 'round'; g.lineCap = 'round';
  const skin = '#c68642', shade = '#a86d34';
  g.strokeStyle = INK; g.lineWidth = 9;
  g.fillStyle = '#ff8a1e'; g.beginPath(); g.roundRect(-46, -252, 92, 70, 18); g.fill(); g.stroke();            // sleeve
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-52, -196, 104, 22, 10); g.fill(); g.stroke();             // cuff
  g.fillStyle = skin; g.beginPath(); g.roundRect(-58, -178, 116, 92, 38); g.fill(); g.stroke();                 // fist
  g.beginPath(); g.roundRect(-20, -104, 40, 98, 20); g.fill(); g.stroke();                                    // pointing finger
  g.fillStyle = shade; for (const x of [-36, -6]) { g.beginPath(); g.ellipse(x + 14, -98, 13, 10, 0, 0, 7); g.fill(); }   // curled knuckles
  g.lineWidth = 6; g.beginPath(); g.moveTo(-50, -120); g.quadraticCurveTo(-20, -104, 4, -128); g.stroke();      // thumb line
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-6, -60, 7, 18, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(-28, -150, 16, 9, -0.3, 0, 7); g.fill();
  g.restore();
}
/** Ohm's tracing finger: a cyan glove with a sparkle, pointing at the path. */
function drawFinger(g, w, h) {
  g.save(); g.translate(w / 2, h); g.lineJoin = 'round';
  g.fillStyle = '#2ee6e6'; g.strokeStyle = INK; g.lineWidth = 10;
  g.beginPath(); g.roundRect(-22, -130, 44, 124, 22); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(-64, -230, 128, 112, 40); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-56, -246, 112, 28, 12); g.fill(); g.stroke();
  g.fillStyle = '#ffe14d'; g.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? 12 : 30; g.lineTo(78 + Math.cos(a) * r, -200 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.lineWidth = 5; g.stroke();
  g.restore();
}
