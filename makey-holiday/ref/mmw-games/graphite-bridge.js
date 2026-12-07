// MAKEY MAKEY WORLD — play/games/graphite-bridge.js  ·  "The Long Pencil Line" (sci-03, 3-5-ETS1-3, 5-PS1-3, 4-PS3-2)
// Spec: docs/curriculum/games/graphite-bridge.md. Content: web/data/quests/sci-03.json → play.config.
// Look: docs/design/07 (2.5D toybox in a GameBender bezel) on the shared stage, play/kit/stage25d.js, in the
// same Spark Works dress as switchyard (sci-01) and bridge-the-gap (sci-02): orange bezel, factory skyline, mint
// circuit floor, spark critters with eyes, the Listener radio with big soft ears.
//
// Ohm's Test Lab after the lights popped. Each puzzle is a loop with a gap between two foil posts. A big toy
// pencil draws a graphite road across it square by square: THIN, FAT, or the ERASER on its other end. The tank
// is small (FAT costs 3, THIN 1). The PATH METER stacks how hard the WHOLE loop is (thin = a block, fat = a third,
// light = two). TEST: every critter on the loop moves at once, at one speed: fast on an easy path, slowly on a
// hard one. The Listener hears it only if the stack is at or under its line.
// Accuracy guards (spec §1, binding): critters sit all along the loop and all move together; nobody starts at one
// end, bunches up before a road, or gets used up; past the line they still move (very slowly), the Listener just
// cannot hear it; a real Makey Makey only says yes or no. The meter is a model of a harder path, never "electricity left".
//
// Pure, DOM-free functions are exported for Node tests (spec §11): makeRules, parseMap, newState, inkAt, routeStack,
// loopStack, critterSpeed, heard, cheapestHeard, planHeard, middleOf, starsFor, firstSlots, swapMap, selfTest
//   node -e "import('./web/play/games/graphite-bridge.js').then(m=>console.log(m.selfTest(require('./web/data/quests/sci-03.json').play.config)))"

import { createStage25d } from '../kit/stage25d.js';
import { drawTo as drawCast } from '../../shared/cast.js';

export const meta = {
  id: 'graphite-bridge', title: 'Graphite Bridge', pathway: 'sci',
  controls: ['up', 'down', 'left', 'right', 'space', 'click'],
  modes: ['play', 'remix'],
};

// ─────────────────────────────────────────── pure logic ───────────────────────────────────────────
// Hardness is counted in THIRDS of a block so 0.334 + 0.334 + 0.334 is exactly one block (no float drift).
export const DEFAULT_TOOLS = {
  thin: { label: 'THIN', cost: 1, hard: 1 },
  fat: { label: 'FAT', cost: 3, hard: 0.334 },
  light: { label: 'LIGHT', cost: 1, hard: 2, spicyOnly: true },
  eraser: { label: 'ERASER', refund: true },
};
const thirdsOf = (hard) => Math.max(0, Math.round(Number(hard) * 3));
/** Normalise the quest config into the rules the core uses. */
export function makeRules(config = {}) {
  const c = config || {};
  const tools = {};
  for (const [k, v] of Object.entries(DEFAULT_TOOLS)) tools[k] = Object.assign({}, v);
  for (const [k, v] of Object.entries(c.tools || {})) tools[k] = Object.assign({}, tools[k] || {}, v);
  for (const t of Object.values(tools)) { t.u = t.hard != null ? thirdsOf(t.hard) : 0; t.cost = Number(t.cost || 0); }
  const floor = Object.assign({ cols: 16, rows: 9 }, c.floor || {});
  const hears = Number((c.detector && c.detector.hears) || 6);
  return { isRules: true, tools, cols: floor.cols, rows: floor.rows, hears, hearsU: Math.round(hears * 3), fastU: 6 };
}
const rulesOf = (c) => (c && c.isRules ? c : makeRules(c));
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** A map (9 strings of 16) → kinds, prefilled ink, posts, gaps (in loop order) and the copper leads. */
export function parseMap(rows, cfg) {
  const R = rulesOf(cfg);
  const cols = R.cols, nr = R.rows, N = cols * nr;
  const kind = new Array(N).fill('.'), ink = new Array(N).fill(''), stat = new Array(N).fill(false);
  const posts = {};
  for (let y = 0; y < nr; y++) for (let x = 0; x < cols; x++) {
    const ch = ((rows || [])[y] || '')[x] || '.', i = y * cols + x;
    if ('KkEe'.includes(ch)) { kind[i] = 'post'; posts[ch] = i; }
    else if (ch === '#') kind[i] = 'plastic';
    else if (ch === 't') ink[i] = 'thin';
    else if (ch === 'T') ink[i] = 'fat';
    else if (ch === 's') { ink[i] = 'thin'; stat[i] = true; }
  }
  // KEY socket → [KEY side: K … k] → [EARTH side: e … E] → EARTH socket. One gap K … E when there are no k/e.
  const gaps = [];
  if (posts.K != null && posts.k != null) gaps.push({ id: 'key', a: posts.K, b: posts.k });
  if (posts.e != null && posts.E != null) gaps.push({ id: 'earth', a: posts.e, b: posts.E });
  if (!gaps.length && posts.K != null && posts.E != null) gaps.push({ id: 'main', a: posts.K, b: posts.E });
  // Leads: the left post of a gap runs its wire to the left edge, the right post to the right edge (same row).
  const lead = new Set(), dir = {};
  for (const g of gaps) {
    const ax = g.a % cols, bx = g.b % cols;
    dir[g.a] = ax <= bx ? -1 : 1; dir[g.b] = -dir[g.a];
  }
  for (const [p, d] of Object.entries(dir)) {
    const py = Math.floor(p / cols);
    for (let x = (p % cols) + d; x >= 0 && x < cols; x += d) {
      const i = py * cols + x;
      if (kind[i] === 'post') break;
      kind[i] = 'wire'; ink[i] = ''; stat[i] = false; lead.add(i);
    }
  }
  return { cols, rows: nr, kind, ink, stat, posts, gaps, lead, dir, src: rows };
}
export const newState = (map, tank) => ({ map, cells: map.ink.slice(), stat: map.stat.slice(), tank: Number(tank) || 0 });
const inkable = (M, i) => M.kind[i] === '.';
const neighbors = (M, i) => {
  const x = i % M.cols, y = Math.floor(i / M.cols), out = [];
  for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < M.cols && ny < M.rows) out.push(ny * M.cols + nx); }
  return out;
};

/** The pencil enters square (x, y) with `tool`: returns { state, result, delta } (result: ink | upgrade | erase | same | none | dry | plastic | post | wire | out). */
export function inkAt(state, x, y, tool, cfg) {
  const R = rulesOf(cfg), M = state.map;
  if (x < 0 || y < 0 || x >= M.cols || y >= M.rows) return { state, result: 'out', delta: 0 };
  const i = y * M.cols + x, k = M.kind[i];
  if (k === 'plastic') return { state, result: tool === 'eraser' ? 'none' : 'plastic', delta: 0 };
  if (k !== '.') return { state, result: k, delta: 0 };
  const cur = state.cells[i];
  const val = (t) => (t && R.tools[t] ? R.tools[t].cost : 0);
  const put = (t, delta, result) => {
    const cells = state.cells.slice(), stat = state.stat.slice();
    cells[i] = t; stat[i] = false;
    return { state: { map: M, cells, stat, tank: state.tank + delta }, result, delta };
  };
  if (tool === 'eraser') return cur ? put('', val(cur), 'erase') : { state, result: 'none', delta: 0 };
  const T = R.tools[tool];
  if (!T) return { state, result: 'none', delta: 0 };
  if (!cur) return state.tank < T.cost ? { state, result: 'dry', delta: 0 } : put(tool, -T.cost, 'ink');
  if (T.u < R.tools[cur].u) {             // FAT over a thin (or light) square: an upgrade, pay the difference
    const c = Math.max(0, T.cost - val(cur));
    return state.tank < c ? { state, result: 'dry', delta: 0 } : put(tool, -c, 'upgrade');
  }
  return { state, result: 'same', delta: 0 };
}

// a tiny binary heap of [key, value]
function heap() {
  const a = [];
  return {
    get size() { return a.length; },
    push(k, v) { a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
      return top;
    },
  };
}
/** The easiest connected route of inked squares from next to post a to next to post b (Dijkstra on hardness). */
export function routeStack(state, a, b, cfg) {
  const R = rulesOf(cfg), M = state.map, cells = state.cells;
  const u = (i) => (cells[i] && R.tools[cells[i]] ? R.tools[cells[i]].u : 0);
  const N = M.cols * M.rows, dist = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), H = heap();
  for (const i of neighbors(M, a)) if (cells[i]) { dist[i] = u(i); H.push(dist[i], i); }
  const goal = new Set(neighbors(M, b).filter((i) => cells[i]));
  while (H.size) {
    const [d, i] = H.pop();
    if (d > dist[i]) continue;
    if (goal.has(i)) {
      const route = []; for (let c = i; c >= 0; c = prev[c]) route.unshift(c);
      return { connected: true, thirds: d, stack: d / 3, route };
    }
    for (const j of neighbors(M, i)) if (cells[j] && d + u(j) < dist[j]) { dist[j] = d + u(j); prev[j] = i; H.push(dist[j], j); }
  }
  return { connected: false, thirds: 0, stack: 0, route: [] };
}
/** The whole loop: every gap's road adds up (series). */
export function loopStack(state, cfg) {
  const M = state.map;
  const routes = M.gaps.map((g) => ({ gap: g, ...routeStack(state, g.a, g.b, cfg) }));
  const thirds = routes.reduce((n, r) => n + r.thirds, 0);
  return { connected: routes.length > 0 && routes.every((r) => r.connected), thirds, stack: thirds / 3, routes, open: routes.filter((r) => !r.connected).map((r) => r.gap.id) };
}
export function critterSpeed(stack, cfg) {
  const R = rulesOf(cfg), t = Math.round(Number(stack) * 3);
  return t <= R.fastU ? 'fast' : t <= R.hearsU ? 'slow' : 'crawl';
}
export const heard = (stack, cfg) => Math.round(Number(stack) * 3) <= rulesOf(cfg).hearsU;

// Cheapest road per gap for each total hardness (thirds), then the best mix over the gaps under the line.
function dpGap(M, gap, tools, costOf, R, L) {
  const N = M.cols * M.rows, S = L + 1;
  const best = new Array(N * S).fill(Infinity), prev = new Int32Array(N * S).fill(-1), toolAt = new Array(N * S);
  const H = heap();
  const relax = (i, t, c, p, k) => { const s = i * S + t; if (c < best[s]) { best[s] = c; prev[s] = p; toolAt[s] = k; H.push(c, s); } };
  for (const i of neighbors(M, gap.a)) if (inkable(M, i)) for (const k of tools) { const t = R.tools[k].u; if (t <= L) relax(i, t, costOf(i, k), -1, k); }
  const goal = new Set(neighbors(M, gap.b));
  const exact = new Array(S).fill(Infinity), endAt = new Array(S).fill(-1);
  while (H.size) {
    const [c, s] = H.pop();
    if (c > best[s]) continue;
    const i = Math.floor(s / S), t = s % S;
    if (goal.has(i) && c < exact[t]) { exact[t] = c; endAt[t] = s; }
    for (const j of neighbors(M, i)) if (inkable(M, j)) for (const k of tools) { const t2 = t + R.tools[k].u; if (t2 <= L) relax(j, t2, c + costOf(j, k), s, k); }
  }
  const pathFor = (t) => { const out = []; for (let s = endAt[t]; s >= 0; s = prev[s]) out.unshift({ i: Math.floor(s / S), tool: toolAt[s] }); return out; };
  return { exact, pathFor };
}
function bestMix(M, tools, costOf, R, L) {
  const per = M.gaps.map((g) => dpGap(M, g, tools, costOf, R, L));
  if (!per.length) return null;
  let comb = new Array(L + 1).fill(Infinity), pick = [];
  comb[0] = 0; pick[0] = [];
  for (const g of per) {
    const nc = new Array(L + 1).fill(Infinity), np = [];
    for (let t0 = 0; t0 <= L; t0++) if (comb[t0] < Infinity) for (let t1 = 0; t0 + t1 <= L; t1++) if (g.exact[t1] < Infinity && comb[t0] + g.exact[t1] < nc[t0 + t1]) { nc[t0 + t1] = comb[t0] + g.exact[t1]; np[t0 + t1] = pick[t0].concat(t1); }
    comb = nc; pick = np;
  }
  let bt = -1;
  for (let t = 0; t <= L; t++) if (comb[t] < Infinity && (bt < 0 || comb[t] < comb[bt] || (comb[t] === comb[bt] && t < bt))) bt = t;
  if (bt < 0) return null;
  const byGap = pick[bt].map((t, gi) => per[gi].pathFor(t));
  return { cost: comb[bt], thirds: bt, byGap, cells: [].concat(...byGap) };
}
const toolsFor = (R, list) => (list || ['thin', 'fat']).filter((k) => R.tools[k] && R.tools[k].hard != null);
/** The least graphite from the tank that makes a road the Listener hears, over every route (erasing any old ink
 *  gives its graphite back). Infinity if none can. `tools` defaults to THIN and FAT. */
export function cheapestHeard(map, cfg, tools) {
  const R = rulesOf(cfg), M = map.kind ? map : parseMap(map, R);
  const tl = toolsFor(R, tools);
  const mix = bestMix(M, tl, (i, k) => R.tools[k].cost, R, R.hearsU);
  if (!mix) return Infinity;
  const refund = M.ink.reduce((n, t) => n + (t && R.tools[t] ? R.tools[t].cost : 0), 0);
  return Math.max(0, mix.cost - refund);
}
/** A plan from the current floor: which squares to ink with which tool (keeping the ink already there where it
 *  helps). { cost, cells: [{ i, tool }], byGap } or null. `limitU` overrides the line (Infinity = any road). */
export function planHeard(state, cfg, tools, limitU) {
  const R = rulesOf(cfg), M = state.map, tl = toolsFor(R, tools);
  const cost = (i, k) => {
    const cur = state.cells[i];
    if (!cur) return R.tools[k].cost;
    if (cur === k) return 0;
    if (R.tools[k].u < R.tools[cur].u) return Math.max(0, R.tools[k].cost - R.tools[cur].cost);
    return 1e3;                                         // would need erasing first
  };
  const L = limitU == null ? R.hearsU : Math.min(400, limitU);
  return bestMix(M, tl, cost, R, L);
}
/** Level 4: the same road picked up from the EARTH side and set down on the KEY side (two rows up). */
export function swapMap(rows) {
  const out = (rows || []).map(() => '................');
  (rows || []).forEach((r, y) => {
    if (!/[Ee]/.test(r)) return;
    const ny = Math.max(0, y - 2);
    out[ny] = r.replace(/E/g, 'K').replace(/e/g, 'k');
  });
  return out;
}
export function middleOf(trials) { const s = (trials || []).slice().sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; }
/** The draw puzzles whose first TEST counts toward star two. */
export const firstSlots = (config) => ((config && config.levels) || []).reduce((n, lv) => n + (lv.puzzles || []).filter((p) => p.type === 'draw' && !p.spicy).length, 0);
/** Stars (config.stars): 1 the far door is open · 2 also loops heard on the first TEST · 3 also a surprise tested twice. */
export function starsFor(firstTests, testedTwice, cfg) {
  const slots = firstSlots(cfg);
  const want = parseInt(String((cfg && cfg.stars && cfg.stars.two) || '8'), 10) || 8;
  const need = slots ? Math.max(1, Math.min(want, slots - 1)) : want;
  if ((firstTests || 0) < need) return 1;
  return (testedTwice || 0) >= 1 ? 3 : 2;
}
const naiveCost = (n, R) => { const k = Math.max(0, Math.ceil((3 * n - R.hearsU) / 2)); return n + 2 * k; };   // n squares, fewest fat
/** Content checks (spec §11). Returns [] when everything passes. */
export function selfTest(config) {
  const f = [];
  const R = makeRules(config);
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  // the core itself
  const row = (s) => ['................', '................', '................', '................', s, '................', '................', '................', '................'];
  const m0 = parseMap(row('...K....E.......'), R);
  let s0 = newState(m0, 12);
  for (let x = 4; x < 8; x++) s0 = inkAt(s0, x, 4, 'thin', R).state;
  eq(loopStack(s0, R).thirds, 12, 'four thin squares = 4 blocks'); eq(s0.tank, 8, 'thin costs 1');
  eq(inkAt(s0, 4, 4, 'fat', R).delta, -2, 'fat over thin costs 2 more');
  eq(inkAt(s0, 4, 4, 'eraser', R).delta, 1, 'eraser refunds');
  eq(inkAt(newState(m0, 2), 5, 4, 'fat', R).result, 'dry', 'dry pencil');
  eq(critterSpeed(2, R), 'fast', 'speed fast'); eq(critterSpeed(5, R), 'slow', 'speed slow'); eq(critterSpeed(7, R), 'crawl', 'speed crawl');
  eq(heard(6 * 0.334 + 4, R), true, '6 fat + 4 thin is heard'); eq(middleOf([6, 5, 7]), 6, 'middleOf');
  eq(starsFor(9, 1, config), 3, 'stars 3'); eq(starsFor(9, 0, config), 2, 'stars 2'); eq(starsFor(0, 3, config), 1, 'stars 1');
  if (!config || !Array.isArray(config.levels)) return f;
  if (config.levels.length !== 6) f.push(`want 6 levels, have ${config.levels.length}`);
  const nPz = config.levels.reduce((n, lv) => n + (lv.puzzles || []).length, 0);
  if (nPz !== 15) f.push(`want 15 puzzles, have ${nPz}`);
  const mapOk = (rows, id) => {
    if (!Array.isArray(rows) || rows.length !== R.rows || rows.some((r) => typeof r !== 'string' || r.length !== R.cols)) { f.push(`${id}: map is not ${R.rows} rows of ${R.cols}`); return null; }
    const M = parseMap(rows, R);
    if (!M.gaps.length) f.push(`${id}: map has no pair of posts`);
    return M;
  };
  const inRange = (pz, id) => { if (pz.choices && !(pz.answer >= 0 && pz.answer < pz.choices.length)) f.push(`${id}: answer out of range`); };
  config.levels.forEach((lv) => (lv.puzzles || []).forEach((pz, pi) => {
    const id = `${lv.id}.${pi + 1}`;
    inRange(pz, id);
    if (pz.predict) inRange(pz.predict, id + ' predict');
    const M = pz.map ? mapOk(pz.map, id) : null;
    if (pz.type === 'draw' || pz.type === 'toy') {
      if (!M) { f.push(`${id}: draw puzzle without a map`); return; }
      const need = cheapestHeard(M, R, pz.tools);
      if (!(need <= pz.budget)) f.push(`${id}: needs ${need} graphite, budget ${pz.budget}`);
      const plan = planHeard(newState(M, pz.budget), R, pz.tools);
      if (!plan || plan.cost > pz.budget + M.ink.filter(Boolean).length * 3) f.push(`${id}: no plan from the start floor`);
    }
    if (lv.id === 3 && pi === 1 && M) {             // all thin straight across is too hard
      const thin = planHeard(newState(M, 99), R, ['thin'], 400);
      if (!thin || heard(thin.thirds / 3, R)) f.push(`${id}: an all-thin road should be too hard`);
    }
    if (pz.routes && M) {                           // the detour: the short way fits, the long way is over budget
      const sp = planHeard(newState(M, 99), R, ['thin'], 400);
      eq(sp ? sp.cells.length : null, pz.routes.under, `${id}: shortest route`);
      if (naiveCost(pz.routes.under, R) > pz.budget) f.push(`${id}: the ${pz.routes.under}-square route should fit the budget`);
      if (naiveCost(pz.routes.over, R) <= pz.budget) f.push(`${id}: the ${pz.routes.over}-square route should be over budget`);
    }
    if (pz.finale && M) {
      const n = M.stat.filter(Boolean).length;
      eq(n, pz.staticRoad, `${id}: Static's road length`);
      const L = loopStack(newState(M, pz.budget), R);
      if (!L.connected || heard(L.stack, R)) f.push(`${id}: Static's road should connect and be too hard`);
      if (naiveCost(n, R) - n <= pz.budget) f.push(`${id}: fattening Static's road should cost more than the tank`);
    }
    if (pz.type === 'swap' && M) {
      const M2 = mapOk(swapMap(pz.map), id + ' swapped');
      if (M2) {
        eq(loopStack(newState(M2, 0), R).thirds, loopStack(newState(M, 0), R).thirds, `${id}: same stack on both sides`);
        const need = cheapestHeard(M2, R);
        if (!(need <= pz.budget)) f.push(`${id}: after the swap needs ${need}, budget ${pz.budget}`);
      }
    }
    if (pz.type === 'probe') {
      for (const rd of pz.roads || []) eq(middleOf(rd.trials), (pz.middle || {})[rd.id], `${id}: middle of ${rd.id}`);
      const thin = (pz.roads || []).find((r) => r.id === 'thin'), fat = (pz.roads || []).find((r) => r.id === 'fat');
      if (thin && fat && Math.max(...thin.trials) >= Math.min(...fat.trials)) f.push(`${id}: thin trials should stay under the fat ones`);
    }
  }));
  return f;
}

// ─────────────────────────────────────────── look ───────────────────────────────────────────
const INK = '#1f1a2e';
const FX = -1.6, FZ = 0.4;                         // floor grid centre; one square = 1 world unit
const LIST = [9.2, 0.4], METER = [11.9, 1.0];
const OHM = [-12.5, 0, 2.6], STATIC_HOME = [9.8, 0, -5.6];
const CRIT_Y = 0.62, DOT_SP = 1.05, SPEED = { fast: 3.2, slow: 0.9, crawl: 0.16 };
const BH = 0.36;                                   // one meter block
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (thirds) => { const w = Math.floor(thirds / 3), r = thirds % 3; return (w || !r ? String(w) : '') + (r === 1 ? '⅓' : r === 2 ? '⅔' : ''); };
const TOOL_SVG = {
  thin: '<svg viewBox="0 0 44 26" width="40" aria-hidden="true"><path d="M5 15 Q14 9 22 14 T39 11" fill="none" stroke="#1f1a2e" stroke-width="8" stroke-linecap="round"/><path d="M5 15 Q14 9 22 14 T39 11" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>',
  fat: '<svg viewBox="0 0 44 26" width="40" aria-hidden="true"><path d="M7 14 Q15 9 22 13 T37 11" fill="none" stroke="#1f1a2e" stroke-width="17" stroke-linecap="round"/><path d="M7 14 Q15 9 22 13 T37 11" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/></svg>',
  light: '<svg viewBox="0 0 44 26" width="40" aria-hidden="true"><path d="M5 15 Q14 9 22 14 T39 11" fill="none" stroke="#1f1a2e" stroke-width="8" stroke-linecap="round" stroke-dasharray="2 5"/><path d="M5 15 Q14 9 22 14 T39 11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 5"/></svg>',
  eraser: '<svg viewBox="0 0 44 26" width="40" aria-hidden="true"><rect x="8" y="5" width="28" height="16" rx="5" fill="#ff8fb8" stroke="#1f1a2e" stroke-width="3.5"/><path d="M17 6v14" stroke="#1f1a2e" stroke-width="3"/></svg>',
};

const GAME_CSS = `
.gb-top{position:absolute;top:12px;right:16px;display:block;max-width:56%;white-space:normal;text-align:left;line-height:1.45;z-index:2;pointer-events:none}
.gb-top b,.gb-top .s25-key{vertical-align:middle;margin:0 3px}
.gb-top:empty{display:none}
.gb-carded .s25-pins,.gb-carded .gb-top,.gb-carded .gb-ohm,.gb-carded .gb-choices,.gb-carded .gb-inset,.gb-carded .gb-data,.gb-carded .gb-tank{visibility:hidden}
.gb-top b{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:18px;color:#fff;background:#bf590e;border:3px solid ${INK};border-radius:9px;padding:2px 8px 3px;white-space:nowrap}
.gb-top .s25-key{display:inline-grid;height:26px;min-width:28px;font-size:13px;padding:0 6px;box-shadow:0 2px 0 ${INK}}
@media (max-width:1150px){.gb-top{font-size:20px;max-width:52%}.gb-ohm{font-size:20px;max-width:38%}.gb-top b{font-size:15px}}
.gb-ohm{position:absolute;left:18px;top:24px;max-width:40%;font-size:22px;z-index:2;pointer-events:none}
.gb-ohm::after{content:'';position:absolute;left:58px;bottom:-22px;width:26px;height:22px;background:#fff;border:4px solid ${INK};border-top:0;border-right:0;transform:skewX(-28deg);border-radius:0 0 0 6px}
.gb-ohm .s25-bubble__who{background:#8ec640;color:#173300}
.gb-static{max-width:260px;font-size:21px;padding:10px 14px 12px}
.gb-static .s25-bubble__who{background:#9a47ff;color:#fff}
.gb-lis{max-width:250px;font-size:20px;padding:8px 12px 10px;line-height:1.25}
.gb-lis .s25-bubble__who{background:#2ee6e6}
.gb-lis small{display:block;font-size:16px;font-weight:500;color:#5f5f6b}
.gb-post{font-family:'Bungee','Arial Black',sans-serif;font-size:17px;padding:1px 9px 2px;background:${INK};color:#fff;border-color:#fff;box-shadow:2px 2px 0 rgba(0,0,0,.35)}
.gb-post.is-earth{background:#5f5f6b}
.gb-side{font-family:'Bungee','Arial Black',sans-serif;font-size:16px;padding:1px 10px 2px;background:#ffe2b8}
.gb-meter{font-family:'Bungee','Arial Black',sans-serif;font-size:17px;padding:2px 10px 3px;background:#fff}
.gb-num{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;padding:2px 12px 3px;background:#fff;min-width:54px;justify-content:center}
.gb-state{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:19px;letter-spacing:0;padding:3px 12px 4px}
.gb-state.is-ok{background:#c8f59b}.gb-state.is-hard{background:#ffd0e4;border-style:dashed}.gb-state.is-open{background:#e9e3f5;border-style:dashed}
.gb-line{font-family:'Fjalla One',sans-serif;font-size:17px;padding:1px 9px 2px;background:#ff5fa2;color:#fff}
.gb-dots{display:flex;align-items:center;gap:8px;font-family:'Bungee','Arial Black',sans-serif;font-size:22px;padding:3px 14px 4px;animation:s25-pop .3s ease-out}
.gb-dots.is-fast{background:#ffe14d}.gb-dots.is-slow{background:#9be7ff}.gb-dots.is-crawl{background:#e2d9ff}.gb-dots.is-open{background:#e9e3f5;color:#5f5f6b;border-style:dashed}
.gb-z{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:gb-z 2.2s ease-out infinite}
.gb-z span{display:inline-block}.gb-z span:nth-child(2){font-size:20px}.gb-z span:nth-child(3){font-size:15px}
@keyframes gb-z{0%{opacity:0;transform:translate(0,6px)}25%,75%{opacity:1}100%{opacity:0;transform:translate(10px,-16px)}}
.gb-note{font-family:'Bungee','Arial Black',sans-serif;font-size:30px;color:#9a47ff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:gb-note 1s ease-in-out infinite alternate}
@keyframes gb-note{from{transform:translateY(0) rotate(-10deg)}to{transform:translateY(-10px) rotate(10deg)}}
.gb-chip{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:18px;letter-spacing:0;padding:2px 10px 3px;background:#fff;animation:gb-chip 2.6s ease-out forwards}
.gb-chip.is-stay{animation:s25-pop .3s ease-out;background:#e2d9ff;font-size:17px}
@keyframes gb-chip{0%{transform:scale(.5);opacity:0}12%{transform:scale(1.1);opacity:1}20%{transform:scale(1)}85%{opacity:1}100%{opacity:0;transform:translateY(-12px)}}
.s25[data-motion=reduced] .gb-z,.s25[data-motion=reduced] .gb-note,.s25[data-motion=reduced] .gb-chip,.s25[data-motion=reduced] .gb-arrow{animation:none}
.gb-arrow{font-family:'Bungee',sans-serif;font-size:56px;color:#9a47ff;-webkit-text-stroke:3px ${INK};paint-order:stroke fill;animation:gb-bob .6s ease-in-out infinite}
@keyframes gb-bob{50%{transform:translateY(-9px)}}
.gb-sign{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;background:#e8112d;color:#fff;transform:rotate(-3deg)}
.gb-door{font-family:'Bungee','Arial Black',sans-serif;font-size:15px;padding:1px 8px 2px;background:#ffcf33}
.gb-tick{font-family:'Fjalla One',sans-serif;font-size:17px;padding:0 7px 1px;background:#fff;box-shadow:2px 2px 0 ${INK};border-width:2px}
.gb-pin{font-family:'Bungee',sans-serif;font-size:15px;padding:0 7px 1px;background:#ff5fa2;color:#fff;border-width:2px;box-shadow:2px 2px 0 ${INK}}
.gb-board{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;padding:2px 10px 3px;background:#e9e3f5;color:#5f5f6b;border-style:dashed}
.gb-board.is-lit{background:#ffe14d;color:${INK};border-style:solid}
.gb-tank{position:absolute;left:16px;bottom:14px;display:flex;align-items:center;gap:8px;padding:5px 12px 6px;border-radius:16px;background:#fff;border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};z-index:2;pointer-events:none;
  font-family:'Fjalla One',sans-serif;font-size:18px;letter-spacing:.03em}
.gb-tank__body{position:relative;width:170px;height:22px;border:3px solid ${INK};border-radius:4px 12px 12px 4px;background:#f1edf7;overflow:hidden}
.gb-tank__fill{position:absolute;left:0;top:0;bottom:0;background:repeating-linear-gradient(90deg,#3b3650 0 12px,#4d4766 12px 14px);transition:width .2s}
.gb-tank__tip{width:0;height:0;border-top:11px solid transparent;border-bottom:11px solid transparent;border-left:16px solid #f2c48d;margin-left:-11px;filter:drop-shadow(1px 0 0 ${INK})}
.gb-tank b{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:20px;min-width:30px;text-align:right}
.gb-tank.is-dry{animation:s25-pop .35s ease-out;background:#ffd0e4}
.gb-choices{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:grid;gap:10px;z-index:3;pointer-events:none}
.gb-choice{display:flex;align-items:center;justify-content:center;gap:10px;max-width:300px;padding:8px 14px 10px;border-radius:18px;background:#fff;color:${INK};white-space:normal;text-align:center;
  border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:20px;line-height:1.2;transition:transform .15s,background .15s}
.gb-choice.is-big{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:28px;min-width:120px}
.gb-choice.is-sel{background:#ffcf33;transform:scale(1.07) rotate(-2deg)}
.gb-choice.is-x{opacity:.45;text-decoration:line-through}
.gb-choice small{display:block;font-weight:500;font-size:17px}
.gb-choice.is-pair{flex-direction:column;gap:2px;min-width:200px;font-size:18px;color:${INK}}
.gb-choice .gb-pair{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:18px;color:#bf590e}
.gb-choice i{font-style:normal;font-family:'Fjalla One',sans-serif;font-size:16px;color:#5f5f6b}
.gb-ask{grid-column:1/-1;justify-self:center;max-width:620px;white-space:normal;text-align:center;font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:22px;letter-spacing:0;padding:6px 16px 8px}
.gb-data{position:absolute;right:16px;top:66px;width:380px;padding:10px 14px 12px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};z-index:2;pointer-events:none;font-family:'Lexend',sans-serif}
.gb-data__k{font-family:'Fjalla One',sans-serif;font-size:17px;letter-spacing:.05em;color:#bf590e}
.gb-data table{width:100%;border-collapse:collapse;margin-top:4px;font-size:19px;font-weight:700;text-align:center}
.gb-data th{font-family:'Fjalla One',sans-serif;font-weight:400;font-size:16px;color:#5f5f6b;padding:2px 4px}
.gb-data td{border:2px solid #d9d3e6;padding:2px 4px;min-width:42px}
.gb-data td.is-now{background:#ffe14d}.gb-data td.is-mid{background:#c8f59b}
.gb-bars{margin-top:8px;display:grid;gap:6px}
.gb-bar{display:grid;grid-template-columns:62px 1fr;align-items:center;gap:8px;font-family:'Fjalla One',sans-serif;font-size:17px}
.gb-bar div{position:relative;height:24px;border:3px solid ${INK};border-radius:6px;background:#f4f0fb}
.gb-bar span{position:absolute;left:0;top:0;bottom:0;background:#9a47ff;transition:width .8s cubic-bezier(.3,1.4,.6,1)}
.gb-bar span.is-fat{background:#ff8a1e}
.gb-bar i{position:absolute;right:6px;top:0;font-style:normal;font-family:'Bungee',sans-serif;font-size:15px;line-height:20px}
.gb-inset{position:absolute;right:16px;top:66px;width:330px;padding:12px 14px 12px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};
  font-family:'Lexend',sans-serif;font-weight:600;font-size:19px;line-height:1.3;animation:s25-pop .3s ease-out;z-index:3}
.gb-inset__k{font-family:'Fjalla One',sans-serif;font-size:16px;letter-spacing:.05em;color:#bf590e}
.gb-inset svg{display:block;width:100%;height:auto;margin-top:6px}
`;

const FALLBACK = {
  levels: [{ id: 1, name: 'Draw a road', newIdea: 'A drawn line can close a loop.', puzzles: [
    { type: 'draw', scored: true, budget: 12, map: ['................', '................', '................', '................', '...K....E.......', '................', '................', '................', '................'], after: 'A pencil road is a bridge.' }] }],
  feedbackLines: {
    tooHard: 'Every critter moved, but too slowly. The whole loop is too hard a path. Nothing ran out.',
    heard: 'The Listener heard it! The path is easy enough.', open: 'Open circuit! The road does not reach the other post.',
    dry: 'The tank is empty. Erase a little, or use a thinner nib.', plastic: 'Graphite will not stick to plastic. Go around it.',
    sameSide: 'Same road, other side, same result. A loop has no first and last.', failurePoint: 'Failure point marked: {cm} cm.',
    middle: 'Three trials: {a}, {b}, {c}. The middle one is {m}.', predictRight: 'You predicted it. What made you think so?',
    predictSurprise: 'A surprise! That is the good part. Test it once more to be sure.', secondTest: 'Same result twice. Now we can trust it.',
    unfair: 'Two things changed in that pair. We could not tell which one mattered.',
  },
  hints: {}, captions: {}, detector: { hears: 6, label: 'LISTENER', like: 'a Makey Makey', says: 'I hear a lot. Not everything.' },
  remix: { saveKey: 'myFloors', maxSaved: 5 },
};

export function mount(root, ctx) {
  const { kit } = ctx;
  const { keys, sfx, hud } = kit;
  const C = Object.assign({}, FALLBACK, ctx.config || {});
  const R = makeRules(C);
  const lines = Object.assign({}, FALLBACK.feedbackLines, C.feedbackLines || {});
  const caps = C.captions || {};
  const det = Object.assign({}, FALLBACK.detector, C.detector || {});
  const levels = (Array.isArray(C.levels) && C.levels.length && C.levels[0].puzzles ? C.levels : FALLBACK.levels).filter((l) => Array.isArray(l.puzzles));
  const remixCfg = Object.assign({}, FALLBACK.remix, C.remix || {});
  const RM = kit.reducedMotion;
  const isRemix = ctx.mode === 'remix';
  const qTitle = (ctx.quest && ctx.quest.title) || meta.title;
  const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
  const COLS = R.cols, ROWS = R.rows;
  const wx = (gx) => FX + (gx - (COLS - 1) / 2);
  const wz = (gy) => FZ + (gy - (ROWS - 1) / 2);

  // ── stage ──
  const S = createStage25d(root, kit, {
    frame: '#ff8a1e', frameDark: '#9a4508',
    label: 'Ohm\'s Test Lab floor: two foil posts with a gap, a big pencil that draws graphite roads, spark critters on the copper loop, the Listener and its path meter',
    rail: [
      { key: 'up', label: 'UP', color: '#2ee6e6' }, { key: 'down', label: 'DOWN', color: '#2ee6e6' },
      { key: 'left', label: 'LEFT', color: '#14b8c4' }, { key: 'right', label: 'RIGHT', color: '#14b8c4' },
      { key: 'space', label: 'TOOL', color: '#9a47ff' }, { key: 'click', label: 'TEST', color: '#8ec640' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'graphite', label: 'GRAPHITE', value: 24 }, { id: 'doors', label: 'DOORS', value: 0 }, { id: 'twice', label: 'TESTED TWICE', value: 0 }],
    camera: { fov: 24, tilt: 42, target: [0.1, 0.6, -1.4], fit: [31.4, 14.6], sway: 0.14 },
    sky: ['#68d8ff', '#cdf3ff', '#ffe3c8'], ground: '#ffe2bf',
  });
  const T = S.THREE;
  const style = document.createElement('style'); style.textContent = GAME_CSS; S.shell.appendChild(style);
  const mine = [];
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  // ── game state ──
  const G = {
    level: Math.min(Math.max(ctx.level || 1, 1), levels.length), pz: 0, phase: 'boot', P: null,
    doors: 0, twice: 0, firstTests: 0, surprises: 0, cardsRight: 0, pend: null, completed: false, toyDone: false,
    rung: 0, rungAt: -99, idle: 0, mood: 0, sayN: 0, sSay: 0, inset: null, lv: null, tool: 'thin', cur: { x: 0, y: 0 },
    crit: 'idle', critT: 0, mshow: 0, mjig: 0, roadsDirty: true, glow: null, glowT: 0, middles: {}, lastAfter: '',
    botWrong: {}, farOpen: 0, statSpin: 0, mGone: false,
  };
  const toolBtn = Array.from(S.shell.querySelectorAll('.s25-tool')).find((b) => /^TOOL/.test(b.getAttribute('aria-label') || ''));

  // ── the Spark Works backdrop (same district dress as switchyard and bridge-the-gap) ──
  S.backdrop({ hills: ['#ffb36b', '#ff8fb8', '#b6a6ff', '#8ee6b8'], trees: [[-17, -12], [-21, -14], [17, -12], [21, -10.5], [-24, -8], [24, -15], [-14, -16], [14, -17]], clouds: 5 });
  {
    const B = [[-9.5, -16, 5, 3.4, 2.6, '#ff8a1e', '#bf590e'], [-3.6, -17, 4.4, 5, 2.6, '#9a47ff', '#5b0ecc'], [2.2, -16.5, 5, 3, 2.6, '#2ee6e6', '#0080a9'],
      [7.9, -17, 4.2, 4.2, 2.6, '#ff5fa2', '#c2306f'], [-15, -15.5, 4, 2.4, 2.2, '#ffcf33', '#bf8f00'], [13.6, -15.5, 4.4, 2.8, 2.2, '#8ec640', '#4f8a14']];
    const blocks = S.instanced(S.geo.box(1, 1, 1, 0.12), S.mat('#ffffff'), 8, { colors: true });
    const roofs = S.instanced(S.geo.box(1, 1, 1, 0.1), S.mat('#ffffff'), 8, { colors: true });
    const wins = S.instanced(S.geo.box(0.62, 0.7, 0.12, 0.05), S.mat('#fff2a0', { basic: true }), 60);
    let wn = 0;
    B.forEach(([x, z, w, h, d, c, dk], i) => {
      blocks.set(i, x, h / 2, z, w, h, d, 0, c);
      roofs.set(i, x, h + 0.18, z, w + 0.4, 0.36, d + 0.4, 0, dk);
      const cols = Math.max(2, Math.floor(w / 1.4)), rows = Math.max(1, Math.floor((h * 0.5) / 1.1));
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols && wn < 60; k++) wins.set(wn++, x - w / 2 + (k + 0.5) * (w / cols), 0.75 + r * 1.05, z + d / 2 + 0.02);
    });
    [blocks, roofs].forEach((m) => { m.count(B.length); m.commit(); });
    wins.count(wn); wins.commit();
    const stacks = S.instanced(S.geo.cyl(0.5, 0.62, 1, 10), S.mat('#e8112d'), 4);
    [[-4.6, -17, 8], [-2.4, -17, 6.8], [8.4, -17, 6.6]].forEach(([x, z, h], i) => stacks.set(i, x, h / 2, z, 1, h, 1));
    stacks.count(3); stacks.commit();
  }
  const puffs = S.instanced(S.geo.sphere(1, 9), S.mat('#ffffff'), 9);
  // the lab floor: mint with circuit traces and a red rim (brand)
  S.mat2d(33, 15.2, (g, w, h) => {
    g.fillStyle = '#c9f5e3'; g.beginPath(); g.roundRect(0, 0, w, h, 50); g.fill();
    g.strokeStyle = '#a6e9cf'; g.lineWidth = 8; g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const y = 40 + ((i * 97) % (h - 80)), x = 30 + ((i * 211) % (w - 220)), d = i % 2 ? 34 : -34;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 100, y); g.lineTo(x + 134, y + d); g.lineTo(x + 230, y + d); g.stroke();
      g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke();
    }
    g.strokeStyle = '#e8112d'; g.lineWidth = 12; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 44); g.stroke();
  }, { at: [-0.4, 0.02, 0.0], px: 28 });
  // the drawing floor: a white card-stock grid on a purple tray (16 × 9 squares)
  S.box(COLS + 0.7, 0.14, ROWS + 0.7, { r: 0.12, color: '#6b4fb3', at: [FX, 0.07, FZ] });
  S.mat2d(COLS, ROWS, (g, w, h) => {
    const s = w / COLS;
    g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2) { g.fillStyle = '#f2eee2'; g.fillRect(x * s, y * s, s, s); }
    g.strokeStyle = '#d9d2c2'; g.lineWidth = 2;
    for (let x = 0; x <= COLS; x++) { g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, h); g.stroke(); }
    for (let y = 0; y <= ROWS; y++) { g.beginPath(); g.moveTo(0, y * s); g.lineTo(w, y * s); g.stroke(); }
  }, { at: [FX, 0.145, FZ], px: 48 });
  // the back wall: greenhouse glass over a kraft wainscot; doors stand in front of it
  S.mat2d(33, 4.6, (g, w, h) => {
    g.fillStyle = '#e9b97a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#bfefff'; g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    for (let x = 10; x < w - 60; x += 70) { g.beginPath(); g.roundRect(x, 10, 60, h * 0.55, 6); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 8, 18, 10, h * 0.4); g.fillStyle = '#bfefff'; }
    g.fillStyle = '#bf590e'; g.fillRect(0, h * 0.62, w, 10);
    g.fillStyle = '#c48a4a'; for (let y = h * 0.7; y < h; y += 20) for (let x = 12; x < w; x += 22) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  }, { at: [-0.4, 2.3, -8.0], upright: true, px: 30 });
  S.pin('TEST LAB', V3(-6.8, 4.5, -7.9), { cls: 's25-pill gb-sign', anchor: 'center' });
  // a pencil cup the size of Ohm, three giant pencils in it
  {
    const cup = S.group({ at: [-13.6, 0, -4.6] });
    S.cyl(1.25, 1.1, 2.6, { color: '#ff5fa2', parent: cup, at: [0, 1.3, 0], seg: 14 });
    S.cyl(1.3, 1.3, 0.3, { color: '#c2306f', parent: cup, at: [0, 2.6, 0], seg: 14 });
    [[-0.45, 0.25, '#ffcf33', 0.18], [0.4, -0.2, '#2ee6e6', -0.2], [0.05, 0.45, '#8ec640', 0.05]].forEach(([x, z, c, rz]) => {
      const p = S.group({ parent: cup, at: [x, 2.6, z] }); p.rotation.z = rz;
      S.cyl(0.24, 0.24, 3.2, { color: c, parent: p, at: [0, 0.8, 0], seg: 6 });
      S.cyl(0.26, 0.26, 0.3, { color: '#c9ced9', parent: p, at: [0, 2.5, 0], seg: 6 });
      S.cyl(0.24, 0.24, 0.4, { color: '#ff8fb8', parent: p, at: [0, 2.85, 0], seg: 8 });
    });
  }

  // ── doors on the back wall (one lights per heard loop) and the FAR door ──
  const NDOOR = 6, DOOR_X = (k) => -10.6 + k * 2.75, DOOR_Z = -7.6;
  const doorFrames = S.instanced(S.geo.box(2.1, 3.3, 0.4, 0.1), S.mat('#2a2340'), NDOOR + 1);
  const doorSlabs = S.instanced(S.geo.box(1.6, 2.8, 0.16, 0.08), S.mat('#ffffff'), NDOOR + 1, { colors: true });
  const doorLamps = S.instanced(S.geo.sphere(0.3, 12), S.mat('#ffffff', { basic: true }), NDOOR + 1, { colors: true });
  const doorOpen = new Array(NDOOR + 1).fill(0);
  const FAR = { x: STATIC_HOME[0] + 0.2, s: 1.3 };
  S.pin('FAR DOOR', V3(FAR.x, 2.9, DOOR_Z + 0.4), { cls: 's25-pill gb-door', anchor: 'center' });

  // ── cast: Ohm (clipboard: he writes every result) and Static (waiting at the far door with a tiny watch) ──
  const ohm = S.sprite({ draw: drawOhm, w: 256, h2: 256, height: 4.6, at: OHM });
  ohm.obj.userData.floor = 0; S.blob(ohm.obj, { r: 1.5 });
  const stat = S.sprite({ cast: 'static', mood: 'happy', height: 1.9, at: STATIC_HOME });
  S.blob(stat.obj, { r: 0.8 });
  const bubble = document.createElement('div'); bubble.className = 's25-bubble gb-ohm';
  bubble.innerHTML = '<span class="s25-bubble__who">OHM</span><span class="gb-say"></span>';
  const sayEl = bubble.querySelector('.gb-say');
  S.view.appendChild(bubble); bubble.style.display = 'none';
  const sbub = document.createElement('div'); sbub.className = 's25-bubble gb-static';
  sbub.innerHTML = '<span class="s25-bubble__who">STATIC</span><span class="gb-say"></span>';
  const sSayEl = sbub.querySelector('.gb-say');
  const sOff = [0, 0];
  const sBubblePin = S.pin(sbub, () => V3(stat.obj.position.x, stat.obj.position.y + 1.2, stat.obj.position.z), { get anchor() { return stat.obj.position.x > 4 ? 'right' : 'bottom'; }, get offset() { sOff[0] = stat.obj.position.x > 4 ? -36 : 0; sOff[1] = stat.obj.position.x > 4 ? 10 : -50; return sOff; } });
  sBubblePin.show(false);
  const statZ = S.pin('<span>Z</span><span>z</span><span>z</span>', () => V3(stat.obj.position.x + 0.7, stat.obj.position.y + 2.0, stat.obj.position.z), { cls: 'gb-z', html: true, anchor: 'bottom-left' });
  statZ.show(false);
  const topEl = document.createElement('div'); topEl.className = 's25-pill s25-pill--big s25-pill--read gb-top'; S.view.appendChild(topEl);
  const tankEl = document.createElement('div'); tankEl.className = 'gb-tank';
  tankEl.innerHTML = 'TANK <div class="gb-tank__body"><div class="gb-tank__fill"></div></div><div class="gb-tank__tip"></div><b>0</b>';
  S.view.appendChild(tankEl);
  const tankFill = tankEl.querySelector('.gb-tank__fill'), tankNum = tankEl.querySelector('b');

  // ── shared instanced meshes ──
  const MAXW = 40;
  const wireOut = S.instanced(S.geo.box(1, 0.26, 0.5), S.mat(INK), MAXW);
  const wireCore = S.instanced(S.geo.box(1, 0.3, 0.26), S.mat('#ff8a1e'), MAXW);
  const joints = S.instanced(S.geo.cyl(0.25, 0.25, 0.32, 12), S.mat(INK), MAXW);
  const MAXR = 460;
  const roadM = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffffff'), MAXR, { colors: true });
  const sheen = S.instanced(S.geo.box(1, 1, 1), S.mat('#8d86ad'), 160);
  const plast = S.instanced(S.geo.box(0.92, 0.3, 0.92, 0.1), S.mat('#9fd8ff'), 160);
  const noTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.lineCap = 'round';
    g.save(); g.translate(64, 64); g.rotate(-0.7);
    g.fillStyle = '#ffcf33'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(-14, -40, 28, 62, 5); g.fill(); g.stroke();
    g.fillStyle = '#f2c48d'; g.beginPath(); g.moveTo(-14, 22); g.lineTo(14, 22); g.lineTo(0, 44); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.strokeStyle = '#e8112d'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(30, 30); g.lineTo(98, 98); g.stroke();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; mine.push(t); return t;
  })();
  const noGeo = new T.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2); mine.push(noGeo);
  const noMat = new T.MeshBasicMaterial({ map: noTex, transparent: true, depthWrite: false }); mine.push(noMat);
  const plastIcon = S.instanced(noGeo, noMat, 160);
  const postsM = S.instanced(S.geo.cyl(0.4, 0.46, 0.9, 12), S.mat('#cfd5df'), 6);
  const postCaps = S.instanced(S.geo.sphere(0.42, 10), S.mat('#eef1f6'), 6);
  const postRings = S.instanced(S.geo.cyl(0.52, 0.56, 0.16, 14), S.mat('#ffffff'), 6, { colors: true });
  const MAXC = 80;
  const critBody = S.instanced(S.geo.sphere(0.33, 14), S.mat('#ffffff'), MAXC, { colors: true });
  const critTuft = S.instanced(S.geo.cone(0.12, 0.34, 5), S.mat('#ff8a1e'), MAXC);
  const whites = S.instanced(S.geo.sphere(0.12, 8), S.mat('#ffffff', { basic: true }), MAXC * 2 + 16);
  const pupils = S.instanced(S.geo.sphere(0.07, 6), S.mat(INK, { basic: true }), MAXC * 2 + 16);
  const meterBlocks = S.instanced(S.geo.box(1.4, BH * 0.86, 1.4, 0.08), S.mat('#ffffff'), 64, { colors: true });
  const dashes = S.instanced(S.geo.box(0.36, 0.1, 0.12), S.mat('#ff5fa2', { basic: true }), 8);
  const pillow = S.box(0.62, 0.2, 0.42, { r: 0.09, color: '#ffffff' }); pillow.visible = false;

  // the PATH METER: a pedestal, a back board, the Listener's dashed line
  const meterParts = [S.box(2.1, 0.4, 2.1, { r: 0.16, color: '#2a2340', at: [METER[0], 0.2, METER[1]] })];
  meterParts.push(S.box(2.2, 6.6, 0.2, { r: 0.1, color: '#fff7e8', at: [METER[0], 3.3, METER[1] - 1.05] }));
  for (let k = 0; k < 5; k++) dashes.set(k, METER[0] - 0.9 + k * 0.45, 0.4 + 6 * BH, METER[1] + 0.9, 1, 1, 1);
  dashes.count(5); dashes.commit();
  const meterLabel = S.pin('PATH METER', V3(METER[0], 6.8, METER[1] - 1.0), { cls: 's25-pill gb-meter', anchor: 'bottom' });
  const lineLbl = S.pin('LINE', V3(METER[0] + 1.1, 0.4 + 6 * BH, METER[1] + 0.9), { cls: 's25-pill gb-line', anchor: 'left' });
  const numPin = S.pin('0', () => V3(METER[0], 0.55 + G.mshow * BH + 0.2, METER[1]), { cls: 's25-pill gb-num', anchor: 'bottom' });
  const statePin = S.pin('', V3(METER[0] + 0.1, 0, METER[1] + 1.8), { cls: 's25-pill gb-state', anchor: 'top', html: true });

  // the Listener (a radio with big soft ears, like a Makey Makey)
  const lis = (() => {
    const g = S.group({ at: [LIST[0], 0, LIST[1]] }); g.scale.setScalar(1.25);
    const body = S.group({ parent: g });
    const bodyMat = S.mat('#2ee6e6').clone(); mine.push(bodyMat);
    const shell = new T.Mesh(S.geo.box(1.8, 1.35, 1.0, 0.32), bodyMat); shell.position.y = 0.8; body.add(shell);
    const grille = S.cyl(0.4, 0.4, 0.14, { color: INK, parent: body, at: [0, 0.62, 0.5], seg: 18 }); grille.rotation.x = Math.PI / 2;
    const earL = S.group({ parent: body, at: [-0.7, 1.35, 0] }), earR = S.group({ parent: body, at: [0.7, 1.35, 0] });
    S.sphere(0.42, { color: '#ff8fb8', parent: earL, at: [0, 0.45, 0], seg: 12 }).scale.set(0.8, 1.35, 0.42);
    S.sphere(0.42, { color: '#ff8fb8', parent: earR, at: [0, 0.45, 0], seg: 12 }).scale.set(0.8, 1.35, 0.42);
    S.cyl(0.05, 0.05, 0.9, { color: INK, parent: body, at: [0.25, 1.75, -0.2], seg: 6 }).rotation.z = -0.35;
    S.sphere(0.13, { color: '#ffcf33', parent: body, at: [0.41, 2.18, -0.2], seg: 8 });
    return { g, body, bodyMat, earL, earR, state: 'sleep', glow: 0, cup: 0 };
  })();
  S.blob(lis.g, { r: 1.6 });
  const lisLabel = S.pin(det.label || 'LISTENER', V3(LIST[0] - 0.5, 0.05, LIST[1] + 1.4), { cls: 's25-pill gb-meter', anchor: 'top' });
  const lisZ = S.pin('<span>Z</span><span>z</span><span>z</span>', V3(LIST[0] + 0.9, 3.0, LIST[1]), { cls: 'gb-z', html: true, anchor: 'bottom-left' });
  const lisNote = S.pin('♪', V3(LIST[0] - 1.1, 3.3, LIST[1]), { cls: 'gb-note', anchor: 'bottom' }); lisNote.show(false);
  const lisSay = (() => {
    const el = document.createElement('div'); el.className = 's25-bubble gb-lis';
    el.innerHTML = '<span class="s25-bubble__who">LISTENER</span><span class="gb-say"></span>';
    const pn = S.pin(el, V3(LIST[0] - 0.6, 3.6, LIST[1]), { anchor: 'bottom-right' }); pn.show(false);
    let n = 0;
    return (html, ms = 3000) => { el.querySelector('.gb-say').innerHTML = html || ''; pn.show(!!html); const my = ++n; if (html) kit.after(ms, () => { if (my === n) pn.show(false); }); };
  })();

  // the toy pencil: thin nib, fat nib, eraser on the other end
  const pen = (() => {
    const root = S.group({ at: [0, 0, 0] });
    const tilt = S.group({ parent: root }); tilt.rotation.z = -0.42; tilt.rotation.x = 0.25; tilt.scale.setScalar(1.3);
    const flip = S.group({ parent: tilt, at: [0, 1.65, 0] });
    const body = S.group({ parent: flip });
    S.cyl(0.24, 0.24, 2.3, { color: '#ffcf33', parent: body, at: [0, 0, 0], seg: 6 });
    S.cyl(0.25, 0.25, 0.12, { color: '#e8a400', parent: body, at: [0, 0.6, 0], seg: 6 });
    const wood = S.cone(0.24, 0.62, { color: '#f2c48d', parent: body, at: [0, -1.46, 0], seg: 6 }); wood.rotation.x = Math.PI;
    const nib = S.group({ parent: body, at: [0, -1.65, 0] });
    S.cone(0.1, 0.26, { color: '#2a2638', parent: nib, at: [0, 0, 0], seg: 8 }).rotation.x = Math.PI;
    S.cyl(0.26, 0.26, 0.3, { color: '#c9ced9', parent: body, at: [0, 1.3, 0], seg: 10 });
    S.cyl(0.25, 0.25, 0.42, { color: '#ff8fb8', parent: body, at: [0, 1.66, 0], seg: 10 });
    const ring = S.group({ at: [0, 0.17, 0] });
    const rm = S.mat('#2ee6e6', { basic: true }).clone(); mine.push(rm);
    for (const [x, z, w, d] of [[0, -0.5, 1.06, 0.1], [0, 0.5, 1.06, 0.1], [-0.5, 0, 0.1, 1.06], [0.5, 0, 0.1, 1.06]]) S.box(w, 0.04, d, { parent: ring, at: [x, 0, z], mat: rm });
    return { root, tilt, flip, nib, wood, ring, rm, fl: { a: 0 }, dip: 0, x: 0, z: 0, tx: 0, tz: 0 };
  })();
  S.blob(pen.root, { r: 0.55 });

  // ── level 2: the test card (the child's own build), a probe, a small Makey Makey ──
  const CARD = { x0: -8.0, cm: 0.68, zThin: -1.1, zFat: 2.0, sx: -9.0 };
  const cardG = S.group(); cardG.visible = false;
  S.mat2d(17.2, 7.4, (g, w, h) => {
    const X = (x) => (x - (FX - 8.6)) / 17.2 * w, Z = (z) => (z - (FZ - 3.7)) / 7.4 * h;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9d3e6'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#2f2b3d'; g.fillRect(X(CARD.sx - 0.7), Z(CARD.zThin - 0.5), X(CARD.sx + 0.75) - X(CARD.sx - 0.7), Z(CARD.zFat + 0.5) - Z(CARD.zThin - 0.5));
    for (const [z, wd] of [[CARD.zThin, 7], [CARD.zFat, 30]]) {
      g.strokeStyle = '#3b3650'; g.lineWidth = wd; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(CARD.sx), Z(z));
      for (let k = 0; k <= 40; k++) g.lineTo(X(CARD.x0 + (k / 2) * CARD.cm), Z(z) + Math.sin(k * 1.7) * 1.4);
      g.stroke();
      g.strokeStyle = '#8a84a3'; g.lineWidth = 3;
      for (let c = 1; c <= 20; c++) { const x = X(CARD.x0 + c * CARD.cm); g.beginPath(); g.moveTo(x, Z(z) + 18 + wd / 2); g.lineTo(x, Z(z) + (c % 5 ? 30 : 40) + wd / 2); g.stroke(); }
    }
  }, { parent: cardG, at: [FX, 0.2, FZ], px: 40 });
  const probe = S.group({ parent: cardG });
  { const st = S.box(0.3, 2.8, 0.3, { r: 0.08, color: '#e9c98f', parent: probe, at: [0, 1.6, 0] }); st.rotation.z = 0.2; S.sphere(0.3, { color: '#e4e8f0', parent: probe, at: [0.15, 0.22, 0], seg: 10 }); }
  const board = S.group({ parent: cardG, at: [LIST[0], 0, LIST[1]] });
  S.box(2.6, 0.5, 2.8, { r: 0.2, color: '#e8112d', parent: board, at: [0, 0.25, 0] });
  const spaceMat = S.mat('#ffffff').clone(); mine.push(spaceMat);
  const spaceDisc = new T.Mesh(S.geo.cyl(0.5, 0.5, 0.16, 18), spaceMat); spaceDisc.position.set(0, 0.56, -0.5); board.add(spaceDisc);
  S.box(1.9, 0.12, 0.4, { color: '#c9ced9', parent: board, at: [0, 0.55, 0.75] });
  const cardPins = [];

  let ST = null, LS = null, LOOP = null;
  let run = 0, alive = true;
  const pz = () => G.P;

  function say(text, mood, ms) {
    sayEl.textContent = text || '';
    bubble.style.display = text ? '' : 'none';
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    if (mood) setMood(mood);
    if (text) hud.describe(text);
    const my = ++G.sayN;
    if (ms) kit.after(ms, () => { if (G.sayN === my) bubble.style.display = 'none'; });
  }
  function setMood(m, hold = 2.6) { ohm.setMood(m); G.mood = hold; }
  function staticSay(text, ms = 3500) {
    sSayEl.textContent = text || ''; sBubblePin.show(!!text);
    if (text) { const my = ++G.sSay; kit.after(ms, () => { if (G.sSay === my) sBubblePin.show(false); }); }
  }
  const pins = [];
  function addPin(content, target, o) { const pn = S.pin(content, target, o); pins.push(pn); return pn; }
  function chip(text, pos, ms = 2600) { const pn = S.pin(text, pos, { cls: 's25-pill gb-chip', anchor: 'bottom' }); kit.after(ms, () => pn.remove()); return pn; }

  // ── the floor state ──
  const cellXY = (i) => [i % COLS, Math.floor(i / COLS)];
  const cellW = (i) => { const [x, y] = cellXY(i); return V3(wx(x), 0.2, wz(y)); };
  function setFloor(rows, tank) {
    ST = newState(parseMap(rows, R), tank);
    afterInk(false);
    buildPostPins();
  }
  function afterInk(changed = true) {
    LS = loopStack(ST, R);
    G.roadsDirty = true;
    buildLoop();
    updateMeter();
    updateTank();
    if (changed) { G.crit = 'idle'; }
  }
  function updateTank() {
    const P = pz();
    const max = Math.max(1, (P && P.budgetMax) || ST.tank || 1);
    S.hud.set('graphite', ST ? ST.tank : 0);
    tankNum.textContent = ST ? String(ST.tank) : '0';
    tankFill.style.width = `${Math.max(0, Math.min(100, (ST ? ST.tank : 0) / max * 100))}%`;
  }
  function updateMeter() {
    if (!LS) return;
    const th = LS.thirds;
    numPin.set(LS.routes.length && LS.routes.some((r) => r.connected) ? fmt(th) : '0');
    let cls = 'is-open', html = 'No road yet';
    if (LS.connected) {
      if (heard(LS.stack, R)) { cls = 'is-ok'; html = 'Easy enough ✓'; }
      else { cls = 'is-hard'; html = 'Too hard <span aria-hidden="true">Zz</span>'; }
    } else if (LS.routes.some((r) => r.connected)) html = 'Open: one gap left';
    statePin.inner.className = `s25-pill gb-state ${cls}`;
    statePin.set(html, true);
    G.mjig = 1;
  }

  // posts + side labels
  function buildPostPins() {
    for (const pn of pins.splice(0)) pn.remove();
    const M = ST.map;
    const two = M.gaps.length > 1 || (M.gaps[0] && M.gaps[0].id !== 'main');
    for (const [ch, i] of Object.entries(M.posts)) {
      const label = two ? 'FOIL' : ch === 'K' ? 'KEY' : ch === 'E' ? 'EARTH' : 'FOIL';
      addPin(label, () => { const p = cellW(i); p.y = 0.05; p.z += 0.45; return p; }, { cls: 's25-pill gb-post' + (ch === 'E' || ch === 'e' ? ' is-earth' : ''), anchor: 'top' });
    }
    if (two) for (const g of M.gaps) {
      const a = cellW(g.a), b = cellW(g.b);
      addPin(g.id === 'key' ? 'KEY SIDE' : 'EARTH SIDE', V3((a.x + b.x) / 2, 0.3, Math.min(a.z, b.z) - 0.6), { cls: 's25-pill gb-side', anchor: 'bottom' });
    }
  }

  // the loop: KEY socket → wire → [roads] → wire → EARTH socket → through the Listener → back
  const LANE = { L: -1.1, R: COLS + 0.1, B: -1.2, F: ROWS + 0.2 };
  const SOCK = { x: (LIST[0] - FX) + (COLS - 1) / 2, k: (LIST[1] - FZ) + (ROWS - 1) / 2 - 0.55, e: (LIST[1] - FZ) + (ROWS - 1) / 2 + 0.55 };
  function buildLoop(custom) {
    const pts = [];
    const add = (gx, gy, kind) => { const p = { x: wx(gx), z: wz(gy), k: kind }; const l = pts[pts.length - 1]; if (!l || Math.abs(l.x - p.x) > 1e-6 || Math.abs(l.z - p.z) > 1e-6) pts.push(p); else l.k = kind; };
    if (custom) { for (const p of custom) pts.push(p); }
    else {
      const M = ST.map;
      if (!M.gaps.length) { LOOP = null; return; }
      const xy = (i) => cellXY(i);
      const lane = (p) => (M.dir[p] < 0 ? LANE.L : LANE.R);
      const toKey = (p) => { const [x, y] = xy(p), lx = lane(p); return [[x, y], [lx, y], [lx, LANE.B], [SOCK.x, LANE.B], [SOCK.x, SOCK.k]]; };
      const toEarth = (p) => { const [x, y] = xy(p), lx = lane(p); return [[x, y], [lx, y], [lx, LANE.F], [SOCK.x, LANE.F], [SOCK.x, SOCK.e]]; };
      // start inside the Listener, between the sockets
      add(SOCK.x, SOCK.k, 'skip');
      for (const [x, y] of toKey(M.gaps[0].a).reverse().slice(1)) add(x, y, 'wire');
      M.gaps.forEach((g, gi) => {
        const r = LS.routes[gi];
        if (r && r.connected) { for (const i of r.route) { const [x, y] = xy(i); add(x, y, 'road'); } const [bx, by] = xy(g.b); add(bx, by, 'road'); }
        else { const [bx, by] = xy(g.b); add(bx, by, 'skip'); }
        const nx = M.gaps[gi + 1];
        if (nx) {
          const [x0, y0] = xy(g.b), [x1, y1] = xy(nx.a), l0 = lane(g.b), l1 = lane(nx.a);
          add(l0, y0, 'wire');
          if (l0 === l1) add(l1, y1, 'wire'); else { const my = (y0 + y1) / 2; add(l0, my, 'wire'); add(l1, my, 'wire'); add(l1, y1, 'wire'); }
          add(x1, y1, 'wire');
        }
      });
      for (const [x, y] of toEarth(M.gaps[M.gaps.length - 1].b).slice(1)) add(x, y, 'wire');
      add(SOCK.x, SOCK.k, 'skip');
    }
    // segment kinds belong to the segment ending at each point
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
    const L = cum[cum.length - 1] || 1;
    const at = (sv) => {
      sv = ((sv % L) + L) % L;
      let k = 1; while (k < cum.length - 1 && cum[k] < sv) k++;
      const u = (sv - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1);
      return [pts[k - 1].x + (pts[k].x - pts[k - 1].x) * u, pts[k - 1].z + (pts[k].z - pts[k - 1].z) * u, pts[k].k, k];
    };
    const n = Math.min(MAXC, Math.max(10, Math.round(L / DOT_SP)));
    const prevOff = LOOP ? LOOP.off : 0;
    LOOP = { pts, cum, L, at, off: prevOff % L, dotS: Array.from({ length: n }, (_, k) => (k + 0.5) * (L / n)) };
  }

  // ── flow ──
  async function start() {
    const my = ++run;
    G.phase = 'cards';
    hud.level(0, 0);
    if (isRemix) return remixStart(my);
    if (G.level === 1 && G.pz === 0 && !G.toyDone && levels[0].puzzles[0] && levels[0].puzzles[0].type === 'toy') return toy();
    levelStart(my);
  }
  function toy() {
    const def = levels[0].puzzles[0];
    clearPuzzle();
    G.toy = true; G.toyT = 0; G.toyPresses = 0; G.toyEnding = false;
    const P = G.P = newP(def);
    setFloor(def.map, def.budget || 99);
    P.budgetMax = def.budget || 99; updateTank();
    G.tool = 'thin'; setTool('thin', true);
    placeCursor(ST.map.gaps[0] ? ST.map.gaps[0].a : 0);
    G.phase = 'toy';
    hud.title(`${qTitle} · free play`);
    topEl.innerHTML = topText(P);
    say(def.say || 'A toy floor! Draw anywhere.', 'happy');
    S.rail.glow('right', true);
    railFor();
    meetListener();
  }
  async function endToy() {
    const my = run;
    G.toyEnding = true; G.toy = false; G.toyDone = true; G.phase = 'cards';
    S.rail.glow('right', false);
    // playtest 2: one card, not two back to back ("Now open the doors!" is merged into the Level 1 card)
    G.pz = 1;
    levelStart(my, ['Now open the doors! Each door opens when the Listener hears the loop.', { text: 'Thin costs 1 graphite. Fat costs 3.', small: true }]);
  }
  async function levelStart(my, lead) {
    const lv = levels[G.level - 1];
    hud.level(G.level, levels.length);
    hud.title(`${qTitle} · ${lv.name}`);
    G.phase = 'cards';
    G.lv = { first: 0, slots: 0, fails: 0, twice: 0 };
    clearPuzzle();
    const extra = [];
    if (lv.puzzles.some((p) => p.type === 'probe')) {
      if (C.model && C.model.likeNotLike) extra.push({ text: C.model.likeNotLike, small: true });
      extra.push({ text: 'Makey Makey power is tiny, like 3 AA batteries: not enough to hurt you.', small: true });
    }
    if (G.level === 3) extra.push({ text: 'FAT costs 3, THIN costs 1. The eraser puts graphite back.', small: true });
    await S.card({ kind: 'levelIntro', kicker: `LEVEL ${G.level} OF ${levels.length}`, title: lv.name, lines: [...(lead || []), lv.newIdea || '', ...extra], keys: [{ key: 'space', label: lead ? 'LET\'S GO' : 'PLAY', primary: true }] });
    if (my !== run) return;
    if (G.pz === 0 && lv.puzzles[0] && lv.puzzles[0].type === 'toy') G.pz = 1;
    startPuzzle();
  }
  function newP(def) {
    return { def, type: def.type, tests: 0, fails: 0, tested: false, choice: 0, tiles: null, locked: false, misses: 0, script: def.guided && Array.isArray(def.script) ? 0 : -1, solved: false, budgetMax: def.budget || 0 };
  }
  function clearPuzzle() {
    hideHelp(); hideTiles(); hideData();
    for (const pn of cardPins.splice(0)) pn.remove();
    cardG.visible = false; lis.g.visible = true; G.inCard = false;
    pillow.visible = false;
    G.P = null; G.glow = null;
  }
  function startPuzzle() {
    const lv = levels[G.level - 1];
    const def = lv.puzzles[G.pz];
    if (!def) return levelEnd();
    clearPuzzle();
    const P = G.P = newP(def);
    G.rung = 0; G.rungAt = -99; G.idle = 0; G.pend = null;
    G.crit = 'idle';
    const t = def.type;
    if (def.map) setFloor(def.map, def.budget || 0);
    else if (!ST) setFloor(levels[0].puzzles[0].map || FALLBACK.levels[0].puzzles[0].map, 0);
    tankEl.style.display = def.map && t === 'draw' ? '' : 'none';
    if (t === 'draw') {
      if (def.tool) G.tool = def.tool; else G.tool = (def.tools || ['thin'])[0];
      setTool(G.tool, true);
      placeCursor(ST.map.gaps[0].a);
      G.phase = 'draw';
      if (lv.puzzles.indexOf(def) >= 0 && def.scored !== false) G.lv.slots++;
      if (P.script >= 0) { say(def.script[0].say, 'happy'); kit.after(2600, () => { if (pz() === P && scriptWait() === 'next') scriptEvent('next'); }); }
      else say(def.say || drawSay(def), 'happy');
    } else if (t === 'predict' || t === 'fair' || t === 'claim' || t === 'surprise') {
      G.phase = 'choose';
      const labels = t === 'fair' ? (def.pairs || []).map((p) => `<b class="gb-pair">PAIR ${esc(p.id)}</b><span>${esc(p.left)}</span><i>vs</i><span>${esc(p.right)}</span>`) : (def.choices || []).map(esc);
      showTiles(P, labels, { ask: def.ask, html: true, big: (def.choices || []).every((c) => c.length < 5), answer: def.answer, pair: t === 'fair', cols: t === 'fair' ? 3 : (def.choices || []).length > 2 && (def.choices || []).some((c) => c.length > 22) ? 1 : (def.choices || []).length });
      say(t === 'predict' ? 'Predict first. Then the test decides.' : t === 'fair' ? 'Count what changes in each pair.' : t === 'claim' ? 'Read the data first.' : 'What would Ohm do?', 'puzzled');
      if (t === 'claim' && def.chart) showData({ claim: def.chart });
      if (!def.map) showCardView();
      if (t === 'predict' && def.map) { placeCursor(ST.map.gaps[0].a); pen.root.visible = false; }
      else if (!def.map) pen.root.visible = false;
    } else if (t === 'swap') {
      G.phase = 'choose';
      pen.root.visible = false;
      const q = def.predict || { ask: 'Will the Listener hear it on the KEY side?', choices: ['Yes', 'No'], answer: 1 };
      showTiles(P, q.choices.map(esc), { ask: q.ask, big: true, answer: q.answer, html: true });
      say('Same road. Now Ohm moves it to the KEY side. Predict!', 'puzzled');
    } else if (t === 'probe') {
      probeStart(P);
    }
    topEl.innerHTML = topText(P);
    railFor(); guideGlow();
    twist(P);
  }
  function drawSay(def) {
    if (def.finale) return 'Static\'s line will not open the far door. Fix it with the graphite you have.';
    if (def.spicy) return def.say || 'Spicy! An H pencil draws light lines.';
    if (ST.map.gaps.length > 1) return 'Two gaps, one loop. The meter adds them up.';
    return 'Draw a road the Listener can hear. Watch the meter and the tank.';
  }
  function topText(P) {
    const k = (n) => `<span class="s25-key">${n}</span>`;
    if (!P) return '';
    if (G.phase === 'maker') return `<b>LINE LAB</b> ${k('↑')}${k('↓')}${k('←')}${k('→')} move, ${k('SPACE')} stamp, ${k('CLICK')} tank.`;
    if (G.phase === 'tank') return `<b>TANK</b> ${k('←')}${k('→')} set it, ${k('CLICK')} check, ${k('↑')} back.`;
    const t = P.type;
    if (G.toy) return `<b>FREE PLAY</b> Arrows draw. ${k('SPACE')} tool. ${k('CLICK')} test.`;
    if (P.def.guided) return `<b>DRAW A ROAD</b> ${k('→')} draws. ${k('CLICK')} tests.`;
    if (t === 'draw' || (t === 'swap' && G.phase === 'draw')) return G.level <= 3 && G.pz === 0 && !G.remixPlaying
      ? `<b>BUDGET</b> ${k('→')} draws, ${k('SPACE')} tool, ${k('CLICK')} test.`
      : `<b>${P.def.finale ? 'STATIC\'S LINE' : G.remixPlaying ? 'FRIEND\'S FLOOR' : 'DRAW'}</b> Arrows draw, ${k('SPACE')} tool, ${k('CLICK')} test.`;
    if (t === 'probe') return G.phase === 'choose' ? `<b>MIDDLE?</b> ${k('←')}${k('→')} choose, ${k('SPACE')} pick.` : `<b>TEST CARD</b> ${k('←')}${k('→')} probe, ${k('CLICK')} mark.`;
    if (G.phase === 'choose') return `<b>${t === 'fair' ? 'FAIR TEST?' : t === 'claim' ? 'DATA' : t === 'surprise' ? 'SURPRISE' : 'PREDICT'}</b> ${k('←')}${k('→')} choose, ${k('SPACE')} pick.`;
    return '<b>WATCH</b> The test decides.';
  }
  function railFor() {
    const P = pz();
    const drawing = G.phase === 'draw' || G.phase === 'toy' || G.phase === 'maker';
    const guided = P && P.def.guided;
    S.rail.off('up', !(drawing && !guided) && G.phase !== 'tank');
    S.rail.off('down', !(drawing && !guided));
    S.rail.off('left', !((drawing && !guided) || G.phase === 'choose' || G.phase === 'probe' || G.phase === 'tank'));
    S.rail.off('right', !(drawing || G.phase === 'choose' || G.phase === 'probe' || G.phase === 'tank'));
    S.rail.off('space', !((drawing && !guided) || G.phase === 'choose'));
    S.rail.off('click', !(drawing || G.phase === 'probe' || G.phase === 'choose' || G.phase === 'tank'));
  }
  function guideGlow() {
    for (const k of ['left', 'right', 'up', 'down', 'space', 'click']) S.rail.glow(k, false);
    const P = pz(); if (!P) return;
    if (G.toy) { S.rail.glow('right', true); return; }
    const w = scriptWait();
    if (w === 'connected' || w === 'next') S.rail.glow('right', true);
    if (w === 'test') S.rail.glow('click', true);
    if (G.phase === 'choose') S.rail.glow('space', true);
    if (P.type === 'draw' && !P.def.guided && LS && LS.connected && heard(LS.stack, R) && !G.testing) S.rail.glow('click', true);
  }
  function meetListener() {
    if (G.metL) return; G.metL = true;
    lisSay(`${esc(det.says || 'I hear a lot.')}<small>like ${esc(det.like || 'a Makey Makey')}</small>`, 5200);
  }
  function scriptWait() { const P = pz(); return P && P.script >= 0 && P.def.script[P.script] ? P.def.script[P.script].wait : null; }
  function scriptEvent(evt) {
    const P = pz();
    if (!P || P.script < 0 || scriptWait() !== evt) return;
    P.script++;
    const st = P.def.script[P.script];
    if (st) say(st.say, 'happy'); else P.script = -1;
    guideGlow();
  }

  // a cosmetic twist at the start of each burst (spec §5)
  function twist(P) {
    if (G.remixPlaying || isRemix || G.toy) return;
    const d = P.def, t = P.type;
    const shout = (w, c) => S.shout(w, V3(FX, 3.5, FZ), { color: c, size: 50 });
    if (d.finale) { shout('STATIC\'S LINE!', '#9a47ff'); staticSay('Kssh! I drew it ALL the way. Still waiting…', 3800); return; }
    if (d.spicy) { shout('SPICY!', '#ff5fa2'); return; }
    if (d.routes) { shout('PLASTIC!', '#2ee6e6'); return; }
    if (t === 'swap') { shout('SWAP!', '#ffcf33'); return; }
    if (t === 'draw' && ST.map.gaps.length > 1) { shout('TWO GAPS!', '#ffe14d'); return; }
    if (t === 'draw' && G.level === 3 && G.pz === 1) { shout('LONG GAP!', '#ff8a1e'); return; }
    if (t === 'draw' && G.level === 3 && G.pz === 0) { shout('BUDGET!', '#8ec640'); S.hud.flash('graphite'); tankEl.classList.remove('is-dry'); void tankEl.offsetWidth; tankEl.classList.add('is-dry'); return; }
    if (t === 'surprise') { shout('ODD RESULT!', '#ff5fa2'); staticSay('One crew got 3 cm. Weird!', 3000); return; }
    if (RM) return;
    ohm.hop(1.0); sfx.chord([67, 72], 0.2, 'triangle', 0.1); G.blinkAll = 0.25;
  }

  // ── tools + the pencil ──
  function toolList() { const P = pz(); return (P && P.def.tools) || ['thin', 'fat', 'eraser']; }
  function setTool(t, quiet) {
    G.tool = t;
    if (toolBtn) {
      const gl = toolBtn.querySelector('.s25-tool__glyph'), lb = toolBtn.querySelector('.s25-tool__label');
      if (gl) { gl.innerHTML = TOOL_SVG[t] || ''; gl.classList.remove('is-word'); }
      if (lb) lb.textContent = (R.tools[t] && R.tools[t].label ? R.tools[t].label.split(' ')[0] : t.toUpperCase());
      toolBtn.setAttribute('aria-label', `TOOL: ${t} (SPACE)`);
    }
    pen.rm.color.set(t === 'eraser' ? '#ff5fa2' : t === 'fat' ? '#9a47ff' : t === 'light' ? '#b6a6ff' : '#2ee6e6');
    kit.tween(pen.fl, { a: t === 'eraser' ? Math.PI : 0 }, RM || quiet ? 10 : 320, 'back');
    const ns = t === 'fat' ? 2.6 : 1;
    pen.nib.scale.set(ns, t === 'fat' ? 1.3 : 1, ns); pen.wood.scale.set(t === 'fat' ? 1.25 : 1, 1, t === 'fat' ? 1.25 : 1);
    if (!quiet) { sfx.note(t === 'eraser' ? 60 : t === 'fat' ? 55 : 67, 0.1, 'triangle', 0.14); chip(t === 'eraser' ? 'ERASER' : `${t.toUpperCase()} NIB`, V3(pen.x, 2.6, pen.z), 1400); }
  }
  function placeCursor(i) { const [x, y] = cellXY(i); G.cur = { x, y }; pen.tx = wx(x); pen.tz = wz(y); pen.x = pen.tx; pen.z = pen.tz; pen.root.visible = true; }
  function moveCursor(dx, dy, ink) {
    const nx = G.cur.x + dx, ny = G.cur.y + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) { sfx.tick(); pen.dip = 0.6; return; }
    G.cur = { x: nx, y: ny }; pen.tx = wx(nx); pen.tz = wz(ny);
    if (G.toy) G.toyPresses++;
    if (ink) applyTool(nx, ny);
    else sfx.note(60 + ny, 0.05, 'triangle', 0.1);
  }
  function applyTool(x, y) {
    const r = inkAt(ST, x, y, G.tool, R);
    const pos = V3(wx(x), 0.4, wz(y));
    switch (r.result) {
      case 'ink': case 'upgrade': {
        ST = r.state; pen.dip = 1;
        const fat = G.tool === 'fat';
        sfx.noise(fat ? 0.16 : 0.08, { filter: fat ? 1500 : 3800, gain: fat ? 0.1 : 0.07 }); sfx.note((fat ? 52 : 64) + (8 - y), 0.07, 'triangle', 0.1);
        hud.caption(fat ? (caps.fat || 'scrrrtch, a fat line') : (caps.draw || 'scritch, graphite on the floor'), 800);
        S.burst(pos, { count: fat ? 8 : 5, colors: ['#3b3650', '#6d678a', '#ffffff'], speed: 2, up: 2, size: 0.12, life: 0.45 });
        G.peek = 1.2; G.peekAt = pos;
        afterInk(); onInkEvents();
        break;
      }
      case 'erase':
        ST = r.state; pen.dip = 1;
        sfx.noise(0.14, { filter: 900, gain: 0.07 }); hud.caption(caps.erase || 'rub-rub, the eraser', 800);
        S.burst(pos, { count: 6, colors: ['#ff8fb8', '#ffd0e4'], speed: 1.6, up: 1.6, size: 0.12, life: 0.4 });
        afterInk(); onInkEvents();
        break;
      case 'dry':
        pen.dip = 0.5; sfx.sweep(1900, 2600, 0.12, 'square', 0.05); sfx.sweep(2600, 1900, 0.1, 'square', 0.04, 0.12);
        hud.caption(caps.dry || 'squeak, the pencil is dry', 1200);
        say(lines.dry, 'worried', 3500);
        S.burst(V3(OHM[0] + 0.4, 2.6, OHM[2] + 0.4), { count: 10, colors: ['#f2c48d', '#ffcf33', '#c98a3a'], speed: 2.2, up: 3, size: 0.16, life: 0.8 });
        tankEl.classList.remove('is-dry'); void tankEl.offsetWidth; tankEl.classList.add('is-dry'); S.hud.flash('graphite');
        break;
      case 'plastic':
        pen.dip = 0.7; sfx.note(48, 0.12, 'square', 0.06); G.plasticFlash = { i: y * COLS + x, t: 0.6 };
        if (!pz().plasticSaid) { pz().plasticSaid = true; say(lines.plastic, 'puzzled', 3500); } else chip('plastic!', pos, 1200);
        break;
      default:
        sfx.note(60 + (8 - y), 0.05, 'triangle', 0.09);
    }
  }
  function onInkEvents() {
    const P = pz();
    G.idle = 0;
    if (G.pend) { G.pend = null; }
    if (P && LS.connected) scriptEvent('connected');
    guideGlow();
  }

  // ── TEST ──
  async function runTest(o = {}) {
    const P = pz(); if (!P || G.testing) return null;
    const my = run;
    G.testing = true;
    const back = G.phase;
    G.phase = 'test';
    topEl.innerHTML = topText(P); railFor();
    const L = loopStack(ST, R);
    const sig = ST.cells.join(',');
    const second = !o.auto && G.pend && G.pend.sig === sig;
    const counts = !o.auto && !P.tested && P.type === 'draw' && !P.def.spicy && !G.toy && !G.remixPlaying;
    if (!o.auto) P.tested = true;
    P.tests++;
    hideHelp();
    sfx.note(84, 0.04, 'square', 0.08); hud.caption(caps.test || 'click, testing the loop', 900);
    ohm.squash(0.3); setMood('surprised', 2);
    lis.cup = 1;
    const sp = L.connected ? critterSpeed(L.stack, R) : 'open';
    G.crit = sp; G.critT = 0; G.lastSpeed = sp;
    dotsPill(sp);
    scriptEvent('test');
    await kit.after(1500);
    if (my !== run || !alive || P !== pz()) { G.testing = false; return null; }
    const ok = L.connected && heard(L.stack, R);
    if (counts && ok) { G.firstTests++; if (G.lv) G.lv.first++; }
    if (second) {
      G.twice++; if (G.lv) G.lv.twice++; S.hud.set('twice', G.twice); S.hud.flash('twice');
      S.shout('TESTED TWICE!', V3(FX, 3.2, FZ), { color: '#2ee6e6', size: 44 });
      kit.after(1600, () => { if (pz() === P) say(lines.secondTest, 'proud', 3500); });
    }
    if (ok) {
      G.pend = null;
      lis.state = 'awake'; sfx.chord([72, 76, 79], 0.35, 'triangle', 0.12);
      S.burst(V3(LIST[0], 3, LIST[1]), { count: 26, colors: ['#ffe14d', '#2ee6e6', '#ff5fa2', '#8ec640'] }); S.hitPause(80); S.bump(3);
      S.shout('HEARD!', V3(LIST[0] - 1, 3.6, LIST[1]), { color: '#8ec640', size: 54 });
      hud.caption(caps[sp] || (sp === 'fast' ? 'bright hum: fast critters' : 'soft hum: slow critters'), 1600);
      if (!second) say(lines.heard, 'proud', 3000);
    } else {
      P.fails++; if (G.lv) G.lv.fails++;
      G.pend = { sig };
      if (L.connected) tooHardBeat(L); else openBeat(L);
      if (P.fails >= 2 && G.rung === 0 && !P.def.guided && P.type === 'draw') { G.rung = 1; G.rungAt = kit.time; staticPoint(); }
    }
    G.testing = false;
    if (G.phase === 'test') G.phase = back === 'test' ? 'draw' : back;
    topEl.innerHTML = topText(P); railFor(); guideGlow();
    if (ok && !o.noAdvance && !G.toy) solved(P);
    return { ok, L };
  }
  function dotsPill(sp) {
    const txt = { fast: 'FAST', slow: 'SLOW', crawl: 'TOO SLOW', open: 'OPEN' }[sp] || '';
    if (!G.dotsPin) G.dotsPin = S.pin('', V3(LIST[0] - 3.4, 0.1, LIST[1] + 5.8), { cls: 's25-pill gb-dots', anchor: 'top', html: true });
    G.dotsPin.inner.className = `s25-pill gb-dots is-${sp}`;
    G.dotsPin.set(`<i>${sp === 'fast' ? '»»' : sp === 'slow' ? '›' : sp === 'crawl' ? '·' : '×'}</i> ${txt}`, true);
    G.dotsPin.show(true);
  }
  function tooHardBeat(L) {
    lis.state = 'sleep';
    sfx.note(52, 0.4, 'sine', 0.05); sfx.sweep(260, 160, 0.7, 'sine', 0.06, 0.4);
    hud.caption(caps.crawl || 'tiny hum, and a snore', 1800);
    lisSay('Hm? Did somebody say something?', 2600);
    kit.after(2000, () => { if (G.crit === 'crawl') S.shout('ZZZ…', V3(LIST[0] + 1, 3.6, LIST[1]), { color: '#b6a6ff', size: 40 }); });
    kit.after(2700, () => { if (G.crit === 'crawl') { staticSay('tap tap… *checks tiny watch*', 2600); stat.hop(0.5); } });
    // the model: the longest thin run glows, Ohm names length or width
    const runs = [];
    for (const r of L.routes) { let cur = []; for (const i of r.route) { if (ST.cells[i] !== 'fat') cur.push(i); else { if (cur.length) runs.push(cur); cur = []; } } if (cur.length) runs.push(cur); }
    runs.sort((a, b) => b.length - a.length);
    G.glow = new Set(runs[0] || []); G.glowT = 3.2;
    const len = L.routes.reduce((n, r) => n + r.route.length, 0);
    kit.after(1400, () => { say(`${lines.tooHard} ${len >= 8 ? 'That road is long and thin.' : 'Thin squares add a whole block each.'}`, 'thinking', 6000); });
    S.shout('TOO HARD', V3(METER[0], 4.6, METER[1]), { color: '#ff5fa2', size: 40 });
  }
  function openBeat() {
    lis.state = 'sleep';
    sfx.sweep(500, 300, 0.25, 'triangle', 0.08);
    say(lines.open, 'worried', 4000);
    S.shout('OPEN!', V3(FX, 3, FZ), { color: '#ff5fa2', size: 46 });
  }

  async function solved(P) {
    if (P.solved) return;
    P.solved = true;
    const my = run;
    G.phase = 'cards';
    hideHelp();
    G.doors++; S.hud.set('doors', G.doors); S.hud.flash('doors');
    const di = P.def.finale ? NDOOR : (G.doors - 1) % NDOOR;
    if (P.def.finale) return finaleWin(P);
    if (!G.remixPlaying) kit.tween(doorOpen, { [di]: 1 }, 600, 'back');
    sfx.drum('kick', 0.5); hud.caption(caps.door || 'clunk, a door opens', 1200);
    S.burst(V3(DOOR_X(di), 3, DOOR_Z + 0.6), { count: 18, colors: ['#8ec640', '#ffe14d', '#ffffff'] });
    await kit.after(1300);
    if (my !== run) return;
    if (G.remixPlaying) return remixSolved();
    G.crit = 'idle'; lis.state = 'sleep';
    nextAfter(P);
  }
  async function nextAfter(P, extraLine) {
    const my = run;
    const lv = levels[G.level - 1];
    G.phase = 'cards';
    const L = [P.def.after || ''];
    if (extraLine) L.push({ text: extraLine, small: true });
    if (P.guessText) L.push({ text: P.guessText, small: true });
    await S.card({ kind: 'after', kicker: `PUZZLE ${Math.max(1, lv.puzzles.filter((p) => p.type !== 'toy').indexOf(lv.puzzles[G.pz]) + 1)} OF ${lv.puzzles.filter((p) => p.type !== 'toy').length}`, title: kit.praise(), lines: L, keys: [{ key: 'space', label: 'NEXT', primary: true }] });
    if (my !== run) return;
    G.pz++;
    if (G.pz < lv.puzzles.length && !(lv.puzzles[G.pz].spicy)) return startPuzzle();
    levelEnd();
  }
  async function levelEnd() {
    const my = run;
    const lv = levels[G.level - 1];
    ctx.progress(G.level / levels.length, `level ${G.level} done`);
    if (G.level >= levels.length) return finish();
    const s = G.lv || { first: 0, slots: 0, fails: 0, twice: 0 };
    const stars = 1 + (s.first >= s.slots ? 1 : 0) + (s.fails === 0 || s.twice > 0 ? 1 : 0);
    sfx.win();
    clearPuzzle();
    await S.card({ kind: 'levelDone', kicker: `LEVEL ${G.level} DONE`, title: lv.name, stars: [stars, 3],
      lines: [lv.newIdea || '', { text: `${s.slots ? `Heard on the first TEST: ${s.first} of ${s.slots}. ` : ''}Tested twice: ${s.twice}.`, small: true }],
      keys: [{ key: 'space', label: 'NEXT LEVEL', primary: true }] });
    if (my !== run) return;
    G.level++; G.pz = 0;
    levelStart(my);
  }
  async function finaleWin(P) {
    const my = run;
    sfx.chord([72, 76, 79, 84], 0.8, 'triangle', 0.12);
    hud.caption('ding-dong, the far door chimes', 1800);
    kit.tween(G, { farOpen: 1 }, 900, 'back');
    S.burst(V3(FAR.x, 4, DOOR_Z + 0.8), { count: 40, colors: ['#ffe14d', '#ff5fa2', '#2ee6e6', '#8ec640', '#9a47ff'] }); S.bump(4); S.hitPause(90);
    S.shout('THE FAR DOOR!', V3(FAR.x - 3, 5, DOOR_Z + 1), { color: '#ffe14d', size: 52 });
    staticSay('Brrring! My watch! FINALLY!', 3000);
    G.statSpin = 1.6;
    await kit.after(1600);
    if (my !== run) return;
    await kit.tween(stat.obj.position, { z: DOOR_Z - 0.6, x: FAR.x }, 900, 'inOut');
    stat.obj.visible = false; sBubblePin.show(false);
    G.lastAfter = P.def.after || '';
    finish();
  }
  async function finish() {
    const my = run;
    const stars = starsFor(G.firstTests, G.twice, C);
    G.phase = 'done';
    ctx.progress(1, 'the far door is open');
    if (!G.completed) {
      G.completed = true;
      ctx.complete({ stars, data: { firstTest: G.firstTests, testedTwice: G.twice, middles: G.middles, surprises: G.surprises, cardsRight: G.cardsRight } });
    }
    setMood('proud', 10);
    const spicy = levels[levels.length - 1].puzzles.find((p) => p.spicy);
    const k = await S.card({ kind: 'finish', kicker: 'THE LONG PENCIL LINE', title: 'The far door is open!', stars: [stars, 3],
      lines: [G.lastAfter || 'Long and thin is a hard road. Nothing ran out.',
        { text: stars < 3 ? (stars < 2 ? 'Next star: more loops heard on the first TEST.' : 'Third star: test a surprise a second time, like Ohm.') : 'Every star! Predict, test, test again.', small: true }],
      keys: (spicy ? [{ key: 'space', label: 'SPICY: H PENCIL', primary: true }] : []).concat([{ key: 'down', label: 'PLAY AGAIN', primary: !spicy }]) });
    if (my !== run || !alive) return;
    if (k === 'space' && spicy) { G.pz = levels[levels.length - 1].puzzles.indexOf(spicy); G.level = levels.length; G.spicyRun = true; return startPuzzle(); }
    restart();
  }
  function restart() {
    G.level = 1; G.pz = 0; G.doors = 0; G.twice = 0; G.firstTests = 0; G.pend = null; G.farOpen = 0; G.spicyRun = false;
    doorOpen.fill(0); stat.obj.visible = true; stat.obj.position.set(...STATIC_HOME);
    S.hud.set('doors', 0); S.hud.set('twice', 0);
    G.toyDone = true;
    start();
  }

  // ── choices (predict, fair, claim, surprise, swap predict, middle) ──
  let tilesWrap = null;
  function showTiles(P, labels, o = {}) {
    hideTiles();
    tilesWrap = document.createElement('div'); tilesWrap.className = 'gb-choices';
    tilesWrap.style.gridTemplateColumns = `repeat(${o.cols || labels.length}, auto)`;
    if (o.ask) { const a = document.createElement('div'); a.className = 's25-pill gb-ask'; a.textContent = o.ask; tilesWrap.appendChild(a); }
    labels.forEach((l, i) => {
      const d = document.createElement('div'); d.className = 'gb-choice' + (o.big ? ' is-big' : '') + (o.pair ? ' is-pair' : '');
      d.innerHTML = o.html ? l : esc(l); d.dataset.tile = i;
      tilesWrap.appendChild(d);
    });
    S.view.appendChild(tilesWrap);
    P.tiles = { n: labels.length, answer: o.answer, kind: o.kind || P.type, x: new Set() };
    P.choice = 0; P.locked = false;
    updateTiles();
  }
  function hideTiles() { if (tilesWrap) { tilesWrap.remove(); tilesWrap = null; } }
  function updateTiles() {
    const P = pz(); if (!tilesWrap || !P || !P.tiles) return;
    for (const d of tilesWrap.querySelectorAll('.gb-choice')) {
      const i = Number(d.dataset.tile);
      d.classList.toggle('is-sel', i === P.choice);
      d.classList.toggle('is-x', P.tiles.x.has(i));
    }
  }
  async function choosePick() {
    const P = pz(); if (!P || !P.tiles || P.locked) return;
    const my = run;
    const right = P.choice === P.tiles.answer;
    const kind = P.tiles.kind;
    if (kind === 'middle') return middlePick(P, right);
    P.locked = true; sfx.blip();
    if (P.type === 'predict' || P.type === 'swap') {
      const q = P.type === 'swap' ? (P.def.predict || {}) : P.def;
      const guess = (q.choices || [])[P.choice];
      hideTiles();
      if (!right) G.surprises++;
      say(`You said: “${guess}.” Now the test decides.`, 'surprised');
      P.guessText = `You said: ${guess}. The test said: ${(q.choices || [])[q.answer]}.`;
      await kit.after(700);
      if (my !== run) return;
      if (P.type === 'swap') return swapRun(P, right);
      // the model: run the loop as it is
      if (P.def.map) { const r = await runTest({ auto: true, noAdvance: true }); if (!r || my !== run) return; }
      say(right ? lines.predictRight : lines.predictSurprise, right ? 'proud' : 'surprised', 4000);
      S.shout(right ? 'YOU CALLED IT!' : 'SURPRISE!', V3(FX, 3.4, FZ), { color: right ? '#8ec640' : '#ff5fa2', size: 48 });
      await kit.after(2600);
      if (my !== run) return;
      G.pend = null;
      return nextAfter(P);
    }
    // scored cards: fair / claim / surprise
    if (right) {
      if (!P.misses) G.cardsRight++;
      sfx.good(); S.shout(P.type === 'fair' ? 'FAIR!' : 'YES!', V3(FX, 3.4, FZ), { color: '#8ec640', size: 52 });
      S.burst(V3(FX, 2, FZ + 2), { count: 20, colors: ['#8ec640', '#ffe14d', '#ffffff'] });
      say(P.def.after || lines.predictRight, 'proud', 5000);
      hideTiles();
      await kit.after(1600);
      if (my !== run) return;
      return nextAfter(P);
    }
    P.misses++; P.locked = false;
    sfx.sweep(400, 250, 0.2, 'triangle', 0.08);
    P.tiles.x.add(P.choice);
    if (P.type === 'fair') say(lines.unfair, 'worried', 5000);
    else say((C.hints && C.hints.claim) || 'What did the data show? Did anything run out?', 'puzzled', 5000);
    staticSay('Hmm! Look again.', 1800);
    P.choice = [...Array(P.tiles.n).keys()].find((i) => !P.tiles.x.has(i)) ?? 0;
    updateTiles();
  }
  async function swapRun(P, right) {
    const my = run;
    G.phase = 'anim'; topEl.innerHTML = topText(P); railFor();
    // run it where it is first (the EARTH side), then Ohm carries the same road to the KEY side
    say('Ohm lifts the road and carries it round the loop…', 'happy');
    const before = loopStack(ST, R).thirds;
    G.lift = { k: 0 }; G.liftCells = ST.cells.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
    await kit.tween(G.lift, { k: 1 }, RM ? 10 : 1000, 'inOut');
    if (my !== run) return;
    setFloor(swapMap(P.def.map), P.def.budget || 12);
    G.lift = null;
    ohm.hop(1.1); S.shout('KEY SIDE!', V3(FX, 3.2, FZ - 1.5), { color: '#ffcf33', size: 46 });
    await kit.after(500);
    if (my !== run) return;
    G.phase = 'draw';
    const r = await runTest({ auto: true, noAdvance: true });
    if (!r || my !== run) return;
    say(`${lines.sameSide} ${r.L.thirds === before ? '' : ''}Now fix it with the tank.`, right ? 'proud' : 'surprised', 7000);
    S.shout('SAME RESULT!', V3(FX, 3.4, FZ), { color: '#2ee6e6', size: 46 });
    G.tool = 'fat'; setTool('fat', true);
    placeCursor(ST.map.gaps[0].a);
    tankEl.style.display = '';
    P.type = 'swap'; G.phase = 'draw';
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }

  // ── level 2: the test card ──
  function probeStart(P) {
    G.inCard = true; cardG.visible = true; lis.g.visible = false; pen.root.visible = false;
    tankEl.style.display = 'none';
    G.phase = 'probe';
    P.roads = P.def.roads || [];
    P.ri = 0; P.trial = 0; P.cm = 0; P.marks = {};
    for (const rd of P.roads) P.marks[rd.id] = [];
    for (const c of [5, 10, 15, 20]) for (const z of [CARD.zThin, CARD.zFat]) cardPins.push(S.pin(String(c), V3(CARD.x0 + c * CARD.cm, 0.2, z + 0.85), { cls: 's25-pill gb-tick', anchor: 'top' }));
    cardPins.push(S.pin('START', V3(CARD.sx, 0.3, CARD.zFat + 1.2), { cls: 's25-pill gb-post', anchor: 'top' }));
    cardPins.push(S.pin('THIN', V3(CARD.x0 + 20.6 * CARD.cm, 0.3, CARD.zThin), { cls: 's25-pill gb-side', anchor: 'left' }));
    cardPins.push(S.pin('FAT', V3(CARD.x0 + 20.6 * CARD.cm, 0.3, CARD.zFat), { cls: 's25-pill gb-side', anchor: 'left' }));
    P.boardPin = S.pin('SPACE', V3(LIST[0], 0.1, LIST[1] + 1.5), { cls: 's25-pill gb-board', anchor: 'top' }); cardPins.push(P.boardPin);
    cardPins.push(S.pin('MAKEY MAKEY', V3(LIST[0] + 1.5, 0.5, LIST[1] - 0.4), { cls: 's25-pill gb-meter', anchor: 'left' }));
    showData({ probe: P });
    say(P.def.say || 'RIGHT and LEFT step the probe. When SPACE stops lighting, press CLICK.', 'happy');
    freshLine(P);
  }
  function showCardView() {
    G.inCard = true; cardG.visible = true; lis.g.visible = false; pen.root.visible = false; tankEl.style.display = 'none';
    probeLoop({ roads: [{ id: 'thin', trials: [6] }], ri: 0, trial: 0, cm: 0 });
    G.crit = 'idle';
    cardPins.push(S.pin('START', V3(CARD.sx, 0.3, CARD.zFat + 1.2), { cls: 's25-pill gb-post', anchor: 'top' }));
    cardPins.push(S.pin('THIN', V3(CARD.x0 + 20.6 * CARD.cm, 0.3, CARD.zThin), { cls: 's25-pill gb-side', anchor: 'left' }));
    cardPins.push(S.pin('FAT', V3(CARD.x0 + 20.6 * CARD.cm, 0.3, CARD.zFat), { cls: 's25-pill gb-side', anchor: 'left' }));
    cardPins.push(S.pin('MAKEY MAKEY', V3(LIST[0] + 1.5, 0.5, LIST[1] - 0.4), { cls: 's25-pill gb-meter', anchor: 'left' }));
  }
  const roadZ = (P) => ((P.roads[P.ri] || {}).id === 'fat' ? CARD.zFat : CARD.zThin);
  const probeX = (cm) => CARD.x0 + cm * CARD.cm;
  function probeLit(P) { const rd = P.roads[P.ri]; return rd && P.cm <= rd.trials[P.trial]; }
  async function freshLine(P) {
    // a fresh line is drawn for every trial: the pencil sweeps the road from START to 20 cm
    const my = run;
    G.phase = 'anim';
    P.cm = 0; probeLoop(P);
    pen.root.visible = true; setTool(P.roads[P.ri].tool === 'fat' ? 'fat' : 'thin', true);
    const z = roadZ(P);
    pen.x = pen.tx = CARD.sx; pen.z = pen.tz = z;
    chip(`Trial ${P.trial + 1}: a fresh ${P.roads[P.ri].id} line`, V3(FX, 1.6, z - 1.0), 2200);
    const sw = { k: 0 };
    const off = S.onFrame(() => { pen.tx = CARD.sx + (probeX(20) - CARD.sx) * sw.k; pen.dip = 0.4; });
    for (let k = 0; k < 4; k++) sfx.noise(0.12, { filter: 3000, gain: 0.05, delay: k * 0.18 });
    await kit.tween(sw, { k: 1 }, RM ? 10 : 900, 'inOut');
    off();
    if (my !== run || pz() !== P) return;
    pen.root.visible = false;
    G.phase = 'probe'; topEl.innerHTML = topText(P); railFor(); guideGlow();
    updateData(P);
  }
  function probeLoop(P) {
    // board SPACE → clip lead → probe → along the graphite back to START → START pad → EARTH lead → board
    const z = roadZ(P), px = probeX(P.cm), bx = LIST[0] - 0.9;
    probe.position.set(P.cm > 0 ? px : CARD.sx, 0.2, z);
    const pts = [
      { x: bx, z: LIST[1] - 0.6, k: 'skip' }, { x: bx, z: -3.6, k: 'wire' }, { x: px, z: -3.6, k: 'wire' }, { x: px, z, k: 'wire' },
      { x: CARD.sx, z, k: P.cm > 0 ? 'road' : 'wire' }, { x: CARD.sx - 1.1, z, k: 'wire' }, { x: CARD.sx - 1.1, z: 4.9, k: 'wire' }, { x: bx, z: 4.9, k: 'wire' },
      { x: bx, z: LIST[1] + 0.6, k: 'wire' }, { x: bx, z: LIST[1] - 0.6, k: 'skip' }];
    buildLoop(pts);
    const lit = probeLit(P), rd = P.roads[P.ri];
    G.crit = !lit ? 'crawl' : P.cm <= rd.trials[P.trial] * 0.5 ? 'fast' : 'slow';
    spaceMat.color.set(lit ? '#ffe14d' : '#ffffff'); spaceMat.emissive && spaceMat.emissive.setRGB(lit ? 0.5 : 0, lit ? 0.42 : 0, lit ? 0.05 : 0);
    if (P.boardPin) { P.boardPin.inner.className = 's25-pill gb-board' + (lit ? ' is-lit' : ''); P.boardPin.set(lit ? 'SPACE LIT ✓' : 'SPACE DARK'); }
  }
  function probeStep(d) {
    const P = pz();
    const n = Math.max(0, Math.min(20, P.cm + d));
    if (n === P.cm) { sfx.tick(); return; }
    P.cm = n; probeLoop(P);
    const lit = probeLit(P);
    sfx.note(lit ? 72 + Math.min(12, n / 2) : 50, 0.07, 'triangle', lit ? 0.14 : 0.06);
    G.idle = 0;
  }
  async function probeMark() {
    const P = pz(), rd = P.roads[P.ri], v = rd.trials[P.trial];
    const my = run;
    if (P.cm < v) { say('SPACE was still lit one step on. Step again.', 'puzzled', 3500); sfx.tick(); return; }
    if (P.cm > v) { say('SPACE is dark here. Step back to the last lit spot.', 'puzzled', 3500); sfx.tick(); return; }
    P.marks[rd.id].push(v);
    sfx.good(); S.burst(V3(probeX(v), 0.6, roadZ(P)), { count: 12, colors: ['#ff5fa2', '#ffffff'] });
    cardPins.push(S.pin(`${v}`, V3(probeX(v), 0.3, roadZ(P) - 0.5 - 0.0), { cls: 's25-pill gb-pin', anchor: 'bottom' }));
    say(fill(lines.failurePoint, { cm: v }), 'proud', 2600);
    ohm.squash(0.2);
    updateData(P);
    P.trial++;
    if (P.trial < rd.trials.length) { await kit.after(900); if (my !== run) return; return freshLine(P); }
    // three trials: which is the middle value?
    G.phase = 'choose';
    showTiles(P, rd.trials.map((t) => `${t} cm`), { ask: `${rd.id.toUpperCase()} road: which is the middle value?`, big: true, answer: rd.trials.indexOf(middleOf(rd.trials)), kind: 'middle' });
    say('Three trials. Which one is in the middle?', 'puzzled');
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }
  async function middlePick(P, right) {
    const my = run;
    const rd = P.roads[P.ri];
    if (!right) {
      P.misses++; sfx.sweep(400, 250, 0.2, 'triangle', 0.08);
      const s = rd.trials.slice().sort((a, b) => a - b);
      say(`Put them in order: ${s.join(', ')}. The middle one sits in the middle.`, 'puzzled', 5000);
      return;
    }
    P.locked = true; hideTiles(); sfx.good();
    const m = middleOf(rd.trials);
    G.middles[rd.id] = m;
    say(fill(lines.middle, { a: rd.trials[0], b: rd.trials[1], c: rd.trials[2], m }), 'proud', 4000);
    updateData(P);
    await kit.after(1800);
    if (my !== run) return;
    P.ri++; P.trial = 0;
    if (P.ri < P.roads.length) { G.phase = 'probe'; return freshLine(P); }
    nextAfter(P);
  }
  let dataEl = null;
  function showData(o) {
    hideData();
    dataEl = document.createElement('div'); dataEl.className = 'gb-data';
    S.view.appendChild(dataEl);
    if (o.claim) {
      const ch = o.claim, max = Math.max(ch.thin, ch.fat, 20);
      dataEl.innerHTML = `<div class="gb-data__k">OUR DATA: MIDDLE OF THREE TRIALS</div><div class="gb-bars">
        <div class="gb-bar">THIN<div><span style="width:${ch.thin / max * 100}%"></span><i>${ch.thin} ${esc(ch.unit || 'cm')}</i></div></div>
        <div class="gb-bar">FAT<div><span class="is-fat" style="width:${ch.fat / max * 100}%"></span><i>${ch.fat} ${esc(ch.unit || 'cm')}</i></div></div></div>`;
    }
    if (o.probe) updateData(o.probe);
  }
  function updateData(P) {
    if (!dataEl || !P.roads) return;
    const row = (rd, ri) => {
      const marks = P.marks[rd.id] || [];
      const cells = [0, 1, 2].map((k) => `<td class="${ri === P.ri && k === P.trial && G.phase !== 'choose' ? 'is-now' : ''}">${marks[k] != null ? marks[k] : ''}</td>`).join('');
      const m = G.middles[rd.id];
      return `<tr><th>${rd.id.toUpperCase()}</th>${cells}<td class="${m != null ? 'is-mid' : ''}">${m != null ? m : ''}</td></tr>`;
    };
    const bars = P.roads.map((rd) => { const m = G.middles[rd.id]; return `<div class="gb-bar">${rd.id.toUpperCase()}<div><span class="${rd.id === 'fat' ? 'is-fat' : ''}" style="width:${m != null ? m / 20 * 100 : 0}%"></span><i>${m != null ? `${m} cm` : ''}</i></div></div>`; }).join('');
    dataEl.innerHTML = `<div class="gb-data__k">DATA TABLE: FAILURE POINT (cm)</div><table><tr><th></th><th>TRIAL 1</th><th>2</th><th>3</th><th>MIDDLE</th></tr>${P.roads.map(row).join('')}</table><div class="gb-bars">${bars}</div>`;
  }
  function hideData() { if (dataEl) { dataEl.remove(); dataEl = null; } }

  // ── input ──
  const canAct = () => !S.cardOpen && !kit.cards.open && alive && !['cards', 'done', 'boot', 'test', 'anim'].includes(G.phase);
  function onDir(dx, dy) {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'choose') { if (dy || P.locked) { sfx.tick(); return; } P.choice = (P.choice + dx + P.tiles.n) % P.tiles.n; updateTiles(); sfx.note(67 + P.choice * 2, 0.07, 'triangle', 0.14); return; }
    if (G.phase === 'probe') { if (dy) { sfx.tick(); return; } return probeStep(dx); }
    if (G.phase === 'tank') { if (dy < 0) { G.phase = 'maker'; topEl.innerHTML = topText(P); railFor(); return; } if (dx) return tankStep(dx); sfx.tick(); return; }
    if (G.phase === 'maker') return moveCursor(dx, dy, false);
    if (G.phase === 'draw' || G.phase === 'toy') {
      if (P.def.guided && !(dx === 1 && dy === 0)) { sfx.tick(); pen.dip = 0.4; chip('Use RIGHT', V3(pen.x, 2.4, pen.z), 1200); return; }
      if (scriptWait() === 'next') scriptEvent('next');
      return moveCursor(dx, dy, true);
    }
  }
  function onSpace() {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'choose') return choosePick();
    if (G.phase === 'maker') return makerStamp();
    if (G.phase === 'tank') return makerCheck();
    if (G.phase === 'draw' || G.phase === 'toy') {
      if (P.def.guided) { sfx.tick(); chip('FAT is all you need', V3(pen.x, 2.4, pen.z), 1400); return; }
      const L = toolList(); setTool(L[(L.indexOf(G.tool) + 1) % L.length]);
      if (G.toy) G.toyPresses++;
    }
  }
  function onClick() {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'choose') return choosePick();
    if (G.phase === 'probe') return probeMark();
    if (G.phase === 'maker') { G.phase = 'tank'; topEl.innerHTML = topText(P); railFor(); say('Set the tank: how much graphite does your friend get?', 'happy'); return; }
    if (G.phase === 'tank') return makerCheck();
    if (G.phase === 'draw' || G.phase === 'toy') {
      if (P.def.guided && scriptWait() !== 'test') { if (!(LS && LS.connected)) { sfx.tick(); chip('Draw across first', V3(pen.x, 2.4, pen.z), 1200); return; } }
      if (G.toy) { G.toyPresses++; G.toyTests = (G.toyTests || 0) + 1; }
      runTest();
    }
  }
  const offs = [
    keys.on(['left', 'a'], () => onDir(-1, 0)), keys.on(['right', 'd'], () => onDir(1, 0)),
    keys.on(['up', 'w'], () => onDir(0, -1)), keys.on(['down', 's'], () => onDir(0, 1)),
    keys.on('space', onSpace), keys.on('click', onClick), keys.on('f', onHint),
  ];

  // ── hints (F): Static's four rungs ──
  let arrowPin = null;
  function hintType(P) {
    if (P.type === 'probe') return 'probe';
    if (P.type === 'fair' || P.type === 'claim' || P.type === 'surprise' || P.type === 'predict') return P.type === 'fair' ? 'fair' : 'ask';
    if (P.type === 'swap' || (ST && ST.map.gaps.length > 1)) return 'weak';
    return 'draw';
  }
  function hintCell() {
    // the square that adds the most: the middle of the longest thin run on the road; with no road, the next planned square
    const P = pz(); if (!P || !LS) return null;
    if (LS.connected) {
      const runs = [];
      for (const r of LS.routes) { let cur = []; for (const i of r.route) { if (ST.cells[i] !== 'fat') cur.push(i); else { if (cur.length) runs.push(cur); cur = []; } } if (cur.length) runs.push(cur); }
      runs.sort((a, b) => b.length - a.length);
      if (runs[0]) return runs[0][Math.floor(runs[0].length / 2)];
    }
    const plan = planHeard(ST, R, (P.def.tools || ['thin', 'fat']).filter((t) => t !== 'eraser'));
    const todo = plan && plan.cells.find((c) => ST.cells[c.i] !== c.tool);
    return todo ? todo.i : null;
  }
  async function staticPoint() {
    const P = pz(); if (!P) return;
    const sp = stat.obj.position;
    G.pointing = (G.pointing || 0) + 1;
    const my = G.pointing;
    stat.setMood('surprised'); statZ.show(false);
    sfx.sweep(700, 1200, 0.12, 'square', 0.04);
    let w = null;
    const type = hintType(P);
    if (type === 'probe' && P.roads) {
      for (let c = 0; c <= 3; c++) { await kit.tween(sp, { x: probeX(c * 2), z: roadZ(P) + 0.6 }, 260, 'inOut'); stat.hop(0.6); }
      w = V3(probeX(6), 0.3, roadZ(P));
    } else if (type === 'weak' && LOOP) {
      for (const k of [0.15, 0.4, 0.65, 0.9]) { const [x, z] = LOOP.at(LOOP.L * k); await kit.tween(sp, { x, z }, 300, 'inOut'); stat.hop(0.5); }
      const r = LS && LS.routes.slice().sort((a, b) => b.thirds - a.thirds)[0];
      w = r && r.route.length ? cellW(r.route[Math.floor(r.route.length / 2)]) : null;
    } else if (type === 'draw') {
      const i = hintCell();
      if (i != null) { w = cellW(i); await kit.tween(sp, { x: w.x + 0.3, z: w.z + 0.2 }, 520, 'inOut'); }
    }
    stat.hop(0.9);
    if (arrowPin) arrowPin.remove();
    if (w) arrowPin = S.pin('↓', V3(w.x, 2.4, w.z), { cls: 'gb-arrow', anchor: 'bottom' });
    staticSay(type === 'ask' || type === 'fair' ? 'Look at each choice!' : 'Look here!', 2000);
    await kit.after(2800);
    if (my !== G.pointing) return;
    if (arrowPin) { arrowPin.remove(); arrowPin = null; }
    if (G.farOpen < 1) { stat.hop(0.8); await kit.tween(sp, { x: STATIC_HOME[0], z: STATIC_HOME[2] }, 520, 'inOut'); }
    stat.setMood('happy');
  }
  function onHint() {
    const P = pz();
    if (G.toy) { say('Arrows draw. SPACE switches tools. CLICK tests!', 'happy', 3000); return; }
    if (!P || !canAct() || G.phase === 'maker' || G.phase === 'tank') return;
    const type = hintType(P);
    if (type === 'ask') { staticSay((C.hints && C.hints.fair && P.type === 'predict') ? 'Trace the loop. Where does it start?' : 'What did the data show? Did anything run out?', 4500); stat.hop(0.6); return; }
    if (G.rung > 0 && kit.time - G.rungAt < 5) { stat.squash(0.3); staticSay('Wait for it…', 1200); return; }
    const lad = (C.hints && C.hints[type]) || [];
    if (G.rung >= 4) { staticSay(lad[3] || 'You can do it!', 3500); return; }
    G.rung++; G.rungAt = kit.time;
    if (G.rung === 1) staticPoint();
    else if (G.rung === 2) staticSay(lad[1] || 'Too long, too thin, or both?', 6000);
    else if (G.rung === 3) showInset(lad[2] || 'Watch Ohm try a different gap.', type);
    else { staticSay(lad[3] || 'I do one step. You do the next.', 6000); staticStep(type); }
  }
  async function staticStep(type) {
    const P = pz(), my = run;
    await kit.after(600);
    if (my !== run || pz() !== P) return;
    if (type === 'probe' && P.roads && G.phase === 'probe') { P.cm = Math.max(0, P.roads[P.ri].trials[P.trial] - 1); probeLoop(P); S.burst(V3(probeX(P.cm), 1, roadZ(P)), { count: 14, colors: ['#9a47ff', '#ffffff'] }); return; }
    if (type === 'fair' && P.tiles) { const bad = [...Array(P.tiles.n).keys()].find((i) => i !== P.tiles.answer && !P.tiles.x.has(i)); if (bad != null) { P.tiles.x.add(bad); if (P.choice === bad) P.choice = P.tiles.answer; updateTiles(); } return; }
    if (type === 'weak' && LS) { const r = LS.routes.slice().sort((a, b) => b.thirds - a.thirds)[0]; if (r && r.route.length) { if (arrowPin) arrowPin.remove(); const w = cellW(r.route[Math.floor(r.route.length / 2)]); arrowPin = S.pin('↓', V3(w.x, 2.4, w.z), { cls: 'gb-arrow', anchor: 'bottom' }); kit.after(3500, () => { if (arrowPin) { arrowPin.remove(); arrowPin = null; } }); } }
    if ((type === 'draw' || type === 'weak') && (G.phase === 'draw')) {
      // Static fattens one square for you (from the plan), paid from the tank
      const plan = planHeard(ST, R, (P.def.tools || ['thin', 'fat']).filter((t) => t !== 'eraser'));
      const c = plan && (plan.cells.find((q) => q.tool === 'fat' && ST.cells[q.i] !== 'fat') || plan.cells.find((q) => ST.cells[q.i] !== q.tool));
      if (!c) return;
      const [x, y] = cellXY(c.i);
      const r = inkAt(ST, x, y, c.tool, R);
      if (r.result === 'ink' || r.result === 'upgrade') { ST = r.state; afterInk(); onInkEvents(); S.burst(V3(wx(x), 0.8, wz(y)), { count: 16, colors: ['#9a47ff', '#ffffff'] }); sfx.noise(0.16, { filter: 1500, gain: 0.1 }); }
    }
  }
  function showInset(text, type) {
    hideHelp();
    const box = document.createElement('div'); box.className = 'gb-inset';
    const sq = (n, fatN, y) => Array.from({ length: n }, (_, k) => `<rect x="${12 + k * 23}" y="${y - (k < fatN ? 8 : 3)}" width="21" height="${k < fatN ? 16 : 6}" rx="2" fill="#3b3650"/>`).join('');
    let svg = '';
    if (type === 'draw' || type === 'weak') svg = `<svg viewBox="0 0 260 96" aria-hidden="true"><text x="0" y="0"></text>${sq(10, 0, 24)}${sq(10, 6, 70)}<rect x="0" y="12" width="10" height="24" fill="#cfd5df" stroke="#1f1a2e" stroke-width="2"/><rect x="0" y="58" width="10" height="24" fill="#cfd5df" stroke="#1f1a2e" stroke-width="2"/></svg><div style="display:flex;justify-content:space-between;font-family:'Fjalla One',sans-serif;font-size:16px"><span>10 thin: 10 blocks, too hard</span></div><div style="font-family:'Fjalla One',sans-serif;font-size:16px">6 fat + 4 thin: 6 blocks, heard</div>`;
    else if (type === 'probe') svg = `<svg viewBox="0 0 260 60" aria-hidden="true"><rect x="6" y="26" width="240" height="6" rx="3" fill="#3b3650"/>${[0, 1, 2, 3].map((k) => `<circle cx="${40 + k * 50}" cy="29" r="13" fill="${k < 3 ? '#ffe14d' : '#ffffff'}" stroke="#1f1a2e" stroke-width="3"/>`).join('')}</svg><div style="font-family:'Fjalla One',sans-serif;font-size:16px">lit, lit, lit, dark: mark the last lit spot</div>`;
    box.innerHTML = `<div class="gb-inset__k">OHM SHOWS YOU</div><div class="gb-inset__t"></div>${svg}`;
    box.querySelector('.gb-inset__t').textContent = text;
    S.view.appendChild(box);
    G.inset = box;
    kit.after(9000, () => { if (G.inset === box) hideHelp(); });
  }
  function hideHelp() { if (G.inset) { G.inset.remove(); G.inset = null; } if (arrowPin) { arrowPin.remove(); arrowPin = null; } }

  // ── remix: Line lab (spec §8) ──
  const EMPTY = Array.from({ length: ROWS }, () => '.'.repeat(COLS));
  async function remixStart(my) {
    hud.title(`${qTitle} · Line lab`);
    clearPuzzle();
    const saved = ctx.store.get(remixCfg.saveKey, []) || [];
    G.phase = 'cards';
    topEl.innerHTML = '';
    const k = await S.card({ kind: 'remixIntro', kicker: 'REMIX', title: 'Line lab', lines: [remixCfg.ask || 'Build a floor for a friend.',
      { text: 'Arrows move. SPACE stamps plastic, KEY, EARTH. CLICK sets the tank.', small: true }, saved.length ? { text: `Saved floors: ${saved.length}.`, small: true } : null],
    keys: [{ key: 'space', label: 'MAKE ONE', primary: true }].concat(saved.length ? [{ key: 'down', label: 'PLAY NEWEST' }] : []) });
    if (my !== run) return;
    if (k === 'down' && saved.length) return playFloor(saved[0]);
    maker();
  }
  function maker() {
    clearPuzzle();
    G.remixPlaying = false;
    const rows = EMPTY.slice(); rows[4] = '...K........E...';
    const P = G.P = newP({ type: 'maker', budget: 12 });
    P.rows = rows; P.tank = 12;
    setFloor(rows, 0);
    placeCursor(4 * COLS + 7);
    G.tool = 'thin'; setTool('thin', true);
    pen.flip.visible = false;
    if (toolBtn) { toolBtn.querySelector('.s25-tool__label').textContent = 'STAMP'; toolBtn.querySelector('.s25-tool__glyph').innerHTML = '<svg viewBox="0 0 44 26" width="40" aria-hidden="true"><rect x="10" y="4" width="24" height="18" rx="4" fill="#9fd8ff" stroke="#1f1a2e" stroke-width="3.5"/></svg>'; }
    tankEl.style.display = '';
    P.budgetMax = 40; ST.tank = P.tank; updateTank();
    G.phase = 'maker';
    topEl.innerHTML = topText(P); railFor(); guideGlow();
    say('Stamp plastic tiles and move the posts. Then set the tank.', 'happy');
  }
  function makerStamp() {
    const P = pz(); const { x, y } = G.cur;
    const rows = P.rows.map((r) => r.split(''));
    const cur = rows[y][x];
    const order = ['.', '#', 'K', 'E'];
    const nx = order[(order.indexOf(cur) + 1 + order.length) % order.length] || '.';
    if (nx === 'K' || nx === 'E') for (const r of rows) for (let k = 0; k < r.length; k++) if (r[k] === nx) r[k] = '.';
    if ((cur === 'K' || cur === 'E') && !rows.some((r) => r.includes(cur))) { /* moving a post away: it comes back on the next stamp */ }
    rows[y][x] = nx;
    P.rows = rows.map((r) => r.join(''));
    const tank = P.tank;
    setFloor(P.rows, tank); P.budgetMax = 40; updateTank();
    sfx.note(nx === '#' ? 55 : nx === '.' ? 48 : 67, 0.1, 'triangle', 0.14); pen.dip = 1;
    S.burst(V3(wx(x), 0.6, wz(y)), { count: 8, colors: nx === '#' ? ['#9fd8ff', '#ffffff'] : ['#cfd5df', '#ffcf33'] });
  }
  function tankStep(d) {
    const P = pz();
    P.tank = Math.max(1, Math.min(40, P.tank + d)); ST.tank = P.tank; updateTank();
    sfx.note(55 + P.tank, 0.06, 'triangle', 0.12); S.hud.flash('graphite');
  }
  async function makerCheck() {
    const P = pz(), my = run;
    const M = parseMap(P.rows, R);
    if (!M.gaps.length) { say('Your floor needs a KEY post and an EARTH post.', 'puzzled', 4000); return; }
    const need = cheapestHeard(M, R);
    if (!(need <= P.tank)) {
      sfx.sweep(400, 250, 0.2, 'triangle', 0.08);
      say(need === Infinity ? 'No road can reach. Move a plastic tile.' : `Not yet: the cheapest heard road needs ${need}. Add ${need - P.tank} more graphite.`, 'puzzled', 5000);
      return;
    }
    const floor = { rows: P.rows, tank: P.tank, need };
    const saved = [floor].concat(ctx.store.get(remixCfg.saveKey, []) || []).slice(0, remixCfg.maxSaved || 5);
    ctx.store.set(remixCfg.saveKey, saved);
    sfx.good(); S.shout('SOLVABLE!', V3(FX, 3, FZ), { color: '#8ec640', size: 50 }); S.burst(V3(FX, 2, FZ), { count: 24, colors: ['#8ec640', '#ffe14d', '#ffffff'] });
    G.phase = 'cards';
    const k = await S.card({ kind: 'remixSaved', kicker: 'SAVED', title: 'A floor for a friend', lines: [`The cheapest road needs ${need} graphite. Your tank: ${P.tank}.`, { text: 'Play it yourself first?', small: true }],
      keys: [{ key: 'space', label: 'PLAY IT', primary: true }, { key: 'down', label: 'MAKE ANOTHER' }] });
    if (my !== run) return;
    if (k === 'down') return maker();
    playFloor(floor);
  }
  function playFloor(f) {
    clearPuzzle();
    G.remixPlaying = true;
    const def = { type: 'draw', scored: false, budget: f.tank, map: f.rows, after: 'A friend\'s floor, heard!' };
    const P = G.P = newP(def);
    pen.flip.visible = true;
    setFloor(def.map, def.budget);
    tankEl.style.display = '';
    G.tool = 'thin'; setTool('thin', true);
    placeCursor(ST.map.gaps[0].a);
    G.phase = 'draw';
    say('A friend\'s floor! Draw a road the Listener can hear.', 'happy');
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }
  function remixSolved() {
    const my = run;
    if (!G.completed) { G.completed = true; ctx.progress(1, 'floor solved'); ctx.complete({ stars: 3, data: { remix: true } }); }
    G.phase = 'cards';
    S.card({ kind: 'remixDone', kicker: 'HEARD', title: kit.praise(), lines: ['The Listener heard your road.', { text: 'Make your own floor next.', small: true }],
      keys: [{ key: 'space', label: 'MAKE ONE', primary: true }] }).then(() => { if (my === run) maker(); });
  }

  // ── per-frame ──
  let beatN = 0;
  const stopBeat = kit.every(250, () => {
    if (S.cardOpen || kit.cards.open || G.phase === 'done') return;
    const n = beatN++ % 8;
    const layer = G.toy ? 1 : (isRemix ? 3 : G.level);
    if (n % 4 === 0) sfx.drum('kick', 0.24);
    if (n % 2 === 1) sfx.noise(0.05, { filter: 6000, gain: 0.022 });
    if (layer >= 2 && (n === 2 || n === 6)) sfx.drum('snare', 0.11);
    if (layer >= 3) { const mel = [72, 0, 74, 77, 0, 74, 72, 0]; if (mel[n]) sfx.note(mel[n], 0.1, 'sine', 0.04); }
    if (layer >= 4 && (n === 0 || n === 3)) sfx.note([48, 55][n ? 1 : 0], 0.18, 'triangle', 0.055);
    if (layer >= 5 && n === 7) sfx.drum('clap', 0.13);
    // the hum follows the critters: bright and quick, low and slow, or a tiny hum
    if (G.crit === 'fast') sfx.note(n % 2 ? 79 : 76, 0.12, 'sine', 0.045);
    else if (G.crit === 'slow' && n % 2 === 0) sfx.note(64, 0.2, 'sine', 0.025);
    else if (G.crit === 'crawl' && n === 0) sfx.note(52, 0.3, 'sine', 0.018);
  });
  let eyeN = 0;
  function eye(x, y, z, s, closed, lx = 0, ly = 0) {
    whites.set(eyeN, x, y, z, s, closed ? s * 0.15 : s, s * 0.5);
    pupils.set(eyeN, x + lx * s * 0.35, y + ly * s * 0.35, z + 0.07 * s, s, closed ? 0.05 : s, s * 0.6);
    eyeN++;
  }
  const _w = new T.Vector3();
  const hash = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  const W_OF = { thin: 0.34, fat: 0.86, light: 0.3 };
  function drawRoads(t) {
    if (!ST) return;
    let n = 0, sh = 0;
    const cells = ST.cells, lift = G.lift ? G.lift.k : 0;
    const liftY = lift ? Math.sin(lift * Math.PI) * 1.6 : 0, liftZ = lift ? -2 * lift : 0;
    const gl = G.glow && G.glowT > 0 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
    const colOf = (i, k) => (G.glow && G.glow.has(i) && gl > 0.2 ? '#ffcf33' : k === 'light' ? '#a9a4bd' : ST.stat[i] ? '#4b3f78' : k === 'fat' ? '#2e2a40' : '#3b3650');
    for (let i = 0; i < cells.length && n < MAXR - 3; i++) {
      const k = cells[i]; if (!k) continue;
      const [x, y] = cellXY(i);
      const w = W_OF[k] * (0.92 + 0.14 * hash(i)), h = k === 'fat' ? 0.08 : 0.04;
      const X = wx(x), Z = wz(y) + liftZ, Y = 0.15 + h / 2 + liftY;
      roadM.set(n++, X, Y, Z, w, h, w, hash(i + 7) * 0.2 - 0.1, colOf(i, k));
      if (x + 1 < COLS && cells[i + 1]) { const w2 = Math.min(w, W_OF[cells[i + 1]]) * 0.96; roadM.set(n++, X + 0.5, Y - 0.005, Z, 1, h, w2, 0, colOf(i, k)); }
      if (y + 1 < ROWS && cells[i + COLS]) { const w2 = Math.min(w, W_OF[cells[i + COLS]]) * 0.96; roadM.set(n++, X, Y - 0.005, Z + 0.5, w2, h, 1, 0, colOf(i, k)); }
      if (k === 'fat' && sh < 160) sheen.set(sh++, X - 0.14, Y + h / 2 + 0.005, Z - 0.12, 0.36, 0.01, 0.12, 0.4);
    }
    roadM.count(n); roadM.commit(); sheen.count(sh); sheen.commit();
    // plastic and posts
    let pn = 0, po = 0;
    const M = ST.map;
    for (let i = 0; i < M.kind.length; i++) {
      const [x, y] = cellXY(i);
      if (M.kind[i] === 'plastic' || (M.kind[i] === 'wire' && /#/.test((M.src[y] || '')[x] || ''))) {
        const fl = G.plasticFlash && G.plasticFlash.i === i ? Math.sin(G.plasticFlash.t * 20) * 0.08 : 0;
        plast.set(pn, wx(x), 0.3 + fl, wz(y), 1, 1, 1); plastIcon.set(pn, wx(x), 0.47 + fl, wz(y), 1, 1, 1); pn++;
      }
      if (M.kind[i] === 'post' && po < 6) {
        const ch = Object.keys(M.posts).find((c) => M.posts[c] === i);
        postsM.set(po, wx(x), 0.6, wz(y), 1, 1, 1, hash(i) * 3); postCaps.set(po, wx(x), 1.05, wz(y), 1, 0.55, 1, hash(i) * 3);
        postRings.set(po, wx(x), 0.22, wz(y), 1, 1, 1, 0, ch === 'K' || ch === 'k' ? '#e8112d' : '#5f5f6b'); po++;
      }
    }
    plast.count(pn); plastIcon.count(pn); plast.commit(); plastIcon.commit();
    postsM.count(po); postCaps.count(po); postRings.count(po); postsM.commit(); postCaps.commit(); postRings.commit();
    // the meter: one block per road square (thin a block, fat a third, light two), stacked
    let mb = 0, ys = 0.4;
    const show = LS && !G.inCard ? LS.routes.filter((r) => r.connected) : [];
    const jig = RM ? 0 : G.mjig * Math.sin(t * 30) * 0.06;
    let cap = 0;
    for (const r of show) for (const i of r.route) {
      const u = R.tools[cells[i]] ? R.tools[cells[i]].u : 3;
      const hh = BH * u / 3;
      if (ys + hh > 0.4 + 16 * BH) { cap += u; continue; }
      const glow = G.glow && G.glow.has(i) && gl > 0.2;
      meterBlocks.set(mb++, METER[0] + jig * (mb % 2 ? 1 : -1), ys + hh / 2, METER[1], 1, u / 3 * 1.05, 1, 0, glow ? '#ffcf33' : cells[i] === 'fat' ? '#7d76a0' : cells[i] === 'light' ? '#c9c3dd' : (mb % 2 ? '#3b3650' : '#514a6b'));
      ys += hh;
    }
    meterBlocks.count(mb); meterBlocks.commit();
    G.mshow = (ys - 0.4) / BH;
    if (cap) numPin.set(`${fmt(LS.thirds)}`);
  }

  S.onFrame((dt, t) => {
    step(dt);
    const carded = !!(kit.cards.open || S.cardOpen);
    if (carded !== G.carded) { G.carded = carded; S.shell.classList.toggle('gb-carded', carded); }
    eyeN = 0;
    G.mjig = Math.max(0, G.mjig - dt * 3);
    if (G.glowT > 0) { G.glowT -= dt; if (G.glowT <= 0) G.glow = null; }
    if (G.plasticFlash) { G.plasticFlash.t -= dt; if (G.plasticFlash.t <= 0) G.plasticFlash = null; }
    const floorOn = !G.inCard;
    roadM.mesh.visible = sheen.mesh.visible = plast.mesh.visible = plastIcon.mesh.visible = postsM.mesh.visible = postCaps.mesh.visible = postRings.mesh.visible = floorOn;
    for (const pn of pins) pn.el.style.display = floorOn && pn.shown ? '' : 'none';
    if (floorOn !== G.floorWas) { G.floorWas = floorOn; for (const m of meterParts) m.visible = floorOn; meterBlocks.mesh.visible = dashes.mesh.visible = floorOn; for (const pn of [lisLabel, numPin, statePin, lineLbl, meterLabel]) pn.show(floorOn); }
    drawRoads(t);
    // the pencil
    pen.x += (pen.tx - pen.x) * Math.min(1, dt * 16); pen.z += (pen.tz - pen.z) * Math.min(1, dt * 16);
    pen.dip = Math.max(0, pen.dip - dt * 5);
    const hov = 0.22 + (RM ? 0 : Math.sin(t * 3) * 0.06) - pen.dip * 0.18;
    pen.root.position.set(pen.x, hov, pen.z);
    pen.flip.rotation.z = pen.fl.a;
    pen.ring.position.set(pen.x, 0.18, pen.z); pen.ring.visible = pen.root.visible && !G.inCard;
    // doors
    for (let k = 0; k <= NDOOR; k++) {
      const far = k === NDOOR, s = far ? FAR.s : 1, x = far ? FAR.x : DOOR_X(k), o = far ? G.farOpen : doorOpen[k];
      doorFrames.set(k, x, 1.65 * s, DOOR_Z, s);
      const a = 1.5 * o;
      doorSlabs.set(k, x - 0.8 * s + Math.cos(a) * 0.8 * s, 1.55 * s, DOOR_Z + 0.25 + Math.sin(a) * 0.8 * s, s, s, s, -a, far ? '#ff8a1e' : '#9a47ff');
      doorLamps.set(k, x, 3.55 * s, DOOR_Z + 0.2, s, s, s, 0, o > 0.5 ? '#8ec640' : far ? '#ffcf33' : '#d9d3e6');
    }
    doorFrames.count(NDOOR + 1); doorSlabs.count(NDOOR + 1); doorLamps.count(NDOOR + 1);
    doorFrames.commit(); doorSlabs.commit(); doorLamps.commit();
    // wires along the loop
    let wn = 0, jn = 0, cn = 0;
    if (LOOP) {
      const P = LOOP.pts;
      for (let k = 1; k < P.length && wn < MAXW; k++) {
        if (P[k].k !== 'wire') continue;
        const x0 = P[k - 1].x, z0 = P[k - 1].z, x1 = P[k].x, z1 = P[k].z;
        const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.01) continue;
        const ry = Math.atan2(-(z1 - z0), x1 - x0);
        wireOut.set(wn, (x0 + x1) / 2, 0.2, (z0 + z1) / 2, len + 0.25, 1, 1, ry);
        wireCore.set(wn, (x0 + x1) / 2, 0.22, (z0 + z1) / 2, len + 0.25, 1, 1, ry);
        wn++;
        if (jn < MAXW) joints.set(jn++, x1, 0.2, z1, 1);
      }
      // critters: all along the loop, all at one speed
      const sp = G.crit;
      const moving = (sp === 'fast' || sp === 'slow' || sp === 'crawl');
      const v = moving ? SPEED[sp] * (RM ? 0 : 1) : 0;
      LOOP.off = (LOOP.off + v * dt) % LOOP.L;
      G.critT += dt;
      const nD = LOOP.dotS.length, yawn = Math.floor(nD * 0.47), pil = Math.floor(nD * 0.3), wave = Math.floor(nD * 0.86);
      for (let i = 0; i < LOOP.dotS.length && cn < MAXC; i++) {
        const sv = LOOP.dotS[i] + LOOP.off;
        const [x0, z0, kind] = LOOP.at(sv);
        if (kind === 'skip') continue;
        if (Math.hypot(x0 - LIST[0], z0 - LIST[1]) < 1.3) continue;
        const onRoad = kind === 'road' && !G.inCard;
        let x = x0, z = z0 + (onRoad ? -0.18 : 0), y = CRIT_Y + (onRoad ? -0.1 : 0), sc = onRoad ? 0.78 : 1, rz = 0, lx = 0, ly = 0.2;
        const blink = ((t * 0.7 + i * 0.37) % 4) < 0.12 || (G.blinkAll || 0) > 0;
        let col = '#e2c766', closed = blink;
        if (moving) {
          const [qx, qz] = LOOP.at(sv + 0.2); const ddx = qx - x, ddz = qz - z, dl = Math.hypot(ddx, ddz) || 1;
          lx = ddx / dl; ly = -ddz / dl;
          if (sp === 'fast') { col = '#ffe14d'; sc *= 1.1; if (!RM) y += Math.abs(Math.sin(t * 16 + i)) * 0.2; }
          else if (sp === 'slow') { col = '#ffd98a'; if (!RM) { rz = Math.sin(t * 5) * 0.18; y += Math.abs(Math.sin(t * 5)) * 0.06; } }
          else { col = '#e7d6a8'; if (!RM) { rz = Math.sin(t * 1.6) * 0.22; } closed = i === pil || (i === yawn && Math.sin(t * 1.3) > 0.3) || blink; }
          if (RM) { const b = sp === 'fast' ? 1 : sp === 'slow' ? 0.6 : 0.25; col = b > 0.9 ? '#fff176' : b > 0.5 ? '#ffd98a' : '#cfc3a0'; sc *= 1 + Math.max(0, Math.sin(t * Math.PI * 2)) * 0.1 * b; }
          if (sp === 'crawl' && !RM && i === wave) { rz = Math.sin(t * 2.2) * 0.6; lx = 0; ly = -1; }
        } else if (sp === 'open' && LS) {
          // nobody moves: those beside an open gap lean over it and peer; one tests the gap with a toe
          const near = LS.routes.filter((r) => !r.connected).some((r) => [r.gap.a, r.gap.b].some((p) => { const w = cellW(p); return Math.hypot(w.x - x0, w.z - z0) < 2.2; }));
          if (near && !RM) { const s2 = Math.sin(G.critT * 8 + i); rz = 0.4; y += Math.abs(s2) * 0.05; lx = 0.9; ly = -0.4; if (i % 5 === 0) x += Math.max(0, Math.sin(G.critT * 6)) * 0.18; }
        } else if (!RM) {
          y += Math.sin(t * 2 + i * 1.7) * 0.02;
          if (G.peek > 0 && G.peekAt) { const ddx = G.peekAt.x - x, ddz = G.peekAt.z - z, dl = Math.hypot(ddx, ddz) || 1; if (dl < 6) { lx = ddx / dl; ly = -ddz / dl * 0.5; } }
        }
        critBody.set(cn, x, y, z, sc, sc, sc, 0, col, 0, rz);
        critTuft.set(cn, x + rz * -0.3, y + 0.33 * sc, z - 0.02, sc, sc, sc, i, null, 0.25, -0.25 + rz);
        eye(x - 0.12 * sc, y + 0.1 * sc, z + 0.28 * sc, sc, closed, lx, ly);
        eye(x + 0.12 * sc, y + 0.1 * sc, z + 0.28 * sc, sc, closed, lx, ly);
        if (sp === 'crawl' && i === pil && !RM) { pillow.visible = true; pillow.position.set(x + 0.35, y - 0.12, z); pillow.rotation.z = 0.5; }
        if (sp === 'crawl') { if (i === yawn) G.yawnAt = V3(x, y + 0.6, z); if (i === pil) G.pilAt = V3(x, y + 0.5, z); if (i === wave) G.waveAt = V3(x, y + 0.6, z); }
        cn++;
      }
      if (sp !== 'crawl') pillow.visible = false;
    }
    wireOut.count(wn); wireCore.count(wn); joints.count(jn); wireOut.commit(); wireCore.commit(); joints.commit();
    critBody.count(cn); critTuft.count(cn); critBody.commit(); critTuft.commit();
    G.peek = Math.max(0, (G.peek || 0) - dt);
    // the Listener: ears droop asleep, perk when it hears, one cups forward while listening
    {
      const on = lis.state === 'awake';
      lis.glow += ((on ? 1 : 0) - lis.glow) * Math.min(1, dt / 0.15);
      lis.cup = Math.max(0, lis.cup - dt * 0.7);
      lis.bodyMat.color.set(on ? '#7ff7f0' : '#2ee6e6'); lis.bodyMat.emissive.setRGB(lis.glow * 0.12, lis.glow * 0.3, lis.glow * 0.28);
      const perk = on ? 0.1 + (RM ? 0 : Math.sin(t * 10) * 0.12) : 0.85;
      lis.earL.rotation.z = perk - lis.cup * 0.9; lis.earR.rotation.z = -perk;
      lis.earL.rotation.x = lis.cup * 0.8;
      lis.body.position.y = on && !RM ? Math.abs(Math.sin(t * 8)) * 0.18 : 0;
      lis.body.rotation.z = on && !RM ? Math.sin(t * 8) * 0.06 : lis.cup * 0.15;
      lis.g.getWorldPosition(_w);
      const ds = lis.g.scale.x, ey = _w.y + (1.12 + lis.body.position.y) * ds, ez = _w.z + 0.52 * ds;
      const sleepy = !on && lis.cup <= 0.1;
      if (lis.g.visible) { eye(_w.x - 0.36 * ds, ey, ez, 2.0 * ds, sleepy, on ? Math.sin(t * 3) * 0.6 : -0.6, 0.2); eye(_w.x + 0.36 * ds, ey, ez, 2.0 * ds, sleepy, on ? Math.sin(t * 3) * 0.6 : -0.6, 0.2); }
      lisZ.show(!on && lis.g.visible && !G.carded); lisNote.show(on && lis.g.visible);
    }
    whites.count(eyeN); pupils.count(eyeN); whites.commit(); pupils.commit();
    // Static at the far door: checks a tiny watch, dozes; spins when the far door opens
    if (G.statSpin > 0) { G.statSpin -= dt; stat.obj.material.rotation = RM ? 0 : G.statSpin * 9; } else if (stat.obj.material.rotation) stat.obj.material.rotation = 0;
    statZ.show(G.phase !== 'done' && !G.carded && stat.obj.visible && Math.abs(stat.obj.position.x - STATIC_HOME[0]) < 0.5 && (t % 12) > 7);
    // Ohm hops along with fast critters
    if (G.crit === 'fast' && !RM && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) ohm.hop(0.4, 280);
    // smoke puffs
    for (let i = 0; i < 9; i++) {
      const k = ((t * 0.18 + i / 3) % 1), sx2 = [-4.6, -2.4, 8.4][i % 3], top = [8, 6.8, 6.6][i % 3];
      const sz = 0.5 + k * 1.3;
      puffs.set(i, sx2 + k * 1.6, top + 0.4 + k * 3.2, -17, sz, sz, sz);
    }
    puffs.count(9); puffs.commit();
  });
  // funny crawl beat chips (yawn, pillow, wave), once per too-hard test
  let lastCrit = 'idle';
  const crawlPins = [];
  function step(dt) {
    const P = pz();
    if (G.mood > 0) { G.mood -= dt; if (G.mood <= 0) ohm.setMood('happy'); }
    G.blinkAll = Math.max(0, (G.blinkAll || 0) - dt);
    if (G.crit !== lastCrit) {
      lastCrit = G.crit;
      for (const pn of crawlPins.splice(0)) pn.remove();
      if (G.crit === 'crawl' && !G.inCard) kit.after(500, () => { if (G.crit !== 'crawl' || crawlPins.length) return; for (const [w, k] of [['*yaaawn*', 'yawnAt'], ['pillow… Zzz', 'pilAt'], ['hi… (slow wave)', 'waveAt']]) crawlPins.push(S.pin(w, () => G[k] || V3(0, -9, 0), { cls: 's25-pill gb-chip is-stay', anchor: 'bottom' })); });
      if (G.crit === 'idle' && G.dotsPin) G.dotsPin.show(false);
      if (G.crit === 'idle' && lis.state === 'awake' && !G.testing) lis.state = 'sleep';
    }
    if (!P) return;
    if (G.toy) {
      G.toyT += dt / (kit.settings.timeScale || 1);   // easier controls: Slower keeps free play open longer
      const secs = P.def.seconds || 15;
      if (((G.toyT > secs && G.toyPresses >= 8) || G.toyT > 25) && G.phase === 'toy' && !G.toyEnding && canAct() && (S.settled(1200) || G.toyT > 45)) { endToy(); return; }
    }
    if ((G.phase === 'draw' || G.phase === 'choose' || G.phase === 'probe') && canAct() && !P.def.guided && !G.remixPlaying) {
      G.idle += dt;
      if (G.idle > 20) { G.idle = 0; if (G.rung === 0) { G.rung = 1; G.rungAt = kit.time; } staticPoint(); }
    }
  }

  // ── test hooks ──
  function botPress(name, ms) { return kit.tap(name, ms); }
  const hooks = {
    state: () => {
      const P = pz();
      return { level: G.level, puzzle: G.pz, type: P && P.type, phase: G.phase, tool: G.tool, cursor: { ...G.cur }, tank: ST ? ST.tank : 0,
        stack: LS ? LS.stack : 0, thirds: LS ? LS.thirds : 0, connected: LS ? LS.connected : false, heard: LS ? LS.connected && heard(LS.stack, R) : false,
        tests: P ? P.tests : 0, testedTwice: G.twice, firstTests: G.firstTests, doors: G.doors, crit: G.crit, toy: !!G.toy, completed: G.completed,
        probe: P && P.roads ? { road: (P.roads[P.ri] || {}).id, trial: P.trial, cm: P.cm } : null, choice: P ? P.choice : null,
        mode: ctx.mode, card: S.cardKind || (kit.cards.open ? 'kit' : null), stats: S.stats() };
    },
    get level() { return G.level; },
    win() { run++; S.closeCard(); kit.cards.close(); G.firstTests = Math.max(8, G.firstTests); G.twice = Math.max(1, G.twice); G.completed = false; finish(); },
    /** Plays legitimately with key presses. bot({ until: (state) => bool }) stops early (for screenshots). */
    async bot(o = {}) {
      const W = (ms) => kit.after(ms);
      while (alive && !G.completed) {
        if (o.until && o.until(hooks.state())) return false;
        if (kit.cards.open || S.cardOpen) { await botPress(S.cardKind === 'finish' ? 'down' : 'space', 300); continue; }
        const P = pz();
        if (!P || ['cards', 'test', 'anim', 'boot', 'done'].includes(G.phase) || G.testing) { await W(150); continue; }
        if (G.toy) { if (G.toyPresses >= 10) { await kit.after(200); continue; } /* enough toy presses: let the last action play out (free play ends only when the stage is quiet) */ const seq = ['right', 'right', 'space', 'right', 'down', 'right', 'click', 'space']; G.botToy = (G.botToy || 0) + 1; await botPress(seq[G.botToy % seq.length], 380); continue; }
        if (G.phase === 'choose') { const want = P.tiles ? P.tiles.answer : 0; if (P.choice !== want) { await botPress('right', 180); continue; } await botPress('space', 400); continue; }
        if (G.phase === 'probe') { const v = P.roads[P.ri].trials[P.trial]; if (P.cm < v) { await botPress('right', 110); continue; } if (P.cm > v) { await botPress('left', 110); continue; } await botPress('click', 500); continue; }
        if (G.phase === 'maker') {
          const want = [7, 3, '#'];
          if (G.cur.x !== 7) { await botPress(G.cur.x < 7 ? 'right' : 'left', 120); continue; }
          if (G.cur.y !== 4) { await botPress(G.cur.y < 4 ? 'down' : 'up', 120); continue; }
          if (P.rows[4][7] !== want[2]) { await botPress('space', 200); continue; }
          await botPress('click', 300); continue;
        }
        if (G.phase === 'tank') {
          const need = cheapestHeard(parseMap(P.rows, R), R);
          const target = Math.min(40, need + 2);
          if (P.tank !== target) { await botPress(P.tank < target ? 'right' : 'left', 90); continue; }
          await botPress('click', 400); continue;
        }
        if (G.phase === 'draw') {
          if (P.def.guided) { await botPress(LS.connected ? 'click' : 'right', 350); continue; }
          if (G.pend && !P.botRetested) { P.botRetested = true; await botPress('click', 400); continue; }     // a surprise: test it twice
          const act = botNext(P);
          if (!act) { await botPress('click', 400); continue; }
          await botPress(act, 120); continue;
        }
        await W(150);
      }
      return G.completed;
    },
  };
  // The bot's next key on a draw puzzle: erase Static's road (finale), else make the planned road square by square.
  function botNext(P) {
    const tl = (P.def.tools || ['thin', 'fat']).filter((t) => t !== 'eraser');
    // one deliberate all-thin road (level 3's long gap), tested twice, then fixed
    if (G.level === 3 && G.pz === 1 && !G.botWrong[3] && !P.tests) P.botMode = 'thin';
    if (P.botMode === 'thin' && P.tests) { P.botMode = null; G.botWrong[3] = true; P.botDesired = null; }
    if (P.def.finale && !P.botErased) {
      if (ST.stat.some(Boolean)) { P.botDesired = new Map(ST.stat.map((s, i) => [i, s]).filter(([, s]) => s).map(([i]) => [i, ''])); }
      else { P.botErased = true; P.botDesired = null; }
    }
    if (!P.botDesired) {
      const plan = P.botMode === 'thin' ? planHeard(ST, R, ['thin'], 400) : planHeard(ST, R, tl);
      if (!plan) return null;
      let desired = new Map(plan.cells.map((c) => [c.i, c.tool]));
      const cost = plan.cells.reduce((n, c) => n + (ST.cells[c.i] === c.tool ? 0 : Math.max(0, R.tools[c.tool].cost - (ST.cells[c.i] ? R.tools[ST.cells[c.i]].cost : 0))), 0);
      if (cost > ST.tank) { for (let i = 0; i < ST.cells.length; i++) if (ST.cells[i] && !desired.has(i)) desired.set(i, ''); }
      P.botDesired = desired;
    }
    const D = P.botDesired;
    const todo = [...D.entries()].filter(([i, t]) => (ST.cells[i] || '') !== t);
    if (!todo.length) { if (P.def.finale && !P.botErased) { P.botErased = true; P.botDesired = null; return botNext(P); } return null; }
    // erasing first (refunds), then inking
    todo.sort((a, b) => (a[1] === '' ? 0 : 1) - (b[1] === '' ? 0 : 1));
    const need = todo[0][1] === '' ? 'eraser' : todo[0][1];
    const cur = G.cur.y * COLS + G.cur.x;
    const M = ST.map;
    const okEnter = (i, tool) => {
      if (M.kind[i] !== '.') return true;                         // posts, plastic, wire: free to cross
      const c = ST.cells[i] || '';
      const want = D.has(i) ? D.get(i) : c;
      if (tool === 'eraser') return !c || want === '';
      if (!c) return want === tool;
      if (R.tools[tool].u < R.tools[c].u) return want === tool;  // would upgrade
      return true;
    };
    // a path to a square next to a target, crossing only squares the travel tool leaves as wanted
    const targets = new Set(todo.filter(([, t]) => (t === '' ? 'eraser' : t) === need).map(([i]) => i));
    for (const travel of [need, 'thin', 'eraser', 'fat']) {
      if (!toolList().includes(travel) && travel !== need) continue;
      const prev = new Map([[cur, -1]]), q = [cur];
      let hit = -1;
      while (q.length) {
        const i = q.shift();
        const nb = neighbors(M, i);
        if (nb.some((j) => targets.has(j))) { hit = i; break; }
        for (const j of nb) if (!prev.has(j) && okEnter(j, travel)) { prev.set(j, i); q.push(j); }
      }
      if (hit < 0) continue;
      if (hit !== cur) {
        if (G.tool !== travel) return 'space';
        let s = hit; while (prev.get(s) !== cur) s = prev.get(s);
        return dirKey(cur, s);
      }
      if (G.tool !== need) return 'space';
      const tgt = neighbors(M, cur).find((j) => targets.has(j));
      return dirKey(cur, tgt);
    }
    P.botDesired = null;
    return null;
  }
  const dirKey = (a, b) => { const d = b - a; return d === 1 ? 'right' : d === -1 ? 'left' : d === COLS ? 'down' : 'up'; };
  window.__game = hooks;

  start();

  return {
    destroy() {
      alive = false; run++;
      stopBeat();
      for (const off of offs) off();
      hideHelp(); hideTiles(); hideData();
      S.destroy();
      for (const x of mine) { try { x.dispose(); } catch (_) { /* gone */ } }
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}

// ── canvas art (our own drawings) ──
/** Ohm with his clipboard (a T-chart: a check side and a cross side). */
function drawOhm(g, w, h, mood) {
  if (drawCast(g, 'ohm', w / 2, h / 2, Math.min(w, h) * 0.98, mood) === false) { g.fillStyle = '#8ec640'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 7); g.fill(); }
  g.save(); g.translate(w * 0.7, h * 0.7); g.rotate(0.18); g.lineJoin = 'round';
  g.fillStyle = '#a8682f'; g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.roundRect(-30, -40, 60, 78, 8); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(-23, -30, 46, 60, 4); g.fill();
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 26); g.moveTo(-20, -16); g.lineTo(20, -16); g.stroke();
  g.strokeStyle = '#6fae2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-16, -4); g.lineTo(-10, 3); g.lineTo(-4, -8); g.stroke();
  g.strokeStyle = '#e8112d'; g.beginPath(); g.moveTo(5, -7); g.lineTo(15, 3); g.moveTo(15, -7); g.lineTo(5, 3); g.stroke();
  g.fillStyle = '#c9ced9'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(-12, -46, 24, 12, 4); g.fill(); g.stroke();
  g.restore();
}
