// MAKEY HOLIDAY — play/games/jingle-jam.js  ·  "Jingle Jam" (docs/GAME-DESIGN.md §2)
// A banana-piano bell choir. Five foil pads are five big bells on a wooden bell rack, laid out like the board:
//   ↑ F (top) · ← C  SPACE E  → G (middle row = a C major chord) · ↓ D (bottom).  CLICK = the sleigh-bell shaker.
// The elf choir rings a tune, you ring it back. No timing window anywhere: the music waits for you.
//   L1 Meet the Bells (guided scale + "Three Snowmen", unfailable) · L2 Echo Elves (8 Jingle Bells calls, from memory)
//   L3 Ring the Whole Song (51 notes, follow the glow, JINGLE! marks on CLICK) · L4 Lead the Band (the band follows YOUR tempo).
// Remix (BEND) = "Bell Lab": all 9 pads ring (W ↑ A / ← SPACE → / S ↓ D), a loop recorder lives in the BEND panel,
// and a Twinkle Twinkle ribbon to follow if you like. Stretch goals not built: L5 Duet (2P) and LOOP overdub.

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'jingle-jam', title: 'Jingle Jam', pathway: 'holiday',
  controls: ['left', 'down', 'space', 'up', 'right', 'click'],
  holds: [],
  modes: ['play', 'remix'],
};

/* ───────────────────────────── music (all public domain), [midi, beats] ───────────────────────────── */

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, C5 = 72, G3 = 55, A3 = 57;
// Jingle Bells chorus (J. Pierpont, 1857). 51 notes, 64 beats = 16 bars of 4.
export const JINGLE = [
  [E4, 1], [E4, 1], [E4, 2], [E4, 1], [E4, 1], [E4, 2], [E4, 1], [G4, 1], [C4, 1.5], [D4, 0.5], [E4, 4],                       // Jingle bells, jingle bells, jingle all the way
  [F4, 1], [F4, 1], [F4, 1.5], [F4, 0.5], [F4, 1], [E4, 1], [E4, 1], [E4, 0.5], [E4, 0.5], [E4, 1], [D4, 1], [D4, 1], [E4, 1], [D4, 2], [G4, 2], // Oh what fun it is to ride in a one-horse open sleigh, hey!
  [E4, 1], [E4, 1], [E4, 2], [E4, 1], [E4, 1], [E4, 2], [E4, 1], [G4, 1], [C4, 1.5], [D4, 0.5], [E4, 4],
  [F4, 1], [F4, 1], [F4, 1.5], [F4, 0.5], [F4, 1], [E4, 1], [E4, 1], [E4, 0.5], [E4, 0.5], [G4, 1], [G4, 1], [F4, 1], [D4, 1], [C4, 4],
];
export const JINGLE_MARKS = [10, 25, 36, 50];                 // note indexes after which a "JINGLE!" (CLICK) cue appears
// the chorus chords, one per bar: C C C C | F C D7 G7 | C C C C | F C G7 C
export const JINGLE_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'];
// Level 2 calls: slices of the chorus [from, to) → [E,E,E] [E,E,E] [E,G,C,D,E] [F,F,F,F] [F,E,E,E,E] [E,D,D,E] [D,G] [G,G,F,D,C]
export const CALLS = [[0, 3], [3, 6], [6, 11], [11, 15], [15, 20], [20, 24], [24, 26], [46, 51]];
// Deck the Halls (Welsh trad.), adapted to 5 bells: the original last bar "C B3 C" becomes "C D C". 16 beats.
export const DECK = [[G4, 1.5], [F4, 0.5], [E4, 1], [D4, 1], [C4, 1], [D4, 1], [E4, 1], [C4, 1],
  [D4, 0.5], [E4, 0.5], [F4, 0.5], [D4, 0.5], [E4, 1.5], [D4, 0.5], [C4, 1], [D4, 1], [C4, 2]];
export const DECK_CHORDS = ['C', 'C', 'G', 'C'];
// Ode to Joy / "Joyful, Joyful" (Beethoven, 1824). 32 beats.
export const ODE = [[E4, 1], [E4, 1], [F4, 1], [G4, 1], [G4, 1], [F4, 1], [E4, 1], [D4, 1], [C4, 1], [C4, 1], [D4, 1], [E4, 1], [E4, 1.5], [D4, 0.5], [D4, 2],
  [E4, 1], [E4, 1], [F4, 1], [G4, 1], [G4, 1], [F4, 1], [E4, 1], [D4, 1], [C4, 1], [C4, 1], [D4, 1], [E4, 1], [D4, 1.5], [C4, 0.5], [C4, 2]];
export const ODE_CHORDS = ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'G'];      // the last bar resolves to C on its final note
export const CHORD = { C: [48, 55, 64], F: [53, 57, 65], G: [43, 55, 59, 65], D7: [50, 54, 60] };   // soft pad voicings (G = G7)
// Level 1 "Three Snowmen" (Hot Cross Buns, trad.)
export const SNOWMEN = [[E4, 1], [D4, 1], [C4, 2], [E4, 1], [D4, 1], [C4, 2]];
// BEND / 9-pad only: Twinkle Twinkle (trad.). A = the W pad
export const TWINKLE = [[C4, 1], [C4, 1], [G4, 1], [G4, 1], [A4, 1], [A4, 1], [G4, 2], [F4, 1], [F4, 1], [E4, 1], [E4, 1], [D4, 1], [D4, 1], [C4, 2]];

/* ───────────────────────────── bells ───────────────────────────── */

const INK = '#1f1a2e';
// key → the bell it rings in PLAY (and in BEND with the MAJOR scale). Board layout: W ↑ A / ← SPACE → / S ↓ D
export const BELLS = [
  { key: 'left',  m: C4, name: 'C', color: '#ff3b4f', x: -6.6, tier: 1, s: 1.0 },
  { key: 'down',  m: D4, name: 'D', color: '#ff8a1e', x: 0,    tier: 0, s: 0.92 },
  { key: 'space', m: E4, name: 'E', color: '#ffcf33', x: 0,    tier: 1, s: 1.2 },
  { key: 'up',    m: F4, name: 'F', color: '#2fbf6e', x: 0,    tier: 2, s: 0.92 },
  { key: 'right', m: G4, name: 'G', color: '#2e8bff', x: 6.6,  tier: 1, s: 1.0 },
  // back pins: BEND only
  { key: 'w', m: A4, name: 'A', color: '#9a47ff', x: -6.6, tier: 2, s: 0.86, back: true },
  { key: 'a', m: C5, name: 'C', color: '#ff5fa2', x: 6.6,  tier: 2, s: 0.8,  back: true },
  { key: 's', m: G3, name: 'G', color: '#2ee6e6', x: -6.6, tier: 0, s: 1.0,  back: true },
  { key: 'd', m: A3, name: 'A', color: '#8ef0d0', x: 6.6,  tier: 0, s: 0.96, back: true },
];
const FRONT = ['left', 'down', 'space', 'up', 'right'];
export const KEY_OF = { [C4]: 'left', [D4]: 'down', [E4]: 'space', [F4]: 'up', [G4]: 'right', [A4]: 'w', [C5]: 'a', [G3]: 's', [A3]: 'd' };
// BEND scales: midi per key
export const SCALES = {
  MAJOR:      { left: 60, down: 62, space: 64, up: 65, right: 67, w: 69, a: 72, s: 55, d: 57 },
  PENTATONIC: { left: 60, down: 62, space: 64, up: 67, right: 69, w: 72, a: 74, s: 55, d: 57 },
  MINOR:      { left: 60, down: 62, space: 63, up: 65, right: 67, w: 68, a: 72, s: 55, d: 56 },
};
const NAME = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const noteName = (m) => NAME[((m % 12) + 12) % 12];
// a diatonic third below (the choir's harmony line), in C major
const THIRD_BELOW = { 60: 57, 62: 59, 64: 60, 65: 62, 67: 64, 69: 65, 72: 69, 55: 52, 57: 53 };

/** Turn a [midi, beats] list into steps { key, m, beats, beat (start), bar, barStart }. */
export function stepsOf(song, chords) {
  let b = 0;
  return song.map(([m, beats], i) => {
    const st = { i, key: KEY_OF[m], m, beats, beat: b, bar: Math.floor(b / 4 + 1e-6), barStart: Math.abs(b / 4 - Math.round(b / 4)) < 1e-6 };
    if (chords && st.barStart) st.chord = chords[st.bar];
    b += beats;
    return st;
  });
}
const beatsOf = (song) => song.reduce((s, n) => s + n[1], 0);

/** Content checks (Node can run it): note counts, beats per bar, marks at line ends, calls = the spec's calls. */
export function selfTest() {
  const errs = [];
  const ok = (c, m) => { if (!c) errs.push(m); };
  ok(JINGLE.length === 51, 'JINGLE must be 51 notes, is ' + JINGLE.length);
  ok(beatsOf(JINGLE) === 64, 'JINGLE must be 64 beats');
  let b = 0; const lineEnds = [];
  JINGLE.forEach(([, d], i) => { b += d; if (b % 16 === 0) lineEnds.push(i); });
  ok(JSON.stringify(lineEnds) === JSON.stringify(JINGLE_MARKS), 'JINGLE marks must sit at line ends: ' + lineEnds);
  ok(stepsOf(JINGLE).filter((s) => s.barStart).length === 16 && JINGLE_CHORDS.length === 16, 'JINGLE = 16 bars');
  const want = [['E', 'E', 'E'], ['E', 'E', 'E'], ['E', 'G', 'C', 'D', 'E'], ['F', 'F', 'F', 'F'], ['F', 'E', 'E', 'E', 'E'], ['E', 'D', 'D', 'E'], ['D', 'G'], ['G', 'G', 'F', 'D', 'C']];
  CALLS.forEach(([a, z], i) => ok(JINGLE.slice(a, z).map(([m]) => noteName(m)).join() === want[i].join(), 'call ' + (i + 1) + ' differs from the spec'));
  ok(beatsOf(DECK) === 16 && stepsOf(DECK).filter((s) => s.barStart).length === DECK_CHORDS.length, 'DECK = 4 bars of 4');
  ok(beatsOf(ODE) === 32 && stepsOf(ODE).filter((s) => s.barStart).length === ODE_CHORDS.length, 'ODE = 8 bars of 4');
  ok(beatsOf(SNOWMEN) === 8 && beatsOf(TWINKLE) === 16, 'SNOWMEN 8 beats, TWINKLE 16 beats');
  for (const [nm, song] of [['JINGLE', JINGLE], ['DECK', DECK], ['ODE', ODE], ['SNOWMEN', SNOWMEN]]) {
    for (const [m] of song) ok(FRONT.includes(KEY_OF[m]), nm + ' uses a note that is not on the 5 front bells: ' + m);
  }
  for (const [m] of TWINKLE) ok(!!KEY_OF[m], 'TWINKLE note not on a pad: ' + m);
  for (const sc of Object.values(SCALES)) ok(Object.keys(sc).length === 9, 'scale needs 9 pads');
  for (const k of Object.keys(CHORD)) ok(CHORD[k].every((m) => m >= 40 && m <= 70), 'chord voicing out of range: ' + k);
  return { ok: errs.length === 0, errs };
}

/* ───────────────────────────── the game ───────────────────────────── */

const LEVELS = [
  { n: 1, name: 'Meet the Bells', kicker: 'LEVEL 1 OF 4' },
  { n: 2, name: 'Echo Elves', kicker: 'LEVEL 2 OF 4' },
  { n: 3, name: 'Ring the Song', kicker: 'LEVEL 3 OF 4' },
  { n: 4, name: 'Lead the Band', kicker: 'LEVEL 4 OF 4' },
];
const TIER_Y = [2.9, 6.9, 10.0];         // beam heights of the three rack tiers (bottom: ↓, middle: ← SPACE →, top: ↑)
const TIER_Z = [2.2, 0, -1.6];
const BEAT = 0.34;                       // seconds per beat when the choir sings (≈ 176 bpm: a sleigh-ride trot)

const CSS = `
.jj-wide .s25-rail{width:176px;display:grid;grid-template-columns:84px 84px;grid-auto-rows:minmax(60px,84px);align-content:center;gap:8px}
.jj-wide .s25-tool{min-height:60px}
.jj-bellpin{gap:6px;padding:3px 10px 4px 5px;font-family:'Bungee','Arial Black',sans-serif;font-size:20px;transition:transform .15s,background .15s}
.jj-bellpin .jj-n{display:inline-grid;place-items:center;min-width:30px;height:30px;padding:0 4px;border-radius:50%;background:var(--c);border:3px solid ${INK};color:${INK};font-size:17px;line-height:1}
.jj-bellpin.is-next{background:#ffcf33;transform:scale(1.18);animation:jj-bob 1.1s ease-in-out infinite}
.jj-bellpin.is-dim{opacity:.7}
.jj-bellpin--key{padding:3px 5px 4px}
.jj-bellpin.is-dim.is-next{opacity:1}
@keyframes jj-bob{50%{transform:scale(1.18) translateY(-5px)}}
.s25[data-motion=reduced] .jj-bellpin.is-next{animation:none}
.jj-ribbon{position:absolute;top:6px;left:50%;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:6px;padding:2px 10px 3px 8px;
  background:#e8112d;border:4px solid ${INK};border-radius:14px;box-shadow:4px 4px 0 ${INK};pointer-events:none;white-space:nowrap}
.jj-ribbon[hidden]{display:none}
.jj-ribbon::before,.jj-ribbon::after{content:'';position:absolute;top:5px;width:16px;height:20px;background:#a50c22;border:4px solid ${INK};z-index:-1}
.jj-ribbon::before{left:-16px;border-right:none;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,40% 50%)}
.jj-ribbon::after{right:-16px;border-left:none;clip-path:polygon(0 0,100% 0,60% 50%,100% 100%,0 100%)}
.jj-ribbon__lab{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:20px;letter-spacing:.06em;color:#fff;text-shadow:0 2px 0 ${INK},2px 0 0 ${INK},-2px 0 0 ${INK},0 -2px 0 ${INK}}
.jj-chip{display:inline-flex;align-items:center;gap:4px;padding:0 9px 1px 2px;border-radius:999px;background:var(--c);border:3px solid ${INK};
  font-family:'Bungee','Arial Black',sans-serif;font-size:19px;color:${INK};opacity:.5}
.jj-chip .s25-key{min-width:26px;height:22px;font-size:13px;padding:0 5px;box-shadow:0 2px 0 ${INK}}
.jj-chip.is-now{opacity:1;transform:scale(1.12);box-shadow:3px 3px 0 ${INK}}
.jj-chip.is-jingle{background:#fff}
.jj-sign{font-size:30px;padding:8px 14px 10px}
.jj-sign .s25-key{min-width:56px;height:46px;font-size:24px}
.jj-tempo{font-family:'Bungee','Arial Black',sans-serif;font-size:18px}
`;

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const ts = () => (kit.settings && kit.settings.timeScale) || 1;
  const bellDefs = remix ? BELLS : BELLS.filter((b) => !b.back);
  const railFor = (b) => ({ key: b.key, label: b.back ? backLabel(b.m) : b.name + ' BELL', color: b.color });
  const backLabel = (m) => (m >= 70 ? 'HI ' : m < 60 ? 'LO ' : '') + noteName(m) + (m >= 60 && m < 70 ? ' BELL' : '');
  const rail = remix
    ? [...['left', 'down', 'space', 'up', 'right'].map((k) => railFor(BELLS.find((b) => b.key === k))), { key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend },
      ...['w', 'a', 's', 'd'].map((k) => railFor(BELLS.find((b) => b.key === k)))]
    : [...FRONT.map((k) => railFor(BELLS.find((b) => b.key === k))), { key: 'click', label: 'JINGLE', color: '#c9a227' }];

  const S = createStage25d(root, kit, {
    ...F.stageLook('xmas1'),
    label: 'A wooden bell rack in a snowy village at dusk: five big colored bells, an elf choir, string lights and a snow globe',
    rail,
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: remix ? [{ id: 'mode', label: 'BELL LAB', value: '9 PADS' }, { id: 'tempo', label: 'TEMPO', value: '90' }]
      : [{ id: 'lvl', label: 'LEVEL', value: '1/4' }, { id: 'notes', label: 'NOTES', value: '0' }, { id: 'tempo', label: 'BAND', value: null }],
    camera: { fov: 24, tilt: 15, target: [0, 5.2, 0], fit: [29, 14.6], sway: 0.25 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.holly });
  const style = S.view.ownerDocument.createElement('style');
  style.textContent = CSS;
  S.shell.appendChild(style);
  if (remix) S.shell.classList.add('jj-wide');
  const railBtn = {};
  S.shell.querySelectorAll('.s25-tool').forEach((el, i) => { if (rail[i]) railBtn[rail[i].key] = el; });
  const setRailLabel = (k, txt) => { const l = railBtn[k] && railBtn[k].querySelector('.s25-tool__label'); if (l) l.textContent = txt; };

  /* ── the set ── */
  F.winterBackdrop(S, { frame: 'xmas1', pines: [[-19, -10, 1.1], [-23.5, -15, 1.3], [-15.5, -18, 0.9], [-27, -6, 1], [-30, -19, 1.4], [19, -11, 1.15], [24, -16, 1.35], [16, -19, 0.95], [28, -7, 1], [31, -20, 1.3], [-36, -10, 1.2], [36, -12, 1.2]] });
  const snow = F.snowfall(S, { count: 110 });
  snow.setAmount(0.6);
  const houses = [
    // the village sits far back on the sides, so the bell stand stays the one hero prop
    F.houseWithChimney(S, { at: [-21, 0, -26], ry: 0.45, lit: false, wall: '#9a6a4a', roof: '#8a1428' }),
    F.houseWithChimney(S, { at: [21.5, 0, -27], ry: -0.5, lit: false, wall: '#a8927a', roof: '#17643c', smoke: false }),
  ];

  // the wooden bell rack: posts, three tiers of beams with snow on top, gold finials, ropes. One draw.
  const WOOD = '#8a4b2a', WOOD2 = '#a35d33', GOLD = F.HOLIDAY.gold;
  const rackParts = [];
  const beam = (x0, x1, y, z) => {
    rackParts.push({ g: new T.BoxGeometry(x1 - x0, 0.42, 0.5), at: [(x0 + x1) / 2, y + 0.21, z], color: WOOD2 });
    rackParts.push({ g: new T.BoxGeometry(x1 - x0 + 0.1, 0.2, 0.62), at: [(x0 + x1) / 2, y + 0.5, z], color: '#ffffff' });
    for (const x of [x0, x1]) rackParts.push({ g: new T.SphereGeometry(0.3, 10, 8), at: [x, y + 0.24, z], color: GOLD });
  };
  const post = (x, y0, y1, z) => rackParts.push({ g: new T.CylinderGeometry(0.24, 0.3, y1 - y0, 10), at: [x, (y0 + y1) / 2, z], color: WOOD });
  const wide = remix;
  // middle tier (← SPACE →)
  post(-9.6, 0, TIER_Y[1] + 0.5, 0); post(9.6, 0, TIER_Y[1] + 0.5, 0); beam(-10, 10, TIER_Y[1], 0);
  rackParts.push({ g: new T.CylinderGeometry(0.9, 1.1, 0.4, 12), at: [-9.6, 0.2, 0], color: WOOD }, { g: new T.CylinderGeometry(0.9, 1.1, 0.4, 12), at: [9.6, 0.2, 0], color: WOOD });
  // top tier (↑, and W A in BEND)
  if (wide) { post(-8.6, TIER_Y[1] + 0.6, TIER_Y[2] + 0.5, TIER_Z[2]); post(8.6, TIER_Y[1] + 0.6, TIER_Y[2] + 0.5, TIER_Z[2]); beam(-9, 9, TIER_Y[2], TIER_Z[2]); }
  else { post(-2.3, TIER_Y[1] + 0.6, TIER_Y[2] + 0.5, TIER_Z[2]); post(2.3, TIER_Y[1] + 0.6, TIER_Y[2] + 0.5, TIER_Z[2]); beam(-2.8, 2.8, TIER_Y[2], TIER_Z[2]); }
  rackParts.push({ g: new T.ConeGeometry(0.55, 1.1, 5), at: [0, TIER_Y[2] + 1.15, TIER_Z[2]], color: GOLD });       // a gold star-ish finial
  // bottom tier (↓, and S D in BEND)
  if (wide) { post(-8.6, 0, TIER_Y[0] + 0.5, TIER_Z[0]); post(8.6, 0, TIER_Y[0] + 0.5, TIER_Z[0]); beam(-9, 9, TIER_Y[0], TIER_Z[0]); }
  else { post(-2.1, 0, TIER_Y[0] + 0.5, TIER_Z[0]); post(2.1, 0, TIER_Y[0] + 0.5, TIER_Z[0]); beam(-2.6, 2.6, TIER_Y[0], TIER_Z[0]); }
  // holly bows on the big posts
  for (const x of [-9.6, 9.6]) {
    rackParts.push({ g: new T.TorusGeometry(0.42, 0.16, 6, 14), at: [x, TIER_Y[1] - 0.5, 0.32], color: F.HOLIDAY.holly });
    rackParts.push({ g: new T.SphereGeometry(0.16, 8, 6), at: [x, TIER_Y[1] - 0.9, 0.5], color: F.HOLIDAY.berry });
  }
  // ropes
  const HANG = 0.55;
  for (const b of bellDefs) rackParts.push({ g: new T.CylinderGeometry(0.06, 0.06, HANG, 5), at: [b.x, TIER_Y[b.tier] - HANG / 2, TIER_Z[b.tier]], color: '#e8dcc0' });
  F.toy(S, rackParts);

  // the bells: a lathe body (vertex colored, one draw each) swinging from a pivot at the rope's end
  const prof = [[1.2, 0], [1.22, 0.12], [1.08, 0.3], [0.88, 0.62], [0.76, 1.0], [0.72, 1.38], [0.64, 1.72], [0.44, 1.95], [0.02, 2.03]].map(([x, y]) => new T.Vector2(x, y));
  const halos = F.glowPoints(S, 10, { size: 5.2 });
  const bells = {};
  bellDefs.forEach((d, i) => {
    const y = TIER_Y[d.tier] - HANG, z = TIER_Z[d.tier];
    const pivot = S.group({ at: [d.x, y, z] });
    const dark = '#' + new T.Color(d.color).multiplyScalar(0.45).getHexString();
    const H = 2.14;
    const mesh = F.toy(S, [
      { g: new T.LatheGeometry(prof, 22), at: [0, -H, 0], color: d.color },
      { g: new T.CylinderGeometry(1.1, 1.1, 0.04, 22), at: [0, -H + 0.1, 0], color: dark },
      { g: new T.TorusGeometry(1.13, 0.07, 6, 26), at: [0, -H + 0.3, 0], rot: [Math.PI / 2, 0, 0], color: '#ffffff' },
      { g: new T.TorusGeometry(0.76, 0.05, 6, 22), at: [0, -H + 1.05, 0], rot: [Math.PI / 2, 0, 0], color: GOLD },
      { g: new T.SphereGeometry(0.27, 12, 9), at: [0, -H - 0.12, 0], color: GOLD },
      { g: new T.TorusGeometry(0.22, 0.07, 6, 14), at: [0, -0.06, 0], color: GOLD },
      { g: new T.SphereGeometry(0.16, 8, 6), at: [-0.42, -H + 1.6, 0.42], color: '#ffffff' },        // a shine
    ], { parent: pivot });
    mesh.scale.setScalar(d.s);
    halos.set(i, d.x, y - H * d.s * 0.5, z + 0.3, d.color, 0);
    bells[d.key] = { ...d, i, pivot, mesh, a: 0, v: 0, pop: 0, flash: 0, next: false, H: H * d.s, m: d.m };
  });
  halos.count(bellDefs.length); halos.commit();
  const bellCenter = (b, out = V3(0, 0, 0)) => b.pivot.localToWorld(out.set(0, -b.H * 0.55, 0));
  const bellLip = (b) => b.pivot.localToWorld(V3(0, -b.H - 0.15, 0));

  // string lights over the stage: 25 bulbs, dark until you play
  const bulbs = F.stringLights(S, { points: [[-14.5, 11.6, -3.5], [-7, 12.6, -3.5], [0, 13.2, -3.5], [7, 12.6, -3.5], [14.5, 11.6, -3.5]], sag: 1.2, count: 25, lit: false, size: 1.5 });

  // snow globe (progress meter) on a little table at the front left, with a metronome dot on its base
  const globe = S.group({ at: remix ? [-9.5, 0, 5.4] : [-11.2, 0, 4.4] });
  F.toy(S, [
    { g: new T.CylinderGeometry(1.0, 1.2, 0.9, 16), at: [0, 0.45, 0], color: '#7a3b1e' },
    { g: new T.CylinderGeometry(1.08, 1.08, 0.16, 16), at: [0, 0.95, 0], color: GOLD },
    { g: new T.ConeGeometry(0.42, 1.0, 8), at: [0.1, 1.55, 0], color: F.HOLIDAY.holly },
    { g: new T.SphereGeometry(0.1, 6, 5), at: [0.1, 2.08, 0], color: GOLD },
    { g: new T.BoxGeometry(0.42, 0.34, 0.4), at: [-0.45, 1.2, 0.2], color: F.HOLIDAY.berry },
  ], { parent: globe });
  const fill = S.sphere(1.0, { seg: 16, color: '#ffffff', parent: globe, at: [0, 1.05, 0] });
  fill.scale.set(1.02, 0.05, 1.02);
  const glass = S.sphere(1.35, { seg: 20, parent: globe, at: [0, 2.05, 0], mat: S.mat('#d8f2ff', { transparent: true, opacity: 0.3 }) });
  glass.renderOrder = 4;
  const globeFlakes = F.glowPoints(S, 22, { size: 0.32, soft: false, blend: 'normal', parent: globe, renderOrder: 3 });
  const gfl = Array.from({ length: 22 }, (_, i) => ({ a: i * 2.4, r: 0.2 + ((i * 37) % 9) / 9 * 0.85, y: ((i * 53) % 11) / 11, v: 0.25 + ((i * 17) % 7) / 14 }));
  gfl.forEach((f, i) => globeFlakes.set(i, 0, 0, 0, '#ffffff', 1));
  globeFlakes.count(22); globeFlakes.commit();
  const metro = F.glowPoints(S, 1, { size: 1.6, parent: globe });
  metro.set(0, 0, 1.0, 1.15, '#ff5fa2', 0); metro.count(1); metro.commit();
  const globePin = S.pin('SONG', () => globe.localToWorld(V3(0, 3.6, 0)), { cls: 's25-pill', anchor: 'bottom' });

  // the sleigh-bell shaker (CLICK): a red strap ring of little gold bells on a candy-striped post
  const shaker = S.group({ at: remix ? [9.6, 0, 5.4] : [11.2, 0, 4.4] });
  const shParts = [{ g: new T.CylinderGeometry(0.14, 0.18, 3.0, 8), at: [0, 1.5, 0], color: '#ffffff' }];
  for (let k = 0; k < 6; k++) shParts.push({ g: new T.TorusGeometry(0.19, 0.06, 5, 10), at: [0, 0.4 + k * 0.48, 0], rot: [Math.PI / 2, 0, 0], color: F.HOLIDAY.berry });
  F.toy(S, shParts, { parent: shaker });
  const strap = S.group({ at: [0, 3.25, 0], parent: shaker });
  const stParts = [{ g: new T.TorusGeometry(0.95, 0.17, 8, 26), color: '#c4161c' }];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; stParts.push({ g: new T.SphereGeometry(0.24, 10, 8), at: [Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0.18], color: k % 2 ? GOLD : '#ffe680' }); }
  F.toy(S, stParts, { parent: strap });
  const shake = { a: 0, v: 0 };

  // the elf choir: one elf per front bell, wearing its bell's color
  const ELF_AT = remix
    ? { left: [-12.4, 0, 2.0], down: [-3.6, 0, 3.6], space: [3.6, 0, 3.6], up: [-3.3, TIER_Y[1] + 0.62, 0], right: [12.4, 0, 2.0] }
    : { left: [-6.6, 0, 2.4], down: [-3.6, 0, 3.6], space: [3.6, 0, 3.6], up: [-3.4, TIER_Y[1] + 0.62, 0], right: [6.6, 0, 2.4] };
  const elves = {};
  for (const k of FRONT) {
    const b = BELLS.find((x) => x.key === k);
    const spr = S.sprite({ draw: drawElf(b.color, k), w: 256, h2: 320, height: k === 'up' ? 2.3 : 2.7, at: ELF_AT[k] });
    if (k !== 'up') S.blob(spr.obj, { r: 0.75 });
    elves[k] = { spr, k, until: 0 };
  }
  const elfMood = (k, mood, ms = 900) => { const e = elves[k]; if (!e) return; e.spr.setMood(mood); e.until = S.time + ms / 1000; };
  const allElves = (mood, ms) => FRONT.forEach((k) => elfMood(k, mood, ms));

  /* ── pins: every key's job on its object ── */
  const bellPins = {};
  for (const b of Object.values(bells)) {
    const el = S.view.ownerDocument.createElement('div');
    el.className = 's25-pill jj-bellpin';
    el.style.setProperty('--c', b.color);
    // every pin sits straight under its own bell (no pin between two bells); the Bell Lab shows the keycap only
    el.innerHTML = `<span class="s25-key">${S.keycap(b.key)}</span>` + (remix ? '' : `<span class="jj-n">${noteName(b.m)}</span>`);
    if (remix) el.classList.add('jj-bellpin--key');
    const pin = S.pin(el, () => bellLip(b), { anchor: 'top', offset: [0, 2] });
    if (remix) pin.show(false);              // Bell Lab: the rail maps all 9 pads; only the glowing bell shows its keycap
    bellPins[b.key] = { pin, el };
  }
  const setPinNote = (k, m) => { const n = bellPins[k] && bellPins[k].el.querySelector('.jj-n'); if (n) n.textContent = noteName(m); };
  // under the hoop, on the post, inside the frame. In the Bell Lab CLICK = BEND lives on the rail, so no pin there.
  const shakerPin = F.keyPin(S, 'click', 'JINGLE', () => shaker.localToWorld(V3(1.1, 2.0, 0.3)), { anchor: 'bottom-right' });
  if (remix) shakerPin.show(false);
  // the ghost-note ribbon (L3, L4, Bell Lab): the next 3 notes
  const ribbon = S.view.ownerDocument.createElement('div');
  ribbon.className = 'jj-ribbon'; ribbon.hidden = true;
  S.view.appendChild(ribbon);
  let signPin = null;

  /* ── game state ── */
  const G = {
    phase: 'intro', level: Math.max(1, Math.min(4, ctx.level || 1)), run: 0, wrong: 0, stars: {}, completed: false,
    notes: 0, presses: 0, steady: null, tempo: 0, bulb: 0, progress: 0, badge: false,
  };
  let turn = null;               // { seq, i, mode: 'follow'|'echo', reveal, t0, lastT, marks, markWait, onStep, resolve, guided }
  let alive = true;

  /* ── sound ── */
  const scaleOf = () => SCALES[(bend && bend.get('scale')) || 'MAJOR'];
  const midiOf = (k) => (remix ? scaleOf()[k] : bells[k] ? bells[k].m : 60);
  function bellSound(m, dur = 0.9, gain = 1, delay = 0) {
    const kind = remix && bend ? bend.get('sound') : 'HANDBELL';
    try {
      if (kind === 'MUSIC BOX') {
        sfx.note(m + 12, Math.max(0.5, dur * 0.8), 'sine', 0.2 * gain, delay);
        sfx.note(m + 24, 0.22, 'triangle', 0.05 * gain, delay);
        sfx.note(m + 31, 0.12, 'sine', 0.025 * gain, delay);
      } else if (kind === 'BANANA') {
        const hz = (x) => 440 * Math.pow(2, (x - 69) / 12);
        sfx.sweep(hz(m - 2), hz(m), Math.max(0.45, dur * 0.7), 'sine', 0.22 * gain, delay);
        sfx.sweep(hz(m - 1.6), hz(m + 0.12), Math.max(0.4, dur * 0.6), 'sine', 0.08 * gain, delay + 0.02);
      } else if (kind === 'ROBOT') {
        sfx.note(m, Math.min(0.35, dur), 'square', 0.07 * gain, delay);
        sfx.note(m + 7, 0.1, 'square', 0.03 * gain, delay);
        sfx.note(m - 12, Math.min(0.3, dur), 'sawtooth', 0.04 * gain, delay);
      } else {
        // HANDBELL (GAME-DESIGN §2 timbre) + a quiet bell "hum" partial and a tiny strike
        sfx.note(m, dur, 'sine', 0.22 * gain, delay);
        sfx.note(m + 12, 0.4, 'triangle', 0.06 * gain, delay);
        sfx.note(m + 24, 0.16, 'sine', 0.03 * gain, delay);
        sfx.noise(0.025, { filter: { type: 'highpass', freq: 5200 }, gain: 0.035 * gain, delay });
      }
    } catch (_) { /* muted */ }
  }
  function jingleSound(gain = 1, delay = 0) {
    try {
      sfx.drum('hat', 0.9 * gain, delay);
      for (let i = 0; i < 3; i++) { sfx.note(96 + (i % 2) * 3, 0.05, 'square', 0.05 * gain, delay + i * 0.04); sfx.noise(0.05, { filter: { type: 'bandpass', freq: 7400 + i * 600, q: 2 }, gain: 0.05 * gain, delay: delay + i * 0.04 }); }
    } catch (_) { /* muted */ }
  }
  const chord = (name, sec, gain = 0.11, delay = 0) => { const c = CHORD[name]; if (c) try { sfx.chord(c, sec, 'triangle', gain, delay); } catch (_) { /* muted */ } };

  /* ── a ring: sound + swing + glow + elf + snow ── */
  let swingDir = 1, lastShout = -9, cheerN = 0;
  const CHEERS = ['RING-A-DING!', 'JINGLE!', 'HO HO HO!', 'BRAVO!', 'FA LA LA!', 'MERRY!', 'ENCORE!'];
  function ring(k, o = {}) {
    const b = bells[k];
    if (!b) return;
    const m = o.m || midiOf(k);
    const dur = o.dur || 0.9;
    bellSound(m, dur, o.gain == null ? 1 : o.gain, o.delay || 0);
    if (o.harmony && THIRD_BELOW[m]) try { sfx.note(THIRD_BELOW[m] + 12, Math.max(0.3, dur * 0.7), 'sine', 0.07, o.delay || 0); } catch (_) { /* muted */ }
    swingDir = -swingDir;
    b.v += swingDir * (S.reducedMotion ? 2.5 : 7.5) * (o.soft ? 0.6 : 1);
    b.pop = 1; b.flash = 1;
    S.rail.flash(k);
    const elfK = elves[k] ? k : null;
    if (elfK) { elves[elfK].spr.hop(o.soft ? 0.3 : 0.55, 300); elves[elfK].spr.squash(0.2); elfMood(elfK, 'sing', 500); }
    const burstOn = remix ? !!(bend && bend.get('burst')) : true;
    if (burstOn && !o.soft) S.burst(bellLip(b), { count: 6, colors: F.SNOW_BURST, up: 3, speed: 3, size: 0.7, life: 0.8 });
    if (!o.soft) S.shout('♪', bellCenter(b).add(V3(0.6, 0.6, 0)), { color: b.color, size: 44 });
    if (!o.quiet) kit.hud.caption('♪ ' + noteName(m));
  }
  function jingle(o = {}) {
    jingleSound(o.gain || 1);
    shake.v += S.reducedMotion ? 3 : 10;
    S.rail.flash('click');
    S.burst(shaker.localToWorld(V3(0, 3.3, 0)), { count: o.soft ? 8 : 14, colors: F.GOLD_BURST, up: 4, speed: 3, size: 0.6 });
    if (!o.quiet) { kit.hud.caption('♪ JINGLE!'); S.shout('JINGLE!', shaker.localToWorld(V3(-1, 4.4, 0)), { color: F.HOLIDAY.gold, size: 44 }); }
  }
  function lightBulb(color) { bulbs.setLit(G.bulb % bulbs.count, true, color); G.bulb++; }
  function cheer() {
    if (S.time - lastShout > 3) { lastShout = S.time; S.shout(CHEERS[(cheerN++) % CHEERS.length], V3(0, 11.2, 0), { color: '#ffffff', size: 44 }); }
  }
  let chaseUntil = 0, globeShake = 0;
  function songEnd(big) {
    chaseUntil = S.time + 3.2;
    globeShake = 1.4;
    houses.forEach((h) => h.setLit(true));
    allElves('cheer', 1600);
    FRONT.forEach((k, i) => kit.after(i * 90).then(() => alive && elves[k].spr.hop(0.9, 420)));
    if (big) { try { sfx.win(); } catch (_) { /* muted */ } }
  }
  function setProgress(p) { G.progress = Math.max(0, Math.min(1, p)); }

  /* ── the turn engine: follow the glow / echo from memory ── */
  function playTurn(seq, o = {}) {
    return new Promise((resolve) => {
      turn = { seq, i: 0, mode: o.mode || 'follow', reveal: o.mode !== 'echo', t0: S.time, lastT: S.time, marks: o.marks || [], markWait: null,
        onStep: o.onStep, guided: !!o.guided, ribbon: !!o.ribbon, count: o.count !== false, resolve, label: o.label || 'NEXT' };
      if (signPin) { signPin.remove(); signPin = null; }
      drawRibbon();
    });
  }
  function endTurn() { const t = turn; turn = null; drawRibbon(); for (const k of Object.keys(bells)) setNext(k, false); if (t) t.resolve(); }
  function drawRibbon() {
    if (!turn || !turn.ribbon) { ribbon.hidden = true; return; }
    ribbon.hidden = false;
    const chips = [];
    if (turn.markWait) chips.push(`<span class="jj-chip is-now is-jingle"><span class="s25-key">CLICK</span>JINGLE!</span>`);
    for (let j = turn.i; j < turn.seq.length && chips.length < 3; j++) {
      const st = turn.seq[j], b = BELLS.find((x) => x.key === st.key);
      chips.push(`<span class="jj-chip${chips.length === 0 ? ' is-now' : ''}" style="--c:${b.color}"><span class="s25-key">${S.keycap(st.key)}</span>${noteName(st.m)}</span>`);
      if (turn.marks.includes(j) && chips.length < 3) chips.push(`<span class="jj-chip is-jingle"><span class="s25-key">CLICK</span>JINGLE!</span>`);
    }
    if (!chips.length) chips.push('<span class="jj-ribbon__lab">YOU DID IT!</span>');
    ribbon.innerHTML = `<span class="jj-ribbon__lab">${turn.label}</span>${chips.join('')}`;
  }
  function setNext(k, on) {
    const b = bells[k];
    if (b && b.next !== on) { b.next = on; bellPins[k].el.classList.toggle('is-next', on); if (remix) bellPins[k].pin.show(on); S.rail.glow(k, on); }
  }
  const target = () => (turn && turn.i < turn.seq.length ? turn.seq[turn.i] : null);
  function glowVisible() {
    if (!turn) return false;
    if (turn.reveal) return true;
    return S.time - Math.max(turn.t0, turn.lastT) > 2 * ts();     // L2: the glow comes after 2 s with no press
  }

  function onBell(k) {
    G.presses++;
    const tg = target();
    // free ringing (the choir is singing, or no turn): it's music, never judged
    if (!turn || (G.phase !== 'play' && G.phase !== 'toy')) { ring(k, { soft: false }); return; }
    turn.lastT = S.time;
    if (turn.markWait) {
      ring(k);
      S.rail.flash('click');
      kit.hud.caption('♪ ' + noteName(midiOf(k)) + ' · now shake the JINGLE: CLICK!');
      return;
    }
    if (!tg) { ring(k); return; }
    if (tg.key === 'click') { ring(k); S.notYet(k, { right: 'click', shout: false }); kit.hud.caption('Now shake the JINGLE: CLICK!'); return; }
    if (tg.key !== k && G.phase === 'toy') { ring(k); return; }       // Bell Lab: jam freely, Twinkle just waits
    if (tg.key === k) {
      const dur = Math.max(0.6, tg.beats * (G.level === 4 && !remix ? 60 / (G.tempo || 100) : BEAT) * 1.5);
      ring(k, { dur, m: remix ? undefined : tg.m });
      lightBulb(bells[k].color);
      G.notes++;
      const at = turn.i;
      turn.i++;
      if (turn.count) { S.hud.set('notes', `${Math.min(turn.i, turn.seq.length)}/${turn.seq.length}`); S.hud.flash('notes'); }
      if (turn.onStep) turn.onStep(tg, at);
      if (turn.marks.includes(at)) { turn.markWait = { t0: S.time }; kit.hud.caption('♪ ' + noteName(tg.m) + ' · JINGLE time: CLICK!'); }
      drawRibbon();
      if (turn.i >= turn.seq.length && !turn.markWait) { const t = turn; kit.after(Math.min(700, tg.beats * BEAT * 1000)).then(() => { if (turn === t) endTurn(); }); }
      return;
    }
    // a different bell: it still rings (that's music), the right bell pulses and its elf waves
    ring(k);
    if (!turn.guided) G.wrong++;
    turn.reveal = true;
    const rb = bells[tg.key];
    rb.flash = Math.max(rb.flash, 0.9);
    if (elves[tg.key]) { elfMood(tg.key, 'point', 1400); elves[tg.key].spr.hop(0.4, 280); }
    if (turn.guided) S.notYet(k, { right: tg.key, shout: false });
    else { S.rail.flash(tg.key); }
    kit.hud.caption(`That was ${noteName(midiOf(k))}. Find the glowing bell!`);
  }
  function onClick() {
    G.presses++;
    if (remix) return;                                  // CLICK = BEND in the Bell Lab (the panel handles it)
    jingle();
    if (!turn || G.phase !== 'play') return;
    if (turn.markWait) { clearMark(true); return; }
    const tg = target();
    if (tg && tg.key === 'click') {                     // the CLICK step of the Level 1 scale
      turn.i++; G.notes++; lightBulb(F.HOLIDAY.gold);
      S.hud.set('notes', `${turn.i}/${turn.seq.length}`); S.hud.flash('notes');
      if (turn.i >= turn.seq.length) { const t = turn; kit.after(500).then(() => { if (turn === t) endTurn(); }); }
    }
  }
  function clearMark(byPlayer) {
    if (!turn || !turn.markWait) return;
    turn.markWait = null;
    if (byPlayer) { cheer(); allElves('cheer', 700); S.burst(shaker.localToWorld(V3(0, 3.3, 0)), { count: 20, colors: F.XMAS_BURST, up: 5, speed: 4 }); }
    else { jingle({ soft: true, quiet: true }); allElves('cheer', 700); kit.hud.caption('♪ JINGLE! (the elves shook it for you)'); }
    chaseUntil = S.time + 1.6;
    drawRibbon();
    if (turn.i >= turn.seq.length) { const t = turn; kit.after(600).then(() => { if (turn === t) endTurn(); }); }
  }

  /* ── the choir rings a phrase (bells light and swing in rhythm) ── */
  async function choir(seq, o = {}) {
    const run = G.run;
    const beat = (o.beat || BEAT);
    const prev = G.phase;
    if (o.listen !== false) G.phase = 'listen';
    allElves('sing', 99999);
    kit.hud.caption(o.caption || '♪ The elves ring: ' + seq.map((s) => noteName(s.m)).join(' '));
    for (const st of seq) {
      if (!alive || run !== G.run) return;
      const k = st.key;
      if (st.chord && o.chords) chord(st.chord, beat * 4 * 0.95, 0.09);
      if (bells[k]) ring(k, { soft: true, quiet: true, dur: Math.max(0.5, st.beats * beat * 1.7), harmony: !!o.harmony, m: remix ? undefined : st.m });
      else if (k === 'click') jingle({ soft: true, quiet: true });
      if (o.bulbs) lightBulb(bells[k] ? bells[k].color : F.HOLIDAY.gold);
      await kit.after(st.beats * beat * 1000);
    }
    if (!alive || run !== G.run) return;
    allElves('happy', 10);
    if (o.listen !== false && G.phase === 'listen') G.phase = prev === 'listen' ? 'play' : prev;
  }

  /* ── levels ── */
  const toSteps = (song, chords) => stepsOf(song, chords);
  async function levelCard(lv) {
    const L = LEVELS[lv - 1];
    const lines = {
      1: ['Ring each glowing bell.', 'Then the elves teach you a song!'],
      2: ['The elves ring a tune. Listen!', 'Then ring it back. No rush!'],
      3: ['Ring all of Jingle Bells!', 'Follow the glow. CLICK on JINGLE!'],
      4: ['You lead the elf band!', 'Play fast or slow: they follow you.'],
    }[lv];
    G.phase = 'card';
    await S.card({ kicker: L.kicker, title: L.name, lines, keys: [{ key: 'space', label: 'PLAY', primary: true }] });
  }
  function setHints(lv) {
    hints = kit.hint(lv === 2
      ? ['Listen again: the elves ring it slowly.', 'Watch the colors: the next bell glows.', 'The elves ring just the next bell for you.']
      : ['Listen again: the elves ring the next notes slowly.', 'Watch the colors: the next bell glows brighter.', 'The elves ring just the next bell for you.']);
  }
  let hints = null;

  async function level1() {
    setHints(1);
    S.hud.set('notes', '0/6');
    // the rising scale, then CLICK
    const scale = [...FRONT.map((k) => ({ key: k, m: bells[k].m, beats: 1 })), { key: 'click', m: 0, beats: 1 }];
    G.phase = 'play';
    kit.hud.message('Ring the glowing bell!');
    await playTurn(scale, { guided: true, label: 'RING' });
    if (!alive) return;
    songEnd(false);
    S.shout('ALL BELLS!', V3(0, 11.5, 0), { color: F.HOLIDAY.gold, size: 48 });
    await kit.after(1400);
    // Three Snowmen: the choir rings it, then you
    const sn = toSteps(SNOWMEN);
    setProgress(0.5);
    kit.hud.message('Listen: Three Snowmen!');
    await choir(sn, { beat: 0.5, caption: '♪ The elves sing: Three Snowmen (E D C, E D C)' });
    if (!alive) return;
    G.phase = 'play';
    S.hud.set('notes', '0/6');
    kit.hud.message('Your turn! Follow the glow.');
    await playTurn(sn, { guided: true, label: 'SONG', ribbon: true, onStep: (st, i) => setProgress(0.5 + (i + 1) / 12) });
    if (!alive) return;
    setProgress(1);
    await choir(sn, { beat: 0.42, harmony: true, chords: false, caption: '♪ The choir sings it back!' });
    songEnd(true);
    return 3;
  }

  async function level2() {
    setHints(2);
    const steps = toSteps(JINGLE, JINGLE_CHORDS);
    G.wrong = 0;
    for (let c = 0; c < CALLS.length; c++) {
      const [a, z] = CALLS[c];
      const call = steps.slice(a, z);
      S.hud.set('notes', `${c}/8`);
      kit.hud.message(`Call ${c + 1} of 8: listen!`);
      await kit.after(500);
      if (!alive) return;
      curCall = call;
      await choir(call, { beat: 0.46 });
      if (!alive) return;
      G.phase = 'play';
      kit.hud.message('Your turn: ring it back!');
      await playTurn(call, { mode: 'echo', count: false, label: 'ECHO' });
      if (!alive) return;
      S.hud.set('notes', `${c + 1}/8`); S.hud.flash('notes');
      setProgress((c + 1) / 8);
      cheer();
      chaseUntil = S.time + 1.2;
      // the choir sings it back in rhythm, with harmony and chords: the song builds
      await choir(call, { beat: BEAT, harmony: true, chords: true, caption: '♪ The choir sings it back!' });
      if (!alive) return;
    }
    curCall = null;
    songEnd(true);
    return kit.rate(G.wrong, 1, 4);
  }
  let curCall = null;

  async function level3() {
    setHints(3);
    G.wrong = 0;
    const steps = toSteps(JINGLE, JINGLE_CHORDS);
    S.hud.set('notes', `0/${steps.length}`);
    G.phase = 'play';
    kit.hud.message('Follow the glow!');
    await playTurn(steps, { marks: JINGLE_MARKS, ribbon: true, label: 'NEXT',
      onStep: (st, i) => {
        setProgress((i + 1) / steps.length);
        if (st.chord) chord(st.chord, BEAT * 4 * 1.4, 0.07);
      } });
    if (!alive) return;
    songEnd(true);
    return kit.rate(G.wrong, 2, 6);
  }

  async function level4() {
    setHints(4);
    G.wrong = 0;
    const songs = [
      { name: 'DECK THE HALLS', steps: toSteps(DECK, DECK_CHORDS) },
      { name: 'DECK THE HALLS (AGAIN!)', steps: toSteps(DECK, DECK_CHORDS) },
      { name: 'ENCORE: ODE TO JOY', steps: toSteps(ODE, ODE_CHORDS) },
    ];
    const total = songs.reduce((s, x) => s + x.steps.length, 0);
    let done = 0;
    const gaps = [];
    S.hud.set('tempo', '— BPM');
    for (const song of songs) {
      if (!alive) return;
      S.shout(song.name.split(':')[0], V3(0, 11.5, 0), { color: '#ffffff', size: 40 });
      kit.hud.message(song.name + ': you lead!');
      await kit.after(900);
      if (!alive) return;
      let lastT = null, lastBeats = 1;
      G.phase = 'play';
      S.hud.set('notes', `0/${song.steps.length}`);
      await playTurn(song.steps, { ribbon: true, label: 'LEAD',
        onStep: (st, i) => {
          done++;
          setProgress(done / total);
          // tempo = rolling average of the last 4 press gaps (per beat), clamped 50–140 bpm
          if (lastT != null) {
            const perBeat = (S.time - lastT) / Math.max(0.25, lastBeats);
            gaps.push(perBeat);
            const recent = gaps.slice(-4);
            const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
            G.tempo = Math.round(Math.max(50, Math.min(140, 60 / Math.max(0.05, avg))));
            S.hud.set('tempo', G.tempo + ' BPM');
          }
          lastT = S.time; lastBeats = st.beats;
          const beatS = 60 / (G.tempo || 100);
          const last = i === song.steps.length - 1;
          try { sfx.drum('hat', 0.5); } catch (_) { /* muted */ }
          if (st.barStart || last) {
            const name = last && song.steps === songs[2].steps ? 'C' : st.chord || 'C';
            chord(name, beatS * 4 * 0.9, 0.12);
            try { sfx.drum('kick', 0.8); } catch (_) { /* muted */ }
            FRONT.forEach((k) => elves[k].spr.hop(0.35, Math.min(400, beatS * 600)));
            bandBeat = 1;
          }
        } });
      if (!alive) return;
      songEnd(song === songs[2]);
      await kit.after(1200);
    }
    // Steady Beat badge: every gap within ±35 % of the player's own average
    if (gaps.length > 4) {
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      G.badge = gaps.every((g) => Math.abs(g - avg) <= avg * 0.35);
    }
    S.hud.set('tempo', null);
    return kit.rate(G.wrong, 2, 6);
  }
  let bandBeat = 0;

  async function runPlay() {
    const order = [level1, level2, level3, level4];
    for (let lv = G.level; lv <= 4; lv++) {
      if (!alive) return;
      G.level = lv; G.run++; G.wrong = 0; setProgress(0);
      S.hud.set('lvl', `${lv}/4`); S.hud.flash('lvl');
      S.hud.set('notes', '0');
      bulbs.setAll(false); G.bulb = 0;
      for (const k of Object.keys(bellPins)) bellPins[k].el.classList.toggle('is-dim', lv > 1);
      await levelCard(lv);
      if (!alive) return;
      const stars = await order[lv - 1]();
      if (!alive) return;
      G.phase = 'levelEnd';
      G.stars[lv] = stars;
      ctx.progress(lv / 4, LEVELS[lv - 1].name);
      await kit.after(1400);
      if (!alive) return;
      const extra = lv === 4 && G.badge ? [{ text: 'STEADY BEAT badge: your beat never wobbled!', small: false }] : [];
      const lines = {
        1: ['Five bells, one jingle, one song!'],
        2: ['You echoed all 8 calls!', { text: `Bells off the tune: ${G.wrong}`, small: true }],
        3: ['The whole town heard Jingle Bells!', { text: `Bells off the tune: ${G.wrong}`, small: true }],
        4: ['The band followed YOU!', ...extra, { text: `Bells off the tune: ${G.wrong}`, small: true }],
      }[lv];
      await S.card({ kicker: LEVELS[lv - 1].kicker, title: lv === 4 ? 'Bandleader!' : 'Ring-a-ding!', stars: [stars, 3], lines, keys: [{ key: 'space', label: lv === 4 ? 'FINALE' : 'NEXT', primary: true }] });
    }
    if (!alive) return;
    // finale: fireworks over the dusk village and a last Jingle Bells line from the whole choir
    G.phase = 'finale';
    allElves('cheer', 4000);
    const cols = [F.BULBS, F.GOLD_BURST, F.XMAS_BURST, F.BULBS];
    [[-9, 14, -20], [8, 15, -22], [0, 16.5, -24], [-3, 13.5, -18]].forEach((at, i) => kit.after(i * 450).then(() => {
      if (!alive) return;
      F.firework(S, { at, colors: cols[i] }).then(() => alive && F.playJingle(sfx, 'boom', { gain: 0.08, bell: false }));
    }));
    await choir(toSteps(JINGLE.slice(0, 11), JINGLE_CHORDS), { beat: BEAT, harmony: true, chords: true, bulbs: true, listen: false, caption: '♪ The whole choir: Jingle Bells!' });
    jingle({ quiet: true });
    songEnd(true);
    await kit.after(1200);
    if (!alive) return;
    finish();
  }
  function finalStars() { const v = Object.values(G.stars); return v.length ? Math.max(1, Math.round(v.reduce((a, b) => a + b, 0) / v.length)) : 3; }
  async function finish() {
    if (G.completed) return;
    const stars = finalStars();
    await S.card({ kicker: 'JINGLE JAM', title: 'Merry Makey!', stars: [stars, 3], lines: ['You rang the whole town awake!', { text: 'Bananas, foil, spoons: anything can be a bell.', small: true }], keys: [{ key: 'space', label: 'DONE', primary: true }] });
    complete(stars);
  }
  function complete(stars) {
    if (G.completed) return;
    G.completed = true; G.phase = 'done';
    ctx.complete({ stars, score: G.notes * 10 + (G.badge ? 50 : 0), data: { stars: G.stars, wrong: G.wrong, steadyBeat: G.badge } });
  }

  /* ── hints (F) ── */
  async function onHint() {
    if (!hints || !turn || (G.phase !== 'play' && G.phase !== 'toy')) return;
    const step = Math.min(3, (hints.used || 0) + 1);
    hints.next();
    const tg = target();
    if (turn.markWait) { S.rail.glow('click', true); S.rail.flash('click'); return; }
    if (!tg) return;
    if (tg.key === 'click') { S.rail.flash('click'); kit.hud.caption('Shake the JINGLE: CLICK!'); return; }
    if (step === 1) {
      const seq = curCall && turn.mode === 'echo' ? curCall.slice(turn.i) : turn.seq.slice(turn.i, turn.i + 4);
      const keep = turn;
      await choir(seq, { beat: BEAT * 2, caption: '♪ Listen again (slowly): ' + seq.map((s) => noteName(s.m)).join(' ') });
      if (turn === keep) { G.phase = remix ? 'toy' : 'play'; turn.lastT = S.time; }
    } else if (step === 2) {
      turn.reveal = true;
      bells[tg.key].flash = 1;
      if (signPin) signPin.remove();
      const e = elves[tg.key];
      if (e) {
        e.spr.setMood('cheer'); e.until = S.time + 4;
        signPin = S.pin(`<span class="s25-key">${S.keycap(tg.key)}</span>`, () => V3(e.spr.obj.position.x, e.spr.obj.position.y + 3.1, e.spr.obj.position.z), { html: true, cls: 's25-bubble jj-sign', anchor: 'bottom' });
        const sp = signPin; kit.after(4500).then(() => { if (sp === signPin && signPin) { signPin.remove(); signPin = null; } });
      }
    } else {
      turn.reveal = true;
      ring(tg.key, { soft: true, quiet: true, m: remix ? undefined : tg.m });
      kit.hud.caption(`♪ The elves ring ${noteName(tg.m)}: press ${F.KEY_WORD[tg.key]}!`);
      S.rail.flash(tg.key);
      S.notYet.reset();
      const rb = railBtn[tg.key];
      if (rb) { rb.classList.remove('is-right'); void rb.offsetWidth; rb.classList.add('is-right'); kit.after(1600).then(() => rb.classList.remove('is-right')); }
    }
  }

  /* ── BEND: the Bell Lab ── */
  let bend = null;
  const LP = { state: 'off', t: 0, beat: -1, bars: 2, events: [], pulse: 0 };
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'tempo', label: 'TEMPO', values: { min: 60, max: 140, step: 10 }, value: 90, format: (v) => v + ' BPM', onChange: (v) => S.hud.set('tempo', String(v)) },
      { id: 'sound', label: 'SOUND', values: ['HANDBELL', 'MUSIC BOX', 'BANANA', 'ROBOT'], value: 'HANDBELL', onChange: () => ring('space', { quiet: true }) },
      { id: 'scale', label: 'SCALE', values: ['MAJOR', 'PENTATONIC', 'MINOR'], value: 'MAJOR', onChange: () => { applyScale(); ring('right', { quiet: true }); } },
      { id: 'loop', label: 'LOOP', values: ['OFF', 'REC 2 BARS', 'REC 4 BARS', 'PLAYING'], value: 'OFF', onChange: (v) => { if (v === 'OFF') loopStop(); else if (v === 'PLAYING' && !LP.events.length) bend.set('loop', 'OFF'); } },
      { id: 'burst', label: 'SNOW BURST', values: [false, true], value: true },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); loopStop(); bend.set('reset', '—'); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'right',
      onClose: () => { const v = bend.get('loop'); if (v.startsWith('REC')) loopCount(v.includes('4') ? 4 : 2); } });
    if (bend.get('loop') !== 'OFF') bend.set('loop', 'OFF');
    bend.set('reset', '—');
    applyScale();
  }
  function applyScale() {
    if (!remix) return;
    const sc = scaleOf();
    for (const k of Object.keys(bells)) {
      bells[k].m = sc[k];
      setPinNote(k, sc[k]);
      const b = BELLS.find((x) => x.key === k);
      setRailLabel(k, b.back ? backLabel(sc[k]) : noteName(sc[k]) + ' BELL');
    }
  }
  const beatLen = () => 60 / ((bend && bend.get('tempo')) || 90);
  function loopStop() { LP.state = 'off'; LP.events = []; LP.beat = -1; kit.hud.message('Loop off'); }
  function loopCount(bars) {
    LP.state = 'count'; LP.bars = bars; LP.t = 0; LP.beat = -1; LP.events = [];
    kit.hud.message(`Count-in, then play ${bars} bars!`);
  }
  function loopBeat(b) {
    const N = LP.bars * 4;
    const at = globe.localToWorld(V3(0, 4.2, 0));
    LP.pulse = 1;
    if (LP.state === 'count') {
      if (b < 4) {
        try { sfx.drum('hat', 1); sfx.note(b === 0 ? 84 : 79, 0.06, 'square', 0.05); } catch (_) { /* muted */ }
        S.shout(String(b + 1), at, { color: '#ffffff', size: 54 });
        kit.hud.caption(`♪ Count-in: ${b + 1}`);
        return;
      }
      LP.state = 'rec';
      S.shout('REC!', at, { color: '#ff3b4f', size: 50 });
      kit.hud.message(`Recording ${LP.bars} bars: play!`);
    }
    if (LP.state === 'rec') {
      if (b >= 4 + N) {
        if (!LP.events.length) { LP.state = 'off'; bend.set('loop', 'OFF'); kit.hud.message('Nothing recorded. Try again!'); return; }
        LP.state = 'play'; bend.set('loop', 'PLAYING');
        S.shout('LOOP!', at, { color: F.HOLIDAY.gold, size: 50 });
        kit.hud.message('Your loop plays! Jam on top.');
      } else {
        try { sfx.drum((b - 4) % 4 === 0 ? 'kick' : 'hat', 0.5); } catch (_) { /* muted */ }
        return;
      }
    }
    if (LP.state === 'play') {
      const lb = (b - 4) % N;
      if (lb % 4 === 0) { try { sfx.drum('kick', 0.5); } catch (_) { /* muted */ } } else { try { sfx.drum('hat', 0.35); } catch (_) { /* muted */ } }
      for (const e of LP.events) if (e.beat === lb) ring(e.key, { soft: true, quiet: true, dur: Math.max(0.5, beatLen() * 1.5) });
    }
  }
  function loopRecord(k) {
    if (LP.state !== 'rec' || LP.events.length >= 64) return;
    const N = LP.bars * 4;
    const q = ((Math.round(LP.t / beatLen()) - 4) % N + N) % N;
    if (!LP.events.some((e) => e.beat === q && e.key === k)) LP.events.push({ beat: q, key: k });
  }

  async function runToy() {
    G.phase = 'toy';
    S.hud.set('tempo', String(bend.get('tempo')));
    hints = kit.hint(['Listen again: the elves ring the next notes slowly.', 'Watch the colors: the next bell glows brighter.', 'The elves ring just the next bell for you.']);
    let round = 0;
    while (alive) {
      const tw = toSteps(TWINKLE);
      S.hud.set('mode', round ? 'JAM!' : '9 PADS');
      await playTurn(tw, { ribbon: true, label: 'TWINKLE', count: false });
      if (!alive) return;
      round++;
      songEnd(true);
      S.shout('TWINKLE!', V3(0, 11.5, 0), { color: F.HOLIDAY.gold, size: 50 });
      F.firework(S, { at: [0, 15, -22], colors: F.BULBS });
      if (!G.completed) {
        G.completed = true;
        ctx.progress(1, 'Twinkle Twinkle on 9 bells');
        ctx.complete({ stars: 3, score: G.notes, data: { remix: true } });
      }
      await kit.after(2500);
    }
  }

  /* ── input (the BEND panel was created first, so it gates these) ── */
  const gate = () => !alive || S.cardOpen || (bend && bend.busy) || G.phase === 'pads' || G.phase === 'intro' || G.phase === 'card';
  const offs = [
    keys.on(remix ? FRONT.concat(['w', 'a', 's', 'd']) : FRONT, (k) => {
      if (gate()) return;
      if (remix) loopRecord(k);
      onBell(k);
    }),
    keys.on('click', () => { if (gate()) return; onClick(); }),
    keys.on('f', () => { if (!alive || S.cardOpen) return; S.strip.flash('f'); onHint(); }),
  ];

  /* ── frame ── */
  const tmp = V3(0, 0, 0);
  let globeLabel = '', clickGlow = false;
  S.onFrame((dt, t) => {
    const rm = S.reducedMotion;
    // bells: damped swing, pop, glow halos (next bell pulses at 0.8 Hz)
    const showNext = glowVisible();
    const tg = target();
    let hi = 0;
    for (const k of Object.keys(bells)) {
      const b = bells[k];
      const want = !!(showNext && tg && tg.key === k && !(turn && turn.markWait)) && (G.phase === 'play' || G.phase === 'toy');
      setNext(k, want);
      b.v += (-55 * b.a - 4.2 * b.v) * dt;
      b.a += b.v * dt;
      b.a = Math.max(-0.45, Math.min(0.45, b.a));
      b.pivot.rotation.z = rm ? b.a * 0.3 : b.a;
      b.pop = Math.max(0, b.pop - dt * 4);
      b.flash = Math.max(0, b.flash - dt * 2.2);
      const breathe = b.next && !rm ? 0.04 * Math.sin(t * Math.PI * 1.6) : 0;
      b.mesh.scale.setScalar(b.s * (1 + 0.1 * b.pop + breathe + (b.next ? 0.05 : 0)));
      const k2 = Math.max(b.flash, b.next ? 0.5 + (rm ? 0 : 0.25 * Math.sin(t * Math.PI * 1.6)) : 0);
      bellCenter(b, tmp);
      halos.set(b.i, tmp.x, tmp.y, tmp.z + 0.4, b.color, k2);
      hi = Math.max(hi, k2);
    }
    halos.commit();
    // shaker
    shake.v += (-70 * shake.a - 5 * shake.v) * dt; shake.a += shake.v * dt;
    strap.rotation.z = (rm ? 0.3 : 1) * Math.max(-0.5, Math.min(0.5, shake.a));
    if (turn && turn.markWait && S.time - turn.markWait.t0 > 3 * ts()) clearMark(false);
    // elves go back to happy
    for (const k of FRONT) { const e = elves[k]; if (e.until && S.time > e.until) { e.until = 0; e.spr.setMood('happy'); } }
    // string lights: a gentle chase after a song (≤ 1.5 steps/s; steady under less motion)
    if (S.time < chaseUntil) bulbs.chase(t);
    else if (chaseUntil) { chaseUntil = 0; for (let i = 0; i < bulbs.count; i++) if (bulbs.isLit(i)) bulbs.setLit(i, true); }
    // snow globe: fills with progress, shakes at a song's end, swirls its flakes
    const fy = 0.05 + G.progress * 0.95;
    fill.scale.y += (fy - fill.scale.y) * Math.min(1, dt * 4);
    fill.position.y = 1.05 + fill.scale.y * 0.42;
    globeShake = Math.max(0, globeShake - dt);
    globe.rotation.z = rm ? 0 : Math.sin(t * 18) * 0.08 * globeShake;
    const swirl = 0.3 + globeShake * 2;
    gfl.forEach((f, i) => {
      f.y -= dt * f.v * (globeShake > 0 ? -0.6 : 0.25) * (rm ? 0.3 : 1);
      if (f.y < 0) f.y += 1; if (f.y > 1) f.y -= 1;
      const a = f.a + t * swirl * (rm ? 0.2 : 1) * 0.6;
      const hy = 1.25 + f.y * 1.9, rr = f.r * Math.sqrt(Math.max(0, 1 - Math.pow((hy - 2.05) / 1.3, 2))) * 1.1;
      globeFlakes.set(i, Math.cos(a) * rr, hy, Math.sin(a) * rr, '#ffffff', 1);
    });
    globeFlakes.commit();
    // metronome dot: the band's tempo (L4) or the Bell Lab tempo
    let bpm = 0;
    if (remix && bend) bpm = bend.get('tempo');
    else if (G.level === 4 && G.tempo) bpm = G.tempo;
    if (remix) {
      if (LP.state !== 'off') {
        LP.t += dt;
        const b = Math.floor(LP.t / beatLen());
        if (b !== LP.beat) { LP.beat = b; loopBeat(b); }
      } else {
        const ph = (t * bpm) / 60;
        if (Math.floor(ph) !== Math.floor(ph - (dt * bpm) / 60)) LP.pulse = 1;
      }
    } else if (bpm) {
      const ph = (t * bpm) / 60;
      if (Math.floor(ph) !== Math.floor(ph - (dt * bpm) / 60)) LP.pulse = 1;
    }
    LP.pulse = Math.max(0, LP.pulse - dt * 3);
    metro.dim(0, Math.max(bandBeat, LP.pulse) * 0.9); metro.commit();
    bandBeat = Math.max(0, bandBeat - dt * 2.5);
    const pct = Math.round(G.progress * 100);
    const label = remix ? (LP.state === 'rec' ? 'REC ●' : LP.state === 'count' ? 'COUNT-IN' : LP.state === 'play' ? 'LOOP ♪' : `${bpm} BPM`) : `SONG ${pct}%`;
    if (globeLabel !== label) { globeLabel = label; globePin.set(label); }
    // CLICK glows when it is the next step (Level 1) or a JINGLE! mark is waiting
    const cg = !!(turn && (G.phase === 'play') && (turn.markWait || (showNext && tg && tg.key === 'click')));
    if (cg !== clickGlow) { clickGlow = cg; S.rail.glow('click', cg); shakerPin.inner.classList.toggle('jj-bellpin', cg); shakerPin.inner.classList.toggle('is-next', cg); }
  });

  /* ── start ── */
  async function start() {
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => (k === 'click' ? jingle({ quiet: true }) : ring(k, { quiet: true })) });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    if (remix) {
      await S.card({ kicker: 'FREE PLAY · BELL LAB', title: 'Bell Lab', lines: ['Make 9 pads: add W A S D on the back!', 'Every pad rings. CLICK opens SETTINGS.', { text: 'Set LOOP to REC, press SPACE, and jam on your loop.', small: true }],
        keys: [{ key: 'space', label: 'JAM', primary: true }] });
      if (!alive) return;
      bend.locked = false;
      applyScale();
      kit.hud.message('CLICK or ⚙ opens SETTINGS');
      runToy();
      return;
    }
    await S.card({ kicker: 'JINGLE JAM', title: 'Jingle Jam', lines: ['Make 5 bell pads: foil cupcake liners or 5 bananas!', 'The elf choir rings a tune. You ring it back.', { text: 'Tape jingle bells to a foil strip for CLICK.', small: true }],
      keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    runPlay();
  }

  const hooks = {
    state: () => ({ phase: G.phase, level: G.level, mode: remix ? 'remix' : 'play', turn: turn ? { i: turn.i, n: turn.seq.length, next: target() && target().key, mark: !!turn.markWait, reveal: turn.reveal } : null,
      wrong: G.wrong, stars: G.stars, notes: G.notes, presses: G.presses, tempo: G.tempo, badge: G.badge, loop: LP.state, completed: G.completed, card: S.cardOpen, stats: S.stats() }),
    get level() { return G.level; },
    win() { S.closeCard(); G.run++; turn = null; complete(3); },
    async bot() {
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await keys.press(k, 40); await kit.after(90); } await kit.after(300); continue; }
        if ((G.phase === 'play' || G.phase === 'toy') && turn) {
          if (turn.markWait) { await keys.press('click', 90); await kit.after(300); continue; }
          const tg = target();
          if (!tg) { await kit.after(60); continue; }
          await keys.press(tg.key, 90);
          await kit.after((tg.beats || 1) * 300);
          continue;
        }
        await kit.after(80);
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false;
      G.run++;
      for (const off of offs) off();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}

/* ───────────────────────────── the elves (drawn, no image files) ───────────────────────────── */

function drawElf(color, key) {
  const seed = { left: 0, down: 1, space: 2, up: 3, right: 4 }[key] || 0;
  return (g, W, H, mood) => {
    const ink = '#1f1a2e', skin = ['#ffd6b8', '#f2b58e', '#c98a5e', '#ffe0c8', '#a8704a'][seed], hair = ['#7a3b1e', '#2a1a12', '#d9a441', '#c0442b', '#1a1a1a'][seed];
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = ink;
    const cx = W / 2;
    const P = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
    const C = (x, y, r, fill, stroke = true) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) g.stroke(); };
    // legs (red-white stripes) + curly shoes
    for (const s of [-1, 1]) {
      g.fillStyle = '#ffffff'; g.fillRect(cx + s * 22 - 10, 248, 20, 46); g.strokeRect(cx + s * 22 - 10, 248, 20, 46);
      g.fillStyle = '#e8112d'; for (let y = 254; y < 292; y += 14) g.fillRect(cx + s * 22 - 8, y, 16, 6);
      g.beginPath(); g.moveTo(cx + s * 12, 292); g.quadraticCurveTo(cx + s * 50, 300, cx + s * 54, 280); g.lineTo(cx + s * 60, 286); g.quadraticCurveTo(cx + s * 58, 312, cx + s * 10, 312); g.closePath();
      g.fillStyle = '#1f9e5a'; g.fill(); g.stroke();
    }
    // arms (behind the tunic)
    const arm = (s, up) => {
      g.lineWidth = 20; g.strokeStyle = ink;
      const sx = cx + s * 40, sy = 196;
      const ex = up ? cx + s * 78 : (mood === 'point' && s > 0 ? cx + 112 : cx + s * 62), ey = up ? 118 : (mood === 'point' && s > 0 ? 176 : 248);
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      g.lineWidth = 12; g.strokeStyle = color; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      g.lineWidth = 7; g.strokeStyle = ink;
      C(ex, ey, 13, skin);
      return [ex, ey];
    };
    const up = mood === 'cheer';
    arm(-1, up || mood === 'sing');
    const [hx, hy] = arm(1, up);
    // tunic with a zigzag hem
    g.beginPath(); g.moveTo(cx - 36, 172); g.lineTo(cx + 36, 172); g.lineTo(cx + 62, 252);
    for (let i = 0; i <= 6; i++) g.lineTo(cx + 62 - i * (124 / 6), 252 + (i % 2 ? 14 : 0));
    g.closePath(); g.fillStyle = color; g.fill(); g.stroke();
    // belt + buckle
    g.fillStyle = ink; g.fillRect(cx - 46, 212, 92, 14);
    g.fillStyle = '#ffcf33'; g.fillRect(cx - 11, 209, 22, 20); g.strokeRect(cx - 11, 209, 22, 20);
    // collar
    P([[cx - 40, 170], [cx - 20, 190], [cx, 172], [cx + 20, 190], [cx + 40, 170]], '#ffffff');
    // a little gold hand bell in the right hand (not when pointing)
    if (mood !== 'point') { P([[hx - 12, hy - 4], [hx + 12, hy - 4], [hx + 18, hy + 22], [hx - 18, hy + 22]], '#ffcf33'); C(hx, hy + 26, 5, ink, false); }
    // head, ears
    for (const s of [-1, 1]) P([[cx + s * 38, 120], [cx + s * 74, 96], [cx + s * 44, 142]], skin);
    C(cx, 124, 46, skin);
    // hair fringe
    g.fillStyle = hair; g.beginPath(); g.arc(cx, 112, 40, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    // hat: a floppy cone in the bell color, white fur band, pompom
    g.beginPath(); g.moveTo(cx - 48, 96); g.quadraticCurveTo(cx - 10, 4, cx + 70, 24); g.quadraticCurveTo(cx + 30, 52, cx + 48, 96); g.closePath();
    g.fillStyle = color; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(cx, 96, 54, 13, 0, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    C(cx + 74, 26, 15, '#ffffff');
    // face
    const blush = 'rgba(255,95,162,.45)';
    C(cx - 26, 140, 9, blush, false); C(cx + 26, 140, 9, blush, false);
    g.fillStyle = ink;
    if (mood === 'cheer') { g.lineWidth = 5; g.beginPath(); g.arc(cx - 16, 124, 7, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(cx + 16, 124, 7, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.lineWidth = 7; }
    else { C(cx - 16, 122, 6, ink, false); C(cx + 16, 122, 6, ink, false); C(cx - 14, 120, 2, '#ffffff', false); C(cx + 18, 120, 2, '#ffffff', false); }
    if (mood === 'sing') { g.beginPath(); g.ellipse(cx, 148, 9, 12, 0, 0, Math.PI * 2); g.fillStyle = '#7a1030'; g.fill(); g.lineWidth = 5; g.stroke(); }
    else if (mood === 'cheer') { g.beginPath(); g.arc(cx, 142, 15, 0, Math.PI); g.closePath(); g.fillStyle = '#7a1030'; g.fill(); g.lineWidth = 5; g.stroke(); }
    else { g.lineWidth = 5; g.beginPath(); g.arc(cx, 140, 13, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
    g.lineWidth = 7;
    // music notes when singing
    if (mood === 'sing') {
      g.fillStyle = '#ffffff'; g.font = 'bold 44px Arial'; g.lineWidth = 6; g.strokeText('♪', cx - 116, 70); g.fillText('♪', cx - 116, 70);
    }
  };
}
