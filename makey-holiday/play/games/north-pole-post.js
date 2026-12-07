// MAKEY HOLIDAY — play/games/north-pole-post.js  ·  "North Pole Post"  (docs/GAME-DESIGN.md §7)
// An elf mailroom. Letters to Santa drop down a brass chute, ride a little conveyor and stand up big at the
// SORTING GATE, where the word is read aloud. The four arrow pads are four mail sacks standing around the gate in
// the board's own layout (← left, ↑ back, → right, ↓ front). Pip the elf throws the letter to the sack you touch.
//   L1 Two Sacks (rhyme, guided) · L2 Rhyme Time (4 families) · L3 Smudged Letters (missing letter) · L4 Word Kinds.
// SPACE / CLICK = READ IT (say it again). Nothing is timed. F = hint (3 steps), G = menu.
// Remix (BEND): "Silly Sentence Machine": each sack drops a word into "The [DESCRIBE] [THING] likes to [ACTION] [PLACE]."
// Every word is DOM (the big envelope is a pinned card); pictures are tiny canvas stamps.

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'north-pole-post', title: 'North Pole Post', pathway: 'holiday',
  controls: ['left', 'up', 'right', 'down', 'space', 'click'],
  modes: ['play', 'remix'],
};

/* ───────────────────────────── content (pure data, self-tested) ───────────────────────────── */

const SACK_KEYS = ['left', 'up', 'right', 'down'];

export const CONTENT = {
  families: {
    ow:   { label: '-OW',   ex: 'snow',  pic: 'snow', words: ['glow', 'show', 'slow', 'throw', 'grow', 'blow', 'crow', 'below'] },
    ee:   { label: '-EE',   ex: 'tree',  pic: 'tree', words: ['bee', 'see', 'free', 'knee', 'three', 'ski', 'key', 'me'] },
    ight: { label: '-IGHT', ex: 'night', pic: 'moon', words: ['light', 'bright', 'kite', 'white', 'bite', 'write', 'tight', 'flight'] },
    ell:  { label: '-ELL',  ex: 'bell',  pic: 'bell', words: ['shell', 'well', 'tell', 'smell', 'yell', 'spell', 'fell', 'sell'] },
  },
  // teaching moments: the sack's line when right
  moments: {
    ski: 'different spelling, same sound!', key: 'different spelling, same sound!', me: 'different spelling, same sound!',
    kite: 'the ending sounds the same even when it is spelled differently!', bite: 'the ending sounds the same even when it is spelled differently!',
    white: 'the ending sounds the same even when it is spelled differently!', write: 'the ending sounds the same even when it is spelled differently!',
  },
  level1: { sacks: { left: 'ow', right: 'ee' }, words: ['glow', 'bee', 'show', 'see', 'go', 'knee'] },
  level2: { sacks: { left: 'ow', up: 'ee', right: 'ight', down: 'ell' }, perFamily: 3 },
  // [word, shown, choices (← ↑ → ↓ in the table; shuffled per item), answer, picture]
  smudge: [
    ['snow', 'sn_w', 'oaie', 'o', 'snow'], ['sled', 'sl_d', 'eaou', 'e', 'sled'], ['star', 'st_r', 'aoue', 'a', 'star'],
    ['gift', 'g_ft', 'iaou', 'i', 'gift'], ['elf', 'e_f', 'lrst', 'l', null], ['cold', 'c_ld', 'oaei', 'o', null],
    ['frost', 'fr_st', 'oaie', 'o', null], ['drum', 'dr_m', 'ueio', 'u', null], ['moon', 'm_on', 'oaei', 'o', 'moon'],
    ['wish', 'w_sh', 'ieuo', 'i', null], ['tree', 't_ee', 'rlnm', 'r', 'tree'], ['snow', '_now', 'sbmp', 's', 'snow'],
    ['mitten', 'mi_ten', 'tdsn', 't', 'mitten'], ['candy', 'c_ndy', 'aeou', 'a', null],
  ],
  smudgePerRound: 8,
  kinds: {
    thing: { label: 'THING', key: 'left', say: 'a thing', pic: 'gift', items: [
      'The **sled** is fast.', 'My **mitten** is red.', 'A **reindeer** can fly.', 'This **cookie** is warm.', 'Santa climbs the **chimney**.',
      'Our **snowman** has a hat.', 'The **elf** is busy.', 'I lost my **scarf**.', 'Light the **candle**.', 'Look at the **star**!'] },
    action: { label: 'ACTION', key: 'up', say: 'an action', pic: 'sled', items: [
      'We **sing** loudly.', 'Dad will **bake** bread.', 'I **shiver** in the snow.', "Let's **build** a fort.", '**Throw** the snowball!',
      'Puppies **wiggle**.', 'Elves **giggle** a lot.', 'We **skate** on the pond.', 'Owls **hoot** at night.', 'Snowflakes **fall** softly.'] },
    describe: { label: 'DESCRIBE', key: 'right', say: 'a describing word', pic: 'star', items: [
      'The wind is **cold**.', 'My hat is **fuzzy**.', 'Look at the **shiny** bell.', 'Santa is **jolly**.', 'The cat is **sleepy**.',
      'A **tiny** mouse peeks out.', 'The star is **bright**.', 'Candy canes are **sticky**.', 'The cabin is **cozy**.', "It's a **frosty** morning."] },
  },
  kindsPerRound: 4,
  // remix: the Silly Sentence Machine
  silly: {
    thing: ['reindeer', 'snowman', 'elf', 'penguin', 'cookie', 'mitten', 'puppy', 'robot', 'teapot', 'Santa'],
    action: ['giggle', 'dance', 'skate', 'sneeze', 'wiggle', 'sing', 'bake', 'hop', 'snore', 'juggle'],
    describe: ['fuzzy', 'jolly', 'sleepy', 'tiny', 'sticky', 'sparkly', 'grumpy', 'wobbly', 'frosty', 'giant'],
    places: {
      WINTER: ['on the roof', 'in a sock', 'at the North Pole', 'under the tree', 'on the moon', 'in the snow'],
      SPACE: ['on Mars', 'in a rocket', 'on a comet', 'near a star', 'in a space suit', 'on the moon'],
      HOME: ['in the bath', 'under the bed', 'on the sofa', 'in the fridge', 'on the stairs', 'in a laundry basket'],
    },
  },
};

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const boldWord = (s) => (s.match(/\*\*(.+?)\*\*/) || [])[1] || '';
const plain = (s) => s.replace(/\*\*/g, '');

function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Level 2 order: perFamily from each family, no 3 in a row from the same family. */
export function rhymeRound(rnd = Math.random) {
  const L = CONTENT.level2;
  const fams = Object.entries(L.sacks);
  for (let tries = 0; tries < 400; tries++) {
    const items = [];
    for (const [key, fam] of fams) for (const w of shuffle(CONTENT.families[fam].words, rnd).slice(0, L.perFamily)) items.push({ word: w, fam, key });
    const order = shuffle(items, rnd);
    if (!order.some((x, i) => i >= 2 && order[i - 1].fam === x.fam && order[i - 2].fam === x.fam)) return order;
  }
  return null;
}

/** Build every level's items. Each item: { kind, word, say, answer (key), sacks: { key: { label, ex, pic, fam? } }, ... } */
export function buildLevel(n, rnd = Math.random) {
  const C = CONTENT;
  if (n === 1 || n === 2) {
    const L = n === 1 ? C.level1 : C.level2;
    const sacks = {};
    for (const [k, fam] of Object.entries(L.sacks)) sacks[k] = { label: C.families[fam].label, ex: C.families[fam].ex, pic: C.families[fam].pic, fam };
    const list = n === 1
      ? C.level1.words.map((w) => { const fam = Object.values(L.sacks).find((f) => C.families[f].words.includes(w) || (f === 'ow' && w === 'go')); return { word: w, fam, key: Object.keys(L.sacks).find((k) => L.sacks[k] === fam) }; })
      : rhymeRound(rnd);
    return { n, mode: 'rhyme', sacks, items: list.map((x) => ({ kind: 'rhyme', word: x.word, say: x.word, answer: x.key, fam: x.fam })) };
  }
  if (n === 3) {
    const pick = shuffle(C.smudge, rnd).slice(0, C.smudgePerRound);
    // never the same word twice in a round (snow is in the table twice)
    const seen = new Set(), items = [];
    for (const row of shuffle(C.smudge, rnd)) { if (seen.has(row[0])) continue; seen.add(row[0]); items.push(row); if (items.length >= C.smudgePerRound) break; }
    void pick;
    return { n, mode: 'smudge', sacks: null, items: items.map(([word, shown, choices, ans, pic]) => {
      const letters = shuffle(choices.split(''), rnd);
      const sacks = {};
      SACK_KEYS.forEach((k, i) => { sacks[k] = { label: letters[i].toUpperCase(), letter: letters[i] }; });
      return { kind: 'smudge', word, shown, say: word, answer: SACK_KEYS[letters.indexOf(ans)], letter: ans, pic, sacks };
    }) };
  }
  // n === 4: word kinds
  const sacks = {};
  for (const [id, K] of Object.entries(C.kinds)) sacks[K.key] = { label: K.label, ex: K.say, pic: K.pic, kindId: id };
  const items = [];
  for (const [id, K] of Object.entries(C.kinds)) for (const s of shuffle(K.items, rnd).slice(0, C.kindsPerRound)) items.push({ kind: 'kinds', word: boldWord(s), sentence: s, say: plain(s), answer: K.key, kindId: id });
  let order = shuffle(items, rnd);
  for (let t = 0; t < 200 && order.some((x, i) => i >= 2 && order[i - 1].kindId === x.kindId && order[i - 2].kindId === x.kindId); t++) order = shuffle(items, rnd);
  return { n, mode: 'kinds', sacks, items: order };
}

/** What a sack says when it gets the right letter. */
export function rightLine(item, sack) {
  if (item.kind === 'rhyme') { const m = CONTENT.moments[item.word]; return `${cap(item.word)}, ${sack.ex}!` + (m ? ` ${cap(m)}` : ''); }
  if (item.kind === 'smudge') return `${cap(item.word)}!`;
  return `${cap(item.word)}: that's ${CONTENT.kinds[item.kindId].say}!`;
}
/** What the wrong sack says (the contrast), never "wrong". */
export function wrongLine(item, sack) {
  if (item.kind === 'rhyme') return `${cap(sack.ex)}… ${item.word}? Those don't rhyme!`;
  if (item.kind === 'smudge') {
    const i = item.shown.indexOf('_'), w = item.shown.replace('_', sack.letter);
    const parts = [item.shown.slice(0, i), sack.letter, item.shown.slice(i + 1)].filter(Boolean).join('-');
    return `${parts}… ${w}? That's not a word!`;
  }
  const w = item.word.toLowerCase(), k = item.kindId, s = sack.kindId;
  if (s === 'thing') return k === 'action' ? `Can you hold ${w}? You can't hold ${w}. You do it!` : `${cap(w)} is not a thing. It tells what something is like!`;
  if (s === 'action') return k === 'describe' ? `Can you ${w}? No… it tells what something is LIKE.` : `${cap(w)} is not something you do. It IS a thing!`;
  return k === 'thing' ? `${cap(w)} doesn't tell what something is like. It IS a thing!` : `${cap(w)} doesn't tell what something is like. You do it!`;
}

const LEVELS = [
  { title: 'Two Sacks', lines: ['Listen to the end of each word.', 'Toss it into the sack that rhymes!'], hint1: 'Press READ IT and listen to the end of the word.' },
  { title: 'Rhyme Time', lines: ['Four sacks now: -OW, -EE, -IGHT, -ELL.', 'Which one rhymes?'], hint1: 'Press READ IT and listen to the end of the word.' },
  { title: 'Smudged Letters', lines: ['Snow smudged a letter!', 'Each sack holds a letter. Fix the word.'], hint1: 'Try each letter in your head.' },
  { title: 'Word Kinds', lines: ['Is it a THING, an ACTION', 'or does it DESCRIBE?'], hint1: 'Can you do it, hold it, or does it describe?' },
];

/** Node-runnable content check. Returns { ok, errors }. */
export function selfTest() {
  const errors = [];
  const C = CONTENT;
  for (const [id, f] of Object.entries(C.families)) {
    if (f.label.length > 8) errors.push(`label too long ${f.label}`);
    if (new Set(f.words).size !== f.words.length) errors.push(`dup word in ${id}`);
  }
  const all = Object.values(C.families).flatMap((f) => f.words);
  if (new Set(all).size !== all.length) errors.push('a rhyme word is in two families');
  const real = new Set(['snaw', 'slid', 'slad', 'stir', 'gaft', 'eel', 'cald', 'frist', 'dram', 'mean', 'wash', 'tlee', 'know', 'bnow', 'mitten', 'condy', 'ells', 'elk', 'scold', 'sold', 'drim', 'mien', 'wush', 'mow', 'now', 'pnow', 'sniw', 'snew']);
  // words that ARE real in the choice slot would make a second answer; keep the known real ones out
  const reallyReal = new Set(['slid', 'stir', 'eel', 'mean', 'wash', 'know', 'now', 'mow', 'elk', 'sold']);
  void real;
  for (const [w, shown, ch, ans] of C.smudge) {
    if (shown.replace('_', ans) !== w) errors.push(`smudge ${w}: answer does not rebuild the word`);
    if (ch.length !== 4 || new Set(ch).size !== 4 || !ch.includes(ans)) errors.push(`smudge ${w}: choices`);
    for (const c of ch) if (c !== ans && reallyReal.has(shown.replace('_', c))) errors.push(`smudge ${w}: ${shown.replace('_', c)} is also a word`);
  }
  for (const [id, K] of Object.entries(C.kinds)) {
    if (K.label.length > 8) errors.push(`label too long ${K.label}`);
    for (const s of K.items) if (!boldWord(s)) errors.push(`kinds ${id}: no bold word in "${s}"`);
  }
  const words = Object.values(C.kinds).flatMap((K) => K.items.map((s) => boldWord(s).toLowerCase()));
  if (new Set(words).size !== words.length) errors.push('a word-kinds word is in two kinds');
  for (let n = 1; n <= 4; n++) {
    for (let r = 0; r < 20; r++) {
      const L = buildLevel(n, F.mulberry(r + n * 100));
      if (!L.items.length) errors.push(`level ${n} empty`);
      for (const it of L.items) {
        const sacks = it.sacks || L.sacks;
        if (!sacks[it.answer]) errors.push(`level ${n}: answer key ${it.answer} has no sack (${it.word})`);
        if (n === 1 || n === 2) {
          const fams = Object.values(sacks).filter((s) => s.fam === it.fam);
          if (fams.length !== 1) errors.push(`level ${n}: ${it.word} fits ${fams.length} sacks`);
        }
        if (n === 3 && sacks[it.answer].letter !== it.letter) errors.push('level 3 answer letter');
        for (const s of Object.values(sacks)) if (s.label.length > 8) errors.push(`label ${s.label}`);
      }
      if (n === 2 && L.items.length !== 12) errors.push('level 2 needs 12');
      if (n === 4 && L.items.length !== 12) errors.push('level 4 needs 12');
      if (n === 3 && new Set(L.items.map((x) => x.word)).size !== L.items.length) errors.push('level 3 repeats a word');
    }
  }
  return { ok: !errors.length, errors };
}

/* ───────────────────────────── little canvas pictures (8 stamps) ───────────────────────────── */

const INK = '#1f1a2e';
function drawPic(g, name, W, H) {
  g.clearRect(0, 0, W, H);
  g.save(); g.translate(W / 2, H / 2); const s = Math.min(W, H) / 100; g.scale(s, s);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = INK;
  const fs = (c) => { g.fillStyle = c; g.fill(); g.stroke(); };
  if (name === 'snow') {
    g.strokeStyle = '#2f8fd8'; g.lineWidth = 7;
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -36); g.moveTo(0, -22); g.lineTo(-10, -32); g.moveTo(0, -22); g.lineTo(10, -32); g.stroke(); g.restore(); }
  } else if (name === 'tree') {
    g.beginPath(); g.rect(-7, 26, 14, 14); fs('#8a4b2a');
    g.beginPath(); g.moveTo(0, -40); g.lineTo(30, 28); g.lineTo(-30, 28); g.closePath(); fs('#1f9e5a');
    g.beginPath(); g.arc(-8, 8, 5, 0, 7); fs('#e8112d'); g.beginPath(); g.arc(10, 16, 5, 0, 7); fs('#ffcf33');
  } else if (name === 'star') {
    g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 16 : 38, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); fs('#ffcf33');
  } else if (name === 'bell') {
    g.beginPath(); g.moveTo(-30, 24); g.quadraticCurveTo(-22, 18, -22, -4); g.quadraticCurveTo(-20, -32, 0, -32); g.quadraticCurveTo(20, -32, 22, -4); g.quadraticCurveTo(22, 18, 30, 24); g.closePath(); fs('#ffcf33');
    g.beginPath(); g.arc(0, 30, 7, 0, 7); fs('#e0a800'); g.beginPath(); g.arc(0, -36, 5, 0, 7); fs('#e8112d');
  } else if (name === 'gift') {
    g.beginPath(); g.rect(-30, -14, 60, 46); fs('#e8112d'); g.beginPath(); g.rect(-34, -24, 68, 14); fs('#ff3b4f');
    g.beginPath(); g.rect(-6, -24, 12, 56); fs('#ffcf33');
    g.beginPath(); g.ellipse(-12, -32, 12, 8, -0.4, 0, 7); fs('#ffcf33'); g.beginPath(); g.ellipse(12, -32, 12, 8, 0.4, 0, 7); fs('#ffcf33');
  } else if (name === 'sled') {
    g.beginPath(); g.rect(-34, -12, 60, 14); fs('#e8112d');
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(-36, 18); g.lineTo(28, 18); g.quadraticCurveTo(42, 18, 40, 4); g.stroke();
    g.beginPath(); g.moveTo(-22, 2); g.lineTo(-22, 18); g.moveTo(14, 2); g.lineTo(14, 18); g.stroke();
  } else if (name === 'moon') {
    g.beginPath(); g.arc(0, 0, 34, 0.9, Math.PI * 2 - 0.9, false); g.quadraticCurveTo(-8, 0, 21, 27); g.closePath(); fs('#ffe680');
    g.beginPath(); g.arc(20, -22, 3, 0, 7); g.fillStyle = '#ffcf33'; g.fill();
  } else if (name === 'mitten') {
    g.beginPath(); g.moveTo(-18, 34); g.lineTo(-20, -6); g.quadraticCurveTo(-34, -10, -30, -20); g.quadraticCurveTo(-24, -26, -16, -18);
    g.quadraticCurveTo(-18, -38, 2, -38); g.quadraticCurveTo(22, -38, 22, -10); g.lineTo(20, 34); g.closePath(); fs('#2fa8e8');
    g.beginPath(); g.rect(-22, 24, 46, 14); fs('#ffffff');
  }
  g.restore();
}

/* ───────────────────────────── Pip the elf (canvas sprite) ───────────────────────────── */

function drawPip(g, W, H, mood) {
  g.clearRect(0, 0, W, H);
  g.save(); g.scale(W / 256, H / 256);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = INK;
  const fs = (c) => { g.fillStyle = c; g.fill(); g.stroke(); };
  // legs + boots
  g.beginPath(); g.rect(100, 200, 20, 34); fs('#e8112d'); g.beginPath(); g.rect(136, 200, 20, 34); fs('#ffffff');
  g.beginPath(); g.ellipse(104, 240, 22, 11, 0, 0, 7); fs('#5a2a15'); g.beginPath(); g.ellipse(152, 240, 22, 11, 0, 0, 7); fs('#5a2a15');
  // tunic
  g.beginPath(); g.moveTo(128, 120); g.lineTo(176, 210); g.lineTo(80, 210); g.closePath(); fs('#1f9e5a');
  g.beginPath(); for (let i = 0; i < 5; i++) { const x = 80 + i * 19.2; g.lineTo(x, 210); g.lineTo(x + 9.6, 222); } g.lineTo(176, 210); g.stroke();
  g.beginPath(); g.rect(92, 180, 72, 12); fs('#2a2340'); g.beginPath(); g.rect(120, 178, 16, 16); fs('#ffcf33');
  // arms (one up, throwing, when proud/surprised)
  const up = mood === 'proud' || mood === 'surprised';
  g.beginPath(); g.moveTo(104, 150); g.lineTo(up ? 66 : 74, up ? 112 : 178); g.lineWidth = 16; g.strokeStyle = '#1f9e5a'; g.stroke();
  g.lineWidth = 7; g.strokeStyle = INK;
  g.beginPath(); g.arc(up ? 64 : 72, up ? 108 : 182, 11, 0, 7); fs('#ffd2b0');
  g.beginPath(); g.moveTo(152, 150); g.lineTo(182, 176); g.lineWidth = 16; g.strokeStyle = '#1f9e5a'; g.stroke();
  g.lineWidth = 7; g.strokeStyle = INK;
  g.beginPath(); g.arc(184, 180, 11, 0, 7); fs('#ffd2b0');
  // head + ears
  g.beginPath(); g.moveTo(78, 84); g.lineTo(46, 66); g.lineTo(84, 104); g.closePath(); fs('#ffd2b0');
  g.beginPath(); g.moveTo(178, 84); g.lineTo(210, 66); g.lineTo(172, 104); g.closePath(); fs('#ffd2b0');
  g.beginPath(); g.arc(128, 94, 50, 0, 7); fs('#ffd2b0');
  // hat
  g.beginPath(); g.moveTo(76, 76); g.quadraticCurveTo(120, -6, 196, 10); g.quadraticCurveTo(170, 30, 180, 76); g.closePath(); fs('#e8112d');
  g.beginPath(); g.arc(200, 12, 14, 0, 7); fs('#ffffff');
  g.beginPath(); g.roundRect ? g.roundRect(70, 64, 116, 20, 10) : g.rect(70, 64, 116, 20); fs('#ffffff');
  // face
  g.fillStyle = '#ff8fa8'; g.beginPath(); g.arc(98, 110, 9, 0, 7); g.fill(); g.beginPath(); g.arc(158, 110, 9, 0, 7); g.fill();
  g.fillStyle = INK;
  if (mood === 'happy' || mood === 'proud') {
    g.lineWidth = 6; g.beginPath(); g.arc(108, 98, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(148, 98, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  } else { g.beginPath(); g.arc(108, 96, 7, 0, 7); g.fill(); g.beginPath(); g.arc(148, 96, 7, 0, 7); g.fill(); }
  g.lineWidth = 6;
  if (mood === 'puzzled' || mood === 'worried') { g.beginPath(); g.moveTo(114, 124); g.quadraticCurveTo(128, 118, 142, 126); g.stroke(); }
  else if (mood === 'surprised') { g.beginPath(); g.arc(128, 124, 8, 0, 7); fs('#7a1a2a'); }
  else { g.beginPath(); g.moveTo(108, 118); g.quadraticCurveTo(128, 138, 148, 118); g.closePath(); fs('#7a1a2a'); }
  g.restore();
}

/* ───────────────────────────── styles (DOM words) ───────────────────────────── */

const CSS = `
.npp-env{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:280px;max-width:640px;min-height:128px;
  padding:24px 32px 18px;background:#fff4dc;color:${INK};border:5px solid ${INK};border-radius:16px;box-shadow:7px 7px 0 ${INK};
  font-family:'Lexend','Segoe UI',sans-serif;transform-origin:50% 50%;white-space:normal;text-align:center}
.npp-env::before{content:'';position:absolute;left:10px;right:10px;top:0;height:46%;pointer-events:none;
  background:linear-gradient(to bottom right,transparent 49%,rgba(31,26,46,.16) 50%,transparent 53%) left/50% 100% no-repeat,
             linear-gradient(to bottom left,transparent 49%,rgba(31,26,46,.16) 50%,transparent 53%) right/50% 100% no-repeat}
.npp-env::after{content:'';position:absolute;inset:7px;border-radius:9px;pointer-events:none;
  background:repeating-linear-gradient(135deg,#e8112d 0 12px,#fff4dc 12px 22px,#2fa8e8 22px 34px,#fff4dc 34px 44px);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;padding:6px;opacity:.85}
.npp-env__to{position:absolute;left:22px;top:14px;font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:18px;letter-spacing:.06em;color:#7a2ee8}
.npp-env__stamp{position:absolute;right:16px;top:-26px;width:74px;height:80px;background:#fff;border:4px dashed ${INK};border-radius:6px;transform:rotate(6deg);
  display:grid;place-items:center;box-shadow:3px 3px 0 ${INK}}
.npp-env__stamp canvas{width:60px;height:60px}
.npp-env__word{position:relative;z-index:1;font-weight:700;font-size:68px;line-height:1.0;letter-spacing:.02em}
.npp-env__word.is-sentence{font-size:38px;font-weight:600;line-height:1.25}
.npp-env__word b{background:#ffcf33;padding:0 10px;border-radius:10px;box-shadow:inset 0 -5px 0 rgba(0,0,0,.14);font-weight:800}
.npp-env__word .npp-slot{display:inline-block;min-width:1.6em;padding:0 8px;margin:2px 0;border-radius:10px;border:3px dashed #a89fc0;color:#8c84a6;font-size:.62em;
  font-family:'Fjalla One','Arial Narrow',sans-serif;letter-spacing:.05em;vertical-align:middle}
.npp-env__word .npp-slot.is-full{border:3px solid ${INK};color:${INK};font-family:'Lexend','Segoe UI',sans-serif;font-size:1em;font-weight:800;letter-spacing:0;
  background:var(--sc,#ffcf33);animation:npp-pop .35s ease-out}
.npp-smudge{display:inline-block;width:.62em;height:.9em;margin:0 3px;vertical-align:-.08em;border-radius:45% 55% 50% 40%;
  background:radial-gradient(circle at 40% 40%,#9aa3c8,#6f78a3 60%,rgba(111,120,163,.2) 75%,transparent 78%)}
.npp-stamp{display:inline-block;margin:0 2px;padding:0 6px;border-radius:8px;color:#fff;background:#1f9e5a;border:4px solid ${INK};font-family:'Bungee','Arial Black',sans-serif;
  font-size:.86em;line-height:1;transform:rotate(-5deg);animation:npp-stamp .32s cubic-bezier(.3,1.6,.6,1)}
.npp-stamp.is-off{background:#9a47ff;opacity:.9}
.npp-stamp.is-peel{animation:npp-peel .5s ease-in forwards}
.npp-env.is-new{animation:npp-pop .45s ease-out}
.npp-env__read{position:absolute;left:50%;bottom:-24px;transform:translateX(-50%);white-space:nowrap}
.npp-sack{display:inline-flex;align-items:center;gap:10px;padding:6px 16px 7px 8px;border-radius:18px;background:#fff;color:${INK};border:4px solid ${INK};
  box-shadow:4px 4px 0 ${INK};font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:30px;letter-spacing:.04em;line-height:1;transition:transform .2s}
.npp-sack .s25-key{min-width:44px;height:42px;font-size:22px;background:var(--sc,#fff)}
.npp-sack small{display:block;font-family:'Lexend','Segoe UI',sans-serif;font-size:19px;letter-spacing:0;font-weight:600;color:#5b4f7a;margin-top:3px}
.npp-sack.is-letter{font-family:'Bungee','Arial Black',sans-serif;font-size:42px}
.npp-sack.is-glow{animation:npp-glow 1.2s ease-in-out infinite;background:#fff6c2}
.npp-sack.is-hard{outline:6px solid #ffcf33;outline-offset:3px}
.npp-sack.is-sleep{opacity:.55;filter:grayscale(.8)}
.s25[data-motion=reduced] .npp-sack.is-glow{animation:none;outline:6px solid #ffcf33;outline-offset:3px}
.s25[data-motion=reduced] .npp-env.is-new,.s25[data-motion=reduced] .npp-stamp{animation:none}
.npp-zzz{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;text-shadow:3px 3px 0 ${INK}}
@keyframes npp-pop{0%{transform:scale(.6)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
@keyframes npp-stamp{0%{transform:scale(2.2) rotate(-14deg);opacity:0}100%{transform:scale(1) rotate(-5deg);opacity:1}}
@keyframes npp-peel{to{transform:translateY(40px) rotate(30deg);opacity:0}}
@keyframes npp-glow{50%{box-shadow:4px 4px 0 ${INK},0 0 0 7px #ffcf33,0 0 26px 10px rgba(255,207,51,.8)}}
`;

/* ───────────────────────────── the game ───────────────────────────── */

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const RAIL_COL = { left: '#2ee6e6', up: '#ffcf33', right: '#ff5fa2', down: '#8ec640' };
  const S = createStage25d(root, kit, {
    ...F.stageLook('english'),
    label: 'An elf post office at night: a mail chute, a conveyor belt, four mail sacks around a sorting gate, a Christmas tree and a snowy window',
    rail: [
      { key: 'left', label: 'LEFT', color: RAIL_COL.left }, { key: 'up', label: 'BACK', color: RAIL_COL.up },
      { key: 'right', label: 'RIGHT', color: RAIL_COL.right }, { key: 'down', label: 'FRONT', color: RAIL_COL.down },
      { key: 'space', label: 'READ IT', color: '#ff8a1e' },
      remix ? { key: 'click', label: 'BEND', color: F.HOLIDAY.bend } : { key: 'click', label: 'READ IT', color: '#ff8a1e' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: remix ? [{ id: 'mail', label: 'SILLY', value: '0' }] : [{ id: 'mail', label: 'SORTED', value: '0/6' }, { id: 'tries', label: 'TRIES', value: '0' }],
    camera: { fov: 24, tilt: 30, target: [0, 3.6, -1.2], fit: [26.5, 15], sway: 0.15 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.berry });
  F.moodLight(S, 'dusk');
  const style = S.view.ownerDocument.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);
  const rnd = kit.rng();

  // rail words (relabeled live per level)
  const railLabel = {};
  S.shell.querySelectorAll('.s25-tool').forEach((b, i) => { const k = ['left', 'up', 'right', 'down', 'space', 'click'][i]; railLabel[k] = b.querySelector('.s25-tool__label'); });
  const setRail = (k, word) => { if (railLabel[k] && railLabel[k].textContent !== word) railLabel[k].textContent = word; };

  /* ── the room ── */
  const WALL_Z = -6.2, WIN = { x0: -3.4, x1: 3.4, y0: 3.8, y1: 7.8 };
  F.toy(S, [
    // floor boards
    { g: new T.BoxGeometry(34, 0.4, 18), at: [0, -0.2, 1.8], color: '#b8794a' },
    // back wall around the window opening
    { g: new T.BoxGeometry(15 + WIN.x0 + 2, 12, 0.6), at: [(-17 + WIN.x0) / 2, 6, WALL_Z], color: '#f6dcc0' },
    { g: new T.BoxGeometry(17 - WIN.x1, 12, 0.6), at: [(17 + WIN.x1) / 2, 6, WALL_Z], color: '#f6dcc0' },
    { g: new T.BoxGeometry(WIN.x1 - WIN.x0, WIN.y0, 0.6), at: [0, WIN.y0 / 2, WALL_Z], color: '#f6dcc0' },
    { g: new T.BoxGeometry(WIN.x1 - WIN.x0, 12 - WIN.y1, 0.6), at: [0, (12 + WIN.y1) / 2, WALL_Z], color: '#f6dcc0' },
    // wainscot + skirting
    { g: new T.BoxGeometry(34, 2.6, 0.3), at: [0, 1.3, WALL_Z + 0.42], color: '#8a4b2a' },
    { g: new T.BoxGeometry(34, 0.3, 0.42), at: [0, 2.68, WALL_Z + 0.46], color: '#5a2a15' },
    // window frame: sill, sides, top, cross bars
    { g: new T.BoxGeometry(WIN.x1 - WIN.x0 + 1.2, 0.4, 1.1), at: [0, WIN.y0 - 0.1, WALL_Z + 0.4], color: '#ffffff' },
    { g: new T.BoxGeometry(0.4, WIN.y1 - WIN.y0 + 0.5, 0.8), at: [WIN.x0 - 0.1, (WIN.y0 + WIN.y1) / 2, WALL_Z + 0.2], color: '#e8112d' },
    { g: new T.BoxGeometry(0.4, WIN.y1 - WIN.y0 + 0.5, 0.8), at: [WIN.x1 + 0.1, (WIN.y0 + WIN.y1) / 2, WALL_Z + 0.2], color: '#e8112d' },
    { g: new T.BoxGeometry(WIN.x1 - WIN.x0 + 0.6, 0.4, 0.8), at: [0, WIN.y1 + 0.1, WALL_Z + 0.2], color: '#e8112d' },
    { g: new T.BoxGeometry(0.16, WIN.y1 - WIN.y0, 0.3), at: [0, (WIN.y0 + WIN.y1) / 2, WALL_Z], color: '#ffffff' },
    { g: new T.BoxGeometry(WIN.x1 - WIN.x0, 0.16, 0.3), at: [0, (WIN.y0 + WIN.y1) / 2, WALL_Z], color: '#ffffff' },
    // snow on the sill
    { g: new T.SphereGeometry(1, 12, 8), at: [-1.6, WIN.y0 + 0.15, WALL_Z + 0.4], s: [1.5, 0.28, 0.45], color: '#f5f9ff' },
    { g: new T.SphereGeometry(1, 12, 8), at: [1.4, WIN.y0 + 0.15, WALL_Z + 0.4], s: [1.9, 0.3, 0.45], color: '#f5f9ff' },
    // a wreath above the window
    { g: new T.TorusGeometry(0.75, 0.28, 8, 18), at: [0, WIN.y1 + 1.5, WALL_Z + 0.4], color: F.HOLIDAY.pine },
    { g: new T.BoxGeometry(0.5, 0.4, 0.2), at: [0, WIN.y1 + 0.85, WALL_Z + 0.7], color: F.HOLIDAY.berry },
    // rug under the gate
    { g: new T.CylinderGeometry(5.6, 5.6, 0.06, 40), at: [0, 0.03, 1.8], s: [1.25, 1, 0.8], color: '#c42a4a' },
    { g: new T.CylinderGeometry(4.6, 4.6, 0.07, 40), at: [0, 0.04, 1.8], s: [1.25, 1, 0.8], color: '#ffcf33' },
    { g: new T.CylinderGeometry(4.2, 4.2, 0.08, 40), at: [0, 0.05, 1.8], s: [1.25, 1, 0.8], color: '#2f9e8f' },
    // a bench under the window for the BACK sack
    { g: new T.BoxGeometry(4.6, 0.4, 2.4), at: [0, 3.5, -4.5], color: '#9a5a30' },
    { g: new T.BoxGeometry(4.2, 0.2, 2.0), at: [0, 1.0, -4.5], color: '#7a4422' },
    ...[[-2, -3.6], [2, -3.6], [-2, -5.4], [2, -5.4]].map(([x, z]) => ({ g: new T.BoxGeometry(0.34, 3.4, 0.34), at: [x, 1.7, z], color: '#7a4422' })),
  ]);
  // outside the window: snow, pines, a lit cottage, a sky band
  F.toy(S, [
    { g: new T.BoxGeometry(60, 0.4, 40), at: [0, 0.6, -27], color: '#dfe6ff' },
    { g: new T.SphereGeometry(1, 16, 10), at: [-6, 0.6, -14], s: [7, 2.2, 3], color: '#eef2ff' },
    { g: new T.SphereGeometry(1, 16, 10), at: [7, 0.6, -16], s: [8, 3, 3], color: '#e4e9ff' },
  ]);
  for (const [x, z, h] of [[-4.5, -13, 5.5], [-1.4, -17, 6.5], [4.6, -12.5, 4.6], [2.2, -19, 7]]) F.xmasTree(S, { at: [x, 0.6, z], h, ornaments: 0, star: false, pool: false });
  const cottage = F.houseWithChimney(S, { at: [1.6, 0.6, -13.5], ry: -0.25, smoke: false });
  void cottage;
  const outSnow = F.snowfall(S, { count: 70, area: [10, 10, 5], center: [0, 1, -9.2], size: 0.26 });
  void outSnow;
  const winGlow = F.glowPoints(S, 2, { size: 5 });
  winGlow.set(0, -6, 6.2, -5.6, '#ffb36b', 0.35); winGlow.set(1, 6.5, 6.2, -5.6, '#ffb36b', 0.35); winGlow.count(2); winGlow.commit();

  // ceiling string lights: one bulb per sorted letter
  const NB = 12;
  const bulbs = F.stringLights(S, { points: [[-14, 9.6, WALL_Z + 0.5], [-7, 10.4, WALL_Z + 0.5], [0, 9.4, WALL_Z + 0.5], [7, 10.4, WALL_Z + 0.5], [14, 9.6, WALL_Z + 0.5]], count: NB, sag: 1.4, lit: false });

  // the tree in the corner + its gift pile
  const tree = F.xmasTree(S, { at: [11.6, 0, -4.4], h: 6.6, ornaments: 12, lit: true });
  F.giftPile(S, { at: [9.4, 0, -3.2], items: [[0, 0, 1, F.HOLIDAY.candy, 0.3], [1.1, 0.5, 0.75, F.HOLIDAY.gold, -0.2], [0.5, -0.8, 0.6, '#9a47ff', 0.6]] });

  // pigeon-hole shelves on the wall (left of the tree)
  const shelf = [];
  const SX0 = 4.6, SY0 = 3.2, CW = 1.25, CH = 1.05, NC = 4, NR = 3;
  shelf.push({ g: new T.BoxGeometry(NC * CW + 0.3, NR * CH + 0.3, 0.9), at: [SX0 + NC * CW / 2, SY0 + NR * CH / 2, WALL_Z + 0.65], color: '#7a4422' });
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
    const cx = SX0 + CW * (c + 0.5), cy = SY0 + CH * (r + 0.5);
    shelf.push({ g: new T.BoxGeometry(CW - 0.18, CH - 0.18, 0.2), at: [cx, cy, WALL_Z + 1.02], color: '#3d2416' });
    if ((r * 7 + c * 3) % 4 !== 1) shelf.push({ g: new T.BoxGeometry(CW - 0.5, 0.5, 0.1), at: [cx, cy - 0.12, WALL_Z + 1.16], rot: [0, 0, ((r + c) % 3 - 1) * 0.12], color: ['#fff4dc', '#ffd2e4', '#d6f0ff', '#e6ffd6'][(r + c) % 4] });
  }
  F.toy(S, shelf);

  // the brass chute and the conveyor (left)
  const BELT = { x0: -12.6, x1: -2.6, y: 2.1, z: -2.6 };
  F.toy(S, [
    { g: new T.CylinderGeometry(1.05, 1.05, 7.4, 18), at: [-12.4, 8.2, BELT.z], color: '#e0a800' },
    { g: new T.CylinderGeometry(1.5, 1.05, 1.0, 18), at: [-12.4, 4.1, BELT.z], color: '#ffcf33' },
    { g: new T.TorusGeometry(1.12, 0.12, 6, 18), at: [-12.4, 6.4, BELT.z], rot: [Math.PI / 2, 0, 0], color: '#a87a00' },
    { g: new T.TorusGeometry(1.12, 0.12, 6, 18), at: [-12.4, 9.4, BELT.z], rot: [Math.PI / 2, 0, 0], color: '#a87a00' },
    // belt + rails + rollers + legs
    { g: new T.BoxGeometry(BELT.x1 - BELT.x0, 0.36, 1.9), at: [(BELT.x0 + BELT.x1) / 2, BELT.y - 0.2, BELT.z], color: '#3b3550' },
    { g: new T.BoxGeometry(BELT.x1 - BELT.x0, 0.32, 0.2), at: [(BELT.x0 + BELT.x1) / 2, BELT.y + 0.05, BELT.z + 1.0], color: '#ffcf33' },
    { g: new T.BoxGeometry(BELT.x1 - BELT.x0, 0.32, 0.2), at: [(BELT.x0 + BELT.x1) / 2, BELT.y + 0.05, BELT.z - 1.0], color: '#ffcf33' },
    { g: new T.CylinderGeometry(0.3, 0.3, 2.1, 12), at: [BELT.x1, BELT.y - 0.2, BELT.z], rot: [Math.PI / 2, 0, 0], color: '#8a86a6' },
    { g: new T.CylinderGeometry(0.3, 0.3, 2.1, 12), at: [BELT.x0, BELT.y - 0.2, BELT.z], rot: [Math.PI / 2, 0, 0], color: '#8a86a6' },
    ...[-11.8, -7.6, -3.4].flatMap((x) => [{ g: new T.BoxGeometry(0.3, BELT.y - 0.3, 0.3), at: [x, (BELT.y - 0.3) / 2, BELT.z + 0.7], color: '#5a5470' }, { g: new T.BoxGeometry(0.3, BELT.y - 0.3, 0.3), at: [x, (BELT.y - 0.3) / 2, BELT.z - 0.7], color: '#5a5470' }]),
  ]);
  // envelopes waiting on the belt (instanced)
  const ENV_COLS = ['#fff4dc', '#ffd2e4', '#d6f0ff', '#e6ffd6', '#fff0a8'];
  const beltEnv = S.instanced(new T.BoxGeometry(1.3, 0.16, 0.95), S.mat('#ffffff'), 6, { colors: true });
  const beltSeal = S.instanced(new T.BoxGeometry(0.34, 0.06, 0.34), S.mat('#e8112d'), 6, { colors: true });
  const belt = { queue: 0, shift: 0 };   // shift: 0..1 animates the queue sliding one slot toward the gate
  const beltSlot = (i) => BELT.x1 - 0.8 - (i - belt.shift) * 1.7;
  function paintBelt() {
    const n = Math.min(5, belt.queue);
    for (let i = 0; i < n; i++) {
      const x = beltSlot(i);
      beltEnv.set(i, x, BELT.y + 0.1, BELT.z, 1, 1, 1, (i % 2 ? 0.08 : -0.06), ENV_COLS[i % ENV_COLS.length]);
      beltSeal.set(i, x + 0.2, BELT.y + 0.2, BELT.z + 0.1, 1, 1, 1, 0.7, '#e8112d');
    }
    beltEnv.count(n); beltSeal.count(n); beltEnv.commit(); beltSeal.commit();
  }

  // the sorting gate: two candy posts with golden bells on top, a little brass stand between them
  F.toy(S, [
    { g: new T.CylinderGeometry(0.3, 0.34, 3.4, 12), at: [-2.9, 1.7, 0.9], color: '#ffffff' },
    { g: new T.CylinderGeometry(0.3, 0.34, 3.4, 12), at: [2.9, 1.7, 0.9], color: '#ffffff' },
    ...[0.6, 1.5, 2.4].flatMap((y) => [{ g: new T.CylinderGeometry(0.35, 0.35, 0.36, 12), at: [-2.9, y, 0.9], rot: [0, 0, 0.25], color: '#e8112d' }, { g: new T.CylinderGeometry(0.35, 0.35, 0.36, 12), at: [2.9, y, 0.9], rot: [0, 0, -0.25], color: '#e8112d' }]),
    { g: new T.SphereGeometry(0.55, 14, 10), at: [-2.9, 3.7, 0.9], color: '#ffcf33' },
    { g: new T.SphereGeometry(0.55, 14, 10), at: [2.9, 3.7, 0.9], color: '#ffcf33' },
    { g: new T.CylinderGeometry(0.62, 0.7, 0.3, 14), at: [-2.9, 0.15, 0.9], color: '#5a2a15' },
    { g: new T.CylinderGeometry(0.62, 0.7, 0.3, 14), at: [2.9, 0.15, 0.9], color: '#5a2a15' },
    { g: new T.CylinderGeometry(1.0, 1.3, 0.5, 18), at: [0, 0.25, 0.9], color: '#e0a800' },
    { g: new T.CylinderGeometry(0.18, 0.18, 1.2, 10), at: [0, 1.0, 0.9], color: '#a87a00' },
  ]);
  const gateGlow = F.glowPoints(S, 2, { size: 2.6 }); gateGlow.set(0, -2.9, 3.8, 0.9, '#ffd66b', 0.6); gateGlow.set(1, 2.9, 3.8, 0.9, '#ffd66b', 0.6); gateGlow.count(2); gateGlow.commit();

  /* ── the four sacks ── */
  const SACK_AT = { left: [-7.8, 0, 1.4], up: [0, 3.7, -4.5], right: [7.8, 0, 1.4], down: [0, 0, 5.7] };
  const SACK_SCALE = { left: 1, up: 0.82, right: 1, down: 0.92 };
  const sacks = {};
  for (const k of SACK_KEYS) {
    const col = RAIL_COL[k];
    const grp = S.group({ at: SACK_AT[k] });
    const inner = S.group({ parent: grp });
    const mesh = F.toy(S, [
      { g: new T.SphereGeometry(1.3, 20, 14), at: [0, 1.25, 0], s: [1, 1.02, 0.9], color: '#c99a5c' },
      { g: new T.CylinderGeometry(1.0, 1.25, 0.5, 18), at: [0, 0.35, 0], color: '#c99a5c' },
      { g: new T.CylinderGeometry(0.5, 0.72, 0.55, 16), at: [0, 2.55, 0], color: '#b58449' },
      { g: new T.CylinderGeometry(0.9, 0.5, 0.55, 16), at: [0, 3.0, 0], color: '#c99a5c' },
      { g: new T.CylinderGeometry(0.78, 0.78, 0.06, 16), at: [0, 3.28, 0], color: '#3d2416' },
      { g: new T.TorusGeometry(0.55, 0.11, 8, 20), at: [0, 2.62, 0], rot: [Math.PI / 2, 0, 0], color: col },
      { g: new T.CylinderGeometry(0.66, 0.66, 0.08, 24), at: [0, 1.3, 1.16], rot: [Math.PI / 2, 0, 0], color: col },
      { g: new T.CylinderGeometry(0.44, 0.44, 0.1, 24), at: [0, 1.3, 1.2], rot: [Math.PI / 2, 0, 0], color: '#ffffff' },
      // a little star on the patch
      { g: new T.CylinderGeometry(0.2, 0.2, 0.12, 5), at: [0, 1.3, 1.25], rot: [Math.PI / 2, 0, 0], color: col },
      // burlap stitches
      { g: new T.BoxGeometry(0.06, 1.4, 0.06), at: [-0.95, 1.2, 0.72], rot: [0, 0, 0.15], color: '#8a5a2a' },
      { g: new T.BoxGeometry(0.06, 1.4, 0.06), at: [0.95, 1.2, 0.72], rot: [0, 0, -0.15], color: '#8a5a2a' },
    ], { parent: inner });
    inner.scale.setScalar(SACK_SCALE[k]);
    sacks[k] = { key: k, grp, inner, mesh, base: V3(...SACK_AT[k]), sc: SACK_SCALE[k], wig: 0, gulp: 0, hop: 0, asleep: false,
      top: () => V3(grp.position.x, grp.position.y + 3.3 * SACK_SCALE[k] + inner.position.y, grp.position.z), data: null };
  }
  const sackShadows = S.blobs(5);
  SACK_KEYS.forEach((k, i) => sackShadows.set(i, SACK_AT[k][0], SACK_AT[k][2], 1.4));
  sackShadows.set(4, -4.4, 2.8, 0.9); sackShadows.count(5); sackShadows.commit();
  const sackGlow = F.glowPoints(S, 4, { size: 5.2 });
  SACK_KEYS.forEach((k, i) => sackGlow.set(i, SACK_AT[k][0], SACK_AT[k][1] + 1.6, SACK_AT[k][2] + 0.4, '#ffcf33', 0));
  sackGlow.count(4); sackGlow.commit();
  const glowK = { left: 0, up: 0, right: 0, down: 0 }, glowWant = { left: 0, up: 0, right: 0, down: 0 };

  // sack label pins: [key] LABEL + the sack's example word
  const PIN_AT = { left: (s) => V3(s.base.x, s.base.y + 3.6, s.base.z), up: (s) => V3(s.base.x + 2.0, s.base.y + 1.6, s.base.z + 0.6),
    right: (s) => V3(s.base.x, s.base.y + 3.6, s.base.z), down: (s) => V3(s.base.x + 1.9, s.base.y + 1.4, s.base.z) };
  const PIN_ANCHOR = { left: 'bottom', up: 'left', right: 'bottom', down: 'left' };
  for (const k of SACK_KEYS) {
    const s = sacks[k];
    s.pin = S.pin('', () => PIN_AT[k](s), { html: true, cls: 'npp-sack', anchor: PIN_ANCHOR[k] });
    s.pin.inner.style.setProperty('--sc', RAIL_COL[k]);
    s.zzz = S.pin('Zzz', () => V3(s.base.x - 1.2, s.base.y + 3.4 * s.sc, s.base.z), { cls: 'npp-zzz', anchor: 'bottom' });
    s.zzz.show(false);
  }
  function setSack(k, d) {
    const s = sacks[k]; s.data = d;
    const esc = (x) => String(x).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
    s.asleep = !d;
    s.pin.inner.classList.toggle('is-sleep', !d);
    s.pin.inner.classList.toggle('is-letter', !!(d && d.letter));
    s.zzz.show(!d);
    S.rail.off(k, !d);
    if (!d) { s.pin.set(`<span class="s25-key">${S.keycap(k)}</span> <span>ZZZ</span>`); setRail(k, '—'); return; }
    s.pin.set(`<span class="s25-key">${S.keycap(k)}</span><span>${esc(d.label)}${d.ex && !d.letter ? `<small>${esc(d.ex)}</small>` : ''}</span>`);
    setRail(k, d.label);
  }
  const glowSack = (k, on, hard) => {
    for (const x of SACK_KEYS) {
      const want = x === k && on;
      sacks[x].pin.inner.classList.toggle('is-glow', want);
      sacks[x].pin.inner.classList.toggle('is-hard', want && !!hard);
      glowWant[x] = want ? (hard ? 1 : 0.6) : 0;
    }
  };

  /* ── Pip ── */
  const pip = S.sprite({ draw: drawPip, w: 256, h2: 256, height: 3.3, mood: 'happy', at: [-4.4, 0, 2.8] });
  pip.obj.position.set(-4.4, 0, 2.8);

  /* ── the big envelope (DOM) ── */
  const doc = S.view.ownerDocument;
  const envEl = doc.createElement('div'); envEl.className = 'npp-env';
  const envTo = doc.createElement('div'); envTo.className = 'npp-env__to'; envTo.textContent = 'TO: NORTH POLE';
  const envStamp = doc.createElement('div'); envStamp.className = 'npp-env__stamp';
  const stampCv = doc.createElement('canvas'); stampCv.width = 120; stampCv.height = 120; envStamp.appendChild(stampCv);
  const envWord = doc.createElement('div'); envWord.className = 'npp-env__word';
  const envRead = doc.createElement('div'); envRead.className = 'npp-env__read s25-pill';
  envEl.append(envTo, envStamp, envWord, envRead);
  const GATE = V3(0, 2.9, 0.9);
  const envPos = GATE.clone();
  const env = S.pin(envEl, () => envPos, { anchor: 'center' });
  env.show(false);
  const envFx = { s: 1, r: 0 };
  function setReadPin(k) { envRead.innerHTML = `<span class="s25-key">${S.keycap(k)}</span> READ IT`; }
  setReadPin('space');
  function setPic(name) {
    const g = stampCv.getContext('2d');
    envStamp.style.display = name ? '' : 'none';
    if (name) drawPic(g, name, 120, 120);
  }
  const escH = (x) => String(x).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
  function showItem(it) {
    envWord.classList.toggle('is-sentence', it.kind === 'kinds');
    if (it.kind === 'kinds') envWord.innerHTML = escH(it.sentence).replace(/\*\*(.+?)\*\*/, '<b>$1</b>');
    else if (it.kind === 'smudge') envWord.innerHTML = escH(it.shown).replace('_', '<span class="npp-smudge" aria-label="missing letter"></span>');
    else envWord.textContent = it.word;
    setPic(it.kind === 'rhyme' ? null : it.kind === 'smudge' ? it.pic : null);
    if (it.kind === 'rhyme') setPic(PIC_OF[it.word] || null);
    envEl.classList.remove('is-new'); void envEl.offsetWidth; envEl.classList.add('is-new');
  }
  const PIC_OF = { glow: 'star', bright: 'star', light: 'star', see: null, bee: null, three: 'tree', ski: 'sled', shell: null, tell: 'bell', night: 'moon', white: 'snow', flight: 'moon', kite: null };

  /* ── flights (game time) ── */
  const flights = [];
  function fly(from, to, ms, h, onStep, moveEnv = true) {
    return new Promise((done) => flights.push({ from: from.clone(), to: to.clone(), t: 0, dur: ms / 1000, h, onStep, done, moveEnv }));
  }

  /* ── state ── */
  const G = {
    phase: 'intro', li: 0, startLevel: Math.max(1, Math.min(4, Number(ctx.level) || 1)), level: null, idx: 0, item: null,
    busy: false, misses: 0, itemMisses: 0, sorted: 0, total: 0, stars: [], completed: false, correct: 0, hintStep: 0,
    lastShout: -9, silly: 0, sentence: {}, sentenceDirty: false,
  };
  let alive = true;
  const hints = kit.hint([]);

  /* ── BEND panel (created before the key handlers) ── */
  let bend = null;
  const VOICES = { NORMAL: { pitch: 1, rate: 0.95 }, ELF: { pitch: 1.5, rate: 1.05 }, SANTA: { pitch: 0.6, rate: 0.85 }, ROBOT: { pitch: 1.0, rate: 0.8 } };
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'voice', label: 'VOICE', values: ['NORMAL', 'ELF', 'SANTA', 'ROBOT'], value: 'NORMAL', onChange: () => { if (sentenceFull()) readSentence(); } },
      { id: 'places', label: 'PLACES', values: ['WINTER', 'SPACE', 'HOME'], value: 'WINTER', onChange: () => { G.sentence.place = null; renderSentence(); } },
      { id: 'frame', label: 'SENTENCE', values: ['LONG', 'SHORT'], value: 'LONG', onChange: () => { applyFrame(); } },
      { id: 'auto', label: 'AUTO READ', values: [true, false], value: true },
      { id: 'readKey', label: 'READ KEY', type: 'key', values: ['space', 'w', 'a', 's', 'd'], value: 'space', onChange: (v) => setReadPin(v) },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); bend.set('reset', '—'); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'right' });
  }

  /* ── core: present, throw, judge ── */
  function sackFor(k) { return (G.item && G.item.sacks) ? G.item.sacks[k] : G.level && G.level.sacks ? G.level.sacks[k] : null; }
  function bulbsTo(n) { const lit = Math.round((n / Math.max(1, G.total)) * NB); for (let i = 0; i < NB; i++) bulbs.setLit(i, i < lit); }

  function say(text, o) { try { return sfx.say(text, o); } catch (_) { kit.hud.caption(text); return Promise.resolve(false); } }

  async function present(my) {
    const it = G.level.items[G.idx];
    G.item = it; G.itemMisses = 0; G.hintStep = 0;
    S.notYet.reset && S.notYet.reset();
    // sacks for this letter
    for (const k of SACK_KEYS) setSack(k, sackFor(k) || null);
    glowSack(null, false);
    // slide the belt + pop the letter up at the gate
    belt.queue = G.level.items.length - G.idx;
    const sh = { k: 1 }; belt.shift = 1;
    kit.tween(sh, { k: 0 }, 380, 'out');
    const offB = S.onFrame(() => { belt.shift = sh.k; paintBelt(); if (sh.k <= 0.001) offB(); });
    sfx.noise(0.12, { filter: 1800, gain: 0.05 });
    const from = V3(BELT.x1 - 0.8, BELT.y + 0.6, BELT.z);
    envFx.s = 0.25; envFx.r = -20;
    showItem(it); env.show(true);
    await fly(from, GATE, 420, 1.6, (k) => { envFx.s = 0.25 + 0.75 * k; envFx.r = -20 * (1 - k); });
    if (!alive || my !== run) return;
    envFx.s = 1; envFx.r = 0;
    sfx.note(72, 0.08, 'triangle', 0.1);
    pip.setMood('happy'); pip.hop(0.4, 280);
    readIt();
    hints.set([LEVELS[G.level.n - 1].hint1, 'Listen: each sack says its word next to yours.', 'Look for the glowing sack!']);
    if (G.level.n === 1) glowSack(it.answer, true);
    G.busy = false;
  }

  function readIt() {
    const it = G.item; if (!it) return;
    if (remix) { readSentence(); return; }
    say(it.say);
    S.rail.flash('space');
  }

  async function choose(k) {
    const it = G.item, sack = sackFor(k);
    if (!it || G.busy) return;
    if (!sack) {   // a sleeping sack: it snores, nothing else
      sacks[k].wig = 0.5; sfx.note(45, 0.25, 'sine', 0.08); kit.hud.caption('Zzz… this sack is asleep.');
      S.notYet(k, { right: it.answer }); return;
    }
    const right = k === it.answer;
    // guided (L1) or second miss: no throw, just a not-yet and the glow
    if (!right && (G.level.n === 1 || G.itemMisses >= 1)) {
      S.notYet(k, { right: it.answer });
      sacks[k].wig = 0.6;
      if (G.level.n === 1) say(wrongLine(it, sack));
      glowSack(it.answer, true, true);
      return;
    }
    G.busy = true;
    const my = run;
    pip.setMood('proud'); pip.squash(0.25);
    if (it.kind === 'smudge') {
      // stamp the letter into the word first
      const sm = envWord.querySelector('.npp-smudge, .npp-stamp');
      const st = doc.createElement('span'); st.className = 'npp-stamp' + (right ? '' : ' is-off'); st.textContent = sack.letter;
      if (sm) sm.replaceWith(st);
      sfx.drum('snare', 0.25);
      if (!right) {
        G.misses++; G.itemMisses++; S.hud.set('tries', String(G.misses)); S.hud.flash('tries');
        sacks[k].wig = 1; sfx.sweep(300, 700, 0.15);
        pip.setMood('puzzled');
        await say(wrongLine(it, sack)); await kit.after(1300);
        if (!alive || my !== run) return;
        st.classList.add('is-peel'); await kit.after(450);
        if (!alive || my !== run) return;
        const blob = doc.createElement('span'); blob.className = 'npp-smudge'; st.replaceWith(blob);
        glowSack(it.answer, true, true);
        G.busy = false; return;
      }
      say(it.word); await kit.after(700);
      if (!alive || my !== run) return;
    }
    // the throw: a 0.5 s arc into the sack
    sfx.sweep(500, 900, 0.18);
    const to = sacks[k].top();
    await fly(GATE, to, 500, 3.2, (q) => { envFx.s = 1 - 0.78 * q; envFx.r = q * (k === 'left' ? -40 : 40); });
    if (!alive || my !== run) return;
    if (right) {
      env.show(false);
      sacks[k].gulp = 1;
      sfx.drum('kick', 0.4);
      sfx.good();
      S.burst(to, { count: 22, colors: [RAIL_COL[k], ...F.GOLD_BURST], up: 4, speed: 3.5, size: 0.7 });
      G.sorted++; G.correct++;
      bulbsTo(G.sorted);
      S.hud.set('mail', `${G.sorted}/${G.total}`); S.hud.flash('mail');
      pip.setMood('happy');
      if (G.correct % 4 === 0 && S.time - G.lastShout > 3) { G.lastShout = S.time; S.shout(kit.praise(), to, { color: F.HOLIDAY.gold, size: 46 }); }
      glowSack(null, false);
      await say(rightLine(it, sack));
      await kit.after(it.kind === 'kinds' ? 500 : 350);
      if (!alive || my !== run) return;
      next(my);
    } else {
      // hiccup back to the gate, say the contrast, glow the right sack
      G.misses++; G.itemMisses++; S.hud.set('tries', String(G.misses)); S.hud.flash('tries');
      sacks[k].wig = 1;
      sfx.sweep(300, 700, 0.15);
      S.burst(to, { count: 8, colors: F.SNOW_BURST, up: 2, speed: 2, size: 0.5 });
      pip.setMood('puzzled');
      await fly(to, GATE, 520, 2.2, (q) => { envFx.s = 0.22 + 0.78 * q; envFx.r = (1 - q) * 30; });
      if (!alive || my !== run) return;
      envFx.s = 1; envFx.r = 0;
      glowSack(it.answer, true);
      say(wrongLine(it, sack));
      G.busy = false;
    }
  }

  function next(my) {
    G.idx++;
    if (G.idx >= G.level.items.length) { levelDone(my); return; }
    present(my);
  }

  function hint() {
    if (G.phase !== 'play' || !G.item || remix) return;
    hints.next();
    G.hintStep = Math.min(3, G.hintStep + 1);
    const it = G.item;
    if (G.hintStep === 1) { readIt(); return; }
    if (G.hintStep === 2) {
      // each sack says its example next to the word
      const lines = [];
      for (const k of SACK_KEYS) {
        const s = sackFor(k); if (!s) continue;
        sacks[k].wig = 0.35;
        if (it.kind === 'rhyme') lines.push(`${cap(s.ex)}… ${it.word}.`);
        else if (it.kind === 'smudge') lines.push(`${it.shown.replace('_', s.letter)}?`);
        else lines.push(`${cap(it.word)}: ${s.ex}?`);
      }
      say(lines.join(' '));
      return;
    }
    glowSack(it.answer, true, true);
    S.burst(sacks[it.answer].top(), { count: 18, colors: F.SNOW_BURST, up: 3, speed: 2, size: 0.6 });
    sfx.noise(0.15, { filter: 3000, gain: 0.06 });
  }

  /* ── levels ── */
  let run = 0;
  async function startLevel(n) {
    const my = ++run;
    G.level = buildLevel(n, rnd);
    G.idx = 0; G.misses = 0; G.sorted = 0; G.correct = 0; G.total = G.level.items.length; G.busy = true;
    S.hud.set('mail', `0/${G.total}`); S.hud.set('tries', '0');
    bulbsTo(0);
    for (const k of SACK_KEYS) setSack(k, (G.level.sacks && G.level.sacks[k]) || (G.level.mode === 'smudge' ? { label: '?', letter: '?' } : null));
    belt.queue = G.total; belt.shift = 0; paintBelt();
    const L = LEVELS[n - 1];
    G.phase = 'card';
    await S.card({ kicker: `LEVEL ${n} OF 4`, title: L.title, lines: [...L.lines, { text: n === 1 ? 'The glowing sack is the right one. Touch its pad!' : 'Touch a sack pad to throw. SPACE reads it again.', small: true }],
      keys: [{ key: 'space', label: 'GO', primary: true }] });
    if (!alive || my !== run) return;
    G.phase = 'play';
    present(my);
  }

  async function levelDone(my) {
    G.phase = 'payoff'; G.item = null;
    glowSack(null, false);
    const n = G.level.n;
    const stars = n === 1 ? 3 : kit.rate(G.misses, 1, 4);
    G.stars.push(stars);
    ctx.progress((n - G.startLevel + 1) / (4 - G.startLevel + 1), `level ${n}: ${stars} stars`);
    await sleighRun(my);
    if (!alive || my !== run) return;
    G.phase = 'card';
    const last = n >= 4;
    await S.card({ kicker: `LEVEL ${n} DONE`, title: last ? 'All Sorted!' : kit.praise(), stars: [stars, 3],
      lines: [`${G.total} letters sorted${n === 1 ? '' : `, ${G.misses} ${G.misses === 1 ? 'bounce' : 'bounces'}`}.`, last ? 'Santa has every letter. Merry Makey!' : 'More mail is coming down the chute!'],
      keys: [{ key: 'space', label: last ? 'DONE' : 'NEXT', primary: true }] });
    if (!alive || my !== run) return;
    if (last) { finish(); return; }
    startLevel(n + 1);
  }

  // round payoff: the full sacks hop out the window onto Santa's sleigh, which zooms off with sleigh bells
  const sl = F.sleigh(S, { at: [-14, 5.2, -11], ry: 0, scale: 0.75 });
  sl.obj.visible = false;
  async function sleighRun(my) {
    sl.obj.visible = true; sl.obj.position.set(-9, 3.4, -10); sl.obj.rotation.set(0, 0, 0);
    const p = sl.obj.position;
    await kit.tween(p, { x: -1.5 }, 700, 'out');
    if (!alive || my !== run) return;
    const up = SACK_KEYS.filter((k) => !sacks[k].asleep);
    F.playJingle(sfx, 'bells');
    S.shout('TO THE SLEIGH!', V3(0, 8, -2), { color: '#ffffff', size: 44 });
    await Promise.all(up.map((k, i) => kit.after(i * 160).then(async () => {
      if (!alive || my !== run) return;
      const s = sacks[k], start = s.grp.position.clone();
      sfx.note(67 + i * 3, 0.12, 'triangle', 0.1);
      await fly(start, V3(p.x - 0.6 + i * 0.4, p.y + 1.4, p.z), 650, 4.5, (q, at) => { s.grp.position.copy(at); s.grp.scale.setScalar(1 - 0.6 * q); }, false);
      if (!alive) return;
      s.grp.visible = false;
    })));
    if (!alive || my !== run) return;
    let t0 = S.time;
    const offC = S.onFrame((dt, t) => bulbs.chase(t));
    sfx.noise(0.3, { filter: 5000, gain: 0.05 });
    await kit.tween(p, { x: 16, y: 11 }, 1200, 'in');
    void t0;
    offC();
    sl.obj.visible = false;
    if (!alive || my !== run) return;
    // empty sacks pop back with a snow puff
    for (const k of SACK_KEYS) { const s = sacks[k]; s.grp.position.copy(s.base); s.grp.scale.setScalar(1); s.grp.visible = true; S.burst(s.top(), { count: 10, colors: F.SNOW_BURST, up: 2.5, speed: 2, size: 0.55 }); }
    bulbsTo(G.total);
    await kit.after(400);
  }

  function finish() {
    if (G.completed) return;
    G.completed = true; G.phase = 'done';
    const avg = G.stars.length ? Math.round(G.stars.reduce((a, b) => a + b, 0) / G.stars.length) : 3;
    ctx.complete({ stars: Math.max(1, Math.min(3, avg)), score: G.stars.reduce((a, b) => a + b, 0) * 100 });
  }

  /* ── remix: the Silly Sentence Machine ── */
  const SILLY_SACKS = { left: { label: 'THING', id: 'thing', ex: 'reindeer' }, up: { label: 'ACTION', id: 'action', ex: 'giggle' }, right: { label: 'DESCRIBE', id: 'describe', ex: 'fuzzy' }, down: { label: 'PLACE', id: 'place', ex: 'on the roof' } };
  function frameSlots() { return bend && bend.get('frame') === 'SHORT' ? ['thing', 'action'] : ['describe', 'thing', 'action', 'place']; }
  function sentenceFull() { return frameSlots().every((s) => G.sentence[s]); }
  function sentenceText() {
    const w = G.sentence;
    return bend && bend.get('frame') === 'SHORT' ? `The ${w.thing} can ${w.action}.` : `The ${w.describe} ${w.thing} likes to ${w.action} ${w.place}.`;
  }
  function renderSentence() {
    const slot = (id) => { const k = Object.keys(SILLY_SACKS).find((x) => SILLY_SACKS[x].id === id); const w = G.sentence[id];
      return `<span class="npp-slot${w ? ' is-full' : ''}" style="--sc:${RAIL_COL[k]}">${w ? escH(w) : SILLY_SACKS[k].label}</span>`; };
    envWord.classList.add('is-sentence');
    envWord.innerHTML = bend && bend.get('frame') === 'SHORT'
      ? `The ${slot('thing')} can ${slot('action')}.`
      : `The ${slot('describe')} ${slot('thing')} likes to ${slot('action')} ${slot('place')}.`;
  }
  function applyFrame() {
    const slots = frameSlots();
    for (const k of SACK_KEYS) setSack(k, slots.includes(SILLY_SACKS[k].id) ? SILLY_SACKS[k] : null);
    renderSentence();
  }
  function readSentence() {
    if (!sentenceFull()) { kit.hud.caption('Fill every blank first: touch the sacks!'); return; }
    const v = VOICES[(bend && bend.get('voice')) || 'NORMAL'] || VOICES.NORMAL;
    say(sentenceText(), { pitch: v.pitch, rate: v.rate });
    S.rail.flash('space');
    pip.setMood('happy'); pip.hop(0.5, 300);
    if (G.sentenceDirty) {
      G.sentenceDirty = false; G.silly++;
      S.hud.set('mail', String(G.silly)); S.hud.flash('mail');
      bulbsTo(Math.min(G.total, G.silly));
      S.burst(GATE.clone().add(V3(0, 1.5, 0)), { count: 22, colors: F.XMAS_BURST, up: 4, speed: 3.5, size: 0.7 });
      if (G.silly === 5) toyGoal();
    }
  }
  async function toyGoal() {
    ctx.progress(1, '5 silly sentences');
    F.playJingle(sfx, 'bells');
    S.shout('SILLY MAIL!', V3(0, 8, -2), { color: '#ffffff', size: 50 });
    await kit.after(1400);
    if (!alive || G.completed) return;
    const prev = G.phase; G.phase = 'card';
    await S.card({ kicker: 'SILLY SENTENCE MACHINE', title: 'Five Silly Letters!', stars: [3, 3], lines: ['You built 5 sentences from 4 sacks.', { text: 'Keep going, or CLICK to bend the voice and places!', small: true }],
      keys: [{ key: 'space', label: 'MORE', primary: true }] });
    if (!alive) return;
    finish();
    G.phase = prev === 'card' ? 'play' : 'play';
  }
  async function pull(k) {
    const s = sacks[k];
    if (s.asleep) { s.wig = 0.5; sfx.note(45, 0.25, 'sine', 0.08); kit.hud.caption('Zzz… SHORT sentences skip this sack.'); return; }
    const id = SILLY_SACKS[k].id;
    const list = id === 'place' ? CONTENT.silly.places[(bend && bend.get('places')) || 'WINTER'] : CONTENT.silly[id];
    let w = list[Math.floor(rnd() * list.length)];
    if (w === G.sentence[id]) w = list[(list.indexOf(w) + 1) % list.length];
    G.sentence[id] = w; G.sentenceDirty = true;
    s.gulp = 0.7; pip.setMood('proud'); pip.squash(0.2);
    sfx.note(60 + SACK_KEYS.indexOf(k) * 4, 0.12, 'triangle', 0.12);
    S.burst(s.top(), { count: 12, colors: [RAIL_COL[k], '#ffffff'], up: 3.5, speed: 2.5, size: 0.6 });
    renderSentence();
    if (sentenceFull()) { if (bend.get('auto')) { await kit.after(250); if (alive) readSentence(); } }
    else say(w);
  }

  /* ── input ── */
  const ok = () => alive && G.phase === 'play' && !S.cardOpen && !(bend && bend.busy);
  const offs = [
    keys.on(SACK_KEYS, (k) => { if (!ok()) return; if (remix) pull(k); else choose(k); }),
    keys.on(['space', 'click', 'w', 'a', 's', 'd'], (k) => {
      if (!ok()) return;
      if (remix) { if (k === 'click') return; if (k === 'space' || k === bend.get('readKey')) readSentence(); return; }
      if (k === 'space' || k === 'click') { readIt(); pip.squash(0.15); }
    }),
    keys.on('f', () => { if (!alive || S.cardOpen) return; if (remix) { if (G.phase === 'play') kit.hud.message('Touch each sack, then READ IT!'); return; } hint(); }),
  ];

  /* ── frame ── */
  S.onFrame((dt, t) => {
    const rm = S.reducedMotion;
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      f.t += dt / f.dur;
      const k = Math.min(1, f.t), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const at = V3(f.from.x + (f.to.x - f.from.x) * e, f.from.y + (f.to.y - f.from.y) * e + Math.sin(Math.PI * k) * f.h, f.from.z + (f.to.z - f.from.z) * e);
      if (f.onStep) f.onStep(k, at);
      if (f.moveEnv) envPos.copy(at);
      if (k >= 1) { flights.splice(i, 1); f.done(); }
    }
    envEl.style.transform = `scale(${envFx.s.toFixed(3)}) rotate(${envFx.r.toFixed(1)}deg)`;
    for (const k of SACK_KEYS) {
      const s = sacks[k];
      s.wig = Math.max(0, s.wig - dt * 1.4);
      s.gulp = Math.max(0, s.gulp - dt * 2.2);
      const w = rm ? 0 : Math.sin(t * 14) * 0.18 * s.wig;
      s.inner.rotation.z = w;
      const g = s.gulp, sq = rm ? g * 0.3 : g;
      s.inner.scale.set(s.sc * (1 + 0.22 * Math.sin(sq * Math.PI)), s.sc * (1 - 0.16 * Math.sin(sq * Math.PI)), s.sc * (1 + 0.22 * Math.sin(sq * Math.PI)));
      s.inner.rotation.y = s.asleep ? 0 : (rm ? 0 : Math.sin(t * 0.8 + s.base.x) * 0.06);
      // glow eases toward its target; a slow 0.8 Hz swell when lit (well under 3 Hz)
      glowK[k] += (glowWant[k] - glowK[k]) * Math.min(1, dt * 6);
      const swell = rm ? 1 : 0.75 + 0.25 * Math.sin(t * 5);
      sackGlow.dim(SACK_KEYS.indexOf(k), glowK[k] * swell);
    }
    sackGlow.commit();
  });

  /* ── start ── */
  async function start() {
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => { if (SACK_KEYS.includes(k)) { sacks[k].gulp = 0.8; sfx.drum('kick', 0.3); } else sfx.note(76, 0.12, 'triangle', 0.12); } });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    if (remix) {
      await S.card({ kicker: 'NORTH POLE POST · BEND', title: 'Silly Sentences', lines: [
        'Make it from: 4 paper-bag sacks with foil patches.',
        'Each sack drops a word into the letter.',
        { text: 'SPACE reads it. CLICK bends the voice!', small: true }], keys: [{ key: 'space', label: 'PLAY', primary: true }] });
      if (!alive) return;
      G.total = 5; bulbsTo(0);
      applyFrame();
      setReadPin(bend.get('readKey'));
      envFx.s = 1; env.show(true); envEl.classList.add('is-new');
      setPic('gift');
      G.phase = 'play';
      bend.locked = false;
      kit.hud.message('Touch the 4 sacks! CLICK opens BEND');
      return;
    }
    await S.card({ kicker: 'NORTH POLE POST', title: 'Sort the Mail!', lines: [
      'Make it from: 4 paper-bag sacks with a foil patch, one on each arrow.',
      'Read each letter, then toss it into the right sack.',
      { text: 'SPACE (or CLICK) reads it again. Nothing is timed!', small: true }], keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    startLevel(G.startLevel);
  }

  const hooks = {
    state: () => ({
      phase: G.phase, level: G.level ? G.level.n : G.startLevel, idx: G.idx, total: G.total, sorted: G.sorted, misses: G.misses, busy: G.busy,
      word: G.item ? G.item.word : null, answerKey: G.item && !G.busy ? G.item.answer : null, stars: G.stars.slice(), completed: G.completed,
      silly: G.silly, sentence: remix ? (sentenceFull() ? sentenceText() : null) : null, card: !!S.cardOpen, bendOpen: !!(bend && bend.busy), calls: S.stats().calls,
    }),
    get level() { return G.level ? G.level.n : G.startLevel; },
    win() { S.closeCard(); run++; finish(); },
    async bot() {
      const press = (k) => keys.press(k, 50);
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await press(k); await kit.after(90); } await kit.after(300); continue; }
        if (G.phase !== 'play') { await kit.after(120); continue; }
        if (remix) {
          for (const k of frameSlots().map((id) => Object.keys(SILLY_SACKS).find((x) => SILLY_SACKS[x].id === id))) { await press(k); await kit.after(450); }
          if (!bend.get('auto')) { await press('space'); }
          await kit.after(600);
          continue;
        }
        const st = hooks.state();
        if (!st.answerKey) { await kit.after(100); continue; }
        await kit.after(400);
        if (G.busy || !G.item) continue;
        await press(G.item.answer);
        await kit.after(200);
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false; run++;
      for (const off of offs) off();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
