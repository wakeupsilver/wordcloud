// MAKEY MAKEY WORLD — play/games/bridge-the-gap.js  ·  "Will It Conduct?" (sci-02, 5-PS1-3, 3-5-ETS1-3)
// Spec: docs/curriculum/games/bridge-the-gap.md. Content: web/data/quests/sci-02.json → play.config.
// Look: docs/design/07 (2.5D toybox in a GameBender bezel) on the shared stage, play/kit/stage25d.js, in the
// same Spark Works dress as switchyard (sci-01), so the district reads as one place.
//
// Ohm's Test Lab: a conveyor belt carries things past a bench that looks like the child's own Bridge Bench
// (two foil strips, EARTH and SPACE, on cardboard, a finger-wide gap). SPACE drops the thing under the ring
// light across the gap and a plastic RULER ARM presses it down (never a hand, except in the unfair test).
// The loop answers with the spark critters of Close the Loop:
//   a great bridge (lot)      every critter runs, FAST        Listener wakes   Picky Lamp lights
//   a so-so bridge (little)   every critter runs, SLOWLY      Listener wakes   Picky Lamp: "Too faint."
//   not a bridge (hardly)     NO critter moves anywhere       Listener snores  Picky Lamp dark
// The dot rule (spec §1, 05 §2.4, binding): critters sit all along the loop from the start; they all start
// and stop together; a so-so bridge slows the WHOLE ring; nobody starts at one end; nothing is used up; the
// thing on the gap never glows. Water is "water with stuff dissolved in it". Nothing "has electricity in it".
//
// Pure, DOM-free functions are exported for Node tests (spec §11): makeModel, groupOf, dotsOf, wakes, wetOf,
// answersFor, whoNotices, checkBelt, solveFix, starsFor, countPuzzles, selfTest
//   node -e "import('./web/play/games/bridge-the-gap.js').then(m=>console.log(m.selfTest(require('./web/data/quests/sci-02.json').play.config)))"

import { createStage25d } from '../kit/stage25d.js';
import { drawTo as drawCast } from '../../shared/cast.js';

export const meta = {
  id: 'bridge-the-gap', title: 'Bridge the Gap', pathway: 'sci',
  controls: ['left', 'right', 'up', 'down', 'space', 'click'],
  modes: ['play', 'remix'],
};

// ─────────────────────────────────────────── pure logic ───────────────────────────────────────────
export const DEFAULT_GROUPS = {
  lot: { label: 'A LOT', dots: 'fast', wakes: ['listener', 'picky'] },
  little: { label: 'A LITTLE', dots: 'slow', wakes: ['listener'] },
  hardly: { label: 'HARDLY AT ALL', dots: 'still', wakes: [] },
};
export const DEFAULT_DETECTORS = {
  listener: { label: 'LISTENER', needs: 'little', like: 'a Makey Makey', says: 'I hear even a whisper.' },
  picky: { label: 'PICKY LAMP', needs: 'lot', like: 'a small lamp on batteries', says: 'A lot, or nothing.' },
};
export const DEFAULT_THINGS = {
  foil: { label: 'foil', group: 'lot', icon: 'foil' }, coin: { label: 'coin', group: 'lot', icon: 'coin' },
  apple: { label: 'apple slice', group: 'little', icon: 'fruit' }, finger: { label: 'a finger', group: 'little', icon: 'you' },
  wetSponge: { label: 'damp sponge', group: 'little', icon: 'sponge-wet' },
  drySponge: { label: 'dry sponge', group: 'hardly', icon: 'sponge', wet: 'wetSponge' },
  plasticSpoon: { label: 'plastic spoon', group: 'hardly', icon: 'fork', noWet: 'Water only sits ON plastic.' },
  rubberBand: { label: 'rubber band', group: 'hardly', icon: 'band' },
};
/** Merge the quest's tables over the defaults: { things, groups, detectors }. */
export function makeModel(config = {}) {
  return {
    things: Object.assign({}, DEFAULT_THINGS, (config && config.things) || {}),
    groups: Object.assign({}, DEFAULT_GROUPS, (config && config.groups) || {}),
    detectors: Object.assign({}, DEFAULT_DETECTORS, (config && config.detectors) || {}),
  };
}
export const groupOf = (M, id) => ((M.things[id] || {}).group) || 'hardly';
export const dotsOf = (M, id) => ((M.groups[groupOf(M, id)] || {}).dots) || 'still';
/** Does this thing, pressed across the gap, wake this detector? */
export const wakes = (M, id, det) => (((M.groups[groupOf(M, id)] || {}).wakes) || []).includes(det);
/** The thing's wet variant (one drop from the dropper), or null. */
export const wetOf = (M, id) => { const w = M.things[id] && M.things[id].wet; return w && M.things[w] ? w : null; };
/** Every thing (or wetted thing, when the dropper is on) on a belt that wakes `det`. */
export function answersFor(M, belt, det, dropper = false) {
  const out = [];
  for (const id of belt || []) {
    if (wakes(M, id, det)) out.push(id);
    const w = dropper ? wetOf(M, id) : null;
    if (w && wakes(M, w, det)) out.push(w);
  }
  return [...new Set(out)];
}
/** Which of these detectors notice this thing (one loop, several detectors). */
export const whoNotices = (M, id, dets) => (dets || []).filter((d) => wakes(M, id, d));
/** Remix rule (spec §8): exactly one of the three things (or its wetted self, dropper on) wakes the detector. */
export function checkBelt(M, belt, det, dropper = false) {
  const count = (belt || []).filter((id) => wakes(M, id, det) || (dropper && wetOf(M, id) && wakes(M, wetOf(M, id), det))).length;
  return { ok: (belt || []).length === 3 && count === 1, count };
}
/** A fix puzzle: give each loop a different belt thing (wetted if the dropper is on) that wakes its detector. */
export function solveFix(M, pz) {
  const loops = pz.loops || [];
  const opts = (pz.belt || []).map((id) => { const o = [id]; const w = pz.dropper ? wetOf(M, id) : null; if (w) o.push(w); return o; });
  const used = new Array(opts.length).fill(false);
  const pick = [];
  const go = (li) => {
    if (li >= loops.length) return true;
    for (let i = 0; i < opts.length; i++) {
      if (used[i]) continue;
      for (const id of opts[i]) {
        if (!wakes(M, id, loops[li].detector)) continue;
        used[i] = true; pick[li] = { base: pz.belt[i], thing: id };
        if (go(li + 1)) return true;
        used[i] = false;
      }
    }
    return false;
  };
  return go(0) ? pick.slice() : null;
}
/** Stars (spec: config.stars): 1 all gates open · 2 also 8+ first-drop gates · 3 also every surprise tested twice. */
export function starsFor({ firstDrop = 0, missed = 0, need = 8 } = {}) {
  if (firstDrop < need) return 1;
  return missed === 0 ? 3 : 2;
}
export const countPuzzles = (config) => ((config && config.levels) || []).reduce((n, lv) => n + ((lv.puzzles || []).length), 0);
const WHO_TEXT = { 'listener': 'Only the Listener', 'picky': 'Only the Picky Lamp', 'listener,picky': 'Both of them', '': 'Neither one' };
/** Content checks (spec §11). Returns [] when everything passes. */
export function selfTest(config) {
  const f = [];
  const M = makeModel(config);
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  const D = makeModel({});
  eq(dotsOf(D, 'foil'), 'fast', 'foil dots'); eq(dotsOf(D, 'apple'), 'slow', 'apple dots'); eq(dotsOf(D, 'rubberBand'), 'still', 'band dots');
  eq(wakes(D, 'apple', 'listener'), true, 'apple wakes the Listener'); eq(wakes(D, 'apple', 'picky'), false, 'apple is too faint for the lamp');
  eq(answersFor(D, ['drySponge', 'rubberBand'], 'listener', true), ['wetSponge'], 'dropper answers');
  eq(checkBelt(D, ['foil', 'plasticSpoon', 'rubberBand'], 'listener').ok, true, 'checkBelt one');
  eq(checkBelt(D, ['foil', 'apple', 'rubberBand'], 'listener').count, 2, 'checkBelt two');
  eq(starsFor({ firstDrop: 9, missed: 0 }), 3, 'stars 3'); eq(starsFor({ firstDrop: 9, missed: 1 }), 2, 'stars 2'); eq(starsFor({ firstDrop: 3 }), 1, 'stars 1');
  if (!config || !Array.isArray(config.levels)) return f;
  for (const [id, t] of Object.entries(M.things)) {
    if (!M.groups[t.group]) f.push(`thing ${id}: unknown group ${t.group}`);
    if (t.wet && !M.things[t.wet]) f.push(`thing ${id}: wet points to missing ${t.wet}`);
  }
  for (const [g, gr] of Object.entries(M.groups)) for (const d of gr.wakes || []) if (!M.detectors[d]) f.push(`group ${g}: unknown detector ${d}`);
  const known = (id, where) => { if (!M.things[id]) f.push(`${where}: unknown thing ${id}`); };
  if (config.levels.length !== 6) f.push(`want 6 levels, have ${config.levels.length}`);
  if (countPuzzles(config) !== 17) f.push(`want 17 puzzles, have ${countPuzzles(config)}`);
  for (const lv of config.levels) {
    (lv.puzzles || []).forEach((pz, i) => {
      const id = `${lv.id}.${i + 1}`;
      for (const t of pz.belt || []) known(t, id);
      if (pz.type === 'open') {
        if (!M.detectors[pz.detector]) f.push(`${id}: unknown detector ${pz.detector}`);
        eq(answersFor(M, pz.belt, pz.detector, !!pz.dropper).sort(), (pz.answer || []).slice().sort(), `${id}: answers under ${pz.detector}`);
      } else if (pz.type === 'predict') {
        known(pz.fixed, id);
        const who = whoNotices(M, pz.fixed, pz.detectors).sort().join(',');
        const want = pz.detectors.length === 1 ? (who ? 'Yes' : 'No') : WHO_TEXT[who];
        if ((pz.choices || [])[pz.answer] !== want) f.push(`${id}: predict answer "${(pz.choices || [])[pz.answer]}" is not what the model shows ("${want}")`);
      } else if (pz.type === 'sort') {
        for (const t of pz.belt || []) if (!(pz.bins || []).includes(groupOf(M, t))) f.push(`${id}: no bin for ${t}`);
      } else if (pz.type === 'pattern' || pz.type === 'fair') {
        if (!(pz.answer >= 0 && pz.answer < (pz.choices || []).length)) f.push(`${id}: answer out of range`);
        if (pz.type === 'fair') for (const t of pz.tests || []) {
          known(t.thing, id);
          const seen = t.press === 'finger' ? (wakes(M, 'finger', 'listener') ? 'listener' : 'dark') : (wakes(M, t.thing, 'listener') ? 'listener' : 'dark');
          if (seen !== t.result) f.push(`${id}: test ${t.id} shows ${seen}, data says ${t.result}`);
        }
      } else if (pz.type === 'fix') {
        if (!solveFix(M, pz)) f.push(`${id}: fix puzzle cannot be solved with its belt`);
      } else if (pz.type === 'toy') { /* free play */ } else f.push(`${id}: unknown type ${pz.type}`);
    });
  }
  for (const t of (config.remix && config.remix.thingsAllowed) || []) known(t, 'remix');
  return f;
}

// ─────────────────────────────────────────── look ───────────────────────────────────────────
const INK = '#1f1a2e';
const BELT_Z = -6.4, BELT_Y = 1.5, SP = 4.0, RING_Y = 4.6;
const OHM = [-10.9, 0, 2.4], STATIC_HOME = [10.9, 0, 6.6], BELT_SC = 1.2;
const CRIT_Y = 0.52, DOT_SP = 1.05, FAST = 3.4, SLOW = 0.85;
const CAP = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const THE = { listener: 'The Listener', picky: 'The Picky Lamp' }, the = { listener: 'the Listener', picky: 'the Picky Lamp' };
const BIN_COL = { lot: '#ffcf33', little: '#2ee6e6', hardly: '#d9d3e6' };

const GAME_CSS = `
.bt-top{position:absolute;top:12px;right:16px;display:flex;align-items:center;gap:10px;max-width:56%;white-space:normal;text-align:left;z-index:2;pointer-events:none}
.bt-top:empty{display:none}
.bt-carded .s25-pins,.bt-carded .bt-top,.bt-carded .bt-ohm,.bt-carded .bt-mine,.bt-carded .bt-choices,.bt-carded .bt-inset{visibility:hidden}
.bt-top b{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:18px;color:#fff;background:#bf590e;border:3px solid ${INK};border-radius:9px;padding:2px 8px 3px;white-space:nowrap}
.bt-top .s25-key{height:26px;min-width:28px;font-size:13px;padding:0 6px;box-shadow:0 2px 0 ${INK}}
.bt-thing{font-size:20px;padding:2px 11px 3px;max-width:190px;overflow:hidden;text-overflow:ellipsis;opacity:.92}
.bt-thing.is-sel{font-size:26px;max-width:none;background:#ffcf33;opacity:1;padding:4px 16px 5px}
.bt-thing.is-wet{background:#c9f1ff}
.bt-thing.is-sel.is-wet{background:linear-gradient(#ffcf33,#ffcf33 60%,#9be7ff 60%)}
.bt-thing .bt-drop{display:inline-block;width:12px;height:15px;margin-left:6px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#2ee6e6;border:2px solid ${INK};transform:translateY(2px)}
.bt-strip{font-size:19px;padding:1px 10px 2px;background:${INK};color:#fff;border-color:#fff;box-shadow:2px 2px 0 rgba(0,0,0,.35)}
.bt-det{font-size:20px;padding:2px 11px 3px}
.bt-det.is-on{background:#ffe14d}
.bt-det.is-awake{background:#8ef0d0}
.bt-gate{font-family:'Bungee','Arial Black',sans-serif;font-size:16px;padding:2px 9px 3px;background:#ff5fa2;color:#fff}
.bt-gate.is-open{background:#8ec640;color:#173300}
.bt-z{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:bt-z 2.2s ease-out infinite}
.bt-z span{display:inline-block;animation:bt-z2 2.2s ease-in-out infinite}
.bt-z span:nth-child(2){font-size:20px;animation-delay:.35s}.bt-z span:nth-child(3){font-size:15px;animation-delay:.7s}
@keyframes bt-z{0%{opacity:0;transform:translate(0,6px)}25%,75%{opacity:1}100%{opacity:0;transform:translate(10px,-16px)}}
@keyframes bt-z2{50%{transform:translateY(-6px) rotate(-12deg)}}
.bt-note{font-family:'Bungee','Arial Black',sans-serif;font-size:30px;color:#9a47ff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;animation:bt-note 1s ease-in-out infinite alternate}
@keyframes bt-note{from{transform:translateY(0) rotate(-10deg)}to{transform:translateY(-10px) rotate(10deg)}}
.s25[data-motion=reduced] .bt-z,.s25[data-motion=reduced] .bt-z span,.s25[data-motion=reduced] .bt-note,.s25[data-motion=reduced] .bt-q{animation:none}
.bt-faint{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:20px;letter-spacing:0;background:#fff;padding:3px 12px 4px;transform:rotate(-3deg);animation:s25-pop .3s ease-out}
.bt-q{font-family:'Bungee','Arial Black',sans-serif;font-size:28px;color:#ffcf33;-webkit-text-stroke:2.5px ${INK};paint-order:stroke fill;animation:bt-q .7s ease-in-out infinite alternate}
@keyframes bt-q{from{transform:rotate(-14deg) scale(.9)}to{transform:rotate(12deg) scale(1.1)}}
.bt-dots{display:flex;align-items:center;gap:8px;font-family:'Bungee','Arial Black',sans-serif;font-size:22px;padding:3px 14px 4px;animation:s25-pop .3s ease-out}
.bt-dots i{font-style:normal;letter-spacing:-2px}
.bt-dots.is-fast{background:#ffe14d}.bt-dots.is-slow{background:#9be7ff}.bt-dots.is-still{background:#e9e3f5;color:#5f5f6b;border-style:dashed}
.bt-choices{display:grid;gap:12px;pointer-events:none}
.bt-choice{display:flex;align-items:center;justify-content:center;gap:10px;min-width:200px;max-width:300px;padding:10px 16px 12px;border-radius:18px;background:#fff;color:${INK};white-space:normal;text-align:center;
  border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:21px;line-height:1.2;transition:transform .15s,background .15s}
.bt-choices.is-row{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:3;gap:10px}
.bt-choices.is-row .bt-choice{min-width:0;max-width:260px;padding:8px 14px 10px;font-size:20px;box-shadow:4px 4px 0 ${INK}}
.bt-choice.is-big{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:28px}
.bt-choice.is-sel{background:#ffcf33;transform:scale(1.08) rotate(-2deg)}
.bt-choice.is-dim{opacity:.5}
.bt-ask{max-width:520px;white-space:normal;text-align:center;font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:22px;letter-spacing:0;padding:6px 16px 8px}
.bt-bin{display:flex;flex-direction:column;align-items:center;gap:0;font-family:'Bungee','Arial Black',sans-serif;font-size:20px;padding:4px 14px 5px;border-radius:16px;transition:transform .15s}
.bt-bin small{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:16px;letter-spacing:0}
.bt-bin.is-sel{transform:scale(1.12) rotate(-2deg);box-shadow:0 0 0 4px #fff,5px 5px 0 ${INK}}
.bt-bin .bt-guess{display:none;margin-top:2px;padding:0 8px;border-radius:8px;background:${INK};color:#fff;font-family:'Fjalla One',sans-serif;font-size:15px}
.bt-bin.is-guess .bt-guess{display:block}
.bt-word{font-size:20px;padding:2px 10px 3px;background:#2ee6e6;animation:bt-word 3.2s ease-out forwards}
.bt-word.is-no{background:#e9e3f5;border-style:dashed}
.bt-word.is-yes{background:#ff5fa2;color:#fff;font-size:24px}
@keyframes bt-word{0%{transform:scale(.5);opacity:0}10%{transform:scale(1.1);opacity:1}18%{transform:scale(1)}85%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
.s25[data-motion=reduced] .bt-word{animation:none}
.bt-arrow{font-family:'Bungee',sans-serif;font-size:56px;color:#9a47ff;-webkit-text-stroke:3px ${INK};paint-order:stroke fill;animation:bt-bob .6s ease-in-out infinite}
@keyframes bt-bob{50%{transform:translateY(-9px)}}
.s25[data-motion=reduced] .bt-arrow{animation:none}
.bt-static{max-width:270px;font-size:22px;padding:10px 14px 12px}
.bt-static .s25-bubble__who{background:#9a47ff;color:#fff}
.bt-ohm{position:absolute;left:18px;top:24px;max-width:41%;font-size:22px;z-index:2;pointer-events:none}
.bt-ohm::after{content:'';position:absolute;left:58px;bottom:-22px;width:26px;height:22px;background:#fff;border:4px solid ${INK};border-top:0;border-right:0;transform:skewX(-28deg);border-radius:0 0 0 6px}
.bt-ohm .s25-bubble__who{background:#8ec640;color:#173300}
.bt-detsay{max-width:250px;font-size:19px;padding:8px 12px 10px;line-height:1.25}
.bt-detsay small{display:block;font-size:16px;font-weight:500;color:#5f5f6b}
.bt-detsay .s25-bubble__who{background:#ffcf33}
.bt-sign{font-family:'Bungee','Arial Black',sans-serif;font-size:22px;background:#e8112d;color:#fff;transform:rotate(-3deg)}
.bt-rig{font-family:'Bungee','Arial Black',sans-serif;font-size:17px;padding:2px 10px 3px;background:#fff}
.bt-rig.is-sel{background:#ffcf33;transform:scale(1.1)}
.bt-rig .s25-key{height:22px;min-width:24px;font-size:11px;padding:0 4px;box-shadow:0 2px 0 ${INK}}
.bt-inset{position:absolute;right:16px;top:70px;width:340px;padding:12px 14px 12px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};
  font-family:'Lexend',sans-serif;font-weight:600;font-size:19px;line-height:1.3;animation:s25-pop .3s ease-out;z-index:3}
.bt-inset__k{font-family:'Fjalla One',sans-serif;font-size:16px;letter-spacing:.05em;color:#bf590e}
.bt-inset__row{display:flex;gap:10px;margin-top:6px}
.bt-inset__row div{flex:1;text-align:center;font-family:'Fjalla One',sans-serif;font-size:16px}
.bt-inset svg{display:block;width:100%;height:auto}
.bt-mine{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:5px 10px 6px;z-index:2;pointer-events:none;font-size:19px}
.bt-mine b{font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:16px;color:#fff;background:#9a47ff;border:3px solid ${INK};border-radius:9px;padding:1px 7px 2px}
.bt-mine span{padding:1px 10px 2px;border-radius:999px;border:3px dashed #8a8399;color:#5f5f6b;background:#f4f0fb}
.bt-mine span.is-on{border-style:solid;border-color:${INK};color:${INK};background:#ffe2b8}
`;

const FALLBACK = {
  levels: [{ id: 1, name: 'Wake the Listener', newIdea: 'A bridge closes the gap.', puzzles: [
    { type: 'open', detector: 'listener', belt: ['plasticSpoon', 'foil', 'rubberBand'], answer: ['foil'], after: 'Foil closed the gap. Every dot moved at once.' }] }],
  feedbackLines: {
    hardly: 'Open circuit! Not one dot moved. {thing} is hardly a bridge at all.',
    tooFaint: 'Every dot moved, but slowly. {thing} conducts a little. Too faint for the Picky Lamp.',
    woke: '{thing} closed the gap. {detector} noticed.', predictRight: 'You predicted it. What made you think so?',
    predictSurprise: 'A surprise! That is the good part. Test it once more to be sure.', secondTest: 'Same result twice. Now we can trust it.',
    noWet: 'Water only sits on top of that one. Try a thing that can soak it up.', unfair: 'A hand was in the loop. That test is not fair. Use the ruler.',
  },
  hints: {}, captions: {},
  remix: { thingsAllowed: ['foil', 'coin', 'apple', 'wetSponge', 'drySponge', 'plasticSpoon', 'rubberBand'], saveKey: 'myBelts', maxSaved: 5 },
};

export function mount(root, ctx) {
  const { kit } = ctx;
  const { keys, sfx, hud } = kit;
  const C = Object.assign({}, FALLBACK, ctx.config || {});
  const M = makeModel(C);
  const lines = Object.assign({}, FALLBACK.feedbackLines, C.feedbackLines || {});
  const caps = C.captions || {};
  const levels = (Array.isArray(C.levels) && C.levels.length ? C.levels : FALLBACK.levels).filter((l) => Array.isArray(l.puzzles));
  const remixCfg = Object.assign({}, FALLBACK.remix, C.remix || {});
  const thing = (id) => M.things[id] || { label: String(id), group: 'hardly', icon: 'stick' };
  const RM = kit.reducedMotion;
  const isRemix = ctx.mode === 'remix';
  const qTitle = (ctx.quest && ctx.quest.title) || meta.title;
  const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));

  // ── stage ──
  const S = createStage25d(root, kit, {
    frame: '#ff8a1e', frameDark: '#9a4508',
    // one switch: at the bench the belt rolls by itself (see step()), so the scan visits only PRESS and DROP there
    scanKeys: () => (G.phase === 'bench' || G.phase === 'toy' ? ['space', 'click'] : null),
    label: 'Ohm\'s Test Lab: a belt of things, a bench with two foil strips and a gap, a ruler arm, spark critters on the loop, and detectors that wake up',
    rail: [
      { key: 'left', label: 'BELT ◀', color: '#2ee6e6' }, { key: 'right', label: 'BELT ▶', color: '#14b8c4' },
      { key: 'up', label: 'GAP', color: '#ff5fa2' }, { key: 'down', label: 'GAP', color: '#ff8fb8' },
      { key: 'space', label: 'PRESS', color: '#8ec640' }, { key: 'click', label: 'DROP', color: '#9a47ff' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'gates', label: 'GATES', value: 0 }, { id: 'twice', label: 'TESTED TWICE', value: 0 }, { id: 'first', label: 'FIRST TRY', value: null }],
    camera: { fov: 24, tilt: 38, target: [0, 0.6, -1.5], fit: [26.5, 14.2], sway: 0.22 },
    sky: ['#68d8ff', '#cdf3ff', '#ffe3c8'], ground: '#ffe2bf',
  });
  const T = S.THREE;
  const style = document.createElement('style'); style.textContent = GAME_CSS; S.shell.appendChild(style);
  const mine = [];
  const V3 = (x, y, z) => new T.Vector3(x, y, z);

  // ── the Spark Works backdrop (same district dress as switchyard) ──
  S.backdrop({ hills: ['#ffb36b', '#ff8fb8', '#b6a6ff', '#8ee6b8'], trees: [[-17, -11], [-21, -14], [17, -12], [21, -9.5], [-24, -7], [24, -15], [-14, -15], [14, -16.5]], clouds: 5 });
  {
    const B = [[-9.5, -15, 5, 3.4, 2.6, '#ff8a1e', '#bf590e'], [-3.6, -16, 4.4, 5, 2.6, '#9a47ff', '#5b0ecc'], [2.2, -15.5, 5, 3, 2.6, '#2ee6e6', '#0080a9'],
      [7.9, -16, 4.2, 4.2, 2.6, '#ff5fa2', '#c2306f'], [-15, -14.5, 4, 2.4, 2.2, '#ffcf33', '#bf8f00'], [13.6, -14.5, 4.4, 2.8, 2.2, '#8ec640', '#4f8a14']];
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
    [[-4.6, -16, 8], [-2.4, -16, 6.8], [8.4, -16, 6.6]].forEach(([x, z, h], i) => stacks.set(i, x, h / 2, z, 1, h, 1));
    stacks.count(3); stacks.commit();
  }
  const puffs = S.instanced(S.geo.sphere(1, 9), S.mat('#ffffff'), 9);
  // The lab floor: mint with our own circuit traces and a red rim (brand), like the yard mat in Close the Loop.
  S.mat2d(30, 17.5, (g, w, h) => {
    g.fillStyle = '#c9f5e3'; g.beginPath(); g.roundRect(0, 0, w, h, 50); g.fill();
    g.strokeStyle = '#a6e9cf'; g.lineWidth = 8; g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const y = 40 + ((i * 97) % (h - 80)), x = 30 + ((i * 211) % (w - 220)), d = i % 2 ? 34 : -34;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 100, y); g.lineTo(x + 134, y + d); g.lineTo(x + 230, y + d); g.stroke();
      g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 230, y + d, 8, 0, 7); g.fillStyle = '#a6e9cf'; g.fill();
    }
    g.strokeStyle = '#e8112d'; g.lineWidth = 12; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 44); g.stroke();
  }, { at: [0, 0.03, 1.4], px: 30 });
  // Pegboard wall of the Test Lab behind the belt (upright), with tool outlines and tipped bins in front of it.
  S.mat2d(30, 3.6, (g, w, h) => {
    g.fillStyle = '#e9b97a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c48a4a';
    for (let y = 14; y < h; y += 22) for (let x = 14; x < w; x += 22) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round';
    const tools = [[60, '#2ee6e6'], [190, '#ff5fa2'], [520, '#ffcf33'], [700, '#9a47ff'], [880, '#8ec640']];
    for (const [x, c] of tools) { g.fillStyle = c; g.beginPath(); g.roundRect(x, 24, 26, 62, 9); g.fill(); g.stroke(); g.beginPath(); g.arc(x + 13, 22, 16, Math.PI, 0); g.stroke(); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(300, 20, 150, 66, 12); g.fill(); g.stroke();
    g.strokeStyle = '#8ec640'; g.lineWidth = 7; g.beginPath(); g.moveTo(320, 52); g.lineTo(335, 68); g.lineTo(362, 36); g.stroke();
    g.strokeStyle = '#e8112d'; g.beginPath(); g.moveTo(392, 38); g.lineTo(426, 70); g.moveTo(426, 38); g.lineTo(392, 70); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(375, 26); g.lineTo(375, 80); g.stroke();
    g.fillStyle = '#bf590e'; g.fillRect(0, h - 10, w, 10);
  }, { at: [0, 1.8, -9.2], upright: true, px: 32 });
  S.pin('TEST LAB', V3(5.2, 3.2, -9.0), { cls: 's25-pill bt-sign', anchor: 'center' });

  // ── the belt (one long toy conveyor), the ring light, the dropper ──
  const beltG = S.group({ at: [0, 0, BELT_Z] });
  S.box(32, 1.0, 2.6, { r: 0.3, color: '#2a2340', parent: beltG, at: [0, 0.95, 0] });
  S.box(32, 0.14, 2.2, { color: '#4a4363', parent: beltG, at: [0, BELT_Y - 0.06, 0] });
  S.box(32, 0.34, 0.24, { r: 0.1, color: '#ff8a1e', parent: beltG, at: [0, BELT_Y + 0.08, 1.2] });
  S.box(32, 0.34, 0.24, { r: 0.1, color: '#ff8a1e', parent: beltG, at: [0, BELT_Y + 0.08, -1.2] });
  const chevrons = S.instanced(S.geo.box(0.22, 0.04, 1.7), S.mat('#6b6386'), 24);
  const legs = S.instanced(S.geo.cyl(0.22, 0.26, 0.5, 8), S.mat(INK), 12);
  for (let i = 0; i < 10; i++) legs.set(i, -13.5 + i * 3, 0.25, BELT_Z + (i % 2 ? 0.9 : -0.9));
  legs.count(10); legs.commit();
  const ringGeo = new T.TorusGeometry(1.35, 0.16, 10, 40); mine.push(ringGeo);
  const ringLight = new T.Mesh(ringGeo, S.mat('#fff6c0', { basic: true })); ringLight.rotation.x = Math.PI / 2; ringLight.position.set(0, RING_Y, BELT_Z); S.scene.add(ringLight);
  S.cyl(0.12, 0.12, RING_Y - 1.0, { color: '#d9d3e6', at: [0, (RING_Y + 1.0) / 2, BELT_Z - 1.55], seg: 8 });
  S.box(0.24, 0.24, 1.6, { color: '#d9d3e6', at: [0, RING_Y, BELT_Z - 0.8] });
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,245,170,1)'); gr.addColorStop(0.45, 'rgba(255,225,100,.45)'); gr.addColorStop(1, 'rgba(255,225,100,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); mine.push(t); return t;
  })();
  const spotMat = new T.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0.55, blending: T.AdditiveBlending }); mine.push(spotMat);
  const spotGeo = new T.PlaneGeometry(3.6, 3.0); mine.push(spotGeo);
  const spot = new T.Mesh(spotGeo, spotMat); spot.rotation.x = -Math.PI / 2; spot.position.set(0, BELT_Y + 0.03, BELT_Z); S.scene.add(spot);
  // the water dropper: a glass tube, a purple bulb (hidden unless the puzzle has one)
  const dropper = S.group({ at: [2.4, RING_Y + 0.7, BELT_Z + 0.3] }); dropper.visible = false;
  S.cyl(0.16, 0.16, 1.5, { color: '#bfefff', parent: dropper, at: [0, 0, 0], seg: 10 });
  const bulb = S.sphere(0.36, { color: '#9a47ff', parent: dropper, at: [0, 0.95, 0], seg: 12 });
  S.cone(0.15, 0.45, { color: '#bfefff', parent: dropper, at: [0, -0.95, 0], seg: 8 }).rotation.x = Math.PI;
  const dropBall = S.sphere(0.2, { color: '#2ee6e6', seg: 10 }); dropBall.visible = false;
  const dropS = { home: [2.4, RING_Y + 0.7, BELT_Z + 0.3] };

  // ── cast: Ohm (with a clipboard: he tests everything twice) and Static ──
  const ohm = S.sprite({ draw: drawOhm, w: 256, h2: 256, height: 4.6, at: OHM });
  ohm.obj.userData.floor = 0; S.blob(ohm.obj, { r: 1.5 });
  const stat = S.sprite({ cast: 'static', mood: 'happy', height: 1.9, at: STATIC_HOME });
  stat.obj.userData.floor = 0; S.blob(stat.obj, { r: 0.8 });

  const bubble = document.createElement('div'); bubble.className = 's25-bubble bt-ohm';
  bubble.innerHTML = '<span class="s25-bubble__who">OHM</span><span class="bt-say"></span>';
  const sayEl = bubble.querySelector('.bt-say');
  S.view.appendChild(bubble);
  const bubblePin = { show(on) { bubble.style.display = on ? '' : 'none'; } };
  bubblePin.show(false);
  const sbub = document.createElement('div'); sbub.className = 's25-bubble bt-static';
  sbub.innerHTML = '<span class="s25-bubble__who">STATIC</span><span class="bt-say"></span>';
  const sSayEl = sbub.querySelector('.bt-say');
  const sOff = [0, 0];
  const sBubblePin = S.pin(sbub, () => V3(stat.obj.position.x, stat.obj.position.y + 2.2, stat.obj.position.z), { get anchor() { const x = stat.obj.position.x; return stat.obj.position.z < -2 ? 'left' : x > 6 ? 'bottom-right' : x < -6 ? 'bottom-left' : 'bottom'; }, get offset() { const x = stat.obj.position.x, back = stat.obj.position.z < -2; sOff[0] = back ? 70 : x > 6 ? 30 : x < -6 ? -30 : 0; sOff[1] = back ? 30 : -4; return sOff; } });
  sBubblePin.show(false);
  const topEl = document.createElement('div'); topEl.className = 's25-pill s25-pill--big s25-pill--read bt-top'; S.view.appendChild(topEl);
  const mineEl = document.createElement('div'); mineEl.className = 's25-pill bt-mine'; mineEl.style.display = 'none'; S.view.appendChild(mineEl);

  // ── shared instanced meshes: wire, joints, clips, critters, eyes, rays, gates, bins ──
  const MAXW = 40;
  const wireOut = S.instanced(S.geo.box(1, 0.26, 0.62), S.mat(INK), MAXW);
  const wireCore = S.instanced(S.geo.box(1, 0.3, 0.34), S.mat('#ff8a1e'), MAXW);
  const joints = S.instanced(S.geo.cyl(0.31, 0.31, 0.32, 12), S.mat(INK), 24);
  const clips = S.instanced(S.geo.box(0.7, 0.36, 0.5, 0.12), S.mat('#ffffff'), 8, { colors: true });
  const MAXC = 64;
  const critBody = S.instanced(S.geo.sphere(0.33, 14), S.mat('#ffffff'), MAXC, { colors: true });
  const critTuft = S.instanced(S.geo.cone(0.12, 0.34, 5), S.mat('#ff8a1e'), MAXC);
  const whites = S.instanced(S.geo.sphere(0.12, 8), S.mat('#ffffff', { basic: true }), MAXC * 2 + 24);
  const pupils = S.instanced(S.geo.sphere(0.07, 6), S.mat(INK, { basic: true }), MAXC * 2 + 24);
  const rays = S.instanced(S.geo.box(0.12, 0.5, 0.12), S.mat('#ffe14d', { basic: true }), 24);
  const pillars = S.instanced(S.geo.box(0.6, 4.2, 0.6, 0.18), S.mat('#e8112d'), 8);
  const bars = S.instanced(S.geo.box(5.6, 0.6, 0.7, 0.2), S.mat('#ffcf33'), 4);
  const doors = S.instanced(S.geo.box(2.05, 3.3, 0.22, 0.08), S.mat('#2a2340'), 8);
  const gateLamps = S.instanced(S.geo.sphere(0.42, 12), S.mat('#ffffff', { basic: true }), 4, { colors: true });
  const crates = S.instanced(S.geo.box(4.0, 1.3, 2.4, 0.3), S.mat('#ffffff'), 6, { colors: true });
  const crateIn = S.instanced(S.geo.box(3.4, 0.2, 1.8, 0.06), S.mat('#5f5f6b'), 3);
  const selRingGeo = new T.TorusGeometry(1.0, 0.07, 8, 40); mine.push(selRingGeo);
  const bracket = new T.Mesh(selRingGeo, S.mat('#ffcf33', { basic: true })); bracket.rotation.x = Math.PI / 2; S.scene.add(bracket); bracket.visible = false;

  // ── pooled benches (cardboard + two foil strips), ruler arms, detectors ──
  const rulerTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const g = c.getContext('2d'); g.fillStyle = '#9fdcff'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 3, 256, 6);
    g.fillStyle = '#1f6f9a'; for (let x = 4; x < 256; x += 8) g.fillRect(x, 32 - (x % 40 === 4 ? 16 : 9), 2, 32);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; mine.push(t); return t;
  })();
  const rulerMat = new T.MeshToonMaterial({ color: 0xffffff, map: rulerTex }); mine.push(rulerMat);
  const rulerGeo = new T.BoxGeometry(4.6, 0.12, 0.8); rulerGeo.translate(-2.3, 0, 0); mine.push(rulerGeo);
  const benches = [], rulers = [];
  for (let i = 0; i < 3; i++) {
    const g = S.group(); g.visible = false;
    S.box(6.6, 0.18, 3.4, { r: 0.06, color: '#c99257', parent: g, at: [0, 0.09, 0] });
    S.mat2d(6.4, 3.2, drawBench, { parent: g, at: [0, 0.19, 0], px: 56 });
    benches.push(g);
    const r = S.group(); r.visible = false;
    S.cyl(0.2, 0.26, 0.8, { color: '#7d8aa3', parent: r, at: [0, 0.4, -0.55], seg: 10 });
    const piv = S.group({ parent: r, at: [0, 0.8, 0] });
    const arm = new T.Mesh(rulerGeo, rulerMat); piv.add(arm);
    rulers.push({ g: r, piv, k: 0 });
  }
  const listeners = [], lamps = [];
  for (let i = 0; i < 2; i++) {
    const g = S.group(); g.visible = false;
    const body = S.group({ parent: g });
    const bodyMat = S.mat('#2ee6e6').clone(); mine.push(bodyMat);
    const shell = new T.Mesh(S.geo.box(1.8, 1.35, 1.0, 0.32), bodyMat); shell.position.y = 0.8; body.add(shell);
    const grille = S.cyl(0.4, 0.4, 0.14, { color: INK, parent: body, at: [0, 0.62, 0.5], seg: 18 }); grille.rotation.x = Math.PI / 2;
    const earL = S.group({ parent: body, at: [-0.7, 1.35, 0] }), earR = S.group({ parent: body, at: [0.7, 1.35, 0] });
    S.sphere(0.42, { color: '#ff8fb8', parent: earL, at: [0, 0.45, 0], seg: 12 }).scale.set(0.8, 1.35, 0.42);
    S.sphere(0.42, { color: '#ff8fb8', parent: earR, at: [0, 0.45, 0], seg: 12 }).scale.set(0.8, 1.35, 0.42);
    S.cyl(0.05, 0.05, 0.9, { color: INK, parent: body, at: [0.25, 1.75, -0.2], seg: 6 }).rotation.z = -0.35;
    S.sphere(0.13, { color: '#ffcf33', parent: body, at: [0.41, 2.18, -0.2], seg: 8 });
    listeners.push({ kind: 'listener', g, body, bodyMat, earL, earR, state: 'sleep', glow: 0, wake: 0, pin: null, zpin: null, npin: null });
  }
  for (let i = 0; i < 2; i++) {
    const g = S.group(); g.visible = false;
    S.cyl(0.62, 0.72, 0.26, { color: '#9a47ff', parent: g, at: [0, 0.13, 0], seg: 16 });
    S.cyl(0.09, 0.09, 1.35, { color: '#d9d3e6', parent: g, at: [0, 0.9, 0], seg: 8 });
    const head = S.group({ parent: g, at: [0, 1.55, 0] });
    S.cyl(0.3, 0.36, 0.34, { color: '#c9ced9', parent: head, at: [0, 0.05, 0], seg: 12 });
    const glassMat = S.mat('#d2c8f0').clone(); mine.push(glassMat);
    const glass = new T.Mesh(S.geo.sphere(0.72, 18), glassMat); glass.position.y = 0.78; head.add(glass);
    S.cyl(0.22, 0.56, 0.42, { color: '#ff5fa2', parent: head, at: [-0.16, 1.58, -0.12], seg: 14 }).rotation.z = 0.32;
    const brow = S.box(0.42, 0.1, 0.08, { color: INK, parent: head, at: [0.26, 1.3, 0.55] });
    const haloMat = new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }); mine.push(haloMat);
    const halo = new T.Sprite(haloMat); halo.position.y = 0.78; halo.scale.set(0.01, 0.01, 1); head.add(halo);
    lamps.push({ kind: 'picky', g, head, glass, glassMat, brow, halo, haloMat, state: 'sleep', glow: 0, lean: 0, sniff: 0, pin: null, zpin: null, fpin: null });
  }

  // ── thing props: chunky toys from primitives, lying across x (≈ 2.2 long), bottom at y = 0 ──
  const halfCyl = new T.CylinderGeometry(0.7, 0.7, 0.28, 18, 1, false, 0, Math.PI); mine.push(halfCyl);
  const halfCylIn = new T.CylinderGeometry(0.58, 0.58, 0.32, 18, 1, false, 0, Math.PI); mine.push(halfCylIn);
  const bandGeo = new T.TorusGeometry(0.55, 0.09, 6, 22); mine.push(bandGeo);
  const clipGeo = new T.TorusGeometry(0.5, 0.06, 6, 20); mine.push(clipGeo);
  const hexGeo = new T.CylinderGeometry(0.2, 0.2, 1.4, 6); mine.push(hexGeo);
  const spongeTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = 'rgba(150,110,0,.35)';
    for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse((i * 37) % 128, (i * 23) % 64, 3 + (i % 3), 2 + (i % 2), 0, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; mine.push(t); return t;
  })();
  const spongeMat = new T.MeshToonMaterial({ color: '#ffd84d', map: spongeTex }); mine.push(spongeMat);
  const wetSpongeMat = new T.MeshToonMaterial({ color: '#d79a1a', map: spongeTex }); mine.push(wetSpongeMat);
  function makeThing(id) {
    const g = new T.Group();
    const icon = thing(id).icon;
    const add = (geo, color, x, y, z, m) => { const o = new T.Mesh(geo, m || S.mat(color)); o.position.set(x, y, z); g.add(o); return o; };
    const shine = (x, y, z) => { add(S.geo.sphere(0.22, 10), '#ffffff', x, y, z).scale.set(1.4, 0.35, 0.8); add(S.geo.sphere(0.15, 8), '#2ee6e6', x + 0.75, y - 0.05, z + 0.35).scale.set(1, 1.3, 1); };
    let top = 0.2;
    switch (icon) {
      case 'foil':
        add(S.geo.box(2.3, 0.12, 1.15, 0.05), '#c9ced9', 0, 0.06, 0);
        add(S.geo.box(0.95, 0.1, 0.55, 0.04), '#f4f6fb', -0.4, 0.13, 0.15).rotation.y = 0.5;
        add(S.geo.box(0.7, 0.1, 0.45, 0.04), '#eef0f6', 0.55, 0.12, -0.18).rotation.y = -0.4; top = 0.18; break;
      case 'coin':
        add(S.geo.cyl(0.78, 0.78, 0.16, 22), '#f0b429', 0, 0.08, 0); add(S.geo.cyl(0.6, 0.6, 0.18, 22), '#ffe08a', 0, 0.09, 0); top = 0.18; break;
      case 'clip': {
        const a = add(clipGeo, '#b8c0cc', 0, 0.08, 0); a.rotation.x = Math.PI / 2; a.scale.set(2.2, 0.75, 1);
        const b = add(clipGeo, '#d5dbe4', 0.15, 0.1, 0); b.rotation.x = Math.PI / 2; b.scale.set(1.6, 0.48, 1); top = 0.16; break;
      }
      case 'spoon':
        add(S.geo.box(1.5, 0.12, 0.26, 0.05), '#c9ced9', -0.45, 0.15, 0); add(S.geo.sphere(0.45, 12), '#e4e8f0', 0.6, 0.14, 0).scale.set(1.2, 0.34, 0.85); top = 0.26; break;
      case 'fork':
        add(S.geo.box(1.5, 0.12, 0.26, 0.05), '#2ee6e6', -0.45, 0.15, 0); add(S.geo.sphere(0.45, 12), '#5ef0f0', 0.6, 0.14, 0).scale.set(1.2, 0.34, 0.85); top = 0.26; break;
      case 'pencil': {
        const b = add(hexGeo, '#ffcf33', 0, 0.2, 0); b.rotation.z = Math.PI / 2;
        const c = add(S.geo.cyl(0.07, 0.07, 2.4, 6), '#3a344d', 0, 0.2, 0); c.rotation.z = Math.PI / 2;
        const l = add(S.geo.cone(0.2, 0.42, 6), '#f2c48d', -0.91, 0.2, 0); l.rotation.z = Math.PI / 2;
        const r = add(S.geo.cone(0.2, 0.42, 6), '#f2c48d', 0.91, 0.2, 0); r.rotation.z = -Math.PI / 2; top = 0.4; break;
      }
      case 'fruit': {
        const o = add(halfCyl, '#e8112d', 0, 0.14, 0.25); o.rotation.y = Math.PI; o.scale.set(1.5, 1, 1.1);
        const i2 = add(halfCylIn, '#fff1c9', 0, 0.15, 0.25); i2.rotation.y = Math.PI; i2.scale.set(1.5, 1, 1.1); top = 0.3; break;
      }
      case 'leaf': case 'leaf-dry': {
        const dry = icon === 'leaf-dry';
        const l = add(S.geo.sphere(0.6, 12), dry ? '#b5793a' : '#3fcf8e', 0.1, 0.1, 0); l.scale.set(1.75, dry ? 0.28 : 0.18, 0.85); if (dry) l.rotation.x = 0.25;
        add(S.geo.box(0.8, 0.08, 0.08), dry ? '#7a4a1e' : '#2a8f5c', -1.0, 0.1, 0); top = 0.24; break;
      }
      case 'dough':
        add(S.geo.sphere(0.62, 14), '#ff5fa2', -0.25, 0.3, 0).scale.set(1.3, 0.55, 0.9); add(S.geo.sphere(0.42, 12), '#ff8fc0', 0.55, 0.26, 0.05).scale.set(1, 0.62, 1); top = 0.6; break;
      case 'sponge':
        add(S.geo.box(2.1, 0.55, 1.1, 0.12), null, 0, 0.28, 0, spongeMat); top = 0.56; break;
      case 'sponge-wet':
        add(S.geo.box(2.1, 0.5, 1.1, 0.12), null, 0, 0.25, 0, wetSpongeMat); shine(-0.3, 0.52, 0.1); top = 0.52; break;
      case 'paper':
        add(S.geo.box(2.2, 0.05, 1.4), '#ffffff', 0, 0.03, 0); add(S.geo.box(0.55, 0.06, 0.55), '#e9e3f5', 0.85, 0.06, -0.42).rotation.y = 0.78; top = 0.08; break;
      case 'paper-wet':
        add(S.geo.box(2.2, 0.05, 1.4), '#b9cce0', 0, 0.03, 0); shine(-0.2, 0.08, 0.1); top = 0.1; break;
      case 'stick':
        add(S.geo.box(2.3, 0.12, 0.42, 0.06), '#e9c98f', 0, 0.06, 0); top = 0.12; break;
      case 'band': { const o = add(bandGeo, '#9a47ff', 0, 0.09, 0); o.rotation.x = Math.PI / 2; o.scale.set(1.7, 0.8, 1); top = 0.18; break; }
      case 'static':
        add(S.geo.sphere(0.45, 10), '#b98aff', -0.3, 0.3, 0).scale.set(1.2, 0.7, 1); add(S.geo.sphere(0.36, 10), '#d2b8ff', 0.45, 0.26, 0.05).scale.set(1, 0.7, 1); top = 0.55; break;
      case 'you':
        add(S.geo.box(2.0, 0.4, 0.5, 0.19), '#c68642', 0, 0.2, 0); add(S.geo.box(0.36, 0.08, 0.36, 0.04), '#f1d2b4', 0.78, 0.42, 0); top = 0.42; break;
      default:
        add(S.geo.box(2.0, 0.3, 0.8, 0.1), '#d9d3e6', 0, 0.15, 0); top = 0.3;
    }
    g.userData.top = top;
    return g;
  }

  // ── game state ──
  const G = {
    level: Math.min(Math.max(ctx.level || 1, 1), levels.length), pz: 0, phase: 'boot', P: null,
    gates: 0, twice: 0, firstDrop: 0, missed: 0, surprises: 0, tests: 0, pend: null, queue: 0, completed: false,
    toyDone: false, rung: 0, rungAt: -99, idle: 0, mood: 0, sSay: 0, sayN: 0, inset: null, met: {}, lv: { first: 0, gates: 0, missed: 0, twice: 0 },
    botWrong: {}, lastDots: null, binItems: [],
  };
  let run = 0, alive = true;
  const pz = () => G.P;

  function say(text, mood, ms) {
    sayEl.textContent = text || '';
    bubblePin.show(!!text);
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    if (mood) setMood(mood);
    if (text) hud.describe(text);
    const my = ++G.sayN;
    if (ms) kit.after(ms, () => { if (G.sayN === my) bubblePin.show(false); });
  }
  function setMood(m, hold = 2.6) { ohm.setMood(m); G.mood = hold; }
  function staticSay(text, ms = 3500) {
    sSayEl.textContent = text || ''; sBubblePin.show(!!text);
    if (text) { const my = ++G.sSay; kit.after(ms, () => { if (G.sSay === my) sBubblePin.show(false); }); }
  }
  const pins = [];   // per-puzzle pins
  function addPin(content, target, o) { const pn = S.pin(content, target, o); pins.push(pn); return pn; }
  function dropPin(pn) { if (!pn) return; pn.remove(); const i = pins.indexOf(pn); if (i >= 0) pins.splice(i, 1); }

  // ── rigs: one bench + its loop, detectors and gate ──
  function layoutFor(def) {
    const t = def.type;
    if (t === 'fix') {
      const L = def.loops || [];
      // three benches in a staircase: back-left, middle, front-right (↑ goes back, ↓ comes forward)
      return L.map((lp, i) => ({ cx: -5.5 + i * 6.4, z0: -3.4 + i * 2.35, s: 0.72, W: 3.1, D: 2.4, dets: [lp.detector], detAt: [[3.1, 1.2]], gate: { dx: -0.3, dz: 3.75, s: 0.4, name: String(lp.gate || 'gate').toUpperCase() } }));
    }
    if (t === 'fair') {
      return (def.tests || []).slice(0, 2).map((ts, i) => ({ cx: i ? 5.9 : -4.4, z0: -1.9, s: 1.0, W: 4.2, D: 4.3, dets: ['listener'], detAt: [[0, 4.3]], gate: null, press: ts.press, test: ts }));
    }
    const dets = t === 'predict' || t === 'sort' ? (def.detectors || ['listener', 'picky']) : t === 'pattern' ? ['listener', 'picky'] : [def.detector || 'listener'];
    if (def.compact) return [{ cx: 0, z0: -2.5, s: 1.15, W: 7.6, D: 3.6, dets: def.detector ? [def.detector] : [], detAt: [[3.9, 3.6]], gate: t === 'open' ? { dx: 10.3, dz: 0.2, s: 0.7, name: 'GATE' } : null }];
    if (t === 'sort' || t === 'pattern') return [{ cx: 0, z0: -2.5, s: 1.15, W: 7.6, D: 3.6, dets, detAt: [[-3.9, 3.6], [3.9, 3.6]], gate: null }];
    const detAt = dets.length > 1 ? [[-4.2, 5.6], [4.2, 5.6]] : [[4.2, 5.6]];
    return [{ cx: 0, z0: -1.6, s: 1.4, W: 8.3, D: 5.6, dets, detAt, gate: t === 'open' && !def.noGate ? { dx: 10.3, dz: 1.2, s: 0.74, name: 'GATE' } : null }];
  }
  function buildRig(spec, i) {
    const { cx, z0, s, W, D } = spec;
    const so = 1.9 * s;
    const pts = [[cx - so, z0], [cx + so, z0], [cx + W, z0], [cx + W, z0 + D], [cx - W, z0 + D], [cx - W, z0], [cx - so, z0]];
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const L = cum[cum.length - 1];
    const at = (sv) => {
      sv = ((sv % L) + L) % L;
      let k = 1; while (k < cum.length - 1 && cum[k] < sv) k++;
      const u = (sv - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1);
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u, k - 1];
    };
    const sOf = (x, z) => {  // nearest arc length to a point
      let best = 0, bd = Infinity;
      for (let sv = 0; sv < L; sv += 0.1) { const [px, pz2] = at(sv); const d = (px - x) ** 2 + (pz2 - z) ** 2; if (d < bd) { bd = d; best = sv; } }
      return best;
    };
    const rig = { i, spec, cx, z0, s, W, D, so, pts, L, at, dots: 'idle', off: 0, dT: 0, onGap: null, dets: [], gate: null, pins: [], press: spec.press || 'ruler' };
    const n = Math.max(8, Math.round(L / DOT_SP));
    rig.dotS = Array.from({ length: n }, (_, k) => (k + 0.5) * (L / n));
    rig.gapS = so;                                  // the middle of the bench segment
    // the bench (pooled)
    const b = benches[i]; b.visible = true; b.position.set(cx, 0, z0); b.scale.setScalar(s);
    rig.bench = b;
    rig.stripTop = 0.21 * s;
    rig.gapPos = V3(cx, rig.stripTop, z0);
    const small = s < 0.8; rig.small = small;
    if (!small) {
      rig.pins.push(addPin('EARTH', () => V3(cx - 1.2 * s, 0.25, z0 - 1.5 * s), { cls: 's25-pill bt-strip', anchor: 'bottom' }));
      rig.pins.push(addPin('SPACE', () => V3(cx + 1.2 * s, 0.25, z0 - 1.5 * s), { cls: 's25-pill bt-strip', anchor: 'bottom' }));
    }
    // the ruler arm (pooled) — or, for test B of the fair puzzle, a finger
    if (rig.press === 'ruler') {
      const r = rulers[i]; r.g.visible = true; r.g.position.set(cx + 3.05 * s, 0, z0); r.g.scale.setScalar(s); r.k = 0; rig.ruler = r;
    }
    // detectors
    spec.dets.forEach((kind, k) => {
      const d = kind === 'picky' ? lamps.find((x) => !x.rig) : listeners.find((x) => !x.rig);
      if (!d) return;
      const [dx, dz] = spec.detAt[k] || spec.detAt[0];
      const z = z0 + dz;
      d.g.visible = true; d.g.position.set(cx + dx, 0, z); d.g.scale.setScalar(s < 0.8 ? 0.8 : s); d.state = 'sleep'; d.glow = 0; d.wake = 0; d.rig = rig; d.s = sOf(cx + dx, z);
      const lbl = M.detectors[kind] ? M.detectors[kind].label : kind.toUpperCase();
      d.pin = addPin(lbl, () => V3(d.g.position.x, 0.05, d.g.position.z + 0.95 * d.g.scale.x), { cls: 's25-pill bt-det', anchor: 'top' });
      d.zpin = addPin('<span>Z</span><span>z</span><span>z</span>', () => V3(d.g.position.x + 0.6 * d.g.scale.x, (kind === 'picky' ? 3.4 : 2.3) * d.g.scale.x, d.g.position.z), { cls: 'bt-z', html: true, anchor: 'bottom-left' });
      if (kind === 'listener') d.npin = addPin('♪', () => V3(d.g.position.x - 0.9, 2.6 * d.g.scale.x, d.g.position.z), { cls: 'bt-note', anchor: 'bottom' });
      else d.fpin = addPin('Too faint.', () => V3(d.g.position.x + 0.9 * d.g.scale.x, 3.2 * d.g.scale.x, d.g.position.z), { cls: 's25-pill bt-faint', anchor: 'bottom-left' });
      rig.dets.push(d);
    });
    // gate
    if (spec.gate) {
      rig.gate = { x: cx + spec.gate.dx, z: z0 + spec.gate.dz, s: spec.gate.s, open: 0, name: spec.gate.name, was: false };
      rig.gate.pin = addPin(spec.gate.name, () => V3(rig.gate.x, 0.1, rig.gate.z + 0.7), { cls: 's25-pill bt-gate', anchor: 'top' });
    }
    rig.dotsPin = addPin('', () => V3(cx, 0.25, z0 + (small ? 1.6 : spec.press ? 1.55 : 2.15) * s), { cls: 's25-pill bt-dots', anchor: 'top', html: true });
    rig.dotsPin.show(false);
    return rig;
  }
  function clearRigs() {
    for (const b of benches) b.visible = false;
    for (const r of rulers) r.g.visible = false;
    for (const d of [...listeners, ...lamps]) { d.g.visible = false; d.rig = null; }
    for (const pn of pins.splice(0)) pn.remove();
    bracket.visible = false;
  }

  // ── things (items): on the belt, in the air, on a gap, in a bin ──
  function newItem(id) {
    const it = { id, base: id, g: S.group(), prop: null, where: 'belt', wp: V3(0, BELT_Y, BELT_Z), sq: 0, air: null, rig: null, bin: null, pin: null, scale: 1, hidden: false };
    setItemProp(it, id);
    it.pin = S.pin('', () => V3(it.wp.x, it.wp.y + (it.where === 'belt' ? -0.1 : 0), it.wp.z + (it.where === 'belt' ? 1.25 : 0.8)), { cls: 's25-pill bt-thing', anchor: 'top', html: true });
    labelItem(it);
    return it;
  }
  function setItemProp(it, id) {
    if (it.prop) it.g.remove(it.prop);
    it.id = id; it.prop = makeThing(id); it.g.add(it.prop);
  }
  function labelItem(it, sel) {
    const wet = !!thing(it.id).icon && /wet/.test(thing(it.id).icon);
    it.pin.inner.className = 's25-pill bt-thing' + (sel ? ' is-sel' : '') + (wet ? ' is-wet' : '');
    it.pin.el.style.zIndex = sel ? '2' : '';
    it.pin.set(esc(thing(it.id).label) + (wet ? '<i class="bt-drop"></i>' : ''), true);
  }
  function killItem(it) { if (!it) return; S.scene.remove(it.g); it.pin.remove(); it.dead = true; }

  // ── a live puzzle ──
  function newP(def) {
    const P = { def, type: def.type, rigs: [], belt: [], pos: 0, posT: 0, posF: 0, rigSel: 0, choice: 0, locked: false, pressed: {}, misses: 0,
      script: def.guided && Array.isArray(def.script) ? 0 : -1, solved: false, items: [], tiles: null, sortI: 0, guess: null };
    return P;
  }
  function chosen(P = pz()) { return P && P.belt.length ? P.belt[((P.pos % P.belt.length) + P.belt.length) % P.belt.length] : null; }
  function setBelt(P, ids) {
    for (const it of P.belt) killItem(it);
    P.belt = (ids || []).map((id) => newItem(id));
    P.items.push(...P.belt);
    P.pos = 0; P.posT = 0; P.posF = 0;
  }
  function clearPuzzle() {
    const P = pz();
    hideTiles(); hideHelp(); clearChips(); hideQ();
    if (P) for (const it of P.items) if (!G.binItems.includes(it)) killItem(it);
    clearRigs();
    if (G.finger) G.finger.obj.visible = false;
    if (G.staticRide) { G.staticRide = null; stat.setBase(0); kit.tween(stat.obj.position, { x: (G.home || STATIC_HOME)[0], z: (G.home || [0, STATIC_HOME[2]])[1] }, 400, 'inOut'); }
    G.P = null;
  }
  function clearBins() { for (const it of G.binItems) killItem(it); G.binItems = []; if (G.bins) for (const b of G.bins) b.pin.remove(); G.bins = null; mineEl.style.display = 'none'; }

  // ── choice tiles (predict / pattern / fair / remix) ──
  let tilesWrap = null, tilesPin = null;
  function showTiles(P, labels, at, o = {}) {
    hideTiles();
    tilesWrap = document.createElement('div'); tilesWrap.className = 'bt-choices';
    const row = at === 'bottom';
    tilesWrap.style.gridTemplateColumns = row ? `repeat(${labels.length}, auto)` : labels.length > 2 || o.cols === 2 ? '1fr 1fr' : `repeat(${labels.length}, auto)`;
    if (row) tilesWrap.classList.add('is-row');
    if (o.ask) { const a = document.createElement('div'); a.className = 's25-pill bt-ask'; a.textContent = o.ask; a.style.gridColumn = '1 / -1'; a.style.justifySelf = 'center'; tilesWrap.appendChild(a); }
    labels.forEach((l, i) => {
      const d = document.createElement('div'); d.className = 'bt-choice' + (o.big ? ' is-big' : '');
      const k = labels.length === 2 ? (i ? '→' : '←') : '';
      d.innerHTML = (k === '←' ? `<span class="s25-key">${k}</span>` : '') + esc(l) + (k === '→' ? `<span class="s25-key">${k}</span>` : '');
      d.dataset.tile = i;
      tilesWrap.appendChild(d);
    });
    P.tiles = { n: labels.length, kind: o.kind };
    if (row) { S.view.appendChild(tilesWrap); tilesPin = { remove() { tilesWrap && tilesWrap.remove(); } }; }
    else tilesPin = S.pin(tilesWrap, at, { anchor: 'center' });
    updateTiles();
  }
  function hideTiles() { if (tilesPin) { const w = tilesWrap; tilesPin.remove(); if (w) w.remove(); tilesPin = null; tilesWrap = null; } const P = pz(); if (P) P.tiles = null; }
  function updateTiles() {
    const P = pz(); if (!tilesWrap || !P) return;
    for (const d of tilesWrap.querySelectorAll('.bt-choice')) {
      const i = Number(d.dataset.tile);
      d.classList.toggle('is-sel', i === P.choice);
      d.classList.toggle('is-dim', P.locked && i !== P.choice);
    }
  }

  // ── bins (sort, pattern, remix) ──
  function showBins(kind) {
    const keysB = kind === 'mine' ? ['m0', 'm1', 'm2'] : ['lot', 'little', 'hardly'];
    G.bins = keysB.map((k, i) => {
      const x = -6.6 + i * 6.6, z = 4.6;
      const el = document.createElement('div'); el.className = 's25-pill bt-bin';
      el.style.background = kind === 'mine' ? '#ffe2b8' : BIN_COL[k];
      el.innerHTML = kind === 'mine' ? `THING ${i + 1}<span class="bt-guess">YOU GUESSED</span>` : `${esc((M.groups[k] || {}).label || k)}<small>${k === 'lot' ? 'fast dots' : k === 'little' ? 'slow dots' : 'still dots'}</small><span class="bt-guess">YOU GUESSED</span>`;
      const pin = S.pin(el, () => V3(x, 1.4, z + 1.25), { anchor: 'top' });
      return { key: k, x, z, el, pin, n: 0 };
    });
  }
  function updateBins(sel, guess) {
    if (!G.bins) return;
    G.bins.forEach((b, i) => { b.el.classList.toggle('is-sel', i === sel); b.el.classList.toggle('is-guess', i === guess); });
  }

  // ── flow ──
  async function start() {
    const my = ++run;
    G.phase = 'cards';
    hud.level(0, 0);
    if (isRemix) return remixStart(my);
    if (G.level === 1 && G.pz === 0 && !G.toyDone) return toy();
    await S.card({ kind: 'intro', kicker: 'SPARK WORKS · TEST LAB', title: 'Bridge the gap!', lines: ['Drop a thing across the gap. The ruler presses it. Watch the dots.', { text: 'BUILDER: ← → roll the belt. PLAYER: SPACE presses.', small: true }],
      keys: [{ key: 'space', label: 'LET\'S GO', primary: true }] });
    if (my !== run) return;
    levelStart(my);
  }
  // Toy first (v2): a toy bench with foil, a plastic spoon and an apple slice. Any key does something. ~15 s.
  function toy() {
    const def = (levels[0].puzzles[0] && levels[0].puzzles[0].type === 'toy') ? levels[0].puzzles[0] : { type: 'toy', detector: 'listener', belt: ['foil', 'plasticSpoon', 'apple'], seconds: 15 };
    clearPuzzle();
    G.toy = true; G.toyT = 0; G.toyTests = 0; G.toyEnding = false;
    const P = G.P = newP({ ...def, type: 'toy', dropper: true });
    P.rigs = layoutFor({ type: 'toy', detector: def.detector }).map(buildRig);
    setBelt(P, def.belt);
    dropper.visible = true;
    G.phase = 'toy';
    hud.title(`${qTitle} · free play`);
    topEl.innerHTML = '<b>FREE PLAY</b> Any key! <span class="s25-key">←</span><span class="s25-key">→</span> roll, <span class="s25-key">SPACE</span> press.';
    say(def.say || 'A toy bench! Roll the belt. Drop anything. See what the Listener does.', 'happy');
    railFor(); S.rail.glow('space', true);
    meetDetectors(P);
  }
  async function endToy() {
    const my = run;
    G.toyEnding = true; G.toy = false; G.toyDone = true; G.phase = 'cards';
    S.rail.glow('space', false);
    // playtest 2: one card, not two back to back ("Now open the gates!" is merged into the Level 1 card)
    G.pz = levels[0].puzzles[0] && levels[0].puzzles[0].type === 'toy' ? 1 : 0;
    levelStart(my, ['Now open the gates! Each gate opens when its detector wakes up.', { text: 'On your real bench, press with the plastic ruler. Never your hand.', small: true }]);
  }
  async function levelStart(my, lead) {
    const lv = levels[G.level - 1];
    hud.level(G.level, levels.length);
    hud.title(`${qTitle} · ${lv.name}`);
    G.phase = 'cards';
    G.lv = { first: 0, gates: 0, missed: 0, twice: 0 };
    clearBins();
    const extra = [];
    if (G.level === 3 && C.model && C.model.likeNotLike) extra.push({ text: C.model.likeNotLike, small: true });
    if (lv.puzzles.some((p) => p.dropper)) extra.push({ text: 'On your real bench, water stays on the tray, far from the computer.', small: true });
    if (lv.puzzles.some((p) => p.type === 'fair')) extra.push({ text: 'A Makey Makey uses electricity like 3 AA batteries: not enough to do any harm.', small: true });
    await S.card({ kind: 'levelIntro', kicker: `LEVEL ${G.level} OF ${levels.length}`, title: lv.name, lines: [...(lead || []), lv.newIdea || '', ...extra.filter((x) => !(lead || []).some((l) => l && l.text === x.text))], keys: [{ key: 'space', label: lead ? 'LET\'S GO' : 'PLAY', primary: true }] });
    if (my !== run) return;
    if (G.pz === 0 && lv.puzzles[0] && lv.puzzles[0].type === 'toy') G.pz = 1;
    startPuzzle();
  }
  function startPuzzle() {
    const lv = levels[G.level - 1];
    const def = lv.puzzles[G.pz];
    if (!def) return levelEnd();
    const keepBins = def.type === 'pattern';
    clearPuzzle();
    if (!keepBins) clearBins();
    const P = G.P = newP(def);
    P.rigs = layoutFor(def).map(buildRig);
    G.rung = 0; G.rungAt = -99; G.idle = 0; G.queue = 0;
    G.hintType = def.type === 'fair' ? 'fair' : def.type === 'sort' ? 'sort' : def.dropper && def.type === 'open' ? 'wet' : def.type === 'fix' ? 'open' : def.type === 'open' ? 'open' : 'ask';
    dropper.visible = !!def.dropper;
    hideHelp();
    const t = def.type;
    const sx = t === 'fix' ? -9.6 : STATIC_HOME[0], sz = t === 'fix' ? 6.4 : STATIC_HOME[2];
    G.home = [sx, sz]; if (!G.staticRide) kit.tween(stat.obj.position, { x: sx, z: sz }, 500, 'inOut');
    kit.tween(ohm.obj.position, { x: t === 'fix' ? -11.4 : OHM[0] }, 400, 'inOut');
    if (t === 'open' || t === 'fix') {
      setBelt(P, def.belt);
      G.phase = 'bench';
      if (P.script >= 0) say(def.script[0].say, 'happy');
      else say(def.say || (t === 'fix' ? 'Three gaps. ↑ ↓ picks a gap. Bridge all three.' : `Wake ${the[def.detector] || 'the detector'}. Roll the belt, then press SPACE.`), 'happy');
      if (t === 'fix') updateBracket();
    } else if (t === 'predict') {
      setBelt(P, [def.fixed]);
      G.phase = 'choose';
      P.choice = 0;
      showTiles(P, def.choices || ['Yes', 'No'], 'bottom', { kind: 'predict' });
      say(def.ask || 'Predict first. Then the test decides.', 'puzzled');
    } else if (t === 'sort') {
      setBelt(P, def.belt);
      showBins('groups');
      G.phase = 'choose'; P.sortI = 0; P.choice = 1;
      say(def.say || 'Predict a bin. Then SPACE tests it.', 'happy');
      updateBins(P.choice, null);
    } else if (t === 'pattern') {
      if (!G.bins) showBins('groups');
      G.phase = 'choose'; P.choice = 0;
      showTiles(P, def.choices || [], V3(0, 0.6, -0.4), { kind: 'pattern', cols: 2 });
      say(def.ask || 'What do you notice?', 'puzzled');
    } else if (t === 'fair') {
      G.phase = 'replay';
      fairStart(P);
    }
    topEl.innerHTML = topText(P);
    railFor();
    twist(P);
    guideGlow();
    meetDetectors(P);
  }
  function topText(P) {
    const t = P.type;
    const k = (n) => `<span class="s25-key">${n}</span>`;
    if (P.remixGuess) return `<b>PREDICT</b> ${k('←')}${k('→')} pick a bin, ${k('SPACE')} next.`;
    if (G.phase === 'retest') return `<b>SURPRISE</b> ${k('SPACE')} tests it again. ${k('→')} go on.`;
    if (G.phase === 'sortWait') return `<b>SURPRISE</b> ${k('SPACE')} tests it again. ${k('→')} into the bin.`;
    if (G.remixPlaying && t === 'open') return `<b>FRIEND'S BELT</b> Find the bridge. ${k('SPACE')} press.`;
    if (t === 'open') return P.def.dropper ? `<b>WET OR DRY</b> ${k('CLICK')} drops water. ${k('SPACE')} tests.` : `<b>OPEN THE GATE</b> ${k('←')}${k('→')} roll, ${k('SPACE')} press.`;
    if (t === 'fix') return `<b>FIX THE LAB</b> ${k('↑')}${k('↓')} gap, ${k('←')}${k('→')} belt, ${k('SPACE')} press.`;
    if (t === 'predict') return P.locked ? '<b>PREDICT</b> Watch the test.' : `<b>PREDICT</b> ${k('←')}${k('→')} choose, ${k('SPACE')} lock it in.`;
    if (t === 'sort') return `<b>THREE BINS</b> ${k('←')}${k('→')} guess a bin, ${k('SPACE')} test. <b>${Math.min(P.sortI + 1, (P.def.belt || []).length)} / ${(P.def.belt || []).length}</b>`;
    if (t === 'pattern') return '<b>PATTERN</b> Look in the bins.';
    if (t === 'fair') return G.phase === 'replay' ? '<b>FAIR TEST?</b> Watch both tests.' : `<b>FAIR TEST?</b> ${k('←')}${k('→')} choose, ${k('SPACE')} pick.`;
    return '';
  }
  function railFor() {
    const P = pz();
    const bench = (G.phase === 'bench' || G.phase === 'toy' || G.phase === 'maker') && P;
    const choose = G.phase === 'choose';
    S.rail.off('left', !(choose || (bench && P.belt.length > 1)));
    S.rail.off('right', !(choose || G.phase === 'sortWait' || G.phase === 'retest' || (bench && P.belt.length > 1)));
    S.rail.off('up', !(P && P.type === 'fix' && G.phase === 'bench')); S.rail.off('down', !(P && P.type === 'fix' && G.phase === 'bench'));
    S.rail.off('click', !(P && (P.def.dropper || G.toy)));
  }
  function guideGlow() {
    for (const k of ['left', 'right', 'up', 'down', 'space', 'click']) S.rail.glow(k, false);
    const P = pz(); if (!P) return;
    if (G.toy) { S.rail.glow('space', true); return; }
    const w = scriptWait();
    if (w === 'next' || w === 'dropped' || G.phase === 'choose' || G.phase === 'retest' || G.phase === 'sortWait') S.rail.glow('space', true);
    if (P.type === 'open' && P.def.dropper && !P.belt.some((it) => it.id !== it.base) && G.level >= 5 && !G.dropUsed) S.rail.glow('click', true);
    if (P.type === 'fix' && !G.fixMoved) S.rail.glow('down', true);
  }
  function meetDetectors(P) {
    for (const rg of P.rigs) for (const d of rg.dets) {
      if (G.met[d.kind]) continue;
      G.met[d.kind] = true;
      const info = M.detectors[d.kind] || {};
      const el = document.createElement('div'); el.className = 's25-bubble bt-detsay';
      el.innerHTML = `<span class="s25-bubble__who">${esc(info.label || d.kind)}</span>${esc(info.says || '')}<small>like ${esc(info.like || '?')}</small>`;
      const pn = addPin(el, () => V3(d.g.position.x, (d.kind === 'picky' ? 3.9 : 3.0) * d.g.scale.x, d.g.position.z), { anchor: 'bottom' });
      kit.after(5200, () => dropPin(pn));
    }
  }

  // A little surprise at the start of each burst (v2: bursts with twists). Cosmetic, except Static on the belt.
  function twist(P) {
    if (G.remixPlaying || isRemix) return;
    const t = P.type;
    if (t === 'open' && (P.def.belt || []).includes('staticFluff')) return staticRides(P);
    if (t === 'fix') { S.shout('THREE LOOPS!', V3(0, 4, 0), { color: '#ffe14d', size: 52 }); sfx.chord([60, 64, 67], 0.3, 'triangle', 0.1); return; }
    if (t === 'predict' && (P.def.detectors || []).length > 1) { S.shout('TWO DETECTORS!', V3(0, 4, 2), { color: '#2ee6e6', size: 46 }); for (const d of P.rigs[0].dets) d.wake = 1; return; }
    if (t === 'open' && P.def.dropper && G.pz === 0) { S.shout('DROPPER!', V3(2, 5, BELT_Z), { color: '#9a47ff', size: 50 }); return; }
    if (RM) return;
    const n = (G.level * 7 + G.pz * 3) % 4;
    if (n === 0 && P.belt.length) { // DELIVERY: the things drop onto the belt from the sky
      P.belt.forEach((it, i) => { it.drop = 1 + i * 0.25; });
      S.shout('DELIVERY!', V3(0, 4.5, BELT_Z), { color: '#2ee6e6', size: 44 }); sfx.sweep(1200, 400, 0.35, 'triangle', 0.07); S.bump(3);
    } else if (n === 1) staticPhotobomb();
    else if (n === 2) {
      for (const rg of P.rigs) for (const d of rg.dets) d.wake = 1;
      S.shout('YAWN…', P.rigs[0].dets[0] ? P.rigs[0].dets[0].g.position.clone().add(V3(0, 3, 0)) : null, { color: '#ffe14d', size: 40 });
      sfx.sweep(300, 180, 0.6, 'sine', 0.08);
    } else { ohm.hop(1.1); S.shout('GO!', V3(OHM[0], 5.4, OHM[2]), { color: '#8ec640', size: 48 }); sfx.chord([67, 72], 0.2, 'triangle', 0.1); G.blinkAll = 0.25; }
  }
  async function staticPhotobomb() {
    const p = stat.obj.position;
    stat.setMood('proud'); stat.hop(1.2, 380);
    sfx.sweep(900, 1400, 0.15, 'square', 0.05);
    await kit.tween(p, { x: -5.5, z: 6.4 }, 700, 'inOut');
    staticSay('Hee hee! Test ME!', 1600);
    stat.hop(1.0);
    await kit.after(500);
    if (G.staticRide) return;
    await kit.tween(p, { x: (G.home || STATIC_HOME)[0], z: (G.home || [0, STATIC_HOME[2]])[1] }, 700, 'inOut');
    stat.setMood('happy');
  }
  // Level 2 twist: Static rides the belt as one of the things (his own dry fluff), and gets pressed. Gently.
  async function staticRides(P) {
    const it = P.belt.find((x) => x.id === 'staticFluff');
    if (!it) return;
    it.prop.visible = false;
    staticSay('Me! Test me! Zzt!', 3000);
    stat.setMood('proud');
    await kit.tween(stat.obj.position, { x: it.wp.x, z: it.wp.z }, 600, 'inOut');
    if (pz() !== P) return;
    G.staticRide = it;
    S.shout('STATIC RIDES!', V3(0, 5, BELT_Z), { color: '#9a47ff', size: 44 });
  }

  // ── belt + dropper input ──
  function roll(d) {
    const P = pz(); if (!P || !P.belt.length) return;
    if (P.belt.length < 2) { sfx.tick(); return; }
    P.posT += d;
    P.pos = ((Math.round(P.posT) % P.belt.length) + P.belt.length) % P.belt.length;
    kit.tween(P, { posF: P.posT }, RM ? 10 : 200, 'out');
    sfx.note(64 + P.pos * 2, 0.07, 'triangle', 0.14); sfx.noise(0.05, { filter: 1800, gain: 0.05 });
    hud.caption(caps.belt || 'clack, the belt rolls', 900);
    const it = chosen(P);
    if (it) { it.sq = 0.3; hud.describe(thing(it.id).label); if (kit.settings.readAloud) sfx.say(thing(it.id).label); }
    ohm.squash(0.08);
  }
  async function useDropper() {
    const P = pz(); if (!P) return;
    const ok = P.def.dropper || G.toy;
    if (!ok) { sfx.tick(); wordChip('not yet', V3(0, BELT_Y + 2.4, BELT_Z), 'is-no'); return; }
    const it = chosen(P); if (!it || P.dropping) return;
    G.dropUsed = true; guideGlow();
    P.dropping = true;
    const my = run;
    const tgt = it.wp.clone();
    await kit.tween(dropper.position, { x: tgt.x + 0.1, y: tgt.y + 2.6, z: tgt.z }, RM ? 10 : 260, 'out');
    bulb.scale.set(1.35, 0.6, 1.35); kit.after(160, () => bulb.scale.set(1, 1, 1));
    dropBall.visible = true; dropBall.position.set(tgt.x + 0.1, tgt.y + 1.5, tgt.z);
    await kit.tween(dropBall.position, { y: tgt.y + (it.prop.userData.top || 0.3) }, RM ? 10 : 220, 'in');
    if (my !== run) return;
    sfx.note(88, 0.06, 'sine', 0.16); sfx.note(81, 0.08, 'sine', 0.1, 0.05);
    hud.caption(caps.drop || 'plip, one drop of water', 1300);
    const def = thing(it.id);
    const wet = wetOf(M, it.id);
    if (wet) {
      dropBall.visible = false;
      setItemProp(it, wet); labelItem(it, true); it.sq = 0.45;
      S.burst(V3(tgt.x, tgt.y + 0.6, tgt.z), { count: 14, up: 4, speed: 3, size: 0.7, colors: ['#2ee6e6', '#9be7ff', '#ffffff'] });
      S.shout('PLIP!', V3(tgt.x, tgt.y + 2.4, tgt.z), { color: '#2ee6e6', size: 40 });
      say(`${CAP(thing(wet).label)}. One change: a drop of water.`, 'surprised', 3200);
    } else if (/wet/.test(def.icon || '')) {
      dropBall.visible = false; it.sq = 0.2;
      say('It is already damp.', 'happy', 2200);
    } else {
      // the drop rolls off like a bead … and lands on Static, who shakes dry
      it.sq = 0.15;
      const sp = stat.obj.position;
      const from = dropBall.position.clone();
      const arc = { k: 0 };
      const to = V3(sp.x, 1.4, sp.z);
      const tw = kit.tween(arc, { k: 1 }, RM ? 10 : 700, 'linear');
      const offA = S.onFrame(() => { dropBall.position.lerpVectors(from, to, arc.k); dropBall.position.y += Math.sin(arc.k * Math.PI) * 3.2; });
      await tw; offA();
      dropBall.visible = false;
      if (my !== run) return;
      stat.setMood('surprised'); stat.squash(0.5); stat.hop(0.6);
      S.burst(V3(sp.x, 1.6, sp.z), { count: 16, up: 5, speed: 4, size: 0.7, colors: ['#2ee6e6', '#9be7ff', '#ffffff'] });
      sfx.noise(0.25, { filter: 5000, gain: 0.06 });
      staticSay('Brrr! Zzt! I am all wet!', 2400);
      say(def.noWet || lines.noWet, 'puzzled', 4200);
      G.shake = 0.8;
      kit.after(1300, () => stat.setMood('happy'));
    }
    await kit.tween(dropper.position, { x: dropS.home[0], y: dropS.home[1], z: dropS.home[2] }, RM ? 10 : 300, 'inOut');
    P.dropping = false;
  }

  // ── the test: hop, press, dots, detectors (1.2 s) ──
  async function hopTo(it, to, o = {}) {
    const from = it.wp.clone();
    it.where = 'air';
    const st = { k: 0 };
    const sc0 = it.scale, sc1 = o.scale == null ? it.scale : o.scale;
    it.air = { from, to: to.clone(), h: o.h == null ? 2.4 : o.h, st, sc0, sc1 };
    sfx.sweep(500, 900, 0.12, 'triangle', 0.07);
    await kit.tween(st, { k: 1 }, RM ? 10 : (o.ms || 380), 'linear');
    it.air = null; it.wp.copy(to); it.scale = sc1;
  }
  function rigDots(rig, dots) {
    rig.dots = dots; rig.dT = 0;
    G.lastDots = dots;
    if (dots === 'idle') { rig.dotsPin.show(false); return; }
    const txt = dots === 'fast' ? '<i>»»»</i> FAST DOTS' : dots === 'slow' ? '<i>›</i> SLOW DOTS' : '<i>· · ·</i> STILL';
    rig.dotsPin.inner.className = 's25-pill bt-dots is-' + dots;
    rig.dotsPin.set(txt, true); rig.dotsPin.show(true);
  }
  function detReact(rig, grp) {
    for (const d of rig.dets) {
      const w = (M.groups[grp] && (M.groups[grp].wakes || []).includes(d.kind));
      if (d.kind === 'picky') d.state = w ? 'lit' : grp === 'little' ? 'faint' : 'sleep';
      else d.state = w ? 'awake' : 'sleep';
      if (w) d.wake = 1;
      if (d.state === 'faint') { d.sniff = 1; }
    }
  }
  function detReset(rig) { for (const d of rig.dets) { d.state = 'sleep'; } }
  async function pressDown(rig, it) {
    const top = rig.stripTop + (it.prop.userData.top || 0.2) * rig.s;
    if (rig.ruler) {
      const r = rig.ruler;
      r.down = Math.atan2(0.8 * rig.s - top - 0.06 * rig.s, 3.05 * rig.s) ;
      await kit.tween(r, { k: 1 }, RM ? 10 : 170, 'in');
    } else if (G.finger) {
      G.finger.obj.visible = true;
      G.finger.obj.position.set(rig.cx + 0.3, 3.6, rig.z0 + 0.25);
      await kit.tween(G.finger.obj.position, { y: top - 0.05 }, RM ? 10 : 260, 'in');
      G.finger.setBase(G.finger.obj.position.y);
    }
    sfx.drum('kick', 0.9); sfx.noise(0.06, { filter: 900, gain: 0.08 });
    S.bump(2); it.sq = 0.35;
    if (G.staticRide === it) { stat.squash(0.55); staticSay('Eep! Hee hee, that tickles.', 2000); }
    hud.caption(caps.press || 'thunk, the ruler presses down', 1100);
  }
  async function liftUp(rig) { if (rig.ruler) await kit.tween(rig.ruler, { k: 0 }, RM ? 10 : 220, 'out'); }
  /** Run one test of `it` on `rig`. Returns { grp, second } or null when the puzzle changed meanwhile. */
  async function runTest(rig, it, o = {}) {
    const my = run, P = pz();
    G.phase = 'test'; railFor(); guideGlow();
    G.tests++;
    if (G.toy) G.toyTests++;
    const key = it.id + '@' + rig.i;
    let second = false;
    if (G.pend && !G.toy) {
      if (G.pend.key === key) { second = true; G.twice++; if (G.lv) G.lv.twice++; S.hud.set('twice', G.twice); S.hud.flash('twice'); }
      else { G.missed++; if (G.lv) G.lv.missed++; }
      G.pend = null;
    }
    hideQ(); clearChips();
    setMood('puzzled', 3);
    // hop from the belt across the gap
    if (it.where !== 'gap') {
      const idx = P.belt.indexOf(it);
      if (idx >= 0) { P.belt.splice(idx, 1); if (P.belt.length) { P.pos = Math.min(P.pos, P.belt.length - 1); P.posT = P.pos; P.posF = P.pos; } else { P.pos = 0; P.posT = 0; P.posF = 0; } }
      labelItem(it, true);
      await hopTo(it, rig.gapPos, { scale: rig.s });
      if (my !== run) return null;
      it.where = 'gap'; it.rig = rig; rig.onGap = it;
    }
    await pressDown(rig, it);
    if (my !== run) return null;
    const grp = groupOf(M, it.id), dots = dotsOf(M, it.id);
    rigDots(rig, dots);
    detReact(rig, grp);
    if (dots === 'still') {
      hud.caption(caps.nothing || 'silence: nothing moves', 1800);
      pileUp(rig);
    } else hud.caption(dots === 'fast' ? (caps.fast || 'bright hum: fast dots') : (caps.slow || 'soft hum: slow dots'), 1800);
    if (dots === 'fast') { S.burst(V3(rig.cx, 1.2, rig.z0), { count: 10, up: 4, speed: 3, size: 0.6, colors: ['#ffe14d', '#ffffff'] }); }
    await kit.after(1200);
    if (my !== run) return null;
    return { grp, dots, second };
  }
  function pileUp(rig) {
    const g = pz(); if (!g) return;
    rig.qPins = [];
    for (const side of [-1, 1]) rig.qPins.push(S.pin(side < 0 ? '?!' : '?', () => V3(rig.cx + side * 1.3 * rig.s, 1.5, rig.z0 - 0.2), { cls: 'bt-q', anchor: 'bottom' }));
    sfx.sweep(220, 520, 0.12, 'triangle', 0.1); sfx.sweep(520, 180, 0.22, 'triangle', 0.09, 0.12);
    kit.after(450, () => { hud.caption(caps.snore || 'zzz, the Listener snores', 1500); });
    G.qRig = rig;
  }
  function hideQ() { for (const rg of (pz() ? pz().rigs : [])) { if (rg.qPins) { for (const q of rg.qPins) q.remove(); rg.qPins = null; } } }
  async function sendBack(rig, it) {
    const P = pz();
    rig.onGap = null;
    rigDots(rig, 'idle'); detReset(rig); hideQ();
    liftUp(rig);
    if (G.finger) G.finger.obj.visible = false;
    const tgt = V3(0, BELT_Y, BELT_Z);
    await hopTo(it, tgt, { scale: BELT_SC, ms: 360 });
    if (P !== pz()) return;
    it.where = 'belt'; it.rig = null;
    const at = Math.min(P.pos, P.belt.length);
    P.belt.splice(at, 0, it);
    P.pos = at; P.posT = at; P.posF = at;
    labelItem(it, true);
  }

  // ── SPACE at the bench (open / fix / toy) ──
  async function benchPress() {
    const P = pz();
    const rig = P.rigs[P.type === 'fix' ? P.rigSel : 0];
    if (P.type === 'fix' && rig.onGap) {           // take a thing back from a bridged gap
      const it = rig.onGap;
      G.phase = 'test';
      if (rig.gate) { kit.tween(rig.gate, { open: 0 }, RM ? 10 : 400, 'out'); rig.gate.pin.inner.classList.remove('is-open'); rig.gate.pin.set(rig.gate.name); }
      say(`${CAP(thing(it.id).label)} comes back to the belt.`, 'happy', 2200);
      await sendBack(rig, it);
      if (P === pz()) { G.phase = 'bench'; railFor(); updateBracket(); }
      return;
    }
    const it = chosen(P);
    if (!it) { sfx.tick(); return; }
    const det = P.type === 'fix' ? (P.def.loops[P.rigSel] || {}).detector : P.type === 'toy' ? null : P.def.detector;
    const first = !P.pressed[rig.i]; P.pressed[rig.i] = true;
    const r = await runTest(rig, it);
    if (!r || P !== pz()) return;
    if (P.script >= 0 && scriptWait() === 'dropped') scriptEvent('dropped');
    if (G.toy) return toyResult(rig, it, r);
    const woke = wakes(M, it.id, det);
    if (r.second) say(lines.secondTest, 'proud', 2600);
    if (woke) {
      if (first) { G.firstDrop++; G.lv.first++; S.hud.set('first', G.firstDrop); S.hud.flash('first'); }
      G.lv.gates++;
      await openGate(rig, it, det);
      if (P !== pz()) return;
      if (P.type === 'fix') {
        if (P.rigs.every((rg) => rg.onGap && rg.gate && rg.gate.open > 0.5)) return solved();
        G.phase = 'bench'; railFor(); guideGlow(); updateBracket();
        if (G.queue) { G.queue = 0; }
        return;
      }
      return solved();
    }
    // the gate stays shut: funny first, then the model, then the thing hops back
    if (!r.second) { G.surprises++; G.pend = { key: it.id + '@' + rig.i }; }
    P.misses++;
    missBeat(rig, it, det, r);
    if (r.second) kit.after(2600, () => { if (pz() === P) say(lines.secondTest + ' Now try another thing.', 'proud', 3600); });
    await kit.after(1400);
    if (P !== pz()) return;
    await sendBack(rig, it);
    if (P !== pz()) return;
    G.phase = 'bench'; railFor();
    topEl.innerHTML = topText(P);
    if (G.pend) {
      staticSay(P.misses === 1 ? 'Hee hee! Ohm tests every surprise twice.' : ['Nope! Hee hee.', 'Stuck again!', 'Zzt? Nothing!'][G.tests % 3], 2600);
      topEl.innerHTML = `<b>SURPRISE?</b> <span class="s25-key">SPACE</span> test it again, or roll the belt.`;
    }
    if (P.misses >= 2 && G.rung === 0) { G.rung = 1; G.rungAt = kit.time; staticPoint(); }
    guideGlow();
    if (G.queue) { G.queue = 0; }
  }
  function missBeat(rig, it, det, r) {
    const name = CAP(thing(it.id).label);
    if (r.dots === 'still') {
      say(fill(lines.hardly, { thing: name }), 'puzzled', 5200);
      S.shout(['OPEN CIRCUIT!', 'HUH?', 'NOTHING!'][G.tests % 3], V3(rig.cx - 3.6 * rig.s, 1.2, rig.z0 + 2.6 * rig.s), { color: '#ff5fa2', size: 46 });
    } else {
      say(fill(lines.tooFaint, { thing: name }), 'surprised', 5200);
      S.shout('TOO FAINT!', V3(rig.cx - 3.6 * rig.s, 1.2, rig.z0 + 2.6 * rig.s), { color: '#9be7ff', size: 44 });
    }
    void det;
    stat.setMood('proud'); stat.hop(0.9);
    sfx.sweep(260, 520, 0.1, 'triangle', 0.08); sfx.sweep(520, 200, 0.24, 'triangle', 0.08, 0.1);
  }
  async function toyResult(rig, it, r) {
    const P = pz();
    const anyWoke = rig.dets.some((d) => d.state === 'awake' || d.state === 'lit');
    if (r.dots === 'fast') { say('Every dot zooms! The Listener wakes up.', 'proud', 3000); S.shout('ZOOM!', V3(0, 3, 1), { color: '#ffe14d', size: 54 }); }
    else if (r.dots === 'slow') { say('Every dot moves, slowly. The Listener still hears it!', 'surprised', 3200); S.shout('SHUFFLE…', V3(0, 3, 1), { color: '#9be7ff', size: 44 }); }
    else { say('Not one dot moves. The Listener snores.', 'puzzled', 3000); S.shout('ZZZ…', V3(0, 3, 1), { color: '#ff5fa2', size: 44 }); }
    if (anyWoke) sfx.chord([60, 64, 67], 0.3, 'triangle', 0.1);
    await kit.after(900);
    if (P !== pz()) return;
    await sendBack(rig, it);
    if (P !== pz()) return;
    G.phase = 'toy'; railFor();
  }
  async function openGate(rig, it, det) {
    const name = CAP(thing(it.id).label);
    say(fill(lines.woke, { thing: name, detector: THE[det] || 'The detector' }), 'proud', 4000);
    if (!rig.gate) return;
    hud.caption(caps.gate || 'clunk, the gate opens', 1600);
    sfx.note(36, 0.6, 'triangle', 0.22); sfx.drum('kick', 1);
    S.hitPause(80); S.bump(4);
    if (!rig.gate.was) { rig.gate.was = true; G.gates++; S.hud.set('gates', G.gates); S.hud.flash('gates'); }
    rig.gate.pin.inner.classList.add('is-open');
    if (rig.small) rig.gate.pin.set(`${rig.gate.name} · ${thing(it.id).label}`);
    await kit.tween(rig.gate, { open: 1 }, RM ? 10 : 650, 'out');
    S.burst(V3(rig.gate.x, 4.2 * rig.gate.s, rig.gate.z), { count: 40, up: 9, speed: 7 });
    S.shout(['GATE OPEN!', 'BRIDGE!', 'IT CONDUCTS!', 'CLUNK!'][(G.gates + G.pz) % 4], V3(rig.gate.x - 1.5, 5.4 * rig.gate.s + 0.5, rig.gate.z), { color: '#8ec640', size: rig.gate.s < 0.8 ? 40 : 58 });
    sfx.good(); sfx.chord([60, 64, 67, 72], 0.5, 'triangle', 0.13, 0.12);
    ohm.hop(1.0, 420); setMood('proud', 4);
    stat.setMood('worried'); kit.after(1600, () => stat.setMood('happy'));
  }

  async function solved() {
    const my = run, P = pz();
    if (P.solved) return;
    P.solved = true;
    G.phase = 'cards';
    hideHelp();
    if (G.pend) { G.missed++; if (G.lv) G.lv.missed++; G.pend = null; }
    await kit.after(1200);
    if (my !== run) return;
    if (G.remixPlaying) return remixSolved(my);
    const lv = levels[G.level - 1];
    if (P.type === 'fix' && G.level === levels.length) { G.pz++; G.lastAfter = P.def.after; return finish(); }
    const L = [P.def.after || ''];
    if (P.guessText) L.push({ text: P.guessText, small: true });
    await S.card({ kind: 'after', kicker: `BENCH ${Math.max(1, lv.puzzles.filter((p) => p.type !== 'toy').indexOf(lv.puzzles[G.pz]) + 1)} OF ${lv.puzzles.filter((p) => p.type !== 'toy').length}`, title: kit.praise(), lines: L, keys: [{ key: 'space', label: 'NEXT', primary: true }] });
    if (my !== run) return;
    G.pz++;
    if (G.pz < lv.puzzles.length) return startPuzzle();
    levelEnd();
  }
  async function levelEnd() {
    const my = run;
    const lv = levels[G.level - 1];
    ctx.progress(G.level / levels.length, `level ${G.level} done`);
    if (G.level >= levels.length) return finish();
    const s = G.lv || { first: 0, gates: 0, missed: 0, twice: 0 };
    const stars = 1 + (s.gates === 0 || s.first * 2 >= s.gates ? 1 : 0) + (s.missed === 0 ? 1 : 0);
    sfx.win();
    clearPuzzle();
    await S.card({ kind: 'levelDone', kicker: `LEVEL ${G.level} DONE`, title: lv.name, stars: [stars, 3],
      lines: [lv.newIdea || '', { text: `${s.gates ? `Gates on the first drop: ${s.first} of ${s.gates}. ` : ''}Tested twice: ${s.twice}.${s.missed ? ' Test every surprise twice, like Ohm!' : ''}`, small: true }],
      keys: [{ key: 'space', label: 'NEXT LEVEL', primary: true }] });
    if (my !== run) return;
    G.level++; G.pz = 0;
    levelStart(my);
  }
  async function finish() {
    const my = run;
    const stars = starsFor({ firstDrop: G.firstDrop, missed: G.missed });
    G.phase = 'done';
    ctx.progress(1, 'all gates open');
    if (!G.completed) {
      G.completed = true;
      ctx.complete({ stars, data: { firstDrop: G.firstDrop, testedTwice: G.twice, surprises: G.surprises, missedRetests: G.missed } });
    }
    setMood('proud', 10);
    await kit.cards.finish({ stars, title: 'Every gate is open!', lines: [G.lastAfter || 'A lot. A little. Hardly at all. Three bins, tested twice.',
      stars < 3 ? (stars < 2 ? 'Stars: open 8 gates on the first drop.' : 'Third star: test every surprise a second time.') : 'Every star! Predict, test, test again.'] });
    if (my !== run || !alive) return;
    G.level = 1; G.pz = 0; G.gates = 0; G.twice = 0; G.firstDrop = 0; G.missed = 0; G.surprises = 0; G.pend = null;
    S.hud.set('gates', 0); S.hud.set('twice', 0); S.hud.set('first', null);
    G.toyDone = true;
    start();
  }

  // ── choose (predict / pattern / fair / sort / remix) ──
  async function choosePick() {
    const P = pz(); if (!P) return;
    const t = P.type;
    if (P.remixGuess) return remixGuessPick(P);
    if (P.remixPick) return remixPickTile(P);
    if (t === 'sort') return sortTest(P);
    P.locked = true; updateTiles(); sfx.good();
    const my = run;
    if (t === 'predict') {
      G.phase = 'test';
      topEl.innerHTML = topText(P);
      hideTiles();
      const guess = (P.def.choices || [])[P.choice];
      say(`You said: “${guess}.” Now the test decides.`, 'surprised');
      await kit.after(500);
      if (my !== run) return;
      const rig = P.rigs[0], it = chosen(P);
      const r = await runTest(rig, it);
      if (!r || my !== run) return;
      const right = P.choice === P.def.answer;
      P.guessText = `You said: ${guess}. The dots said: ${(P.def.choices || [])[P.def.answer]}.`;
      if (right) { say(lines.predictRight, 'proud', 4000); S.shout('YOU CALLED IT!', V3(0, 3.5, 1.5), { color: '#8ec640', size: 50 }); sfx.good(); return solved(); }
      G.surprises++; G.pend = { key: it.id + '@' + rig.i };
      say(lines.predictSurprise, 'surprised');
      S.shout('SURPRISE!', V3(0, 3.5, 1.5), { color: '#ff5fa2', size: 52 });
      G.phase = 'retest'; P.retestRig = rig;
      topEl.innerHTML = topText(P); railFor(); guideGlow();
      return;
    }
    if (t === 'pattern') {
      if (P.choice === P.def.answer) { say(lines.predictRight, 'proud', 3000); S.shout('PATTERN!', V3(0, 3.5, 4), { color: '#8ec640', size: 54 }); sfx.good(); G.phase = 'cards'; return solved(); }
      const little = G.binItems.filter((x) => x.bin === 'little').map((x) => thing(x.id).label);
      say(`Look in the A LITTLE bin: ${little.join(', ') || 'apple, dough, damp sponge'}. Are they all ${String((P.def.choices || [])[P.choice] || '').replace(/^They (are )?all /i, '').toLowerCase()}?`, 'puzzled', 6000);
      for (const x of G.binItems) if (x.bin === 'little') x.sq = 0.5;
      sfx.sweep(400, 250, 0.2, 'triangle', 0.08); staticSay('Hmm! Look closer.', 1800);
      P.locked = false; updateTiles();
      return;
    }
    if (t === 'fair') {
      G.phase = 'replay';
      hideTiles();
      await traceFair(P);
      if (my !== run) return;
      if (P.choice === P.def.answer) { say(P.def.after || 'The finger was the bridge.', 'proud', 6000); sfx.good(); P.guessText = 'Test A kept hands out of the loop. Test B tested the finger.'; return solved(); }
      say(lines.unfair, 'worried', 6000);
      G.phase = 'choose'; P.locked = false;
      showTiles(P, P.def.choices || ['A', 'B'], 'bottom', { kind: 'fair' });
      topEl.innerHTML = topText(P); railFor(); guideGlow();
    }
  }
  async function retest() {
    const P = pz(); const rig = P.retestRig || P.rigs[0];
    const it = rig.onGap;
    if (!it) return;
    rigDots(rig, 'idle'); detReset(rig); await liftUp(rig);
    const r = await runTest(rig, it);
    if (!r || P !== pz()) return;
    say(r.second ? lines.secondTest : lines.predictSurprise, 'proud', 3600);
    S.shout('SAME AGAIN!', V3(0, 3.5, 1.5), { color: '#2ee6e6', size: 46 });
    if (P.type === 'sort') return sortInto(P, it, r.grp);
    return solved();
  }

  // ── sort: guess a bin, test with both detectors, the thing hops into the bin the TEST shows ──
  async function sortTest(P) {
    const rig = P.rigs[0];
    const it = chosen(P); if (!it) return;
    const guessKey = G.bins[P.choice].key;
    P.guess = P.choice;
    updateBins(-1, P.choice);
    const r = await runTest(rig, it);
    if (!r || P !== pz()) return;
    if (r.grp === guessKey) {
      say(lines.predictRight, 'proud', 2600);
      return sortInto(P, it, r.grp);
    }
    G.surprises++; G.pend = { key: it.id + '@' + rig.i };
    say(`${lines.predictSurprise}`, 'surprised');
    S.shout('SURPRISE!', V3(0, 3.5, 1.5), { color: '#ff5fa2', size: 50 });
    G.phase = 'sortWait'; P.retestRig = rig;
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }
  async function sortInto(P, it, grp) {
    const rig = P.rigs[0];
    G.phase = 'test';
    const bi = G.bins.findIndex((b) => b.key === grp);
    const b = G.bins[bi];
    rig.onGap = null; rigDots(rig, 'idle'); detReset(rig); liftUp(rig);
    const k = b.n++;
    await hopTo(it, V3(b.x - 1.1 + (k % 3) * 1.1, 1.32 + Math.floor(k / 3) * 0.4, b.z - 0.45 + (k % 2) * 0.7), { scale: 0.62, ms: 520, h: 3.2 });
    if (P !== pz()) return;
    it.where = 'bin'; it.bin = grp;
    G.binItems.push(it);
    labelItem(it, false); it.pin.show(false);
    sfx.note(60 + bi * 4, 0.12, 'triangle', 0.14); sfx.drum('snare', 0.2);
    S.burst(V3(b.x, 1.8, b.z), { count: 12, up: 5, colors: [BIN_COL[grp], '#ffffff'] });
    b.el.classList.remove('is-guess');
    if (grp === 'little' && b.n === 2) staticSay('That bin is all a little soggy!', 2600);
    P.sortI++;
    updateBins(P.choice, null);
    if (!P.belt.length) { G.phase = 'cards'; S.shout('THREE BINS!', V3(0, 4, 4), { color: '#ffe14d', size: 56 }); sfx.win(); return solved(); }
    P.pos = 0; P.posT = 0; P.posF = 0;
    labelItem(chosen(P), true);
    G.phase = 'choose'; railFor(); guideGlow();
    topEl.innerHTML = topText(P);
  }

  // ── fair test (level 6): A pressed by the ruler, B pressed by a finger ──
  async function fairStart(P) {
    const my = run;
    for (const rg of P.rigs) {
      const it = newItem(rg.spec.test ? rg.spec.test.thing : 'plasticSpoon');
      P.items.push(it); it.where = 'gap'; it.rig = rg; rg.onGap = it; it.wp.copy(rg.gapPos); it.scale = rg.s;
      labelItem(it, false);
      rg.pins.push(addPin(`TEST ${rg.spec.test ? rg.spec.test.id : '?'} · ${rg.press === 'finger' ? 'A FINGER PRESSES' : 'THE RULER PRESSES'}`, () => V3(rg.cx, 2.4, rg.z0 - 1.7 * rg.s), { cls: 's25-pill bt-rig', anchor: 'bottom' }));
    }
    say('Two tests of one plastic spoon. Watch both.', 'puzzled');
    await kit.after(900);
    for (const rg of P.rigs) {
      if (my !== run) return;
      S.shout(`TEST ${rg.spec.test.id}`, V3(rg.cx, 3.4, rg.z0), { color: '#ffffff', size: 44 });
      await kit.after(400);
      if (my !== run) return;
      const it = rg.onGap;
      await pressDown(rg, it);
      if (my !== run) return;
      const grp = rg.press === 'finger' ? groupOf(M, 'finger') : groupOf(M, it.id);
      rigDots(rg, (M.groups[grp] || {}).dots || 'still');
      detReact(rg, grp);
      if (rg.press === 'finger') { S.shout('GASP!', V3(rg.cx, 4, rg.z0 + 2), { color: '#ff5fa2', size: 56 }); staticSay('Whoa! Plastic?!', 2400); stat.hop(1.2); }
      else pileUp(rg);
      await kit.after(1500);
    }
    if (my !== run) return;
    G.phase = 'choose'; P.choice = 0;
    showTiles(P, P.def.choices || ['A', 'B'], 'bottom', { kind: 'fair' });
    say(P.def.ask || 'Which test can we trust?', 'puzzled');
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }
  async function traceFair(P) {
    const rg = P.rigs.find((r) => r.press === 'finger') || P.rigs[1];
    const s = rg.s, x = rg.cx, z = rg.z0;
    const steps = [['EARTH strip.', V3(x - 1.2 * s, 1.0, z + 0.4), ''], ['Spoon? Plastic: no path.', V3(x, 1.5, z - 0.4), 'is-no'], ['Finger! A path.', V3(x + 0.4, 2.6, z), 'is-yes'], ['SPACE strip.', V3(x + 1.2 * s, 1.0, z + 0.4), '']];
    hud.caption('tap, tap, tap: Ohm traces test B', 2400);
    for (const [w, p, cls] of steps) { wordChip(w, p, cls); sfx.note(76, 0.05, 'sine', 0.1); say(w, 'puzzled'); await kit.after(650); }
    S.shout('THE FINGER WAS THE BRIDGE!', V3(rg.cx - 2, 4.6, z), { color: '#ff5fa2', size: 34 });
    sfx.sweep(600, 300, 0.25, 'triangle', 0.1);
    await kit.after(900);
  }

  // ── input ──
  function scriptWait() { const P = pz(); return P && P.script >= 0 && P.def.script[P.script] ? P.def.script[P.script].wait : null; }
  function scriptEvent(evt) {
    const P = pz();
    if (!P || P.script < 0 || scriptWait() !== evt) return;
    P.script++;
    const st = P.def.script[P.script];
    if (st) say(st.say, 'happy'); else P.script = -1;
    guideGlow();
  }
  const canAct = () => !S.cardOpen && !kit.cards.open && alive && !['cards', 'done', 'boot', 'replay'].includes(G.phase);
  function onLR(d) {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'choose') {
      if (P.type === 'sort' || P.remixGuess) { P.choice = (P.choice + d + 3) % 3; updateBins(P.choice, null); sfx.note(64 + P.choice * 3, 0.07, 'triangle', 0.14); return; }
      if (!P.tiles || P.locked) { sfx.tick(); return; }
      P.choice = (P.choice + d + P.tiles.n) % P.tiles.n; updateTiles(); sfx.note(67 + P.choice * 2, 0.07, 'triangle', 0.14); return;
    }
    if (G.phase === 'retest') { if (d > 0) { G.missed++; G.lv.missed++; G.pend = null; G.phase = 'cards'; solved(); } else sfx.tick(); return; }
    if (G.phase === 'sortWait') { if (d > 0) { sfx.blip && sfx.blip(); const it = P.rigs[0].onGap; G.missed++; G.lv.missed++; G.pend = null; sortInto(P, it, groupOf(M, it.id)); } else sfx.tick(); return; }
    if (G.phase === 'bench' || G.phase === 'toy' || G.phase === 'maker') return roll(d);
    sfx.tick();
  }
  function onUD(d) {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (P.type === 'fix' && G.phase === 'bench') {
      P.rigSel = (P.rigSel + d + P.rigs.length) % P.rigs.length; G.fixMoved = true;
      sfx.note(60 + P.rigSel * 4, 0.08, 'triangle', 0.14); updateBracket(); guideGlow(); return;
    }
    sfx.tick(); if (G.toy) { stat.hop(0.5); }
  }
  function onSpace() {
    const P = pz(); if (!P) return;
    if (G.phase === 'test') { G.queue = Math.min(2, G.queue + 1); return; }
    if (!canAct()) return;
    G.idle = 0;
    if (scriptWait() === 'next') { scriptEvent('next'); return; }
    if (G.phase === 'choose') return choosePick();
    if (G.phase === 'retest' || G.phase === 'sortWait') return retest();
    if (G.phase === 'maker') return makerAdd();
    if (G.phase === 'bench' || G.phase === 'toy') return benchPress();
  }
  function onClick() {
    const P = pz(); if (!P || !canAct()) return;
    G.idle = 0;
    if (G.phase === 'bench' || G.phase === 'toy' || G.phase === 'maker') return useDropper();
    sfx.tick();
  }
  const offs = [
    keys.on(['left', 'a'], () => onLR(-1)), keys.on(['right', 'd'], () => onLR(1)),
    keys.on(['up', 'w'], () => onUD(-1)), keys.on(['down', 's'], () => onUD(1)),
    keys.on('space', onSpace), keys.on('click', onClick), keys.on('f', onHint),
  ];
  function updateBracket() {
    const P = pz(); if (!P || P.type !== 'fix') { bracket.visible = false; return; }
    P.rigs.forEach((rg, i) => { if (rg.lpin) { rg.lpin.show(i === P.rigSel); rg.lpin.inner.className = 's25-pill bt-rig is-sel'; } });
  }

  // ── hints (F): Static's four rungs, five seconds apart ──
  let arrowPin = null;
  function hintTarget() {
    const P = pz(); if (!P) return null;
    if (P.type === 'open') {
      const ans = (P.def.answer || [])[0];
      return P.belt.find((it) => it.id === ans || wetOf(M, it.id) === ans) || null;
    }
    if (P.type === 'fix') {
      const sol = solveFix(M, { ...P.def, belt: P.belt.map((it) => it.base), loops: P.def.loops.filter((_, i) => !P.rigs[i].onGap) });
      const free = P.def.loops.map((_, i) => i).filter((i) => !P.rigs[i].onGap);
      const k = free.indexOf(P.rigSel);
      const want = sol && sol[Math.max(0, k)];
      return want ? P.belt.find((it) => it.base === want.base) : null;
    }
    return null;
  }
  async function staticPoint() {
    const P = pz(); if (!P) return;
    const sp = stat.obj.position;
    G.pointing = (G.pointing || 0) + 1;
    const my = G.pointing;
    stat.setMood('surprised');
    sfx.sweep(700, 1200, 0.12, 'square', 0.04);
    let w;
    if (P.type === 'sort' || (P.type === 'predict' && P.rigs[0].dets.length > 1)) {
      const ds = P.rigs[0].dets;
      for (const d of ds) { await kit.tween(sp, { x: d.g.position.x + 1.2, z: d.g.position.z + 0.8 }, 420, 'inOut'); stat.hop(0.8); d.wake = 1; await kit.after(500); }
      w = ds[0] ? ds[0].g.position : V3(0, 0, 0);
    } else if (P.type === 'fair') {
      const rg = P.rigs.find((r) => r.press === 'finger') || P.rigs[1];
      w = V3(rg.cx, 0, rg.z0);
      await kit.tween(sp, { x: w.x + 1.6, z: w.z + 1.6 }, 480, 'inOut');
    } else if (P.def && P.def.dropper && P.type === 'open') {
      w = V3(dropper.position.x, 0, BELT_Z + 1.4);
      await kit.tween(sp, { x: w.x + 1.0, z: w.z + 0.8 }, 480, 'inOut');
    } else {
      const it = hintTarget();
      w = it ? it.wp.clone() : V3(0, 0, P.rigs[0] ? P.rigs[0].z0 : 0);
      if (it) { stat.setBase(BELT_Y); sp.y = BELT_Y; }       // Static scurries along the belt and sits beside the thing
      await kit.tween(sp, { x: w.x + 1.7, z: (it ? BELT_Z + 0.5 : w.z + 1.4) }, 480, 'inOut');
    }
    stat.hop(0.9);
    if (arrowPin) arrowPin.remove();
    arrowPin = S.pin('↓', V3(w.x, (w.y || 0) + ((w.y || 0) > 1 ? 0.9 : 2.6), w.z), { cls: 'bt-arrow', anchor: 'bottom' });
    staticSay('Look here!', 2000);
    await kit.after(2800);
    if (my !== G.pointing) return;
    if (arrowPin) { arrowPin.remove(); arrowPin = null; }
    if (!G.staticRide) { stat.hop(0.8); await kit.tween(sp, { x: (G.home || STATIC_HOME)[0], z: (G.home || [0, STATIC_HOME[2]])[1] }, 520, 'inOut'); stat.setBase(0); }
    stat.setMood('happy');
  }
  function onHint() {
    const P = pz();
    if (G.toy) { say('Roll the belt. Press SPACE. Watch the dots!', 'happy', 3000); return; }
    if (!P || !canAct() || G.phase === 'maker') return;
    const type = P.type === 'predict' || P.type === 'pattern' ? 'ask' : G.hintType;
    if (type === 'ask') { staticSay('What did the dots do?', 4000); stat.hop(0.6); return; }
    if (G.rung > 0 && kit.time - G.rungAt < 5) { stat.squash(0.3); staticSay('Wait for it…', 1200); return; }
    const lad = (C.hints && (C.hints[type] || C.hints.open)) || [];
    if (G.rung >= 4) { staticSay(lad[3] || 'You can do it!', 3500); return; }
    G.rung++; G.rungAt = kit.time;
    if (G.rung === 1) staticPoint();
    else if (G.rung === 2) staticSay(lad[1] || 'Which detector is this? Does it need a lot?', 6000);
    else if (G.rung === 3) showInset(lad[2] || 'Watch Ohm try a different gap.');
    else { staticSay(lad[3] || 'I do one step. You do the next.', 6000); staticStep(); }
  }
  async function staticStep() {
    const P = pz(), my = run;
    await kit.after(600);
    if (my !== run || pz() !== P) return;
    if (P.type === 'sort') { P.choice = Math.max(0, G.bins.findIndex((b) => b.key === groupOf(M, chosen(P).id))); updateBins(P.choice, null); S.burst(V3(G.bins[P.choice].x, 2, G.bins[P.choice].z), { count: 14, colors: ['#9a47ff', '#ffffff'] }); return; }
    if (P.type === 'fair') { P.choice = P.def.answer; updateTiles(); return; }
    const it = hintTarget(); if (!it) return;
    for (let k = 0; k < P.belt.length && chosen(P) !== it; k++) { roll(1); await kit.after(260); }
    if (P.def.dropper && wetOf(M, it.id) && (P.def.answer || []).includes(wetOf(M, it.id))) { await kit.after(200); useDropper(); }
    S.burst(V3(it.wp.x, BELT_Y + 1, BELT_Z), { count: 18, colors: ['#9a47ff', '#ffffff'] });
  }
  function showInset(text) {
    hideHelp();
    const box = document.createElement('div'); box.className = 'bt-inset';
    const dots = (y, cls) => [30, 70, 110, 150, 190, 230].map((x) => `<circle class="${cls}" cx="${x}" cy="${y}" r="6" fill="#ffd23d" stroke="#1f1a2e" stroke-width="2"/>`).join('');
    const mini = (fast) => `<svg viewBox="0 0 260 120" aria-hidden="true">
      <rect x="10" y="10" width="240" height="100" rx="18" fill="none" stroke="#1f1a2e" stroke-width="10"/><rect x="10" y="10" width="240" height="100" rx="18" fill="none" stroke="#ff8a1e" stroke-width="5"/>
      <rect x="84" y="2" width="38" height="26" rx="4" fill="#d5dae3" stroke="#1f1a2e" stroke-width="3"/><rect x="138" y="2" width="38" height="26" rx="4" fill="#d5dae3" stroke="#1f1a2e" stroke-width="3"/>
      <rect x="100" y="8" width="60" height="14" rx="6" fill="${fast ? '#f0b429' : '#9a47ff'}" stroke="#1f1a2e" stroke-width="3"/>
      <g>${dots(110, '')}${!RM && fast ? '<animateTransform attributeName="transform" type="translate" from="0 0" to="40 0" dur=".45s" repeatCount="indefinite"/>' : ''}</g></svg>`;
    box.innerHTML = `<div class="bt-inset__k">OHM SHOWS YOU</div><div class="bt-inset__t"></div><div class="bt-inset__row"><div>${mini(false)}rubber band: STILL</div><div>${mini(true)}coin: FAST</div></div>`;
    box.querySelector('.bt-inset__t').textContent = text;
    S.view.appendChild(box);
    G.inset = box;
    kit.after(9000, () => { if (G.inset === box) hideHelp(); });
  }
  function hideHelp() { if (G.inset) { G.inset.remove(); G.inset = null; } if (arrowPin) { arrowPin.remove(); arrowPin = null; } }
  const chips = new Set();
  function wordChip(text, pos, cls = '') {
    const pn = S.pin(text, pos, { cls: 's25-pill bt-word ' + cls, anchor: 'bottom' });
    chips.add(pn);
    kit.after(3200, () => { pn.remove(); chips.delete(pn); });
  }
  function clearChips() { for (const pn of chips) pn.remove(); chips.clear(); }

  // ── remix: Mystery belt (spec §8) ──
  async function remixStart(my) {
    hud.title(`${qTitle} · Mystery belt`);
    clearPuzzle(); clearBins();
    const saved = ctx.store.get(remixCfg.saveKey, []) || [];
    G.phase = 'cards';
    topEl.innerHTML = '<b>MYSTERY BELT</b> Make a belt for a friend.';
    const k = await S.card({ kind: 'remixIntro', kicker: 'REMIX', title: 'Mystery belt', lines: [remixCfg.ask || 'Pick three things and one detector. Exactly one thing must open the gate.',
      { text: '← → browse, SPACE adds a thing.', small: true }, saved.length ? { text: `Saved belts: ${saved.length}.`, small: true } : null],
    keys: [{ key: 'space', label: 'MAKE ONE', primary: true }].concat(saved.length ? [{ key: 'down', label: 'PLAY NEWEST' }] : []) });
    if (my !== run) return;
    if (k === 'down' && saved.length) return playBelt(saved[0]);
    maker();
  }
  function maker() {
    clearPuzzle(); clearBins();
    const P = G.P = newP({ type: 'maker', belt: remixCfg.thingsAllowed.filter((x) => M.things[x]) });
    P.rigs = layoutFor({ type: 'maker', compact: true }).map(buildRig);
    setBelt(P, P.def.belt);
    showBins('mine');
    P.mine = [];
    G.phase = 'maker'; G.remixPlaying = false;
    dropper.visible = false;
    renderMine(P);
    topEl.innerHTML = '<b>MYSTERY BELT</b> <span class="s25-key">←</span><span class="s25-key">→</span> browse, <span class="s25-key">SPACE</span> add a thing.';
    say('Pick three things for your friend\'s belt.', 'happy');
    railFor(); guideGlow();
  }
  function renderMine(P) {
    mineEl.style.display = '';
    const bits = [0, 1, 2].map((i) => P.mine[i] ? `<span class="is-on">${esc(thing(P.mine[i].id).label)}</span>` : '<span>?</span>');
    mineEl.innerHTML = `<b>MY BELT</b>${bits.join('')}${P.det ? `<span class="is-on">${esc(M.detectors[P.det].label)}</span>` : ''}${P.dropSet != null ? `<span class="is-on">${P.dropSet ? 'DROPPER ON' : 'DROPPER OFF'}</span>` : ''}`;
  }
  async function makerAdd() {
    const P = pz();
    const it = chosen(P); if (!it || P.mine.length >= 3) return;
    G.phase = 'test';
    const idx = P.belt.indexOf(it); P.belt.splice(idx, 1);
    P.pos = Math.min(P.pos, P.belt.length - 1); P.posT = P.pos; P.posF = P.pos;
    const b = G.bins[P.mine.length];
    await hopTo(it, V3(b.x, 1.32, b.z), { scale: 0.85, ms: 480, h: 3 });
    if (P !== pz()) return;
    it.where = 'bin'; it.pin.show(false);
    P.mine.push(it);
    sfx.note(60 + P.mine.length * 4, 0.12, 'triangle', 0.14); S.burst(V3(b.x, 1.6, b.z), { count: 10 });
    renderMine(P);
    if (P.mine.length < 3) { G.phase = 'maker'; if (chosen(P)) labelItem(chosen(P), true); return; }
    G.phase = 'choose'; P.remixPick = 'det'; P.choice = 0;
    showTiles(P, ['LISTENER', 'PICKY LAMP'], V3(0, 0.6, 2.2), { ask: 'Which detector guards the gate?', big: true, kind: 'det' });
    say('Now pick the detector.', 'happy');
    topEl.innerHTML = '<b>MYSTERY BELT</b> <span class="s25-key">←</span><span class="s25-key">→</span> choose, <span class="s25-key">SPACE</span> pick.';
    railFor(); guideGlow();
  }
  function remixPickTile(P) {
    if (P.remixPick === 'det') {
      P.det = P.choice ? 'picky' : 'listener'; renderMine(P);
      P.remixPick = 'drop'; P.choice = 0;
      showTiles(P, ['DROPPER OFF', 'DROPPER ON'], V3(0, 0.6, 2.2), { ask: 'Can your friend use the water dropper?', big: true, kind: 'drop' });
      sfx.good(); return;
    }
    P.dropSet = P.choice === 1; renderMine(P);
    hideTiles();
    const belt = P.mine.map((x) => x.id);
    const res = checkBelt(M, belt, P.det, P.dropSet);
    if (!res.ok) {
      sfx.miss();
      say(res.count ? `${res.count} things open that gate. Exactly one must. Try again!` : 'No thing opens that gate yet. Exactly one must. Try again!', 'puzzled', 5000);
      staticSay(res.count ? 'Too easy! Hee hee.' : 'Too hard! Zzt.', 2200);
      G.phase = 'cards';
      kit.after(1800, () => { if (pz() === P) maker(); });
      return;
    }
    const saveIt = { belt, detector: P.det, dropper: P.dropSet };
    const saved = (ctx.store.get(remixCfg.saveKey, []) || []).slice(0, (remixCfg.maxSaved || 5) - 1);
    saved.unshift(saveIt);
    ctx.store.set(remixCfg.saveKey, saved);
    sfx.good(); S.burst(V3(0, 2, 6), { count: 40, up: 8 }); S.shout('SAVED!', V3(0, 3, 4), { color: '#8ec640', size: 56 });
    const my = run;
    G.phase = 'cards';
    S.card({ kind: 'beltSaved', kicker: 'BELT SAVED', title: 'A mystery belt!', lines: ['Exactly one thing opens the gate.', { text: 'A friend predicts a bin for each thing first.', small: true }],
      keys: [{ key: 'space', label: 'PLAY IT', primary: true }, { key: 'down', label: 'MAKE ANOTHER' }] }).then((k) => {
      if (my !== run) return;
      if (k === 'down') return maker();
      playBelt(saveIt);
    });
  }
  function playBelt(b) {
    clearPuzzle(); clearBins();
    const def = { type: 'open', compact: true, detector: b.detector, belt: b.belt.slice(), dropper: !!b.dropper, answer: answersFor(M, b.belt, b.detector, !!b.dropper), after: 'You found the bridge!' };
    G.remixPlaying = true;
    const P = G.P = newP(def);
    P.rigs = layoutFor(def).map(buildRig);
    setBelt(P, def.belt);
    showBins('groups');
    dropper.visible = def.dropper;
    P.remixGuess = true; P.guesses = []; P.choice = 1;
    G.phase = 'choose';
    labelItem(chosen(P), true);
    updateBins(P.choice, null);
    topEl.innerHTML = topText(P);
    say('A friend\'s belt! First predict a bin for each thing.', 'happy');
    railFor(); guideGlow(); meetDetectors(P);
  }
  function remixGuessPick(P) {
    const it = chosen(P);
    P.guesses.push({ id: it.id, bin: G.bins[P.choice].key });
    wordChip(`guess: ${G.bins[P.choice].key === 'lot' ? 'A LOT' : G.bins[P.choice].key === 'little' ? 'A LITTLE' : 'HARDLY'}`, V3(it.wp.x, BELT_Y + 2.4, BELT_Z), '');
    sfx.good();
    if (P.guesses.length < P.belt.length) { roll(1); return; }
    P.remixGuess = false; G.phase = 'bench';
    clearBins();
    say(`Now open the gate. Wake ${the[P.def.detector]}.`, 'happy');
    topEl.innerHTML = topText(P); railFor(); guideGlow();
  }
  function remixSolved() {
    const P = pz();
    const right = (P.guesses || []).filter((g) => groupOf(M, g.id) === g.bin).length;
    if (!G.completed) { G.completed = true; ctx.progress(1, 'belt solved'); ctx.complete({ stars: 3, score: right, data: { remix: true, guessesRight: right } }); }
    G.remixPlaying = false;
    const my = run;
    G.phase = 'cards';
    S.card({ kind: 'remixDone', kicker: 'MYSTERY SOLVED', title: kit.praise(), lines: [`Your bin guesses: ${right} of ${(P.guesses || []).length} matched the test.`, { text: 'Make your own belt next.', small: true }],
      keys: [{ key: 'space', label: 'MAKE ONE', primary: true }] }).then(() => { if (my === run) maker(); });
  }

  // ── per-frame ──
  let beatN = 0;
  const stopBeat = kit.every(250, () => {
    if (S.cardOpen || kit.cards.open || G.phase === 'done') return;
    const n = beatN++ % 8;
    const layer = G.toy ? 1 : (isRemix ? 3 : G.level);
    // lab shuffle: brushes and a marimba, a layer per level
    if (n % 4 === 0) sfx.drum('kick', 0.26);
    if (n % 2 === 1) sfx.noise(0.05, { filter: 6000, gain: layer >= 1 ? 0.025 : 0 });
    if (layer >= 2 && (n === 2 || n === 6)) sfx.drum('snare', 0.12);
    if (layer >= 3) { const mel = [72, 0, 76, 79, 0, 76, 74, 0]; if (mel[n]) sfx.note(mel[n], 0.1, 'sine', 0.045); }
    if (layer >= 4 && (n === 0 || n === 3)) sfx.note([48, 55][n ? 1 : 0], 0.18, 'triangle', 0.06);
    if (layer >= 5 && n === 7) sfx.drum('clap', 0.14);
    // the hum: fast dots bright, slow dots an octave lower and quieter, still dots silent
    const P = pz();
    if (P) for (const rg of P.rigs) {
      if (rg.dots === 'fast') sfx.note(n % 2 ? 79 : 76, 0.12, 'sine', 0.05);
      else if (rg.dots === 'slow' && n % 2 === 0) sfx.note(64, 0.2, 'sine', 0.025);
    }
  });
  let eyeN = 0;
  function eye(x, y, z, s, closed, lx = 0, ly = 0) {
    whites.set(eyeN, x, y, z, s, closed ? s * 0.15 : s, s * 0.5);
    pupils.set(eyeN, x + lx * s * 0.35, y + ly * s * 0.35, z + 0.07 * s, s, closed ? 0.05 : s, s * 0.6);
    eyeN++;
  }
  const _w = new T.Vector3();
  S.onFrame((dt, t) => {
    step(dt);
    const carded = !!(kit.cards.open || S.cardOpen);
    if (carded !== G.carded) { G.carded = carded; S.shell.classList.toggle('bt-carded', carded); }
    const P = pz();
    eyeN = 0;
    // belt chevrons slide with the belt
    const bShift = P ? P.posF * SP : 0;
    for (let i = 0; i < 24; i++) { const x = ((((i * 1.4 - bShift) % 33.6) + 33.6) % 33.6) - 16.8; chevrons.set(i, x, BELT_Y + 0.03, BELT_Z, 1, 1, 1); }
    chevrons.count(24); chevrons.commit();
    // things
    if (P) {
      const n = P.belt.length;
      for (let i = 0; i < n; i++) {
        const it = P.belt[i];
        if (it.where !== 'belt') continue;
        let dd = i - P.posF;
        dd = ((dd % n) + n) % n; if (dd > n / 2) dd -= n;
        const vis = Math.abs(dd) <= 3.3;
        const k = n >= 7 ? Math.max(0, Math.min(1, (3.5 - Math.abs(dd)) / 0.4)) : 1;
        it.wp.set(dd * SP, BELT_Y + (it.drop > 0 ? it.drop * it.drop * 5 : 0), BELT_Z);
        it.scale = k * BELT_SC;
        it.g.visible = vis && k > 0.02;
        it.pin.show(vis && k > 0.6);
        const sel = Math.abs(dd) < 0.5;
        if (it._sel !== sel) { it._sel = sel; labelItem(it, sel); }
      }
      for (const it of P.items) {
        if (it.dead) continue;
        if (it.drop > 0) it.drop = Math.max(0, it.drop - dt * 2.2);
        if (it.air) {
          const a = it.air, k = a.st.k;
          it.wp.lerpVectors(a.from, a.to, k); it.wp.y += Math.sin(k * Math.PI) * a.h;
          it.scale = a.sc0 + (a.sc1 - a.sc0) * k;
          it.g.visible = true; it.pin.show(false);
        }
        it.sq = Math.max(0, it.sq - dt * 1.8);
        const q = RM ? 0 : Math.sin(Math.min(1, it.sq / 0.35) * Math.PI) * it.sq;
        it.g.position.copy(it.wp);
        const sc = it.scale;
        it.g.scale.set(sc * (1 + q * 0.5), sc * (1 - q * 0.6), sc * (1 + q * 0.5));
        it.g.rotation.y = it.where === 'belt' && Math.abs(it.wp.x) < 0.5 && !RM ? Math.sin(t * 2) * 0.06 : 0;
        if (it.where === 'gap' || it.where === 'bin') it.pin.show(it.where === 'gap' && P.type !== 'fair' && !(it.rig && it.rig.small));
      }
      for (const it of G.binItems) { if (it.dead || P.items.includes(it)) continue; it.sq = Math.max(0, it.sq - dt * 1.8); const q = RM ? 0 : Math.sin(Math.min(1, it.sq / 0.35) * Math.PI) * it.sq; it.g.scale.set(it.scale * (1 + q * 0.5), it.scale * (1 - q * 0.6), it.scale * (1 + q * 0.5)); it.g.position.copy(it.wp); }
    }
    // Static rides the belt (level 2 twist)
    if (G.staticRide && !G.staticRide.dead) {
      const it = G.staticRide;
      stat.obj.position.x = it.wp.x; stat.obj.position.z = it.wp.z + 0.1; stat.setBase(it.wp.y + 0.1);
    }
    // ring light: a slow pulse; the chosen thing sits in its spot
    const pul = RM ? 0 : Math.sin(t * 3) * 0.05;
    ringLight.scale.setScalar(1 + pul); spotMat.opacity = 0.5 + pul * 2;
    // wires, joints, clips, critters, detectors, gates
    let wn = 0, jn = 0, cn = 0, rn = 0, gn = 0, gl = 0, cl = 0;
    if (P) for (const rg of P.rigs) {
      // wire: from the SPACE strip round the loop to the EARTH strip (the bench segment is foil + the gap)
      for (let k = 1; k < rg.pts.length - 1; k++) {
        let [x0, z0] = rg.pts[k], [x1, z1] = rg.pts[k + 1];
        if (k === 1) x0 += 0.0; if (k === rg.pts.length - 2) x1 -= 0.0;
        const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
        wireOut.set(wn, (x0 + x1) / 2, 0.13, (z0 + z1) / 2, len + 0.3, 1, rg.s < 0.8 ? 0.8 : 1, ry);
        wireCore.set(wn, (x0 + x1) / 2, 0.15, (z0 + z1) / 2, len + 0.3, 1, rg.s < 0.8 ? 0.8 : 1, ry);
        wn++;
      }
      for (const k of [2, 3, 4, 5]) { joints.set(jn++, rg.pts[k][0], 0.13, rg.pts[k][1], rg.s < 0.8 ? 0.8 : 1); }
      clips.set(cl++, rg.cx - rg.so - 0.05, 0.3 * rg.s + 0.05, rg.z0, rg.s, rg.s, rg.s, 0, '#1f1a2e');
      clips.set(cl++, rg.cx + rg.so + 0.05, 0.3 * rg.s + 0.05, rg.z0, rg.s, rg.s, rg.s, 0, '#e8112d');
      // critters
      rg.dT += dt;
      const run2 = rg.dots === 'fast' || rg.dots === 'slow';
      const travel = run2 && !RM;
      if (travel) rg.off = (rg.off + (rg.dots === 'fast' ? FAST : SLOW) * dt) % rg.L;
      const still = rg.dots === 'still';
      const sc0 = rg.s < 0.8 ? 0.85 : 1;
      for (let i = 0; i < rg.dotS.length && cn < MAXC; i++) {
        const sv = (rg.dotS[i] + rg.off) % rg.L;
        const [x0, z0, seg] = rg.at(sv);
        const onBench = seg === 0;
        if (onBench && Math.abs(x0 - rg.cx) < 0.82 * rg.s) continue;              // under the thing and the ruler
        if (rg.dets.some((d) => Math.abs(d.s - sv) < 0.95 * sc0)) continue;          // inside a detector
        let x = x0, z = z0, y = (onBench ? rg.stripTop : 0) + CRIT_Y * sc0, sc = sc0, rz = 0, lx = 0, ly = 0;
        let closed = !run2 && !still;
        const blink = ((t * 0.7 + i * 0.37) % 4) < 0.12 || (G.blinkAll || 0) > 0;
        let col = '#e2c766';
        if (run2) {
          const [qx, qz] = rg.at(sv + 0.2);
          const ddx = qx - x, ddz = qz - z, dl = Math.hypot(ddx, ddz) || 1;
          lx = ddx / dl; ly = -ddz / dl;
          if (rg.dots === 'fast') { col = '#ffe14d'; sc *= 1.1; if (travel) y += Math.abs(Math.sin(t * 16 + i)) * 0.2; }
          else { col = '#ffd98a'; if (travel) { rz = Math.sin(t * 5 + i * 0.3) * 0.18; y += Math.abs(Math.sin(t * 5)) * 0.06; } }   // all shuffle in step
          if (RM) sc *= 1 + Math.max(0, Math.sin(t * Math.PI * 2)) * (rg.dots === 'fast' ? 0.16 : 0.06);
          closed = blink;
        } else if (still) {
          // nobody travels: the critters nearest the gap lean over it and peer; one pokes with a toe; then all shrug
          col = '#ffd23d';
          const gapD = onBench ? Math.abs(x0 - rg.cx) : 99;
          const side = x0 < rg.cx ? 1 : -1;
          lx = onBench ? side : Math.cos(t * 3 + i) * 0.6; ly = onBench ? -0.3 : 0.3;
          if (!RM) {
            if (gapD < 1.9 * rg.s) { x += side * 0.14; rz = -side * 0.45; y += Math.sin(t * 20 + i) * 0.03; sc *= 1.1; if (gapD < 1.4 * rg.s && x0 < rg.cx) { const poke = Math.max(0, Math.sin(rg.dT * 9)); x += poke * 0.22; rz = -0.7 * poke; } }
            else { y += 0.18 + Math.abs(Math.sin(t * 7 + i)) * 0.08; rz = Math.sin(t * 12 + i) * 0.1; }
            if (rg.dT > 0.75 && rg.dT < 1.15) { y += Math.sin((rg.dT - 0.75) / 0.4 * Math.PI) * 0.35; rz += Math.sin((rg.dT - 0.75) * 30) * 0.2; }   // shrug together
          }
        } else if (!RM) { y += Math.sin(t * 2 + i * 1.7) * 0.02; }
        critBody.set(cn, x, y, z, sc, sc * (travel && rg.dots === 'fast' ? 0.9 : 1), sc, 0, col, 0, rz);
        critTuft.set(cn, x + rz * -0.3, y + 0.33 * sc, z - 0.02, sc, sc, sc, i, null, 0.25, -0.25 + rz);
        eye(x - 0.12 * sc, y + 0.1 * sc, z + 0.28 * sc, sc * (rg.dots === 'fast' ? 1.25 : 1), closed, lx, ly);
        eye(x + 0.12 * sc, y + 0.1 * sc, z + 0.28 * sc, sc * (rg.dots === 'fast' ? 1.25 : 1), closed, lx, ly);
        cn++;
      }
      // detectors
      for (const d of rg.dets) {
        const ds = d.g.scale.x;
        d.wake = Math.max(0, d.wake - dt * 0.9);
        const wk = d.wake > 0 && !RM ? Math.sin(d.wake * Math.PI) : 0;
        if (d.kind === 'listener') {
          const on = d.state === 'awake';
          d.glow += ((on ? 1 : 0) - d.glow) * Math.min(1, dt / 0.15);
          d.bodyMat.color.set(on ? '#7ff7f0' : '#2ee6e6'); d.bodyMat.emissive.setRGB(d.glow * 0.12, d.glow * 0.3, d.glow * 0.28);
          const perk = on ? 0.1 + (RM ? 0 : Math.sin(t * 10) * 0.12) : 0.85;     // droopy ears asleep, perky ears awake
          d.earL.rotation.z = perk; d.earR.rotation.z = -perk;
          d.body.position.y = (on && !RM ? Math.abs(Math.sin(t * 8)) * 0.18 : 0) + wk * 0.25;
          d.body.rotation.z = on && !RM ? Math.sin(t * 8) * 0.06 : 0;
          d.g.getWorldPosition(_w);
          const ey = _w.y + (1.12 + d.body.position.y) * ds, ez = _w.z + 0.52 * ds;
          const sleepy = !on && d.wake <= 0.1;
          eye(_w.x - 0.36 * ds, ey, ez, 2.0 * ds, sleepy, on ? Math.sin(t * 3) * 0.6 : 0, 0.2);
          eye(_w.x + 0.36 * ds, ey, ez, 2.0 * ds, sleepy, on ? Math.sin(t * 3) * 0.6 : 0, 0.2);
          if (d.zpin) d.zpin.show(!on);
          if (d.npin) d.npin.show(on);
          if (d.pin) { d.pin.inner.classList.toggle('is-awake', on); }
        } else {
          const lit = d.state === 'lit', faint = d.state === 'faint';
          d.glow += ((lit ? 1 : faint ? 0.12 : 0) - d.glow) * Math.min(1, dt / 0.12);
          d.glassMat.color.set(d.glow > 0.5 ? '#fff2a0' : '#d2c8f0');
          d.glassMat.emissive.setRGB(d.glow * 0.8, d.glow * 0.66, d.glow * 0.2);
          d.haloMat.opacity = d.glow * 0.9;
          const hs = 0.01 + d.glow * 3.6; d.halo.scale.set(hs, hs, 1);
          d.lean += ((faint ? 1 : 0) - d.lean) * Math.min(1, dt * 4);
          d.head.rotation.x = d.lean * 0.35 + (faint && !RM ? Math.sin(t * 14) * 0.05 * d.lean : 0);   // leans in and sniffs
          d.head.rotation.z = lit && !RM ? Math.sin(t * 9) * 0.12 : wk * 0.2;
          d.head.position.y = 1.55 + (lit && !RM ? Math.abs(Math.sin(t * 9)) * 0.2 : 0) - d.lean * 0.15;
          d.brow.rotation.z = faint ? 0.55 : lit ? -0.15 : 0.25;
          d.brow.position.y = faint ? 1.4 : 1.3;
          d.glass.getWorldPosition(_w);
          const ex = _w.x, ey2 = _w.y + 0.34 * ds, ez = _w.z + 0.6 * ds + d.lean * 0.25;
          const sleepy = !lit && !faint && d.wake <= 0.1;
          eye(ex - 0.24 * ds, ey2, ez, 1.5 * ds, sleepy, 0, faint ? -0.8 : 0);
          eye(ex + 0.24 * ds, ey2, ez, (faint ? 1.1 : 1.5) * ds, sleepy, 0, faint ? -0.8 : 0);
          if (d.zpin) d.zpin.show(!lit && !faint);
          if (d.fpin) d.fpin.show(faint);
          if (d.pin) d.pin.inner.classList.toggle('is-on', lit);
          if (d.glow > 0.4 && rn < 24) {
            d.glass.getWorldPosition(_w);
            for (let k = 0; k < 8; k++) {
              const a = k * Math.PI / 4 + (RM ? 0 : t * 1.2);
              rays.set(rn++, _w.x + Math.cos(a) * 1.25 * ds, _w.y + Math.sin(a) * 1.25 * ds, _w.z + 0.2, ds * d.glow, ds * d.glow * (1 + 0.2 * Math.sin(t * 6 + k)), ds * d.glow, 0, null, 0, a - Math.PI / 2);
            }
          }
        }
      }
      // ruler
      if (rg.ruler) { const r = rg.ruler; const up = -0.32; r.piv.rotation.z = up + (((r.down || 0.12) - up) * r.k); }
      // gate
      if (rg.gate) {
        const g = rg.gate, s = g.s, o = g.open;
        pillars.set(gn * 2, g.x - 2.5 * s, 2.1 * s, g.z, s); pillars.set(gn * 2 + 1, g.x + 2.5 * s, 2.1 * s, g.z, s);
        bars.set(gn, g.x, 4.4 * s, g.z, s);
        const a = 1.55 * o;
        doors.set(gn * 2, g.x - 2.15 * s + Math.cos(a) * 1.02 * s, 1.85 * s, g.z + Math.sin(a) * 1.02 * s, s, s, s, -a);
        doors.set(gn * 2 + 1, g.x + 2.15 * s - Math.cos(a) * 1.02 * s, 1.85 * s, g.z + Math.sin(a) * 1.02 * s, s, s, s, a);
        gateLamps.set(gn, g.x, 5.0 * s, g.z, s, s, s, 0, o > 0.5 ? '#8ec640' : '#ff5fa2');
        gn++; gl++;
      }
    }
    wireOut.count(wn); wireCore.count(wn); joints.count(jn); clips.count(cl);
    wireOut.commit(); wireCore.commit(); joints.commit(); clips.commit();
    critBody.count(cn); critTuft.count(cn); critBody.commit(); critTuft.commit();
    rays.count(rn); rays.commit();
    pillars.count(gn * 2); bars.count(gn); doors.count(gn * 2); gateLamps.count(gl);
    pillars.commit(); bars.commit(); doors.commit(); gateLamps.commit();
    // bins
    let bn = 0;
    if (G.bins) {
      G.bins.forEach((b, i) => { crates.set(bn++, b.x, 0.65, b.z, 1, 1, 1, 0, b.key === 'lot' ? '#ffcf33' : b.key === 'little' ? '#2ee6e6' : b.key === 'hardly' ? '#b6a6ff' : '#ffb36b'); crateIn.set(i, b.x, 1.22, b.z, 1); });
      crateIn.count(G.bins.length);
    } else crateIn.count(0);
    crates.set(bn++, -12.6, 0.65, -7.6, 0.8, 0.8, 0.8, 0.5, '#ff5fa2'); crates.set(bn++, 12.4, 0.5, -7.8, 0.7, 0.7, 0.7, -0.4, '#8ec640');   // tipped-over bins from the storm
    crates.count(bn); crates.commit(); crateIn.commit();
    // the bracket (fix): a ring around the chosen bench
    if (P && P.type === 'fix' && G.phase !== 'cards') { const rg = P.rigs[P.rigSel]; bracket.visible = true; bracket.position.set(rg.cx, 0.24, rg.z0); bracket.scale.set(3.8 * rg.s * (1 + (RM ? 0 : Math.sin(t * 6) * 0.04)), 2.1 * rg.s, 2.4); } else bracket.visible = false;
    // Ohm reacts; Static shakes dry
    if (G.shake > 0) { G.shake -= dt; stat.obj.rotation && (stat.obj.material.rotation = RM ? 0 : Math.sin(t * 40) * 0.25 * G.shake); } else if (stat.obj.material.rotation) stat.obj.material.rotation = 0;
    if (P && P.rigs.some((r) => r.dots === 'fast') && !RM && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) ohm.hop(0.4, 280);
    whites.count(eyeN); pupils.count(eyeN); whites.commit(); pupils.commit();
    // smoke puffs from the stacks
    for (let i = 0; i < 9; i++) {
      const k = ((t * 0.18 + i / 3) % 1), sx2 = [-4.6, -2.4, 8.4][i % 3], top = [8, 6.8, 6.6][i % 3];
      const sz = 0.5 + k * 1.3;
      puffs.set(i, sx2 + k * 1.6, top + 0.4 + k * 3.2, -16, sz, sz, sz);
    }
    puffs.count(9); puffs.commit();
  });
  function step(dt) {
    const P = pz(); if (!P) return;
    if (G.mood > 0) { G.mood -= dt; if (G.mood <= 0) ohm.setMood('happy'); }
    G.blinkAll = Math.max(0, (G.blinkAll || 0) - dt);
    if (G.toy) {
      G.toyT += dt / (kit.settings.timeScale || 1);   // easier controls: Slower keeps free play open longer
      const secs = (P.def.seconds || 15);
      if ((G.toyT > secs || G.toyTests >= 4) && G.phase === 'toy' && !G.toyEnding && canAct() && (S.settled(1200) || G.toyT > 45)) { endToy(); return; }
    }
    if ((G.phase === 'bench' || G.phase === 'choose') && canAct() && !P.def.guided && !G.remixPlaying) {
      G.idle += dt;
      if (G.idle > 20) { G.idle = 0; if (G.rung === 0) { G.rung = 1; G.rungAt = kit.time; } staticPoint(); }
    }
    if (kit.settings.oneSwitch && (G.phase === 'bench' || G.phase === 'toy') && canAct()) {
      G.osT = (G.osT || 0) + dt;
      if (G.osT > 2 * (kit.settings.timeScale || 1)) { G.osT = 0; roll(1); }
    }
  }

  // ── test hooks ──
  const hooks = {
    state: () => {
      const P = pz();
      const rig = P && P.rigs[P.type === 'fix' ? P.rigSel : 0];
      const it = P && chosen(P);
      return { level: G.level, puzzle: G.pz, phase: G.phase, type: P && P.type, detector: P && (P.def.detector || (P.def.detectors || []).join('+') || null),
        belt: P ? P.belt.map((x) => x.id) : [], chosen: it ? it.id : null, wetted: P ? P.items.filter((x) => x.id !== x.base).map((x) => x.id) : [],
        gates: G.gates, testedTwice: G.twice, firstDrop: G.firstDrop, missed: G.missed, lastDots: G.lastDots, dots: rig ? rig.dots : null, ruler: rig && rig.ruler ? +rig.ruler.k.toFixed(2) : null, rig: P ? P.rigSel : 0, onGap: rig && rig.onGap ? rig.onGap.id : null,
        toy: !!G.toy, completed: G.completed, mode: ctx.mode, card: S.cardKind || (kit.cards.open ? 'kit' : null), stats: S.stats() };
    },
    get level() { return G.level; },
    win() { run++; S.closeCard(); kit.cards.close(); G.firstDrop = Math.max(8, G.firstDrop); G.missed = 0; G.completed = false; finish(); },
    /** Plays legitimately with key presses. bot({ until: (state) => bool }) stops early (for screenshots). */
    async bot(o = {}) {
      const W = (ms) => kit.after(ms);
      while (alive && !G.completed) {
        if (o.until && o.until(hooks.state())) return false;
        if (kit.cards.open || S.cardOpen) { await kit.tap('space', 300); continue; }
        const P = pz();
        if (!P || ['cards', 'test', 'replay', 'boot'].includes(G.phase) || P.dropping) { await W(150); continue; }
        if (G.toy) { if (G.toyTests >= 4) { await kit.after(200); continue; } /* enough toy presses: let the last action play out (free play ends only when the stage is quiet) */ G.botToy = (G.botToy || 0) + 1; await kit.tap(G.botToy % 2 ? 'space' : 'right', 400); continue; }
        if (scriptWait() === 'next') { await kit.tap('space', 300); continue; }
        if (G.phase === 'retest' || G.phase === 'sortWait') { await kit.tap('space', 300); continue; }
        if (G.phase === 'maker') {
          const want = ['foil', 'plasticSpoon', 'rubberBand'][P.mine.length];
          if (chosen(P).id !== want) { await kit.tap('right', 120); continue; }
          await kit.tap('space', 400); continue;
        }
        if (G.phase === 'choose') {
          let want;
          if (P.type === 'sort' || P.remixGuess) {
            want = G.bins.findIndex((b) => b.key === groupOf(M, chosen(P).id));
            if (P.type === 'sort' && !G.botWrong[G.level]) { G.botWrong[G.level] = true; want = (want + 1) % 3; }
          } else if (P.remixPick) want = 0;
          else want = P.def.answer;
          if (P.choice !== want) { await kit.tap('right', 160); continue; }
          await kit.tap('space', 400); continue;
        }
        if (G.phase === 'bench') {
          if (P.type === 'fix') {
            const free = P.rigs.map((r, i) => i).filter((i) => !P.rigs[i].onGap);
            if (!free.length) { await W(200); continue; }
            const ri = free[0];
            if (P.rigSel !== ri) { await kit.tap('down', 160); continue; }
            if (G.pend) { await kit.tap('space', 400); continue; }
            let target;
            if (!G.botWrong[G.level] && !P.pressed[ri]) { G.botWrong[G.level] = 'go'; }
            if (G.botWrong[G.level] === 'go' && !P.pressed[ri]) target = { base: 'rubberBand', thing: 'rubberBand' };
            else {
              if (G.botWrong[G.level] === 'go') G.botWrong[G.level] = true;
              const sol = solveFix(M, { ...P.def, belt: P.belt.map((x) => x.base), loops: free.map((i) => P.def.loops[i]) });
              target = sol && sol[0];
            }
            if (!target) { await W(200); continue; }
            const it = P.belt.find((x) => x.base === target.base);
            if (!it) { await W(200); continue; }
            if (chosen(P) !== it) { await kit.tap('right', 160); continue; }
            if (target.thing !== it.id) { await kit.tap('click', 900); continue; }
            await kit.tap('space', 400); continue;
          }
          // open
          if (G.pend) { await kit.tap('space', 400); continue; }
          const ans = P.def.answer || [];
          let target = null;
          const canWrong = !P.def.guided && !G.remixPlaying && !G.botWrong[G.level] && !P.pressed[0];
          if (canWrong) { const bad = P.belt.find((x) => !ans.includes(x.id)); if (bad) { G.botWrong[G.level] = true; target = { it: bad, thing: bad.id }; } }
          if (!target) {
            for (const it of P.belt) { if (ans.includes(it.id)) { target = { it, thing: it.id }; break; } const w = wetOf(M, it.id); if (w && ans.includes(w) && P.def.dropper) { target = { it, thing: w }; break; } }
          }
          if (!target) { await W(200); continue; }
          if (chosen(P) !== target.it) { await kit.tap('right', 160); continue; }
          if (target.thing !== target.it.id) { await kit.tap('click', 900); continue; }
          await kit.tap('space', 400); continue;
        }
        await W(150);
      }
      return G.completed;
    },
  };
  window.__game = hooks;

  // the finger for the unfair test (B): our own drawing, a flat finger lying across the gap
  G.finger = S.sprite({ draw: drawFingerPress, w: 256, h2: 256, height: 3.4, at: [0, 3, 0], bob: 0, pivot: 0.02 });
  G.finger.obj.visible = false;

  start();

  return {
    destroy() {
      alive = false; run++;
      stopBeat();
      for (const off of offs) off();
      hideHelp(); hideTiles(); clearChips();
      S.destroy();
      for (const x of mine) { try { x.dispose(); } catch (_) { /* gone */ } }
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}

// ── canvas art (our own drawings) ──
/** The bench top: kraft cardboard, two crinkly foil strips with tape, a finger-wide gap. 6.4 × 3.2 world units. */
function drawBench(g, w, h) {
  const X = (x) => (x + 3.2) / 6.4 * w, Z = (z) => (z + 1.6) / 3.2 * h;
  g.fillStyle = '#e0ac6b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,95,40,.25)'; g.lineWidth = 3;
  for (let y = 8; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#a8682f'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  for (const [x0, x1] of [[-1.9, -0.5], [0.5, 1.9]]) {
    const a = X(x0), b = X(x1), t = Z(-1.35), bt = Z(1.35);
    g.fillStyle = '#cfd5df'; g.fillRect(a, t, b - a, bt - t);
    g.fillStyle = '#f2f5f9';
    for (let k = 0; k < 7; k++) { const yy = t + (k + 0.3) * (bt - t) / 7; g.beginPath(); g.moveTo(a + 4, yy); g.lineTo(a + (b - a) * 0.6, yy - 8); g.lineTo(b - 6, yy + 4); g.lineTo(a + (b - a) * 0.35, yy + 10); g.closePath(); g.fill(); }
    g.strokeStyle = '#9aa3b2'; g.lineWidth = 2; g.strokeRect(a, t, b - a, bt - t);
    g.fillStyle = 'rgba(245,230,180,.88)';
    g.fillRect(a - 6, t - 8, b - a + 12, 22); g.fillRect(a - 6, bt - 14, b - a + 12, 22);
  }
  // the gap: a dashed "finger-wide" mark
  g.strokeStyle = 'rgba(31,26,46,.35)'; g.setLineDash([8, 8]); g.lineWidth = 3;
  g.beginPath(); g.moveTo(X(0), Z(-1.3)); g.lineTo(X(0), Z(1.3)); g.stroke(); g.setLineDash([]);
}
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
/** Test B's hand: a fist with one finger lying flat, pressing down (a person in the loop). */
function drawFingerPress(g, w, h) {
  g.save(); g.translate(w / 2, h); g.lineJoin = 'round'; g.lineCap = 'round';
  const skin = '#c68642';
  g.strokeStyle = INK; g.lineWidth = 9;
  g.fillStyle = '#ff8a1e'; g.beginPath(); g.roundRect(70, -250, 70, 120, 18); g.fill(); g.stroke();          // sleeve, coming down from above
  g.fillStyle = skin; g.beginPath(); g.roundRect(46, -150, 112, 100, 40); g.fill(); g.stroke();             // fist
  g.beginPath(); g.roundRect(-118, -52, 190, 44, 22); g.fill(); g.stroke();                                // the finger, flat across
  g.fillStyle = '#f1d2b4'; g.beginPath(); g.roundRect(-110, -46, 36, 30, 10); g.fill();                    // nail
  g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(80, -120, 16, 9, -0.3, 0, 7); g.fill();
  g.restore();
}
