// MAKEY HOLIDAY — play/games/cocoa-count-data.js
// Pure logic + content for Cocoa Count Café (docs/GAME-DESIGN.md §8). No DOM, no three.js: Node can run selfTest():
//   node -e "import('./play/games/cocoa-count-data.js').then(m => console.log(m.selfTest()))"

/** Scoop sizes in Level 5 and the spare factor orders (for remixing the order list). */
export const L5_SIZES = [2, 3, 4, 5];
export const L5_SPARES = [16, 24];

/**
 * Levels. mode: 'fixed' (the customer sets the dial), 'free' (← → over sizes, mixing allowed),
 * 'groups' (the order names the size; the machine pours only that size), 'factors' (any one size that fits).
 * order: { n (marshmallows), size? (the size the order names / sets), k? (scoops, groups level), again? (★ return) }
 */
export const LEVELS = [
  { id: 1, name: 'First Cups', mode: 'fixed', sizes: [1], autoStop: true,
    orders: [{ n: 3, size: 1 }, { n: 5, size: 1 }] },
  { id: 2, name: 'Skip Along', mode: 'fixed', sizes: [2, 5, 10],
    orders: [[6, 2], [10, 2], [14, 2], [15, 5], [25, 5], [30, 5], [40, 10], [70, 10]].map(([n, size]) => ({ n, size })) },
  { id: 3, name: 'Tens and Ones', mode: 'free', sizes: [1, 10],
    orders: [23, 36, 41, 18, 52, 65].map((n) => ({ n })) },
  { id: 4, name: 'Groups Of', mode: 'groups', sizes: [2, 3, 4, 5, 10],
    orders: [[3, 2], [4, 5], [2, 10], [5, 3], [3, 4], [6, 2]].map(([k, size]) => ({ n: k * size, size, k })) },
  { id: 5, name: 'Many Ways', mode: 'factors', sizes: L5_SIZES.slice(),
    orders: [{ n: 12 }, { n: 12, again: true }, { n: 20 }, { n: 20, again: true }, { n: 18 }, { n: 15 }] },
];

/** Ten-frame mug: rows of 10. Rows the level's mug holds (one spare row above the biggest order, max 10). */
export function mugRows(level) {
  const max = Math.max(...level.orders.map((o) => o.n));
  return Math.min(10, Math.ceil(max / 10) + 1);
}

/** The ten-frame size for a count: the smallest of 10 / 20 / 50 / 100 that holds n. */
export const FRAMES = [10, 20, 50, 100];
export function frameFor(n) { return FRAMES.find((f) => f >= n) || 100; }

/** Sizes from `sizes` that land exactly on n, minus the one used last time. */
export function validSizes(n, sizes, notSize = null) {
  return sizes.filter((s) => s > 0 && n % s === 0 && s !== notSize);
}

/** Fewest scoops of 10s and 1s that make n (tens first). */
export function minTensOnes(n) { return Math.floor(n / 10) + (n % 10); }

/**
 * Judge a served mug. scoops = sizes poured, in order. Returns
 *   { kind: 'exact' | 'over' | 'under' | 'same', total, diff (marshmallows, ≥ 0), scoopDiff (groups level) }
 * 'same' = Level 5 ★ order served exactly but with the size used last time.
 */
export function judge(level, order, scoops, notSize = null) {
  const total = scoops.reduce((a, b) => a + b, 0);
  const diff = Math.abs(total - order.n);
  const scoopDiff = order.size ? Math.abs(scoops.length - (order.k || order.n / order.size)) : 0;
  if (total > order.n) return { kind: 'over', total, diff, scoopDiff };
  if (total < order.n) return { kind: 'under', total, diff, scoopDiff };
  if (level.mode === 'factors' && notSize != null && scoops.length && scoops.every((s) => s === notSize)) return { kind: 'same', total, diff: 0, scoopDiff: 0 };
  return { kind: 'exact', total, diff: 0, scoopDiff: 0 };
}

/** Runs of equal sizes, biggest first: [[10, 2], [1, 3]] for 10+10+1+1+1. */
export function groupSizes(scoops) {
  const m = new Map();
  for (const s of scoops) m.set(s, (m.get(s) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[0] - a[0]);
}

/**
 * The best way to write a mug: "4 × 5 = 20", "2 tens + 3 ones = 23", "1 + 1 + 1 = 3" (level 1),
 * mixed sizes: "2 × 10 + 3 × 1 = 23".
 */
export function bestForm(scoops, levelId = 0) {
  const total = scoops.reduce((a, b) => a + b, 0);
  if (!scoops.length) return '0';
  if (levelId === 1) return `${scoops.join(' + ')} = ${total}`;
  const g = groupSizes(scoops);
  if (g.length === 1) { const [s, k] = g[0]; return k === 1 ? `${s} = ${total}` : `${k} × ${s} = ${total}`; }
  if (g.every(([s]) => s === 10 || s === 1)) {
    const t = (g.find(([s]) => s === 10) || [10, 0])[1], o = (g.find(([s]) => s === 1) || [1, 0])[1];
    return `${t} ${t === 1 ? 'ten' : 'tens'} + ${o} ${o === 1 ? 'one' : 'ones'} = ${total}`;
  }
  return g.map(([s, k]) => (k === 1 ? `${s}` : `${k} × ${s}`)).join(' + ') + ` = ${total}`;
}

/** The plain adding sentence (the running one): "5 + 5 + 5 = 15". */
export function addForm(scoops) {
  const total = scoops.reduce((a, b) => a + b, 0);
  return scoops.length ? `${scoops.join(' + ')} = ${total}` : '0';
}

/**
 * How the bot (and hint 3) makes an order: [[size, scoops], …].
 * L1/L2: the order's size. L3: tens, then ones. L4: the named size. L5: smallest valid size ≥ 2 that is not notSize.
 */
export function plan(level, order, notSize = null) {
  if (level.mode === 'free') {
    const t = Math.floor(order.n / 10), o = order.n % 10, p = [];
    if (t) p.push([10, t]);
    if (o) p.push([1, o]);
    return p;
  }
  if (level.mode === 'factors') {
    const s = validSizes(order.n, level.sizes, notSize).filter((x) => x >= 2)[0];
    return s ? [[s, order.n / s]] : [];
  }
  const s = order.size || 1;
  return [[s, order.n / s]];
}

/** The skip-count marks of a plan: [10, 20, 21, 22, 23]. */
export function marks(p) {
  const out = []; let t = 0;
  for (const [s, k] of p) for (let i = 0; i < k; i++) { t += s; out.push(t); }
  return out;
}

/** Level 5: which customer each order is (★ orders bring the same customer back). */
export function customerOrder(level, start = 0, n = 4) {
  let c = start - 1;
  return level.orders.map((o) => (o.again ? c : (c = (c + 1) % n)) % n);
}

/** Content checks (GAME-DESIGN §9: "Cocoa Count factor table and ★ orders"). → { ok, errors, checks } */
export function selfTest() {
  const errors = [];
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) errors.push(msg); };
  ok(LEVELS.length === 5, 'five levels');
  // level 1: size 1, auto-stop, 3 then 5
  ok(LEVELS[0].orders.map((o) => o.n).join() === '3,5' && LEVELS[0].autoStop, 'L1 orders 3, 5 with auto-stop');
  // level 2: 8 orders, each a multiple of its customer's size, sizes by 2s, 5s, 10s as listed
  const L2 = LEVELS[1];
  ok(L2.orders.length === 8, 'L2 has 8 orders');
  ok(L2.orders.map((o) => `${o.n}/${o.size}`).join() === '6/2,10/2,14/2,15/5,25/5,30/5,40/10,70/10', 'L2 orders match the design');
  for (const o of L2.orders) ok(o.n % o.size === 0 && L2.sizes.includes(o.size), `L2 ${o.n} by ${o.size}s lands exactly`);
  // level 3: tens and ones, fewest scoops
  const L3 = LEVELS[2];
  ok(L3.orders.map((o) => o.n).join() === '23,36,41,18,52,65', 'L3 orders match the design');
  for (const o of L3.orders) {
    const p = plan(L3, o);
    const sc = p.flatMap(([s, k]) => Array(k).fill(s));
    ok(sc.reduce((a, b) => a + b, 0) === o.n, `L3 plan for ${o.n} adds up`);
    ok(sc.length === minTensOnes(o.n), `L3 plan for ${o.n} uses the fewest scoops`);
    const t = Math.floor(o.n / 10), u = o.n % 10;
    ok(bestForm(sc, 3) === `${t} ${t === 1 ? 'ten' : 'tens'} + ${u} ${u === 1 ? 'one' : 'ones'} = ${o.n}`, `L3 best form for ${o.n}`);
  }
  ok(bestForm([10, 10, 1, 1, 1], 3) === '2 tens + 3 ones = 23', 'best form 2 tens + 3 ones = 23');
  // level 4: k scoops of size, sizes on the dial
  const L4 = LEVELS[3];
  ok(L4.orders.map((o) => `${o.k}x${o.size}`).join() === '3x2,4x5,2x10,5x3,3x4,6x2', 'L4 orders match the design');
  for (const o of L4.orders) {
    ok(L4.sizes.includes(o.size) && o.n === o.k * o.size, `L4 ${o.k} scoops of ${o.size} = ${o.n}`);
    ok(bestForm(Array(o.k).fill(o.size), 4) === `${o.k} × ${o.size} = ${o.n}`, `L4 best form ${o.k} × ${o.size}`);
    ok(addForm(Array(o.k).fill(o.size)) === `${Array(o.k).fill(o.size).join(' + ')} = ${o.n}`, `L4 add form for ${o.n}`);
  }
  ok(bestForm([5, 5, 5, 5], 4) === '4 × 5 = 20' && addForm([5, 5, 5, 5]) === '5 + 5 + 5 + 5 = 20', '5 + 5 + 5 + 5 = 20 becomes 4 × 5 = 20');
  // level 5: the factor table (design: 12 → 2,3,4 · 20 → 2,4,5 · 18 → 2,3 · 15 → 3,5 · spares 16 → 2,4 · 24 → 2,3,4)
  const L5 = LEVELS[4];
  const table = { 12: '2,3,4', 20: '2,4,5', 18: '2,3', 15: '3,5', 16: '2,4', 24: '2,3,4' };
  for (const [n, want] of Object.entries(table)) ok(validSizes(Number(n), L5_SIZES).join() === want, `L5 factor table ${n} → ${want}`);
  ok(L5.orders.map((o) => o.n + (o.again ? '★' : '')).join() === '12,12★,20,20★,18,15', 'L5 orders 12, 12★, 20, 20★, 18, 15');
  for (const o of L5.orders) ok(validSizes(o.n, L5_SIZES).length >= 1, `L5 ${o.n} can be made`);
  // every ★ order: same number as the one before, and ≥ 2 valid sizes, so a different scoop always exists
  L5.orders.forEach((o, i) => {
    if (!o.again) return;
    ok(i > 0 && L5.orders[i - 1].n === o.n, `★ ${o.n} follows the same number`);
    for (const used of validSizes(o.n, L5_SIZES)) ok(validSizes(o.n, L5_SIZES, used).length >= 1, `★ ${o.n} after ${used}s still has another scoop`);
  });
  // 12 with 5s jumps over (10 → 15): the design's example
  ok(!validSizes(12, [5]).length && marks([[5, 3]]).join() === '5,10,15', '5s jump over 12');
  // judge: exact / over / under / same
  ok(judge(L5, { n: 12 }, [3, 3, 3, 3], 2).kind === 'exact', 'judge: 4 × 3 = 12 is exact after 2s');
  ok(judge(L5, { n: 12, again: true }, [2, 2, 2, 2, 2, 2], 2).kind === 'same', 'judge: same scoop as last time');
  const ov = judge(L2, { n: 12, size: 5 }, [5, 5, 5]);
  ok(ov.kind === 'over' && ov.diff === 3, 'judge: 15 for 12 is 3 too many');
  const un = judge(L2, { n: 12, size: 2 }, [2, 2, 2, 2, 2]);
  ok(un.kind === 'under' && un.diff === 2, 'judge: 10 for 12 is 2 too few');
  ok(judge(L4, { n: 20, size: 5, k: 4 }, [5, 5, 5, 5, 5]).scoopDiff === 1, 'judge: 5 scoops of 5 is 1 scoop too many');
  // every level's plan makes every order exactly, and a ★ order plan never reuses the last size
  for (const L of LEVELS) {
    let last = {};
    for (const o of L.orders) {
      const p = plan(L, o, o.again ? last[o.n] : null);
      const sc = p.flatMap(([s, k]) => Array(k).fill(s));
      ok(p.length > 0 && p.every(([s, k]) => L.sizes.includes(s) && Number.isInteger(k) && k > 0), `L${L.id} plan for ${o.n} uses the level's sizes`);
      const j = judge(L, o, sc, o.again ? last[o.n] : null);
      ok(j.kind === 'exact', `L${L.id} plan for ${o.n} is exact (${j.kind})`);
      if (L.mode === 'factors') last[o.n] = sc[0];
      ok(o.n <= mugRows(L) * 10 && marks(p).length <= 120, `L${L.id} ${o.n} fits the mug`);
    }
    // one extra scoop of the biggest size still fits in the mug (so an overshoot is visible)
    ok(Math.max(...L.orders.map((o) => o.n)) + Math.max(...L.sizes) <= Math.max(mugRows(L) * 10, 20) || L.mode === 'free', `L${L.id} mug has room for an overshoot`);
  }
  ok(customerOrder(L5).join() === '0,0,1,1,2,3', '★ orders bring the same customer back');
  ok([3, 6, 10, 11, 20, 23, 50, 52, 70, 100].map(frameFor).join() === '10,10,10,20,20,50,50,100,100,100', 'frame sizes 10/20/50/100');
  for (const L of LEVELS) for (const o of L.orders) ok(o.n + Math.max(...L.sizes) <= 100 || o.n === 100, `L${L.id} ${o.n} + one more scoop still fits 100`);
  return { ok: errors.length === 0, errors, checks };
}
