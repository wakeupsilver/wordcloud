// MAKEY HOLIDAY — play/games/robo-reindeer.js  ·  "Robo-Reindeer" (docs/GAME-DESIGN.md §6)
// Program Bolt the robot reindeer. Arrow pads snap arrow blocks into a code line, SPACE runs it, CLICK undoes the
// last block. Bolt walks the snowy grid block by block (the running block lifts and glows), picks up every gift,
// or bonks a tree and you debug. Level 4 wraps the code line in a REPEAT ×N bracket: loops.
// Remix (BEND, "Build-a-Board"): W opens the panel; EDIT mode stamps trees / gifts / Bolt on the board, TRY IT codes it.
// Pure logic (parse, run, bfs, solveLoop, selfTest) is exported and has no DOM / three.js use.

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'robo-reindeer', title: 'Robo-Reindeer', pathway: 'holiday',
  controls: ['up', 'down', 'left', 'right', 'space', 'click', 'w'],
  modes: ['play', 'remix'],
};
const PAD_KEYS = ['up', 'down', 'left', 'right', 'space', 'click'];

/* ───────────────────────────── pure logic ───────────────────────────── */

export const DIRS = Object.freeze({ up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] });
export const ARROW = Object.freeze({ up: '↑', down: '↓', left: '←', right: '→' });
const ORDER = ['up', 'right', 'down', 'left'];
const kxy = (x, y) => x + ',' + y;

/** 'row y5/…/row y0' → { w, h, start:[x,y], gifts:[[x,y]], trees:[[x,y]] }  (y = 0 is the front row) */
export function parse(src) {
  const rows = src.split('/');
  const h = rows.length, w = rows[0].length;
  const b = { w, h, start: [0, 0], gifts: [], trees: [] };
  rows.forEach((row, i) => {
    const y = h - 1 - i;
    [...row].forEach((ch, x) => {
      if (ch === 'R') b.start = [x, y];
      else if (ch === 'G') b.gifts.push([x, y]);
      else if (ch === 'T') b.trees.push([x, y]);
    });
  });
  return b;
}

/** One block from (x, y): → { tiles:[[x,y]…] (1, or several when ICY), bonk: null | { x, y, why:'tree'|'edge' } } */
export function stepMove(b, x, y, dir, o = {}) {
  const [dx, dy] = DIRS[dir];
  const trees = b._trees || new Set(b.trees.map(([a, c]) => kxy(a, c)));
  const max = o.icy ? (o.wrap ? (dx ? b.w : b.h) - 1 : 99) : 1;
  const tiles = [];
  let cx = x, cy = y;
  for (let i = 0; i < max; i++) {
    let nx = cx + dx, ny = cy + dy;
    if (o.wrap) { nx = (nx + b.w) % b.w; ny = (ny + b.h) % b.h; }
    const out = nx < 0 || ny < 0 || nx >= b.w || ny >= b.h;
    const hit = !out && trees.has(kxy(nx, ny));
    if (out || hit) { if (i === 0) return { tiles, bonk: { x: nx, y: ny, why: out ? 'edge' : 'tree' } }; break; }
    cx = nx; cy = ny; tiles.push([cx, cy]);
  }
  return { tiles, bonk: null };
}

/**
 * Run a program: the body runs `repeat` times. → { result:'solved'|'bonk'|'short', steps:[{ dir, block, lap, tiles }],
 *   bonk:{ x, y, why, block, lap } | null, x, y, mask (gifts collected, bitmask), got:n }
 */
export function run(b, body, repeat = 1, o = {}, from = null) {
  const gi = new Map(b.gifts.map(([x, y], i) => [kxy(x, y), i]));
  let [x, y] = from ? [from.x, from.y] : b.start;
  let mask = from ? from.mask : 0;
  const steps = [];
  const all = (1 << b.gifts.length) - 1;
  for (let lap = 0; lap < repeat; lap++) {
    for (let bi = 0; bi < body.length; bi++) {
      const mv = stepMove(b, x, y, body[bi], o);
      if (mv.bonk) return { result: 'bonk', steps, bonk: { ...mv.bonk, block: bi, lap }, x, y, mask, got: popcount(mask) };
      for (const [tx, ty] of mv.tiles) { const g = gi.get(kxy(tx, ty)); if (g != null) mask |= 1 << g; }
      [x, y] = mv.tiles[mv.tiles.length - 1];
      steps.push({ dir: body[bi], block: bi, lap, tiles: mv.tiles });
    }
  }
  return { result: mask === all && b.gifts.length ? 'solved' : 'short', steps, bonk: null, x, y, mask, got: popcount(mask) };
}
const popcount = (m) => { let n = 0; while (m) { n += m & 1; m >>>= 1; } return n; };

/** Shortest program from a state (default: the start, no gifts). → [dirs] or null (none within maxLen). */
export function bfsFrom(b, sx, sy, mask0, o = {}, maxLen = 14) {
  const gi = new Map(b.gifts.map(([x, y], i) => [kxy(x, y), i]));
  const all = (1 << b.gifts.length) - 1;
  if (mask0 === all) return [];
  b = { ...b, _trees: new Set(b.trees.map(([a, c]) => kxy(a, c))) };
  const seen = new Set([sx + ',' + sy + ',' + mask0]);
  let frontier = [{ x: sx, y: sy, m: mask0, path: [] }];
  for (let d = 0; d < maxLen && frontier.length; d++) {
    const next = [];
    for (const s of frontier) {
      for (const dir of ORDER) {
        const mv = stepMove(b, s.x, s.y, dir, o);
        if (mv.bonk) continue;
        let m = s.m;
        for (const [tx, ty] of mv.tiles) { const g = gi.get(kxy(tx, ty)); if (g != null) m |= 1 << g; }
        const [nx, ny] = mv.tiles[mv.tiles.length - 1];
        const path = [...s.path, dir];
        if (m === all) return path;
        const key = nx + ',' + ny + ',' + m;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ x: nx, y: ny, m, path });
      }
    }
    frontier = next;
  }
  return null;
}
export const bfs = (b, o = {}, maxLen = 14) => bfsFrom(b, b.start[0], b.start[1], 0, o, maxLen);

/** Shortest loop body (≤ slots blocks, run `repeat` times) that solves the board; optional fixed prefix. */
export function solveLoop(b, slots, repeat, o = {}, prefix = []) {
  for (let len = Math.max(1, prefix.length); len <= slots; len++) {
    const free = len - prefix.length;
    for (let n = 0; n < Math.pow(4, free); n++) {
      const body = prefix.slice();
      let k = n;
      for (let i = 0; i < free; i++) { body.push(ORDER[k % 4]); k = Math.floor(k / 4); }
      if (run(b, body, repeat, o).result === 'solved') return body;
    }
  }
  return null;
}

const A = (s) => s.split(' ').map((c) => ({ '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' }[c]));
export const LEVELS = [
  { n: 1, title: 'FIRST STEPS', guided: true, limit: 0,
    lines: ['Press the glowing arrow, then RUN.', 'Bolt walks to the gift!'],
    puzzles: [
      { id: '1a', map: '....../....../....../..RG../....../......', short: 1 },
      { id: '1b', map: '....../....../...G../...R../....../......', short: 1 },
      { id: '1c', map: '....../....../.GR.../....../....../......', short: 1 },
      { id: '1d', map: '....../...G../....../...R../....../......', short: 2 },
    ] },
  { n: 2, title: 'PLAN A PATH', limit: 10,
    lines: ['Plan the whole path, then RUN.', 'Up to 10 blocks. A bump? Fix it!'],
    puzzles: [
      { id: '2a', map: '....../....../....../R...G./....../......', short: 4 },
      { id: '2b', map: '....../....G./....../....../.R..../......', short: 6 },
      { id: '2c', map: 'G...../....../....../....../....../.....R', short: 10 },
      { id: '2d', map: '....../..G.../..T.../..R.../....../......', short: 4 },
      { id: '2e', map: '....../.TTT../.TGT../.T.T../...R../......', short: 3 },
    ] },
  { n: 3, title: 'BUGS AND GIFTS', limit: 10,
    lines: ['Two gifts, more trees, and a bug!', 'CLICK takes the last block back.'],
    puzzles: [
      { id: '3a', map: '....../.G..G./....../....../...R../......', short: 7 },
      { id: '3b', map: '....../.TTTG./...T../.T.T../RT..../......', short: 9 },
      { id: '3c', map: '....../..G.../TTT.T./....../R...../......', short: 7, pre: A('↑ → → → ↑ ↑ →') },
      { id: '3d', map: 'G....G/.TTTT./....../.TTTT./....../R.....', short: 10, after: 'Phew, that is a long program…' },
    ] },
  { n: 4, title: 'LOOP LAB', loop: true,
    lines: ['Your blocks run again and again!', 'REPEAT ×5 means 5 laps.'],
    puzzles: [
      { id: '4a', map: '....../....../....../....../....../RGGGGG', slots: 1, repeat: 5, short: 1 },
      { id: '4b', map: '....G./...G../..G.../.G..../R...../......', slots: 2, repeat: 4, short: 2 },
      { id: '4c', map: '.....G/....GT/...GT./..GT../.GT.../RT....', slots: 2, repeat: 5, short: 2 },
      { id: '4d', map: '....../....../....../....G./T.G.../R.....', slots: 3, repeat: 2, short: 3 },
    ] },
];

/** Node-runnable checks of every puzzle row. → { ok, fails:[…] } */
export function selfTest() {
  const fails = [];
  for (const L of LEVELS) for (const P of L.puzzles) {
    const b = parse(P.map);
    const sol = L.loop ? solveLoop(b, P.slots, P.repeat) : bfs(b);
    if (!sol) { fails.push(P.id + ': no solution'); continue; }
    if (sol.length !== P.short) fails.push(`${P.id}: shortest ${sol.length} ≠ ${P.short}`);
    if (run(b, sol, P.repeat || 1).result !== 'solved') fails.push(P.id + ': solution does not solve');
    if (L.limit && sol.length > L.limit) fails.push(P.id + ': over the slot limit');
    if (b.trees.length > 12) fails.push(P.id + ': more than 12 trees');
  }
  const c = parse(LEVELS[2].puzzles[2].map);
  if (run(c, A('↑ → → → ↑ ↑ →')).result !== 'short') fails.push('3c: the buggy program should end short');
  if (run(c, A('↑ → → → ↑ ↑ ←')).result !== 'solved') fails.push('3c: the fixed program should solve');
  if (run(parse(LEVELS[3].puzzles[2].map), A('→ ↑'), 5).result !== 'bonk') fails.push('4c: → ↑ should bonk');
  const r = run(parse(LEVELS[1].puzzles[3].map), A('↑ ↑'));
  if (r.result !== 'bonk' || r.bonk.block !== 0 || r.bonk.why !== 'tree') fails.push('2d: ↑ should bonk the tree at block 1');
  const wrapB = parse('....../....../....../....../....../.....R'.replace('.....R', 'G....R'));
  if (run(wrapB, ['right'], 1, { wrap: true }).result !== 'solved') fails.push('wrap: → should wrap to the gift');
  const icyB = parse('....../....../....../....../....../R...GT');
  if (run(icyB, ['right'], 1, { icy: true }).result !== 'solved') fails.push('icy: → should slide to the tree');
  return { ok: !fails.length, fails };
}

/* ───────────────────────────── the game ───────────────────────────── */

const INK = '#1f1a2e';
const STEP_C = '#2fa8e8';
const GIFT_COLS = [F.HOLIDAY.berry, F.HOLIDAY.holly, F.HOLIDAY.gold, F.HOLIDAY.ice, F.HOLIDAY.candy, '#9a47ff'];
const TS = 1.6, TOP = 0.47;
const MAX_TREES = 12, MAX_GIFTS = 6, BOLT_S = 1.32;
const CHEERS = ['SOLVED!', 'HO HO HO!', 'BEEP BOOP YES!', 'NICE CODE!', 'GIFTS GOT!', 'JINGLE!'];

const CSS = `
.rr-code{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:18px 16px 12px 18px;
  background:#fff;color:${INK};border:5px solid ${INK};border-radius:22px;box-shadow:6px 6px 0 ${INK};min-width:600px;max-width:calc(100% - 20px);justify-content:center;transition:opacity .2s}
.rr-code[hidden]{display:none}
.rr-say{position:absolute;left:18px;top:26px;max-width:330px;z-index:1}
.rr-say[hidden]{display:none}
.rr-say::after{content:'';position:absolute;right:-16px;top:28px;border:10px solid transparent;border-left:14px solid #1f1a2e}
.rr-code__kick{position:absolute;top:-20px;left:16px;display:flex;align-items:center;gap:8px;padding:3px 12px 4px;background:#ff8a1e;color:#fff;border:4px solid ${INK};border-radius:10px;
  transform:rotate(-3deg);font-family:'Bungee','Arial Black',sans-serif;font-size:18px;text-shadow:2px 2px 0 ${INK};box-shadow:3px 3px 0 ${INK};white-space:nowrap}
.rr-code__count{font-family:'Silkscreen','Courier New',monospace;font-size:18px;padding:0 8px;border-radius:7px;background:${INK};text-shadow:none}
.rr-loop{position:relative;display:flex;align-items:center;gap:0}
.rr-bracket{position:relative}
.rr-loop.is-loop .rr-bracket{padding:12px 16px 10px 14px;border:6px solid #9f44fb;border-right:none;border-radius:16px 0 0 16px;background:#f4ecff}
.rr-loop.is-loop .rr-bracket::after{content:'';position:absolute;right:-2px;top:-6px;width:18px;height:6px;background:#9f44fb;box-shadow:0 calc(100% + 0px) 0 #9f44fb}
.rr-loop__tag,.rr-loop__lap{display:none;white-space:nowrap;font-family:'Bungee','Arial Black',sans-serif;font-size:18px;line-height:1.1;
  padding:5px 10px 6px;border-radius:12px;border:3px solid ${INK};text-align:center}
.rr-loop.is-loop .rr-loop__tag{display:flex;flex-direction:column;align-items:center;margin-right:-4px;z-index:1;background:#9f44fb;color:#fff;text-shadow:2px 2px 0 ${INK};box-shadow:3px 3px 0 ${INK}}
.rr-loop__tag b{font-size:30px;line-height:1}
.rr-loop.is-loop .rr-loop__lap{display:block;margin-left:10px;background:#fff;color:${INK};box-shadow:2px 2px 0 ${INK};transition:background .2s}
.rr-loop__lap.is-tick{animation:rr-pop .35s ease-out;background:#ffcf33}
.rr-loop__lap.is-bump{background:#ffd0d6}
.rr-chips{display:flex;gap:9px;align-items:center;min-height:66px}
.rr-slot,.rr-chip{position:relative;flex:none;width:60px;height:60px;border-radius:15px;display:grid;place-items:center}
.rr-slot{border:3px dashed #b9b2cc;background:#f3f0fa}
.rr-chip{border:4px solid ${INK};background:${STEP_C};color:#fff;font-family:'Bungee','Arial Black',sans-serif;font-size:34px;line-height:1;
  text-shadow:0 2px 0 ${INK},2px 0 0 ${INK},-2px 0 0 ${INK},0 -2px 0 ${INK};
  box-shadow:0 5px 0 ${INK},inset 0 -6px 0 rgba(0,0,0,.18),inset 0 4px 0 rgba(255,255,255,.35);transition:transform .18s ease-out,background .18s,opacity .18s}
.rr-chip__n{position:absolute;top:-13px;left:-11px;min-width:26px;height:26px;padding:0 5px;border-radius:13px;background:${INK};color:#fff;border:2px solid #fff;
  font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:18px;line-height:22px;text-align:center;text-shadow:none}
.rr-chip.is-new{animation:rr-pop .3s ease-out}
.rr-chip.is-done{background:#9fd6f5;opacity:.8}
.rr-chip.is-run{background:#ffcf33;color:#fff;transform:translateY(-12px) scale(1.1);z-index:2;
  box-shadow:0 5px 0 ${INK},0 0 0 4px #fff,0 0 24px 8px rgba(255,207,51,.9)}
.rr-chip.is-run::after{content:'▼';position:absolute;top:-34px;left:50%;transform:translateX(-50%);font-size:20px;color:#ff8a1e;text-shadow:0 2px 0 ${INK}}
.rr-chip.is-bug{outline:5px solid #ff2a36;outline-offset:3px;animation:rr-shake .5s ease-out}
.rr-chip.is-bug::before{content:'OOPS';position:absolute;bottom:-30px;left:50%;transform:translateX(-50%);padding:1px 6px;border-radius:8px;background:#ff2a36;color:#fff;
  border:2px solid ${INK};font-family:'Fjalla One',sans-serif;font-size:18px;line-height:20px;text-shadow:none}
.rr-chip.is-ghost{background:rgba(255,207,51,.18);border:4px dashed #e0a800;color:#e0a800;text-shadow:none;box-shadow:none;animation:rr-breathe 1.6s ease-in-out infinite}
.rr-chip.is-fly{animation:rr-fly .35s ease-in forwards}
.rr-keys{display:flex;flex-direction:column;gap:8px;padding-left:12px;border-left:3px dashed #d9d3e6}
.rr-key{display:flex;align-items:center;gap:8px;padding:3px 12px 4px 4px;border-radius:12px;border:3px solid ${INK};background:#fff;
  font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:20px;letter-spacing:.03em;white-space:nowrap;box-shadow:2px 2px 0 ${INK}}
.rr-key .s25-key{min-width:30px;height:28px;font-size:14px}
.rr-key--run.is-ready{background:#8ec640;animation:rr-breathe 1.4s ease-in-out infinite}
.rr-key--run.is-busy{background:#ffcf33}
.rr-code.is-edit .rr-chips,.rr-code.is-edit .rr-loop{display:none}
.rr-edit{display:none;margin-top:8px;font-family:'Lexend','Segoe UI',sans-serif;font-weight:600;font-size:20px;line-height:1.3;max-width:520px}
.rr-code.is-edit .rr-edit{display:block}
.rr-stamp{display:inline-block;padding:0 8px;border-radius:8px;background:#f3f0fa;border:2px solid ${INK};font-family:'Fjalla One',sans-serif;font-size:18px}
.rr-stamp.is-on{background:#ffcf33}
.rr-gear{display:inline-flex;align-items:center;gap:8px;padding:5px 14px 6px;border-radius:999px;background:#ffcf33;color:${INK};border:4px solid ${INK};
  box-shadow:3px 3px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:20px;animation:rr-pop .4s ease-out}
.rr-gear b{font-size:26px;line-height:1}
.rr-sm .rr-code{min-width:0;gap:8px;padding:14px 10px 8px 12px;bottom:8px}
.rr-sm .rr-chips{gap:6px;min-height:50px}
.rr-sm .rr-slot,.rr-sm .rr-chip{width:44px;height:44px;border-radius:11px;font-size:26px}
.rr-sm .rr-chip__n{min-width:22px;height:22px;line-height:18px;top:-11px;left:-9px}
.rr-sm .rr-keys{gap:5px;padding-left:8px}
.rr-sm .rr-key{font-size:18px;padding:2px 8px 2px 3px}
.rr-sm .rr-key .s25-key{min-width:26px;height:24px;font-size:12px}
.rr-sm .rr-loop__tag b{font-size:24px}
.rr-sm .rr-loop.is-loop .rr-bracket{padding:9px 10px 7px 10px}
.rr-sm .rr-say{max-width:240px;left:10px;top:20px;font-size:18px;padding:10px 14px 11px}
.rr-sm .rr-edit{font-size:18px;max-width:380px}
@keyframes rr-pop{0%{transform:scale(.6)}60%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes rr-shake{15%{transform:translateX(-6px) rotate(-5deg)}35%{transform:translateX(6px) rotate(4deg)}55%{transform:translateX(-4px) rotate(-2deg)}75%{transform:translateX(2px)}100%{transform:none}}
@keyframes rr-breathe{50%{transform:translateY(-3px)}}
@keyframes rr-fly{to{transform:translate(30px,-70px) rotate(25deg);opacity:0}}
.s25[data-motion=reduced] .rr-chip,.s25[data-motion=reduced] .rr-key,.s25[data-motion=reduced] .rr-gear,.s25[data-motion=reduced] .rr-loop__lap{animation:none!important;transition:none}
.s25[data-motion=reduced] .rr-chip.is-run{transform:none}
`;

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const S = createStage25d(root, kit, {
    ...F.stageLook('coding'),
    label: 'A snowy game board with Bolt the robot reindeer, little Christmas trees and gifts, and a code line of arrow blocks under it',
    rail: [
      { key: 'up', label: 'STEP', color: STEP_C }, { key: 'down', label: 'STEP', color: STEP_C },
      { key: 'left', label: 'STEP', color: STEP_C }, { key: 'right', label: 'STEP', color: STEP_C },
      { key: 'space', label: 'RUN', color: '#8ec640' },
      { key: 'click', label: 'UNDO', color: '#ff5fa2' },
      ...(remix ? [{ key: 'w', label: 'SETTINGS', color: F.HOLIDAY.bend }] : []),
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: remix
      ? [{ id: 'gifts', label: 'GIFTS', value: '0/0' }, { id: 'saved', label: 'SAVED', value: 0 }]
      : [{ id: 'puzzle', label: 'PUZZLE', value: '1/4' }, { id: 'gifts', label: 'GIFTS', value: '0/1' }, { id: 'gears', label: 'GEARS', value: 0 }],
    camera: { fov: 24, tilt: 34, target: [0, 0.4, 1.3], fit: [16.4, 13.4], sway: 0.12 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  const doc = S.view.ownerDocument;
  const rm = () => S.reducedMotion;
  /** S.notYet with a shout that reads on the pale snow board (the kit's pink is too light here). */
  const notYet = (k, o = {}) => {
    const r = S.notYet(k, { ...o, shout: false });
    if (o.shout !== false) S.shout(o.shout || 'NOT YET!', null, { color: '#9f44fb', size: 42 });
    return r;
  };
  const tScale = () => Math.max(1, (kit.settings && kit.settings.timeScale) || 1);
  F.dressBezel(S, { kicker: F.HOLIDAY.berry });
  const style = doc.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);

  // ── the set ──
  F.winterBackdrop(S, { frame: 'coding', pines: [[-14, -9, 1.1], [-17.5, -14, 1.3], [-12, -16, 0.9], [-20, -5, 1], [14, -10, 1.15], [18, -15, 1.35], [12.5, -18, 0.95], [21, -6, 1], [-7, -20, 1], [8, -22, 1.1]] });
  const snow = F.snowfall(S, { count: 80, center: [0, 0, -2] });
  F.snowman(S, { at: [-8.3, 0, 0.6], h: 2.6, ry: 0.5 });
  const sleigh = F.sleigh(S, { at: [8.6, 0, -2.6], ry: -0.95, scale: 0.78 });
  F.giftPile(S, { at: [8.9, 0, 1.6], items: [[0, 0, 0.8, F.HOLIDAY.candy, 0.3], [0.9, 0.3, 0.6, F.HOLIDAY.gold, -0.2], [0.3, -0.8, 0.55, '#9a47ff', 0.6]] });
  const BZ = -0.8;
  const board = S.group({ at: [0, 0, BZ] });
  // candy-striped posts at the back corners hold an arch of bulbs: one lights per gift collected
  const postParts = [];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) postParts.push({ g: new T.CylinderGeometry(0.15, 0.15, 0.48, 10), at: [sx * 5.4, 0.24 + i * 0.48, BZ - 5.3], color: i % 2 ? '#ffffff' : F.HOLIDAY.berry });
    postParts.push({ g: new T.SphereGeometry(0.24, 12, 8), at: [sx * 5.4, 3.5, BZ - 5.3], color: F.HOLIDAY.gold });
  }
  F.toy(S, postParts);
  const bulbs = F.stringLights(S, { points: [[-5.4, 3.4, BZ - 5.3], [0, 4.4, BZ - 5.7], [5.4, 3.4, BZ - 5.3]], sag: 1.4, count: 10, lit: false });

  // board: plinth + instanced snow tiles + start pad
  const plinth = S.box(1, 1, 1, { color: '#4a50b8', parent: board });
  const lip = S.box(1, 1, 1, { color: '#e9efff', parent: board });
  const tiles = S.instanced(S.geo.box(TS * 0.9, 0.22, TS * 0.9, 0.07), S.mat('#ffffff'), 64, { parent: board, colors: true });
  const pad = S.box(TS * 0.8, 0.05, TS * 0.8, { r: 0.02, color: '#ff8a1e', parent: board });
  const padDot = S.cyl(TS * 0.24, TS * 0.24, 0.06, { color: '#ffcf33', parent: board, seg: 20 });
  const cursor = S.box(TS * 0.98, 0.1, TS * 0.98, { parent: board, mat: S.mat('#ffcf33', { transparent: true, opacity: 0.75 }) });
  cursor.visible = false;
  const trees = Array.from({ length: MAX_TREES }, () => { const t = F.xmasTree(S, { h: 2.1, ornaments: 0, star: false, pool: false, parent: board }); t.obj.visible = false; return t; });
  const gifts = Array.from({ length: MAX_GIFTS }, (_, i) => { const g = F.gift(S, { size: 0.82, color: GIFT_COLS[i], parent: board, ry: (i % 3 - 1) * 0.3 }); g.obj.visible = false; return g; });
  const prints = S.instanced(S.geo.cyl(0.1, 0.12, 0.03, 10), S.mat('#5f6fc0'), 220, { parent: board });
  const ghosts = S.instanced(S.geo.cyl(0.12, 0.14, 0.04, 10), S.mat('#ffcf33', { basic: true }), 120, { parent: board });

  // ── Bolt, the robot reindeer (faces +z = toward you at rotation 0) ──
  const bolt = (() => {
    const RB = (w, h, d, r) => S.geo.box(w, h, d, r).clone();
    const g = S.group({ parent: board });
    const rig = S.group({ parent: g });        // squash / lean / spin
    const steel = '#d6def2', steelD = '#9aa7cf', copper = '#c97a3d';
    const parts = [
      { g: RB(0.8, 0.55, 1.1, 0.16), at: [0, 0.78, 0], color: steel },
      { g: RB(0.84, 0.12, 0.66, 0.05), at: [0, 1.06, -0.06], color: '#ff8a1e' },
      { g: RB(0.5, 0.3, 0.06, 0.03), at: [0, 0.8, 0.56], color: INK },
      { g: new T.SphereGeometry(0.075, 10, 8), at: [0, 0.82, 0.6], color: '#ff5fa2' },
      { g: new T.ConeGeometry(0.11, 0.26, 8), at: [0, 0.96, -0.62], rot: [-2.0, 0, 0], color: '#ffffff' },
      { g: new T.CylinderGeometry(0.14, 0.17, 0.4, 10), at: [0, 1.1, 0.42], rot: [0.45, 0, 0], color: steelD },
      { g: new T.TorusGeometry(0.19, 0.075, 8, 18), at: [0, 1.04, 0.38], rot: [1.15, 0, 0], color: F.HOLIDAY.berry },
      { g: RB(0.14, 0.34, 0.06, 0.03), at: [0.17, 0.86, 0.55], rot: [0.2, 0, -0.25], color: F.HOLIDAY.berry },
    ];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      parts.push({ g: new T.CylinderGeometry(0.085, 0.085, 0.5, 8), at: [sx * 0.27, 0.3, sz * 0.36], color: steelD });
      parts.push({ g: new T.CylinderGeometry(0.13, 0.13, 0.1, 10), at: [sx * 0.27, 0.05, sz * 0.36], color: INK });
      parts.push({ g: new T.SphereGeometry(0.05, 8, 6), at: [sx * 0.41, 0.85, sz * 0.32], color: F.HOLIDAY.gold });
    }
    F.toy(S, parts, { parent: rig });
    const head = S.group({ parent: rig, at: [0, 1.34, 0.5] });
    const hp = [
      { g: RB(0.58, 0.48, 0.56, 0.14), at: [0, 0, 0], color: steel },
      { g: RB(0.38, 0.28, 0.32, 0.09), at: [0, -0.08, 0.34], color: '#eef2fc' },
      { g: RB(0.5, 0.16, 0.05, 0.04), at: [0, 0.08, 0.285], color: INK },
      { g: new T.SphereGeometry(0.055, 10, 8), at: [-0.12, 0.08, 0.31], color: '#2ee6e6' },
      { g: new T.SphereGeometry(0.055, 10, 8), at: [0.12, 0.08, 0.31], color: '#2ee6e6' },
    ];
    for (const s of [-1, 1]) {
      hp.push({ g: new T.ConeGeometry(0.09, 0.28, 8), at: [s * 0.34, 0.1, -0.06], rot: [0, 0, -s * 1.25], color: steelD });
      hp.push({ g: new T.CylinderGeometry(0.035, 0.05, 0.52, 7), at: [s * 0.17, 0.46, -0.06], rot: [0, 0, -s * 0.38], color: copper });
      hp.push({ g: new T.CylinderGeometry(0.03, 0.04, 0.26, 7), at: [s * 0.3, 0.52, -0.03], rot: [0, 0, -s * 1.05], color: copper });
      hp.push({ g: new T.CylinderGeometry(0.03, 0.04, 0.22, 7), at: [s * 0.2, 0.62, 0.06], rot: [0.5, 0, -s * 0.2], color: copper });
      hp.push({ g: new T.SphereGeometry(0.055, 8, 6), at: [s * 0.27, 0.71, -0.06], color: F.HOLIDAY.gold });
      hp.push({ g: new T.SphereGeometry(0.045, 8, 6), at: [s * 0.42, 0.58, -0.03], color: F.HOLIDAY.gold });
    }
    F.toy(S, hp, { parent: head });
    const nose = S.sphere(0.1, { parent: head, at: [0, -0.06, 0.52], mat: S.mat('#ff2a36', { emissive: '#b0001a' }) });
    const glow = F.glowPoints(S, 1, { size: 0.95, parent: head });
    glow.set(0, 0, -0.06, 0.56, '#ff3b4f', 0.8); glow.count(1); glow.commit();
    const lump = S.sphere(0.2, { parent: head, at: [0, 0.34, -0.02], color: '#ffffff', sy: 0.6 });
    lump.scale.setScalar(0.001);
    g.scale.setScalar(BOLT_S);
    S.blob(g, { r: 0.8 });
    return { g, rig, head, nose, glow, lump, face: 0, faceTo: 0, headTo: 0, lumpK: 0, squash: 0, squashV: 0 };
  })();

  // ── the code line (DOM) ──
  const code = doc.createElement('div');
  code.className = 'rr-code';
  code.setAttribute('data-keys-ignore', '');
  code.innerHTML = `<div class="rr-code__kick">BOLT'S CODE <span class="rr-code__count"></span></div>
    <div class="rr-loop"><div class="rr-loop__tag"></div><div class="rr-bracket"><div class="rr-chips"></div></div><div class="rr-loop__lap"></div></div>
    <div class="rr-edit"></div>
    <div class="rr-keys"><div class="rr-key rr-key--run"><span class="s25-key">SPACE</span> <span class="rr-key__w">RUN</span></div><div class="rr-key rr-key--undo"><span class="s25-key">CLICK</span> UNDO</div></div>`;
  S.view.appendChild(code);
  const $ = (s) => code.querySelector(s);
  const chipsEl = $('.rr-chips'), loopEl = $('.rr-loop'), tagEl = $('.rr-loop__tag'), lapEl = $('.rr-loop__lap'), countEl = $('.rr-code__count');
  const runKey = $('.rr-key--run'), runWord = $('.rr-key__w'), editEl = $('.rr-edit');
  code.hidden = true;

  // ── state ──
  const startLevel = Math.max(1, Math.min(4, Number(ctx.level) || 1));
  const G = {
    phase: 'intro', level: startLevel, pi: 0, puzzle: null, board: parse('....../....../....../....../....../R.....'), prog: [], limit: 10, repeat: 1, guided: false, sol: [],
    bx: 0, by: 0, mask: 0, bug: -1, ghost: null, levelFailed: 0, failedRuns: 0, gears: 0, stars: [], completed: false,
    runId: 0, cheer: 0, onSolved: null, cx: 0, cy: 0, draft: null, undoStack: [], savedIdx: -1, solvedBoards: 0,
  };
  let alive = true;

  // ── helpers: grid ↔ board space ──
  const local = (x, y, up = 0) => { const b = G.board; return V3((x - (b.w - 1) / 2) * TS, TOP + up, ((b.h - 1) / 2 - y) * TS); };
  const world = (v) => board.localToWorld(v.clone());
  const angleOf = (d) => { const [dx, dy] = DIRS[d]; return Math.atan2(dx, -dy); };
  const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const giftAt = (x, y) => G.board.gifts.findIndex(([a, b]) => a === x && b === y);
  const treeAt = (x, y) => G.board.trees.findIndex(([a, b]) => a === x && b === y);
  const runOpts = () => (remix && bend ? { wrap: !!bend.get('wrap'), icy: !!bend.get('icy') } : {});
  const stepMs = () => (remix && bend ? bend.get('speed') * 1000 : 500) * tScale();

  function anim(ms, fn) {
    return new Promise((res) => {
      let t = 0; const dur = Math.max(1, ms) / 1000;
      fn(0);
      const off = S.onFrame((dt) => { t += dt; const k = Math.min(1, t / dur); fn(k); if (k >= 1) { off(); res(); } });
    });
  }
  const ease = (k) => 1 - Math.pow(1 - k, 2.2);

  // ── pins: what each key does, on the board ──
  const keyHtml = (k) => `<span class="s25-key">${S.keycap(k)}</span>`;
  let compact = false;
  const edgeAt = {
    up: () => world(V3(compact ? (G.board.w * TS) * 0.3 : 0, TOP, -(G.board.h * TS) / 2 - 1.1)),
    down: () => world(compact ? V3((G.board.w * TS) / 2 + 0.6, TOP, (G.board.h * TS) / 2 - 0.4) : V3(0, TOP, (G.board.h * TS) / 2 + 0.5)),
    left: () => world(V3(-(G.board.w * TS) / 2 - 0.55, TOP, 0)),
    right: () => world(V3((G.board.w * TS) / 2 + 0.55, TOP, 0)),
  };
  const edgePins = {};
  for (const d of ['up', 'down', 'left', 'right']) {
    edgePins[d] = S.pin(keyHtml(d), edgeAt[d], { html: true, cls: 's25-pill', anchor: d === 'left' ? 'right' : d === 'right' ? 'left' : d === 'up' ? 'bottom' : 'top' });
    edgePins[d].baseAnchor = edgePins[d].o.anchor;
    edgePins[d].show(false);
  }
  const setEdgeWords = (w) => { for (const d in edgePins) edgePins[d].set(w ? `${keyHtml(d)} ${w}` : keyHtml(d)); };
  // Bolt's speech bubble lives in the top-left corner of the view (always on screen, never over the board)
  const bubble = doc.createElement('div');
  bubble.className = 's25-bubble rr-say';
  bubble.setAttribute('role', 'status');
  bubble.innerHTML = '<span class="s25-bubble__who">BOLT SAYS</span><span class="rr-say__t"></span>';
  bubble.hidden = true;
  S.view.appendChild(bubble);
  let sayTok = 0;
  function say(text, ms = 3000) {
    const tok = ++sayTok;
    bubble.querySelector('.rr-say__t').textContent = text; bubble.hidden = false;
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    kit.after(ms * 1.2).then(() => { if (alive && tok === sayTok) bubble.hidden = true; });
  }
  const hush = () => { sayTok++; bubble.hidden = true; };
  const stampPin = F.keyPin(S, 'space', 'STAMP', () => world(local(G.cx, G.cy, 0.25)), { anchor: 'bottom', offset: [0, -6] });
  stampPin.show(false);

  // ── rail words follow the mode ──
  function railWord(key, word) {
    const b = [...S.shell.querySelectorAll('.s25-tool')].find((el) => (el.getAttribute('aria-label') || '').endsWith(`(${S.keycap(key)})`));
    if (!b) return;
    b.querySelector('.s25-tool__label').textContent = word;
    b.setAttribute('aria-label', `${word} (${S.keycap(key)})`);
  }
  const setRail = (edit) => { for (const d of ['up', 'down', 'left', 'right']) railWord(d, edit ? 'MOVE' : 'STEP'); railWord('space', edit ? 'STAMP' : 'RUN'); };

  // ── board building ──
  function loadBoard(b) {
    G.board = b;
    board.scale.setScalar(6 / Math.max(b.w, b.h));
    plinth.scale.set(b.w * TS + 0.7, 0.5, b.h * TS + 0.7); plinth.position.set(0, TOP - 0.47, 0.06);
    lip.scale.set(b.w * TS + 0.3, 0.12, b.h * TS + 0.3); lip.position.set(0, TOP - 0.2, 0);
    let i = 0;
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const p = local(x, y);
      tiles.set(i++, p.x, TOP - 0.11, p.z, 1, 1, 1, 0, (x + y) % 2 ? '#bcd3ff' : '#ffffff');
    }
    tiles.count(b.w * b.h); tiles.commit();
    placeProps();
    clearPrints(); clearGhost();
    bulbs.setAll(false);
    G.mask = 0; G.bug = -1;
    homeBolt(true);
  }
  function placeProps() {
    const b = G.board;
    trees.forEach((t, i) => {
      const at = b.trees[i];
      t.obj.visible = !!at;
      if (at) { const p = local(at[0], at[1]); t.obj.position.set(p.x, TOP - 0.02, p.z); t.obj.rotation.set(0, i * 1.3, 0); t.obj.scale.setScalar(1); }
    });
    gifts.forEach((g, i) => {
      const at = b.gifts[i];
      g.obj.visible = !!at;
      if (at) { const p = local(at[0], at[1]); g.obj.position.set(p.x, TOP, p.z); g.obj.scale.setScalar(1); g.close(); }
    });
    const s = local(b.start[0], b.start[1]);
    pad.position.set(s.x, TOP + 0.01, s.z); padDot.position.set(s.x, TOP + 0.02, s.z);
    pad.visible = padDot.visible = !!b.start;
  }
  function homeBolt(snap) {
    const b = G.board;
    G.bx = b.start[0]; G.by = b.start[1];
    const p = local(G.bx, G.by);
    if (snap) { bolt.g.position.copy(p); bolt.face = bolt.faceTo = 0; bolt.g.rotation.y = 0; }
    bolt.headTo = 0;
  }
  let nPrints = 0;
  function clearPrints() { nPrints = 0; prints.count(0); prints.commit(); }
  function addPrint(x, y, dir) {
    const p = local(x, y);
    const a = angleOf(dir), px = Math.cos(a) * 0.2, pz = -Math.sin(a) * 0.2;
    for (const s of [-1, 1]) if (nPrints < 220) prints.set(nPrints++, p.x + px * s, TOP + 0.005, p.z + pz * s, 1, 1, 1.3, a);
    prints.count(nPrints); prints.commit();
  }
  function clearGhost() { ghosts.count(0); ghosts.commit(); }
  function showGhostPath(tilesList) {
    let n = 0;
    for (const [x, y, dir] of tilesList) {
      const p = local(x, y), a = angleOf(dir), px = Math.cos(a) * 0.2, pz = -Math.sin(a) * 0.2;
      for (const s of [-1, 1]) if (n < 120) ghosts.set(n++, p.x + px * s, TOP + 0.01, p.z + pz * s, 1, 1, 1.3, a);
    }
    ghosts.count(n); ghosts.commit();
  }
  function lightBulbs() {
    const n = G.board.gifts.length, got = popcount(G.mask);
    const k = n ? Math.round((got / n) * bulbs.count) : 0;
    for (let i = 0; i < bulbs.count; i++) bulbs.setLit(i, i < k);
  }

  // ── the code line ──
  let flyNext = -1;
  function renderCode(newIdx = -1) {
    const n = G.prog.length;
    const slots = G.limit ? G.limit : Math.max(G.guided ? G.sol.length : 4, n + 1);
    chipsEl.textContent = '';
    for (let i = 0; i < Math.max(slots, n); i++) {
      const el = doc.createElement('div');
      if (i < n) {
        el.className = 'rr-chip' + (i === newIdx ? ' is-new' : '') + (i === G.bug ? ' is-bug' : '');
        el.innerHTML = `<span class="rr-chip__n">${i + 1}</span>${ARROW[G.prog[i]]}`;
      } else if (G.ghost && G.ghost.i === i) {
        el.className = 'rr-chip is-ghost';
        el.textContent = ARROW[G.ghost.d];
      } else el.className = 'rr-slot';
      chipsEl.appendChild(el);
    }
    countEl.textContent = G.limit ? `${n}/${G.limit}` : String(n);
    const loop = G.repeat > 1;
    loopEl.classList.toggle('is-loop', loop);
    tagEl.innerHTML = `REPEAT<b>×${G.repeat}</b>`;
    lapEl.textContent = `LAP 1/${G.repeat}`; lapEl.classList.remove('is-bump');
    updateRunKey();
  }
  const chipEl = (i) => chipsEl.children[i];
  function updateRunKey() {
    const ready = G.phase === 'play' && G.prog.length > 0 && (!G.guided || G.prog.length === G.sol.length);
    runKey.classList.toggle('is-ready', ready);
    runKey.classList.toggle('is-busy', G.phase === 'running');
    runWord.textContent = G.phase === 'running' ? 'RUNNING…' : G.phase === 'returning' ? 'GOING HOME' : G.phase === 'edit' ? 'STAMP' : 'RUN';
    S.rail.glow('space', ready && (G.guided || G.prog.length === (G.limit || 99)));
  }

  // ── guided glow (level 1) ──
  function glowNeed() {
    for (const d of ORDER) S.rail.glow(d, false);
    if (!G.guided || G.phase !== 'play') { updateRunKey(); return; }
    const need = G.sol[G.prog.length];
    if (need) S.rail.glow(need, true);
    G.ghost = need ? { i: G.prog.length, d: need } : null;     // the needed block waits as a ghost in the code line
    updateRunKey();
  }

  // ── actions ──
  function headPreview(d) {
    bolt.headTo = wrapA(angleOf(d) - bolt.face);
    if (Math.abs(bolt.headTo) > 2.2) bolt.headTo = Math.sign(bolt.headTo) * 1.3;   // can't look behind: a big turn says "that way-ish"
  }
  function addBlock(d) {
    if (G.guided) {
      const need = G.sol[G.prog.length];
      if (!need) { notYet(d, { right: 'space', shout: 'RUN IT!' }); say('My code is ready. Press SPACE to RUN!'); return; }
      if (d !== need) {
        notYet(d, { right: need }); headPreview(need); bolt.squashV -= 3;
        say(`The gift is that way: try ${ARROW[need]}!`, 2600);
        return;
      }
    }
    if (G.limit && G.prog.length >= G.limit) {
      notYet(d, { right: ['space', 'click'], shout: 'FULL!' });
      say(`My code line is full! RUN it, or UNDO a block.`);
      return;
    }
    G.prog.push(d);
    G.ghost = null;
    sfx.tick(); sfx.note(72 + ORDER.indexOf(d) * 2, 0.08, 'triangle', 0.14);
    glowNeed();
    renderCode(G.prog.length - 1);
    headPreview(d);
    bolt.squashV += 2.5;
    hush();
  }
  function undo() {
    if (!G.prog.length) { sfx.tick(); bolt.squashV -= 2; say('No blocks to take back yet.', 1800); return; }
    const i = G.prog.length - 1;
    const el = chipEl(i);
    G.prog.pop();
    if (G.bug >= G.prog.length) G.bug = -1;
    G.ghost = null;
    glowNeed();
    sfx.sweep(600, 300, 0.12, 'triangle', 0.12);
    if (el && !rm()) {
      el.classList.add('is-fly');
      const id = ++flyNext;
      kit.after(220).then(() => { if (alive && id === flyNext) renderCode(); });
    } else renderCode();
    bolt.headTo = G.prog.length ? wrapA(angleOf(G.prog[G.prog.length - 1]) - bolt.face) : 0;
  }

  async function runProgram() {
    if (!G.prog.length) {
      notYet('space', { right: ORDER, shout: 'ADD BLOCKS!' });
      say('Snap some arrow blocks in first!'); return;
    }
    if (G.guided && G.prog.length < G.sol.length) {
      const need = G.sol[G.prog.length];
      notYet('space', { right: need }); say(`One more block: ${ARROW[need]}`); return;
    }
    const id = ++G.runId;
    G.phase = 'running'; G.ghost = null; G.bug = -1;
    hush(); clearPrints(); clearGhost();
    for (const d of ORDER) S.rail.glow(d, false);
    renderCode();
    updateRunKey();
    const b = G.board, o = runOpts();
    const res = run(b, G.prog, G.repeat, o);
    sfx.sweep(300, 760, 0.16, 'triangle', 0.12);
    kit.hud.caption('[whirr] Bolt runs your code.', 1400);
    const ms = stepMs();
    let lastLap = 0, i = 0;
    for (const st of res.steps) {
      if (st.lap !== lastLap) { lastLap = st.lap; tickLap(st.lap); }
      markChip(st.block);
      sfx.note(64 + Math.min(20, i++), 0.09, 'square', 0.05);
      await stepBolt(st, ms);
      if (!alive || id !== G.runId) return;
    }
    if (res.result === 'bonk') {
      if (res.bonk.lap !== lastLap) tickLap(res.bonk.lap);
      markChip(res.bonk.block);
      await bonk(res.bonk, ms);
    } else if (res.result === 'short') await endShort(res);
    else await solved();
  }
  function tickLap(lap) {
    lapEl.textContent = `LAP ${lap + 1}/${G.repeat}`;
    lapEl.classList.remove('is-tick'); void lapEl.offsetWidth; lapEl.classList.add('is-tick');
    sfx.note(79, 0.1, 'triangle', 0.1);
  }
  function markChip(bi) {
    [...chipsEl.children].forEach((el, j) => {
      if (!el.classList.contains('rr-chip')) return;
      el.classList.toggle('is-run', j === bi);
      el.classList.toggle('is-done', j < bi);
    });
  }
  function clearChipMarks() { [...chipsEl.children].forEach((el) => el.classList.remove('is-run', 'is-done')); }

  async function turnTo(dir) {
    const to = angleOf(dir), from = bolt.face;
    const delta = wrapA(to - from);
    bolt.headTo = 0;
    if (Math.abs(delta) < 0.01) return;
    await anim(rm() ? 1 : 110, (k) => { bolt.face = from + delta * ease(k); });
    bolt.face = to;
  }
  async function stepBolt(st, ms) {
    await turnTo(st.dir);
    const per = Math.max(120, (ms * 0.82) / Math.max(1, st.tiles.length * 0.7));
    for (const [x, y] of st.tiles) {
      const from = bolt.g.position.clone(), to = local(x, y);
      const far = from.distanceTo(to) > TS * 1.5;           // WRAP: blink across the board
      const icy = runOpts().icy;
      await anim(per, (k) => {
        if (far) { bolt.g.scale.setScalar(BOLT_S * Math.abs(1 - 2 * k) + 0.01); if (k > 0.5) bolt.g.position.copy(to); return; }
        bolt.g.position.lerpVectors(from, to, icy ? k : ease(k));
        bolt.g.position.y = TOP + (rm() || icy ? 0 : Math.sin(Math.PI * k) * 0.55);
      });
      bolt.g.scale.setScalar(BOLT_S);
      bolt.g.position.copy(to);
      G.bx = x; G.by = y;
      if (!icy) bolt.squashV += 3;
      addPrint(x, y, st.dir);
      const gi = giftAt(x, y);
      if (gi >= 0 && !(G.mask & (1 << gi))) collect(gi);
      if (!alive) return;
    }
    await kit.after(ms * 0.12);
  }
  function collect(gi) {
    G.mask |= 1 << gi;
    const g = gifts[gi];
    g.open();
    sfx.good();
    S.burst(world(local(...G.board.gifts[gi], 0.9)), { count: 22, colors: [GIFT_COLS[gi], F.HOLIDAY.gold, '#ffffff'], up: 4, speed: 3, size: 0.6 });
    lightBulbs();
    S.hud.set('gifts', `${popcount(G.mask)}/${G.board.gifts.length}`); S.hud.flash('gifts');
  }
  async function bonk(bk, ms) {
    G.phase = 'returning';
    G.bug = bk.block;
    updateRunKey();
    const n = bk.block + 1;
    const dir = G.prog[bk.block];
    await turnTo(dir);
    const from = bolt.g.position.clone();
    const [dx, dy] = DIRS[dir];
    const lean = from.clone().add(V3(dx * TS * 0.32, 0, -dy * TS * 0.32));
    sfx.drum('kick', 0.5); sfx.miss();
    await anim(rm() ? 1 : 150, (k) => bolt.g.position.lerpVectors(from, lean, ease(k)));
    bolt.squashV += 6;
    S.bump(3);
    const ti = bk.why === 'tree' ? treeAt(bk.x, bk.y) : -1;
    if (ti >= 0) shakeTree(trees[ti]);
    bolt.lumpK = 1;
    S.burst(world(bolt.g.position.clone().add(V3(0, 2.1, 0))), { count: 18, colors: F.SNOW_BURST, up: 3, speed: 2, size: 0.5 });
    sfx.noise(0.15, { filter: 3000, gain: 0.08 });
    await anim(rm() ? 1 : 220, (k) => bolt.g.position.lerpVectors(lean, from, ease(k)));
    const what = bk.why === 'tree' ? 'a tree' : 'the edge of the board';
    kit.hud.caption(`[bonk] Bolt hit ${what} at block ${n}.`, 2600);
    const el = G.bug === bk.block && bk.block < G.prog.length ? chipEl(bk.block) : null;
    if (el) { el.classList.remove('is-run'); el.classList.add('is-bug'); }
    if (G.repeat > 1) { lapEl.textContent = `LAP ${bk.lap + 1} BONK!`; lapEl.classList.add('is-bump'); }
    S.shout('BONK!', world(bolt.g.position.clone().add(V3(0, 2.4, 0))), { color: '#ffffff', size: 44 });
    say(G.repeat > 1 ? `Lap ${bk.lap + 1}, block ${n} bumped ${what}! Fix the red block.` : `Oof! Block ${n} walked me into ${what}. UNDO back to the red block.`, 4200);
    countFail();
    await kit.after(1500);
    if (!alive) return;
    await walkHome();
  }
  function shakeTree(t) {
    const r0 = t.obj.rotation.z;
    anim(rm() ? 1 : 600, (k) => { t.obj.rotation.z = r0 + Math.sin(k * Math.PI * 4) * 0.12 * (1 - k); });
    S.burst(world(t.obj.position.clone().add(V3(0, 2, 0))), { count: 14, colors: F.SNOW_BURST, up: 2, speed: 2, size: 0.45 });
  }
  async function endShort(res) {
    G.phase = 'returning';
    updateRunKey();
    clearChipMarks();
    const left = G.board.gifts.length - popcount(G.mask);
    sfx.miss();
    kit.hud.caption(`[shrug] The code ended. ${left} gift${left > 1 ? 's' : ''} left.`, 2600);
    const h0 = bolt.headTo;
    anim(rm() ? 1 : 800, (k) => { bolt.headTo = h0 + Math.sin(k * Math.PI * 4) * 0.5; });
    bolt.squashV -= 4;
    say(`Hmm, ${left} gift${left > 1 ? 's' : ''} left! My footprints show where your code took me.`, 4200);
    const pins = [];
    const leftIdx = G.board.gifts.map((gp, gi) => gi).filter((gi) => !(G.mask & (1 << gi)));
    const dist = (gi) => Math.abs(G.board.gifts[gi][0] - G.bx) + Math.abs(G.board.gifts[gi][1] - G.by);
    const pinned = new Set(leftIdx.length > 2 ? [leftIdx.reduce((m, gi) => (dist(gi) < dist(m) ? gi : m), leftIdx[0])] : leftIdx);   // pins never pile up
    G.board.gifts.forEach((gp, gi) => {
      if (G.mask & (1 << gi)) return;
      const g = gifts[gi];
      if (pinned.has(gi)) pins.push(S.pin('OVER HERE!', () => world(g.obj.position.clone().add(V3(0, 1.6, 0))), { cls: 's25-pill s25-pill--ink', anchor: 'bottom' }));
      const y0 = TOP;
      if (!rm()) anim(1200, (k) => { g.obj.position.y = y0 + Math.abs(Math.sin(k * Math.PI * 3)) * 0.5 * (1 - k * 0.5); }).then(() => { g.obj.position.y = y0; });
    });
    countFail();
    await kit.after(2000);
    pins.forEach((p) => p.remove());
    if (!alive) return;
    await walkHome();
  }
  function countFail() { G.levelFailed++; G.failedRuns++; }
  async function walkHome() {
    const b = G.board;
    const from = bolt.g.position.clone(), to = local(b.start[0], b.start[1]);
    const f0 = bolt.face;
    const dist = from.distanceTo(to);
    if (dist > 0.01) {
      const a = Math.atan2(to.x - from.x, to.z - from.z);
      const d = wrapA(a - f0);
      await anim(Math.min(1100, 300 + dist * 70), (k) => {
        bolt.face = f0 + d * Math.min(1, k * 3);
        bolt.g.position.lerpVectors(from, to, ease(k));
        bolt.g.position.y = TOP + (rm() ? 0 : Math.sin(Math.PI * k) * 0.9);
      });
    }
    bolt.g.position.copy(to);
    G.bx = b.start[0]; G.by = b.start[1];
    const f1 = bolt.face, d1 = wrapA(0 - f1);
    await anim(150, (k) => { bolt.face = f1 + d1 * k; });
    bolt.face = 0; bolt.headTo = 0;
    G.mask = 0;
    gifts.forEach((g, i) => { if (G.board.gifts[i]) { g.close(); g.obj.visible = true; } });
    lightBulbs();
    S.hud.set('gifts', `0/${b.gifts.length}`);
    clearChipMarks();
    if (G.phase === 'returning') { G.phase = 'play'; glowNeed(); }
  }

  async function solved() {
    G.phase = 'solved';
    clearChipMarks();
    for (const el of chipsEl.children) el.classList.add('is-done');
    const short = G.prog.length <= G.sol.length;
    F.playJingle(sfx, 'open');
    kit.hud.caption('[jingle] Every gift found!', 2200);
    S.shout(CHEERS[(G.cheer++) % CHEERS.length], world(bolt.g.position.clone().add(V3(0, 2.6, 0))), { color: F.HOLIDAY.gold, size: 50 });
    bulbs.setAll(true);
    // spin!
    const f0 = bolt.face;
    if (!rm()) await anim(700, (k) => { bolt.face = f0 + ease(k) * Math.PI * 2; bolt.g.position.y = TOP + Math.sin(Math.PI * k) * 0.7; });
    bolt.face = f0; bolt.g.position.y = TOP;
    // gifts fly into the sleigh
    const sack = board.worldToLocal(sleigh.obj.localToWorld(V3(-0.75, 2.6, 0)));
    const flights = G.board.gifts.map((gp, gi) => {
      const g = gifts[gi], from = g.obj.position.clone();
      return kit.after(gi * 120).then(() => anim(rm() ? 300 : 650, (k) => {
        g.obj.position.lerpVectors(from, sack, ease(k));
        g.obj.position.y += rm() ? 0 : Math.sin(Math.PI * k) * 3;
        g.obj.scale.setScalar(1 - 0.6 * k);
      })).then(() => { g.obj.visible = false; S.burst(world(sack), { count: 10, colors: F.GOLD_BURST, up: 3, speed: 2, size: 0.5 }); sfx.note(84 + gi, 0.1, 'triangle', 0.1); });
    });
    await Promise.all(flights);
    if (!alive) return;
    S.burst(world(bolt.g.position.clone().add(V3(0, 1.5, 0))), { count: 30, colors: F.XMAS_BURST, up: 5, speed: 4 });
    if (short && !G.guided) {
      G.gears++;
      if (!remix) { S.hud.set('gears', G.gears); S.hud.flash('gears'); }
      const gp = S.pin('<span class="rr-gear"><b>⚙</b> SHORTEST PROGRAM!</span>', () => world(bolt.g.position.clone().add(V3(0, 3.4, 0))), { html: true, cls: '', anchor: 'bottom' });
      F.playJingle(sfx, 'twinkle');
      kit.after(2200).then(() => gp.remove());
    }
    if (G.puzzle && G.puzzle.after) say(G.puzzle.after, 2600);
    await kit.after(G.puzzle && G.puzzle.after ? 2600 : 1700);
    if (!alive) return;
    hush();
    const f = G.onSolved; G.onSolved = null;
    if (f) f();
  }

  // ── hints (F) ──
  let hints = null;
  function setHints(loop) {
    hints = kit.hint(loop
      ? ['What part of the path happens again and again? That is your loop.', 'Follow the gold footprints: they show the first laps.', 'The next block glows in the code line. Press its arrow!']
      : ['Trace it with your finger first. Where is the first turn?', 'Follow the gold footprints on the snow.', 'The next block glows in the code line. Press its arrow!']);
  }
  function nextBlock() {
    const b = G.board, o = runOpts();
    if (G.guided) return G.sol[G.prog.length] || 'space';
    if (G.repeat > 1) {
      const s = solveLoop(b, G.limit, G.repeat, o, G.prog);
      return s ? (s[G.prog.length] || 'space') : 'click';
    }
    const r = run(b, G.prog, 1, o);
    if (r.result === 'bonk') return 'click';
    if (r.result === 'solved') return 'space';
    const rest = bfsFrom(b, r.x, r.y, r.mask, o, (G.limit || 14) - G.prog.length);
    return rest && rest.length ? rest[0] : 'click';
  }
  function onHint() {
    if (G.phase !== 'play' || !hints) return;
    hints.next();
    const rung = hints.used;
    const b = G.board;
    // rung 1: Bolt's head points to the nearest gift
    let best = null, bd = 1e9;
    b.gifts.forEach(([x, y]) => { const d = Math.abs(x - G.bx) + Math.abs(y - G.by); if (d < bd) { bd = d; best = [x, y]; } });
    if (best) {
      const a = Math.atan2(best[0] - G.bx, -(best[1] - G.by));
      bolt.headTo = Math.max(-1.3, Math.min(1.3, wrapA(a - bolt.face)));
      S.burst(world(local(best[0], best[1], 1)), { count: 10, colors: F.GOLD_BURST, up: 3, speed: 2, size: 0.5 });
    }
    if (rung >= 2) {
      const full = G.repeat > 1 ? run(b, G.sol, G.repeat, runOpts()) : run(b, G.sol, 1, runOpts());
      const list = [];
      for (const st of full.steps) for (const [x, y] of st.tiles) list.push([x, y, st.dir]);
      showGhostPath(list.slice(0, Math.max(1, Math.ceil(list.length / 2))));
    }
    if (rung >= 3) {
      const nb = nextBlock();
      if (DIRS[nb]) { G.ghost = { i: G.prog.length, d: nb }; renderCode(); S.rail.glow(nb, true); edgePins[nb].set(`${keyHtml(nb)} STEP`); kit.after(2500).then(() => { if (alive && !G.guided) S.rail.glow(nb, false); }); }
      else if (nb === 'click') { notYet('click', { right: 'click', shout: false }); say('Something is off. UNDO a block or two first.'); }
      else { S.rail.glow('space', true); say('Your code looks ready. RUN it!'); }
    }
  }

  // ── puzzles + levels (PLAY) ──
  function setupPuzzle(b, { limit, repeat = 1, guided = false, pre = null, sol }) {
    G.limit = limit; G.repeat = repeat; G.guided = guided; G.sol = sol || [];
    G.prog = pre ? pre.slice() : [];
    G.ghost = null;
    loadBoard(b);
    S.hud.set('gifts', `0/${b.gifts.length}`);
    code.hidden = false; code.classList.remove('is-edit');
    renderCode();
    setHints(repeat > 1);
    for (const d in edgePins) edgePins[d].show(true);
  }
  function playPuzzle(LV, pi) {
    const P = LV.puzzles[pi];
    G.puzzle = P; G.pi = pi;
    const b = parse(P.map);
    const sol = LV.loop ? solveLoop(b, P.slots, P.repeat) : bfs(b);
    S.hud.set('puzzle', `${pi + 1}/${LV.puzzles.length}`); S.hud.flash('puzzle');
    setupPuzzle(b, { limit: LV.loop ? P.slots : LV.limit, repeat: P.repeat || 1, guided: !!LV.guided, pre: P.pre, sol });
    // a little pop-in for the new board
    if (!rm()) anim(380, (k) => { board.position.y = -1.2 * (1 - ease(k)); });
    F.playJingle(sfx, [[67, 0.06], [72, 0.1]], { gain: 0.08 });
    G.phase = 'play';
    glowNeed();
    renderCode();
    if (P.pre) say('This code has a bug! RUN it and watch where I go.', 4500);
    else if (LV.guided && pi === 0) say(`Press the glowing ${ARROW[sol[0]]} to snap in a block!`, 4000);
    else if (LV.loop && pi === 0) say(`Only ${P.slots} block${P.slots > 1 ? 's' : ''}, but REPEAT runs ${P.repeat} laps!`, 4000);
    return new Promise((res) => { G.onSolved = res; });
  }
  async function playLevels() {
    for (let L = startLevel; L <= LEVELS.length && alive; L++) {
      const LV = LEVELS[L - 1];
      G.level = L; G.levelFailed = 0;
      kit.hud.level(L, LEVELS.length);
      setEdgeWords(L <= 2 ? 'STEP' : '');
      G.phase = 'card';
      await S.card({ kicker: `LEVEL ${L} OF ${LEVELS.length}`, title: LV.title, lines: LV.lines, keys: [{ key: 'space', label: 'GO', primary: true }] });
      if (!alive) return;
      for (let p = 0; p < LV.puzzles.length; p++) { await playPuzzle(LV, p); if (!alive) return; }
      const stars = LV.guided ? 3 : kit.rate(G.levelFailed, 1, 4);
      G.stars.push(stars);
      ctx.progress(L / LEVELS.length, `level ${L} solved`);
      if (L < LEVELS.length) {
        G.phase = 'card';
        await S.card({ kicker: `LEVEL ${L} DONE`, title: 'NICE CODING!', stars: [stars, 3],
          lines: [G.levelFailed ? `${G.levelFailed} bump${G.levelFailed > 1 ? 's' : ''} debugged. Bugs help you learn!` : 'Every program ran right the first time!',
            { text: `Gold gears so far: ${G.gears}`, small: true }],
          keys: [{ key: 'space', label: 'NEXT', primary: true }] });
        if (!alive) return;
      }
    }
    if (alive) finale();
  }
  async function finale() {
    G.phase = 'finale';
    code.hidden = true; for (const d in edgePins) edgePins[d].show(false);
    bulbs.setAll(true);
    F.playJingle(sfx, 'bells');
    S.shout('HO HO HO!', null, { color: F.HOLIDAY.gold, size: 56 });
    const spots = [[-7, 11, -16], [6, 12.5, -18], [0, 14, -20], [-11, 10, -18], [10, 10.5, -16]];
    for (let i = 0; i < spots.length; i++) {
      if (!alive) return;
      F.firework(S, { at: spots[i], colors: [F.GOLD_BURST, F.BULBS, F.XMAS_BURST][i % 3] }).then(() => alive && F.playJingle(sfx, 'boom', { gain: 0.1, bell: false }));
      await kit.after(430);
    }
    await kit.after(900);
    if (!alive || G.completed) return;
    const stars = G.stars.length ? Math.max(1, Math.round(G.stars.reduce((a, b) => a + b, 0) / G.stars.length)) : 3;
    G.phase = 'card';
    await S.card({ kicker: 'MERRY CODING!', title: 'BOLT IS HOME', stars: [stars, 3],
      lines: ['You wrote programs, fixed bugs and made loops!', { text: `Gold gears (shortest programs): ${G.gears}`, small: true }],
      keys: [{ key: 'space', label: 'DONE', primary: true }] });
    finish(stars);
  }
  function finish(stars = 3) {
    if (G.completed) return;
    G.completed = true; G.phase = 'done';
    ctx.complete({ stars, score: G.gears * 100 + Math.max(0, 300 - G.failedRuns * 20), data: { gears: G.gears, failedRuns: G.failedRuns } });
  }

  // ── BEND (remix): Build-a-Board ──
  let bend = null;
  const DEFAULT_DRAFT = '....../....G./..T.../..G.T./.T..../R.....';
  const cloneB = (b) => ({ w: b.w, h: b.h, start: b.start ? b.start.slice() : null, gifts: b.gifts.map((p) => p.slice()), trees: b.trees.map((p) => p.slice()) });
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'mode', label: 'MODE', values: ['EDIT', 'TRY IT'], value: 'EDIT' },
      { id: 'size', label: 'BOARD SIZE', values: [4, 6, 8], value: 6, format: (v) => `${v}×${v}`, onChange: (v) => resizeDraft(v) },
      { id: 'speed', label: 'STEP SPEED', values: [0.8, 0.5, 0.25], value: 0.5, format: (v) => ({ 0.8: 'SLOW', 0.5: 'OK', 0.25: 'ZIPPY' }[v] || v) },
      { id: 'repeat', label: 'REPEAT', values: [1, 2, 3, 4, 5], value: 1, format: (v) => (v === 1 ? 'OFF' : '×' + v) },
      { id: 'wrap', label: 'WRAP EDGES', values: [false, true], value: false },
      { id: 'icy', label: 'ICY', values: [false, true], value: false },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); G.draft = parse(DEFAULT_DRAFT); G.undoStack = []; loadDraftBoard(); } } },
    ], { toggleKey: 'w', closeKey: 'space', locked: true, store: ctx.store, onClose: () => { if (!S.cardOpen && alive && G.phase !== 'pads' && G.phase !== 'intro') kit.after(0).then(applyMode); } });
  }
  function loadDraftBoard() {
    const b = G.draft;
    loadBoard({ ...b, start: b.start || [0, 0] });
    pad.visible = padDot.visible = !!b.start;
    bolt.g.visible = !!b.start;
    S.hud.set('gifts', `0/${b.gifts.length}`);
  }
  function resizeDraft(n) {
    const b = G.draft; if (!b) return;
    pushUndo();
    const inb = ([x, y]) => x < n && y < n;
    b.w = b.h = n;
    b.gifts = b.gifts.filter(inb); b.trees = b.trees.filter(inb);
    if (b.start && !inb(b.start)) b.start = [0, 0];
    G.cx = Math.min(G.cx, n - 1); G.cy = Math.min(G.cy, n - 1);
    loadDraftBoard();
    placeCursor();
  }
  function pushUndo() { G.undoStack.push(JSON.stringify(G.draft)); if (G.undoStack.length > 40) G.undoStack.shift(); }
  function placeCursor() { const p = local(G.cx, G.cy); cursor.position.set(p.x, TOP + 0.03, p.z); }
  function enterEdit() {
    G.runId++;
    G.phase = 'edit';
    loadDraftBoard();
    cursor.visible = true; placeCursor();
    stampPin.show(true);
    setRail(true);
    setEdgeWords('MOVE');
    for (const d in edgePins) edgePins[d].show(true);
    code.hidden = false; code.classList.add('is-edit');
    renderEditInfo();
    S.rail.glow('space', false); for (const d of ORDER) S.rail.glow(d, false);
    updateRunKey();
  }
  const STAMPS = ['SNOW', 'TREE', 'GIFT', 'BOLT'];
  function tileKind(x, y) {
    const b = G.draft;
    if (b.start && b.start[0] === x && b.start[1] === y) return 'BOLT';
    if (b.trees.some(([a, c]) => a === x && c === y)) return 'TREE';
    if (b.gifts.some(([a, c]) => a === x && c === y)) return 'GIFT';
    return 'SNOW';
  }
  function renderEditInfo() {
    const k = tileKind(G.cx, G.cy);
    editEl.innerHTML = `Make a puzzle! SPACE stamps: ${STAMPS.map((s) => `<span class="rr-stamp${s === k ? ' is-on' : ''}">${s}</span>`).join(' → ')}<br>` +
      `<span style="font-size:18px;font-weight:500">Then press W, set MODE to TRY IT, and code it.</span>`;
    $('.rr-code__kick').firstChild.textContent = 'EDIT MODE ';
    countEl.textContent = `${G.draft.w}×${G.draft.h}`;
  }
  function stamp() {
    const b = G.draft, x = G.cx, y = G.cy;
    pushUndo();
    let k = STAMPS.indexOf(tileKind(x, y));
    const rmAt = (list) => list.filter(([a, c]) => !(a === x && c === y));
    b.trees = rmAt(b.trees); b.gifts = rmAt(b.gifts);
    if (b.start && b.start[0] === x && b.start[1] === y) b.start = null;
    for (let tries = 0; tries < 4; tries++) {
      k = (k + 1) % 4;
      const s = STAMPS[k];
      if (s === 'TREE' && b.trees.length >= MAX_TREES) continue;
      if (s === 'GIFT' && b.gifts.length >= MAX_GIFTS) continue;
      if (s === 'TREE') b.trees.push([x, y]);
      if (s === 'GIFT') b.gifts.push([x, y]);
      if (s === 'BOLT') b.start = [x, y];
      break;
    }
    const s = tileKind(x, y);
    loadDraftBoard();
    sfx.note({ SNOW: 64, TREE: 67, GIFT: 72, BOLT: 76 }[s], 0.1, 'triangle', 0.14);
    S.burst(world(local(x, y, 0.4)), { count: 10, colors: s === 'TREE' ? [F.HOLIDAY.holly, '#ffffff'] : s === 'GIFT' ? F.GOLD_BURST : F.SNOW_BURST, up: 3, speed: 2, size: 0.45 });
    renderEditInfo();
  }
  function undoStamp() {
    const last = G.undoStack.pop();
    if (!last) { sfx.tick(); return; }
    G.draft = JSON.parse(last);
    if (bend.get('size') !== G.draft.w) bend.set('size', G.draft.w);
    loadDraftBoard(); placeCursor(); renderEditInfo();
    sfx.sweep(600, 300, 0.12, 'triangle', 0.12);
  }
  function moveCursor(d) {
    const [dx, dy] = DIRS[d];
    const nx = Math.max(0, Math.min(G.draft.w - 1, G.cx + dx)), ny = Math.max(0, Math.min(G.draft.h - 1, G.cy + dy));
    if (nx === G.cx && ny === G.cy) { sfx.tick(); return; }
    G.cx = nx; G.cy = ny; placeCursor(); renderEditInfo();
    sfx.note(67 + nx + ny, 0.06, 'triangle', 0.1);
  }
  function applyMode() {
    if (!alive || !remix || bend.isOpen || S.cardOpen) return;
    if (bend.get('mode') === 'TRY IT') enterTry();
    else if (G.phase !== 'edit') enterEdit();
  }
  function enterTry() {
    const b = cloneB(G.draft);
    const fail = (line) => { bend.set('mode', 'EDIT'); enterEdit(); say(line, 4200); notYet('w', { right: 'space', shout: false }); };
    if (!b.start) return fail('Stamp a BOLT start first: SPACE cycles to it.');
    if (!b.gifts.length) return fail('Stamp a GIFT for Bolt to find!');
    const repeat = bend.get('repeat'), o = runOpts();
    const sol = repeat > 1 ? solveLoop(b, 4, repeat, o) : bfs(b, o, 12);
    if (!sol) return fail(repeat > 1 ? `No 4-block loop ×${repeat} gets every gift. Move things, or change REPEAT.` : 'I cannot reach every gift in 12 blocks. Move a tree?');
    cursor.visible = false; stampPin.show(false);
    setRail(false); setEdgeWords('STEP');
    $('.rr-code__kick').firstChild.textContent = "BOLT'S CODE ";
    G.puzzle = null;
    G.phase = 'play';
    setupPuzzle(b, { limit: repeat > 1 ? 4 : 12, repeat, guided: false, sol });
    updateRunKey();
    say('Your board! Now code it.', 2400);
    new Promise((res) => { G.onSolved = res; }).then(remixSolved);
  }
  async function remixSolved() {
    if (!alive) return;
    const list = (ctx.store.get('boards', []) || []).slice(-4);
    list.push(cloneB(G.draft));
    ctx.store.set('boards', list);
    G.solvedBoards++;
    S.hud.set('saved', list.length); S.hud.flash('saved');
    if (!G.completed) { ctx.progress(1, 'board solved'); finish(3); }
    G.phase = 'card';
    const k = await S.card({ kicker: 'BUILD-A-BOARD', title: 'BOARD SAVED!', stars: [3, 3],
      lines: ['Bolt solved your board. A friend can try it next!', { text: `Saved boards: ${list.length} (the last 5 are kept)`, small: true }],
      keys: [{ key: 'space', label: 'EDIT', primary: true }, { key: 'down', label: 'PLAY A SAVED BOARD' }] });
    if (!alive) return;
    if (k === 'down') {
      const boards = ctx.store.get('boards', []) || [];
      G.savedIdx = (G.savedIdx + 1) % Math.max(1, boards.length);
      if (boards[G.savedIdx]) { G.draft = cloneB(boards[G.savedIdx]); bend.set('size', G.draft.w); }
      bend.set('mode', 'TRY IT');
      enterTry();
    } else {
      bend.set('mode', 'EDIT');
      enterEdit();
      bend.open();
    }
  }

  // ── keys (after the panel) ──
  const gate = () => alive && !S.cardOpen && !(bend && bend.busy);
  const offs = [
    keys.on(['up', 'down', 'left', 'right'], (k) => {
      if (!gate()) return;
      if (G.phase === 'play' || G.phase === 'returning') addBlock(k);
      else if (G.phase === 'edit') moveCursor(k);
      else if (G.phase === 'running') sfx.tick();
    }),
    keys.on('space', () => {
      if (!gate()) return;
      if (G.phase === 'play') runProgram();
      else if (G.phase === 'edit') stamp();
      else if (G.phase === 'returning') { notYet('space', { shout: 'WAIT!' }); kit.hud.caption('Wait, Bolt is walking home! You can still fix the code.', 2200); }
    }),
    keys.on('click', () => {
      if (!gate()) return;
      if (G.phase === 'play' || G.phase === 'returning') undo();
      else if (G.phase === 'edit') undoStamp();
    }),
    keys.on('f', () => { if (alive && !S.cardOpen && !(bend && bend.isOpen)) onHint(); }),
  ];

  // ── per frame: Bolt's facing, head, squash, nose glow, snow lump ──
  S.onFrame((dt, t) => {
    const c = S.view.clientWidth < 900;
    if (c !== compact) {
      compact = c;
      S.shell.classList.toggle('rr-sm', c);
      edgePins.down.o.anchor = c ? 'left' : 'top';
    }
    bolt.g.rotation.y = bolt.face;
    bolt.head.rotation.y += (bolt.headTo - bolt.head.rotation.y) * Math.min(1, dt * 10);
    bolt.head.rotation.x = rm() ? 0 : Math.sin(t * 1.6) * 0.04;
    bolt.squashV += (-80 * bolt.squash - 9 * bolt.squashV) * dt; bolt.squash += bolt.squashV * dt * 0.05;
    const q = Math.max(-0.2, Math.min(0.2, rm() ? bolt.squash * 0.3 : bolt.squash));
    bolt.rig.scale.set(1 + q, 1 - q, 1 + q);
    bolt.glow.dim(0, 0.6 + (rm() ? 0.2 : 0.3 * Math.sin(t * 2))); bolt.glow.commit();
    if (bolt.lumpK > 0) { bolt.lumpK = Math.max(0, bolt.lumpK - dt * 0.35); }
    bolt.lump.scale.setScalar(Math.max(0.001, Math.min(1, bolt.lumpK * 1.6)));
    if (cursor.visible) cursor.material.opacity = rm() ? 0.75 : 0.6 + 0.2 * Math.sin(t * 2);
  });

  // ── start ──
  async function start() {
    loadBoard(G.board);
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: PAD_KEYS, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => sfx.note(64 + PAD_KEYS.indexOf(k) * 2, 0.14, 'triangle', 0.14) });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    if (remix) {
      G.draft = parse(DEFAULT_DRAFT);
      const n = bend.get('size');
      if (n !== 6) resizeDraft(n);
      G.undoStack = [];
      S.hud.set('saved', (ctx.store.get('boards', []) || []).length);
      kit.hud.level(0, 0);
      await S.card({ kicker: 'FREE PLAY · BUILD-A-BOARD', title: 'BUILD A BOARD',
        lines: [{ text: 'Make a puzzle for a friend, then code it yourself.', small: false }, 'Arrows move. SPACE stamps. W bends.'],
        keys: [{ key: 'space', label: 'BUILD', primary: true }] });
      if (!alive) return;
      enterEdit();
      bend.locked = false;
      bend.open();
      return;
    }
    await S.card({ kicker: 'ROBO-REINDEER', title: 'CODE BOLT!',
      lines: [{ text: 'Make it from: 4 foil arrows taped in a plus, a green RUN pad, a red oops pad.', small: true },
        'Arrows snap blocks into Bolt’s code.', 'SPACE runs it. CLICK takes one back.'],
      keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    playLevels();
  }

  // ── hooks ──
  const hooks = {
    state: () => ({ phase: G.phase, level: G.level, puzzle: G.puzzle ? G.puzzle.id : null, prog: G.prog.slice(), limit: G.limit, repeat: G.repeat,
      sol: G.sol.slice(), bolt: [G.bx, G.by], gifts: popcount(G.mask), giftsTotal: G.board ? G.board.gifts.length : 0, bug: G.bug,
      failedRuns: G.failedRuns, gears: G.gears, stars: G.stars.slice(), completed: G.completed, card: S.cardOpen,
      bend: bend ? { open: bend.isOpen, ...bend.values() } : null, stats: S.stats() }),
    get level() { return G.level; },
    win() { G.runId++; S.closeCard(); finish(3); },
    async bot() {
      const press = async (k) => { await keys.press(k, 80); await kit.after(250); };
      const isPrefix = (a, b) => a.every((x, i) => b[i] === x);
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of PAD_KEYS) { if (G.phase !== 'pads') break; await keys.press(k, 40); await kit.after(90); } await kit.after(400); continue; }
        if (remix && bend.isOpen) {
          if (bend.get('mode') !== 'TRY IT') { await press('right'); continue; }   // row 0 is MODE
          await press('space'); await kit.after(300); continue;
        }
        if (remix && G.phase === 'edit') { await press('w'); continue; }
        if (G.phase === 'play') {
          const sol = G.sol;
          while (alive && G.phase === 'play' && G.prog.length && !isPrefix(G.prog, sol)) await press('click');
          while (alive && G.phase === 'play' && G.prog.length < sol.length) await press(sol[G.prog.length]);
          if (alive && G.phase === 'play') await press('space');
          while (alive && ['running', 'returning', 'solved'].includes(G.phase)) await kit.after(120);
          continue;
        }
        await kit.after(150);
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false;
      G.runId++;
      for (const off of offs) off();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
