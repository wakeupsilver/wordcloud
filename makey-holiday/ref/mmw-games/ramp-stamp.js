// MAKEY MAKEY WORLD — play/games/ramp-stamp.js  ·  "Ramp Stamp" (math-02 Times as Many, 4.OA.A.1–2)
// Spec: docs/curriculum/games/ramp-stamp.md. Content: web/data/quests/math-02.json → play.config.
// Look: docs/design/07 (2.5D toybox in a GameBender bezel) on the shared stage, play/kit/stage25d.js.
//
// The model (spec §1): two lanes start at one painted line. The top lane is the ramp from the story (the
// unit). Your lane is built with two moves that feel different in the hand: STAMP lays one WHOLE copy of
// the unit (with a bracket and a count pill "2 TIMES"), NUDGE adds ONE cream plank ("+1"). So the screen
// draws the tape diagram as you build. GO sends Tally down your ramp: the right length lands a trick and
// the equation writes itself; too short and she hangs in the air, then flumps into the foam pit; too
// long and she rolls on and on and dozes off. Then the model shows why. No answer buttons.
//
// Pure, DOM-free functions are exported for Node tests: newBuild, applyMove, judge, solution, nextMove,
// targetLength, equationShown, starsFor, remixItem, selfTest
//   node -e "import('./web/play/games/ramp-stamp.js').then(m=>console.log(m.selfTest(require('./web/data/quests/math-02.json').play.config)))"

import { createStage25d } from '../kit/stage25d.js';
import { portrait } from '../../shared/cast.js';

export const meta = {
  id: 'ramp-stamp', title: 'Ramp Stamp', pathway: 'math',
  controls: ['space', 'right', 'left', 'click'],
  modes: ['play', 'remix'],
};

// ─────────────────────────────────────────── pure logic ───────────────────────────────────────────
const rep = (k, n) => Array.from({ length: Math.max(0, n | 0) }, () => k);
const lenOf = (moves) => moves.reduce((s, m) => s + m.n, 0);
export const countOf = (build, k) => build.moves.filter((m) => m.k === k).length;

/** Planks one STAMP lays: the unit, the hidden guess (unit items) or half the unit (the spicy item). */
export function stampSize(item, build) {
  if (item.type === 'unit') return build ? build.guess : 1;
  if (item.type === 'half') return Math.max(1, Math.round(item.unit / 2));
  return item.unit;
}
/** Copies a unit item needs: n for a "times" story, one copy (plus n auto planks) for a "more" story. */
export const needStamps = (item) => (item.relation === 'more' ? 1 : item.n);
/** The ramp length the story asks for. */
export function targetLength(item) {
  if (item.type === 'unit' || item.type === 'times') return item.total;
  return item.target;
}
export function newBuild(item) { return { moves: [], length: 0, guess: item.type === 'unit' ? (item.guess0 || 1) : 0 }; }

/**
 * One move on a build. move: 'stamp' | 'nudge' | 'undo' | 'grow' | 'shrink'.
 * Returns { build, ok, why } (a NEW build; the old one is never changed).
 */
export function applyMove(item, build, move, maxPlanks = 40) {
  const b = { moves: build.moves.slice(), length: build.length, guess: build.guess };
  const no = (why) => ({ build, ok: false, why });
  if (move === 'grow' || move === 'shrink') {
    if (item.type !== 'unit') return no('nope');
    const g = b.guess + (move === 'grow' ? 1 : -1);
    if (g < 1 || g > 12) return no('edge');
    b.guess = g; b.moves = []; b.length = 0;
    return { build: b, ok: true, cleared: build.moves.length > 0 };
  }
  if (move === 'stamp') {
    if (item.type === 'unit' && countOf(b, 'stamp') >= needStamps(item)) return no('full');
    const size = stampSize(item, b);
    const extra = item.type === 'unit' && item.relation === 'more' ? item.n : 0;
    if (b.length + size + extra > maxPlanks) return no('max');
    b.moves.push({ k: 'stamp', n: size });
    if (extra) b.moves.push({ k: 'extra', n: extra });
  } else if (move === 'nudge') {
    if (item.type === 'unit') return no('nope');
    if (b.length + 1 > maxPlanks) return no('max');
    b.moves.push({ k: 'nudge', n: 1 });
  } else if (move === 'undo') {
    if (!b.moves.length) return no('empty');
    const m = b.moves.pop();
    if (m.k === 'extra') b.moves.pop();
  } else return no('nope');
  b.length = lenOf(b.moves);
  return { build: b, ok: true };
}

/** The par build: a list of moves (or, for unit items, { guess, stamps }). */
export function solution(item) {
  if (item.type === 'unit') return { guess: item.target, stamps: needStamps(item) };
  if (item.type === 'times') return item.target == null ? [...rep('stamp', item.stamps || 1), ...rep('nudge', item.nudges || 0)] : rep('stamp', item.target);
  if (item.type === 'half') return rep('stamp', Math.round(item.target / stampSize(item)));
  if (item.relation === 'more') return ['stamp', ...rep('nudge', item.n)];
  return rep('stamp', item.n);
}
/** The next move toward the par build: 'stamp' | 'nudge' | 'undo' | 'grow' | 'shrink' | 'go' (null for the toy). */
export function nextMove(item, build) {
  if (!item || item.type === 'toy') return null;
  if (item.type === 'unit') {
    const s = solution(item);
    if (build.guess < s.guess) return 'grow';
    if (build.guess > s.guess) return 'shrink';
    return countOf(build, 'stamp') < s.stamps ? 'stamp' : 'go';
  }
  const want = solution(item), have = build.moves.map((m) => m.k);
  for (let i = 0; i < have.length; i++) if (have[i] !== want[i]) return 'undo';
  return have.length < want.length ? want[have.length] : 'go';
}

/** What happens on GO. { result: 'land'|'short'|'long'|'notReady', line, vars }. */
export function judge(item, build) {
  const len = build.length, st = countOf(build, 'stamp'), nu = countOf(build, 'nudge');
  const goal = targetLength(item);
  if (item.type === 'unit') {
    if (st < needStamps(item)) return { result: 'notReady', line: null, vars: { n: needStamps(item) } };
    if (len === goal) return { result: 'land', line: 'land', vars: {} };
    const short = len < goal;
    return { result: short ? 'short' : 'long', line: short ? 'unitTooSmall' : 'unitTooBig', vars: { n: item.n, guess: build.guess, reach: len, gap: Math.abs(goal - len) } };
  }
  if (len === goal) return { result: 'land', line: 'land', vars: {} };
  const result = len < goal ? 'short' : 'long';
  const vars = { unit: item.unit, n: item.n, gap: Math.abs(goal - len), total: goal };
  let line = result;
  if (item.type === 'product' && item.relation === 'times' && st === 1 && nu === item.n) line = 'addedNotCopied';
  else if (item.type === 'product' && item.relation === 'more' && st === item.n && nu === 0 && item.n > 1) line = 'copiedNotAdded';
  else if (item.type === 'times' && item.target == null && st > (item.stamps || 1)) line = 'notTimes';
  return { result, line, vars };
}

/** Parse "24 = 4 x 6" / "7 = 3 + 4" / "6 = 1/2 x 12" → { L, a, op, b } (numbers as strings). */
export function parseEquation(s) {
  const m = /^\s*([\d/]+)\s*=\s*([\d/]+)\s*([x×+])\s*([\d/]+)\s*$/.exec(String(s || ''));
  return m ? { L: m[1], a: m[2], op: m[3] === '+' ? '+' : '×', b: m[4] } : null;
}
const num = (s) => { const p = String(s).split('/'); return p.length === 2 ? Number(p[0]) / Number(p[1]) : Number(s); };
/**
 * The equation pill: with a "?" where the unknown is (unknown product, unknown unit or unknown "how many
 * times"), or solved. Returns { parts: [text, …], q: index of the "?" part or -1 }.
 */
export function equationShown(item, solved) {
  const e = parseEquation(item.equation);
  if (!e) return { parts: [String(item.equation || '')], q: -1 };
  const parts = [e.L, '=', e.a, e.op, e.b];
  if (solved) return { parts, q: -1 };
  if (item.type === 'times' && item.target == null) return { parts: [e.L, '=', '?', '×', String(item.unit)], q: 2 };
  let q = 0;
  if (item.type === 'times') q = num(e.a) === item.target ? 2 : 4;
  else if (item.type === 'unit') q = num(e.b) === item.target ? 4 : 2;
  const out = parts.slice(); out[q] = '?';
  return { parts: out, q };
}
/** Which of the three comparison unknowns an item asks for. */
export const unknownOf = (item) => (item.type === 'unit' ? 'smaller amount' : item.type === 'times' ? 'how many times' : 'bigger amount');

/** Stars for the whole game from first-ride landings (config.stars wording: "10 or more…", "6 or more…"). */
export function starsFor(firstRides, cfg = {}) {
  const n3 = parseInt(cfg.three, 10) || 10, n2 = parseInt(cfg.two, 10) || 6;
  return 1 + (firstRides >= n2 ? 1 : 0) + (firstRides >= n3 ? 1 : 0);
}

/** Remix: { unit, relation, n, hide: 0 long | 1 short | 2 how many times } → { def, card, total }. */
export function remixItem(pick, rcfg = {}, names = ['Static', 'Tally']) {
  const unit = pick.unit, rel = pick.relation === 'more' ? 'more' : 'times', n = pick.n;
  const hide = rel === 'more' && pick.hide === 2 ? 0 : pick.hide | 0;
  const total = rel === 'times' ? unit * n : unit + n;
  const [a, b] = names;
  const T = Object.assign({ times: "{a}'s ramp is {unit} planks. {b}'s ramp is {n} times as long.", more: "{a}'s ramp is {unit} planks. {b}'s ramp is {n} planks longer." }, rcfg.templates || {});
  const f = (s) => fill(s, { a, b, unit, n, total });
  let story, def;
  const equation = rel === 'times' ? `${total} = ${n} x ${unit}` : `${total} = ${unit} + ${n}`;
  if (hide === 0) {
    story = f(T[rel]) + ` How long is ${b}'s?`;
    def = { type: 'product', unit, relation: rel, n, target: total, par: rel === 'times' ? n : n + 1 };
  } else if (hide === 1) {
    story = rel === 'times' ? `${b}'s ramp is ${total} planks. That is ${n} times as long as ${a}'s. Build ${a}'s.`
      : `${b}'s ramp is ${total} planks. That is ${n} planks longer than ${a}'s. Build ${a}'s.`;
    def = { type: 'unit', relation: rel, total, n, target: unit };
  } else {
    story = `${a}'s ramp is ${unit} planks. ${b}'s ramp is ${total}. How many times as long is ${b}'s?`;
    def = { type: 'times', unit, total, target: n, par: n };
  }
  Object.assign(def, { scored: false, story, equation, after: rel === 'times' ? `${n} copies of ${unit} make ${total}.` : `${unit} and ${n} more make ${total}.` });
  return { def, card: story, total, hide };
}

/** The numbers the story maker offers for a short ramp: a "times" ramp must still fit in the park. */
export const remixNs = (unit, relation, ns, maxPlanks = 40) => ns.filter((n) => (relation === 'more' ? unit + n : unit * n) <= maxPlanks);

export function fill(s, o) { return String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m)); }

/** Play `item` from an empty build by following nextMove; returns the judge() of the final GO. */
export function playOut(item, maxPlanks = 40, guess0) {
  let b = newBuild(item);
  if (guess0) b.guess = guess0;
  for (let k = 0; k < 80; k++) {
    const m = nextMove(item, b);
    if (m === 'go' || m == null) return { j: judge(item, b), build: b, steps: k };
    const r = applyMove(item, b, m, maxPlanks);
    if (!r.ok) return { j: { result: 'stuck', why: r.why }, build: b, steps: k };
    b = r.build;
  }
  return { j: { result: 'loop' }, build: b, steps: 80 };
}

/** Node self-test of the pure functions and the quest content (spec §11). Returns [] when everything passes. */
export function selfTest(config) {
  const f = [];
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  const P = (o) => Object.assign({ type: 'product', unit: 6, relation: 'times', n: 4, target: 24 }, o);
  const build = (it, ms) => ms.reduce((b, m) => applyMove(it, b, m).build, newBuild(it));
  // the two moves
  const t = P();
  eq(build(t, ['stamp', 'stamp']).length, 12, 'two stamps of 6');
  eq(build(t, ['stamp', 'nudge', 'nudge']).length, 8, 'stamp + two nudges');
  eq(build(t, ['stamp', 'nudge', 'undo']).length, 6, 'take back a nudge');
  eq(applyMove(t, newBuild(t), 'undo').ok, false, 'nothing to take back');
  eq(applyMove(t, build(t, rep('stamp', 6)), 'stamp', 40).ok, false, 'capped at maxPlanks');
  // judging: the two misconceptions get their own lines
  eq(judge(t, build(t, ['stamp', 'nudge', 'nudge', 'nudge', 'nudge'])).line, 'addedNotCopied', '6 and 4 more for a times story');
  eq(judge(t, build(t, rep('stamp', 4))).result, 'land', '4 copies of 6 lands');
  const m = P({ relation: 'more', target: 10 });
  eq(judge(m, build(m, rep('stamp', 4))).line, 'copiedNotAdded', '4 copies for a more story');
  eq(judge(m, build(m, ['stamp', ...rep('nudge', 4)])).result, 'land', 'one copy and 4 nudges lands');
  eq(judge(t, build(t, ['stamp'])), { result: 'short', line: 'short', vars: { unit: 6, n: 4, gap: 18, total: 24 } }, 'short with a gap');
  // unit items: guess the hidden ramp
  const u = { type: 'unit', total: 24, n: 4, target: 6 };
  eq(judge(u, build(u, ['grow', 'grow', 'grow', 'grow', 'stamp', 'stamp', 'stamp', 'stamp'])).line, 'unitTooSmall', '4 copies of 5');
  eq(judge(u, build(u, ['grow', 'stamp'])).result, 'notReady', 'unit needs all copies');
  eq(build(u, ['grow', 'stamp', 'grow']).moves.length, 0, 'changing the guess clears the stamps');
  const um = { type: 'unit', relation: 'more', total: 9, n: 3, target: 6 };
  eq(playOut(um).j.result, 'land', 'unit item, more story');
  // equations: the unknown in all three positions
  eq(equationShown(P({ equation: '24 = 4 x 6' }), false).parts.join(' '), '? = 4 × 6', 'product unknown');
  eq(equationShown({ type: 'times', unit: 6, total: 24, target: 4, equation: '24 = 4 x 6' }, false).parts.join(' '), '24 = ? × 6', 'times unknown');
  eq(equationShown({ type: 'unit', total: 24, n: 4, target: 6, equation: '24 = 4 x 6' }, false).parts.join(' '), '24 = 4 × ?', 'unit unknown');
  eq(equationShown({ type: 'times', unit: 8, total: 12, target: null, equation: '12 = 8 + 4' }, true).parts.join(' '), '12 = 8 + 4', 'not-times solved');
  eq(remixNs(9, 'times', [2, 3, 4, 5, 6]), [2, 3, 4], 'remix keeps 9 × n inside the park');
  eq(starsFor(10, { three: '10 or more', two: '6 or more' }), 3, 'stars 10'); eq(starsFor(6), 2, 'stars 6'); eq(starsFor(0), 1, 'stars 0');
  // remix: every story the maker can write is playable
  for (const unit of [2, 5, 9]) for (const relation of ['times', 'more']) for (const n of remixNs(unit, relation, [2, 4, 6])) for (const hide of [0, 1, 2]) {
    const r = remixItem({ unit, relation, n, hide }, config && config.remix);
    const p = playOut(r.def);
    if (p.j.result !== 'land') f.push(`remix ${unit} ${relation} ${n} hide ${hide}: ${p.j.result}`);
  }
  // the quest content
  const C = config || {};
  const maxP = C.maxPlanks || 40;
  const unknowns = new Set();
  let count = 0;
  for (const lv of C.levels || []) {
    for (const it of lv.items || []) {
      count++;
      const id = `level ${lv.id} "${(it.story || it.prompt || it.type).slice(0, 34)}"`;
      if (it.type === 'toy') continue;
      unknowns.add(unknownOf(it));
      if (targetLength(it) > maxP) f.push(`${id}: ramp ${targetLength(it)} is longer than maxPlanks ${maxP}`);
      const p = playOut(it, maxP);
      if (p.j.result !== 'land') f.push(`${id}: the par build does not land (${p.j.result})`);
      const sol = solution(it);
      if (Array.isArray(sol) && it.par != null && sol.length !== it.par) f.push(`${id}: par ${it.par} but the build takes ${sol.length}`);
      const e = parseEquation(it.equation);
      if (!e) { f.push(`${id}: cannot read equation "${it.equation}"`); continue; }
      const L = num(e.L), a = num(e.a), b = num(e.b);
      if (Math.abs((e.op === '+' ? a + b : a * b) - L) > 1e-9) f.push(`${id}: equation ${it.equation} is not true`);
      if (L !== targetLength(it)) f.push(`${id}: equation total ${L} is not the ramp ${targetLength(it)}`);
      if (it.type === 'unit' && !(a === it.target || b === it.target)) f.push(`${id}: the hidden ramp ${it.target} is not in the equation`);
      if (!equationShown(it, false).parts.includes('?')) f.push(`${id}: no "?" in the equation pill`);
      if (it.type === 'product' && it.relation === 'times' && it.target !== it.unit * it.n) f.push(`${id}: target is not n × unit`);
      if (it.type === 'product' && it.relation === 'more' && it.target !== it.unit + it.n) f.push(`${id}: target is not unit + n`);
    }
  }
  if (C.levels) {
    for (const u of ['bigger amount', 'smaller amount', 'how many times']) if (!unknowns.has(u)) f.push(`no item asks for the ${u}`);
    if (count !== 28) f.push(`expected 28 items, found ${count}`);
  }
  return f;
}

// ─────────────────────────────────────────── the game ───────────────────────────────────────────
const INK = '#1f1a2e';
const UNIT_COL = ['#9a47ff', '#7f2df0'];      // copies of the unit (two shades, copy by copy)
const LONG_COL = ['#ff8a1e', '#f2730c'];      // the given long ramp (unit items)
const NUDGE_COL = '#fff1c2';
const BRACKET = '#5b0ecc';
const FOAM = ['#ffffff', '#ffd6e7', '#c9f3ff', '#fff3a6', '#e3d6ff', '#c8f7d5'];
const TRICKS = ['KICKFLIP!', 'OLLIE!', 'HEELFLIP!', '360 SPIN!', 'TAIL GRAB!', 'POP SHOVE!', 'NOSE GRIND!'];
const PITCH = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67];

// world layout (lane scale 1: one plank = one unit)
const X0 = -8.6;                      // the painted start line
const DECK_Y = 0.62, PH = 0.42;        // your lane: planks sit on a deck on posts
const DT = DECK_Y + PH;               // top of your planks
const YOUR_Z = 0.9, PD = 2.0;          // your lane's z and plank depth
const TOP_Y = 0.12, TOP_Z = -4.0;     // the story's ramp (behind, on the ground)
const TX = X0 - 2.0;                  // Tally's spot on the start block
const SZ = TOP_Z - 1.4, SY = 0.05;    // Static's spot: just behind the start of his own ramp
const PIT_Z0 = 2.9, PIT_Z1 = 5.9;     // the foam pit, in front of your lane
const LANE_FIT = 20;                  // planks that fit at scale 1; longer ramps zoom the lanes out

const GAME_CSS = `
.rs-story{position:absolute;left:0;right:0;margin:0 auto;top:12px;display:flex;align-items:center;gap:12px;width:max-content;max-width:min(880px,82%);
  padding:6px 22px 8px 8px;border-radius:28px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};color:${INK};
  font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:25px;line-height:1.28}
.rs-story.is-new{animation:s25-pop .35s ease-out}
.rs-story__who{flex:none;display:flex;flex-direction:column;align-items:center;margin:-2px 0}
.rs-story__who svg{display:block}
.rs-story__name{margin-top:-8px;padding:0 8px 1px;border-radius:999px;background:#2ee6e6;border:3px solid ${INK};font-family:'Fjalla One',sans-serif;font-weight:400;font-size:16px;letter-spacing:.05em}
.rs-story mark{background:#ffcf33;color:${INK};border-radius:6px;padding:0 4px;box-shadow:0 0 0 3px #e8112d;animation:rs-blink .5s ease-in-out 6 alternate}
@keyframes rs-blink{to{box-shadow:0 0 0 5px #e8112d}}
.rs-eq{position:absolute;right:16px;bottom:14px;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 20px 8px;border-radius:22px;
  background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};color:${INK}}
.rs-eq__k{font-family:'Fjalla One',sans-serif;font-size:17px;letter-spacing:.08em;color:#0080a9}
.rs-eq__v{display:flex;align-items:center;gap:10px;font-family:'Lexend',sans-serif;font-weight:800;font-size:38px;line-height:1.05;white-space:nowrap}
.rs-eq__q{display:inline-grid;place-items:center;min-width:48px;padding:0 8px;border-radius:12px;background:#ffcf33;border:3px solid ${INK}}
.rs-eq__q.is-flip{animation:rs-flip .5s ease-out}
.rs-eq.is-solved{background:#eaffd1}
.rs-eq.is-solved .rs-eq__k{color:#4f8a14}
@keyframes rs-flip{0%{transform:rotateX(90deg) scale(1.4)}60%{transform:rotateX(0) scale(1.25)}100%{transform:none}}
.rs-lane{display:inline-flex;align-items:center;gap:8px;padding:2px 12px 3px 4px;font-size:22px}
.rs-lane__tag{padding:1px 8px 2px;border-radius:999px;background:${INK};color:#fff;font-size:17px;letter-spacing:.05em}
.rs-lane b{font-family:'Lexend',sans-serif;font-weight:800;font-size:26px}
.rs-lane--you .rs-lane__tag{background:#0080a9}
.rs-lane--goal{border-style:dashed;background:rgba(255,255,255,.88)}
.rs-copy{padding:1px 10px 2px;border-radius:999px;background:#9a47ff;color:#fff;border:3px solid ${INK};box-shadow:2px 2px 0 ${INK};
  font-family:'Fjalla One',sans-serif;font-size:20px;letter-spacing:.04em;white-space:nowrap}
.rs-copy.is-new{animation:s25-pop .35s ease-out}
.rs-copy--ghost{background:rgba(255,255,255,.9);color:#5b0ecc;border-style:dashed;box-shadow:none}
.rs-nudge{padding:0 6px 1px;border-radius:9px;background:${NUDGE_COL};color:${INK};border:3px solid ${INK};font-family:'Fjalla One',sans-serif;font-size:20px;line-height:1.1}
.rs-stamp{padding:1px 10px 2px;border-radius:12px;background:#fff;border:3px solid ${INK};box-shadow:2px 2px 0 ${INK};font-family:'Fjalla One',sans-serif;font-size:21px;letter-spacing:.03em}
.rs-stamp b{font-family:'Lexend',sans-serif;font-weight:800;font-size:24px}
.rs-sign{display:grid;place-items:center;width:58px;height:58px;border-radius:10px;background:#fff;border:4px solid ${INK};box-shadow:3px 3px 0 ${INK};
  font-family:'Bungee',sans-serif;font-size:40px;color:#e8112d;transform:rotate(-8deg)}
.rs-zzz{font-family:'Bungee',sans-serif;font-size:40px;color:#9a47ff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:rs-zzz 1.2s ease-in-out infinite}
@keyframes rs-zzz{50%{transform:translate(8px,-10px) scale(1.1)}}
.rs-static{max-width:420px;font-size:22px;padding:10px 14px 12px}
.rs-static .s25-bubble__who{background:#9a47ff;color:#fff}
.rs-tally{max-width:380px}
.rs-pred{position:absolute;left:0;right:0;margin:0 auto;width:max-content;top:30%;display:flex;flex-direction:column;align-items:center;gap:14px;padding:18px 26px 16px;
  border-radius:26px;background:#fff;border:5px solid ${INK};box-shadow:7px 7px 0 ${INK};animation:s25-pop .3s ease-out}
.rs-pred__ask{font-family:'Lexend',sans-serif;font-weight:700;font-size:28px;color:${INK}}
.rs-pred__tiles{display:flex;gap:18px}
.rs-tile{min-width:230px;padding:16px 18px;border-radius:20px;background:var(--c,#2ee6e6);border:4px solid ${INK};box-shadow:0 6px 0 ${INK};
  font-family:'Lexend',sans-serif;font-weight:800;font-size:26px;color:${INK};text-align:center;transition:transform .12s}
.rs-tile.is-on{transform:translateY(-6px) scale(1.04);box-shadow:0 10px 0 ${INK},0 0 0 5px #fff,0 0 0 9px ${INK}}
.rs-pred__keys{display:flex;gap:10px;align-items:center;font-family:'Fjalla One',sans-serif;font-size:19px;color:#5f5f6b}
.rs-inset{position:absolute;right:16px;top:244px;padding:12px 16px 14px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};
  font-family:'Lexend',sans-serif;font-weight:600;font-size:20px;line-height:1.3;max-width:440px;animation:s25-pop .3s ease-out}
.rs-inset__k{font-family:'Fjalla One',sans-serif;font-size:18px;letter-spacing:.05em;color:#5b0ecc}
.rs-inset__rows{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.rs-inset__row{display:flex;align-items:center;gap:2px;min-height:24px}
.rs-inset__row span{width:24px;height:24px;border-radius:5px;border:2px solid ${INK}}
.rs-inset__row em{font-style:normal;font-family:'Fjalla One',sans-serif;font-size:20px;margin-left:10px;color:${INK}}
.rs-maker{position:absolute;left:0;right:0;margin:0 auto;width:max-content;top:10px;display:flex;gap:10px;padding:8px 10px;border-radius:24px;background:#fff;
  border:4px solid ${INK};box-shadow:5px 5px 0 ${INK}}
.rs-maker__row{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 12px 8px;border-radius:16px;border:3px solid transparent;opacity:.55}
.rs-maker__row.is-on{opacity:1;border-color:${INK};background:#e9fbff;animation:s25-pop .3s ease-out}
.rs-maker__row.is-done{opacity:1}
.rs-maker__k{font-family:'Fjalla One',sans-serif;font-size:17px;letter-spacing:.05em;color:#0080a9}
.rs-maker__v{display:flex;align-items:center;gap:8px;font-family:'Lexend',sans-serif;font-weight:800;font-size:24px;white-space:nowrap}
.rs-maker__v .s25-key{height:28px;min-width:30px;font-size:14px}
.rs-maker__row:not(.is-on) .s25-key{visibility:hidden}
`;

const FALLBACK = {
  maxPlanks: 40,
  levels: [{ id: 1, name: 'Stamp and nudge', newIdea: 'STAMP copies the whole ramp. NUDGE adds one plank.', items: [
    { type: 'product', unit: 3, relation: 'times', n: 2, target: 6, par: 2, scored: true, story: "Static's ramp is 3 planks. Make yours 2 times as long.", equation: '6 = 2 x 3', after: '2 copies of 3.' }] }],
  feedbackLines: {
    addedNotCopied: 'You built {unit} and {n} more. The story says {n} TIMES: {n} whole copies of {unit}.',
    copiedNotAdded: 'You made {n} copies. The story says {n} MORE: one copy, then {n} single planks.',
    short: 'Open circuit! The ramp ran out. It is {gap} planks short.', long: 'That ramp goes on and on. It is {gap} planks too long.',
    unitTooSmall: '{n} copies of {guess} only reach {reach}. The hidden ramp must be longer.', unitTooBig: '{n} copies of {guess} stick out past the end. The hidden ramp must be shorter.',
    land: 'Landed! {equation}', predictRight: 'You predicted it. What made you think so?', predictSurprise: "A surprise! The word 'times' was there, but this amount is the small one.",
    notTimes: 'The copies do not fit evenly. Try one copy and some nudges.',
  },
  hints: { product: ['', 'Is the story asking for whole copies, or for a few extra planks?', "Watch: '2 times as long as 3' is STAMP, STAMP. '2 longer than 3' is STAMP, NUDGE, NUDGE.", 'Static does the first move for you. You finish.'] },
  captions: { stamp: 'ka-chunk! one whole copy', nudge: 'tick, one plank', undo: 'pop, one move taken back', ride: 'wheels rolling', land: 'ding! landed the trick', short: 'whoosh... flump, into the foam pit', long: 'roll, roll, roll... snore' },
  remix: { units: [2, 3, 4, 5, 6, 7, 8, 9], ns: [2, 3, 4, 5, 6], relations: ['times', 'more'], hide: ['the long ramp', 'the short ramp', 'how many times'], saveKey: 'myRampStories', maxSaved: 5 },
  stars: { three: '10 or more', two: '6 or more' },
};

// Little readers for the story card (level 3 twist). Our own drawings; Tally and Static come from the cast.
const READER_SVG = {
  pip: `<svg viewBox="0 0 100 100" width="58" height="58" role="img" aria-label="Pip"><circle cx="50" cy="54" r="46" fill="#ffcf33" opacity=".35"/>
    <path d="M22 50 Q50 6 78 50 Z" fill="#ff5fa2" stroke="${INK}" stroke-width="4"/><rect x="44" y="12" width="12" height="10" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/>
    <circle cx="50" cy="62" r="25" fill="#f2b88a" stroke="${INK}" stroke-width="4"/><circle cx="41" cy="60" r="4" fill="${INK}"/><circle cx="59" cy="60" r="4" fill="${INK}"/>
    <path d="M40 71 Q50 80 60 71" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M18 52 L82 52" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`,
  vendor: `<svg viewBox="0 0 100 100" width="58" height="58" role="img" aria-label="The taco vendor"><circle cx="50" cy="54" r="46" fill="#ff8a1e" opacity=".3"/>
    <path d="M26 34 Q26 10 50 14 Q74 10 74 34 Z" fill="#fff" stroke="${INK}" stroke-width="4"/><rect x="26" y="32" width="48" height="9" rx="3" fill="#fff" stroke="${INK}" stroke-width="4"/>
    <circle cx="50" cy="63" r="24" fill="#c98b5a" stroke="${INK}" stroke-width="4"/><circle cx="42" cy="60" r="4" fill="${INK}"/><circle cx="58" cy="60" r="4" fill="${INK}"/>
    <path d="M40 72 Q50 79 60 72" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M66 86 Q80 64 94 86 Z" fill="#ffcf33" stroke="${INK}" stroke-width="3"/><path d="M70 82 Q80 70 90 82" fill="none" stroke="#8ec640" stroke-width="4"/></svg>`,
};
const READER_NAME = { tally: 'TALLY', static: 'STATIC', pip: 'PIP', vendor: 'TACO VENDOR' };

export function mount(root, ctx) {
  const { kit } = ctx;
  const { keys, sfx, hud } = kit;
  const C = Object.assign({}, FALLBACK, ctx.config || {});
  const lines = Object.assign({}, FALLBACK.feedbackLines, C.feedbackLines || {});
  const caps = Object.assign({}, FALLBACK.captions, C.captions || {});
  const hintsCfg = Object.assign({}, FALLBACK.hints, C.hints || {});
  const levels = (Array.isArray(C.levels) && C.levels.length && C.levels[0].items ? C.levels : FALLBACK.levels);
  const MAXP = C.maxPlanks || 40;
  const remixCfg = Object.assign({}, FALLBACK.remix, C.remix || {});
  const isRemix = ctx.mode === 'remix';
  const RM = kit.reducedMotion;
  const qTitle = (ctx.quest && ctx.quest.title) || meta.title;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ── stage ──
  const S = createStage25d(root, kit, {
    frame: '#0080a9', frameDark: '#004a63',
    label: 'Angle Park at dusk: two skate ramps side by side, the story ramp on top and your ramp below, with a toy stamper and a foam pit',
    rail: [
      { key: 'space', label: 'STAMP', color: '#ff5fa2' }, { key: 'right', label: 'NUDGE', color: '#f5b400' },
      { key: 'left', label: 'TAKE BACK', color: '#9a47ff' }, { key: 'click', label: 'GO', color: '#6fae2a' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'story', label: 'RAMP', value: '1/5' }, { id: 'landed', label: 'LANDED', value: 0 }, { id: 'combo', label: 'FIRST TRY', value: null }],
    camera: { fov: 24, tilt: 33, target: [0.6, 1.7, -0.3], fit: [27.6, 13.4], sway: 0.25 },
    sky: ['#58d3ff', '#c9f3ff', '#ffe0ef'], ground: '#a8f0c6',
  });
  const T = S.THREE;
  const style = document.createElement('style'); style.textContent = GAME_CSS; S.shell.appendChild(style);

  S.backdrop({
    ramps: [{ x: -14.5, z: -9.5, ry: 0.25, color: '#ff8a1e', h: 3.2, w: 6 }, { x: 16.5, z: -10, ry: Math.PI - 0.25, color: '#9a47ff', h: 3.6, w: 6 }, { x: 24, z: -4, ry: Math.PI + 0.3, color: '#2ee6e6', h: 2.6, w: 5 }, { x: -3, z: -15, ry: 0, color: '#ff5fa2', h: 3, w: 8 }],
    trees: [[-17.5, -6.5], [-8, -11], [-20, -12], [7, -13], [19.5, -6.5], [22, -12], [11, -17], [-12, -16], [27, -9], [0, -19]],
  });
  // Play mat with circuit traces (brand), under the lanes.
  S.mat2d(44, 11.6, (g, w, hh) => {
    g.fillStyle = '#d9f7ff'; g.beginPath(); g.roundRect(0, 0, w, hh, 50); g.fill();
    g.strokeStyle = '#a9e6f5'; g.lineWidth = 9; g.lineCap = 'round';
    for (let i = 0; i < 20; i++) {
      const y = 36 + ((i * 97) % (hh - 72)), x = 30 + ((i * 211) % (w - 220));
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 110, y); g.lineTo(x + 150, y + (i % 2 ? 36 : -36)); g.lineTo(x + 260, y + (i % 2 ? 36 : -36)); g.stroke();
      g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 260, y + (i % 2 ? 36 : -36), 9, 0, 7); g.fillStyle = '#a9e6f5'; g.fill();
    }
    g.strokeStyle = '#0080a9'; g.lineWidth = 12; g.beginPath(); g.roundRect(9, 9, w - 18, hh - 18, 44); g.stroke();
  }, { at: [X0 + 17.5, 0.03, -1.2], px: 36 });
  // lane beds: a pale strip for the story's ramp, a dark track for yours (so an empty lane still reads as a lane)
  S.box(46, 0.06, PD + 0.5, { color: '#e6dcff', at: [X0 + 23, 0.05, TOP_Z] });
  S.box(46, 0.06, PD + 0.7, { color: '#2a2340', at: [X0 + 23, 0.05, YOUR_Z] });
  S.mat2d(46, 0.3, (g, w, hh) => { g.fillStyle = '#2a2340'; g.fillRect(0, 0, w, hh); g.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 48) g.fillRect(x, hh * 0.25, 26, hh * 0.5); }, { at: [X0 + 23, 0.09, YOUR_Z], px: 40 });
  // the painted start line across both lanes (checkers)
  S.mat2d(0.9, 7.6, (g, w, hh) => {
    const c = 10; const sz = w / 2;
    for (let y = 0; y * sz < hh; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? INK : '#ffffff'; g.fillRect(x * sz, y * sz, sz, sz); }
    void c;
  }, { at: [X0 - 0.45, 0.11, (TOP_Z + YOUR_Z) / 2], px: 40 });
  // start block for Tally (red, the brand) and a start flag
  S.box(3.6, DT, PD + 0.3, { r: 0.18, color: '#e8112d', at: [X0 - 1.9, DT / 2, YOUR_Z] });
  S.box(3.9, 0.18, PD + 0.5, { r: 0.08, color: '#ffffff', at: [X0 - 1.9, DT - 0.02, YOUR_Z] });
  const flag = S.group({ at: [X0 - 1.0, 0, TOP_Z - 1.2] });
  S.cyl(0.09, 0.09, 4.2, { color: INK, parent: flag, at: [0, 2.1, 0], seg: 6 });
  const flagCloth = S.box(1.5, 0.95, 0.06, { color: '#ffffff', parent: flag, at: [0.8, 3.7, 0] });
  S.box(0.75, 0.48, 0.07, { color: INK, parent: flag, at: [0.43, 3.94, 0] }); S.box(0.75, 0.48, 0.07, { color: INK, parent: flag, at: [1.18, 3.46, 0] });

  // ── foam pit (in front of your lane) ──
  const PIT_X0 = X0 - 4.2, PIT_X1 = X0 + 40;
  const pitL = PIT_X1 - PIT_X0, pitCx = (PIT_X0 + PIT_X1) / 2, pitCz = (PIT_Z0 + PIT_Z1) / 2;
  S.box(pitL, 0.25, PIT_Z1 - PIT_Z0, { color: '#2a2340', at: [pitCx, 0.1, pitCz] });
  S.box(pitL + 0.6, 1.05, 0.42, { r: 0.16, color: '#ff5fa2', at: [pitCx, 0.52, PIT_Z1 + 0.1] });
  S.box(pitL + 0.6, 0.8, 0.36, { r: 0.14, color: '#ff5fa2', at: [pitCx, 0.4, PIT_Z0 - 0.1] });
  S.box(0.42, 1.05, PIT_Z1 - PIT_Z0 + 0.5, { r: 0.16, color: '#ff5fa2', at: [PIT_X0 - 0.1, 0.52, pitCz] });
  S.box(pitL + 0.7, 0.14, 0.5, { r: 0.06, color: '#ffffff', at: [pitCx, 1.08, PIT_Z1 + 0.1] });
  const NFOAM = 170;
  const foamIns = S.instanced(S.geo.box(0.62, 0.62, 0.62, 0.14), S.mat('#ffffff'), NFOAM, { colors: true });
  const foam = [];
  {
    const r = kit.rng('ramp-stamp-foam');
    for (let i = 0; i < NFOAM; i++) {
      const x = PIT_X0 + 0.4 + r() * (pitL - 0.8), z = PIT_Z0 + 0.35 + r() * (PIT_Z1 - PIT_Z0 - 0.7);
      foam.push({ x, z, y0: 0.45 + r() * 0.42, y: 0, vy: 0, ry: r() * 3, rx: r() * 0.6, col: FOAM[i % FOAM.length], ph: r() * 6 });
    }
  }
  const pitLabel = S.pin('FOAM PIT', [X0 + 13, 1.15, PIT_Z1 + 0.3], { cls: 's25-pill', anchor: 'center' });
  pitLabel.inner.style.cssText = 'font-size:18px;padding:1px 10px 2px;background:#ff5fa2;color:#fff';

  // ── Angle Park party decor: bunting and balloons (alive at idle) ──
  const flags = S.instanced(S.geo.cone(0.42, 0.9, 3), S.mat('#ffffff'), 40, { colors: true });
  const strings = [[[-17.5, 5.6, -6.5], [-8, 6.2, -11]], [[-8, 6.2, -11], [7, 6.2, -13]], [[7, 6.2, -13], [19.5, 5.6, -6.5]]];
  function stepBunting(t) {
    let n = 0;
    strings.forEach(([a, b], si) => {
      for (let k = 1; k < 12; k++) {
        const u = k / 12, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * 1.8, z = a[2] + (b[2] - a[2]) * u;
        flags.set(n, x, y - 0.45, z, 1, 1, 0.25, RM ? 0 : Math.sin(t * 2.4 + k) * 0.25, S.colors[(k + si) % 6], Math.PI, 0);
        n++;
      }
    });
    flags.count(n); flags.commit();
  }
  const balloons = S.instanced(S.geo.sphere(0.9, 12), S.mat('#ffffff'), 4, { colors: true });
  const BAL = [[-15.2, 4.6, -4.5, '#ff5fa2'], [-13.4, 3.9, -6.5, '#ffcf33'], [18.0, 4.8, -6, '#2ee6e6'], [19.8, 4.1, -4.2, '#9a47ff']];
  function stepBalloons(t) {
    BAL.forEach(([x, y, z, c], k) => balloons.set(k, x + (RM ? 0 : Math.sin(t * 0.7 + k) * 0.3), y + (RM ? 0 : Math.sin(t * 1.3 + k * 2) * 0.35), z, 1, 1.2, 1, 0, c));
    balloons.count(BAL.length); balloons.commit();
  }

  // ── planks, notches, brackets, ghosts, posts (all instanced) ──
  const planks = S.instanced(S.geo.box(0.92, PH, PD, 0.1), S.mat('#ffffff'), 96, { colors: true });
  const notches = S.instanced(S.geo.box(0.34, 0.1, 0.5, 0.04), S.mat(INK), 44);
  const brackets = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffffff'), 64, { colors: true });
  const ghosts = S.instanced(S.geo.box(0.9, PH, PD - 0.04), S.mat('#ffffff', { basic: true, transparent: true, opacity: 0.42 }), 96, { colors: true });
  const MODEL_Z = -2.25;                                    // the model row sits between the two lanes
  const modelIns = S.instanced(S.geo.box(0.9, 0.32, 1.2, 0.08), S.mat('#ffffff', { transparent: true, opacity: 0.85 }), 48, { colors: true });
  const posts = S.instanced(S.geo.cyl(0.13, 0.16, DECK_Y, 6), S.mat('#3a344d'), 24);
  const beam = S.box(1, 0.16, PD * 0.7, { color: '#3a344d', at: [0, DECK_Y - 0.08, YOUR_Z] });
  // kicker (the lip at the end of your ramp) and the landing ramp that pops up on a good ride
  const kicker = S.group({ at: [0, DT, YOUR_Z] });
  S.box(0.9, 0.18, PD, { r: 0.05, color: '#ffcf33', parent: kicker, at: [0.35, 0.18, 0] }).rotation.z = 0.42;
  const goalPost = S.group({ at: [0, DT, YOUR_Z - PD / 2 + 0.15] });
  S.cyl(0.08, 0.08, 1.7, { color: INK, parent: goalPost, at: [0, 0.85, 0], seg: 6 });
  S.box(0.9, 0.55, 0.06, { color: '#ffcf33', parent: goalPost, at: [0.47, 1.4, 0] });
  goalPost.visible = false;
  const landing = S.group({ at: [0, 0, YOUR_Z] });
  S.box(3.2, 0.3, 2.0, { r: 0.1, color: '#8ec640', parent: landing, at: [0, 1.0, 0] }).rotation.z = -0.38;
  S.box(1.0, 1.5, 2.0, { r: 0.1, color: '#6fae2a', parent: landing, at: [-1.3, 0.75, 0] });
  landing.visible = false;
  const LS = { s: 1 };                      // lane scale (tweened when ramps get long)
  const lx = (i) => X0 + i * LS.s;          // left edge of plank i

  // ── the stamper: a big toy stamp on a spring ──
  const stamper = S.group({ at: [X0 + 2, DT + 3.2, YOUR_Z] });
  const headMat = S.mat('#ff5fa2').clone(), plateMat = S.mat('#9a47ff').clone();
  const head = new T.Mesh(S.geo.box(1, 1.0, PD + 0.2, 0.26), headMat); head.position.y = 0.5; stamper.add(head);
  const plate = new T.Mesh(S.geo.box(1, 0.2, PD, 0.06), plateMat); plate.position.y = -0.08; stamper.add(plate);
  const flapL = S.box(0.12, 0.75, PD + 0.2, { color: '#2ee6e6', parent: stamper, at: [-0.5, 0.2, 0] }), flapR = S.box(0.12, 0.75, PD + 0.2, { color: '#2ee6e6', parent: stamper, at: [0.5, 0.2, 0] });
  S.cyl(0.16, 0.16, 0.7, { color: '#ffffff', parent: stamper, at: [0, 1.25, 0], seg: 8 });
  const knob = S.sphere(0.46, { color: '#8ec640', parent: stamper, at: [0, 1.75, 0], seg: 14 });
  const springG = S.group({ parent: stamper, at: [0, 2.2, 0] });
  for (let k = 0; k < 4; k++) S.cyl(0.42, 0.42, 0.12, { color: '#ffcf33', parent: springG, at: [0, k * 0.34, 0], seg: 12 });
  stamper.userData.floor = DT;
  S.blob(stamper, { r: 1.3, y: DT + 0.03 });
  const ST = { x: X0 + 2, y: DT + 3.2, slam: 0, sq: 0, sv: 0, shake: 0, w: 2, bulge: 0, spin: 0 };
  const _sp = new T.Vector3();
  const stamperPin = S.pin('', () => _sp.set(stamper.position.x + ST.w / 2 + 0.35, stamper.position.y + 0.5, YOUR_Z), { cls: 'rs-stamp', html: true, anchor: 'left' });
  stamperPin.show(false);

  // ── characters ──
  const tally = S.sprite({ cast: 'tally', mood: 'happy', height: 3.1, at: [TX, DT + 0.3, YOUR_Z] });
  const stat = S.sprite({ cast: 'static', mood: 'happy', height: 2.1, at: [X0 + 0.7, SY, SZ] });
  const board = S.group({ at: [TX, DT + 0.18, YOUR_Z] });
  S.box(1.8, 0.14, 0.8, { r: 0.06, color: '#ff5fa2', parent: board, at: [0, 0.06, 0] });
  for (const wx of [-0.55, 0.55]) { const w = S.cyl(0.15, 0.15, 0.9, { color: '#ffcf33', parent: board, at: [wx, -0.1, 0], seg: 10 }); w.rotation.x = Math.PI / 2; }
  S.blob(tally.obj, { r: 1.0 }); S.blob(stat.obj, { r: 0.7 });
  tally.obj.userData.floor = DT; stat.obj.userData.floor = SY;
  const R = { x: TX, y: DT + 0.3, z: YOUR_Z, rot: 0, riding: false };
  const SP = { x: X0 + 0.7, y: SY, z: SZ, busy: false };

  // ── DOM: story, equation, pills, bubbles ──
  const storyEl = document.createElement('div'); storyEl.className = 'rs-story';
  storyEl.innerHTML = '<div class="rs-story__who"></div><div class="rs-story__t"></div>';
  const storyWho = storyEl.firstChild, storyT = storyEl.lastChild;
  S.view.appendChild(storyEl);
  storyEl.style.display = 'none';
  const eqEl = document.createElement('div'); eqEl.className = 'rs-eq';
  eqEl.innerHTML = '<div class="rs-eq__k">EQUATION</div><div class="rs-eq__v"></div>';
  const eqV = eqEl.lastChild;
  S.view.appendChild(eqEl);
  const vTop = new T.Vector3(), vYou = new T.Vector3(), vGoal = new T.Vector3();
  const topPin = S.pin('', () => vTop, { cls: 's25-pill rs-lane', html: true, anchor: 'left' });
  const youPin = S.pin('', () => vYou, { cls: 's25-pill rs-lane rs-lane--you', html: true, anchor: 'left' });
  const goalPin = S.pin('', () => vGoal, { cls: 's25-pill rs-lane rs-lane--goal', html: true, anchor: 'bottom' });
  goalPin.show(false);
  const copyPins = Array.from({ length: 9 }, () => { const p = S.pin('', [0, 0, 0], { cls: 'rs-copy', anchor: 'top' }); p.v = new T.Vector3(); p.retarget(p.v); p.show(false); return p; });
  const nudgePins = Array.from({ length: 14 }, () => { const p = S.pin('+1', [0, 0, 0], { cls: 'rs-nudge', anchor: 'bottom' }); p.v = new T.Vector3(); p.retarget(p.v); p.show(false); return p; });
  const ghostPin = S.pin('', [0, 0, 0], { cls: 'rs-copy rs-copy--ghost', anchor: 'left' }); ghostPin.v = new T.Vector3(); ghostPin.retarget(ghostPin.v); ghostPin.show(false);
  const _sg = new T.Vector3(), _sz = new T.Vector3();
  const signPin = S.pin('?', () => _sg.set(R.x + 0.9, R.y + 3.2, R.z), { cls: 'rs-sign', anchor: 'bottom' }); signPin.show(false);
  const zzzPin = S.pin('Zzz', () => _sz.set(R.x + 1.0, R.y + 3.4, R.z), { cls: 'rs-zzz', anchor: 'bottom' }); zzzPin.show(false);

  const bubble = document.createElement('div'); bubble.className = 's25-bubble rs-tally';
  bubble.innerHTML = '<span class="s25-bubble__who">TALLY</span><span class="rs-say"></span>';
  const sayEl = bubble.querySelector('.rs-say');
  const _tb = new T.Vector3();
  const bubblePin = S.pin(bubble, () => _tb.set(TX - 1.2, 0.6, PIT_Z1 - 0.3), { anchor: 'left', offset: [12, 0] });
  const sbub = document.createElement('div'); sbub.className = 's25-bubble rs-static';
  sbub.innerHTML = '<span class="s25-bubble__who">STATIC</span><span class="rs-say"></span>';
  const sSayEl = sbub.querySelector('.rs-say');
  const _sb = new T.Vector3();
  const sBubblePin = S.pin(sbub, () => _sb.set(stat.obj.position.x + 0.55, stat.obj.position.y + 1.2, stat.obj.position.z), { anchor: 'bottom-left', offset: [0, 30] });
  sBubblePin.show(false);
  bubblePin.show(false);

  // ── game state ──
  const G = {
    phase: 'boot', li: 0, ii: 0, item: null, build: { moves: [], length: 0, guess: 0 }, rides: 0, results: {}, streak: 0, landed: 0,
    completed: false, toyT: 0, toyPresses: 0, rung: 0, rungAt: -99, hintsUsed: 0, idle: 0, misses: 0, levelItems: [], introduced: new Set(),
    model: null, gap: 0, overhang: 0, moodT: 0, inset: null, sSay: 0, thin: false, noHintsNext: false, solved: false, peekT: 0,
    compare: null, prevBuild: null, pred: null, maker: null, botMissed: {}, firstTry: 0,
  };
  let run = 0, alive = true;
  const B = () => G.build;

  function say(text, mood) {
    sayEl.textContent = text || '';
    bubblePin.show(!!text);
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    if (mood) setMood(mood);
    if (text) hud.describe(text);
  }
  function setMood(m, hold = 2.2) { tally.setMood(m); G.moodT = hold; }
  function staticSay(text, ms = 3200) {
    sSayEl.textContent = text || ''; sBubblePin.show(!!text);
    if (text) { const my = ++G.sSay; kit.after(ms, () => { if (G.sSay === my) sBubblePin.show(false); }); }
  }

  // ── items ──
  function buildItem(def, li, ii) {
    const it = Object.assign({ type: 'product', relation: 'times' }, def);
    it.li = li; it.ii = ii;
    it.id = def.id || `${li + 1}.${ii + 1}`;
    if (it.type === 'toy') it.unit = def.unit || 2;
    return it;
  }
  const hintType = (it) => (it.type === 'unit' ? 'unit' : it.type === 'times' ? 'times' : 'product');
  const keyOf = (move, it) => ({ stamp: 'space', nudge: 'right', undo: 'left', grow: 'right', shrink: 'left', go: 'click' })[move] || null;
  const moveOf = (key, it) => {
    if (key === 'space') return 'stamp';
    if (key === 'right') return it && it.type === 'unit' ? 'grow' : 'nudge';
    if (key === 'left') return it && it.type === 'unit' ? 'shrink' : 'undo';
    return null;
  };
  function readerFor(it) {
    if (it.li === 2) return ['pip', 'vendor', 'tally', 'pip', 'tally'][it.ii % 5];
    if (it.type === 'toy') return 'tally';
    return it.li === 5 ? 'static' : 'tally';
  }
  function setStory(it, html) {
    const who = it ? readerFor(it) : 'tally';
    storyWho.innerHTML = (READER_SVG[who] || portrait(who, 'happy', { size: 58 })) + `<span class="rs-story__name">${READER_NAME[who] || 'TALLY'}</span>`;
    storyT.innerHTML = html;
    storyEl.style.display = '';
    storyEl.classList.remove('is-new'); void storyEl.offsetWidth; storyEl.classList.add('is-new');
  }
  function renderEq(solved, flip) {
    const it = G.item;
    if (!it || it.type === 'toy' || !it.equation) { eqEl.style.display = 'none'; return; }
    eqEl.style.display = '';
    const e = equationShown(it, solved);
    eqV.innerHTML = e.parts.map((p, k) => (k === e.q ? '<span class="rs-eq__q">?</span>' : `<span${solved && k === equationShown(it, false).q && flip ? ' class="rs-eq__q is-flip"' : ''}>${esc(p)}</span>`)).join('');
    eqEl.classList.toggle('is-solved', !!solved);
  }

  // ── lanes: what to draw ──
  /** The top lane: an array of plank colors + copy groups. */
  function topSpec() {
    const it = G.item;
    if (G.compare) return specFromMoves(G.compare.moves, false);
    if (G.phase === 'maker' && G.maker) return { planks: rep(UNIT_COL[0], G.maker.unit), copies: [[0, G.maker.unit]] };
    if (!it) return { planks: [], copies: [] };
    if (it.type === 'unit') return { planks: Array.from({ length: it.total }, (_, i) => LONG_COL[i % 2 ? 1 : 0]), copies: [] };
    return { planks: rep(UNIT_COL[0], it.unit), copies: [[0, it.unit]] };
  }
  function specFromMoves(moves) {
    const planks = [], copies = [], kinds = [];
    let c = 0;
    for (const m of moves) {
      if (m.k === 'stamp') { copies.push([planks.length, m.n]); for (let i = 0; i < m.n; i++) { planks.push(UNIT_COL[c % 2]); kinds.push('stamp'); } c++; }
      else for (let i = 0; i < m.n; i++) { planks.push(NUDGE_COL); kinds.push('nudge'); }
    }
    return { planks, copies, kinds };
  }
  // your lane, with per-plank animation state (pop on stamp, slide on nudge)
  let yourVis = [];
  function syncYour(kind) {
    const sp = specFromMoves(B().moves);
    const next = sp.planks.map((col, i) => {
      const old = yourVis[i];
      if (old && old.kind === sp.kinds[i] && old.col === col) return old;
      return { col, kind: sp.kinds[i], pop: kind === 'stamp' ? 1 : 0, slide: kind === 'nudge' ? 1.6 : 0, drop: kind === 'stamp' && !RM ? 0.5 : 0 };
    });
    yourVis = next;
    G.yourCopies = sp.copies;
  }
  /** The ramp the story asks for, as moves (the model's ghost row). */
  function modelMoves(it) {
    if (it.type === 'unit') return rep({ k: 'stamp', n: it.target }, needStamps(it)).concat(it.relation === 'more' ? [{ k: 'extra', n: it.n }] : []);
    const sol = solution(it);
    return sol.map((k) => ({ k, n: k === 'stamp' ? stampSize(it) : 1 }));
  }
  function goalLen() { const it = G.item; return it && (it.type === 'times' || it.type === 'unit') ? it.total : 0; }

  function laneNeed() {
    const it = G.item;
    let need = Math.max(B().length + 1.5, topSpec().planks.length + 3);
    if (it && (it.type === 'times' || it.type === 'unit')) need = Math.max(need, it.total + 1.5);
    if (G.model) need = Math.max(need, lenOf(G.model.moves) + 1);
    if (it && it.type === 'unit') need = Math.max(need, B().guess * needStamps(it) + 1);
    return need;
  }
  let lsTarget = 1;
  function fitLanes() {
    const s = Math.max(0.5, Math.min(1, LANE_FIT / laneNeed()));
    if (Math.abs(s - lsTarget) < 0.01) return;
    lsTarget = s;
    if (RM) LS.s = s; else kit.tween(LS, { s }, 450, 'inOut');
  }

  // ── flow ──
  async function start() {
    const my = ++run;
    hud.level(0, 0);
    renderEq();
    if (isRemix) return remixStart(my);
    if (ctx.level > 1) { G.li = Math.min(levels.length - 1, Math.max(0, (ctx.level || 1) - 1)); return levelStart(my); }
    levelStart(my);
  }
  async function levelStart(my) {
    const lv = levels[G.li];
    G.ii = 0; G.levelItems = lv.items.slice();
    hud.level(G.li + 1, levels.length);
    hud.title(`${qTitle} · ${lv.name}`);
    const scoredN = G.levelItems.filter((d) => d.type !== 'toy').length;
    S.hud.set('story', `1/${scoredN}`);
    const first = G.levelItems[0];
    if (first && first.type === 'toy' && !G.toyDone) return itemStart(my);   // toy first: no card before the toy
    G.phase = 'card';
    await S.card({ kind: 'levelIntro', kicker: `LEVEL ${G.li + 1} OF ${levels.length}`, title: lv.name, lines: [lv.newIdea || lv.goal || ''],
      keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (my !== run) return;
    if (G.levelItems[0] && G.levelItems[0].type === 'toy') G.ii = 1;
    if (lv.id === 6 || G.li === 5) await staticShuffles();
    if (my !== run) return;
    itemStart(my);
  }
  async function itemStart(my, opts = {}) {
    const def = G.levelItems[G.ii];
    const it = buildItem(def, G.li, G.ii);
    if (it.spicy && !opts.retry) {
      G.phase = 'card';
      const k = await S.card({ kind: 'spicy', kicker: 'SPICY!', title: 'Bonus ramp', lines: [def.story || '', { text: 'This one is extra. You can skip it.', small: true }],
        keys: [{ key: 'space', label: 'TRY IT', primary: true }, { key: 'right', label: 'SKIP' }] });
      if (my !== run) return;
      if (k === 'right') return nextItem(my);
    }
    G.item = it; G.solved = false;
    G.build = newBuild(it); G.rides = 0; G.rung = 0; G.rungAt = -99; G.hintsUsed = 0; G.idle = 0; G.misses = 0; G.nopes = 0;
    G.model = null; G.gap = 0; G.overhang = 0; G.compare = null; G.pred = null; G.predicted = null;
    G.sSay++; sBubblePin.show(false);
    G.noHints = !!G.noHintsNext; G.noHintsNext = false;
    hideHelp();
    syncYour();
    landing.visible = false;
    const scored = G.levelItems.filter((d) => d.type !== 'toy');
    const idx = scored.indexOf(def);
    if (idx >= 0) S.hud.set('story', `${idx + 1}/${scored.length}`);
    // stamper look: a tarp in unit items, "1/2" on the spicy one
    const tarp = it.type === 'unit';
    headMat.color.set(tarp ? '#2ee6e6' : it.type === 'half' ? '#ff8a1e' : '#ff5fa2');
    plateMat.color.set(tarp ? '#1aa9b8' : '#9a47ff');
    flapL.visible = flapR.visible = tarp;
    stamperPin.show(tarp || it.type === 'half');
    renderStamperPin();
    renderEq(false);
    setRail(it);
    fitLanes();
    if (it.type === 'toy') return toy(my);
    setStory(it, esc(def.story || def.prompt || ''));
    if (def.story && kit.settings.readAloud) sfx.say(def.story);
    say(it.guided ? (def.prompt || '') : (G.li === 3 && G.ii === 0 ? 'The short one is under the tarp!' : ['Read it. Then build it.', 'Copies or planks?', 'Your move!', 'Build the story.'][(G.li + G.ii) % 4]), 'happy');
    if (it.type === 'unit' && def.predict && !opts.retry) {
      G.phase = 'predict';
      await predict(it, my);
      if (my !== run) return;
      say(`GROW or SHRINK the hidden ramp. Then STAMP ${needStamps(it)} copies and GO.`, 'happy');
    }
    G.phase = 'input';
    twist(it);
    guideGlow();
  }
  // Toy first: 15 s of free stamping and nudging on a 2-plank unit. No goal.
  function toy(my) {
    G.phase = 'toy'; G.toyT = 0; G.toyPresses = 0;
    hud.title(`${qTitle} · free play`);
    setStory(G.item, `<b>${esc(G.item.prompt || 'A toy ramp! Stamp it. Nudge it.')}</b>`);
    eqEl.style.display = 'none';
    say('SPACE stamps a whole copy. → nudges one plank.', 'happy');
    void my;
  }
  async function endToy() {
    const my = run;
    G.phase = 'card'; G.toyDone = true;
    await staticRidesToy();
    if (my !== run) return;
    G.phase = 'card';
    await S.card({ kind: 'toyEnd', kicker: 'ANGLE PARK', title: 'Build the ramps!', lines: [G.item.after || 'Big move, whole copy. Small move, one plank.', 'Read each story. Then send Tally down your ramp.'],
      keys: [{ key: 'space', label: 'LET\'S GO', primary: true }] });
    if (my !== run) return;
    if (levels[G.li]) hud.title(`${qTitle} · ${levels[G.li].name}`);   // free play is over: the header names the level
    G.ii++;
    itemStart(my);
  }
  async function staticRidesToy() {
    // twist (level 1): Static rides the toy ramp, whatever you built
    if (RM || !B().length) return;
    const end = lx(B().length);
    SP.busy = true;
    staticSay('My turn! Wheee!', 2600);
    stat.setMood('proud');
    await kit.tween(SP, { x: X0 + 0.3, z: YOUR_Z, y: DT }, 380, 'inOut');
    stat.hop(0.6);
    sfx.noise(0.6, { filter: { freq: 500, to: 1400 }, gain: 0.06 });
    await kit.tween(SP, { x: end }, 260 + B().length * 45, 'in');
    stat.hop(2.0, 520);
    S.shout('WHEEE!', new T.Vector3(end + 1, 4, YOUR_Z), { color: '#9a47ff', size: 48 });
    await kit.tween(SP, { x: end + 2.4, z: 4.3, y: 0.5 }, 520, 'out');
    flump(new T.Vector3(end + 2.4, 0.8, 4.3));
    await kit.after(600);
    await kit.tween(SP, { x: staticHome(), z: SZ, y: SY }, 520, 'inOut');
    SP.busy = false;
    stat.setMood('happy');
  }
  async function staticShuffles() {
    if (RM) return;
    SP.busy = true;
    stat.setMood('proud');
    staticSay('I shuffled the story cards! Hee hee.', 2600);
    for (let k = 0; k < 4; k++) {
      stat.hop(1.2, 260);
      S.burst(new T.Vector3(SP.x + k * 2, SP.y + 2.2, SP.z + 1), { count: 16, up: 8, speed: 7, size: 2.6, colors: ['#ffffff', '#ffffff', '#ffcf33', '#ff5fa2', '#2ee6e6'] });
      S.bump(2);
      sfx.noise(0.08, { filter: 5000, gain: 0.06 });
      await kit.after(280);
    }
    S.shout('SHUFFLE!', new T.Vector3(SP.x + 2, 4.5, SP.z), { color: '#ff5fa2', size: 48 });
    SP.busy = false;
    stat.setMood('happy');
  }
  // The "shorter or longer?" prediction (unit items). Never scored.
  function predict(it, my) {
    return new Promise((resolve) => {
      const p = it.predict;
      const box = document.createElement('div'); box.className = 'rs-pred';
      box.innerHTML = `<div class="rs-pred__ask">${esc(p.ask)}</div><div class="rs-pred__tiles">${p.choices.map((c, k) => `<div class="rs-tile${k === 0 ? ' is-on' : ''}" style="--c:${k ? '#ff8a1e' : '#2ee6e6'}">${esc(c)}</div>`).join('')}</div>
        <div class="rs-pred__keys"><span class="s25-key">←</span><span class="s25-key">→</span> choose <span class="s25-key">SPACE</span> pick</div>`;
      S.view.appendChild(box);
      G.pred = { box, sel: 0, it, done: (k) => { box.remove(); G.pred = null; G.predicted = k; resolve(k); } };
      say('Predict first. Then build it!', 'puzzled');
      void my;
    });
  }
  function predMove(d) {
    const P = G.pred; if (!P) return;
    P.sel = (P.sel + d + 2) % 2;
    P.box.querySelectorAll('.rs-tile').forEach((t, k) => t.classList.toggle('is-on', k === P.sel));
    sfx.note(72 + P.sel * 3, 0.06, 'triangle', 0.1);
  }
  function predPick() {
    const P = G.pred; if (!P) return;
    sfx.blip();
    S.burst(new T.Vector3(0, 4, 1), { count: 10, up: 4 });
    P.done(P.sel);
  }

  // A little surprise at the start of each burst (v2: bursts with twists).
  function twist(it) {
    if (RM || it.guided) return;
    if (it.li === 3) return staticPeeks();
    const n = (G.li * 7 + G.ii * 3) % 4;
    if (n === 0) { tally.hop(0.9); S.shout('GO!', new T.Vector3(R.x, R.y + 3.8, R.z), { color: '#8ec640', size: 44 }); sfx.note(76, 0.08, 'square', 0.06); }
    else if (n === 1) staticPhotobomb();
    else if (n === 2) { stamperDrop(); }
    else { S.burst(new T.Vector3(BAL[2][0], BAL[2][1], BAL[2][2]), { count: 18, up: 6 }); sfx.note(84, 0.1, 'triangle', 0.08); }
  }
  async function staticPhotobomb() {
    if (SP.busy) return;
    SP.busy = true;
    const home = SP.x;
    stat.setMood('proud'); stat.hop(1.4, 420);
    sfx.sweep(900, 1400, 0.15, 'square', 0.05);
    await kit.tween(SP, { x: home - 2.5 }, 300, 'out');
    await kit.after(200);
    await kit.tween(SP, { x: home }, 300, 'inOut');
    SP.busy = false;
    stat.setMood('happy');
  }
  async function staticPeeks() {
    // twist (level 4): Static keeps peeking under the tarp
    if (SP.busy || RM) return;
    SP.busy = true;
    stat.setMood('surprised');
    await kit.tween(SP, { x: stamper.position.x - 0.4, z: YOUR_Z - 0.4, y: DT + 0.3 }, 420, 'inOut');
    stat.hop(0.9, 300);
    ST.bulge = 0.6;
    sfx.noise(0.12, { filter: 2500, gain: 0.07 });
    staticSay(['Ooh, I peeked! Hee hee.', 'I know how long it is!', 'Psst… it is NOT 24.'][G.ii % 3], 2200);
    await kit.after(700);
    await kit.tween(SP, { x: staticHome(), z: SZ, y: SY }, 480, 'inOut');
    SP.busy = false;
    stat.setMood('happy');
  }
  async function stamperDrop() {
    ST.yOff = 9;
    kit.tween(ST, { yOff: 0 }, 520, 'bounce').then(() => { ST.sv -= 8; sfx.drum('kick', 0.4); S.bump(2); });
  }

  function setRail(it) {
    const toyish = it.type === 'toy';
    S.rail.off('left', toyish && !G.introduced.has('left'));
    S.rail.off('click', toyish);
    S.rail.off('right', false); S.rail.off('space', false);
    if (it.type === 'unit') { railLabel('right', 'GROW'); railLabel('left', 'SHRINK'); } else { railLabel('right', 'NUDGE'); railLabel('left', 'TAKE BACK'); }
  }
  function railLabel(key, text) {
    const b = Array.from(S.shell.querySelectorAll('.s25-tool')).find((x) => (x.getAttribute('aria-label') || '').includes(`(${S.keycap(key)})`));
    if (b) { const l = b.querySelector('.s25-tool__label'); if (l && l.textContent !== text) l.textContent = text; }
  }
  function guideGlow() {
    const it = G.item;
    for (const k of ['space', 'right', 'left', 'click']) S.rail.glow(k, false);
    if (!it) return;
    if (G.phase === 'toy') { S.rail.glow('space', G.toyPresses < 2); S.rail.glow('right', G.toyPresses >= 2 && G.toyPresses < 4); return; }
    if (G.phase !== 'input') return;
    if (it.guided) { const k = keyOf(nextMove(it, B()), it); if (k) S.rail.glow(k, true); return; }
    if (!G.introduced.has('click') && B().length) S.rail.glow('click', true);
  }
  function renderStamperPin() {
    const it = G.item;
    if (!it) return;
    if (it.type === 'unit') stamperPin.set(`HIDDEN RAMP: <b>${B().guess}</b>`, true);
    else if (it.type === 'half') stamperPin.set('STAMP IS SET TO <b>1/2</b>', true);
    else if (G.phase === 'maker') stamperPin.set('', true);
  }

  // ── input ──
  function canAct() { return (G.phase === 'input' || G.phase === 'toy') && !S.cardOpen; }
  function onKey(key) {
    if (G.pred) { if (key === 'left') predMove(-1); else if (key === 'right') predMove(1); else predPick(); return; }
    if (G.phase === 'maker') return makerKey(key);
    if (!canAct()) return;
    const it = G.item;
    G.idle = 0;
    if (key === 'click') return onGo();
    const move = moveOf(key, it);
    if (G.phase === 'toy' && key === 'left' && !G.introduced.has('left')) return nope(key);
    if (it.guided) {
      const want = nextMove(it, B());
      if (move !== want) return nope(key);
    }
    doMove(move, key);
  }
  // A wrong press still answers (playtest 2): boing + wobble, a one-line nudge at the right control,
  // and after 2 misses in this step Static points (hint rung 1).
  const NUDGE_WORD = { stamp: 'SPACE: STAMP a whole copy', nudge: '→: NUDGE one plank', undo: '←: TAKE BACK', go: 'CLICK: GO', grow: '→: GROW', shrink: '←: SHRINK' };
  function nope(key) {
    tally.squash(0.15);
    const it = G.item;
    if (G.phase === 'toy') {
      S.notYet(key, { right: ['space', 'right'], shout: 'SOON!' });
      say(key === 'click' ? 'GO opens after free play. STAMP and NUDGE first!' : 'TAKE BACK opens later. STAMP and NUDGE!', 'happy');
      return;
    }
    const want = it ? nextMove(it, B()) : null;
    const rk = want ? keyOf(want, it) : null;
    S.notYet(key, { right: rk });
    G.nopes = (G.nopes || 0) + 1;
    say(`Not yet! ${want === 'go' ? 'Your ramp is ready. Press CLICK: GO!' : `Count the copies. Next: ${NUDGE_WORD[want] || 'the glowing pad'}.`}`, 'puzzled');
    if (G.nopes >= 2 && G.rung < 1 && !G.noHints) { G.rung = 1; G.rungAt = kit.time; staticPoint(); }
  }
  function doMove(move, key, fromStatic) {
    const it = G.item;
    const r = applyMove(it, B(), move, MAXP);
    if (!r.ok) {
      if (r.why === 'max' || r.why === 'full') { ST.shake = 0.6; sfx.note(38, 0.18, 'square', 0.06); staticSay(r.why === 'full' ? `That is all ${needStamps(it)} copies. GO!` : 'The park is not that big!', 1600); }
      else if (r.why === 'edge') { ST.shake = 0.4; sfx.tick(); }
      else { sfx.tick(); S.hud.flash('story'); }
      return;
    }
    const prevLen = B().length;
    G.build = r.build;
    if (G.phase === 'toy') G.toyPresses++;
    G.model = null; G.gap = 0;
    if (move === 'stamp') onStamp(it, prevLen);
    else if (move === 'nudge') onNudge(prevLen);
    else if (move === 'undo') onUndo(prevLen);
    else onGuess(move, r.cleared);
    if (it.type === 'times' && B().length > it.total && move === 'stamp') {
      G.overhang = 1.4;
      say(it.target == null ? lines.notTimes : 'That copy sticks out past the end!', 'surprised');
      stat.hop(0.6); staticSay('Wobbly! Hee hee.', 1400);
    }
    if (it.guided && it.id === '1.3' && !G.snuck && nextMove(it, B()) === 'go' && !fromStatic) staticSneaks();
    syncYour(move === 'stamp' ? 'stamp' : move === 'nudge' ? 'nudge' : null);
    fitLanes();
    renderStamperPin();
    guideGlow();
    void key;
  }
  function onStamp(it, prevLen) {
    const copies = countOf(B(), 'stamp');
    const size = stampSize(it, B());
    const x = lx(prevLen + size / 2);
    ST.x = x;
    ST.slam = 1;
    sfx.drum('kick', 0.85);
    sfx.note(PITCH[Math.min(PITCH.length - 1, copies - 1)], 0.16, 'square', 0.1);
    sfx.noise(0.07, { filter: 1800, gain: 0.08 });
    hud.caption(caps.stamp, 700);
    kit.after(RM ? 0 : 90, () => {
      S.bump(3); S.hitPause(70);
      S.burst(new T.Vector3(x, DT + 0.2, YOUR_Z + 0.4), { count: 10, up: 3.5, speed: 4, size: 0.7, colors: ['#e8c99a', '#fff1c2', '#ffffff', '#c8a070'] });
      ST.sv += 9;
    });
    tally.hop(0.35, 240);
    const cp = copyPins[copies - 1];
    if (cp && it.type !== 'half') { cp.inner.classList.remove('is-new'); void cp.inner.offsetWidth; cp.inner.classList.add('is-new'); }
  }
  function onNudge(prevLen) {
    sfx.tick(); sfx.note(88 + (prevLen % 5), 0.04, 'triangle', 0.08);
    hud.caption(caps.nudge, 500);
    tally.squash(0.12);
    S.burst(new T.Vector3(lx(prevLen + 0.5), DT + 0.2, YOUR_Z), { count: 4, up: 2, speed: 2, size: 0.5, colors: [NUDGE_COL, '#ffffff'] });
  }
  function onUndo(prevLen) {
    sfx.note(67, 0.06, 'sine', 0.14); sfx.note(60, 0.1, 'sine', 0.12, 0.05);
    hud.caption(caps.undo, 700);
    const x = lx((B().length + prevLen) / 2);
    S.burst(new T.Vector3(x, DT + 0.4, YOUR_Z), { count: 8, up: 5, speed: 3, size: 0.7, colors: ['#9a47ff', NUDGE_COL, '#ffffff'] });
    ST.x = x; ST.sv -= 5;
    G.overhang = 0;
  }
  function onGuess(move, cleared) {
    sfx.note(move === 'grow' ? 74 : 67, 0.07, 'triangle', 0.12);
    hud.caption(move === 'grow' ? 'stretch, the hidden ramp grows' : 'squish, the hidden ramp shrinks', 600);
    ST.bulge = move === 'grow' ? 1 : -0.6;
    if (cleared) { sfx.note(60, 0.1, 'sine', 0.1, 0.05); S.burst(new T.Vector3(lx(2), DT + 0.4, YOUR_Z), { count: 8, up: 4 }); }
    ST.x = lx(B().guess / 2);
  }
  async function staticSneaks() {
    // level 1 item 3: Static sneaks one plank on, and TAKE BACK is taught
    G.snuck = true;
    G.introduced.add('left');
    S.rail.off('left', false);
    await kit.after(380);
    if (G.item && G.item.id === '1.3' && G.phase === 'input') {
      stat.hop(1.0); staticSay('Hee hee! One more!', 2000);
      doMove('nudge', 'right', true);
      say('One too many? Take it back! Press TAKE BACK.', 'surprised');
      guideGlow();
    }
  }

  // ── GO: Tally rides ──
  function onGo() {
    const it = G.item;
    if (G.phase === 'toy') return nope('click');
    if (it.guided && nextMove(it, B()) !== 'go') return nope('click');
    const j = judge(it, B());
    if (j.result === 'notReady') { say(`Stamp ${j.vars.n} copies first. Then GO!`, 'puzzled'); S.rail.glow('space', true); sfx.tick(); return; }
    G.introduced.add('click');
    ride(j);
  }
  const rideSpeed = () => (RM ? 40 : 15);
  async function ride(j) {
    const it = G.item, my = run;
    G.phase = 'riding';
    G.rides++;
    for (const k of ['space', 'right', 'left', 'click']) S.rail.glow(k, false);
    hideHelp();
    say('', null); bubblePin.show(false);
    hud.caption(caps.ride, 1200);
    setMood('happy', 3);
    R.riding = true;
    const len = B().length;
    const end = lx(len) + (len ? 0.35 : 0);
    // roll down the deck, clacking over each plank
    const d = Math.max(0.5, end - R.x);
    const roll = sfxRoll(d / rideSpeed());
    G.clack = { last: -1 };
    if (j.result === 'long') { G.thin = true; await kit.tween(R, { x: end }, (d / rideSpeed()) * 1000 * 1.35, 'out'); }
    else await kit.tween(R, { x: end }, (d / rideSpeed()) * 1000, 'in');
    roll();
    G.clack = null;
    if (my !== run) return;
    if (j.result === 'land') return landTrick(it, my);
    if (j.result === 'short') await foamPit(it, my); else await dozeOff(it, my);
    if (my !== run) return;
    await rideBack();
    if (my !== run) return;
    showModel(it, j);
  }
  function sfxRoll(sec) {
    if (kit.muted) return () => {};
    sfx.noise(Math.min(3, sec), { filter: { freq: 400, to: 900 }, gain: 0.05 });
    return () => {};
  }
  async function landTrick(it, my) {
    const end = R.x;
    landing.position.x = end + 3.9; landing.visible = true; landing.position.y = RM ? 0 : -2.5;
    if (!RM) kit.tween(landing.position, { y: 0 }, 260, 'back');
    sfx.sweep(300, 900, 0.25, 'triangle', 0.1);
    tally.squash(-0.3);
    const a = { k: 0 }, x0 = R.x, y0 = R.y;
    const trick = TRICKS[(G.landed + it.ii) % TRICKS.length];
    const off = S.onFrame(() => { R.x = x0 + 3.6 * a.k; R.y = y0 + Math.sin(Math.PI * a.k) * 3.2 + (DT + 0.85 - y0) * a.k; R.rot = RM ? 0 : -a.k * Math.PI * 2; });
    await kit.tween(a, { k: 1 }, RM ? 200 : 720, 'linear');
    off(); R.rot = 0;
    if (my !== run) return;
    tally.squash(0.35);
    success(it, trick);
  }
  async function foamPit(it, my) {
    // too short: off the end, hang in the air, look at the camera with a tiny "?", then flump
    sfx.sweep(800, 300, 0.3, 'sine', 0.1);
    await kit.tween(R, { x: R.x + 1.3, y: R.y + 0.7 }, RM ? 60 : 260, 'out');
    if (my !== run) return;
    setMood('surprised', 3);
    signPin.show(true);
    if (!RM) await kit.after(500);
    signPin.show(false);
    if (my !== run) return;
    hud.caption(caps.short, 1800);
    sfx.sweep(700, 160, 0.4, 'sine', 0.12);
    await kit.tween(R, { x: R.x + 0.6, z: PIT_Z0 + 1.4, y: 0.4 }, RM ? 80 : 360, 'in');
    if (my !== run) return;
    flump(new T.Vector3(R.x, 0.8, R.z));
    stat.hop(0.7); staticSay('Kssh-kssh! Hee hee!', 1800);
    setMood('puzzled', 3);
    await kit.after(RM ? 300 : 800);
  }
  function flump(p) {
    sfx.noise(0.3, { filter: 700, gain: 0.16 }); sfx.drum('kick', 0.5);
    S.bump(4);
    S.burst(p, { count: 26, up: 7, speed: 6, size: 1.6, colors: FOAM });
    for (const c of foam) { const dd = Math.hypot(c.x - p.x, c.z - p.z); if (dd < 3) c.vy = (3 - dd) * 2.6; }
    S.shout(['FLUMP!', 'FOMP!', 'SPLOOF!'][G.rides % 3], p.clone().add(new T.Vector3(0, 2.6, 0)), { color: '#ff5fa2', size: 46 });
  }
  async function dozeOff(it, my) {
    // too long: she rolls on and on, the music thins out, and she dozes off
    hud.caption(caps.long, 2200);
    setMood('neutral', 4);
    zzzPin.show(true);
    sfx.sweep(200, 120, 0.6, 'sine', 0.08); sfx.sweep(200, 120, 0.6, 'sine', 0.06, 0.9);
    tally.squash(0.2);
    stat.hop(0.5); staticSay('Psst… wake up! Hee hee.', 1800);
    await kit.after(RM ? 400 : 1300);
    zzzPin.show(false);
    G.thin = false;
    if (my !== run) return;
    tally.hop(0.8); setMood('surprised', 1.5);
  }
  async function rideBack() {
    R.rot = 0;
    tally.hop(0.6);
    await kit.tween(R, { x: TX, y: DT + 0.3, z: YOUR_Z }, RM ? 100 : 520, 'inOut');
    R.riding = false;
  }
  function showModel(it, j) {
    // Nothing says "wrong": the model shows why, the build stays, the player fixes it.
    G.misses++;
    const line = fill(lines[j.line] || lines[j.result] || '', j.vars);
    say(line, 'puzzled');
    hud.describe(line);
    if (it.type === 'product' || it.type === 'half') G.model = { moves: modelMoves(it), t: 7 };
    if (it.type === 'unit' || it.type === 'times') { if (j.result === 'short') G.gap = 6; else G.overhang = 2.5; }
    fitLanes();
    G.phase = 'input';
    if (G.misses >= 2 && G.rung < 1 && !G.noHints) { G.rung = 1; G.rungAt = kit.time; staticPoint(); }
    guideGlow();
  }

  // ── landed! ──
  async function success(it, trick) {
    const my = run;
    G.phase = 'won'; G.solved = true;
    const first = G.rides === 1;
    const prev = G.results[it.id];
    const rec = { id: it.id, li: it.li, rides: G.rides, firstRide: first, scored: !!it.scored, hintsUsed: G.hintsUsed };
    if (!prev || (rec.firstRide && !prev.firstRide)) G.results[it.id] = rec;
    G.landed++;
    G.streak = first ? G.streak + 1 : 0;
    S.hud.set('landed', G.landed); S.hud.flash('landed');
    S.hud.set('combo', G.streak >= 2 ? 'x' + G.streak : null);
    if (G.streak >= 2) S.hud.flash('combo');
    renderEq(true, true);
    hud.caption(caps.land, 1400);
    sfx.good(); sfx.chord([60, 64, 67, 72], 0.5, 'triangle', 0.16, 0.12);
    setMood('proud', 4);
    S.hitPause(110); S.bump(5);
    S.shout(trick, new T.Vector3(R.x, R.y + 4.2, R.z), { color: '#ffcf33', size: 64 });
    S.burst(new T.Vector3(R.x, R.y + 1.5, R.z), { count: 40, up: 9, speed: 8 });
    S.burst(new T.Vector3(eqWorldX(), 3, 2), { count: 20, up: 7 });
    stat.hop(1.1, 420); stat.setMood('proud');
    if (it.type === 'times' && it.target == null) S.shout('NOT TIMES!', new T.Vector3(0, 5.2, 0), { color: '#ff8a1e', size: 44 });
    say(fill(lines.land, { equation: equationShown(it, true).parts.join(' ') }), 'proud');
    await kit.after(RM ? 300 : 700);
    if (my !== run) return;
    await rideBack();
    if (my !== run) return;
    landing.visible = false;
    say(it.after || '', 'proud');
    if (it.type === 'unit' && G.predicted != null && it.predict) staticSay(G.predicted === it.predict.answer ? lines.predictRight : lines.predictSurprise, 3800);
    // twist (level 2): after each pair, both ramps stand side by side
    if (it.li === 1 && it.ii % 2 === 1 && G.prevBuild) await pairCompare(it, my);
    G.prevBuild = { moves: B().moves.slice(), it };
    if (my !== run) return;
    if (it.finale) await finaleRide(my);
    if (my !== run) return;
    await kit.after(RM ? 1200 : 1700);
    if (my !== run) return;
    nextItem(my);
  }
  const eqWorldX = () => 12;
  async function pairCompare(it, my) {
    const pv = G.prevBuild.it;
    G.compare = { moves: G.prevBuild.moves, label: `${pv.relation === 'times' ? pv.n + ' TIMES' : pv.n + ' MORE'}` };
    fitLanes();
    sfx.chord([67, 71, 74], 0.3, 'triangle', 0.1);
    staticSay('Same numbers. Two stories!', 2400);
    S.shout('SIDE BY SIDE!', new T.Vector3(0, 5, 0), { color: '#2ee6e6', size: 40 });
    await kit.after(2200);
    G.compare = null;
    fitLanes();
    void it; void my;
  }
  async function finaleRide(my) {
    // the big ramp is open: Static rides first
    if (RM) return;
    SP.busy = true;
    stat.setMood('proud');
    await kit.tween(SP, { x: X0 + 0.3, z: YOUR_Z, y: DT }, 380, 'inOut');
    const end = lx(B().length);
    await kit.tween(SP, { x: end }, 900, 'in');
    if (my !== run) return;
    stat.hop(2.4, 600);
    S.shout('STATIC RIDES!', new T.Vector3(end, 5, YOUR_Z), { color: '#9a47ff', size: 46 });
    S.burst(new T.Vector3(end, 3, YOUR_Z), { count: 40, up: 10, speed: 9 });
    sfx.win();
    await kit.tween(SP, { x: end + 3 }, 600, 'out');
    await kit.tween(SP, { x: staticHome(), z: SZ, y: SY }, 600, 'inOut');
    SP.busy = false;
  }
  async function nextItem(my) {
    if (isRemix) return remixSolved(my);
    G.ii++;
    if (G.ii < G.levelItems.length) return itemStart(my);
    return levelDone(my);
  }
  async function levelDone(my) {
    ctx.progress((G.li + 1) / levels.length, `level ${G.li + 1} done`);
    const ids = Object.values(G.results).filter((r) => r.li === G.li && r.scored);
    const firsts = ids.filter((r) => r.firstRide).length;
    const stars = !ids.length ? 3 : firsts === ids.length ? 3 : firsts * 2 >= ids.length ? 2 : 1;
    G.phase = 'card';
    if (G.li + 1 < levels.length) {
      sfx.win();
      await S.card({ kind: 'levelDone', kicker: `LEVEL ${G.li + 1} DONE`, title: levels[G.li].name, stars: [stars, 3],
        lines: [levels[G.li].newIdea || '', ids.length ? { text: `Landed on the first ride: ${firsts} of ${ids.length}.`, small: true } : null],
        keys: [{ key: 'space', label: 'NEXT LEVEL', primary: true }] });
      if (my !== run) return;
      G.li++;
      return levelStart(my);
    }
    finish();
  }
  function firstRides() { return Object.values(G.results).filter((r) => r.scored && r.firstRide).length; }
  async function finish() {
    const my = run;
    const fr = firstRides();
    const stars = starsFor(fr, C.stars);
    G.phase = 'done';
    G.build = newBuild(G.item || { type: 'product' }); syncYour();
    S.burst(new T.Vector3(0, 5, 0), { count: 60, up: 10, speed: 9 });
    setMood('proud', 10);
    if (!G.completed) {
      G.completed = true;
      const perItem = Object.values(G.results).map(({ id, rides, firstRide, hintsUsed }) => ({ id, rides, firstRide, hintsUsed }));
      ctx.complete({ stars, score: fr, data: { firstRide: fr, perItem } });
    }
    await kit.cards.finish({ stars, score: fr, title: 'The big ramp is open!', lines: ['Angle Park has its ramps. Times as many, or more?', stars < 3 ? 'For more stars, land ramps on the first ride.' : 'Ramp after ramp on the first ride!'] });
    if (my !== run || !alive) return;
    G.li = 0; G.toyDone = true; G.results = {}; G.streak = 0; G.landed = 0; S.hud.set('landed', 0); S.hud.set('combo', null);
    levelStart(my);
  }

  // ── hints (F): Static's four rungs ──
  const KEYWORD = /\b(times|twice|more|longer|half)\b/i;
  async function staticPoint() {
    const it = G.item; if (!it) return;
    G.pointing = (G.pointing || 0) + 1;
    const my = G.pointing;
    if (kit.settings.readAloud && it.story) sfx.say(it.story);
    if (it.type === 'unit') return staticPeeks();
    if (it.type === 'times') {
      // Static hops along the long ramp, one copy at a time
      if (SP.busy) return;
      SP.busy = true;
      await kit.tween(SP, { x: X0 + 0.5, z: YOUR_Z - 0.2, y: DT }, 380, 'inOut');
      for (let c = 1; c * it.unit <= it.total && my === G.pointing; c++) {
        await kit.tween(SP, { x: lx(c * it.unit) - 0.4 }, 300, 'inOut');
        stat.hop(0.9, 260); sfx.note(PITCH[Math.min(11, c - 1)], 0.08, 'triangle', 0.08);
        staticSay(`${c}…`, 600);
      }
      await kit.tween(SP, { x: staticHome(), z: SZ, y: SY }, 480, 'inOut');
      SP.busy = false;
      return;
    }
    const txt = esc(it.story || '');
    storyT.innerHTML = txt.replace(KEYWORD, '<mark>$1</mark>');
    stat.hop(1.2); stat.setMood('surprised');
    staticSay('Look at this word!', 2600);
    sfx.sweep(700, 1200, 0.12, 'square', 0.04);
    await kit.after(3200);
    if (my !== G.pointing) return;
    if (G.item === it) storyT.innerHTML = txt;
    stat.setMood('happy');
  }
  function onHint() {
    if (G.phase === 'toy') { say('STAMP lays a whole copy. NUDGE adds one plank.', 'happy'); return; }
    if (G.phase === 'maker') { staticSay('Pick with ← →. SPACE locks it in.', 2400); return; }
    if (!canAct() || !G.item || G.item.type === 'toy') return;
    const it = G.item;
    if (G.noHints) { staticSay('This one is all yours!', 2000); return; }
    if (G.rung > 0 && kit.time - G.rungAt < 5) { stat.squash(0.3); staticSay('Wait for it…', 1200); return; }
    const lad = hintsCfg[hintType(it)] || hintsCfg.product || [];
    if (G.rung >= 4) { staticSay(lad[3] || '', 3500); return; }
    G.rung++; G.rungAt = kit.time; G.hintsUsed++;
    if (G.rung === 1) staticPoint();
    else if (G.rung === 2) staticSay(lad[1], 6500);
    else if (G.rung === 3) showInset(hintType(it), lad[2]);
    else { staticSay(lad[3], 6000); staticFirstStep(); }
  }
  async function staticFirstStep() {
    const it = G.item, my = run;
    G.noHintsNext = true;
    await kit.after(600);
    if (my !== run || G.item !== it || G.phase !== 'input') return;
    stat.hop(1.0);
    if (it.type === 'unit') {
      while (G.item === it && B().guess !== it.target - 1 && G.phase === 'input') { doMove(B().guess < it.target - 1 ? 'grow' : 'shrink', null, true); await kit.after(220); }
      return;
    }
    const n = it.type === 'times' ? 2 : 1;
    for (let k = 0; k < n && G.item === it && G.phase === 'input'; k++) {
      const m = nextMove(it, B());
      if (m === 'go' || !m) break;
      doMove(m, null, true);
      await kit.after(400);
    }
  }
  function showInset(type, text) {
    hideHelp();
    const box = document.createElement('div'); box.className = 'rs-inset';
    box.innerHTML = '<div class="rs-inset__k">TALLY SHOWS YOU</div><div class="rs-inset__t"></div><div class="rs-inset__rows"></div>';
    box.querySelector('.rs-inset__t').textContent = text || '';
    const rows = box.querySelector('.rs-inset__rows');
    S.view.appendChild(box);
    G.inset = box;
    const U = '#9a47ff', N = NUDGE_COL, O = '#ff8a1e', E = 'transparent';
    // each frame: rows of [colors…, label]
    const frames = {
      product: [[[U, U, U, '3'], ['', ''], ['', '']], [[U, U, U, '3'], [U, U, U, '1 time'], ['', '']], [[U, U, U, '3'], [U, U, U, U, U, U, '2 times = 6'], ['', '']],
        [[U, U, U, '3'], [U, U, U, U, U, U, '2 times = 6'], [U, U, U, '1 time']], [[U, U, U, '3'], [U, U, U, U, U, U, '2 times = 6'], [U, U, U, N, '+1']],
        [[U, U, U, '3'], [U, U, U, U, U, U, '2 times = 6'], [U, U, U, N, N, '2 more = 5']]],
      unit: [[[...rep(O, 12), '12'], ['', '']], [[...rep(O, 12), '12'], [...rep(U, 9), ...rep(E, 3), 'try 3: reach 9']], [[...rep(O, 12), '12'], [...rep(U, 12), 'try 4: fills 12!']]],
      times: [[[...rep(O, 12), '12'], ['']], [[...rep(O, 12), '12'], [U, U, U, '1']], [[...rep(O, 12), '12'], [...rep(U, 6), '2']], [[...rep(O, 12), '12'], [...rep(U, 9), '3']], [[...rep(O, 12), '12'], [...rep(U, 12), '4 copies fit']]],
    }[type] || [];
    let k = 0;
    const stop = kit.every(900, () => {
      if (!G.inset || G.inset !== box) { stop(); return; }
      const f = frames[Math.min(k, frames.length - 1)];
      rows.innerHTML = f.map((r) => `<div class="rs-inset__row">${r.slice(0, -1).filter((c) => c).map((c) => `<span style="background:${c}${c === E ? ';border-style:dashed' : ''}"></span>`).join('')}<em>${esc(r[r.length - 1] || '')}</em></div>`).join('');
      sfx.note(76 + (k % 4), 0.04, 'sine', 0.04);
      k++;
      if (k > frames.length + 6) { stop(); hideHelp(); }
    });
  }
  function hideHelp() { if (G.inset) { G.inset.remove(); G.inset = null; } }

  // ── remix: Story maker ──
  const STEPS = ['unit', 'relation', 'n', 'hide'];
  async function remixStart(my) {
    hud.title(`${qTitle} · Story maker`);
    hud.level(1, 1);
    const saved = ctx.store.get(remixCfg.saveKey, []) || [];
    G.phase = 'card';
    const k = await S.card({ kind: 'remixIntro', kicker: 'REMIX', title: 'Story maker', lines: [remixCfg.ask || 'Write a comparing story for a friend.', { text: 'Pick with ← →. SPACE locks each pick.', small: true },
      saved.length ? { text: `Saved stories: ${saved.length}.`, small: true } : null],
    keys: [{ key: 'space', label: 'MAKE ONE', primary: true }].concat(saved.length ? [{ key: 'right', label: 'PLAY A FRIEND\'S' }] : []) });
    if (my !== run) return;
    if (k === 'right' && saved.length) return playStory(my, saved[0]);
    maker();
  }
  function maker() {
    G.phase = 'maker'; G.item = { type: 'product', unit: 3, relation: 'times', n: 2, li: 0, ii: 0, id: 'maker' };
    const units = remixCfg.units, ns = remixCfg.ns;
    G.maker = { step: 0, ui: Math.min(units.length - 1, Math.max(0, units.indexOf(6))), ri: 0, ni: Math.min(ns.length - 1, Math.max(0, ns.indexOf(4))), hi: 0, unit: 6 };
    eqEl.style.display = 'none';
    storyEl.style.display = 'none';
    stamperPin.show(false);
    headMat.color.set('#ff5fa2'); plateMat.color.set('#9a47ff'); flapL.visible = flapR.visible = false;
    railLabel('right', 'NEXT'); railLabel('left', 'BACK'); railLabel('space', 'PICK');
    S.rail.off('left', false); S.rail.off('click', false);
    if (!G.makerEl) {
      G.makerEl = document.createElement('div'); G.makerEl.className = 'rs-maker';
      S.view.appendChild(G.makerEl);
    }
    G.makerEl.style.display = '';
    S.hud.set('story', null);
    say('Write a story for a friend!', 'happy');
    makerRender();
  }
  const makerNs = () => { const M = G.maker; return remixNs(remixCfg.units[M.ui], (remixCfg.relations || ['times', 'more'])[M.ri], remixCfg.ns, MAXP); };
  function makerPick() {
    const M = G.maker, units = remixCfg.units, ns = makerNs();
    const relation = (remixCfg.relations || ['times', 'more'])[M.ri];
    M.ni = Math.min(M.ni, ns.length - 1);
    return { unit: units[M.ui], relation, n: ns[M.ni], hide: M.hi };
  }
  function makerRender() {
    const M = G.maker; const p = makerPick();
    M.unit = p.unit;
    const hides = remixCfg.hide || FALLBACK.remix.hide;
    const vals = [`${p.unit} planks`, p.relation === 'times' ? 'times as long' : 'planks longer', String(p.n), hides[p.hide]];
    const labels = ['SHORT RAMP', 'TIMES OR MORE', 'THE NUMBER', 'HIDE'];
    G.makerEl.innerHTML = STEPS.map((s, k) => `<div class="rs-maker__row${k === M.step ? ' is-on' : k < M.step ? ' is-done' : ''}"><span class="rs-maker__k">${labels[k]}</span><span class="rs-maker__v"><span class="s25-key">←</span>${esc(vals[k])}<span class="s25-key">→</span></span></div>`).join('');
    // the lanes show the story as a tape diagram while you pick
    const moves = p.relation === 'times' ? rep({ k: 'stamp', n: p.unit }, p.n) : [{ k: 'stamp', n: p.unit }, ...rep({ k: 'nudge', n: 1 }, p.n)];
    G.item = { type: 'product', unit: p.unit, relation: p.relation, n: p.n, li: 0, ii: 0, id: 'maker' };
    G.build = { moves, length: lenOf(moves), guess: 0 };
    syncYour();
    fitLanes();
  }
  function makerKey(key) {
    const M = G.maker; if (!M || S.cardOpen) return;
    const units = remixCfg.units, ns = makerNs();
    const rels = remixCfg.relations || ['times', 'more'];
    const d = key === 'right' ? 1 : key === 'left' ? -1 : 0;
    if (d) {
      if (M.step === 0) M.ui = (M.ui + d + units.length) % units.length;
      else if (M.step === 1) M.ri = (M.ri + d + rels.length) % rels.length;
      else if (M.step === 2) M.ni = (M.ni + d + ns.length) % ns.length;
      else { const nH = rels[M.ri] === 'times' ? 3 : 2; M.hi = (M.hi + d + nH) % nH; }
      sfx.note(72 + M.step * 2 + (d > 0 ? 2 : 0), 0.06, 'triangle', 0.1);
      makerRender();
      return;
    }
    // space / click: lock this pick
    sfx.drum('kick', 0.6); S.bump(2);
    S.burst(new T.Vector3(lx(B().length / 2), DT + 1, YOUR_Z), { count: 14, up: 5 });
    if (M.step === 1 && rels[M.ri] === 'more' && M.hi === 2) M.hi = 0;
    M.step++;
    if (M.step < STEPS.length) { makerRender(); return; }
    makeCard();
  }
  async function makeCard() {
    const p = makerPick();
    const r = remixItem(p, remixCfg);
    const saved = (ctx.store.get(remixCfg.saveKey, []) || []).filter((x) => x && x.card !== r.card);
    saved.unshift({ ...p, card: r.card });
    ctx.store.set(remixCfg.saveKey, saved.slice(0, remixCfg.maxSaved || 5));
    sfx.good(); S.burst(new T.Vector3(0, 5, 0), { count: 30 });
    G.makerEl.style.display = 'none';
    const my = run;
    G.phase = 'card';
    const eqS = equationShown(Object.assign({}, r.def), false).parts.join(' ');
    const k = await S.card({ kind: 'storyCard', kicker: 'STORY SAVED', title: 'Your story', lines: [r.card, { text: `Equation: ${eqS}`, small: true }, { text: 'A friend builds it to find the ?.', small: true }],
      keys: [{ key: 'space', label: 'PLAY IT', primary: true }, { key: 'right', label: 'MAKE ANOTHER' }] });
    if (my !== run) return;
    if (k === 'right') return maker();
    playStory(my, { ...p, card: r.card });
  }
  function playStory(my, card) {
    const r = remixItem(card, remixCfg);
    if (G.makerEl) G.makerEl.style.display = 'none';
    G.levelItems = [r.def]; G.ii = 0; G.li = 0;
    railLabel('space', 'STAMP');
    itemStart(my);
  }
  async function remixSolved(my) {
    if (!G.completed) { G.completed = true; ctx.progress(1, 'story ramp built'); ctx.complete({ stars: 3, score: 1, data: { remix: true } }); }
    await kit.after(200);
    if (my !== run) return;
    maker();
  }

  // ── the beat: a skate-park loop (kick + clap) that gains a layer per level ──
  let beatN = 0;
  const stopBeat = kit.every(250, () => {
    if (S.cardOpen || G.phase === 'done') return;
    const n = beatN++ % 8;
    const layer = G.thin ? -1 : G.phase === 'toy' ? 0 : isRemix ? 2 : G.li + (G.streak >= 3 ? 1 : 0);
    if (layer < 0) { if (n === 0) sfx.drum('kick', 0.12); return; }
    if (n % 4 === 0) sfx.drum('kick', 0.3);
    if (n === 4) sfx.drum('clap', 0.16);
    if (layer >= 1 && n % 2 === 1) sfx.drum('hat', 0.12);
    if (layer >= 2 && (n === 0 || n === 3 || n === 6)) sfx.note([36, 36, 43][n / 3 | 0] || 36, 0.16, 'triangle', 0.07);
    if (layer >= 3 && n === 7) sfx.drum('snare', 0.14);
    if (layer >= 4 && n % 2 === 0) sfx.note([72, 76, 79, 76][(n / 2) | 0], 0.05, 'sine', 0.03);
    if (layer >= 5 && n === 2) sfx.drum('clap', 0.12);
  });

  // ── per-frame visuals ──
  function topEndX() { return lx(topSpec().planks.length); }
  function staticHome() { return X0 + 0.7; }
  function renderLanes(dt, t) {
    const s = LS.s;
    let n = 0, nb = 0, ng = 0, nn = 0, np = 0;
    // top lane: the story's ramp
    const top = topSpec();
    top.planks.forEach((col, i) => planks.set(n++, lx(i + 0.5), TOP_Y + PH / 2, TOP_Z, s, 1, 1, 0, col));
    const bracket = (x0, x1, y, z, col) => {
      const w = Math.max(0.2, x1 - x0 - 0.08 * s);
      brackets.set(nb++, (x0 + x1) / 2, y, z, w, 0.14, 0.14, 0, col);
      brackets.set(nb++, x0 + 0.06, y - 0.22, z, 0.1, 0.5, 0.16, 0, col);
      brackets.set(nb++, x1 - 0.06, y - 0.22, z, 0.1, 0.5, 0.16, 0, col);
    };
    for (const [a, len] of top.copies) bracket(lx(a), lx(a + len), TOP_Y + PH + 0.12, TOP_Z + PD / 2 + 0.07, BRACKET);
    // your lane
    const goal = goalLen();
    const ov = G.overhang > 0 ? G.overhang : 0;
    yourVis.forEach((p, i) => {
      p.pop = Math.max(0, p.pop - dt * 4); p.slide = Math.max(0, p.slide - dt * 9); p.drop = Math.max(0, p.drop - dt * 5);
      const over = goal && i >= goal && ov ? Math.sin(t * 16 + i) * 0.08 * Math.min(1, ov) : 0;
      const y = DECK_Y + PH / 2 + p.drop * 2.2 + (p.kind === 'nudge' && p.slide > 0 ? Math.sin(p.slide * 2) * 0.12 : 0);
      planks.set(n++, lx(i + 0.5) + p.slide * s, y, YOUR_Z, s * (1 + p.pop * 0.12), 1 - p.pop * 0.25, 1 + p.pop * 0.1, 0, p.col, 0, over);
      if (p.kind !== 'stamp') notches.set(nn++, lx(i + 0.5) + p.slide * s, y + PH / 2 + 0.03, YOUR_Z + PD * 0.28, s, 1, 1);
    });
    for (const [a, len] of (G.yourCopies || [])) bracket(lx(a), lx(a + len), DT + 0.12, YOUR_Z + PD / 2 + 0.07, BRACKET);
    planks.count(n); planks.commit();
    notches.count(nn); notches.commit();
    // ghosts: the outline to fill (times / unit items), the glowing gap after a short ride, the model row
    const L = B().length;
    if (goal) {
      const glow = G.gap > 0 ? 0.5 + 0.5 * Math.sin(t * 7) : 0;
      for (let i = L; i < goal; i++) ghosts.set(ng++, lx(i + 0.5), DECK_Y + PH / 2, YOUR_Z, s, 1, 1, 0, glow ? lerpCol('#ffffff', '#ffcf33', glow) : '#ffffff');
    }
    let nm = 0;
    if (G.model) {
      const sp = specFromMoves(G.model.moves);
      const k = Math.min(1, (7 - G.model.t) * 3);          // the row slides in from the start line
      sp.planks.forEach((col, i) => modelIns.set(nm++, X0 + (lx(i + 0.5) - X0) * k, 0.2 + (RM ? 0 : Math.sin(t * 3 + i * 0.4) * 0.03), MODEL_Z, s, 1, 1, 0, col === NUDGE_COL ? '#fff1c2' : (sp.kinds && i >= 0 && copyOf(sp.copies, i) % 2 ? '#b98bff' : '#d4b5ff')));
      for (const [a, len] of sp.copies) bracket(lx(a), lx(a + len), 0.44, MODEL_Z + 0.66, '#8a5cf0');
    }
    modelIns.count(nm); modelIns.commit();
    ghosts.count(ng); ghosts.commit();
    brackets.count(nb); brackets.commit();
    // posts + beam under your planks
    for (let i = 1; i < L && np < 24; i += 2) posts.set(np++, lx(i), DECK_Y / 2, YOUR_Z + PD * 0.32, 1, 1, 1);
    posts.count(np); posts.commit();
    beam.visible = L > 0;
    beam.scale.x = Math.max(0.01, L * s); beam.position.x = lx(L / 2);
    kicker.visible = L > 0 && G.phase !== 'maker';
    kicker.position.x = lx(L); kicker.scale.x = Math.max(0.7, s);
    // pills
    topPin.retarget(vTop.set(topEndX() + 0.35, TOP_Y + PH * 0.6, TOP_Z));
    const longRamp = lx(L) > X0 + 17.5;           // near the right edge: the pill sits above the ramp's end
    youPin.o.anchor = longRamp ? 'bottom' : 'left';
    youPin.retarget(longRamp ? vYou.set(lx(L) - 0.6, DT + 0.75, YOUR_Z - PD / 2) : vYou.set(lx(L) + 1.1, DT + 0.15, YOUR_Z));
    const showGoal = goal && goal !== L && G.item.type !== 'unit';
    goalPost.visible = !!goal && G.phase !== 'maker';
    goalPost.position.x = lx(goal);
    if (showGoal) { goalPin.show(true); vGoal.set(lx(goal), DT + 1.75, YOUR_Z - PD / 2 + 0.15); } else goalPin.show(false);
    // copy pills (front edge of each copy) and +1 pills (above each nudge)
    const copies = G.yourCopies || [];
    copyPins.forEach((p, k) => {
      const c = copies[k];
      const on = !!c && G.item && G.item.type !== 'half';
      p.show(on);
      if (on) { p.v.set(lx(c[0] + c[1] / 2), DECK_Y - 0.05, YOUR_Z + PD / 2 + 0.15); const txt = `${k + 1} ${k ? 'TIMES' : 'TIME'}`; if (p.inner.textContent !== txt) p.set(txt); }
    });
    let k = 0;
    yourVis.forEach((p, i) => { if (p.kind === 'nudge' && k < nudgePins.length) { const q = nudgePins[k++]; q.show(true); q.v.set(lx(i + 0.5) + p.slide * s, DT + 0.25, YOUR_Z); } });
    for (; k < nudgePins.length; k++) nudgePins[k].show(false);
    if (G.model) {
      const ml = lenOf(G.model.moves);
      ghostPin.show(true); ghostPin.v.set(lx(ml) + 0.5, 0.3, MODEL_Z);
      const it = G.item;
      const txt = it.type === 'half' ? `STORY: HALF OF ${it.unit} = ${ml}` : it.relation === 'more' ? `STORY: ${it.unit} AND ${it.n} MORE = ${ml}` : `STORY: ${it.n} TIMES ${it.unit} = ${ml}`;
      if (ghostPin.inner.textContent !== txt) ghostPin.set(txt);
    } else ghostPin.show(false);
  }
  const copyOf = (copies, i) => copies.findIndex(([a, len]) => i >= a && i < a + len);
  const _c1 = new T.Color(), _c2 = new T.Color();
  function lerpCol(a, b, k) { _c1.set(a); _c2.set(b); _c1.lerp(_c2, k); return '#' + _c1.getHexString(); }
  function renderPills() {
    const it = G.item;
    const top = topSpec().planks.length;
    const tag = G.compare ? G.compare.label : it && it.type === 'unit' ? 'LONG' : 'SHORT';
    const topHtml = top ? `<span class="rs-lane__tag">${esc(tag)}</span><b>${top}</b>` : '';
    if (topPin.lastH !== topHtml) { topPin.set(topHtml, true); topPin.lastH = topHtml; }
    topPin.show(!!top);
    const L = B().length;
    const yourTag = G.compare ? `${G.item.relation === 'more' ? G.item.n + ' MORE' : G.item.n + ' TIMES'}` : 'YOURS';
    const youHtml = `<span class="rs-lane__tag">${esc(yourTag)}</span><b>${L}</b>`;
    if (youPin.lastH !== youHtml) { youPin.set(youHtml, true); youPin.lastH = youHtml; }
    youPin.show(G.phase !== 'boot' && !!it);
    const goal = goalLen();
    if (goal) { const gh = `<span class="rs-lane__tag">FILL</span><b>${goal}</b>`; if (goalPin.lastH !== gh) { goalPin.set(gh, true); goalPin.lastH = gh; } }
  }
  const _v = new T.Vector3();
  S.onFrame((dt, t) => {
    if (G.model) { G.model.t -= dt; if (G.model.t <= 0) G.model = null; }
    G.gap = Math.max(0, G.gap - dt); G.overhang = Math.max(0, G.overhang - dt * 0.3);
    renderLanes(dt, t);
    renderPills();
    // stamper: follows the next lay spot, bobs on its spring, slams on STAMP
    const it = G.item;
    const size = it ? (it.type === 'toy' ? it.unit : stampSize(it, B())) : 2;
    const L = B().length;
    const restX = it && it.type === 'unit' ? lx(Math.min(L, B().guess * (needStamps(it) - 1)) + size / 2) : lx(L + size / 2);
    if (!ST.slam) ST.x += (restX - ST.x) * Math.min(1, dt * 7);
    ST.w += ((size * LS.s - 0.06) - ST.w) * Math.min(1, dt * 12);
    ST.sv += (-120 * ST.sq - 10 * ST.sv) * dt; ST.sq += ST.sv * dt;
    ST.bulge *= Math.pow(0.02, dt);
    ST.shake = Math.max(0, ST.shake - dt);
    let y = DT + 3.9 + (RM ? 0 : Math.sin(t * 2.4) * 0.12) + (ST.yOff || 0);
    if (ST.slam > 0) {
      const k = 1 - ST.slam;                          // 0 → 1 over the slam
      const down = k < 0.3 ? k / 0.3 : k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      y = y + (DT + 0.18 - y) * (RM ? 0 : down);
      ST.slam = Math.max(0, ST.slam - dt / 0.35);
    }
    stamper.visible = G.phase !== 'boot' && G.phase !== 'done';
    const q = Math.max(-0.35, Math.min(0.35, ST.sq));
    stamper.position.set(ST.x + (ST.shake ? Math.sin(t * 50) * 0.15 : 0), y, YOUR_Z);
    stamper.rotation.z = ST.shake ? Math.sin(t * 40) * 0.08 : 0;
    const bw = Math.max(0.5, ST.w);
    head.scale.set(bw * (1 + q * 0.3), 1 - q + ST.bulge * 0.35, 1 + q * 0.2 + ST.bulge * 0.15);
    plate.scale.set(bw, 1, 1);
    flapL.position.x = -bw / 2 - 0.04; flapR.position.x = bw / 2 + 0.04;
    springG.scale.y = 1 + q * 1.4;
    knob.scale.setScalar(1 + Math.max(0, q) * 0.4);
    // Tally rides (or stands on her board)
    tally.obj.position.x = R.x; tally.obj.position.z = R.z; tally.y0 = R.y;
    tally.obj.material.rotation = R.rot;
    board.position.set(R.x, R.y - 0.12, R.z);
    board.rotation.z = R.riding && R.y > DT + 0.5 ? Math.sin(t * 9) * 0.2 : 0;
    // clacks over each plank while riding
    if (G.clack) { const i = Math.floor((R.x - X0) / LS.s); if (i !== G.clack.last && i >= 0 && i < L) { G.clack.last = i; sfx.note(i % 2 ? 79 : 74, 0.02, 'square', 0.03); } }
    // Static: sits at the end of the story's ramp, proud, unless busy
    if (!SP.busy) { const hx = staticHome(); SP.x += (hx - SP.x) * Math.min(1, dt * 5); SP.z += (SZ - SP.z) * Math.min(1, dt * 5); SP.y += (SY - SP.y) * Math.min(1, dt * 5); }
    stat.obj.position.x = SP.x; stat.obj.position.z = SP.z; stat.y0 = SP.y;
    // moods relax back to happy
    if (G.moodT > 0) { G.moodT -= dt; if (G.moodT <= 0) tally.setMood('happy'); }
    // foam cubes jiggle (and jump after a flump)
    foam.forEach((c, i) => {
      if (c.vy || c.y > 0) { c.vy -= 18 * dt; c.y += c.vy * dt; if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy) > 1 ? -c.vy * 0.3 : 0; } }
      const wob = RM ? 0 : Math.sin(t * 1.6 + c.ph) * 0.04;
      foamIns.set(i, c.x, c.y0 + c.y + wob, c.z, 1, 1, 1, c.ry + (c.y ? t * 3 : 0), c.col, c.rx);
    });
    foamIns.count(NFOAM); foamIns.commit();
    flagCloth.rotation.y = RM ? 0 : Math.sin(t * 3) * 0.15;
    // idle: Static points by itself after 20 s (rung 1)
    if (G.phase === 'input' && it && !it.guided && !G.noHints && it.type !== 'toy') {
      G.idle += dt;
      if (G.idle > 20) { G.idle = 0; G.rung = Math.max(G.rung, 1); G.rungAt = kit.time; staticPoint(); }
    }
    // level 4 twist: Static keeps peeking under the tarp
    if (G.phase === 'input' && it && it.type === 'unit' && !RM) { G.peekT += dt; if (G.peekT > 9) { G.peekT = 0; staticPeeks(); } }
    if (G.phase === 'toy') {
      G.toyT += dt / (kit.settings.timeScale || 1);   // easier controls: Slower keeps free play open longer
      if (((G.toyT >= (it.seconds || 15) && G.toyPresses >= 6) || G.toyT >= 25) && (S.settled(1200) || G.toyT > 45) && !SP.busy) { G.phase = 'card'; endToy(); }
    }
    stepBunting(t); stepBalloons(t);
    void _v;
  });

  // ── keys ──
  const offs = [
    keys.on('space', () => onKey('space')), keys.on('right', () => onKey('right')), keys.on('left', () => onKey('left')),
    keys.on('click', () => onKey('click')), keys.on('f', onHint),
  ];

  // ── test hooks ──
  const hooks = {
    state() {
      const it = G.item;
      return { level: G.li + 1, item: G.ii, id: it && it.id, type: it && it.type, unit: it && it.unit, length: B().length,
        target: it ? (it.type === 'times' ? it.target : it.type === 'toy' ? null : it.target) : null, total: it && it.total,
        moves: B().moves.map((m) => m.k), guess: B().guess, rides: G.rides, phase: G.phase, mode: ctx.mode, completed: G.completed,
        landed: G.landed, firstRides: firstRides(), card: S.cardKind || (kit.cards.open ? kit.cards.current : null), laneScale: +LS.s.toFixed(2), stats: S.stats() };
    },
    get level() { return G.li + 1; },
    win() { run++; S.closeCard(); kit.cards.close(); if (G.pred) G.pred.done(0); G.results = {}; for (let k = 0; k < 12; k++) G.results['w' + k] = { id: 'w' + k, scored: true, firstRide: true, rides: 1, hintsUsed: 0 }; G.completed = false; finish(); },
    /** Plays legitimately with key presses. bot({ until: (state) => bool }) stops early (for screenshots). */
    async bot(o = {}) {
      const press = async (k) => { await keys.press(k, 40); await kit.after(45); };
      let toyK = 0;
      while (alive && !G.completed) {
        if (o.until && o.until(hooks.state())) return false;
        if (kit.cards.open || S.cardOpen) { await kit.tap('space', 200, 40); continue; }
        if (G.pred) { await press('space'); continue; }
        if (G.phase === 'toy') { if (G.toyPresses >= 8) { await kit.after(200); continue; } /* enough toy presses: let the last action play out (free play ends only when the stage is quiet) */ await press(['space', 'right', 'space', 'right', 'left', 'space'][toyK++ % 6]); await kit.after(500); continue; }
        if (G.phase === 'maker') { await press('space'); await kit.after(150); continue; }
        if (G.phase !== 'input') { await kit.after(60); continue; }
        const k = botKey();
        if (!k) { await kit.after(80); continue; }
        await press(k);
      }
      return G.completed;
    },
  };
  /** One scripted miss per level (spec §11): build "unit + n" on a times story (or a hidden ramp one short). */
  function botKey() {
    const it = G.item; if (!it) return null;
    let plan = it;
    const missing = it.scored && G.li >= 1 && !G.botMissed[G.li] && G.rides === 0;
    if (missing) {
      if (it.type === 'product' && it.relation === 'times') plan = { type: 'product', relation: 'more', unit: it.unit, n: it.n };
      else if (it.type === 'times' && it.target != null) plan = { type: 'product', relation: 'more', unit: it.unit, n: it.target };
      else if (it.type === 'unit') plan = Object.assign({}, it, { target: it.target - 1 });
      else plan = it;
    }
    const m = nextMove(plan, B());
    if (m === 'go' && plan !== it) G.botMissed[G.li] = true;
    return keyOf(m, it);
  }

  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false; run++;
      stopBeat();
      for (const off of offs) off();
      hideHelp();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
