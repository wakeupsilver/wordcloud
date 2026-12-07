// MAKEY HOLIDAY — play/games/north-pole-post-data.js
// North Pole Post: every word list, the level builders, the sack lines and a selfTest(). Pure ES module with no
// imports, so Node can run it:  node -e "import('./play/games/north-pole-post-data.js').then(m => console.log(m.selfTest()))"

/** Tiny seeded random (same as festive.js mulberry). */
export function mulberry(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ───────────────────────────── content (pure data, self-tested) ───────────────────────────── */

export const SACK_KEYS = ['left', 'up', 'right', 'down'];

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
    thing: { label: 'THING', key: 'left', say: 'a thing', tag: 'hold it', pic: 'gift', items: [
      'The **sled** is fast.', 'My **mitten** is red.', 'A **reindeer** can fly.', 'This **cookie** is warm.', 'Santa climbs the **chimney**.',
      'Our **snowman** has a hat.', 'The **elf** is busy.', 'I lost my **scarf**.', 'Light the **candle**.', 'Look at the **star**!'] },
    action: { label: 'ACTION', key: 'up', say: 'an action', tag: 'do it', pic: 'sled', items: [
      'We **sing** loudly.', 'Dad will **bake** bread.', 'I **shiver** in the snow.', "Let's **build** a fort.", '**Throw** the snowball!',
      'Puppies **wiggle**.', 'Elves **giggle** a lot.', 'We **skate** on the pond.', 'Owls **hoot** at night.', 'Snowflakes **fall** softly.'] },
    describe: { label: 'DESCRIBE', key: 'right', say: 'a describing word', tag: 'how it is', pic: 'star', items: [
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
    // never the same word twice in a round (snow is in the table twice)
    const seen = new Set(), items = [];
    for (const row of shuffle(C.smudge, rnd)) { if (seen.has(row[0])) continue; seen.add(row[0]); items.push(row); if (items.length >= C.smudgePerRound) break; }
    return { n, mode: 'smudge', sacks: null, items: items.map(([word, shown, choices, ans, pic]) => {
      const letters = shuffle(choices.split(''), rnd);
      const sacks = {};
      SACK_KEYS.forEach((k, i) => { sacks[k] = { label: letters[i].toUpperCase(), letter: letters[i] }; });
      return { kind: 'smudge', word, shown, say: word, answer: SACK_KEYS[letters.indexOf(ans)], letter: ans, pic, sacks };
    }) };
  }
  // n === 4: word kinds
  const sacks = {};
  for (const [id, K] of Object.entries(C.kinds)) sacks[K.key] = { label: K.label, ex: K.say, tag: K.tag, pic: K.pic, kindId: id };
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
  // near-miss real words: if a wrong choice spelled one of these, the item would have two answers
  const reallyReal = new Set(['slid', 'stir', 'stem', 'eel', 'elk', 'mean', 'moan', 'wash', 'know', 'now', 'mow', 'bow', 'pow', 'sold', 'held', 'fist', 'tree', 'drum', 'dream', 'cindy', 'sniff', 'snow']);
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
      const L = buildLevel(n, mulberry(r + n * 100));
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

