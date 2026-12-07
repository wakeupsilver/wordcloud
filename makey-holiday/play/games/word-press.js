// MAKEY MAKEY WORLD — play/games/word-press.js  ·  "Word Press" (ela-03 The Word Works; L.4.4b, L.4.4a, RF.4.3a)
// Spec: docs/curriculum/games/word-press.md. Content: web/data/quests/ela-03.json → play.config.
// Look: docs/design/07 (2.5D toybox in a GameBender bezel) on the shared stage, play/kit/stage25d.js.
//
// Story Harbor at night, the print shop on the dock. The type drawers spilled, and the type broke into chunks that
// carry meaning. Five drawers sit across the front of the desk, one over each pad of the child's tray: two PREFIX,
// two ROOT, one SUFFIX. Touch pads in reading order: each piece clacks into the composing stick. Pull PRINT (click):
// the right word prints a sheet with a sentence to read aloud; a real word with another meaning prints with a gag
// picture; parts that make no word print a blank stamped NOT A WORD YET, which Static wears as a cape. Later: chop
// words from the passage "How a Voice Travels", hunt context clues, print Static a name tag and name an invention.
//
// Pure, DOM-free exports for Node tests: stickWord, judgePrint, partMeanings, drawerAt, cycleDrawer, inventOk,
// clueJudge, starsFor, kidSafe, printables, sentenceIn, selfTest
//   node -e "import('./web/play/games/word-press.js').then(m=>console.log(m.selfTest(require('./web/data/quests/ela-03.json').play.config)))"

import { createStage25d } from '../kit/stage25d.js';

export const meta = {
  id: 'word-press', title: 'Word Press', pathway: 'ela',
  controls: ['left', 'up', 'down', 'right', 'space', 'click'],
  modes: ['play', 'remix'],
};

// ─────────────────────────────────────────── pure logic ───────────────────────────────────────────
export const PAD_KEYS = ['left', 'up', 'down', 'right', 'space'];
const DEFAULT_PADS = [
  { key: 'left', zone: 'prefix', slot: 1 }, { key: 'up', zone: 'prefix', slot: 2 },
  { key: 'down', zone: 'root', slot: 1 }, { key: 'right', zone: 'root', slot: 2 }, { key: 'space', zone: 'suffix', slot: 1 },
];
const ZONE_RANK = { prefix: 0, root: 1, suffix: 2 };
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const padInfo = (key, pads = DEFAULT_PADS) => (pads || DEFAULT_PADS).find((p) => p.key === key) || null;

/** The word a stick prints: its parts joined in touch order. */
export const stickWord = (stick) => (stick || []).filter(Boolean).map(String).join('');

const sameBag = (a, b) => a.length === b.length && a.slice().sort().join('|') === b.slice().sort().join('|');
/** 'match' | 'outOfOrder' | 'realWrong' | 'notYet' | 'empty' (spec §4.2). */
export function judgePrint(item, stick, dict) {
  const s = (stick || []).filter(Boolean);
  if (!s.length) return 'empty';
  const word = stickWord(s).toLowerCase();
  const target = String((item && item.word) || '').toLowerCase();
  if (target && word === target) return 'match';
  const ans = (item && item.answer) || [];
  if (ans.length && sameBag(ans, s)) return 'outOfOrder';
  if (own(dict, word)) return 'realWrong';
  return 'notYet';
}
/** What each piece in the stick means (["far", "look"]); never a made-up definition. */
export const partMeanings = (stick, parts) => (stick || []).filter(Boolean).map((p) => (own(parts, p) ? parts[p].means : p));

const cleanList = (l) => (Array.isArray(l) ? l : l == null ? [] : [l]).filter((x) => x != null && x !== '');
/** The list a pad cycles through in an `invent` item (P1 prefix, P2 prefix2, R1 root, R2 root2, S suffix). */
export function inventList(item, key, pads = DEFAULT_PADS) {
  const p = padInfo(key, pads);
  if (!p || !item || !item.drawers) return [];
  const d = item.drawers;
  const name = p.zone + (p.slot > 1 ? String(p.slot) : '');
  return cleanList(own(d, name) ? d[name] : p.slot > 1 ? [] : d[p.zone]);
}
/** The piece of type above a pad. In an `invent` item, `n` is the cycle index (0 = empty). '' = empty drawer. */
export function drawerAt(item, key, n = 0, pads = DEFAULT_PADS) {
  if (!item || !item.drawers) return '';
  if (item.type === 'invent' || item.cycle) { const l = inventList(item, key, pads); return n > 0 ? l[n - 1] || '' : ''; }
  const p = padInfo(key, pads);
  if (!p) return '';
  const l = cleanList(item.drawers[p.zone]);
  return l[p.slot - 1] || '';
}
/** Invent: the next cycle index for a pad (… → last → empty → first …). */
export function cycleDrawer(item, key, n = 0, pads = DEFAULT_PADS) {
  const len = inventList(item, key, pads).length;
  return len ? (n + 1) % (len + 1) : 0;
}

// Kid-safe: anything the press can print is checked against two lists. STRONG words are caught anywhere inside a
// printed word; SHORT ones only as the whole word (so "scope" + "er" = "scopeer" is fine, a printed "pee" is not).
const BLOCK_STRONG = ['fuck', 'shit', 'cunt', 'cock', 'dick', 'piss', 'slut', 'whore', 'bitch', 'porn', 'nazi', 'rape', 'fag', 'wank', 'twat',
  'boob', 'butt', 'fart', 'poop', 'turd', 'pube', 'penis', 'vagina', 'pussy', 'bastard', 'bollock', 'retard', 'anus', 'sex', 'homo', 'kkk',
  'coon', 'spic', 'chink', 'gook', 'nigg', 'nude', 'kill', 'crap', 'damn', 'suck', 'ass', 'stupid', 'idiot', 'loser', 'balls', 'bugger'];
const BLOCK_WHOLE = ['pee', 'die', 'dead', 'hate', 'dumb', 'bum', 'tit', 'tits', 'cum', 'hell', 'ugly', 'jerk', 'anal', 'dong', 'puke', 'arse', 'kys', 'tard', 'fuk', 'nig'];
/** True when a printed word is safe to show: no strong word inside it, and not a short rude word by itself. */
export function kidSafe(word) {
  const w = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  return !BLOCK_STRONG.some((b) => w.includes(b)) && !BLOCK_WHOLE.includes(w);
}
/** What the press shows for a stick: the joined word, or (if that is not kid-safe) its parts with dots between. */
export function printedForm(stick) {
  const s = (stick || []).filter(Boolean);
  const w = stickWord(s);
  return kidSafe(w) ? w : s.join(' · ');
}

/** Invent rule (config: two or three pieces from at least two zones; a dictionary word already exists). */
export function inventOk(stick, dict, rule, parts) {
  const r = Object.assign({ min: 2, max: 3, zones: 2 }, rule && typeof rule === 'object' ? rule : {});
  const s = (stick || []).filter(Boolean);
  if (s.length < r.min) return 'tooFew';
  if (s.length > r.max) return 'tooMany';
  const zones = new Set(s.map((p) => (own(parts, p) ? parts[p].zone : p)));
  if (zones.size < r.zones) return 'oneZone';
  const word = stickWord(s).toLowerCase();
  if (own(dict, word)) return 'exists';
  if (!kidSafe(word)) return 'blocked';
  return 'ok';
}
export const clueJudge = (item, i) => !!item && Number(i) === Number(item.clue);
/** Final stars (spec + config.stars): 1 = done and invention named; 2 = ≥ 10 orders first pull; 3 = also every clue alone. */
export function starsFor(firstPulls, cluesNoHint, cfg = {}) {
  const needPulls = cfg.firstPulls == null ? 10 : cfg.firstPulls, needClues = cfg.clues == null ? 4 : cfg.clues;
  if ((firstPulls || 0) < needPulls) return 1;
  return (cluesNoHint || 0) >= needClues ? 3 : 2;
}

/** Every word an item's drawers can print: ordered picks of 1–3 different pads (or, for invent, filled drawers in pad order). */
export function printables(item, pads = DEFAULT_PADS, shown = false) {
  const out = new Set();
  const add = (arr) => out.add(shown ? printedForm(arr) : arr.join(''));
  if (!item || !item.drawers) return out;
  if (item.type === 'invent' || item.cycle) {
    const lists = PAD_KEYS.map((k) => ['', ...inventList(item, k, pads)]);
    const rec = (i, acc) => {
      if (acc.length > 3) return;
      if (i === lists.length) { if (acc.length) add(acc); return; }
      for (const p of lists[i]) rec(i + 1, p ? acc.concat(p) : acc);
    };
    rec(0, []);
    return out;
  }
  const keys = PAD_KEYS.filter((k) => drawerAt(item, k, 0, pads));
  const rec = (acc) => {
    if (acc.length) add(acc.map((k) => drawerAt(item, k, 0, pads)));
    if (acc.length === 3) return;
    for (const k of keys) if (!acc.includes(k)) rec(acc.concat(k));
  };
  rec([]);
  return out;
}
/** All picks (as pad-key arrays) that print `word` from an item's drawers. */
function picksFor(item, word, pads) {
  const keys = PAD_KEYS.filter((k) => drawerAt(item, k, 0, pads));
  const res = [];
  const rec = (acc) => {
    if (acc.length && acc.map((k) => drawerAt(item, k, 0, pads)).join('') === word) res.push(acc);
    if (acc.length === 3) return;
    for (const k of keys) if (!acc.includes(k)) rec(acc.concat(k));
  };
  rec([]);
  return res;
}

const normWords = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
/** Does `sentence` appear in `text`? Its words in order, inside a window at most `slack` words longer. */
export function sentenceIn(sentence, text, slack = 3) {
  const w = normWords(sentence), p = normWords(text);
  if (!w.length) return false;
  for (let i = 0; i < p.length; i++) {
    if (p[i] !== w[0]) continue;
    let j = 1, k = i + 1;
    while (j < w.length && k < p.length && k - i < w.length + slack) { if (p[k] === w[j]) j++; k++; }
    if (j === w.length) return true;
  }
  return false;
}
const splitSentences = (para) => String(para || '').split(/(?<=[.!?])\s+/).filter(Boolean);
/** The passage sentence for an item: the first one with its word that matches the item's sentence (or just has the word). */
function findSentence(passage, word, hint) {
  const paras = (passage && passage.paragraphs) || [];
  const re = new RegExp(`\\b${String(word || '').replace(/[^a-z]/gi, '')}\\b`, 'i');
  let first = null;
  for (let pi = 0; pi < paras.length; pi++) {
    const ss = splitSentences(paras[pi]);
    for (let si = 0; si < ss.length; si++) {
      if (!re.test(ss[si])) continue;
      if (!first) first = { pi, si };
      if (hint && (sentenceIn(hint, ss[si], 3) || sentenceIn(ss[si], hint, 3))) return { pi, si };
    }
  }
  return first;
}

/** Node self-test of the pure functions + the quest content. Returns [] when everything passes. */
export function selfTest(config) {
  const f = [];
  const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) f.push(`${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); };
  const D = { telescope: { parts: ['tele', 'scope'] }, microscope: { parts: ['micro', 'scope'] } };
  const P = { tele: { zone: 'prefix', means: 'far' }, micro: { zone: 'prefix', means: 'small' }, scope: { zone: 'root', means: 'look' }, er: { zone: 'suffix', means: 'a person' } };
  const it = { type: 'order', word: 'telescope', answer: ['tele', 'scope'], drawers: { prefix: ['tele', 'micro'], root: ['scope', 'phone'], suffix: 'er' } };
  eq(stickWord(['tele', 'scope']), 'telescope', 'stickWord');
  eq(judgePrint(it, [], D), 'empty', 'judge empty');
  eq(judgePrint(it, ['tele', 'scope'], D), 'match', 'judge match');
  eq(judgePrint(it, ['scope', 'tele'], D), 'outOfOrder', 'judge out of order');
  eq(judgePrint(it, ['micro', 'scope'], D), 'realWrong', 'judge real word');
  eq(judgePrint(it, ['tele', 'micro'], D), 'notYet', 'judge not yet');
  eq(partMeanings(['tele', 'micro'], P), ['far', 'small'], 'partMeanings');
  eq([drawerAt(it, 'left'), drawerAt(it, 'up'), drawerAt(it, 'down'), drawerAt(it, 'right'), drawerAt(it, 'space')], ['tele', 'micro', 'scope', 'phone', 'er'], 'drawerAt');
  const inv = { type: 'invent', drawers: { prefix: ['tele', 'micro'], prefix2: ['re'], root: ['scope'], root2: [], suffix: ['er', ''] } };
  eq([cycleDrawer(inv, 'left', 0), cycleDrawer(inv, 'left', 1), cycleDrawer(inv, 'left', 2)], [1, 2, 0], 'cycleDrawer wraps through empty');
  eq(drawerAt(inv, 'left', 2), 'micro', 'drawerAt invent');
  eq(drawerAt(inv, 'space', 2), '', 'invent drops empty entries');
  eq(inventOk(['tele'], D, null, P), 'tooFew', 'invent too few');
  eq(inventOk(['tele', 'micro'], D, null, P), 'oneZone', 'invent one zone');
  eq(inventOk(['tele', 'scope'], D, null, P), 'exists', 'invent exists');
  eq(inventOk(['micro', 'scope', 'er'], D, null, P), 'ok', 'invent ok');
  eq(inventOk(['tele', 'micro', 'scope', 'er'], D, null, P), 'tooMany', 'invent too many');
  eq(clueJudge({ clue: 1 }, 1), true, 'clue right'); eq(clueJudge({ clue: 1 }, 2), false, 'clue off');
  eq([starsFor(9, 4), starsFor(10, 3), starsFor(12, 4)], [1, 2, 3], 'starsFor');
  eq([kidSafe('telescope'), kidSafe('scopeer'), kidSafe('pee'), kidSafe('bigbutt')], [true, true, false, false], 'kidSafe');
  eq(printedForm(['pe', 'e']), 'pe · e', 'printedForm dots an unsafe join');
  eq(sentenceIn('a ship can still hear the radio', 'On a murky night a ship can still hear the harbor radio.'), true, 'sentenceIn slack');
  eq(sentenceIn('the dog barks', 'The cat sleeps.'), false, 'sentenceIn miss');
  eq(printables(it).size, 85, 'printables count');
  f.push(...contentCheck(config || FALLBACK));
  return f;
}

/** Content checks (spec §11) on play.config. Returns a list of problems ([] = all good). */
export function contentCheck(config) {
  const f = [];
  const C = config || {};
  const parts = C.parts || {}, dict = C.dictionary || {}, pads = C.pads || DEFAULT_PADS;
  for (const [w, e] of Object.entries(dict)) {
    if (!Array.isArray(e.parts) || e.parts.join('') !== w) f.push(`dictionary ${w}: parts ${JSON.stringify(e.parts)} do not join to it`);
    let last = -1;
    for (const p of e.parts || []) {
      if (!own(parts, p)) { f.push(`dictionary ${w}: part "${p}" is not in parts`); continue; }
      const r = ZONE_RANK[parts[p].zone];
      if (r == null) f.push(`part ${p}: unknown zone ${parts[p].zone}`);
      else if (r < last) f.push(`dictionary ${w}: ${p} (${parts[p].zone}) is out of reading order`);
      else last = r;
    }
    if (!kidSafe(w)) f.push(`dictionary ${w}: not kid-safe`);
  }
  const passText = ((C.passage && C.passage.paragraphs) || []).join(' ');
  if (C.passage && C.passage.words != null) {
    const n = passText.split(/\s+/).filter(Boolean).length;
    if (Math.abs(n - C.passage.words) > 5) f.push(`passage has ${n} words, config says ${C.passage.words}`);
  }
  const unsafe = new Set();
  const nCards = (C.cardPads || ['left', 'down', 'space']).length;
  (C.levels || []).forEach((lv, li) => (lv.items || []).forEach((item, ii) => {
    const tag = `level ${lv.id || li + 1} item ${ii + 1} (${item.type}${item.word ? ' ' + item.word : ''})`;
    if (item.type === 'order' || item.type === 'chop') {
      const ans = item.answer || [];
      if (ans.join('') !== item.word) f.push(`${tag}: answer ${JSON.stringify(ans)} does not join to ${item.word}`);
      if (!own(dict, item.word)) f.push(`${tag}: ${item.word} is not in the dictionary`);
      for (const p of ans) {
        const z = own(parts, p) ? parts[p].zone : null;
        const inZone = z && cleanList((item.drawers || {})[z]).includes(p);
        if (!inZone) f.push(`${tag}: answer part ${p} is not in its ${z || '?'} drawer`);
      }
      const picks = picksFor(item, item.word, pads);
      if (picks.length !== 1) f.push(`${tag}: ${picks.length} drawer picks print ${item.word} (want exactly 1)`);
    }
    if (item.type === 'clue') {
      if (!Array.isArray(item.chunks) || item.chunks.length > nCards) f.push(`${tag}: needs up to ${nCards} chunks`);
      else if (!(item.clue >= 0 && item.clue < item.chunks.length)) f.push(`${tag}: clue ${item.clue} is not a chunk`);
      if (C.passage && !sentenceIn((item.chunks || []).join(' '), passText, 3)) f.push(`${tag}: its sentence is not in the passage`);
    }
    if (item.type === 'chop' && C.passage && !sentenceIn(item.sentence, passText, 3)) f.push(`${tag}: sentence is not in the passage`);
    if (item.type === 'chop' || item.type === 'clue') {
      if (!Array.isArray(item.meanings) || item.meanings.length > nCards) f.push(`${tag}: needs up to ${nCards} meanings`);
      else if (!(item.meaning >= 0 && item.meaning < item.meanings.length)) f.push(`${tag}: meaning ${item.meaning} out of range`);
    }
    if (item.word && !kidSafe(item.word)) unsafe.add(item.word);
    // every stick the drawers can make, as the press would show it (joined, or dotted when the join is not kid-safe)
    for (const w of printables(item, pads, true)) if (!w.split(' · ').every(kidSafe)) unsafe.add(w);
  }));
  for (const p of Object.keys(parts)) if (!kidSafe(p) || !kidSafe(parts[p].means)) unsafe.add(p);
  for (const w of unsafe) f.push(`the press could show "${w}", which is on the blocklist`);
  return f;
}

// ─────────────────────────────────────────── fallback content (standalone, no quest) ───────────────────────────────────────────
const FALLBACK = {
  pads: DEFAULT_PADS, printKey: 'click', cardPads: ['left', 'down', 'space'],
  parts: {
    tele: { zone: 'prefix', means: 'far' }, micro: { zone: 'prefix', means: 'small' }, photo: { zone: 'prefix', means: 'light' },
    auto: { zone: 'prefix', means: 'self' }, re: { zone: 'prefix', means: 'again, or back' }, un: { zone: 'prefix', means: 'not, or undo' },
    sub: { zone: 'prefix', means: 'under' }, graph: { zone: 'root', means: 'write or draw' }, phone: { zone: 'root', means: 'sound' },
    scope: { zone: 'root', means: 'look' }, port: { zone: 'root', means: 'carry' }, print: { zone: 'root', means: 'press words onto paper' },
    er: { zone: 'suffix', means: 'a person or thing that does it' }, able: { zone: 'suffix', means: 'can be done' },
  },
  dictionary: {
    telescope: { parts: ['tele', 'scope'], means: 'a tool for seeing far away', sentence: 'Keeper Wren watches the boats through her telescope.' },
    telephone: { parts: ['tele', 'phone'], means: 'a machine that carries your voice far away', sentence: "Tally's telephone rang in the middle of her best trick." },
    telegraph: { parts: ['tele', 'graph'], means: 'a machine that writes far away with clicks', sentence: 'The telegraph clicked a message across the whole country.' },
    microphone: { parts: ['micro', 'phone'], means: 'a part that catches small sounds', sentence: 'Quill leaned in close to the microphone and said good night.' },
    microscope: { parts: ['micro', 'scope'], means: 'a tool for seeing tiny things', sentence: 'Under the microscope, one grain of sand looked like a boulder.' },
    photograph: { parts: ['photo', 'graph'], means: 'a picture made with light', sentence: 'Ohm keeps a photograph of the first sprout.' },
    autograph: { parts: ['auto', 'graph'], means: 'your own name, written by you', sentence: "Pip signed an autograph on Tally's helmet." },
    report: { parts: ['re', 'port'], means: 'news you carry back to tell others', sentence: 'Quill read the weather report on the radio.' },
    portable: { parts: ['port', 'able'], means: 'easy to carry', sentence: "Quill's portable radio fits in one hand." },
    reprint: { parts: ['re', 'print'], means: 'to print again', sentence: 'The ink smeared, so Quill had to reprint the poster.' },
    printer: { parts: ['print', 'er'], means: 'a machine or person that prints', sentence: 'The printer hummed and pushed out a warm page.' },
  },
  levels: [
    { id: 1, name: 'Pull the press', newIdea: 'Touch the parts in reading order. Then pull PRINT.', items: [
      { type: 'toy', seconds: 15, scored: false, drawers: { prefix: ['tele', 'micro'], root: ['scope', 'phone'], suffix: 'er' }, say: 'A toy press! Touch any type. Pull PRINT. See what comes out.' },
      { type: 'order', guided: true, scored: false, order: 'a tool for seeing far away', drawers: { prefix: ['tele', 'micro'], root: ['scope', 'phone'], suffix: 'er' },
        answer: ['tele', 'scope'], word: 'telescope', script: [{ say: 'Far comes first. Touch TELE.', wait: 'tele' }, { say: 'Now look. Touch SCOPE.', wait: 'scope' }, { say: 'Pull PRINT. Then read the sentence out loud.', wait: 'print' }],
        after: 'Tele, scope. Far, look. You built it in reading order.' }] },
    { id: 2, name: 'Far, small, light', newIdea: 'Each part carries a piece of the meaning.', items: [
      { type: 'order', scored: true, order: 'a machine that carries your voice far away', drawers: { prefix: ['micro', 'tele'], root: ['phone', 'graph'], suffix: 'er' }, answer: ['tele', 'phone'], word: 'telephone', after: 'Tele, phone. Far, sound.' },
      { type: 'order', scored: true, order: 'a picture made with light', drawers: { prefix: ['photo', 'auto'], root: ['scope', 'graph'], suffix: 'er' }, answer: ['photo', 'graph'], word: 'photograph', after: 'Photo, graph. Light, draw.' }] },
    { id: 3, name: 'Name your invention', newIdea: 'Real parts can build a brand-new word.', items: [
      { type: 'invent', scored: false, cycle: true, drawers: { prefix: ['tele', 'micro', 'photo', 'auto', 'sub'], prefix2: ['un', 're'], root: ['graph', 'phone', 'scope'], root2: ['port', 'print'], suffix: ['er', 'able'] },
        say: 'Invent a word for a machine nobody has built. Each pad flips through its drawer.', saveKey: 'inventionName', after: 'A NEW WORD. It goes in your radio show.' }] },
  ],
};
const DEFAULT_LINES = {
  printed: 'Printed! {word}: {meanings}. Read it out loud.', realWrong: '{word} is a real word! It means {means}. Not this order, though.',
  notYet: '{word}? Not a word yet. Its parts say: {meanings}.', outOfOrder: 'Those parts are right, but read them left to right. Which comes first?',
  empty: 'The stick is empty. Touch some type first.', stickFull: 'The stick holds three pieces. Touch one to take it out.',
  readIt: 'Read the sentence out loud. Then pull PRINT for the next order.', chopped: '{chunks}. You read it in parts.',
  meaningFits: 'That meaning fits the sentence.', meaningOff: 'Try that meaning in the sentence. Does it make sense there?',
  clueFound: 'That is the clue. It is {clueType}.', notClue: 'That part does not explain the word. Which words tell what it means?',
  newWord: 'A NEW WORD! Nobody has printed it before.', exists: '{word} already exists! Invent a brand-new one.',
};
const DEFAULT_HINTS = {
  order: ['(Static sits on the most important word.)', 'Which piece of type means each idea in the order?', "Watch Quill do another: 'a tool for measuring heat' is thermo, then meter.", 'Static lights two pieces. One is right. You choose, then touch the rest.'],
  chop: ['(Static taps the word once for each part.)', 'Do you see a part you know at the start? At the end?', "Watch: 'telescope' is tele, then scope. Far, then look.", 'Static touches the first part. You touch the rest and read the word.'],
  clue: ['(Static points at the commas.)', "Look for 'called', 'for example', or words that say it again.", "Watch: 'The pup was ravenous, so hungry it ate the bowl.' The clue says it again.", 'Static covers one chunk that is not the clue. You choose from two.'],
  invent: ['(Static spins the drawers.)', 'What will your machine do? Find a part for each idea.', "Watch Quill invent one: 'photoporter', a thing that carries light.", 'Static picks a root for you. You add a prefix or a suffix.'],
};
const DEFAULT_CAPS = { type: 'clack: type drops into the stick', takeBack: 'tick: type hops out', print: 'ka-CHUNK: the press prints', notYet: 'fwip: a blank sheet',
  realWrong: 'ding-ding: a real word, a different one', stamp: 'thump: a stamp', drawers: 'rattle: the drawers refill', newWord: 'ta-da: a brand-new word' };

// ─────────────────────────────────────────── the game ───────────────────────────────────────────
const INK = '#1f1a2e';
const ZCOL = { prefix: '#ff5fa2', root: '#ffcf33', suffix: '#2ee6e6', tag: '#9a47ff' };
const ZDARK = { prefix: '#c2185b', root: '#a86f00', suffix: '#00838f', tag: '#5b0ecc' };
const DOCK_Y = 1.2, DESK_Z = 4.6, DESK_TOP = 2.4, WALL_Z = -6.4;
const DX = { left: -13.0, up: -8.6, down: -2.7, right: 1.7, space: 7.6 };
const STICK = { x: -4.6, y: 3.9, z: 0.7 }, SLOT_DX = 3.9;
const PX = 6.4, PZ = -2.6;
const QX = 13.4, QZ = -0.2;
const STAT_HOME = [-15.0, DESK_TOP, DESK_Z - 0.5];
const CLUE_NAMES = { definition: 'DEFINITION', example: 'EXAMPLE', restatement: 'RESTATEMENT' };
const CLUE_ICON = { definition: '=', example: 'e.g.', restatement: '↻' };

const GAME_CSS = `
.wp-say{appearance:none;flex:none;display:inline-grid;place-items:center;width:46px;height:46px;padding:0;border-radius:50%;border:4px solid ${INK};background:#ffcf33;color:${INK};
  box-shadow:0 3px 0 ${INK};cursor:pointer;pointer-events:auto}
.wp-say svg{width:24px;height:24px}
.wp-say:active{transform:translateY(2px);box-shadow:0 1px 0 ${INK}}
.s25-view{isolation:isolate}
.s25-cardwrap{z-index:10}
.wp-order{position:absolute;left:18px;top:22px;width:min(720px,58%);box-sizing:border-box;padding:16px 18px 12px 24px;border-radius:24px;
  background:#fff;color:${INK};border:5px solid ${INK};box-shadow:7px 7px 0 ${INK};z-index:2;display:flex;flex-direction:column;gap:6px;transition:opacity .2s}
.wp-order.is-hide{display:none}
.wp-order__k,.wp-pass__k{position:absolute;top:-21px;left:22px;padding:4px 14px 5px;background:#7a2ee8;color:#fff;border:4px solid ${INK};border-radius:10px;transform:rotate(-3deg);
  font-family:'Bungee','Arial Black',sans-serif;font-size:17px;box-shadow:3px 3px 0 ${INK};white-space:nowrap}
.wp-order__row{display:flex;align-items:center;gap:14px}
.wp-order__t{flex:1;font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:32px;line-height:1.2}
.wp-order__t mark{background:#ffcf33;color:${INK};border-radius:8px;padding:0 5px;box-shadow:0 0 0 3px ${INK}}
.wp-order__t u{text-decoration:underline 5px #2ee6e6;text-underline-offset:6px}
.wp-model{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-family:'Lexend',sans-serif;font-weight:600;font-size:24px;color:#5b0ecc;border-top:3px dashed #d9d3e6;padding-top:6px}
.wp-model:empty{display:none}
.wp-model b{font-weight:800;color:${INK};background:#ffe9a6;border-radius:8px;padding:0 6px}
.wp-type{display:flex;flex-direction:column;align-items:center;min-width:min(128px,var(--pw,250px));max-width:var(--pw,250px);padding:5px 16px 8px;background:#fff;color:${INK};border:4px solid ${INK};
  box-shadow:4px 4px 0 ${INK};transition:transform .15s,opacity .2s,filter .2s;white-space:nowrap}
.wp-type b{font-family:'Lexend','Segoe UI',sans-serif;font-weight:800;font-size:31px;line-height:1.1}
.wp-type i{font-style:normal;font-family:'Lexend',sans-serif;font-weight:500;font-size:20px;line-height:1.2;color:#3d3650;white-space:normal;text-align:center}
.wp-type.is-prefix{border-radius:999px 16px 16px 999px;background:#ffe3f0;padding-left:22px}
.wp-type.is-root{border-radius:16px;background:#fff3c4}
.wp-type.is-suffix{border-radius:16px 999px 999px 16px;background:#d6fbfb;padding-right:22px;max-width:calc(var(--pw,250px) * 1.5)}
.wp-type.is-out{opacity:.5;border-style:dashed;transform:scale(.92)}
.wp-type.is-empty{background:#efeaf7;border-style:dashed;min-width:110px}
.wp-type.is-empty b{color:#8b82a3}
.wp-type.is-dim{opacity:.35;filter:grayscale(.8)}
.wp-type.is-glow{animation:wp-glow 1s ease-in-out infinite}
.wp-type.is-hop{animation:wp-hop .3s ease-out}
.wp-type.is-shake{animation:wp-shake .36s ease-in-out}
.s25[data-motion=reduced] .wp-type.is-glow,.s25[data-motion=reduced] .wp-type.is-hop,.s25[data-motion=reduced] .wp-type.is-shake{animation:none}
.s25[data-motion=reduced] .wp-type.is-glow{box-shadow:0 0 0 6px #ffcf33,4px 4px 0 ${INK}}
@keyframes wp-glow{50%{box-shadow:0 0 0 6px #ffcf33,0 0 26px 8px #ffcf33,4px 4px 0 ${INK};transform:translateY(-4px)}}
@keyframes wp-hop{40%{transform:translateY(-12px) scale(1.06)}}
@keyframes wp-shake{20%{transform:translateX(-8px) rotate(-4deg)}60%{transform:translateX(8px) rotate(4deg)}}
.wp-slot{display:flex;align-items:center;justify-content:center;min-width:min(112px,var(--sw,140px));max-width:var(--sw,200px);height:56px;padding:0 10px;border-radius:14px;border:4px dashed rgba(255,255,255,.75);
  background:rgba(20,10,50,.45);font-family:'Lexend',sans-serif;font-weight:800;font-size:31px;color:#fff;white-space:nowrap;transition:transform .15s}
.wp-slot.is-full{border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};color:${INK}}
.wp-slot.is-prefix{background:#ffe3f0}.wp-slot.is-root{background:#fff3c4}.wp-slot.is-suffix{background:#d6fbfb}.wp-slot.is-tag{background:#e6d6ff;letter-spacing:.08em}
.wp-slot.is-lit{background:#8ec640;transform:translateY(-8px) scale(1.12)}
.wp-slot.is-faded{opacity:.5}
.wp-zone{display:inline-flex;align-items:center;gap:8px;padding:3px 16px 4px;font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:21px;letter-spacing:.06em;color:#fff;
  background:${INK};border:3px solid #fff;box-shadow:3px 3px 0 rgba(0,0,0,.4)}
.wp-zone.is-prefix{border-radius:999px 8px 8px 999px}.wp-zone.is-root{border-radius:8px}.wp-zone.is-suffix{border-radius:8px 999px 999px 8px}
.wp-zone i{display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid #fff}
.wp-pkey{display:inline-grid;place-items:center;min-width:40px;height:34px;padding:0 8px;border-radius:9px;background:#fff;color:${INK};border:3px solid ${INK};box-shadow:0 3px 0 ${INK};
  font-family:'Bungee','Arial Black',sans-serif;font-size:17px;line-height:1}
.wp-print{display:inline-flex;align-items:center;gap:8px;padding:5px 14px 6px 6px;border-radius:14px;background:#8ec640;color:#173300;border:4px solid ${INK};box-shadow:0 4px 0 ${INK};
  font-family:'Bungee','Arial Black',sans-serif;font-size:22px}
.wp-print.is-glow{animation:wp-glow 1s ease-in-out infinite}
.s25[data-motion=reduced] .wp-print.is-glow{animation:none;box-shadow:0 0 0 6px #ffcf33}
.wp-poster{font-family:'Fjalla One',sans-serif;font-size:20px;letter-spacing:.05em;padding:4px 12px;background:#fff8e6;color:#5b0ecc;border:3px solid ${INK};border-radius:6px;transform:rotate(-2deg);box-shadow:3px 3px 0 ${INK}}
.wp-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;width:var(--cw,292px);white-space:normal;padding:22px 14px 12px;border-radius:20px;background:#fff;color:${INK};
  border:5px solid ${INK};box-shadow:6px 6px 0 ${INK};font-family:'Lexend',sans-serif;font-weight:600;font-size:24px;line-height:1.28;text-align:center;transition:opacity .2s,transform .2s}
.wp-card .wp-pkey{position:absolute;top:-20px;left:50%;transform:translateX(-50%)}
.wp-card__t{min-height:62px;display:flex;align-items:center;justify-content:center}
.wp-card .wp-say{width:40px;height:40px}.wp-card .wp-say svg{width:20px;height:20px}
.wp-card.is-in{animation:wp-cardin .35s cubic-bezier(.3,1.5,.6,1) both}
.s25[data-motion=reduced] .wp-card.is-in{animation:none}
@keyframes wp-cardin{0%{transform:translateY(40px) scale(.6);opacity:0}100%{transform:none;opacity:1}}
.wp-card.is-tried{opacity:.45;filter:grayscale(.7)}
.wp-card.is-covered{opacity:.25;filter:grayscale(1)}
.wp-card.is-right{background:#e4f8cf;box-shadow:0 0 0 6px #8ec640,6px 6px 0 ${INK}}
.wp-card .wp-comma{color:#e8112d;font-weight:900;font-size:34px;line-height:.8}
.wp-card__stamp{position:absolute;right:-14px;top:-26px;padding:4px 10px 5px;border:5px solid #c40e26;border-radius:10px;background:#fff;color:#c40e26;transform:rotate(8deg);
  font-family:'Bungee','Arial Black',sans-serif;font-size:20px;box-shadow:3px 3px 0 ${INK};animation:wp-stamp .3s ease-out both}
@keyframes wp-stamp{0%{transform:scale(2.4) rotate(8deg);opacity:0}100%{transform:rotate(8deg);opacity:1}}
.wp-pass{position:absolute;left:18px;top:22px;width:min(760px,60%);box-sizing:border-box;padding:16px 18px 10px 22px;border-radius:22px;background:#fff;color:${INK};
  border:5px solid ${INK};box-shadow:7px 7px 0 ${INK};z-index:2;animation:wp-slidein .4s ease-out both}
.s25[data-motion=reduced] .wp-pass{animation:none}
@keyframes wp-slidein{0%{transform:translateX(-110%)}100%{transform:none}}
.wp-pass__head{display:flex;align-items:center;gap:12px;margin-bottom:2px}
.wp-pass__head .wp-say{width:40px;height:40px}
.wp-pass__ask{flex:1;font-family:'Lexend',sans-serif;font-weight:700;font-size:25px;line-height:1.25;color:#5b0ecc}
.s25.is-narrow .wp-type{padding:4px 9px 7px}
.s25.is-narrow .wp-type.is-prefix{padding-left:14px}.s25.is-narrow .wp-type.is-suffix{padding-right:14px}
.s25.is-narrow .wp-type b,.s25.is-narrow .wp-slot{font-size:28px}
.s25.is-narrow .wp-pass{width:64%}
.s25.is-narrow .wp-bubble-q{max-width:31%}
.s25.is-narrow .wp-order{width:62%}
.s25.is-narrow .wp-order__t{font-size:30px}
/* playtest 2: at 1024×768 the type cards overlapped and -er covered Quill. Tight = smaller cards that fit the drawer gap. */
.s25.is-tight .wp-type{padding:3px 6px 5px;border-width:3px;min-width:0;max-width:calc(var(--pw,250px) - 18px)}
.s25.is-tight .wp-type.is-prefix{padding-left:10px}.s25.is-tight .wp-type.is-suffix{padding-right:10px;max-width:calc(var(--pw,250px) * 1.15)}
.s25.is-tight .wp-type b,.s25.is-tight .wp-slot{font-size:23px}
.s25.is-tight .wp-type i{font-size:18px;line-height:1.1}
.wp-pass__p{font-family:'Lexend','Segoe UI',sans-serif;font-weight:500;font-size:24px;line-height:1.34;color:#5f5a6e;margin:0}
.wp-pass__p .wp-cur{color:${INK};font-weight:700;background:#fff1a8;border-radius:6px;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:0 3px}
.wp-pass__p .wp-cur.is-fit{background:#d4f5b0}
.wp-word{display:inline-block;padding:0 7px;border-radius:9px;background:#ff5fa2;color:#fff;border:3px solid ${INK};animation:wp-wordglow 1.3s ease-in-out infinite;line-height:1.2}
.wp-word.is-hidden{letter-spacing:.06em}
.wp-word.is-tap{animation:wp-hop .3s ease-out}
.wp-word.is-swap{background:#ff8a1e;animation:none}
.wp-word.is-fit{background:#8ec640;color:#173300;animation:none}
.s25[data-motion=reduced] .wp-word{animation:none}
@keyframes wp-wordglow{50%{box-shadow:0 0 0 4px #ffcf33,0 0 18px 6px rgba(255,95,162,.8)}}
.wp-sheet{position:absolute;left:50%;top:50%;z-index:4;box-sizing:border-box;width:min(820px,82%);padding:28px 32px 18px;border-radius:20px;background:#fffdf6;color:${INK};
  border:6px solid ${INK};box-shadow:10px 10px 0 ${INK};text-align:center;transform:translate(-50%,-50%) rotate(-1deg);animation:wp-sheetin .45s cubic-bezier(.3,1.4,.6,1) both}
.wp-sheet.is-mini{width:min(560px,60%);padding:22px 24px 14px}
.s25[data-motion=reduced] .wp-sheet{animation:none}
@keyframes wp-sheetin{0%{transform:translate(calc(-50% + var(--fx,0px)),calc(-50% + var(--fy,0px))) scale(.12) rotate(-10deg);opacity:.4}100%{transform:translate(-50%,-50%) rotate(-1deg);opacity:1}}
.wp-sheet.is-fly{transition:transform .5s ease-in,opacity .5s;transform:translate(calc(-50% + var(--tx,0px)),calc(-50% + var(--ty,0px))) scale(.1) rotate(30deg);opacity:0}
.wp-sheet__k{position:absolute;top:-22px;left:26px;padding:6px 16px 7px;background:#8ec640;color:#173300;border:4px solid ${INK};border-radius:10px;transform:rotate(-4deg);
  font-family:'Bungee','Arial Black',sans-serif;font-size:19px;box-shadow:3px 3px 0 ${INK}}
.wp-sheet__k.is-real{background:#ff8a1e;color:${INK}}.wp-sheet__k.is-blank{background:#d9d3e6;color:${INK}}.wp-sheet__k.is-new{background:#ffcf33}
.wp-sheet__top{display:flex;align-items:center;justify-content:center;gap:20px}
.wp-sheet__word{font-family:'Bungee','Arial Black',sans-serif;font-size:58px;line-height:1.05;color:#5b0ecc;text-transform:uppercase;word-break:break-word}
.wp-sheet.is-mini .wp-sheet__word{font-size:44px}
.wp-sheet__word.is-grey{color:#9a93ad}
.wp-sheet__word.is-flip{display:inline-block;transform:scaleX(-1);color:#9a93ad}
.wp-sheet__means{font-family:'Lexend',sans-serif;font-weight:600;font-size:26px;line-height:1.3;margin-top:4px}
.wp-gag{flex:none;width:190px;height:142px;border-radius:14px;border:4px solid ${INK};background:#f1ecff}
.wp-parts{display:flex;justify-content:center;align-items:flex-start;gap:8px;margin:12px 0 4px;flex-wrap:wrap}
.wp-pt{display:inline-flex;flex-direction:column;align-items:center;gap:2px}
.wp-pt b{font-family:'Lexend',sans-serif;font-weight:800;font-size:31px;line-height:1.1;text-decoration:underline 7px var(--zc,#ffcf33);text-underline-offset:7px}
.wp-pt i{font-style:normal;font-family:'Lexend',sans-serif;font-weight:500;font-size:22px;color:#3d3650;margin-top:6px}
.wp-pt.is-faded{opacity:.55}
.wp-plus{font-family:'Bungee',sans-serif;font-size:28px;color:#9a93ad;padding-top:2px}
.wp-sheet__sent{font-family:'Lexend','Segoe UI',sans-serif;font-weight:600;font-size:30px;line-height:1.32;margin:12px 6px 6px}
.wp-sheet__sent mark{background:#ffcf33;color:${INK};border-radius:8px;padding:0 5px}
.wp-sheet__foot{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:10px;font-family:'Lexend',sans-serif;font-weight:600;font-size:24px;color:#3d3650}
.wp-sheet__foot .s25-key{vertical-align:2px}
.wp-stamp{display:inline-block;margin:6px 0 4px;padding:6px 18px 7px;border:7px solid #e8112d;border-radius:14px;color:#e8112d;transform:rotate(-8deg);
  font-family:'Bungee','Arial Black',sans-serif;font-size:42px;line-height:1;animation:wp-stamp .35s ease-out both;background:rgba(255,255,255,.85)}
.wp-stamp.is-new{border-color:#4f8a14;color:#4f8a14}
.wp-stamp.is-x{position:relative}
.wp-stamp.is-x::after{content:'';position:absolute;left:-8px;right:-8px;top:50%;height:7px;background:${INK};transform:rotate(-6deg)}
.wp-cert{display:flex;flex-direction:column;gap:8px;margin-top:6px;text-align:left}
.wp-cert__w{font-family:'Bungee','Arial Black',sans-serif;font-size:48px;color:#5b0ecc;text-align:center;line-height:1.05}
.wp-cert__line{font-family:'Lexend',sans-serif;font-weight:600;font-size:22px;border-bottom:3px dashed #b8b0cc;padding:8px 2px 6px;color:#5f5f6b}
.wp-bubble-q{position:absolute;right:16px;top:30px;z-index:3;width:max-content;max-width:min(420px,35%);font-size:23px;line-height:1.28;padding:10px 16px 11px}
.wp-bubble-q::after{content:'';position:absolute;right:58px;bottom:-22px;border:12px solid transparent;border-top:14px solid ${INK};border-bottom:0}
.wp-bubble-q.is-hide{display:none}
.wp-bubble-q .s25-bubble__who{background:#ff5fa2;color:#fff}
.wp-bubble-s{max-width:280px;font-size:22px;padding:10px 14px 12px}
.wp-bubble-s .s25-bubble__who{background:#9a47ff;color:#fff}
.wp-cape{font-family:'Fjalla One',sans-serif;font-size:20px;letter-spacing:.04em;padding:2px 10px 3px;border:3px solid #e8112d;border-radius:8px;background:#fff;color:#c40e26;transform:rotate(-6deg)}
.wp-tag{font-family:'Fjalla One',sans-serif;font-size:20px;letter-spacing:.06em;padding:2px 10px 3px;border:3px solid ${INK};border-radius:8px;background:#fff;color:#5b0ecc;box-shadow:2px 2px 0 ${INK}}
.wp-inset{position:absolute;right:16px;bottom:96px;z-index:3;padding:10px 16px 12px;border-radius:18px;background:#fff;border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};max-width:400px;
  font-family:'Lexend',sans-serif;font-weight:600;font-size:22px;line-height:1.3;color:${INK};animation:s25-pop .3s ease-out}
.wp-inset__k{font-family:'Fjalla One',sans-serif;font-size:19px;letter-spacing:.05em;color:#5b0ecc}
.wp-inset__row{display:flex;gap:8px;margin-top:8px;align-items:center}
.wp-inset .wp-type{min-width:0;box-shadow:3px 3px 0 ${INK};padding:3px 12px 5px}
.wp-inset .wp-type b{font-size:26px}
.wp-arrow{font-family:'Bungee',sans-serif;font-size:54px;color:#ffcf33;-webkit-text-stroke:3px ${INK};paint-order:stroke fill;animation:wp-bob .6s ease-in-out infinite}
@keyframes wp-bob{50%{transform:translateY(-10px)}}
.s25[data-motion=reduced] .wp-arrow{animation:none}
`;

const SPEAK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap1 = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

export function mount(root, ctx) {
  const { kit } = ctx;
  const { keys, sfx, hud } = kit;
  const cfgIn = ctx.config || {};
  const okCfg = cfgIn.parts && cfgIn.dictionary && Array.isArray(cfgIn.levels) && cfgIn.levels.length && Array.isArray(cfgIn.levels[0].items);
  const C = okCfg ? cfgIn : FALLBACK;
  const PARTS = C.parts, DICT = C.dictionary;
  const pads = C.pads || DEFAULT_PADS;
  const cardPads = (C.cardPads || ['left', 'down', 'space']).slice(0, 3);
  const lines = Object.assign({}, DEFAULT_LINES, C.feedbackLines || {});
  const caps = Object.assign({}, DEFAULT_CAPS, C.captions || {});
  const hintsCfg = Object.assign({}, DEFAULT_HINTS, C.hints || {});
  const remixCfg = Object.assign({ saveKey: 'myWords', maxSaved: 5 }, C.remix || {});
  const levels = C.levels;
  const isRemix = ctx.mode === 'remix';
  const RM = kit.reducedMotion;
  const qTitle = (ctx.quest && ctx.quest.title) || 'The Word Works';
  const zoneOf = (p) => (own(PARTS, p) ? PARTS[p].zone : 'root');
  const meansOf = (p) => (own(PARTS, p) ? PARTS[p].means : '');
  const fmtPart = (p) => (!p ? '—' : zoneOf(p) === 'prefix' ? p + '-' : zoneOf(p) === 'suffix' ? '-' + p : p);
  const scoredOf = (lv) => (lv.items || []).filter((it) => it.type !== 'toy');
  const inventItem = levels.flatMap((l) => l.items || []).find((it) => it.type === 'invent') || FALLBACK.levels[2].items[0];
  const clueCount = levels.flatMap((l) => l.items || []).filter((it) => it.type === 'clue').length;

  // ── stage ──
  const S = createStage25d(root, kit, {
    frame: '#7a2ee8', frameDark: '#3d0a8a',
    label: 'The Word Works: a toy print shop on the Story Harbor dock at night, five type drawers, a composing stick, a big press, Quill and Static',
    rail: [
      { key: 'left', label: 'P1', color: '#ff5fa2' }, { key: 'up', label: 'P2', color: '#ff5fa2' },
      { key: 'down', label: 'R1', color: '#e0a800' }, { key: 'right', label: 'R2', color: '#e0a800' },
      { key: 'space', label: 'S', color: '#14b8c4' }, { key: 'click', label: 'PRINT', color: '#6fae2a' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'order', label: 'ORDER', value: 'TOY' }, { id: 'printed', label: 'PRINTED', value: 0 }, { id: 'streak', label: 'STREAK', value: null }],
    camera: { fov: 26, tilt: 29, target: [0, 4.7, -0.5], fit: [34.4, 18.6], sway: 0.22 },
    sky: ['#170b45', '#55209a', '#ff7ab8'], ground: '#1b3478',
  });
  const T = S.THREE;
  const style = document.createElement('style'); style.textContent = GAME_CSS; S.shell.appendChild(style);
  const railLabels = {};
  S.shell.querySelectorAll('.s25-tool').forEach((b, i) => { const k = ['left', 'up', 'down', 'right', 'space', 'click'][i]; railLabels[k] = b.querySelector('.s25-tool__label'); });

  // ── the night harbor (same district look as Mic Check) ──
  S.backdrop({ hills: ['#2a1d63', '#24396f', '#3b2478', '#1f2d5e'], trees: false, clouds: 0 });
  const stars = S.instanced(S.geo.sphere(0.22, 6), S.mat('#ffffff', { basic: true }), 60, { colors: true });
  const starPos = [];
  { const r = kit.rng('wp-stars'); for (let i = 0; i < 60; i++) starPos.push([r.range(-75, 75), r.range(18, 46), r.range(-70, -58), r.range(0.6, 1.4), r.range(0, 6)]); }
  S.sphere(3.2, { seg: 20, at: [24, 33, -64], mat: S.mat('#fff1b8', { basic: true }) });
  const houses = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffffff'), 22, { colors: true });
  const windows = S.instanced(S.geo.box(0.7, 0.8, 0.1), S.mat('#ffe27a', { basic: true }), 44);
  {
    const r = kit.rng('wp-town'); let w = 0;
    for (let i = 0; i < 22; i++) {
      const x = -44 + i * 4.1 + r.range(-0.6, 0.6), hh = r.range(2.6, 7.5), z = -27 - (i % 3) * 2.5, ww = r.range(2.4, 3.6);
      houses.set(i, x, hh / 2 - 0.4, z, ww, hh, 2.4, 0, ['#5b2a9e', '#2f5aa8', '#a3347a', '#3b2a7a', '#1f6f8b'][i % 5]);
      if (i % 2 === 0 || hh > 4.5) { windows.set(w++, x - ww * 0.22, hh * 0.62, z + 1.25); if (w < 44) windows.set(w++, x + ww * 0.22, hh * 0.35, z + 1.25); }
    }
    houses.count(22); houses.commit(); windows.count(w); windows.commit();
  }
  const LH = S.group({ at: [-22, 0, -14] });
  S.cyl(1.6, 2.1, 2.4, { color: '#ffffff', parent: LH, at: [0, 1.2, 0] });
  S.cyl(1.35, 1.6, 2.4, { color: '#e8112d', parent: LH, at: [0, 3.6, 0] });
  S.cyl(1.15, 1.35, 2.4, { color: '#ffffff', parent: LH, at: [0, 6.0, 0] });
  S.cyl(1.0, 1.15, 2.2, { color: '#e8112d', parent: LH, at: [0, 8.3, 0] });
  const lhLamp = S.sphere(1.0, { parent: LH, at: [0, 10.0, 0], mat: S.mat('#fff3a6', { basic: true }) });
  S.cone(1.4, 1.3, { color: INK, parent: LH, at: [0, 11.4, 0], seg: 8 });
  const beam = new T.Mesh(S.geo.cone(3.6, 26, 12), S.mat('#fff6c2', { basic: true, transparent: true, opacity: 0.2 }));
  const beamPivot = S.group({ parent: LH, at: [0, 10, 0] });
  beam.rotation.z = -Math.PI / 2; beam.position.x = -13; beamPivot.add(beam);
  const MOOR = [[-15, -18, '#ff5fa2'], [-4, -21, '#2ee6e6'], [5, -19, '#ffcf33'], [16, -20, '#8ec640']];
  const hulls = S.instanced(S.geo.box(3.4, 1.0, 1.4, 0.4), S.mat('#ffffff'), MOOR.length, { colors: true });
  const sails = S.instanced(S.geo.cone(1.25, 3.4, 3), S.mat('#fff3f6'), MOOR.length);
  const mastLights = S.instanced(S.geo.sphere(0.3, 8), S.mat('#ffffff', { basic: true }), MOOR.length, { colors: true });
  const ripples = S.instanced(S.geo.cyl(1, 1, 0.04, 20), S.mat('#ffffff', { basic: true, transparent: true, opacity: 0.4 }), 12, { colors: true });
  const glints = [];
  { const r = kit.rng('wp-glint'); for (let i = 0; i < 12; i++) glints.push({ x: r.range(-30, 30), z: i % 2 ? r.range(6.5, 12) : r.range(-22, -9), s: r.range(0.8, 2.2), v: r.range(0.3, 0.9), p: r.range(0, 6) }); }

  // ── the dock + the print shop ──
  S.box(33, DOCK_Y, 12.4, { r: 0.25, color: '#b9733f', at: [0, DOCK_Y / 2, -0.4] });
  S.mat2d(32.4, 11.8, (g, w, hh) => {
    g.fillStyle = '#e0a067'; g.fillRect(0, 0, w, hh);
    g.strokeStyle = '#b77840'; g.lineWidth = 6;
    for (let y = 0; y < hh; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#a5683a';
    for (let y = 23, k = 0; y < hh; y += 46, k++) for (let x = (k % 2) * 90 + 40; x < w; x += 180) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.strokeStyle = '#9a47ff'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, hh - 10);
  }, { at: [0, DOCK_Y + 0.01, -0.4], px: 36 });
  const pilings = S.instanced(S.geo.cyl(0.42, 0.42, 3.2, 10), S.mat('#7a4a2a'), 7);
  [-16.2, -10.8, -5.4, 0, 5.4, 10.8, 16.2].forEach((x, i) => pilings.set(i, x, 0.6, 5.7, 1, 1, 1));
  pilings.count(7); pilings.commit();
  // back wall: a low shop wall, so the harbor shows over it
  S.box(34, 5.4, 0.8, { r: 0.2, color: '#3b2478', at: [0, DOCK_Y + 2.7, WALL_Z] });
  S.box(34.6, 0.45, 1.2, { r: 0.12, color: '#ffcf33', at: [0, DOCK_Y + 5.5, WALL_Z] });
  // type cases on the wall (frames + a grid of colored type, two instanced draws)
  const CASES = [-14.2, -10.2, 14.8];
  const caseIns = S.instanced(S.geo.box(3.6, 2.6, 0.5, 0.12), S.mat('#a0663d'), CASES.length);
  const typeIns = S.instanced(S.geo.box(0.46, 0.46, 0.3), S.mat('#ffffff'), CASES.length * 15, { colors: true });
  { let n = 0; CASES.forEach((x, c) => { caseIns.set(c, x, DOCK_Y + 3.2, WALL_Z + 0.55); for (let r = 0; r < 3; r++) for (let q = 0; q < 5; q++) typeIns.set(n++, x - 1.3 + q * 0.65, DOCK_Y + 2.45 + r * 0.72, WALL_Z + 0.8, 1, 1, 1, 0, S.colors[(n * 7 + r) % 6]); });
    caseIns.count(CASES.length); caseIns.commit(); typeIns.count(n); typeIns.commit(); }
  // string lights over the shop
  S.cyl(0.22, 0.26, 10.5, { color: INK, at: [-16.6, 5.2, 1.2] });
  S.cyl(0.22, 0.26, 10.5, { color: INK, at: [16.6, 5.2, 1.2] });
  const strBulbs = S.instanced(S.geo.sphere(0.26, 8), S.mat('#ffffff', { basic: true }), 70, { colors: true });
  const strings = [[[-16.6, 10.3, 1.2], [16.6, 10.3, 1.2], 2.4, 34], [[-16.6, 10.0, 1.2], [-26, 6, -6], 1.2, 12], [[16.6, 10.0, 1.2], [26, 6, -6], 1.2, 12]];

  // the desk + five drawers (type trays) across the front, one per pad
  S.box(31.4, DESK_TOP - DOCK_Y, 3.4, { r: 0.25, color: '#9a47ff', at: [0, (DESK_TOP + DOCK_Y) / 2, DESK_Z] });
  S.box(31.6, 0.18, 0.28, { color: '#8ec640', at: [0, DESK_TOP - 0.09, DESK_Z + 1.72] });
  const trayOut = S.instanced(S.geo.box(3.4, 0.8, 2.4, 0.12), S.mat('#7a4a2a'), 5);
  const trayIn = S.instanced(S.geo.box(3.0, 0.84, 2.0), S.mat('#3f2414'), 5);
  const trayStrip = S.instanced(S.geo.box(3.3, 0.28, 0.12), S.mat('#ffffff'), 5, { colors: true });
  PAD_KEYS.forEach((k, i) => {
    trayOut.set(i, DX[k], DESK_TOP + 0.4, DESK_Z, 1); trayIn.set(i, DX[k], DESK_TOP + 0.43, DESK_Z, 1);
    trayStrip.set(i, DX[k], DESK_TOP + 0.25, DESK_Z + 1.22, 1, 1, 1, 0, ZCOL[(padInfo(k, pads) || {}).zone || 'root']);
  });
  trayOut.count(5); trayIn.count(5); trayStrip.count(5); trayOut.commit(); trayIn.commit(); trayStrip.commit();

  // the composing-stick table (center) and the stick
  S.box(13.4, 0.4, 2.6, { r: 0.12, color: '#8a5a34', at: [STICK.x, STICK.y - 0.55, STICK.z] });
  const legs = S.instanced(S.geo.box(0.4, 1, 0.4), S.mat('#5a3a20'), 4);
  [[-6.2, -0.9], [6.2, -0.9], [-6.2, 0.9], [6.2, 0.9]].forEach(([dx, dz], i) => { const hgt = STICK.y - 0.75 - DOCK_Y; legs.set(i, STICK.x + dx, DOCK_Y + hgt / 2, STICK.z + dz, 1, hgt, 1); });
  legs.count(4); legs.commit();
  S.box(12.4, 0.32, 1.7, { r: 0.08, color: '#c9ced9', at: [STICK.x, STICK.y - 0.2, STICK.z] });
  S.box(12.4, 0.95, 0.24, { color: '#8f96a8', at: [STICK.x, STICK.y + 0.1, STICK.z - 0.85] });
  S.box(0.3, 0.95, 1.7, { color: '#8f96a8', at: [STICK.x - 6.2, STICK.y + 0.1, STICK.z] });
  S.box(2.2, 0.24, 1.0, { color: '#8f96a8', at: [(STICK.x + 6.2 + PX - 3.1) / 2, STICK.y - 0.3, (STICK.z + PZ) / 2 + 0.3] }).rotation.y = -0.3;

  // THE PRESS (center right): red base, two columns, purple crossbar, a yellow platen that slams, a lime lever
  const PRESS = S.group({ at: [PX, DOCK_Y, PZ] });
  S.box(6.2, 1.9, 4.2, { r: 0.35, color: '#e8112d', parent: PRESS, at: [0, 0.95, 0] });
  S.box(6.8, 0.45, 4.6, { r: 0.12, color: '#3a3550', parent: PRESS, at: [0, 2.1, 0] });
  S.box(0.9, 4.4, 1.0, { r: 0.2, color: '#e8112d', parent: PRESS, at: [-2.75, 4.3, -0.6] });
  S.box(0.9, 4.4, 1.0, { r: 0.2, color: '#e8112d', parent: PRESS, at: [2.75, 4.3, -0.6] });
  S.box(6.9, 1.4, 1.6, { r: 0.35, color: '#9a47ff', parent: PRESS, at: [0, 6.9, -0.6] });
  S.box(2.2, 0.5, 0.2, { color: '#ffcf33', parent: PRESS, at: [0, 6.9, 0.25] });
  const screw = S.cyl(0.32, 0.32, 1, { color: '#c9ced9', parent: PRESS, at: [0, 5.6, -0.3], seg: 10 });
  const platen = S.box(4.8, 0.85, 3.0, { r: 0.18, color: '#ffcf33', parent: PRESS, at: [0, 4.6, -0.1] });
  const rollers = S.instanced(S.geo.cyl(0.36, 0.36, 4.0, 12), S.mat('#2a2340'), 2, {});
  const leverPivot = S.group({ parent: PRESS, at: [3.4, 4.2, 0.2] });
  S.cyl(0.18, 0.18, 3.6, { color: '#c9ced9', parent: leverPivot, at: [0, 1.7, 0], seg: 8 });
  const leverBall = S.sphere(0.78, { parent: leverPivot, at: [0, 3.6, 0], seg: 16, mat: S.mat('#8ec640', { emissive: '#1f3a00' }) });
  S.cyl(0.55, 0.55, 0.5, { color: INK, parent: PRESS, at: [3.4, 4.2, 0.2], seg: 12 }).rotation.z = Math.PI / 2;
  const wheel = S.group({ parent: PRESS, at: [-3.55, 3.2, 0.4] });
  S.cyl(1.7, 1.7, 0.3, { color: '#ff5fa2', parent: wheel, seg: 20 }).rotation.z = Math.PI / 2;
  for (let k = 0; k < 3; k++) S.box(0.36, 3.1, 0.24, { color: INK, parent: wheel, at: [-0.2, 0, 0] }).rotation.x = (k * Math.PI) / 3;
  S.sphere(0.4, { color: '#ffcf33', parent: wheel, at: [-0.3, 0, 0] });
  const sheet3d = S.box(3.2, 0.08, 2.2, { color: '#fffdf6', parent: PRESS, at: [0, 2.4, 0.6] });
  sheet3d.visible = false;
  const printOpts = { cls: 'wp-print', html: true, anchor: 'left', offset: [0, 0] };
  const printPill = S.pin('<span class="s25-key">CLICK</span>PRINT', () => new T.Vector3(PX + 4.3, DOCK_Y + 5.4, PZ + 0.2), printOpts);
  const PR = { plat: 0, lev: 0, sheet: 0, wheelV: 0.4, wheelA: 0, squash: 0, sv: 0 };

  // characters
  const quill = S.sprite({ cast: 'quill', mood: 'happy', height: 4.8, at: [QX, DOCK_Y, QZ] });
  const stat = S.sprite({ cast: 'static', mood: 'happy', height: 2.8, at: STAT_HOME.slice() });
  S.blob(quill.obj, { r: 1.5 }); S.blob(stat.obj, { r: 0.9 });
  stat.obj.userData.floor = DESK_TOP;
  const cape = S.box(2.3, 1.25, 0.06, { color: '#fffdf6', at: [0, 0, 0] });
  cape.visible = false;
  const capePin = S.pin('NOT A WORD YET', () => new T.Vector3(stat.obj.position.x, stat.obj.position.y + 2.5, stat.obj.position.z + 0.3), { cls: 'wp-cape', anchor: 'bottom' }); capePin.show(false);
  const tagPin = S.pin('STATIC', () => new T.Vector3(stat.obj.position.x, stat.obj.position.y + 0.55, stat.obj.position.z + 0.4), { cls: 'wp-tag', anchor: 'center' }); tagPin.show(false);
  const testMic = S.group({ at: [QX - 2.4, DOCK_Y, QZ + 0.8] });
  S.cyl(0.7, 0.8, 0.22, { color: INK, parent: testMic, at: [0, 0.11, 0], seg: 12 });
  S.cyl(0.1, 0.1, 2.6, { color: '#5f5f6b', parent: testMic, at: [0, 1.4, 0], seg: 8 });
  S.sphere(0.62, { color: '#c9ced9', parent: testMic, at: [0, 3.0, 0], seg: 14 });
  testMic.visible = false;

  // type pieces: chunky wooden blocks in zone colors (one instanced draw for every piece in the shop)
  const pieceIns = S.instanced(S.geo.box(2.6, 0.9, 1.3, 0.24), S.mat('#ffffff'), 12, { colors: true });
  const nickIns = S.instanced(S.geo.box(0.5, 0.22, 1.36), S.mat('#6b4a2a'), 12);
  const mkRec = () => ({ part: '', zone: 'root', x: 0, y: -5, z: 0, f: null, show: false, sq: 0, sv: 0, w: 1, key: null, onLand: null, busy: false });
  const drawerRec = {}; PAD_KEYS.forEach((k) => { drawerRec[k] = Object.assign(mkRec(), { key: k, x: DX[k], y: DESK_TOP + 0.9, z: DESK_Z }); });
  const pool = [mkRec(), mkRec(), mkRec(), mkRec(), mkRec(), mkRec()];
  const drawerPos = (k) => [DX[k], DESK_TOP + 0.9, DESK_Z];
  const slotPos = (i, n = 3) => [STICK.x + (i - (n - 1) / 2) * SLOT_DX, STICK.y + 0.42, STICK.z];
  function fly(rec, to, ms = 300, arc = 2.2) { rec.f = { x0: rec.x, y0: rec.y, z0: rec.z, x1: to[0], y1: to[1], z1: to[2], t: 0, ms: RM ? 1 : ms, arc: RM ? 0 : arc }; }
  function freeRec() { const r = pool.find((p) => !p.busy) || pool[0]; Object.assign(r, mkRec(), { busy: true }); return r; }

  // ── DOM: drawer pills, keycaps, zone labels, stick slots, order card, bubbles ──
  const typeEl = {}, typePin = {};
  PAD_KEYS.forEach((k) => {
    const el = document.createElement('div'); el.className = 'wp-type';
    el.innerHTML = '<b></b><i></i>';
    typeEl[k] = el;
    typePin[k] = S.pin(el, [DX[k], DESK_TOP + 1.25, DESK_Z + 0.35], { anchor: 'bottom' });
    S.pin(`${S.keycap(k)}`, [DX[k], DESK_TOP + 0.25, DESK_Z + 1.35], { cls: 'wp-pkey', anchor: 'top' });
  });
  const zoneX = (z) => { const ks = PAD_KEYS.filter((k) => (padInfo(k, pads) || {}).zone === z); return ks.reduce((s, k) => s + DX[k], 0) / Math.max(1, ks.length); };
  for (const z of ['prefix', 'root', 'suffix']) S.pin(`<i style="background:${ZCOL[z]}"></i>${z.toUpperCase()}`, [zoneX(z), DESK_TOP - 0.6, DESK_Z + 1.75], { cls: `wp-zone is-${z}`, html: true, anchor: 'top' });
  const slotEl = [], slotPin = [];
  for (let i = 0; i < 3; i++) { const el = document.createElement('div'); el.className = 'wp-slot'; slotEl.push(el); slotPin.push(S.pin(el, slotPos(i).map((v, j) => (j === 1 ? v + 0.55 : v)), { anchor: 'center' })); }
  const orderEl = document.createElement('div'); orderEl.className = 'wp-order is-hide';
  orderEl.innerHTML = `<div class="wp-order__k"></div><div class="wp-order__row"><div class="wp-order__t"></div><button type="button" class="wp-say" aria-label="Read the order out loud">${SPEAK_SVG}</button></div><div class="wp-model"></div>`;
  S.view.appendChild(orderEl);
  const orderK = orderEl.querySelector('.wp-order__k'), orderT = orderEl.querySelector('.wp-order__t'), modelEl = orderEl.querySelector('.wp-model');
  orderEl.querySelector('.wp-say').addEventListener('click', () => { speak(orderT.textContent); kit.focus && kit.focus(); });
  let passEl = null;
  const qb = document.createElement('div'); qb.className = 's25-bubble wp-bubble-q';
  qb.innerHTML = '<span class="s25-bubble__who">QUILL</span><span class="wp-say-t"></span>';
  const qSay = qb.querySelector('.wp-say-t');
  S.view.appendChild(qb);
  const qPin = { shown: false, show(on) { qPin.shown = !!on; qb.classList.toggle('is-hide', !on); } };
  qPin.show(false);
  const sb = document.createElement('div'); sb.className = 's25-bubble wp-bubble-s';
  sb.innerHTML = '<span class="s25-bubble__who">STATIC</span><span class="wp-say-t"></span>';
  const sSay = sb.querySelector('.wp-say-t');
  const sPin = S.pin(sb, () => new T.Vector3(stat.obj.position.x + 0.8, stat.obj.position.y + 2.6, stat.obj.position.z), { anchor: 'bottom-left' }); sPin.show(false);
  const arrowPin = S.pin('↓', [0, 0, 0], { cls: 'wp-arrow', anchor: 'bottom' }); arrowPin.show(false);

  // ── game state ──
  const G = {
    phase: 'boot', li: 0, k: 0, item: null, drawers: {}, inv: {}, stick: [], stickPads: [], sv: [], pulls: 0, offPulls: 0,
    firstPulls: 0, cluesNoHint: 0, printed: 0, streak: 0, results: {}, rung: 0, rungAt: -99, idle: 0, itemHints: 0, busy: false, queue: [],
    sheet: null, sheetKind: null, sheetAt: 0, cards: null, toyT: 0, toyPulls: 0, toyDone: false, completed: false, invention: null,
    nameTag: false, twistN: 0, capeT: 0, statIdle: 3, statBusy: false, moodT: 0, mouthT: 0, inset: null, remix: null, script: 0, clueTries: 0,
    botOff: {}, botMeaning: {}, coverIdx: -1, glowKeys: null,
  };
  try { G.nameTag = !!ctx.store.get('staticNameTag', false); } catch (_) { G.nameTag = false; }
  let run = 0, alive = true;

  function say(text, mood, hold) {
    qSay.textContent = text || '';
    qPin.show(!!text);
    qb.classList.remove('is-new'); void qb.offsetWidth; qb.classList.add('is-new');
    if (mood) setMood(mood, hold || 2.4);
    if (text) hud.describe(text);
    const my = (G.qN = (G.qN || 0) + 1);
    if (text && hold) kit.after(hold * 1000, () => { if (G.qN === my) qPin.show(false); });
  }
  function setMood(m, hold = 2.4) { quill.setMood(m); G.moodT = hold; }
  function staticSay(text, ms = 3500) {
    sSay.textContent = text || ''; sPin.show(!!text);
    if (text) { const my = (G.sN = (G.sN || 0) + 1); kit.after(ms, () => { if (G.sN === my) sPin.show(false); }); }
  }
  function speak(text) { try { sfx.say(String(text || ''), { rate: 0.85 }); } catch (_) { /* no speech */ } }
  const sayBtn = (label) => `<button type="button" class="wp-say" aria-label="${esc(label)}">${SPEAK_SVG}</button>`;
  function wireSay(el, text) { const b = el.querySelector('.wp-say'); if (b) b.addEventListener('click', () => { speak(text); kit.focus && kit.focus(); }); }

  // ── sounds (quiet; the loudest thing in the room should be children reading) ──
  const ZNOTE = { prefix: 79, root: 72, suffix: 64, tag: 67 };
  function clack(zone) { sfx.note(ZNOTE[zone] || 72, 0.07, 'square', 0.06); sfx.noise(0.03, { filter: 3600, gain: 0.08 }); hud.caption(caps.type, 700); }
  function tickBack() { sfx.note(84, 0.04, 'triangle', 0.08); sfx.note(76, 0.05, 'triangle', 0.07, 0.05); hud.caption(caps.takeBack, 600); }
  function rattle() { for (let i = 0; i < 4; i++) sfx.noise(0.03, { filter: 2400 + i * 400, gain: 0.05, delay: i * 0.06 }); hud.caption(caps.drawers, 800); }
  function thunk() { sfx.drum('kick', 0.5); sfx.noise(0.09, { filter: 700, gain: 0.12 }); sfx.note(40, 0.18, 'square', 0.04); hud.caption(caps.print, 900); }
  function fwip() { sfx.sweep(2400, 500, 0.16, 'sine', 0.05); sfx.noise(0.12, { filter: { freq: 4000, to: 800 }, gain: 0.05 }); hud.caption(caps.notYet, 900); }
  function dingding() { sfx.note(84, 0.12, 'triangle', 0.12); sfx.note(88, 0.16, 'triangle', 0.12, 0.13); hud.caption(caps.realWrong, 1000); }
  function stampSnd() { sfx.drum('kick', 0.35); sfx.noise(0.05, { filter: 1200, gain: 0.1 }); hud.caption(caps.stamp, 700); }
  function crackle() { for (let i = 0; i < 6; i++) sfx.noise(0.03, { filter: 5000, gain: 0.04, delay: i * 0.05 }); hud.caption('kssh: Static crackles', 800); }
  function horn() { sfx.note(38, 0.5, 'sawtooth', 0.05); sfx.note(45, 0.5, 'triangle', 0.06); hud.caption('a boat horn toots', 900); }

  // ── drawers, stick ──
  const isInvent = () => G.phase === 'invent' || G.phase === 'remixInvent';
  function renderDrawers() {
    const showMean = true;
    PAD_KEYS.forEach((k) => {
      const p = G.drawers[k] || '';
      const el = typeEl[k];
      const z = p ? zoneOf(p) : (padInfo(k, pads) || {}).zone;
      el.className = `wp-type is-${z}${p ? '' : ' is-empty'}${G.stickPads.includes(k) ? ' is-out' : ''}${G.glowKeys && G.glowKeys.includes(k) ? ' is-glow' : ''}`;
      el.querySelector('b').textContent = fmtPart(p);
      el.querySelector('i').textContent = p && showMean ? meansOf(p) : isInvent() ? 'touch to flip' : '';
      el.querySelector('i').style.display = el.querySelector('i').textContent ? '' : 'none';
      typePin[k].show(!G.cards);
      const r = drawerRec[k];
      r.part = p; r.zone = zoneOf(p); r.show = !!p && !G.stickPads.includes(k) && !G.cards;
      if (railLabels[k]) railLabels[k].textContent = G.cards ? 'CARD' : p ? p.toUpperCase() : '—';
    });
    if (railLabels.click) railLabels.click.textContent = 'PRINT';
  }
  function renderStick() {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const p = G.stick[i];
      const el = slotEl[i];
      if (G.tagMode) { el.className = i === 1 ? 'wp-slot is-full is-tag' : 'wp-slot'; el.textContent = i === 1 ? 'STATIC' : ''; slotPin[i].show(i === 1); continue; }
      slotPin[i].show(!(G.cards && G.cards.kind === 'clue') && G.phase !== 'clue');
      el.className = 'wp-slot' + (p ? ` is-full is-${zoneOf(p)}` : '');
      el.textContent = p || '';
    }
  }
  function setDrawers(item, quiet) {
    G.drawers = {}; G.inv = {};
    PAD_KEYS.forEach((k) => { G.drawers[k] = item && item.type !== 'invent' && !item.cycle ? drawerAt(item, k, 0, pads) : ''; G.inv[k] = 0; });
    for (const k of PAD_KEYS) { const r = drawerRec[k]; r.x = DX[k]; r.z = DESK_Z; r.y = DESK_TOP + 0.9 + (quiet || RM ? 0 : 1.6 + Math.random()); r.f = null; if (!quiet && !RM) fly(r, drawerPos(k), 380, 0.3); }
    if (!quiet) rattle();
    renderDrawers();
  }
  function clearStick(home = true) {
    for (const rec of G.sv) {
      const k = rec.key;
      if (home && k && G.drawers[k]) { fly(rec, drawerPos(k), 340, 2); rec.onLand = () => { rec.show = false; rec.busy = false; drawerRec[k].sq = 0.3; }; }
      else { rec.show = false; rec.busy = false; }
    }
    G.sv = []; G.stick = []; G.stickPads = [];
    renderStick(); renderDrawers();
  }
  function relayStick() { G.sv.forEach((rec, i) => fly(rec, slotPos(i), 220, 0.5)); }

  // ── the order card / the passage panel ──
  function showOrder(kicker, html, plain) {
    if (passEl) { passEl.remove(); passEl = null; }
    orderEl.classList.remove('is-hide');
    orderK.textContent = kicker; orderT.innerHTML = html; orderT.dataset.plain = plain || orderT.textContent; modelEl.innerHTML = '';
  }
  function hideOrder() { orderEl.classList.add('is-hide'); }
  function orderHtml(text, item) {
    let h = esc(text);
    if (item && (item.answer || []).some((p) => zoneOf(p) === 'suffix')) h = h.replace(/\b(a (?:person|machine|thing) (?:who|that))\b/i, '<u>$1</u>');
    return h;
  }
  function showModel(stick, kind) {
    const ms = partMeanings(stick, PARTS);
    const target = G.item && G.item.answer ? partMeanings(G.item.answer, PARTS) : null;
    if (!ms.length) { modelEl.innerHTML = ''; return; }
    const lab = kind === 'outOfOrder' ? 'Your pieces, in your order:' : 'Your pieces say:';
    modelEl.innerHTML = `${lab} ${ms.map((m) => `<b>${esc(m)}</b>`).join(' + ')}`;
    if (target && G.item.guided) modelEl.innerHTML += ` &nbsp;·&nbsp; The order needs: ${target.map((m) => `<b>${esc(m)}</b>`).join(' + ')}`;
  }
  /** The passage panel (levels 4–5): the paragraph with the item's sentence lit and its word glowing. */
  function showPassage(item, ask) {
    hideOrder();
    if (passEl) passEl.remove();
    const P = C.passage || { title: 'How a Voice Travels', paragraphs: [item.sentence || (item.chunks || []).join(' ')] };
    const hint = item.sentence || (item.chunks || []).join(' ');
    const at = findSentence(P, item.word, hint) || { pi: 0, si: 0 };
    const ss = splitSentences(P.paragraphs[at.pi]);
    const re = new RegExp(`\\b(${item.word})\\b`, 'i');
    // the item's sentence with one sentence of context on each side (the rest of the paragraph stays on paper)
    const lo = Math.max(0, at.si - 1), hi = Math.min(ss.length - 1, at.si + 1);
    const html = (lo > 0 ? '… ' : '') + ss.slice(lo, hi + 1).map((s, j) => (lo + j === at.si ? `<span class="wp-cur">${esc(s).replace(re, '<span class="wp-word">$1</span>')}</span>` : esc(s))).join(' ') + (hi < ss.length - 1 ? ' …' : '');
    passEl = document.createElement('div'); passEl.className = 'wp-pass';
    passEl.innerHTML = `<div class="wp-pass__k">${esc((P.title || 'THE PASSAGE').toUpperCase())}</div><div class="wp-pass__head"><div class="wp-pass__ask">${ask}</div>${sayBtn('Read the sentence out loud')}</div><p class="wp-pass__p">${html}</p>`;
    S.view.appendChild(passEl);
    wireSay(passEl, ss[at.si]);
    G.pass = { cur: passEl.querySelector('.wp-cur'), word: passEl.querySelector('.wp-word'), text: ss[at.si] };
  }
  function showFriendWord(word) {
    hideOrder();
    if (passEl) passEl.remove();
    passEl = document.createElement('div'); passEl.className = 'wp-pass';
    passEl.innerHTML = `<div class="wp-pass__k">A FRIEND'S WORD</div><div class="wp-pass__head"><div class="wp-pass__ask">Chop it: touch its parts in reading order, then PRINT.</div>${sayBtn('Read the word out loud')}</div><p class="wp-pass__p"><span class="wp-cur">Your friend invented: <span class="wp-word is-hidden">${esc(word.toUpperCase())}</span></span></p>`;
    S.view.appendChild(passEl);
    wireSay(passEl, word);
    G.pass = { cur: passEl.querySelector('.wp-cur'), word: passEl.querySelector('.wp-word'), text: word };
  }
  function hidePassage() { if (passEl) { passEl.remove(); passEl = null; } G.pass = null; }

  // ── meaning cards / clue chunks over LEFT, DOWN, SPACE ──
  function showCards(texts, o = {}) {
    hideCards();
    G.cards = { els: [], pins: [], tried: new Set(), texts, answer: o.answer, kind: o.kind || 'meaning' };
    renderDrawers();
    texts.forEach((t, i) => {
      const k = cardPads[i];
      if (!k) return;
      const el = document.createElement('div'); el.className = 'wp-card is-in';
      el.style.animationDelay = `${i * 0.08}s`;
      const body = o.html ? o.html(t, i) : esc(t);
      el.innerHTML = `<span class="wp-pkey">${S.keycap(k)}</span><div class="wp-card__t">${body}</div>${sayBtn('Read this card out loud')}`;
      wireSay(el, t);
      G.cards.els.push(el);
      const cx = k === 'left' ? (DX.left + DX.up) / 2 - 0.4 : k === 'up' ? DX.up + 1 : DX[k];
      G.cards.pins.push(S.pin(el, [cx, DESK_TOP + 2.3, DESK_Z + 0.35], { anchor: 'top' }));
      G.cards.cx = (G.cards.cx || []).concat(cx);
    });
    for (const k of PAD_KEYS) S.rail.off(k, !cardPads.slice(0, texts.length).includes(k));
    renderDrawers(); renderStick();
  }
  function hideCards() {
    if (!G.cards) return;
    for (const p of G.cards.pins) p.remove();
    G.cards = null;
    for (const k of PAD_KEYS) S.rail.off(k, false);
    renderDrawers(); renderStick();
  }

  // ── sheets ──
  function pressScreen() { const p = S.project([PX, DOCK_Y + 2.6, PZ + 1.2]); return { x: p.x - S.view.clientWidth / 2, y: p.y - S.view.clientHeight / 2 }; }
  function partsRow(stick, faded) {
    return `<div class="wp-parts">${stick.map((p, i) => `${i ? '<span class="wp-plus">+</span>' : ''}<span class="wp-pt${faded ? ' is-faded' : ''}" style="--zc:${ZCOL[zoneOf(p)]}"><b>${esc(p)}</b><i>${esc(meansOf(p))}</i></span>`).join('')}</div>`;
  }
  function openSheet(kind, inner, o = {}) {
    closeSheet();
    const el = document.createElement('div'); el.className = 'wp-sheet' + (o.mini ? ' is-mini' : '');
    const ps = pressScreen(); el.style.setProperty('--fx', ps.x + 'px'); el.style.setProperty('--fy', ps.y + 'px');
    el.innerHTML = inner;
    S.view.appendChild(el);
    G.sheet = el; G.sheetKind = kind; G.sheetAt = kit.time; G.sheetDismiss = !!o.dismiss;
    return el;
  }
  function closeSheet() { if (G.sheet) { G.sheet.remove(); G.sheet = null; G.sheetKind = null; G.sheetDismiss = false; } }
  function sheetHtmlMatch(word, stick) {
    const d = DICT[word] || {};
    const sent = esc(d.sentence || '').replace(new RegExp(`\\b(${word})\\b`, 'i'), '<mark>$1</mark>');
    return `<div class="wp-sheet__k">PRINTED!</div><div class="wp-sheet__word">${esc(word)}</div>${partsRow(stick)}` +
      `<div class="wp-sheet__sent">${sent}</div><div class="wp-sheet__foot">${sayBtn('Read the sentence out loud')}<span>Read it out loud. Then <span class="s25-key">CLICK</span> for the next order.</span></div>`;
  }
  function gagCanvas(el, word, stick) {
    const cv = el.querySelector('canvas.wp-gag'); if (!cv) return;
    cv.width = 380; cv.height = 284;
    try { drawGag(cv.getContext('2d'), cv.width, cv.height, stick, PARTS); } catch (_) { /* a picture is a bonus */ }
  }

  // ── flow ──
  function start() {
    const my = ++run;
    hud.level(0, 0);
    if (G.nameTag) tagPin.show(true);
    if (isRemix) return remixStart(my);
    const L0 = Math.max(0, Math.min(levels.length - 1, (ctx.level || 1) - 1));
    G.li = L0;
    const first = levels[0].items[0];
    if (L0 === 0 && first && first.type === 'toy' && !G.toyDone) { G.k = 0; return toyStart(my); }
    levelStart(my);
  }
  async function levelStart(my, lead) {
    const lv = levels[G.li];
    hud.level(G.li + 1, levels.length);
    hud.title(`${qTitle} · ${levelName(G.li)}`);
    G.phase = 'card'; G.results[G.li] = { first: 0, total: 0, clueFirst: 0, clues: 0 };
    hideHelp(); say('', null); closeSheet(); hideCards(); hidePassage(); clearStick(false);
    const q = questLevel(G.li);
    await S.card({ kind: 'levelIntro', kicker: `LEVEL ${G.li + 1} OF ${levels.length}`, title: q.name || lv.name || 'Word Press', lines: [...(lead || []), lv.newIdea || '', q.goal ? { text: q.goal, small: true } : null],
      keys: [{ key: 'space', label: lead ? "LET'S PRINT" : 'PLAY', primary: true }] });
    if (my !== run) return;
    G.k = 0;
    while (G.k < lv.items.length && lv.items[G.k].type === 'toy' && G.toyDone) G.k++;
    itemStart(my);
  }
  const questLevel = (li) => (ctx.quest && ctx.quest.play && ctx.quest.play.levels && ctx.quest.play.levels[li]) || {};
  const levelName = (li) => questLevel(li).name || levels[li].name || `Level ${li + 1}`;
  function itemStart(my) {
    const lv = levels[G.li];
    const item = lv.items[G.k];
    if (!item) return levelDone(my);
    G.item = item; G.pulls = 0; G.offPulls = 0; G.rung = 0; G.rungAt = -99; G.idle = 0; G.itemHints = 0; G.clueTries = 0; G.script = 0; G.coverIdx = -1; G.glowKeys = null; G.nopes = 0;
    G.tagMode = false;
    hideHelp(); closeSheet(); hideCards(); clearStick(false); testMic.visible = false;
    const sc = scoredOf(lv), idx = sc.indexOf(item);
    S.hud.set('order', idx >= 0 ? `${idx + 1}/${sc.length}` : 'TOY');
    switch (item.type) {
      case 'toy': return toyStart(my);
      case 'order': return orderStart(my);
      case 'chop': return chopStart(my);
      case 'clue': return clueStart(my);
      case 'nameTag': return nameTagStart(my);
      case 'invent': return inventStart(my);
      default: G.k++; return itemStart(my);
    }
  }
  function nextItem(my) { G.k++; itemStart(my); }

  // TOY FIRST: free play, every pull prints something
  function toyStart(my) {
    const item = levels[0].items[0];
    G.item = item; G.phase = 'toy'; G.toyT = 0; G.toyPulls = 0;
    hud.title(`${qTitle} · toy press`);
    S.hud.set('order', 'TOY');
    showOrder('TOY PRESS', 'Touch any type. Pull <b>PRINT</b>. See what comes out!', 'Touch any type. Pull PRINT. See what comes out!');
    setDrawers(item);
    renderStick();
    // playtest 2: the order panel already says "Touch any type. Pull PRINT." — Quill adds, never repeats
    say('Any type you like! Silly words are welcome here.', 'happy');
    printPill.inner.classList.add('is-glow');
    void my;
  }
  async function endToy() {
    const my = run;
    G.phase = 'card'; G.toyDone = true; closeSheet(); clearStick(); printPill.inner.classList.remove('is-glow');
    // playtest 2: one card, not two back to back ("Orders are coming in!" is merged into the Level 1 card)
    if (my !== run) return;
    G.li = 0; levelStart(my, ['Orders are coming in! Each order asks for a meaning.', 'Touch the parts in reading order. Then PRINT.']);
  }

  // ORDER: build the word the meaning asks for
  function orderStart(my) {
    const item = G.item;
    G.phase = 'build';
    showOrder(item.guided ? 'FIRST ORDER' : `ORDER ${orderNo()}`, orderHtml(item.order, item), item.order);
    setDrawers(item);
    renderStick();
    twist(item);
    if (item.guided && item.script) { G.script = 0; guidedStep(); }
    else say(G.k <= 1 && G.li === 1 ? 'Read the order. Which pieces say that? Touch them in reading order.' : '', G.k <= 1 ? 'happy' : null);
    void my;
  }
  const orderNo = () => { const sc = scoredOf(levels[G.li]); return `${sc.indexOf(G.item) + 1}/${sc.length}`; };
  function guidedStep() {
    const item = G.item, st = item.script[G.script];
    if (!st) return;
    say(st.say, 'happy');
    const key = st.wait === 'print' ? 'click' : PAD_KEYS.find((k) => G.drawers[k] === st.wait);
    G.glowKeys = key && key !== 'click' ? [key] : [];
    for (const k of PAD_KEYS) S.rail.glow(k, k === key);
    S.rail.glow('click', key === 'click');
    printPill.inner.classList.toggle('is-glow', key === 'click');
    renderDrawers();
  }

  // A wrong press in a guided order still answers (playtest 2): boing + wobble, "Not yet!" + the step's own
  // line pointing at the right type, and after 2 misses the first hint rung (the meaning lights up).
  function notYetPress(key, st) {
    const want = st.wait === 'print' ? 'click' : PAD_KEYS.find((k) => G.drawers[k] === st.wait);
    S.notYet(key, { right: want });
    if (want && typeEl[want]) { typeEl[want].classList.remove('is-hop'); void typeEl[want].offsetWidth; typeEl[want].classList.add('is-hop'); }
    say(`Not yet! ${st.say || ''}`.trim(), 'puzzled');
    G.nopes = (G.nopes || 0) + 1;
    if (G.nopes >= 2 && G.rung < 1) { G.rung = 1; G.rungAt = kit.time; G.itemHints++; hintPoint(); }
  }
  function onPad(key) {
    G.idle = 0;
    const part = G.drawers[key];
    if (!part) { sfx.tick(); typeEl[key].classList.remove('is-shake'); void typeEl[key].offsetWidth; typeEl[key].classList.add('is-shake'); return; }
    const item = G.item || {};
    const at = G.stickPads.indexOf(key);
    if (item.guided && item.script) {
      const st = item.script[G.script] || {};
      if (at >= 0 || st.wait !== part) {
        typeEl[key].classList.remove('is-shake'); void typeEl[key].offsetWidth; typeEl[key].classList.add('is-shake');
        notYetPress(key, st);
        return;
      }
    }
    if (at >= 0) {
      const rec = G.sv[at];
      G.sv.splice(at, 1); G.stick.splice(at, 1); G.stickPads.splice(at, 1);
      fly(rec, drawerPos(key), 260, 1.4); rec.onLand = () => { rec.show = false; rec.busy = false; drawerRec[key].sq = 0.35; };
      relayStick(); tickBack();
      renderStick(); renderDrawers();
      return;
    }
    if (G.stick.length >= 3) {
      say(lines.stickFull, 'puzzled', 3); sfx.tick();
      slotEl.forEach((el) => { el.classList.remove('is-faded'); });
      peekStick();
      return;
    }
    const rec = freeRec();
    const dr = drawerRec[key];
    Object.assign(rec, { part, zone: zoneOf(part), key, x: dr.x, y: dr.y, z: dr.z, show: true, w: 1 });
    G.sv.push(rec); G.stick.push(part); G.stickPads.push(key);
    fly(rec, slotPos(G.sv.length - 1), 320, 2.4);
    rec.onLand = () => { rec.sq = 0.45; clack(rec.zone); if (!RM) S.burst(new T.Vector3(rec.x, rec.y + 0.4, rec.z + 0.4), { count: 6, up: 3, speed: 2.5, size: 0.6, colors: [ZCOL[rec.zone], '#ffffff'] }); };
    sfx.note((ZNOTE[zoneOf(part)] || 72) - 12, 0.04, 'triangle', 0.05);
    typeEl[key].classList.remove('is-hop'); void typeEl[key].offsetWidth; typeEl[key].classList.add('is-hop');
    if (G.statPeek == null && Math.random() < 0.25) peekStick();
    renderStick(); renderDrawers();
    if (item.guided && item.script) { G.script++; guidedStep(); }
  }

  // PRINT: the press thunks, then a sheet
  async function pressAnim() {
    thunk();
    PR.wheelV = 9;
    await kit.tween(PR, { lev: 1 }, 130, 'in');
    await kit.tween(PR, { plat: 1 }, 140, 'in');
    S.bump(3); S.hitPause(70); PR.sv -= 8;
    if (!RM) S.burst(new T.Vector3(PX, DOCK_Y + 2.6, PZ + 1.6), { count: 14, up: 4, speed: 4, size: 0.7, colors: ['#1f1a2e', '#5b0ecc', '#ff5fa2'] });
    quill.squash(0.3); stat.squash(0.3);
    await kit.after(120);
    kit.tween(PR, { plat: 0 }, 260, 'out'); kit.tween(PR, { lev: 0 }, 300, 'out');
    sheet3d.visible = true; PR.sheet = 0;
    await kit.tween(PR, { sheet: 1 }, RM ? 1 : 260, 'out');
    sheet3d.visible = false;
  }
  async function onPrint() {
    G.idle = 0;
    const item = G.item || {};
    if (item.guided && item.script) {
      const st = item.script[G.script] || {};
      if (st.wait !== 'print') { notYetPress('click', st); return; }
    }
    if (!G.stick.length) { say(lines.empty, 'puzzled', 3); sfx.note(48, 0.1, 'triangle', 0.08); PR.sv -= 3; return; }
    const my = run;
    G.busy = true;
    const stick = G.stick.slice();
    G.pulls++;
    if (item.guided) { for (const k of PAD_KEYS) S.rail.glow(k, false); S.rail.glow('click', false); printPill.inner.classList.remove('is-glow'); G.glowKeys = null; }
    await pressAnim();
    if (my !== run) return;
    G.busy = false;
    if (G.phase === 'toy') return toyPrint(stick);
    const kind = judgePrint(item, stick, DICT);
    if (kind === 'match') return printedMatch(my, stick);
    printedOff(my, kind, stick);
  }
  function toyPrint(stick) {
    G.toyPulls++;
    const word = stickWord(stick);
    if (own(DICT, word)) {
      const el = openSheet('toy', `<div class="wp-sheet__k is-real">A REAL WORD!</div><div class="wp-sheet__top"><canvas class="wp-gag"></canvas><div><div class="wp-sheet__word">${esc(word)}</div><div class="wp-sheet__means">${esc(cap1(DICT[word].means))}</div></div></div>${partsRow(stick)}`, { mini: true, dismiss: true });
      gagCanvas(el, word, stick); dingding(); setMood('surprised', 2); quill.hop(0.6);
      S.burst(new T.Vector3(PX, DOCK_Y + 5, PZ + 2), { count: 20, up: 6 });
    } else {
      const shown = printedForm(stick);
      openSheet('toy', `<div class="wp-sheet__k is-blank">FWIP!</div><div class="wp-sheet__word is-grey">${esc(shown)}?</div><div class="wp-stamp">NOT A WORD YET</div>${partsRow(stick)}`, { mini: true, dismiss: true });
      fwip(); kit.after(300, stampSnd);
      say(`${cap1(shown)}? Not a word yet! Hee hee.`, 'happy', 3); quill.hop(0.4);
      kit.after(1400, () => capeOn());
    }
    G.printed++; S.hud.set('printed', G.printed); S.hud.flash('printed');
    clearStick();
    const my = run;
    kit.after(2600, () => { if (my === run && G.sheetKind === 'toy') closeSheet(); });
  }
  async function printedMatch(my, stick) {
    const item = G.item;
    const first = G.pulls === 1;
    G.printed++; S.hud.set('printed', G.printed); S.hud.flash('printed');
    if (item.scored) { const R = G.results[G.li]; R.total++; if (first) { R.first++; G.firstPulls++; } }
    G.streak = first && item.scored ? G.streak + 1 : item.scored ? 0 : G.streak;
    S.hud.set('streak', G.streak >= 2 ? 'x' + G.streak : null); if (G.streak >= 2) S.hud.flash('streak');
    sfx.good(); sfx.chord([60, 64, 67, 72], 0.4, 'triangle', 0.1, 0.1);
    S.burst(new T.Vector3(PX - 2, DOCK_Y + 6, PZ + 2), { count: 36, up: 8, speed: 7 });
    S.shout(first ? 'PRINTED!' : 'GOT IT!', new T.Vector3(PX - 3, DOCK_Y + 8.5, PZ + 1), { color: '#8ec640', size: 50 });
    stat.setMood('proud'); stat.hop(0.8); kit.after(900, () => stat.setMood('happy'));
    if (item.type === 'chop' || item.friend) return chopMatch(my, stick);
    const el = openSheet('match', sheetHtmlMatch(item.word, stick));
    wireSay(el, (DICT[item.word] || {}).sentence || item.word);
    modelEl.innerHTML = '';
    G.phase = 'sheet';
    setMood('proud', 4); quill.hop(1.0);
    G.mouthT = 3;
    say(fill(lines.printed, { word: cap1(item.word), meanings: partMeanings(stick, PARTS).join(' + ') }), null);
    printPill.inner.classList.add('is-glow');
  }
  async function sheetNext() {
    const my = run;
    const item = G.item;
    closeSheet(); printPill.inner.classList.remove('is-glow');
    G.phase = 'after';
    clearStick();
    if (item && item.twist === 'quillTestsMic') await quillTestsMic(my);
    if (my !== run) return;
    if (item && item.after) say(item.after, 'happy', 4);
    G.mouthT = 0;
    await kit.after(700);
    if (my !== run) return;
    nextItem(my);
  }
  async function quillTestsMic(my) {
    testMic.visible = true; testMic.scale.setScalar(0.01);
    await kit.tween(testMic.scale, { x: 1, y: 1, z: 1 }, 260, 'back');
    if (my !== run) return;
    for (let i = 0; i < 2; i++) { quill.squash(0.25); sfx.note(36, 0.08, 'square', 0.08); sfx.noise(0.05, { filter: 600, gain: 0.08 }); hud.caption('tap, tap: Quill taps the printed mic', 900); await kit.after(320); }
    sfx.sweep(1600, 2400, 0.25, 'sine', 0.03);
    S.shout('IT WORKS!', new T.Vector3(QX - 2.5, DOCK_Y + 6.5, QZ), { color: '#2ee6e6', size: 44 });
    setMood('surprised', 2); quill.hop(0.9);
    await kit.after(900);
    testMic.visible = false;
  }
  function printedOff(my, kind, stick) {
    const item = G.item;
    G.offPulls++;
    if (item.scored) { G.streak = 0; S.hud.set('streak', null); }
    const word = stickWord(stick);
    const shown = printedForm(stick);
    G.printed++; S.hud.set('printed', G.printed);
    showModel(stick, kind);
    if (kind === 'realWrong') {
      const el = openSheet('off', `<div class="wp-sheet__k is-real">A REAL WORD!</div><div class="wp-sheet__top"><canvas class="wp-gag"></canvas><div><div class="wp-sheet__word">${esc(word)}</div><div class="wp-sheet__means">${esc(cap1(DICT[word].means))}</div></div></div>${partsRow(stick)}<div class="wp-sheet__foot"><span>A real word! Not this order. Touch the type to try again.</span></div>`, { dismiss: true });
      gagCanvas(el, word, stick);
      dingding(); setMood('surprised', 3); quill.hop(0.7);
      say(DICT[word].means.length > 34 ? `${cap1(word)} is a real word! Not this order, though.` : fill(lines.realWrong, { word: cap1(word), means: DICT[word].means }), null);
    } else if (kind === 'outOfOrder') {
      openSheet('off', `<div class="wp-sheet__k is-blank">HMM?</div><div class="wp-sheet__word is-flip">${esc(shown)}</div>${partsRow(stick, true)}<div class="wp-sheet__foot"><span>Same parts. Read them left to right.</span></div>`, { dismiss: true });
      sfx.sweep(500, 380, 0.25, 'triangle', 0.07); hud.caption('boing: the word looks backwards', 900);
      setMood('puzzled', 3); G.tilt = 2.2;
      say(lines.outOfOrder, null);
    } else {
      openSheet('off', `<div class="wp-sheet__k is-blank">FWIP!</div><div class="wp-sheet__word is-grey">${esc(shown)}?</div><div class="wp-stamp">NOT A WORD YET</div>${partsRow(stick)}`, { dismiss: true });
      fwip(); kit.after(300, stampSnd);
      setMood('happy', 3);
      say(fill(lines.notYet, { word: cap1(shown), meanings: partMeanings(stick, PARTS).join(' + ') }), null);
      kit.after(1700, () => { if (my === run && G.sheetKind === 'off') { flySheetToStatic(); } });
    }
    clearStick();
    if (G.offPulls >= 2 && G.rung < 1) { G.rung = 1; G.rungAt = kit.time; G.itemHints++; hintPoint(); }
  }
  function flySheetToStatic() {
    const el = G.sheet; if (!el) return;
    if (RM) { closeSheet(); capeOn(); return; }
    const p = S.project(stat.obj.position);
    el.style.setProperty('--tx', (p.x - S.view.clientWidth / 2) + 'px'); el.style.setProperty('--ty', (p.y - S.view.clientHeight / 2) + 'px');
    el.classList.add('is-fly');
    G.sheet = null; G.sheetKind = null;
    kit.after(520, () => { el.remove(); capeOn(); });
  }
  /** Static catches the blank sheet, wears it as a cape, swooshes once around the press and shows it off by the press. */
  async function capeOn() {
    G.capeT = 6; cape.visible = true; capePin.show(true);
    staticSay('Kssh! A cape!', 1800);
    const spot = [STICK.x + 7.0, STICK.y + 0.2, STICK.z + 0.3];
    if (G.statBusy && !G.caped) { G.capeT = 4; return; }
    G.statBusy = true; G.caped = true;
    const p = stat.obj.position;
    if (RM) { p.set(spot[0], spot[1], spot[2]); stat.setBase(spot[1]); stat.squash(0.3); return; }
    const s = { a: 0 };
    const off = S.onFrame(() => {
      const a = s.a * Math.PI * 2;
      p.x = PX - 1 + Math.cos(a + Math.PI) * 6.5; p.z = PZ + 2 + Math.sin(a + Math.PI) * 3.2; stat.setBase(DESK_TOP + 2.2 + Math.sin(s.a * Math.PI) * 2.4);
    });
    sfx.sweep(300, 900, 0.5, 'sine', 0.05); hud.caption('swoosh: Static swoops around the press', 900);
    await kit.tween(s, { a: 1 }, 1300, 'inOut');
    off();
    await kit.tween(p, { x: spot[0], z: spot[2] }, 300, 'out');
    stat.setBase(spot[1]); stat.setMood('proud'); stat.hop(0.6);
  }
  async function capeOff() {
    cape.visible = false; capePin.show(false);
    if (!G.caped) return;
    G.caped = false;
    const p = stat.obj.position;
    stat.setMood('happy');
    if (!RM) { stat.hop(0.9, 380); await kit.tween(p, { x: STAT_HOME[0], z: STAT_HOME[2] }, 420, 'inOut'); } else p.set(STAT_HOME[0], DESK_TOP, STAT_HOME[2]);
    stat.setBase(DESK_TOP);
    G.statBusy = false;
  }

  // CHOP (level 4): the passage word; build it, then each chunk is read, then the meaning cards
  function chopStart(my) {
    const item = G.item;
    G.phase = 'chop';
    showPassage(item, 'Chop the glowing word. Then PRINT.');
    setDrawers(item);
    renderStick();
    twist(item);
    if (item.twist === 'twoMeanings') kit.after(600, () => { horn(); G.lhBlink = 1.4; say('Port? Like the harbor port? Hmm. Read the sentence.', 'puzzled', 4); });
    else if (G.k === 0) say('Find the glowing word. Touch its parts in reading order.', 'happy', 4);
    void my;
  }
  async function chopMatch(my, stick) {
    const item = G.item;
    G.phase = 'chopping';
    modelEl.innerHTML = '';
    setMood('happy');
    for (let i = 0; i < stick.length; i++) {
      slotEl.forEach((el, j) => el.classList.toggle('is-lit', j === i));
      if (G.sv[i]) G.sv[i].sq = 0.4;
      clack(zoneOf(stick[i]));
      speak(stick[i]);
      quill.squash(0.15);
      await kit.after(750);
      if (my !== run) return;
    }
    slotEl.forEach((el) => el.classList.add('is-lit'));
    speak(item.word);
    if (G.pass && G.pass.word) { G.pass.word.classList.remove('is-tap'); void G.pass.word.offsetWidth; G.pass.word.classList.add('is-tap'); }
    say(fill(lines.chopped, { chunks: stick.map(cap1).join('... ') + '... ' + cap1(item.word) }), 'proud', 4);
    await kit.after(1200);
    if (my !== run) return;
    slotEl.forEach((el) => el.classList.remove('is-lit'));
    G.phase = 'cards';
    showCards(item.meanings, { answer: item.meaning, kind: 'meaning' });
    say(item.friend ? 'What kind of thing is it? Every card fits the parts. Pick the one you think.' : 'What does it mean here? Touch the pad under a card.', 'happy');
  }
  async function pickCard(i) {
    const Cd = G.cards; if (!Cd || i >= Cd.texts.length || Cd.tried.has(i)) { sfx.tick(); return; }
    G.idle = 0;
    const my = run, item = G.item;
    const el = Cd.els[i];
    if (Cd.kind === 'frame') return pickFrame(my, i);
    if (item.friend || i === Cd.answer) {
      el.classList.add('is-right');
      sfx.good(); S.burst(new T.Vector3(DX[cardPads[i]], DESK_TOP + 3, DESK_Z), { count: 26, up: 7 });
      if (G.pass && G.pass.cur) { G.pass.cur.classList.add('is-fit'); if (G.pass.word) { G.pass.word.classList.add('is-fit'); G.pass.word.textContent = item.word; } }
      G.phase = 'meaningDone';
      if (item.friend) { say(`The parts say: ${partMeanings(item.answer, PARTS).join(' + ')}. Your friend picked: ${Cd.texts[item.meaning]}.`, 'proud', 5); await kit.after(1800); if (my !== run) return; return remixDone(my, null); }
      say(lines.meaningFits, 'proud');
      await kit.after(1100);
      if (my !== run) return;
      hideCards();
      say(lines.readIt, 'happy');
      G.phase = 'readIt';
      printPill.inner.classList.add('is-glow');
      return;
    }
    Cd.tried.add(i); el.classList.add('is-tried');
    sfx.miss();
    if (G.pass && G.pass.word) { G.pass.word.classList.add('is-swap'); G.pass.word.textContent = Cd.texts[i]; kit.after(2600, () => { if (G.pass && G.pass.word && G.phase === 'cards') { G.pass.word.classList.remove('is-swap'); G.pass.word.textContent = item.word; } }); }
    setMood('puzzled', 2.5); stat.hop(0.6); staticSay('Kssh? That sounds funny.', 2000);
    say(lines.meaningOff, null);
  }
  async function readItNext() {
    const my = run, item = G.item;
    printPill.inner.classList.remove('is-glow');
    G.phase = 'after';
    clearStick();
    if (item.after) say(item.after, 'happy', 4);
    await kit.after(900);
    if (my !== run) return;
    nextItem(my);
  }

  // CLUE (level 5): the clue chunk in the sentence, then the meaning
  function clueStart(my) {
    const item = G.item;
    G.phase = 'clue';
    showPassage(item, `What does <b>${esc(item.word)}</b> mean? Find the clue.`);
    setDrawers(null, true);
    G.clueTries = 0;
    renderStick();
    showCards(item.chunks, { kind: 'clue', html: (t) => esc(t).replace(/,/g, '<span class="wp-comma">,</span>') });
    for (const el of G.cards.els) el.querySelector('.wp-card__t').innerHTML = el.querySelector('.wp-card__t').innerHTML.replace(/<span class="wp-comma">,<\/span>/g, ',');
    twist(item);
    if (item.twist === 'staticCovers') staticCovers();
    say(G.k === 0 ? 'Touch the chunk that explains the word.' : '', 'happy');
    void my;
  }
  async function staticCovers() {
    const item = G.item;
    const i = [0, 1, 2].find((j) => j !== item.clue && j < item.chunks.length);
    if (i == null || !G.cards) return;
    const k = cardPads[i];
    crackle();
    if (!RM) { G.statBusy = true; await kit.tween(stat.obj.position, { x: DX[k] + 1.6, z: DESK_Z + 0.8 }, 400, 'inOut'); G.statBusy = false; }
    stat.setMood('proud'); stat.hop(0.6);
    staticSay('Kssh! Pick me! Kssh!', 3500);
    G.statOn = i;
    kit.after(4000, () => { if (G.statOn === i) G.statOn = null; });
  }
  async function pickClue(i) {
    const Cd = G.cards; if (!Cd || Cd.kind !== 'clue' || i >= Cd.texts.length || Cd.tried.has(i)) { sfx.tick(); return; }
    G.idle = 0;
    const my = run, item = G.item;
    const el = Cd.els[i];
    if (clueJudge(item, i)) {
      const first = G.clueTries === 0 && G.itemHints === 0;
      const R = G.results[G.li]; R.clues++; if (first) { R.clueFirst++; G.cluesNoHint++; }
      el.classList.add('is-right');
      const st = document.createElement('div'); st.className = 'wp-card__stamp';
      st.textContent = `${CLUE_ICON[item.clueType] || '!'} ${CLUE_NAMES[item.clueType] || String(item.clueType || 'CLUE').toUpperCase()}`;
      el.appendChild(st);
      stampSnd(); sfx.good(); S.bump(3);
      S.burst(new T.Vector3(DX[cardPads[i]], DESK_TOP + 3, DESK_Z), { count: 26, up: 7 });
      say(fill(lines.clueFound, { clueType: `a${/^[aeiou]/i.test(item.clueType || '') ? 'n' : ''} ${item.clueType}` }), 'proud');
      G.phase = 'clueFound';
      await kit.after(1800);
      if (my !== run) return;
      G.phase = 'cards';
      showCards(item.meanings, { answer: item.meaning, kind: 'meaning' });
      say(`So what does ${item.word} mean? Touch a card.`, 'happy');
      return;
    }
    G.clueTries++;
    Cd.tried.add(i); el.classList.add('is-tried');
    sfx.miss();
    if (G.statOn === i) { staticSay('Hee hee! Kssh! I was just noise.', 2400); stat.hop(0.8); }
    setMood('puzzled', 2.5);
    say(lines.notClue, null);
    if (G.clueTries >= 2 && G.rung < 1) { G.rung = 1; G.rungAt = kit.time; G.itemHints++; hintPoint(); }
  }

  // NAME TAG (level 6): the stick arrives set with STATIC
  function nameTagStart(my) {
    const item = G.item;
    G.phase = 'nameTag';
    hidePassage();
    showOrder('ONE MORE ORDER', 'A name tag for Static', 'A name tag for Static');
    setDrawers(null, true);
    G.tagMode = true;
    const rec = freeRec();
    Object.assign(rec, { part: 'STATIC', zone: 'tag', key: null, x: STICK.x, y: STICK.y + 4, z: STICK.z, show: true, w: 2.6 });
    G.sv = [rec]; fly(rec, slotPos(1), 420, 0.2); rec.onLand = () => { rec.sq = 0.5; clack('tag'); };
    renderStick();
    say(item.say || 'Quill sets the type for one more name tag. Pull PRINT.', 'happy');
    printPill.inner.classList.add('is-glow');
    staticSay('Kssh? For me?', 3000); stat.hop(0.9);
    void my;
  }
  async function printNameTag() {
    const my = run, item = G.item;
    G.busy = true; printPill.inner.classList.remove('is-glow');
    await pressAnim();
    if (my !== run) return;
    G.busy = false;
    for (const r of G.sv) { r.show = false; r.busy = false; }
    G.sv = []; G.tagMode = false; renderStick();
    const el = openSheet('tag', `<div class="wp-sheet__k is-new">NAME TAG</div><div class="wp-sheet__means">HELLO, MY NAME IS</div><div class="wp-sheet__word">STATIC</div><div class="wp-sheet__foot">${sayBtn('Read it out loud')}<span>Static can wear it now. <span class="s25-key">CLICK</span> next.</span></div>`);
    wireSay(el, 'Hello, my name is Static');
    sfx.win(); S.burst(new T.Vector3(PX - 2, DOCK_Y + 6, PZ + 2), { count: 40, up: 8 });
    G.nameTag = true; tagPin.show(true);
    G.printed++; S.hud.set('printed', G.printed); S.hud.flash('printed');
    try { ctx.store.set('staticNameTag', true); } catch (_) { /* optional */ }
    stat.setMood('proud'); stat.hop(1.4); staticSay('KSSH! STATIC! That is me!', 3000);
    say(item.after || 'Static wears it proudly.', 'proud', 5);
    G.phase = 'sheet';
  }

  // INVENT (level 6) and Word Birth (remix): each pad flips its drawer; PRINT prints the filled drawers in order
  function inventStart(my, remix) {
    const item = remix ? G.remix.item : G.item;
    G.item = item;
    G.phase = remix ? 'remixInvent' : 'invent';
    hidePassage();
    showOrder(remix ? 'WORD BIRTH' : 'YOUR INVENTION', remix ? 'Invent a word for a friend to read.' : 'Name a machine nobody has built yet.', '');
    modelEl.innerHTML = 'Two or three pieces, from two zones.';
    setDrawers(item, true);
    PAD_KEYS.forEach((k) => { G.inv[k] = 0; G.drawers[k] = ''; });
    renderDrawers(); renderStick();
    say(item.say || 'Invent a word. Each pad flips through its drawer.', 'happy');
    void my;
  }
  function onCycle(key) {
    G.idle = 0;
    const item = G.item;
    const filled = PAD_KEYS.filter((k) => G.drawers[k]);
    const next = cycleDrawer(item, key, G.inv[key], pads);
    if (!G.drawers[key] && next > 0 && filled.length >= 3) { say(lines.stickFull.replace('Touch one to take it out.', 'Flip one drawer back to empty.'), 'puzzled', 3); sfx.tick(); typeEl[key].classList.add('is-shake'); kit.after(400, () => typeEl[key].classList.remove('is-shake')); return; }
    G.inv[key] = next;
    G.drawers[key] = drawerAt(item, key, next, pads);
    const r = drawerRec[key];
    r.sq = 0.5; r.y = DESK_TOP + 1.5; fly(r, drawerPos(key), 200, 0.3);
    if (G.drawers[key]) clack(zoneOf(G.drawers[key])); else tickBack();
    typeEl[key].classList.remove('is-hop'); void typeEl[key].offsetWidth; typeEl[key].classList.add('is-hop');
    mirrorStick();
  }
  function mirrorStick() {
    const filled = PAD_KEYS.filter((k) => G.drawers[k]);
    for (const rec of G.sv) { rec.show = false; rec.busy = false; }
    G.sv = []; G.stick = filled.map((k) => G.drawers[k]); G.stickPads = [];
    G.stick.forEach((p, i) => { const rec = freeRec(); Object.assign(rec, { part: p, zone: zoneOf(p), key: null, show: true, w: 1 }); [rec.x, rec.y, rec.z] = slotPos(i); rec.sq = 0.3; G.sv.push(rec); });
    renderStick(); renderDrawers();
  }
  async function printInvent() {
    const my = run;
    const stick = G.stick.slice();
    if (!stick.length) { say(lines.empty.replace('Touch some type first.', 'Flip some drawers first.'), 'puzzled', 3); return; }
    const res = inventOk(stick, DICT, null, PARTS);
    G.busy = true;
    await pressAnim();
    if (my !== run) return;
    G.busy = false;
    const word = stickWord(stick);
    if (res === 'ok') return inventBorn(my, word, stick);
    if (res === 'exists') {
      const el = openSheet('off', `<div class="wp-sheet__k is-real">IT EXISTS!</div><div class="wp-sheet__top"><canvas class="wp-gag"></canvas><div><div class="wp-sheet__word">${esc(word)}</div><div class="wp-sheet__means">${esc(cap1(DICT[word].means))}</div></div></div><div class="wp-sheet__foot"><span>Flip a drawer and invent a brand-new one.</span></div>`, { dismiss: true });
      gagCanvas(el, word, stick); dingding(); setMood('surprised', 2);
      say(fill(lines.exists, { word: cap1(word) }), null);
      return;
    }
    sfx.note(48, 0.12, 'triangle', 0.08); setMood('puzzled', 2.5);
    const why = { tooFew: 'Use two or three pieces. Flip one more drawer.', tooMany: lines.stickFull, oneZone: 'Use pieces from two zones: a prefix and a root, or a root and a suffix.', blocked: 'Hmm, let\'s pick different pieces for that one.' }[res] || '';
    say(why, null, 4);
    showModel(stick, 'invent');
  }
  async function inventBorn(my, word, stick) {
    G.phase = 'born';
    G.printed++; S.hud.set('printed', G.printed); S.hud.flash('printed');
    const el = openSheet('new', `<div class="wp-sheet__k is-new">A NEW WORD!</div><div class="wp-sheet__word">${esc(word)}</div><div><span class="wp-stamp is-x">NOT A WORD YET</span></div><div class="wp-stamp is-new">A NEW WORD</div>${partsRow(stick)}`);
    void el;
    stampSnd(); kit.after(400, () => { sfx.chord([60, 64, 67, 72, 76], 0.6, 'triangle', 0.1); hud.caption(caps.newWord, 1400); });
    S.burst(new T.Vector3(PX - 2, DOCK_Y + 6, PZ + 2), { count: 60, up: 10, speed: 9 }); S.bump(4);
    setMood('proud', 4); quill.hop(1.3); stat.setMood('proud'); stat.hop(1.2);
    say(lines.newWord, null);
    await kit.after(2200);
    if (my !== run) return;
    closeSheet();
    if (G.remix) return remixFrames(my, word, stick);
    // Word Birth Certificate
    const body = document.createElement('div'); body.className = 'wp-cert';
    body.innerHTML = `<div class="wp-cert__w">${esc(word)}</div>${partsRow(stick)}<div class="wp-cert__line">What it does: </div><div class="wp-cert__line">A sentence that uses it: </div>`;
    G.phase = 'card';
    await S.card({ kind: 'certificate', kicker: 'WORD BIRTH CERTIFICATE', title: '', lines: [{ text: 'Copy it onto your paper certificate. Fill in the two lines.', small: true }], body, keys: [{ key: 'space', label: 'SAVE MY WORD', primary: true }] });
    if (my !== run) return;
    G.invention = word;
    try { ctx.store.set((G.item && G.item.saveKey) || 'inventionName', word); } catch (_) { /* optional */ }
    clearStick(false);
    if (G.item.after) say(G.item.after, 'proud', 4);
    G.k++;
    if (G.k < levels[G.li].items.length) return itemStart(my);
    levelDone(my);
  }

  // ── level end, finish ──
  async function levelDone(my) {
    G.phase = 'card'; hideHelp(); closeSheet(); hideCards(); hidePassage(); hideOrder(); say('', null);
    const lv = levels[G.li];
    ctx.progress((G.li + 1) / levels.length, `level ${G.li + 1} done`);
    const R = G.results[G.li] || { first: 0, total: 0, clueFirst: 0, clues: 0 };
    const rate = (a, b) => (!b ? 3 : a === b ? 3 : a * 2 >= b ? 2 : 1);
    const stars = R.clues ? rate(R.clueFirst, R.clues) : rate(R.first, R.total);
    sfx.win();
    S.burst(new T.Vector3(PX - 3, DOCK_Y + 8, PZ + 1), { count: 50, up: 10, speed: 9 }); quill.hop(1.3); stat.hop(1);
    const isLast = G.li === levels.length - 1;
    const note = R.clues ? `Clues found on the first try: ${R.clueFirst} of ${R.clues}.` : R.total ? `Words printed on the first pull: ${R.first} of ${R.total}.` : null;
    await S.card({ kind: 'levelDone', kicker: `LEVEL ${G.li + 1} DONE`, title: levelName(G.li), stars: [stars, 3], lines: [lv.newIdea || '', note ? { text: note, small: true } : null],
      keys: [{ key: 'space', label: isLast ? 'FINISH' : 'NEXT LEVEL', primary: true }] });
    if (my !== run) return;
    if (!isLast) { G.li++; return levelStart(my); }
    finish();
  }
  async function finish() {
    const my = run;
    const stars = starsFor(G.firstPulls, G.cluesNoHint, { firstPulls: Math.min(10, totalScoredPrints()), clues: clueCount });
    G.phase = 'done';
    S.burst(new T.Vector3(PX - 3, DOCK_Y + 9, PZ + 1), { count: 70, up: 11, speed: 10 }); G.lhBlink = 3;
    setMood('proud', 10);
    if (!G.completed) { G.completed = true; ctx.complete({ stars, score: G.printed, data: { firstPull: G.firstPulls, inventionName: G.invention } }); }
    await kit.cards.finish({ stars, score: G.printed, title: 'The presses are rolling!', lines: [
      G.invention ? `Your invention: ${G.invention.toUpperCase()}. It goes in the radio show.` : 'The radio show has its words.',
      stars < 2 ? 'For the next star, print 10 orders on the first pull.' : stars < 3 ? 'For the third star, find every clue with no hint.' : 'Small parts, big words. You read them all.'] });
    if (my !== run || !alive) return;
    G.li = 0; G.results = {}; G.streak = 0; G.firstPulls = 0; G.cluesNoHint = 0; G.completed = false;
    S.hud.set('streak', null);
    levelStart(my);
  }
  const totalScoredPrints = () => levels.flatMap((l) => l.items || []).filter((it) => it.scored && (it.type === 'order' || it.type === 'chop')).length;

  // ── a twist at the start of each order (bursts with twists) ──
  function twist(item) {
    if (item && item.twist === 'threePieces') { S.shout('THREE PIECES!', new T.Vector3(STICK.x, STICK.y + 3.5, STICK.z), { color: '#ffcf33', size: 46 }); slotEl.forEach((el) => { el.classList.add('is-lit'); kit.after(700, () => el.classList.remove('is-lit')); }); sfx.chord([67, 71, 74], 0.3, 'triangle', 0.08); return; }
    const n = G.twistN++ % 4;
    if (n === 0) staticHopIn();
    else if (n === 1) { horn(); G.lhBlink = 1.2; }
    else if (n === 2) { if (!RM) { S.burst(new T.Vector3(-14, 10, -9), { count: 22, up: 4, speed: 7, colors: ['#ff5fa2', '#ffcf33', '#ffffff'] }); S.burst(new T.Vector3(13, 10.5, -9), { count: 22, up: 4, speed: 7, colors: ['#2ee6e6', '#8ec640', '#ffffff'] }); } sfx.noise(0.3, { filter: { freq: 3000, to: 600 }, gain: 0.05 }); hud.caption('fireworks pop', 800); }
    else { quill.hop(0.9); S.shout('NEW ORDER!', new T.Vector3(QX - 2, DOCK_Y + 7, QZ), { color: '#ff5fa2', size: 36 }); }
  }
  async function staticHopIn() {
    if (RM || G.statBusy) { stat.hop(0.5); return; }
    G.statBusy = true;
    const p = stat.obj.position;
    const k = PAD_KEYS[(G.twistN * 3) % 5];
    stat.hop(1.4, 420); sfx.sweep(900, 1500, 0.15, 'square', 0.04);
    await kit.tween(p, { x: DX[k], z: DESK_Z }, 360, 'out');
    drawerRec[k].sq = 0.6; rattle(); staticSay('Kssh! Nice type!', 1400);
    await kit.after(500);
    stat.hop(0.8);
    await kit.tween(p, { x: STAT_HOME[0], z: STAT_HOME[2] }, 420, 'inOut');
    G.statBusy = false;
  }
  async function peekStick() {
    if (RM || G.statBusy) return;
    G.statBusy = true; G.statPeek = 1;
    const p = stat.obj.position, home = [p.x, p.z];
    stat.setMood('surprised'); stat.hop(1.2, 400);
    await kit.tween(p, { x: STICK.x - 5.6, z: STICK.z + 0.6 }, 420, 'inOut');
    stat.setBase(STICK.y - 0.35);
    staticSay('Kssh! Peek!', 1200);
    await kit.after(900);
    stat.hop(0.8);
    await kit.tween(p, { x: home[0], z: home[1] }, 420, 'inOut');
    stat.setBase(DESK_TOP); stat.setMood('happy');
    G.statBusy = false; G.statPeek = null;
  }

  // ── hints (F): Static's four rungs ──
  const hintType = () => (G.phase === 'clue' || (G.item && G.item.type === 'clue') ? 'clue' : G.item && G.item.type === 'chop' ? 'chop' : isInvent() ? 'invent' : 'order');
  function onHint() {
    if (G.phase === 'toy') { say('Touch any type, then pull PRINT. Anything goes!', 'happy', 3); return; }
    if (!['build', 'chop', 'clue', 'cards', 'invent', 'remixInvent'].includes(G.phase)) return;
    if (G.rung > 0 && kit.time - G.rungAt < 5) { stat.squash(0.3); staticSay('Kssh… wait for it…', 1200); return; }
    const lad = hintsCfg[hintType()] || [];
    if (G.rung >= 4) { staticSay(lad[3] || '', 3500); return; }
    G.rung++; G.rungAt = kit.time; G.itemHints++;
    if (G.rung === 1) hintPoint();
    else if (G.rung === 2) staticSay(lad[1], 6000);
    else if (G.rung === 3) showInset(hintType(), lad[2]);
    else { staticSay(lad[3], 6000); hintDoes(); }
  }
  function hintPoint() {
    const type = hintType();
    stat.setMood('surprised'); stat.hop(1); sfx.sweep(700, 1200, 0.12, 'square', 0.04);
    if (type === 'order' && G.item && G.item.answer) {
      const words = orderT.dataset.plain || orderT.textContent;
      const keys2 = new Set();
      for (const p of G.item.answer) for (const w of normWords(meansOf(p))) if (w.length >= 3 && !['the', 'and', 'can', 'that', 'who', 'does'].includes(w)) keys2.add(w.slice(0, 4));
      let html = esc(words).replace(/[A-Za-z]+/g, (w) => (keys2.has(w.toLowerCase().slice(0, 4)) ? `<mark>${w}</mark>` : w));
      if (!/<mark>/.test(html)) { const longest = words.split(/\s+/).sort((a, b) => b.length - a.length)[0]; html = esc(words).replace(longest, `<mark>${esc(longest)}</mark>`); }
      orderT.innerHTML = html;
      staticSay('Kssh! Look at the lit words!', 3000);
    } else if (type === 'chop' && G.pass && G.pass.word) {
      const n = (G.item.answer || []).length || 2;
      for (let i = 0; i < n; i++) kit.after(i * 450, () => { if (!G.pass || !G.pass.word) return; G.pass.word.classList.remove('is-tap'); void G.pass.word.offsetWidth; G.pass.word.classList.add('is-tap'); sfx.note(76 + i * 3, 0.06, 'triangle', 0.08); });
      staticSay(`Tap${', tap'.repeat(n - 1)}! Kssh!`, 2500);
    } else if (type === 'clue' && G.cards) {
      for (const el of G.cards.els) { const t = el.querySelector('.wp-card__t'); t.innerHTML = t.innerHTML.replace(/,/g, '<span class="wp-comma">,</span>'); }
      staticSay('Kssh! See the commas?', 3000);
    } else if (type === 'invent') {
      PAD_KEYS.forEach((k, i) => kit.after(i * 220, () => { typeEl[k].classList.remove('is-hop'); void typeEl[k].offsetWidth; typeEl[k].classList.add('is-hop'); rattle(); }));
      staticSay('Kssh! Spin them all!', 2500);
    }
  }
  function showInset(type, text) {
    hideHelp();
    const ex = { order: [['thermo', 'prefix', 'heat'], ['meter', 'root', 'measure']], chop: [['tele', 'prefix', 'far'], ['scope', 'root', 'look']], invent: [['photo', 'prefix', 'light'], ['port', 'root', 'carry'], ['er', 'suffix', 'a thing that does it']] }[type] || [];
    const box = document.createElement('div'); box.className = 'wp-inset';
    box.innerHTML = `<div class="wp-inset__k">QUILL SHOWS YOU</div><div>${esc(text || '')}</div>${ex.length ? `<div class="wp-inset__row">${ex.map(([p, z, m]) => `<div class="wp-type is-${z}"><b>${esc(p)}</b><i>${esc(m)}</i></div>`).join('<span class="wp-plus">+</span>')}</div>` : ''}`;
    S.view.appendChild(box);
    G.inset = box;
    kit.after(9000, () => { if (G.inset === box) hideHelp(); });
  }
  function hideHelp() { if (G.inset) { G.inset.remove(); G.inset = null; } arrowPin.show(false); }
  async function hintDoes() {
    const my = run, type = hintType(), item = G.item;
    await kit.after(500);
    if (my !== run) return;
    if (type === 'order' && item.answer) {
      const need = item.answer[G.stick.length] || item.answer[0];
      const k1 = PAD_KEYS.find((k) => G.drawers[k] === need);
      const z = zoneOf(need);
      const k2 = PAD_KEYS.find((k) => k !== k1 && (padInfo(k, pads) || {}).zone === z && G.drawers[k]);
      G.glowKeys = [k1, k2].filter(Boolean); renderDrawers();
    } else if (type === 'chop' && item.answer) {
      if (G.stick.length) clearStick();
      const k = PAD_KEYS.find((q) => G.drawers[q] === item.answer[0]);
      if (k) { stat.hop(1); onPad(k); }
    } else if (type === 'clue' && G.cards) {
      const i = [0, 1, 2].find((j) => j !== item.clue && !G.cards.tried.has(j) && j < G.cards.texts.length);
      if (i != null) { G.cards.tried.add(i); G.cards.els[i].classList.add('is-covered'); crackle(); }
    } else if (type === 'invent') {
      const k = PAD_KEYS.find((q) => (padInfo(q, pads) || {}).zone === 'root' && inventList(item, q, pads).length);
      if (k && !G.drawers[k]) onCycle(k);
    }
  }

  // ── REMIX: Word birth ──
  function savedWords() { try { const v = ctx.store.get(remixCfg.saveKey || 'myWords', []); return Array.isArray(v) ? v.filter((w) => w && w.word && Array.isArray(w.parts) && kidSafe(w.word)) : []; } catch (_) { return []; } }
  async function remixStart(my) {
    hud.title(`${qTitle} · Word birth`);
    G.phase = 'card';
    hidePassage(); closeSheet(); hideCards(); clearStick(false);
    S.hud.set('order', 'REMIX');
    const k = await S.card({ kind: 'remixIntro', kicker: 'REMIX', title: 'Word birth', lines: [remixCfg.ask || 'Invent a word for a friend.', { text: "Or pick A FRIEND'S WORD and chop a word your friend made.", small: true }],
      keys: [{ key: 'space', label: 'INVENT A WORD', primary: true }, { key: 'right', label: "A FRIEND'S WORD" }] });
    if (my !== run) return;
    if (k === 'right') return friendStart(my);
    G.remix = { item: Object.assign({}, inventItem, { type: 'invent', saveKey: remixCfg.saveKey }) };
    inventStart(my, true);
  }
  const FRAMES = [['MACHINE', 'a machine'], ['PERSON', 'a person'], ['PLACE', 'a place']];
  function framesFor(stick) {
    const ms = partMeanings(stick.filter((p) => zoneOf(p) !== 'suffix'), PARTS).join(' + ');
    return FRAMES.map(([, a]) => `${cap1(a)} that has to do with: ${ms}`);
  }
  function remixFrames(my, word, stick) {
    G.phase = 'frames';
    G.remix.word = word; G.remix.stick = stick;
    showOrder('WHAT DOES IT MEAN?', `Your word: <b>${esc(word.toUpperCase())}</b>. What kind of thing is it?`, `Your word: ${word}. What kind of thing is it?`);
    modelEl.innerHTML = `Its parts say: ${partMeanings(stick, PARTS).map((m) => `<b>${esc(m)}</b>`).join(' + ')}`;
    clearStick(false); for (const k of PAD_KEYS) G.drawers[k] = '';
    showCards(framesFor(stick), { kind: 'frame' });
    say('You decide! Touch the pad under the meaning you want.', 'happy');
  }
  function pickFrame(my, i) {
    const R = G.remix;
    const words = savedWords().filter((w) => w.word !== R.word);
    const entry = { word: R.word, parts: R.stick, frame: i };
    words.push(entry);
    while (words.length > (remixCfg.maxSaved || 5)) words.shift();
    try { ctx.store.set(remixCfg.saveKey || 'myWords', words); } catch (_) { /* optional */ }
    G.cards.els[i].classList.add('is-right'); sfx.good();
    return remixDone(my, entry);
  }
  function friendStart(my) {
    const list = savedWords();
    const w = list[list.length - 1] || { word: 'subporter', parts: ['sub', 'port', 'er'].filter((p) => own(PARTS, p)), frame: 0 };
    if (w.parts.join('') !== w.word) { w.word = w.parts.join(''); }
    const byZone = { prefix: [], root: [], suffix: [] };
    for (const p of w.parts) byZone[zoneOf(p)].push(p);
    const pool2 = (z, n) => Object.keys(PARTS).filter((p) => zoneOf(p) === z && !w.parts.includes(p) && !PARTS[p].base).slice(0, n);
    const prefixes = byZone.prefix.concat(pool2('prefix', 2)).slice(0, 2);
    const roots = byZone.root.concat(pool2('root', 2)).slice(0, 2);
    const suffix = byZone.suffix[0] || pool2('suffix', 1)[0] || 'er';
    const item = { type: 'chop', friend: true, scored: false, word: w.word, answer: w.parts, drawers: { prefix: prefixes, root: roots, suffix }, meanings: framesFor(w.parts), meaning: w.frame || 0 };
    G.item = item; G.pulls = 0; G.offPulls = 0; G.rung = 0;
    G.phase = 'chop';
    showFriendWord(w.word);
    setDrawers(item);
    renderStick();
    say('Read the word. Which parts do you see? Touch them in reading order.', 'happy');
    void my;
  }
  async function remixDone(my, entry) {
    G.phase = 'done';
    hideCards();
    S.burst(new T.Vector3(PX - 3, DOCK_Y + 8, PZ + 1), { count: 60, up: 10 }); quill.hop(1.2); stat.hop(1);
    const saved = savedWords();
    if (!G.completed) { G.completed = true; ctx.progress(1, 'a word was born'); ctx.complete({ stars: 3, score: 1, data: { remix: true, myWords: saved } }); }
    const linesOut = entry ? [`${entry.word.toUpperCase()}: ${framesFor(entry.parts)[entry.frame]}.`, { text: 'Saved. A friend can chop it in "A friend\'s word".', small: true }] : ['You chopped your friend\'s word and read its parts.', { text: 'Now invent one back!', small: true }];
    await kit.cards.finish({ stars: 3, title: entry ? 'A word is born!' : 'Word read!', lines: linesOut.map((l) => (typeof l === 'string' ? l : l.text)) });
    if (my !== run || !alive) return;
    G.completed = false; G.remix = null;
    remixStart(my);
  }

  // ── input routing ──
  function canAct() { return alive && !S.cardOpen && !(kit.cards && kit.cards.open); }
  function onKey(key) {
    if (!canAct()) return;
    if (G.busy) { if (G.queue.length < 2) G.queue.push(key); return; }
    if (G.sheet && G.sheetDismiss) {
      if (kit.time - G.sheetAt < 0.5) return;
      const kind = G.sheetKind;
      if (kind === 'off' && G.sheet.querySelector('.wp-stamp')) flySheetToStatic(); else closeSheet();
      if (key === 'click') return;
    }
    const cardIdx = cardPads.indexOf(key);
    switch (G.phase) {
      case 'toy': case 'build': case 'chop':
        if (key === 'click') return onPrint();
        if (PAD_KEYS.includes(key)) return onPad(key);
        return;
      case 'sheet': if (key === 'click') return G.item && G.item.type === 'nameTag' ? nameTagNext() : sheetNext(); sfx.tick(); say(lines.readIt, 'happy', 3); printPill.inner.classList.add('is-glow'); return;
      case 'readIt': if (key === 'click') return readItNext(); sfx.tick(); say(lines.readIt, 'happy', 3); return;
      case 'cards': case 'frames': if (cardIdx >= 0) return pickCard(cardIdx); sfx.tick(); return;
      case 'clue': if (cardIdx >= 0) return pickClue(cardIdx); sfx.tick(); return;
      case 'nameTag': if (key === 'click') return printNameTag(); sfx.tick(); return;
      case 'invent': case 'remixInvent': if (key === 'click') return printInvent(); if (PAD_KEYS.includes(key)) return onCycle(key); return;
      default: return;
    }
  }
  async function nameTagNext() {
    const my = run;
    closeSheet(); G.phase = 'after';
    await kit.after(500);
    if (my !== run) return;
    nextItem(my);
  }
  const offs = ['left', 'up', 'down', 'right', 'space', 'click'].map((k) => keys.on(k, () => onKey(k)));
  offs.push(keys.on('f', onHint));

  // ── the print-shop loop: clacks on the beat, an upright bass, a layer per level ──
  let step = 0;
  const stopBeat = kit.every(330, () => {
    if (S.cardOpen || G.phase === 'done' || G.phase === 'chopping') return;
    const n = step++ % 8;
    const layer = G.phase === 'toy' ? 1 : 1 + Math.min(4, G.li) + (G.streak >= 3 ? 1 : 0);
    if (n % 2 === 0) sfx.noise(0.02, { filter: 4200, gain: 0.025 });
    if (layer >= 2 && (n === 0 || n === 3 || n === 6)) sfx.note([36, 36, 43][(n / 3) | 0] || 36, 0.2, 'triangle', 0.05);
    if (layer >= 3 && n === 4) sfx.drum('snare', 0.08);
    if (layer >= 4 && n === 0) sfx.drum('kick', 0.12);
    if (layer >= 5 && (n === 2 || n === 6)) sfx.note([72, 76][(n / 4) | 0], 0.05, 'sine', 0.02);
    if (n === 0) G.lightsBeat = 0.6;
  });

  // ── per frame ──
  S.onFrame((dt, t) => {
    // pieces: flights with an arc, squash on landing
    let n = 0, nn = 0;
    const drawRec = (r) => {
      if (r.f) {
        r.f.t += (dt * 1000) / r.f.ms;
        const u = Math.min(1, r.f.t), e = 1 - (1 - u) * (1 - u);
        r.x = r.f.x0 + (r.f.x1 - r.f.x0) * e; r.z = r.f.z0 + (r.f.z1 - r.f.z0) * e;
        r.y = r.f.y0 + (r.f.y1 - r.f.y0) * e + Math.sin(Math.PI * u) * r.f.arc;
        if (u >= 1) { r.f = null; const cb = r.onLand; r.onLand = null; r.sq = Math.max(r.sq, 0.3); if (cb) cb(); }
      }
      r.sv += (-160 * r.sq - 11 * r.sv) * dt; r.sq += r.sv * dt;
      if (!r.show) return;
      const q = Math.max(-0.4, Math.min(0.4, r.sq)) * (RM ? 0.3 : 1);
      const bob = r.key && !r.f && G.glowKeys && G.glowKeys.includes(r.key) && !RM ? Math.abs(Math.sin(t * 5)) * 0.35 : 0;
      pieceIns.set(n++, r.x, r.y + bob, r.z, r.w * (1 + q * 0.5), 1 - q, 1 + q * 0.4, 0, ZCOL[r.zone] || '#ffcf33');
      if (r.w === 1) nickIns.set(nn++, r.x, r.y + bob + 0.36 * (1 - q), r.z, 1, 1, 1);
    };
    for (const k of PAD_KEYS) drawRec(drawerRec[k]);
    for (const r of pool) if (r.busy || r.f) drawRec(r);
    pieceIns.count(n); pieceIns.commit(); nickIns.count(nn); nickIns.commit();
    // the press
    PR.sv += (-140 * PR.squash - 10 * PR.sv) * dt; PR.squash += PR.sv * dt;
    const pq = Math.max(-0.25, Math.min(0.25, PR.squash)) * (RM ? 0.3 : 1);
    PRESS.scale.set(1 + pq * 0.25, 1 - pq * 0.3, 1 + pq * 0.25);
    platen.position.y = 4.6 - PR.plat * 1.95;
    screw.position.y = 5.6 - PR.plat * 0.95; screw.scale.y = 1 + PR.plat * 1.9;
    leverPivot.rotation.z = -0.35 - PR.lev * 1.15 + (RM ? 0 : Math.sin(t * 2) * 0.03);
    sheet3d.position.set(0, 2.4 + PR.sheet * 1.2, 0.6 + PR.sheet * 3.2);
    PR.wheelV += (0.4 - PR.wheelV) * Math.min(1, dt * 1.5); PR.wheelA += PR.wheelV * dt * (RM ? 0.2 : 1);
    wheel.rotation.x = PR.wheelA;
    rollers.set(0, PX - 1.6, DOCK_Y + 2.55, PZ + 1.7, 1, 1, 1, 0, null, PR.wheelA, Math.PI / 2);
    rollers.set(1, PX + 1.6, DOCK_Y + 2.55, PZ + 1.7, 1, 1, 1, 0, null, -PR.wheelA, Math.PI / 2);
    rollers.count(2); rollers.commit();
    leverBall.scale.setScalar(1 + (printPill.inner.classList.contains('is-glow') && !RM ? 0.15 * Math.abs(Math.sin(t * 4)) : 0));
    // string lights, stars, water, boats, lighthouse
    G.lightsBeat = Math.max(0, (G.lightsBeat || 0) - dt * 2.5);
    let sN = 0;
    strings.forEach(([a, b, sag, N], si) => {
      for (let k = 1; k < N && sN < 70; k++) {
        const u = k / N, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * sag, z = a[2] + (b[2] - a[2]) * u;
        const tw = RM ? 1 : (k + si + Math.floor(t * 2)) % 4 ? 1 : 0.75;
        const s = tw + G.lightsBeat * 0.35;
        strBulbs.set(sN++, x, y - 0.2, z, s, s, s, 0, S.colors[(k + si) % 6]);
      }
    });
    strBulbs.count(sN); strBulbs.commit();
    starPos.forEach(([x, y, z, s, p], k) => stars.set(k, x, y, z, s * (RM ? 1 : 0.75 + 0.35 * Math.sin(t * 1.7 + p)), undefined, undefined, 0, k % 9 === 0 ? '#ffcf33' : '#ffffff'));
    stars.count(starPos.length); stars.commit();
    glints.forEach((gq, k) => { gq.x += gq.v * dt * (RM ? 0.3 : 1); if (gq.x > 32) gq.x = -32; ripples.set(k, gq.x, 0.03, gq.z, gq.s * (1 + 0.2 * Math.sin(t + gq.p)), 1, gq.s * 0.3, 0, ['#ff9fd0', '#ffe27a', '#8ff0f0', '#ffffff'][k % 4]); });
    ripples.count(glints.length); ripples.commit();
    MOOR.forEach(([x, z, c], k) => { const y = 0.35 + (RM ? 0 : Math.sin(t * 1.2 + k * 1.7) * 0.15), rz = RM ? 0 : Math.sin(t + k) * 0.05;
      hulls.set(k, x, y, z, 1, 1, 1, 0, c, 0, rz); sails.set(k, x + 0.25 - rz * 2.4, y + 2.35, z, 1, 1, 0.14, 0, null, 0, rz); mastLights.set(k, x - 0.4 - rz * 4.5, y + 4.4, z, 1 + G.lightsBeat * 0.4, undefined, undefined, 0, ['#ffe27a', '#ff9fd0', '#8ff0f0'][k % 3]); });
    hulls.count(MOOR.length); sails.count(MOOR.length); mastLights.count(MOOR.length); hulls.commit(); sails.commit(); mastLights.commit();
    beamPivot.rotation.y = RM ? 0.6 : t * 0.6;
    G.lhBlink = Math.max(0, (G.lhBlink || 0) - dt);
    lhLamp.scale.setScalar(G.lhBlink > 0 ? 1 + 0.6 * Math.abs(Math.sin(t * 6)) : 1);
    beam.visible = !(G.lhBlink > 0 && Math.sin(t * 6) < 0);
    // Static: the cape, idle hops between the drawers
    if (G.capeT > 0) { G.capeT -= dt; if (G.capeT <= 0) capeOff(); }
    if (cape.visible) { const p = stat.obj.position; cape.position.set(p.x - 0.1, p.y + 0.7, p.z - 0.4); cape.rotation.set(0.2, 0, RM ? 0 : Math.sin(t * 6) * 0.14); }
    if (!G.statBusy && !RM && !G.cards && G.phase !== 'card') {
      G.statIdle -= dt;
      if (G.statIdle <= 0) {
        G.statIdle = 3.5 + Math.random() * 3;
        const spots = [STAT_HOME[0], -5.4, 4.5, STAT_HOME[0]];
        const x = spots[(Math.random() * spots.length) | 0];
        G.statBusy = true; stat.hop(0.9, 380);
        kit.tween(stat.obj.position, { x }, 380, 'inOut').then(() => { G.statBusy = false; });
      }
    }
    // Quill: relaxes to happy; tilts at an out-of-order print; mouths along while a sheet is up
    if (G.moodT > 0) { G.moodT -= dt; if (G.moodT <= 0) quill.setMood('happy'); }
    G.tilt = Math.max(0, (G.tilt || 0) - dt);
    quill.obj.material.rotation = G.tilt > 0 && !RM ? 0.18 * Math.min(1, G.tilt) : 0;
    if (G.mouthT > 0 && G.phase === 'sheet') { G.mouthT -= dt; const m = Math.floor(t * 3) % 2 ? 'happy' : 'surprised'; if (quill.mood !== m && G.mouthT > 0) quill.setMood(m); if (G.mouthT <= 0) quill.setMood('proud'); }
    // fit the DOM to the view: pill widths from the drawer spacing, card widths from the card spacing, PRINT inside
    const vwNow = S.view.clientWidth;
    if (vwNow !== G.fitW) {
      G.fitW = vwNow;
      const px = (x, y = DESK_TOP + 1, z = DESK_Z) => S.project([x, y, z]).x;
      const cpx = (x) => px(x, DESK_TOP + 2.3, DESK_Z + 0.35);
      const gap = Math.min(px(DX.up) - px(DX.left), px(DX.right) - px(DX.down));
      S.shell.style.setProperty('--pw', Math.round(Math.min(250, gap - 8)) + 'px');
      const cxs = [(DX.left + DX.up) / 2 - 0.4, DX.down, DX.space];
      S.shell.style.setProperty('--cw', Math.round(Math.min(292, cpx(cxs[1]) - cpx(cxs[0]) - 18, cpx(cxs[2]) - cpx(cxs[1]) - 18)) + 'px');
      S.shell.classList.toggle('is-narrow', gap < 150);
      S.shell.classList.toggle('is-tight', gap < 160);   // 1024×768 measures ~144
      S.shell.style.setProperty('--sw', Math.round(S.project(slotPos(1)).x - S.project(slotPos(0)).x - 6) + 'px');
    }
    { const r = printPill.el.getBoundingClientRect(), v = S.view.getBoundingClientRect(); const over = r.right - printOpts.offset[0] - (v.right - 10); printOpts.offset[0] = over > 0 ? -Math.round(over) : 0; }
    // toy timer + idle hint
    if (G.phase === 'toy') {
      G.toyT += dt / (kit.settings.timeScale || 1);
      // free play ends only once the last print has been seen (2.5 s of quiet after a press), never mid-print
      const quiet = !G.busy && (S.settled(2500) || G.toyT > 45);
      if (((G.toyT >= ((G.item && G.item.seconds) || 15) && G.toyPulls >= 4) || G.toyT >= 25) && quiet) { G.phase = 'card'; endToy(); }
    }
    if (['build', 'chop', 'clue', 'cards', 'invent'].includes(G.phase) && !G.busy && !isRemix) { G.idle += dt; if (G.idle > 25) { G.idle = 0; if (G.rung < 1) { G.rung = 1; G.rungAt = kit.time; G.itemHints++; hintPoint(); } } }
    // drain presses queued during a print
    if (!G.busy && G.queue.length && !S.cardOpen) { const k = G.queue.shift(); onKey(k); }
  });
  const fixed = S.blobs(2);
  fixed.set(0, PX, PZ, 4.2, DOCK_Y + 0.03); fixed.set(1, STICK.x, STICK.z, 4.6, DOCK_Y + 0.03); fixed.count(2); fixed.commit();

  // ── test hooks ──
  const hooks = {
    state() {
      const it = G.item || {};
      return {
        level: G.li + 1, item: G.k + 1, type: isRemix ? 'remix' : it.type || null, phase: G.phase, drawers: PAD_KEYS.map((k) => G.drawers[k] || ''), stick: G.stick.slice(),
        pulls: G.pulls, word: it.word || null, firstPulls: G.firstPulls, cluesNoHint: G.cluesNoHint, printed: G.printed, invention: G.invention, sheet: G.sheetKind,
        cards: G.cards ? G.cards.kind : null, busy: G.busy, completed: G.completed, card: S.cardKind || (kit.cards.open ? kit.cards.current : null), stats: S.stats(),
      };
    },
    get level() { return G.li + 1; },
    win() {
      run++; S.closeCard(); kit.cards.close(); closeSheet(); hideCards();
      G.firstPulls = totalScoredPrints(); G.cluesNoHint = clueCount; G.invention = G.invention || 'subporter';
      if (isRemix) { G.completed = false; return remixDone(run, null); }
      G.completed = false; G.li = levels.length - 1; finish();
    },
    /** Plays legitimately with key presses. bot({ until: (state) => bool }) stops early (for screenshots). */
    async bot(o = {}) {
      const press = async (k, wait = 140) => { await keys.press(k, 40); await kit.after(wait); };
      const keyOf = (part) => PAD_KEYS.find((k) => G.drawers[k] === part);
      const realWrongFor = (item) => { for (const w of printables(item, pads)) if (w !== item.word && own(DICT, w)) { const pk = picksFor(item, w, pads)[0]; if (pk) return pk.map((k) => G.drawers[k]); } return null; };
      const target = () => {
        const it = G.item;
        if (!it || !it.answer) return [];
        if (it.scored && !it.guided && !it.friend) {
          const lvKey = G.li;
          if (G.botOff[lvKey] == null) G.botOff[lvKey] = it;
          if (G.botOff[lvKey] === it) { if (G.pulls === 0) return it.answer.slice().reverse(); if (G.pulls === 1) return realWrongFor(it) || it.answer; }
        }
        return it.answer;
      };
      let toyI = 0;
      while (alive && !G.completed) {
        if (o.until && o.until(hooks.state())) return false;
        if (kit.cards.open || S.cardOpen) { await kit.tap('space', 220, 40); continue; }
        if (G.busy || G.queue.length) { await kit.after(80); continue; }
        if (G.sheet && G.sheetDismiss) { await kit.after(500); await press('click', 200); continue; }
        switch (G.phase) {
          case 'toy': {
            if (G.toyPulls >= 4) { await kit.after(200); continue; }
            if (G.stick.length < 2) { await press(['left', 'right', 'up', 'down', 'space'][toyI++ % 5], 200); continue; }
            await press('click', 500); continue;
          }
          case 'build': case 'chop': {
            const want = target();
            const ok = G.stick.every((p, i) => p === want[i]);
            if (!ok) { await press(G.stickPads[G.stickPads.length - 1], 200); continue; }
            if (G.stick.length < want.length) { const k = keyOf(want[G.stick.length]); if (!k) { await kit.after(100); continue; } await press(k, 220); continue; }
            await press('click', 500); continue;
          }
          case 'sheet': case 'readIt': await kit.after(400); await press('click', 400); continue;
          case 'cards': {
            const Cd = G.cards; if (!Cd) { await kit.after(80); continue; }
            let i = Cd.answer == null ? 0 : Cd.answer;
            if (G.item && G.item.type === 'clue' && !G.botMeaning[G.li]) { G.botMeaning[G.li] = true; i = (Cd.answer + 1) % Cd.texts.length; }
            await press(cardPads[i], 500); continue;
          }
          case 'frames': await press(cardPads[0], 500); continue;
          case 'clue': await kit.after(300); await press(cardPads[G.item.clue], 500); continue;
          case 'nameTag': await press('click', 500); continue;
          case 'invent': case 'remixInvent': {
            const want = { left: 'sub', right: 'port', space: 'er' };
            const alt = { left: 'tele', right: 'port', space: 'er' };
            const goal = PAD_KEYS.every((k) => !want[k] || inventList(G.item, k, pads).includes(want[k])) ? want : alt;
            const k = PAD_KEYS.find((q) => (G.drawers[q] || '') !== (goal[q] || ''));
            if (k) { await press(k, 160); continue; }
            await press('click', 600); continue;
          }
          default: await kit.after(100);
        }
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false; run++;
      stopBeat();
      for (const off of offs) { try { off(); } catch (_) { /* gone */ } }
      try { sfx.stopSpeech && sfx.stopSpeech(); } catch (_) { /* no speech */ }
      orderEl.remove(); qb.remove(); hidePassage(); closeSheet(); hideHelp();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}

// ─────────────────────────────────────────── gag pictures (canvas, no words) ───────────────────────────────────────────
/** A funny picture of what a real word means: the root's object with googly eyes, plus a gag for its prefix and suffix. */
function drawGag(g, W, H, stick, parts) {
  const zone = (p) => (parts && parts[p] ? parts[p].zone : 'root');
  const pre = stick.find((p) => zone(p) === 'prefix'), root = stick.find((p) => zone(p) === 'root'), suf = stick.find((p) => zone(p) === 'suffix');
  g.fillStyle = '#f1ecff'; g.fillRect(0, 0, W, H);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = INK;
  const cx = W * 0.42, cy = H * 0.56, s = H * 0.3;
  const blob = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.stroke(); };
  const rect = (x, y, w, h, col, r = 10) => { g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); g.stroke(); };
  // prefix gags behind the object
  if (pre === 'photo') { g.fillStyle = '#ffcf33'; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; g.beginPath(); g.moveTo(W * 0.84, H * 0.2); g.lineTo(W * 0.84 + Math.cos(a) * 46, H * 0.2 + Math.sin(a) * 46); g.stroke(); } blob(W * 0.84, H * 0.2, 26, 26, '#ffcf33'); }
  if (pre === 'tele') { g.setLineDash([6, 12]); g.beginPath(); g.moveTo(cx + s, cy - s * 0.3); g.lineTo(W * 0.92, H * 0.15); g.stroke(); g.setLineDash([]); star(g, W * 0.9, H * 0.14, 14); }
  if (pre === 'sub') { g.strokeStyle = '#0080a9'; g.beginPath(); for (let x = 0; x <= W; x += 10) g.lineTo(x, H * 0.22 + Math.sin(x / 18) * 8); g.stroke(); g.strokeStyle = INK; }
  if (pre === 're') { g.beginPath(); g.arc(cx, cy, s * 1.45, -2.6, 1.9); g.stroke(); g.beginPath(); g.moveTo(cx + Math.cos(1.9) * s * 1.45 - 14, cy + Math.sin(1.9) * s * 1.45); g.lineTo(cx + Math.cos(1.9) * s * 1.45, cy + Math.sin(1.9) * s * 1.45); g.lineTo(cx + Math.cos(1.9) * s * 1.45 + 4, cy + Math.sin(1.9) * s * 1.45 - 14); g.stroke(); }
  if (pre === 'mis') { g.strokeStyle = '#ff8a1e'; for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = 20; x < 110; x += 8) g.lineTo(x, 30 + k * 18 + Math.sin(x / 6) * 5); g.stroke(); } g.strokeStyle = INK; }
  // the root's object
  const sz = pre === 'micro' ? 0.7 : 1;
  const ox = pre === 'micro' ? cx - s * 0.7 : cx, oy = cy;
  const S2 = s * sz;
  switch (root) {
    case 'scope': g.save(); g.translate(ox, oy); g.rotate(pre === 'micro' ? -1.2 : -0.35); rect(-S2 * 1.3, -S2 * 0.32, S2 * 2.6, S2 * 0.64, '#9a47ff', 12); rect(S2 * 1.1, -S2 * 0.45, S2 * 0.5, S2 * 0.9, '#2ee6e6', 8); g.restore(); break;
    case 'phone': if (pre === 'micro') { g.save(); g.translate(ox + S2 * 0.4, oy); g.rotate(-0.5); rect(-S2 * 0.18, S2 * 0.2, S2 * 0.36, S2 * 1.4, '#5f5f6b', 8); blob(0, -S2 * 0.15, S2 * 0.62, S2 * 0.62, '#c9ced9'); g.restore(); break; }
      rect(ox - S2 * 1.2, oy - S2 * 0.35, S2 * 2.4, S2 * 0.7, '#e8112d', 20); blob(ox - S2 * 1.1, oy + S2 * 0.2, S2 * 0.42, S2 * 0.3, '#e8112d'); blob(ox + S2 * 1.1, oy + S2 * 0.2, S2 * 0.42, S2 * 0.3, '#e8112d'); break;
    case 'graph': g.save(); g.translate(ox, oy); g.rotate(0.6); rect(-S2 * 0.25, -S2 * 1.2, S2 * 0.5, S2 * 2.0, '#ffcf33', 6); rect(-S2 * 0.25, -S2 * 1.5, S2 * 0.5, S2 * 0.35, '#ff5fa2', 6); g.fillStyle = '#e0a067'; g.beginPath(); g.moveTo(-S2 * 0.25, S2 * 0.8); g.lineTo(S2 * 0.25, S2 * 0.8); g.lineTo(0, S2 * 1.3); g.closePath(); g.fill(); g.stroke(); g.restore();
      g.beginPath(); for (let x = 0; x < 80; x += 6) g.lineTo(ox - 60 + x, oy + S2 * 1.25 + Math.sin(x / 5) * 8); g.stroke(); break;
    case 'meter': rect(ox - S2 * 1.5, oy - S2 * 0.3, S2 * 3, S2 * 0.6, '#ffcf33', 6); for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(ox - S2 * 1.5 + k * S2 * 0.3, oy - S2 * 0.3); g.lineTo(ox - S2 * 1.5 + k * S2 * 0.3, oy - S2 * (k % 2 ? 0.1 : 0)); g.stroke(); } break;
    case 'port': rect(ox - S2 * 1.1, oy - S2 * 0.7, S2 * 2.2, S2 * 1.4, '#bf590e', 14); g.beginPath(); g.arc(ox, oy - S2 * 0.7, S2 * 0.4, Math.PI, 0); g.stroke(); break;
    case 'marine': g.strokeStyle = '#0080a9'; g.beginPath(); for (let x = 0; x <= W; x += 10) g.lineTo(x, oy + S2 * 0.9 + Math.sin(x / 15) * 8); g.stroke(); g.strokeStyle = INK; blob(ox, oy, S2 * 1.3, S2 * 0.6, '#ffcf33'); rect(ox - S2 * 0.15, oy - S2 * 1.1, S2 * 0.3, S2 * 0.55, '#ffcf33', 4); break;
    case 'print': rect(ox - S2 * 0.9, oy - S2 * 1.1, S2 * 1.8, S2 * 2.2, '#ffffff', 6); g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(ox - S2 * 0.6, oy + S2 * (0.2 + k * 0.3)); g.lineTo(ox + S2 * 0.6, oy + S2 * (0.2 + k * 0.3)); g.stroke(); } g.lineWidth = 7; break;
    case 'plug': rect(ox - S2 * 0.8, oy - S2 * 0.6, S2 * 1.6, S2 * 1.2, '#c9ced9', 12); g.beginPath(); g.moveTo(ox - S2 * 0.35, oy - S2 * 0.6); g.lineTo(ox - S2 * 0.35, oy - S2 * 1.1); g.moveTo(ox + S2 * 0.35, oy - S2 * 0.6); g.lineTo(ox + S2 * 0.35, oy - S2 * 1.1); g.stroke(); g.beginPath(); g.moveTo(ox, oy + S2 * 0.6); g.quadraticCurveTo(ox, oy + S2 * 1.3, ox + S2 * 1.4, oy + S2 * 1.1); g.stroke(); break;
    case 'lock': g.beginPath(); g.arc(ox, oy - S2 * 0.4, S2 * 0.55, Math.PI, 0); g.stroke(); rect(ox - S2 * 0.85, oy - S2 * 0.4, S2 * 1.7, S2 * 1.3, '#ffcf33', 10); break;
    case 'play': blob(ox, oy, S2, S2, '#ff5fa2'); g.beginPath(); g.moveTo(ox - S2, oy); g.quadraticCurveTo(ox, oy - S2 * 0.5, ox + S2, oy); g.stroke(); break;
    default: star(g, ox, oy, S2);
  }
  // googly eyes + a big smile on the object (that is the joke)
  const ey = root === 'graph' ? oy - S2 * 0.4 : oy - S2 * 0.05;
  for (const dx of [-0.32, 0.32]) { blob(ox + dx * S2, ey, S2 * 0.24, S2 * 0.24, '#ffffff'); g.fillStyle = INK; g.beginPath(); g.arc(ox + dx * S2 + S2 * 0.08, ey + S2 * 0.06, S2 * 0.1, 0, 7); g.fill(); }
  g.beginPath(); g.arc(ox, ey + S2 * 0.18, S2 * 0.28, 0.2, Math.PI - 0.2); g.stroke();
  if (pre === 'micro') {
    // a flea the size of a dog
    const fx = W * 0.72, fy = H * 0.55;
    g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(fx - 20 + k * 20, fy + 20); g.lineTo(fx - 34 + k * 26, fy + 58); g.stroke(); }
    g.lineWidth = 7; blob(fx, fy, 50, 34, '#a0663d'); blob(fx + 46, fy - 16, 20, 18, '#a0663d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(fx + 52, fy - 20, 7, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(fx + 54, fy - 19, 3.5, 0, 7); g.fill();
  }
  if (pre === 'auto') { blob(W * 0.8, H * 0.32, 22, 22, '#ffe0b8'); g.beginPath(); g.arc(W * 0.8, H * 0.35, 9, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.moveTo(W * 0.78, H * 0.55); g.lineTo(W * 0.7, H * 0.68); g.stroke(); }
  if (pre === 'un') { g.strokeStyle = '#e8112d'; g.lineWidth = 9; for (const a of [0.5, -0.5]) { g.beginPath(); g.moveTo(W * 0.8 - 20, H * 0.3 - a * 40); g.lineTo(W * 0.8 + 20, H * 0.3 + a * 40); g.stroke(); } g.strokeStyle = INK; g.lineWidth = 7; }
  if (suf === 'er') { const px = W * 0.86, py = H * 0.66; blob(px, py - 34, 14, 14, '#ffe0b8'); g.beginPath(); g.moveTo(px, py - 20); g.lineTo(px, py + 16); g.moveTo(px - 16, py - 6); g.lineTo(px + 16, py - 10); g.moveTo(px, py + 16); g.lineTo(px - 12, py + 38); g.moveTo(px, py + 16); g.lineTo(px + 12, py + 38); g.stroke(); }
  if (suf === 'able') { g.strokeStyle = '#4f8a14'; g.lineWidth = 11; g.beginPath(); g.moveTo(W * 0.76, H * 0.78); g.lineTo(W * 0.82, H * 0.88); g.lineTo(W * 0.94, H * 0.66); g.stroke(); g.strokeStyle = INK; g.lineWidth = 7; }
}
function star(g, x, y, r) {
  g.fillStyle = '#ffcf33'; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.stroke();
}
