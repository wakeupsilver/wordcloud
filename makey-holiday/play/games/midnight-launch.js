// MAKEY HOLIDAY — play/games/midnight-launch.js  ·  "Midnight Launch" (docs/GAME-DESIGN.md §5)
// New Year rhythm game. Count down from 10 to 0 with the whole class on SPACE, then burst rising firework shells to
// Auld Lang Syne: four launch tubes (← ↓ ↑ → = RED GREEN GOLD BLUE, left to right like a stomp mat), a shell climbs a
// glowing guide string and you press its tube while it is inside the burst ring (±450 ms × timeScale). Finale: BOOM.
// Level 1 is guided and cannot be failed (shells freeze in the ring). 2P "Echo Show" on the intro card (↓ 2 PLAYERS):
// one player launches 4 shells, the other echoes them on the back pins (A S W D). Remix: "Sky Painter" (BEND panel).
// Pure, testable logic (melody, chart builder, selfTest) is exported at the top.

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'midnight-launch', title: 'Midnight Launch', pathway: 'holiday',
  controls: ['left', 'down', 'up', 'right', 'space', 'click'],
  modes: ['play', 'remix'],
};

/* ───────────────────────────── music + chart (pure) ───────────────────────────── */

export const N = Object.freeze({ C4: 60, D4: 62, F4: 65, G4: 67, A4: 69, C5: 72, D5: 74 });
const { C4, D4, F4, G4, A4, C5, D5 } = N;
// Auld Lang Syne (trad., Burns 1788), F major, [midi, beats]. Checked against the standard tune (in G: D|G.GGB|A.GAB|G.GBd|e3e|
// d.BBG|A.GAB|G.EED|G3), transposed down a tone: C|F.FFA|G.FGA|F.FAC|D3D|C.AAF|G.FGA|F.DDC|F3. 16 + 16 beats, pickup on beat 0.
export const LINE1 = Object.freeze([
  [C4, 1],                                                                    // Should
  [F4, 1.5], [F4, 0.5], [F4, 1], [A4, 1], [G4, 1.5], [F4, 0.5], [G4, 1], [A4, 1],   // auld acquaintance be forgot
  [F4, 1.5], [F4, 0.5], [A4, 1], [C5, 1], [D5, 3],                                  // and never brought to mind
]);
export const LINE2 = Object.freeze([
  [D5, 1],                                                                    // Should
  [C5, 1.5], [A4, 0.5], [A4, 1], [F4, 1], [G4, 1.5], [F4, 0.5], [G4, 1], [A4, 1],   // auld acquaintance be forgot
  [F4, 1.5], [D4, 0.5], [D4, 1], [C4, 1], [F4, 3],                                  // and days of auld lang syne
]);
export const AULD = Object.freeze([...LINE1, ...LINE2]);
export const LANES = Object.freeze(['left', 'down', 'up', 'right']);
export const LANE = (m) => (m <= 62 ? 'left' : m === 65 ? 'down' : m <= 69 ? 'up' : 'right');
// pad chords under the melody, by beat inside a 32-beat verse (bars start on beat 1; the pickup is beat 0)
const CHORD_AT = { 1: 'F', 5: 'C', 9: 'F', 13: 'Bb', 17: 'F', 21: 'C', 25: 'Bb', 27: 'C', 29: 'F' };
const CHORDS = { F: [53, 57, 60], C: [48, 52, 55, 58], Bb: [46, 50, 53] };

/**
 * Turn a melody into shells. notes [[midi, beats]], bpm. opts { minBeats=1 (shorter notes are dropped), keepHalfIfLaneChanges
 * (keep a short note when its tube differs from both melody neighbours; only for note index ≥ halfFrom), minSameLaneMs=780,
 * minGapMs=400 } → [{ i, beat, t (s), midi, lane }]. A shell that would rise in the same tube < minSameLaneMs after the last
 * one (or < minGapMs after any shell) is dropped.
 */
export function chartOf(notes, bpm, o = {}) {
  const minBeats = o.minBeats == null ? 1 : o.minBeats, halfFrom = o.halfFrom || 0;
  const sameMs = o.minSameLaneMs == null ? 780 : o.minSameLaneMs, gapMs = o.minGapMs == null ? 400 : o.minGapMs;
  const spb = 60 / bpm, out = [], lastIn = {};
  let beat = 0, last = -1e9;
  notes.forEach(([m, b], i) => {
    const at = beat; beat += b;
    if (!m) return;
    let keep = b >= minBeats;
    if (!keep && o.keepHalfIfLaneChanges && i >= halfFrom) {
      const prev = notes[i - 1], next = notes[i + 1], L = LANE(m);
      keep = !!prev && !!next && LANE(prev[0]) !== L && LANE(next[0]) !== L;
    }
    if (!keep) return;
    const t = at * spb, lane = LANE(m);
    if ((t - (lastIn[lane] ?? -1e9)) * 1000 < sameMs - 1e-6 || (t - last) * 1000 < gapMs - 1e-6) return;
    out.push({ i, beat: at, t, midi: m, lane });
    lastIn[lane] = t; last = t;
  });
  return out;
}
export const beatsOf = (notes) => notes.reduce((s, n) => s + n[1], 0);

/** The four levels (index 0 = guided). song = the melody that plays; chart = the shells. */
export const LEVELS = Object.freeze([
  { name: 'Light the Fuses', count: 5, guided: ['left', 'down', 'up', 'right', 'left', 'up', 'down', 'right'], stars: null },
  { name: 'Countdown in the Park', count: 10, bpm: 72, song: [...LINE1, ...LINE1], phrase: 16, chart: { minBeats: 1 }, stars: [2, 6], where: 'park' },
  { name: 'Rooftop Show', count: 10, bpm: 76, song: [...AULD], phrase: 32, chart: { minBeats: 1 }, stars: [3, 8], where: 'roof' },
  { name: 'Midnight!', count: 10, bpm: 66, song: [...AULD, ...AULD], phrase: 32, chart: { minBeats: 1, keepHalfIfLaneChanges: true, halfFrom: AULD.length }, stars: [3, 9], where: 'tower' },
]);
export const levelChart = (L) => (L.song ? chartOf(L.song, L.bpm, L.chart) : []);

/** Node self-test: melody sanity + every level's chart gaps (≥ 400 ms overall, ≥ 780 ms in one tube). Returns { ok, errors }. */
export function selfTest() {
  const errors = [];
  const ok = (c, msg) => { if (!c) errors.push(msg); };
  ok(beatsOf(LINE1) === 16 && beatsOf(LINE2) === 16, 'each line of the verse is 16 beats');
  ok(AULD.every(([m]) => [C4, D4, F4, G4, A4, C5, D5].includes(m)), 'only the 7 tube notes');
  ok(AULD[0][0] === C4 && AULD[AULD.length - 1][0] === F4, 'starts on the C pickup, ends on F');
  const counts = [0, 22, 22, 46];
  LEVELS.forEach((L, li) => {
    if (!L.song) return;
    const ch = levelChart(L);
    ok(ch.length === counts[li], `L${li + 1}: ${ch.length} shells (want ${counts[li]})`);
    for (let i = 1; i < ch.length; i++) ok(ch[i].t - ch[i - 1].t >= 0.4 - 1e-9, `L${li + 1}: gap ${Math.round((ch[i].t - ch[i - 1].t) * 1000)} ms < 400`);
    const lastIn = {};
    for (const s of ch) { if (lastIn[s.lane] != null) ok(s.t - lastIn[s.lane] >= 0.78 - 1e-9, `L${li + 1}: same tube ${Math.round((s.t - lastIn[s.lane]) * 1000)} ms < 780`); lastIn[s.lane] = s.t; }
    if (li === 3) {
      const extra = ch.filter((s) => L.song[s.i][1] < 1);
      ok(extra.length === 2 && extra.every((s) => s.midi === F4), 'L4 adds exactly the two F half-beats (G·F·G)');
      let min = 9; for (let i = 1; i < ch.length; i++) min = Math.min(min, ch[i].t - ch[i - 1].t);
      ok(Math.abs(min - 30 / 66) < 1e-6, 'L4 shortest gap is 455 ms');
    }
  });
  return { ok: errors.length === 0, errors };
}

// 5×7 spark font for the finale word (the word is also shown as DOM text)
const FONT = {
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111',
  3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
  6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110',
  9: '01110100011000101111000010001001100', A: '01110100011000111111100011000110001', C: '01110100011000010000100001000101110',
  E: '11111100001000011110100001000011111', H: '10001100011000111111100011000110001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  S: '01111100001000001110000010000111110', W: '10001100011000110101101011010101010', Y: '10001100010101000100001000010000100',
  ' ': '00000000000000000000000000000000000',
};

/* ───────────────────────────── the game ───────────────────────────── */

const LANE_X = { left: -7.5, down: -2.5, up: 2.5, right: 7.5 };
const LANE_COL = { left: '#ff3b4f', down: '#2fdc7a', up: '#ffcf33', right: '#3fa2ff' };
const LANE_WORD = { left: 'RED', down: 'GREEN', up: 'GOLD', right: 'BLUE' };
const LANE_BURST = {
  left: { colors: ['#ff3b4f', '#ff8a9a', '#ffffff', '#ffd0d6'] },
  down: { colors: ['#2fdc7a', '#bfffd9', '#8ef0d0', '#ffffff'], speed: 4, life: 2.6, gravity: 5 },
  up: { colors: ['#ffcf33', '#ffe680', '#ffffff', '#ff8a1e'], count: 70, speed: 8, life: 1 },
  right: { colors: ['#3fa2ff', '#9fe0ff', '#ffffff', '#4cc3f0'] },
};
const P2_LANE = { a: 'left', s: 'down', w: 'up', d: 'right' };
const LANE_P2 = { left: 'a', down: 's', up: 'w', right: 'd' };
const TUBE_Z = 1.6, TUBE_TOP = 2.3, RING_Y = 9, RING_R = 1.55;
const TOWER = { x: 0, z: -11, clockY: 10.9 };
const SAY = ['Zero!', 'One!', 'Two!', 'Three!', 'Four!', 'Five!', 'Six!', 'Seven!', 'Eight!', 'Nine!', 'Ten!'];
const INK = '#1f1a2e';

const CSS = `
.ml-count{font-family:'Bungee','Arial Black',sans-serif;font-size:156px;line-height:1;color:#e9eeff;-webkit-text-stroke:6px ${INK};paint-order:stroke fill;
  text-shadow:7px 7px 0 ${INK};transition:color .2s}
.ml-count.is-lit{color:#ffcf33;text-shadow:7px 7px 0 ${INK},0 0 46px rgba(255,207,51,.95)}
.ml-count.is-pop{animation:ml-pop .45s cubic-bezier(.3,1.6,.6,1)}
.ml-count.is-zero{font-size:120px;color:#ffcf33}
.s25[data-motion=reduced] .ml-count.is-pop{animation:none}
@keyframes ml-pop{0%{transform:scale(.4) rotate(-6deg);opacity:.2}100%{transform:none;opacity:1}}
.ml-banner{font-family:'Bungee','Arial Black',sans-serif;font-size:40px;text-align:center;line-height:1.1;color:#ffcf33;-webkit-text-stroke:3px ${INK};paint-order:stroke fill;text-shadow:4px 4px 0 ${INK};
  white-space:nowrap;animation:ml-pop .5s cubic-bezier(.3,1.6,.6,1)}
.s25[data-motion=reduced] .ml-banner{animation:none}
.ml-word{font-family:'Bungee','Arial Black',sans-serif;font-size:30px;color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;text-shadow:3px 3px 0 ${INK};white-space:nowrap}
.ml-bigkey .s25-key{min-width:66px;height:60px;font-size:32px;border-width:4px;box-shadow:0 4px 0 ${INK}}
.ml-tubepin{font-size:20px;padding:3px 12px 4px}
.ml-tubepin .s25-key{min-width:32px;height:30px;font-size:15px}
.ml-p2{display:none}
.ml-two .ml-p2{display:inline-grid;background:#ff5fa2;color:#fff;margin-left:2px}
.ml-strip{position:absolute;left:50%;top:12px;transform:translateX(-50%);display:flex;align-items:center;gap:5px;padding:7px 10px;z-index:3;
  background:rgba(31,26,46,.88);border:3px solid #fff;border-radius:16px;box-shadow:4px 4px 0 ${INK};font-family:'Fjalla One','Arial Narrow',sans-serif;color:#fff;font-size:20px}
.ml-strip__lab{padding:0 6px 0 2px;letter-spacing:.04em;white-space:nowrap}
.ml-cell{width:38px;height:38px;border-radius:10px;border:3px solid #4a4466;display:grid;place-items:center;font-family:'Bungee','Arial Black',sans-serif;font-size:18px;color:${INK}}
.ml-cell.is-now{outline:4px solid #fff;outline-offset:1px}
.ml-cell.is-done{opacity:.35}
.ml-tell{position:absolute;left:50%;top:var(--tell-top,16px);transform:translate(-50%,-12px);opacity:0;z-index:3;padding:6px 18px 8px;border-radius:999px;background:#fff;color:${INK};
  border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;font-size:22px;white-space:nowrap;transition:opacity .25s,transform .25s;pointer-events:none}
.ml-tell.is-on{opacity:1;transform:translate(-50%,0)}
.s25[data-motion=reduced] .ml-tell{transition:none}
.ml-two .s25-rail{width:176px;display:grid;grid-template-columns:84px 84px;grid-template-rows:repeat(6,minmax(0,1fr));grid-auto-flow:column;gap:8px;align-content:center}
.ml-two .s25-rail .s25-tool{min-height:0;max-height:none}
`;

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const ts = () => kit.settings.timeScale || 1;
  const P2COL = '#ff5fa2';
  const S = createStage25d(root, kit, {
    ...F.stageLook('newyear'),
    label: 'New Year\'s Eve: a night city skyline with a big clock tower, four firework launch tubes on a stage, glowing rings in the sky, and a party crowd',
    rail: [
      ...LANES.map((k) => ({ key: k, label: LANE_WORD[k], color: LANE_COL[k] })),
      { key: 'space', label: remix ? 'SHOW' : 'BOOM', color: '#e0a800' },
      remix ? { key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend } : { key: 'click', label: 'BOOM', color: '#e0a800' },
      ...(remix ? [] : ['a', 's', 'w', 'd'].map((k) => ({ key: k, label: LANE_WORD[P2_LANE[k]], color: P2COL }))),
    ],
    scanKeys: () => (G.twoP ? null : ['left', 'down', 'up', 'right', 'space', 'click']),
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'count', label: 'COUNT', value: '–' }, { id: 'show', label: 'SHOW', value: null }],
    camera: { fov: 28, tilt: 8, target: [0, 7, 0], fit: [28, 18], sway: 0.2 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.holly });
  const style = S.view.ownerDocument.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);
  // the W A S D rail buttons only show in 2P
  const railBtn = (k) => [...S.shell.querySelectorAll('.s25-tool')].find((b) => (b.getAttribute('aria-label') || '').endsWith(`(${S.keycap(k)})`));
  const setTwoP = (on) => { S.shell.classList.toggle('ml-two', on); for (const k of ['a', 's', 'w', 'd']) { const b = railBtn(k); if (b) b.style.display = on ? '' : 'none'; } };

  const G = {
    phase: 'intro', li: 0, t: 0, completed: false, twoP: false, missed: 0, hits: 0, total: 0, stars: [], countIdx: -1, countAt: 0, countLit: 0,
    boomReady: false, shells: [], song: null, lastPraise: -9, lastPfft: -9, guide: null, echo: null, toy: null, sparks: null, presses: 0,
  };
  setTwoP(false);

  /* ── the set ── */
  F.winterBackdrop(S, { frame: 'newyear', stars: 90, moonAt: [0.78, 0.62],
    pines: [[-19, -6, 1], [-22, -10, 1.25], [-16.5, -9, 0.85], [19, -6, 1], [22.5, -10, 1.2], [16.5, -9, 0.9], [-27, -8, 1.2], [27, -8, 1.2]] });
  F.snowfall(S, { count: 70, speed: 0.7 });
  // skyline: instanced buildings + instanced lit windows (2 draws)
  const rnd = F.mulberry(2027);
  const BLD = [];
  for (let x = -40; x <= 40;) {
    const w = 2.6 + rnd() * 3.2, h = 4 + rnd() * 9 + (Math.abs(x) < 12 ? 2 : 0), z = -19 - rnd() * 7;
    if (Math.abs(x + w / 2) > 2.6) BLD.push([x + w / 2, h, z, w, 2 + rnd() * 2]);
    x += w + 0.3 + rnd() * 0.9;
  }
  const bTones = ['#2b2f6e', '#33397f', '#262a62', '#3b3489', '#2d3a7a'];
  const bIns = S.instanced(S.geo.box(1, 1, 1, 0.08), S.mat('#ffffff'), BLD.length + 8, { colors: true });
  BLD.forEach(([x, h, z, w, d], i) => bIns.set(i, x, h / 2, z, w, h, d, 0, bTones[i % bTones.length]));
  // rooftop water tanks / boxes
  const extras = BLD.filter((_, i) => i % 3 === 1).slice(0, 8);
  extras.forEach(([x, h, z, w], i) => bIns.set(BLD.length + i, x + (i % 2 ? 0.4 : -0.4) * w * 0.4, h + 0.5, z, 0.9, 1, 0.9, 0.3, '#1d2050'));
  bIns.count(BLD.length + extras.length); bIns.commit();
  const WIN = [];
  BLD.forEach(([x, h, z, w, d]) => {
    const cols = Math.max(2, Math.floor(w / 0.9)), rows = Math.max(2, Math.floor(h / 1.3));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (rnd() < 0.42) continue;
      WIN.push([x - w / 2 + (c + 0.5) * (w / cols), 0.9 + r * 1.3, z + d / 2 + 0.02, rnd() < 0.18 ? '#9fd8ff' : rnd() < 0.5 ? '#ffd66b' : '#ffb347']);
    }
  });
  const wIns = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffffff', { basic: true }), WIN.length, { colors: true });
  WIN.forEach(([x, y, z, c], i) => wIns.set(i, x, y, z, 0.42, 0.55, 0.06, 0, c));
  wIns.count(WIN.length); wIns.commit();

  // clock tower (1 merged mesh) + clock face + hands
  const tw = F.toy(S, [
    { g: new T.BoxGeometry(5.2, 1.2, 5.2), at: [0, 0.6, 0], color: '#3a3577' },
    { g: new T.BoxGeometry(3.6, TOWER.clockY - 1.2, 3.6), at: [0, (TOWER.clockY - 1.2) / 2 + 0.6, 0], color: '#4a4592' },
    { g: new T.BoxGeometry(3.9, 0.4, 3.9), at: [0, 4.2, 0], color: '#ffcf33' },
    { g: new T.BoxGeometry(4.6, 4.4, 4.6), at: [0, TOWER.clockY, 0], color: '#5a54a8' },
    { g: new T.BoxGeometry(4.9, 0.45, 4.9), at: [0, TOWER.clockY - 2.3, 0], color: '#ffcf33' },
    { g: new T.BoxGeometry(4.9, 0.45, 4.9), at: [0, TOWER.clockY + 2.3, 0], color: '#ffcf33' },
    { g: new T.ConeGeometry(3.5, 2.8, 4), at: [0, TOWER.clockY + 3.9, 0], rot: [0, Math.PI / 4, 0], color: '#2b2766' },
    { g: new T.CylinderGeometry(0.08, 0.14, 1.2, 6), at: [0, TOWER.clockY + 5.8, 0], color: '#ffcf33' },
    { g: new T.SphereGeometry(0.3, 10, 8), at: [0, TOWER.clockY + 6.5, 0], color: '#ffcf33' },
    ...[0, 1, 2].map((i) => ({ g: new T.BoxGeometry(0.7, 1.4, 0.1), at: [-1 + i, 5.6 + (i % 2) * 0.3, 1.82], color: '#ffd66b' })),
  ], { at: [TOWER.x, 0, TOWER.z] });
  const face = S.cyl(1.9, 1.9, 0.2, { seg: 32, at: [TOWER.x, TOWER.clockY, TOWER.z + 2.35], mat: S.mat('#fff4dc', { basic: true }) });
  face.rotation.x = Math.PI / 2;
  F.toy(S, Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2, big = i % 3 === 0;
    return { g: new T.BoxGeometry(big ? 0.22 : 0.12, big ? 0.5 : 0.3, 0.06), at: [Math.sin(a) * 1.55, Math.cos(a) * 1.55, 0], rot: [0, 0, -a], color: INK };
  }), { at: [TOWER.x, TOWER.clockY, TOWER.z + 2.48] });
  const handH = S.box(0.24, 1.0, 0.08, { color: INK, at: [0, 0, 0] }); handH.geometry = handH.geometry.clone(); handH.geometry.translate(0, 0.5, 0);
  const handM = S.box(0.16, 1.5, 0.08, { color: INK, at: [0, 0, 0] }); handM.geometry = handM.geometry.clone(); handM.geometry.translate(0, 0.75, 0);
  handH.position.set(TOWER.x, TOWER.clockY, TOWER.z + 2.56); handM.position.set(TOWER.x, TOWER.clockY, TOWER.z + 2.6);
  const clock = { m: 55 };     // minutes past 11
  const setClock = (minutes) => { clock.m = minutes; const mm = minutes % 60, hh = 11 + minutes / 60; handM.rotation.z = -(mm / 60) * Math.PI * 2; handH.rotation.z = -((hh % 12) / 12) * Math.PI * 2; };
  setClock(55);
  const towerGlow = F.glowPoints(S, 2, { size: 9 });
  towerGlow.set(0, TOWER.x, TOWER.clockY, TOWER.z + 2.3, '#fff1c0', 0.45); towerGlow.set(1, TOWER.x, TOWER.clockY + 6.5, TOWER.z, '#ffcf33', 0.25); towerGlow.count(2); towerGlow.commit();

  // the stage: a long platform with gold trim and a string of bulbs
  F.toy(S, [
    { g: new T.BoxGeometry(22, 0.8, 4.6), at: [0, 0.4, TUBE_Z], color: '#3a2a6e' },
    { g: new T.BoxGeometry(22.3, 0.22, 4.9), at: [0, 0.86, TUBE_Z], color: '#ffcf33' },
    { g: new T.BoxGeometry(22.3, 0.5, 0.2), at: [0, 0.35, TUBE_Z + 2.4], color: '#e0a800' },
  ]);
  F.stringLights(S, { points: [[-11, 3.2, TUBE_Z - 2.2], [-3.8, 3.6, TUBE_Z - 2.2], [3.8, 3.6, TUBE_Z - 2.2], [11, 3.2, TUBE_Z - 2.2]], sag: 0.9, lit: true });
  [-11, 11].forEach((x) => F.toy(S, [{ g: new T.CylinderGeometry(0.12, 0.16, 3.3, 8), at: [x, 1.65, TUBE_Z - 2.2], color: '#2a2a4a' }]));

  // launch tubes (one merged toy each so a tube can recoil)
  const tubes = {};
  for (const k of LANES) {
    const c = LANE_COL[k];
    const mesh = F.toy(S, [
      { g: new T.CylinderGeometry(1.05, 1.15, 0.4, 16), at: [0, 1.05, 0], color: '#2a2340' },
      { g: new T.CylinderGeometry(0.7, 0.78, 1.5, 16), at: [0, 1.9, 0], color: c },
      { g: new T.CylinderGeometry(0.72, 0.72, 0.18, 16), at: [0, 1.55, 0], color: '#ffffff' },
      { g: new T.CylinderGeometry(0.72, 0.72, 0.18, 16), at: [0, 2.15, 0], color: '#ffffff' },
      { g: new T.TorusGeometry(0.7, 0.12, 8, 18), at: [0, 2.65, 0], rot: [Math.PI / 2, 0, 0], color: '#ffcf33' },
      { g: new T.CylinderGeometry(0.58, 0.58, 0.05, 16), at: [0, 2.62, 0], color: '#14121c' },
    ], { at: [LANE_X[k], 0, TUBE_Z] });
    tubes[k] = { mesh, sq: 0 };
  }
  // guide strings (one transparent merged mesh) + rings (4 meshes, own material each so they can light up)
  const strMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false });
  const strings = new T.Mesh(F.mergeParts(S, LANES.map((k) => ({ g: new T.CylinderGeometry(0.05, 0.05, RING_Y - RING_R - TUBE_TOP, 6), at: [LANE_X[k], (RING_Y - RING_R + TUBE_TOP) / 2, TUBE_Z], color: LANE_COL[k] }))), strMat);
  S.scene.add(strings);
  const ringGeo = new T.TorusGeometry(RING_R, 0.16, 10, 40);
  const rings = {};
  const fillGeo = new T.CircleGeometry(RING_R - 0.05, 40);
  for (const k of LANES) {
    const m = new T.MeshBasicMaterial({ color: LANE_COL[k], transparent: true, opacity: 0.55 });
    const mesh = new T.Mesh(ringGeo, m);
    mesh.position.set(LANE_X[k], RING_Y, TUBE_Z);
    S.scene.add(mesh);
    // the "press now" fill: a disc inside the ring that brightens while a shell is in its window
    const fm = new T.MeshBasicMaterial({ color: LANE_COL[k], transparent: true, opacity: 0, depthWrite: false });
    const fill = new T.Mesh(fillGeo, fm);
    fill.position.set(LANE_X[k], RING_Y, TUBE_Z - 0.12);
    S.scene.add(fill);
    rings[k] = { mesh, m, fill, fm, k: 0, base: 1 };
  }
  const halo = F.glowPoints(S, 4, { size: 6.5 });
  LANES.forEach((k, i) => halo.set(i, LANE_X[k], RING_Y, TUBE_Z - 0.1, LANE_COL[k], 0.12)); halo.count(4); halo.commit();
  // shells: a solid ball in the tube's color with an ink outline (readable over lit windows), a glow and a spark trail
  const SHELL_R = 0.46;
  const balls = S.instanced(S.geo.sphere(1, 16), S.mat('#ffffff', { basic: true }), 16, { colors: true });
  const ballInk = S.instanced(S.geo.sphere(1, 16), new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), 16);
  balls.mesh.renderOrder = 6; ballInk.mesh.renderOrder = 5; balls.count(0); ballInk.count(0);
  const cores = F.glowPoints(S, 32, { size: 3.2, renderOrder: 4 });
  const trail = F.glowPoints(S, 120, { size: 1.15, renderOrder: 5 });

  // crowd in party hats (sprites)
  const SKIN = ['#f3c7a5', '#d9a07a', '#a9714b', '#7a4a2e', '#f6d3b8'];
  const SHIRT = ['#e8112d', '#2ee6e6', '#ff5fa2', '#8ec640', '#9a47ff', '#ff8a1e', '#3fa2ff', '#ffcf33', '#1f9e5a', '#f84bf7'];
  const kidDraw = (i) => (g, W, H, mood) => {
    const cx = W / 2, up = mood === 'cheer';
    g.lineWidth = 7; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round';
    // arms
    g.strokeStyle = SKIN[i % SKIN.length]; g.lineWidth = 14;
    g.beginPath(); if (up) { g.moveTo(cx - 26, 128); g.lineTo(cx - 46, 76); g.moveTo(cx + 26, 128); g.lineTo(cx + 46, 76); } else { g.moveTo(cx - 28, 126); g.lineTo(cx - 40, 168); g.moveTo(cx + 28, 126); g.lineTo(cx + 40, 168); } g.stroke();
    // body
    g.fillStyle = SHIRT[i % SHIRT.length]; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(cx - 32, 112, 64, 80, 22); g.fill(); g.stroke();
    // head
    g.fillStyle = SKIN[(i * 3) % SKIN.length]; g.beginPath(); g.arc(cx, 88, 30, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(cx - 10, 84, 4, 0, 7); g.arc(cx + 10, 84, 4, 0, 7); g.fill();
    g.beginPath(); g.lineWidth = 4; if (up) { g.arc(cx, 96, 10, 0, Math.PI); g.fillStyle = '#7d0718'; g.fill(); } else g.arc(cx, 94, 9, 0.2, Math.PI - 0.2); g.stroke();
    // party hat
    const hc = SHIRT[(i + 4) % SHIRT.length];
    g.fillStyle = hc; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 22, 64); g.lineTo(cx + 4, 8); g.lineTo(cx + 22, 64); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 14, 46); g.lineTo(cx + 15, 46); g.moveTo(cx - 6, 28); g.lineTo(cx + 9, 28); g.stroke();
    g.fillStyle = '#ffcf33'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(cx + 4, 8, 8, 0, 7); g.fill(); g.stroke();
    if (up) { g.fillStyle = '#ffcf33'; g.beginPath(); g.arc(cx + 46, 70, 7, 0, 7); g.fill(); g.stroke(); }
  };
  const CROWD = [[-13.2, 4.6], [-11.6, 5.6], [-10.2, 4.4], [-12.4, 3.1], [-9.4, 6.2], [13.2, 4.6], [11.6, 5.6], [10.2, 4.4], [12.4, 3.1], [9.4, 6.2]];
  const crowd = CROWD.map(([x, z], i) => { const s = S.sprite({ draw: kidDraw(i), w: 128, h2: 200, height: 2.5 + (i % 3) * 0.25, at: [x, 0, z] }); return s; });
  const shadows = S.blobs(CROWD.length);
  CROWD.forEach(([x, z], i) => shadows.set(i, x, z, 0.7)); shadows.count(CROWD.length); shadows.commit();
  const cheer = (n = CROWD.length, h = 0.5) => { crowd.forEach((c, i) => { if (i < n || Math.random() < 0.4) { c.setMood('cheer'); c.hop(h, 360); } }); kit.after(900).then(() => alive && crowd.forEach((c) => c.setMood('happy'))); };

  // smiley fizzle sparks (a small pool)
  const fizzSpr = [0, 1, 2].map(() => {
    const s = S.sprite({ w: 96, h2: 96, height: 1.1, at: [0, -20, 0], pivot: 0.5, bob: 0, draw: (g, W) => {
      g.fillStyle = '#c9cbe0'; g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 22 : 40; g.lineTo(W / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(W / 2 - 8, W / 2 - 4, 3.5, 0, 7); g.arc(W / 2 + 8, W / 2 - 4, 3.5, 0, 7); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(W / 2 - 9, W / 2 + 9); g.quadraticCurveTo(W / 2, W / 2 + 4, W / 2 + 9, W / 2 + 10); g.stroke();
    } });
    s.obj.visible = false; return { s, busy: false };
  });
  // reduced-motion blooms (sphere scale-in, no spray)
  const blooms = [0, 1, 2, 3, 4, 5].map(() => {
    const m = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const mesh = new T.Mesh(S.geo.sphere(1, 18), m); mesh.visible = false; S.scene.add(mesh);
    return { mesh, m, t: 9, dur: 1.4, r: 2 };
  });
  // finale spark word
  const sparkPts = F.glowPoints(S, 320, { size: 1.05, renderOrder: 6 });

  /* ── labels on the stage ── */
  const tubePins = {};
  for (const k of LANES) {
    tubePins[k] = S.pin(`<span class="s25-key">${S.keycap(k)}</span><span class="s25-key ml-p2">${S.keycap(LANE_P2[k])}</span> ${LANE_WORD[k]}`,
      V3(LANE_X[k], 1.25, TUBE_Z + 1.3), { html: true, cls: 's25-pill ml-tubepin', anchor: 'center' });
  }
  const ringPins = {};
  for (const k of LANES) { ringPins[k] = S.pin(`<span class="s25-key">${S.keycap(k)}</span>`, V3(LANE_X[k], RING_Y, TUBE_Z + 0.3), { html: true, cls: 'ml-bigkey' }); ringPins[k].show(false); }
  const countPin = S.pin('', V3(TOWER.x, TOWER.clockY - 0.4, TOWER.z + 2.6), { cls: 'ml-count' }); countPin.show(false);
  const towerBanner = S.pin('HAPPY NEW YEAR!', V3(TOWER.x, 6.6, TOWER.z + 2.6), { cls: 'ml-banner' }); towerBanner.show(false);
  const spacePin = F.keyPin(S, 'space', 'BOOM', V3(0, 4.4, TUBE_Z), { anchor: 'center' }); spacePin.show(false);
  // during the countdown the COUNT key sits on the tower, right under the big digit (clear of the tubes)
  const countKey = F.keyPin(S, 'space', 'COUNT', V3(TOWER.x, TOWER.clockY - 0.4, TOWER.z + 2.6), { anchor: 'top', offset: [0, 86], cls: 's25-pill--big' }); countKey.show(false);
  const wordPin = S.pin('', V3(0, 9.9, 0), { cls: 'ml-word' }); wordPin.show(false);

  /* ── BEND panel (remix): created before our key handlers ── */
  let bend = null;
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'tempo', label: 'TEMPO', values: { min: 60, max: 120, step: 4 }, value: 76, format: (v) => v + ' BPM', onChange: () => { if (G.toy && G.toy.playing) startShow(); } },
      { id: 'ring', label: 'RING SIZE', values: ['BIG', 'HUGE', 'GIANT'], value: 'BIG', onChange: () => applyRing() },
      { id: 'burst', label: 'BURST', values: ['CLASSIC', 'WILLOW', 'CRACKLE', 'GIANT'], value: 'CLASSIC', onChange: () => bloom('up', 1) },
      { id: 'gravity', label: 'GRAVITY', values: ['MOON', 'EARTH', 'JUPITER'], value: 'EARTH', onChange: () => bloom('right', 1) },
      { id: 'word', label: 'FINALE WORD', values: ['YEAR', 'HAPPY', 'WOW', 'HELLO', 'MY CLASS'], value: 'YEAR' },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); bend.set('reset', '—'); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'left' });
  }
  const ringWin = () => (bend ? { BIG: 0.45, HUGE: 0.6, GIANT: 0.8 }[bend.get('ring')] : 0.45);
  function applyRing() { const s = bend ? { BIG: 1, HUGE: 1.2, GIANT: 1.4 }[bend.get('ring')] : 1; for (const k of LANES) { rings[k].base = s; rings[k].mesh.scale.setScalar(s); rings[k].fill.scale.setScalar(s); } }
  applyRing();
  const yearWord = () => { const d = new Date(); return String(d.getFullYear() + (d.getMonth() === 11 ? 1 : 0)); };

  /* ── a short line at the top of the stage (DOM, Lexend) ── */
  const tellEl = S.view.ownerDocument.createElement('div'); tellEl.className = 'ml-tell'; S.view.appendChild(tellEl);
  let tellT = null;
  function tell(text, ms = 2200) {
    tellEl.textContent = text; tellEl.classList.remove('is-on'); void tellEl.offsetWidth; tellEl.classList.add('is-on');
    if (tellT) tellT.cancel();
    tellT = kit.after(ms); tellT.then((done) => { if (done && alive) tellEl.classList.remove('is-on'); });
  }

  /* ── sound ── */
  const whoosh = (k) => { sfx.sweep(260 + LANES.indexOf(k) * 60, 1300, 0.22, 'sine', 0.07); sfx.noise(0.18, { filter: 2600, gain: 0.05 }); };
  const bellNote = (m, g = 0.2) => { sfx.note(m, 0.55, 'triangle', g); sfx.note(m + 12, 0.35, 'sine', g * 0.35); };

  /* ── effects ── */
  function bloom(k, big = 0, look = null) {
    const x = LANE_X[k], at = [x, RING_Y + 0.2, TUBE_Z - 0.3];
    let o = { ...LANE_BURST[k] };
    if (bend) {
      const b = bend.get('burst');
      if (b === 'WILLOW') o = { colors: o.colors, speed: 4, life: 2.6, gravity: 5 };
      else if (b === 'CRACKLE') o = { colors: o.colors, count: 70, speed: 8, life: 1 };
      else if (b === 'GIANT') o = { colors: o.colors, count: 90, speed: 9 };
      o.gravity = { MOON: 0.6, EARTH: 3.2, JUPITER: 8 }[bend.get('gravity')] * (b === 'WILLOW' ? 1.5 : 1);
    }
    if (look) o = { ...o, ...look };
    if (big) o = { ...o, count: Math.round((o.count || 40) * 1.4), speed: (o.speed || 6.5) * 1.2 };
    if (S.reducedMotion) { softBloom(at, o.colors[0], big ? 3 : 2.2); return; }
    F.firework(S, { at, rocket: false, count: 48, ...o });
    F.firework(S, { at, rocket: false, count: 14, speed: 2.2, life: 0.7, gravity: 0.5, colors: ['#ffffff', '#fff2c4'] });
    if (k === 'right' && (!bend || bend.get('burst') === 'CLASSIC')) {     // blue ring: an extra flat ring of sparks
      F.firework(S, { at, rocket: false, count: 24, speed: (o.speed || 6.5) * 1.15, colors: ['#ffffff', '#9fe0ff'], life: 1.2, gravity: o.gravity == null ? 2 : o.gravity });
    }
  }
  function softBloom(at, color, r) {
    const b = blooms.find((x) => x.t >= x.dur) || blooms[0];
    b.mesh.position.set(at[0], at[1], at[2]); b.m.color.set(color); b.t = 0; b.dur = 1.5; b.r = r; b.mesh.visible = true;
  }
  function fizzle(k) {
    const p = V3(LANE_X[k], RING_Y + 0.8, TUBE_Z);
    S.burst(p, { count: 10, colors: ['#8a8fa8', '#b9bdd0', '#6c7090'], up: 1.2, speed: 1.6, size: 0.55, life: 0.8 });
    sfx.noise(0.15, { filter: 800, gain: 0.08 });
    const f = fizzSpr.find((x) => !x.busy);
    if (f) {
      f.busy = true; f.s.obj.visible = true; f.s.obj.position.set(p.x, p.y, p.z + 0.4);
      const st = { y: p.y, r: 0 };
      const off = S.onFrame(() => { f.s.obj.position.y = st.y; f.s.obj.material.rotation = S.reducedMotion ? 0 : Math.sin(st.r * 9) * 0.35; });
      kit.tween(st, { y: p.y - (S.reducedMotion ? 0.6 : 3.2), r: 1 }, 1100, 'in').then(() => { off(); f.s.obj.visible = false; f.busy = false; });
    }
    if (S.time - G.lastPfft > 2) { G.lastPfft = S.time; kit.hud.caption('[pfft]', 900); }
  }
  function sparkler(k) {
    const p = V3(LANE_X[k], TUBE_TOP + 0.4, TUBE_Z);
    S.burst(p, { count: 14, colors: F.GOLD_BURST, up: 5, speed: 2.2, size: 0.45, life: 0.6 });
    sfx.noise(0.12, { filter: 5200, gain: 0.05 }); sfx.note(84 + LANES.indexOf(k) * 2, 0.08, 'sine', 0.05);
  }
  function recoil(k) { tubes[k].sq = 1; }

  /* ── the song engine: one beat clock (G.t, scaled by Slower and hint slow-mo) ── */
  function makeSong(notes, bpm, o = {}) {
    const beat = 60 / bpm, byHalf = new Map();
    let b = 0;
    notes.forEach(([m, d]) => { if (m) { const h = Math.round(b * 2); (byHalf.get(h) || byHalf.set(h, []).get(h)).push([m, d]); } b += d; });
    return { bpm, beat, start: o.start == null ? G.t + 4 * beat : o.start, byHalf, halves: Math.round(b * 2), loop: !!o.loop, phrase: o.phrase || 32, nextHalf: -8, music: o.music !== false, onBeat: o.onBeat || null };
  }
  function songTick() {
    const sg = G.song; if (!sg) return;
    while (G.t >= sg.start + sg.nextHalf * sg.beat / 2) {
      const h = sg.nextHalf++;
      const b = h / 2;
      if (!sg.music) continue;
      if (h % 2 === 0) {
        if (b < 0) { sfx.drum('hat', 0.8); if (b === -4) kit.hud.caption('♪ Auld Lang Syne', 2400); }
        else if (sg.loop || b < sg.halves / 2) {
          const pb = b % sg.phrase;
          if (pb % 4 === 1) sfx.drum('kick', 0.6);
          if (pb % 4 === 3) sfx.drum('hat', 0.7);
          const ch = CHORD_AT[pb];
          if (ch) sfx.chord(CHORDS[ch], sg.beat * (pb === 25 || pb === 27 ? 2 : 4) * ts() * 0.95, 'sine', 0.045);
          crowd.forEach((c, i) => { if ((i + b) % 2 === 0) c.hop(0.22, 220); });
        }
        if (sg.onBeat) sg.onBeat(b);
      }
      if (h >= 0 && (sg.loop || h < sg.halves)) {
        const list = sg.byHalf.get(sg.loop ? h % sg.halves : h);
        if (list) for (const [m, d] of list) sfx.note(m, Math.max(0.15, d * sg.beat * ts() * 0.9), 'triangle', 0.07);
      }
    }
  }
  const riseOf = () => (G.song ? 2 * G.song.beat : 1.4);
  function addShell(lane, hitT, o = {}) {
    const s = { lane, hitT, midi: o.midi || 0, judged: false, result: null, frozen: !!o.frozen, auto: !!o.auto, rise: o.rise || riseOf(), big: false, slow: false, bot: false, gone: false };
    G.shells.push(s); return s;
  }
  function judgeLane(lane) {
    const W = ringWin();
    let best = null, bd = 1e9;
    for (const s of G.shells) {
      if (s.judged || s.lane !== lane || (s.auto && !s.catchable)) continue;
      const d = Math.abs(G.t - s.hitT);
      if ((s.frozen ? G.t >= s.hitT - W : d <= W) && d < bd) { best = s; bd = d; }
    }
    return best;
  }
  function hitShell(s) {
    s.judged = true; s.result = 'hit'; s.gone = true;
    bloom(s.lane, 0);
    bellNote(s.midi || [60, 65, 69, 72][LANES.indexOf(s.lane)], 0.2);
    sfx.drum('kick', 0.35);
    G.hits++;
    S.hud.set('show', `${G.hits}/${G.total || G.hits}`); S.hud.flash('show');
    rings[s.lane].k = 1.4;
    if (Math.random() < 0.6) crowd.forEach((c, i) => { if (i % 2 === (G.hits % 2)) { c.setMood('cheer'); c.hop(0.45, 320); } });
    kit.after(500).then(() => alive && crowd.forEach((c) => c.setMood('happy')));
    if (S.time - G.lastPraise > 3) { G.lastPraise = S.time; S.shout(['BOOM!', 'WOW!', 'POP!', 'BRIGHT!', kit.praise()][G.hits % 5], V3(LANE_X[s.lane], RING_Y + 2.4, TUBE_Z), { color: LANE_COL[s.lane], size: 36 }); }
    if (G.hits === 1) kit.hud.caption('[BOOM]', 900);
  }
  function missShell(s) {
    s.judged = true; s.result = 'miss'; s.gone = true;
    G.missed++;
    fizzle(s.lane);
    if (s.midi) sfx.note(s.midi, 0.3, 'triangle', 0.05);
  }

  /* ── frame ── */
  const WHITE = new T.Color('#ffffff');
  S.onFrame((dt) => {
    const slow = G.shells.some((s) => s.slow && !s.judged);
    const rate = (1 / ts()) * (slow ? 0.6 : 1);
    G.t += dt * rate;
    songTick();
    const W = ringWin();
    const inWin = { left: 0, down: 0, up: 0, right: 0 }, bigLane = {};
    let nc = 0, nt = 0, nb = 0;
    for (const s of G.shells) {
      if (s.gone) continue;
      const p = 1 - (s.hitT - G.t) / s.rise;
      if (p < 0) continue;
      if (!s.judged) {
        if (s.frozen && G.t >= s.hitT - W) inWin[s.lane] = 1;
        else if (Math.abs(G.t - s.hitT) <= W) inWin[s.lane] = 1;
        if (s.big || s.frozen) bigLane[s.lane] = 1;
        if (s.auto && !s.popped && G.t >= s.hitT) { s.popped = true; bloom(s.lane, 0); if (s.midi) bellNote(s.midi, 0.1); if (!s.catchable) { s.judged = true; s.gone = true; s.result = 'auto'; continue; } }
        if (!s.frozen && G.t > s.hitT + W) { if (s.auto) { s.judged = true; s.gone = true; s.result = 'auto'; } else missShell(s); continue; }
      }
      if (s.popped) continue;
      const pe = s.frozen ? Math.min(1, p) : p;
      const y = pe <= 1 ? TUBE_TOP + (RING_Y - TUBE_TOP) * (1 - Math.pow(1 - pe, 1.6) * 0.15 - (1 - pe) * 0.85) : RING_Y + (pe - 1) * (RING_Y - TUBE_TOP) * 0.35;
      const x = LANE_X[s.lane], c = LANE_COL[s.lane];
      if (nb < 16) {
        balls.set(nb, x, y, TUBE_Z + 0.35, SHELL_R, SHELL_R, SHELL_R, 0, c);
        ballInk.set(nb, x, y, TUBE_Z + 0.35, SHELL_R + 0.09, SHELL_R + 0.09, SHELL_R + 0.09, 0);
        nb++;
      }
      if (nc < cores.max) cores.set(nc++, x, y, TUBE_Z + 0.1, c, 0.85);
      for (let i = 1; i <= 6 && nt < trail.max; i++) trail.set(nt++, x + (S.reducedMotion ? 0 : Math.sin(i * 2.1 + s.hitT) * 0.1), y - SHELL_R - i * 0.36, TUBE_Z + 0.2, i < 3 ? '#fff2c4' : c, 1 - i / 7);
    }
    cores.count(nc); cores.commit(); trail.count(nt); trail.commit();
    balls.count(nb); ballInk.count(nb); balls.commit(); ballInk.commit();
    const ec = G.phase === 'echoFollow' && G.echo && G.echo.seq[G.echo.step];
    if (ec) { inWin[ec] = 1; bigLane[ec] = 1; }
    G.shells = G.shells.filter((s) => !s.gone || false);
    // rings + halos (steady glow while a shell is inside: on/off at most ~1 Hz, never a strobe)
    LANES.forEach((k, i) => {
      const r = rings[k];
      const target = inWin[k] ? 1 : 0;
      r.k = r.k > 1 ? Math.max(1, r.k - dt * 2) : r.k + (target - r.k) * Math.min(1, dt * 10);
      r.m.opacity = 0.45 + 0.55 * Math.min(1, r.k);
      r.m.color.set(LANE_COL[k]).lerp(WHITE, Math.min(0.6, r.k * 0.45));
      // press-now cue: the ring grows a little and fills with its color (a steady fade, never a blink)
      const kk = Math.min(1, r.k);
      r.mesh.scale.setScalar(r.base * (1 + 0.14 * kk)); r.fill.scale.setScalar(r.base * (1 + 0.14 * kk));
      r.fm.opacity = 0.5 * kk;
      halo.dim(i, 0.12 + 0.75 * Math.min(1.2, r.k));
      const want = !!bigLane[k] && (G.phase === 'guided' || G.phase === 'show' || G.phase === 'echoFollow');
      const glyph = G.phase === 'echoFollow' && G.echo && G.echo.leader === 1 ? LANE_P2[k] : k;
      if (want && ringPins[k].glyph !== glyph) { ringPins[k].glyph = glyph; ringPins[k].set(`<span class="s25-key"${glyph !== k ? ' style="background:#ff5fa2;color:#fff"' : ''}>${S.keycap(glyph)}</span>`); }
      if (ringPins[k].shown !== want) ringPins[k].show(want);
      // tube recoil
      const tb = tubes[k];
      if (tb.sq > 0) { tb.sq = Math.max(0, tb.sq - dt * 5); const q = S.reducedMotion ? 0 : Math.sin(tb.sq * Math.PI) * 0.18; tb.mesh.scale.set(1 + q, 1 - q, 1 + q); }
    });
    halo.obj.geometry.attributes.color.needsUpdate = true;
    // reduced-motion blooms
    for (const b of blooms) {
      if (!b.mesh.visible) continue;
      b.t += dt;
      const a = b.t / b.dur;
      if (a >= 1) { b.mesh.visible = false; continue; }
      b.mesh.scale.setScalar(b.r * (0.3 + 0.7 * Math.min(1, a * 3)));
      b.m.opacity = 0.55 * (a < 0.3 ? a / 0.3 : 1 - (a - 0.3) / 0.7);
    }
    // finale spark word
    if (G.sparks) {
      const sp = G.sparks; sp.t += dt;
      const n = sp.pts.length;
      for (let i = 0; i < n; i++) {
        const q = sp.pts[i];
        const a = Math.min(1, Math.max(0, (sp.t - q.d) / 0.7)), e = 1 - Math.pow(1 - a, 3);
        const fall = sp.t > 3.4 ? (sp.t - 3.4) : 0;
        const x = S.reducedMotion ? q.x : sp.cx + (q.x - sp.cx) * e, y = (S.reducedMotion ? q.y : sp.cy + (q.y - sp.cy) * e) - fall * fall * 1.2;
        const k = (S.reducedMotion ? a : Math.min(1, a * 2)) * (fall ? Math.max(0, 1 - fall / 1.4) : 1) * (0.85 + 0.15 * Math.sin(sp.t * 2 + i));
        sparkPts.set(i, x, y, q.z, q.c, k);
      }
      sparkPts.count(n); sparkPts.commit();
      if (sp.t > 5) { G.sparks = null; sparkPts.count(0); wordPin.show(false); }
    }
  });

  function sparkWord(word, pin = true) {
    const chars = String(word).toUpperCase().split('');
    const pitch = chars.length > 6 ? 0.42 : 0.56, cw = 6 * pitch;
    const w = chars.length * cw - pitch, x0 = -w / 2, y0 = 14.4, z = 1;
    const pts = [];
    const pal = ['#ffcf33', '#ffe680', '#ffcf33', '#fff2c4'];
    chars.forEach((ch, ci) => {
      const f = FONT[ch] || FONT[' '];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        if (f[r * 5 + c] !== '1') continue;
        if (pts.length >= sparkPts.max) continue;
        pts.push({ x: x0 + ci * cw + c * pitch, y: y0 - r * pitch, z, c: pal[(ci + r) % pal.length], d: (ci * 0.08) + Math.random() * 0.25 });
      }
    });
    G.sparks = { t: 0, pts, cx: 0, cy: y0 - 1.5 };
    if (pin) { wordPin.set(String(word).toUpperCase() + '!'); wordPin.show(true); }
  }

  /* ── input ── */
  let alive = true;
  const live = () => alive && !S.cardOpen && !(bend && bend.busy);
  function onLane(k, who = 1) {
    if (!live()) return;
    G.presses++;
    recoil(k); whoosh(k);
    if (G.phase === 'guided') return guidedPress(k);
    if (G.phase === 'show') {
      const s = judgeLane(k);
      if (s) hitShell(s); else sparkler(k);
      return;
    }
    if (G.phase === 'toy') return toyLane(k);
    if (G.phase === 'echoLead' || G.phase === 'echoFollow') return echoPress(k, who);
    sparkler(k);
  }
  function onBoom() {
    if (!live()) return;
    if (G.phase === 'count') return countPress();
    if (G.phase === 'finale' && G.boomReady) { G.boomReady = false; G.boomBy = 'you'; if (G.boomGo) G.boomGo(); return; }
    if (G.phase === 'toy') return toggleShow();
    if (G.phase === 'show' || G.phase === 'guided') { S.burst(V3(0, 1.5, TUBE_Z + 1.5), { count: 10, colors: F.GOLD_BURST, up: 4, speed: 2, size: 0.4 }); sfx.noise(0.1, { filter: 5000, gain: 0.04 }); }
  }
  const offs = [
    ...LANES.map((k) => keys.on(k, () => onLane(k, 1))),
    ...Object.keys(P2_LANE).map((k) => keys.on(k, () => { if (G.twoP) onLane(P2_LANE[k], 2); })),
    keys.on('space', onBoom),
    keys.on('click', () => { if (!remix) onBoom(); }),
    keys.on('f', onHint),
  ];

  /* ── hints (F) ── */
  let hints = null;
  function setHints(phase) {
    if (phase === 'guided') hints = kit.hint(['Watch the shell climb its string.', 'Press the key that sits under its tube.', 'The big key in the ring is the one to press!']);
    else if (phase === 'show') hints = kit.hint(['Watch the shell climb the string: press when it\'s inside the ring.', 'Slow-mo! The next 4 shells rise slower.', 'Big keys! The ring shows the key for the next 4 shells.']);
    else if (phase === 'toy') hints = kit.hint(['Press a tube to launch a shell. It goes in your show strip.', 'SPACE plays your show with the song. CLICK bends the game.']);
    else if (phase === 'echo') hints = kit.hint(['Leader: launch 4 shells. Echo: copy them in order.', 'The glowing chip in the strip is the next one to press.']);
    else hints = kit.hint(['Touch SPACE when a new number shows!']);
  }
  function onHint() {
    if (!alive || S.cardOpen) return;
    if (!hints) setHints(G.phase);
    hints.next();
    const n = hints.used;
    if (G.phase === 'show') {
      const next = G.shells.filter((s) => !s.judged).sort((a, b) => a.hitT - b.hitT).slice(0, 4);
      if (n === 2) { next.forEach((s) => { s.slow = true; }); tell('Slow-mo for 4 shells!'); }
      if (n >= 3) next.forEach((s) => { s.big = true; });
    } else if (G.phase === 'guided' && G.guide && G.guide.shell) S.rail.flash(G.guide.shell.lane);
    else if (G.phase === 'count') S.rail.glow('space', true);
  }

  /* ── COUNTDOWN ── */
  function countPress() {
    const i = G.countIdx;
    if (i < 0 || G.countHit[i]) { S.burst(V3(0, 3, TUBE_Z), { count: 8, colors: F.GOLD_BURST, up: 3, speed: 2, size: 0.4 }); return; }
    G.countHit[i] = true; G.countLit++;
    countPin.inner.classList.add('is-lit');
    S.hud.set('count', `${G.countLit}/${G.countN + 1}`); S.hud.flash('count');
    S.burst(V3(TOWER.x, TOWER.clockY - 1, TOWER.z + 3), { count: 22, colors: F.GOLD_BURST, up: 5, speed: 3.5, size: 0.6 });
    S.burst(V3(0, 2.4, TUBE_Z + 1), { count: 14, colors: F.GOLD_BURST, up: 6, speed: 2.4, size: 0.45, life: 0.7 });
    sfx.note(72 + (10 - G.countVal), 0.18, 'triangle', 0.14);
    cheer(6, 0.4);
    if (!G.countSaid[i]) { G.countSaid[i] = true; sayCount(G.countVal); }
  }
  // the crowd says the number; the giant digit on the tower is its caption, so the bottom caption is cleared
  function sayCount(v) { sfx.say(v === 0 ? 'Midnight!' : SAY[v], { rate: 1.1 }); kit.hud.caption(null); }
  async function countdown(from) {
    G.phase = 'count'; setHints('count');
    G.countN = from; G.countLit = 0; G.countHit = []; G.countSaid = [];
    S.hud.set('count', `0/${from + 1}`); S.hud.set('show', null);
    countPin.show(true); countKey.show(true);
    S.rail.glow('space', true);
    for (let v = from, i = 0; v >= 0; v--, i++) {
      if (!alive) return;
      G.countIdx = i; G.countVal = v; G.countAt = S.time;
      setClock(60 - v * (5 / Math.max(1, from)));     // the minute hand creeps to midnight
      const el = countPin.inner;
      el.textContent = v === 0 ? '0' : String(v);
      el.classList.remove('is-lit', 'is-pop', 'is-zero'); void el.offsetWidth; el.classList.add('is-pop');
      sfx.note(v === 0 ? 48 : 84, 0.06, 'square', 0.04);
      await kit.after(1200 * 0.72);
      if (!alive) return;
      if (!G.countSaid[i]) { G.countSaid[i] = true; sayCount(v); }
      await kit.after(1200 * 0.28);
    }
    G.countIdx = -1;
    S.rail.glow('space', false);
    countKey.show(false);
    setClock(60);
    countPin.inner.textContent = '12:00'; countPin.inner.classList.add('is-zero', 'is-lit');
    F.playJingle(sfx, 'midnight');
    for (let i = 0; i < 3; i++) sfx.note(41, 0.9, 'sine', 0.12, i * 0.5);
    S.shout('MIDNIGHT!', V3(0, 7, 0), { color: '#ffcf33', size: 58 });
    cheer(10, 0.7);
    await kit.after(1300);
    countPin.show(false);
  }

  /* ── LEVEL 1: guided (shells freeze in the ring) ── */
  function guidedPress(k) {
    const gd = G.guide; if (!gd || !gd.shell) { sparkler(k); return; }
    const s = gd.shell;
    if (k === s.lane) {
      if (G.t >= s.hitT - ringWin()) { hitShell(s); gd.shell = null; if (gd.done) gd.done(); }
      else sparkler(k);
      return;
    }
    S.notYet(k, { right: s.lane, shout: 'NOT YET!', pos: V3(LANE_X[k], RING_Y - 2, TUBE_Z) });
  }
  async function guided(order) {
    G.phase = 'guided'; setHints('guided');
    G.song = makeSong([], 80, { music: false, start: G.t });
    G.total = order.length; G.hits = 0;
    S.hud.set('show', `0/${order.length}`);
    G.guide = { shell: null, done: null };
    for (let i = 0; i < order.length; i++) {
      if (!alive) return;
      const lane = order[i];
      if (i === 4) { tell('Now RED, GOLD, GREEN, BLUE!', 2600); await kit.after(600); }
      await new Promise((res) => {
        G.guide.shell = addShell(lane, G.t + 1.4, { frozen: true, rise: 1.4, midi: [72, 74, 77, 79, 81, 79, 77, 84][i] });
        G.guide.done = res;
        S.rail.glow(lane, true);
      });
      S.rail.glow(lane, false);
      await kit.after(350);
    }
    G.guide = null;
  }

  /* ── LEVELS 2–4: the show ── */
  async function show(L) {
    G.phase = 'show'; setHints('show');
    const sg = makeSong(L.song, L.bpm, { phrase: L.phrase });
    G.song = sg;
    const chart = levelChart(L);
    G.total = chart.length; G.hits = 0; G.missed = 0;
    S.hud.set('show', `0/${chart.length}`);
    for (const c of chart) addShell(c.lane, sg.start + c.t, { midi: c.midi, rise: 2 * sg.beat });
    const endT = sg.start + (sg.halves / 2) * sg.beat;
    while (alive && (G.t < endT + sg.beat || G.shells.some((s) => !s.judged))) await kit.after(100);
    G.song = null;
  }

  /* ── FINALE ── */
  async function finale(word) {
    G.phase = 'finale';
    towerBanner.show(true);
    spacePin.set(`<span class="s25-key">SPACE</span> BOOM!`); spacePin.show(true);
    S.rail.glow('space', true); S.rail.glow('click', true);
    tell('Everyone hold hands! The last one taps BOOM!', 5000);
    G.boomReady = true; G.boomBy = 'crowd';
    await Promise.race([new Promise((r) => { G.boomGo = r; }), kit.after(8000)]);
    G.boomReady = false; G.boomGo = null;
    if (!alive) return;
    spacePin.show(false); S.rail.glow('space', false); S.rail.glow('click', false);
    tellEl.classList.remove('is-on');
    if (G.boomBy === 'crowd') tell('The crowd helped!', 2000);
    sfx.drum('kick', 1); sfx.noise(0.6, { filter: 600, gain: 0.14 });
    F.playJingle(sfx, 'midnight');
    S.shout('HAPPY NEW YEAR!', V3(0, 6, 2), { color: '#ffcf33', size: 52 });
    kit.hud.caption('[BOOM] Happy New Year!', 2000);
    cheer(10, 0.8);
    S.bump(3);
    const spots = [[-9, 11.5], [9, 12], [-4, 14], [4, 13.5], [-12, 13], [12, 13.5], [-11.5, 9.5], [11.5, 10], [-12.5, 14], [12.5, 14.5], [-11, 12], [11, 12.5]];
    for (let w = 0; w < 6; w++) {
      if (!alive) return;
      for (let j = 0; j < 2; j++) {
        const [x, y] = spots[w * 2 + j];
        const cols = [F.GOLD_BURST, LANE_BURST.left.colors, LANE_BURST.right.colors, F.BULBS, LANE_BURST.down.colors, F.XMAS_BURST][(w + j) % 6];
        if (S.reducedMotion) softBloom([x, y, -2], cols[0], 2.6);
        else F.firework(S, { at: [x, y, -2], colors: cols, count: 50, rise: 0.7 }).then(() => { if (alive) { sfx.drum('kick', 0.4); sfx.noise(0.25, { filter: 900, gain: 0.06 }); } });
      }
      if (w === 2) { const wd = word || yearWord(); sparkWord(wd, false); towerBanner.inner.innerHTML = `HAPPY NEW YEAR<br>${wd}!`; }
      await kit.after(720);
    }
    await kit.after(2600);
    towerBanner.show(false); towerBanner.set('HAPPY NEW YEAR!');
  }

  /* ── cards + flow ── */
  const DIY = 'Make a stomp mat: 4 foil squares on the floor (← ↓ ↑ →).';
  async function play1P() {
    for (let li = Math.max(0, Math.min(3, (ctx.level || 1) - 1)); li < LEVELS.length; li++) {
      if (!alive) return;
      G.li = li;
      const L = LEVELS[li];
      G.phase = 'card';
      const lines = li === 0
        ? ['Count down with SPACE: 5, 4, 3, 2, 1!', 'Then press each tube\'s key when its shell sits in the ring.']
        : li === 1 ? ['Count from 10 with SPACE.', 'Press a tube when its shell is inside the ring!']
          : li === 2 ? ['The whole first verse now.', 'Shells come faster. Watch the rings glow.']
            : ['The song two times. The second time adds quick extra shells.', { text: 'Finale: everyone holds hands to the BOOM pad!', small: true }];
      await S.card({ kicker: `LEVEL ${li + 1} OF 4`, title: L.name, lines, keys: [{ key: 'space', label: 'GO', primary: true }] });
      if (!alive) return;
      G.missed = 0; G.hits = 0;
      await countdown(L.count);
      if (!alive) return;
      if (L.guided) await guided(L.guided); else await show(L);
      if (!alive) return;
      await finale();
      if (!alive) return;
      const stars = L.stars ? kit.rate(G.missed, L.stars[0], L.stars[1]) : 3;
      G.stars.push(stars);
      ctx.progress((li + 1) / LEVELS.length, `level ${li + 1}: ${G.hits}/${G.total} shells`);
      G.phase = 'card';
      const last = li === LEVELS.length - 1;
      await S.card({ kicker: last ? 'HAPPY NEW YEAR!' : `LEVEL ${li + 1} DONE`, title: last ? 'Midnight Magic' : 'Sky Lit!', stars: [stars, 3],
        lines: G.total && G.hits / G.total < 0.25
          ? ['Watch the ring: press when the shell is inside!', { text: `You burst ${G.hits} of ${G.total} shells. Try F for slow-mo.`, small: true }]
          : [`You burst ${G.hits} of ${G.total} shells.`, { text: stars < 3 ? 'Watch the ring: press when the shell is inside.' : `${G.countLit} of ${G.countN + 1} numbers counted. Super show!`, small: true }],
        keys: [{ key: 'space', label: last ? 'DONE' : 'NEXT', primary: true }] });
    }
    const avg = G.stars.length ? Math.round(G.stars.reduce((a, b) => a + b, 0) / G.stars.length) : 3;
    finish(avg);
  }
  function finish(stars) {
    if (G.completed) return;
    G.completed = true; G.phase = 'done';
    ctx.complete({ stars: Math.max(1, Math.min(3, stars)), score: G.hits * 10 + G.countLit });
  }

  /* ── 2P: Echo Show ── */
  function echoPress(k, who) {
    const e = G.echo; if (!e) return;
    if (G.phase === 'echoLead') {
      if (who !== e.leader) { sparkler(k); return; }
      if (e.seq.length >= 4) return;
      e.seq.push(k);
      addShell(k, G.t + 0.55, { auto: true, rise: 0.55, midi: [65, 69, 72, 74][e.seq.length - 1] });
      renderEcho();
      if (e.seq.length === 4 && e.done) kit.after(900).then(() => e.done && e.done());
      return;
    }
    if (who === e.leader) { sparkler(k); return; }
    const want = e.seq[e.step];
    if (k === want) {
      bloom(k, 0); bellNote([65, 69, 72, 74][e.step], 0.18); sfx.drum('clap', 0.8); cheer(5, 0.35);
      e.step++; renderEcho();
      if (e.step >= 4 && e.done) e.done();
    } else {
      e.miss[e.leader === 1 ? 1 : 0]++;
      S.notYet(e.leader === 1 ? LANE_P2[k] : k, { right: e.leader === 1 ? LANE_P2[want] : want, shout: 'TRY AGAIN!' });
    }
  }
  let echoEl = null;
  function renderEcho() {
    const e = G.echo; if (!echoEl || !e) return;
    const follower = e.leader === 1 ? 2 : 1;
    const label = G.phase === 'echoLead' ? `P${e.leader} LAUNCH 4:` : `P${follower} ECHO:`;
    const cap = (k, who) => S.keycap(who === 2 ? LANE_P2[k] : k);
    let html = `<span class="ml-strip__lab">${label}</span>`;
    for (let i = 0; i < 4; i++) {
      const k = e.seq[i];
      const who = G.phase === 'echoLead' ? e.leader : follower;
      const cls = 'ml-cell' + (G.phase === 'echoFollow' && i === e.step ? ' is-now' : '') + (G.phase === 'echoFollow' && i < e.step ? ' is-done' : '');
      html += `<span class="${cls}" style="background:${k ? LANE_COL[k] : '#2a2340'}">${k ? cap(k, who) : ''}</span>`;
    }
    echoEl.innerHTML = html;
  }
  async function echoShow() {
    G.twoP = true; setTwoP(true);
    G.phase = 'pads2';
    await F.padCheck(S, kit, { keys: ['w', 'a', 's', 'd'], title: 'PLAYER 2 PADS', line: 'Player 2: touch W A S D!', sound: (k) => whoosh(P2_LANE[k]) });
    if (!alive) return;
    G.phase = 'card';
    await S.card({ kicker: '2 PLAYERS', title: 'Echo Show', lines: ['One player launches 4 shells.', 'The other copies them, in order, no rush!', { text: 'P1: arrows (front). P2: A S W D (back pins). Both wear an earth clip.', small: true }], keys: [{ key: 'space', label: 'GO', primary: true }] });
    if (!alive) return;
    setHints('echo');
    G.song = makeSong([], 80, { music: false, start: G.t });
    echoEl = S.view.ownerDocument.createElement('div'); echoEl.className = 'ml-strip'; S.view.appendChild(echoEl);
    S.view.style.setProperty('--tell-top', '76px');
    const miss = [0, 0];
    S.hud.set('count', null);
    for (let round = 0; round < 5; round++) {
      if (!alive) return;
      const leader = round % 2 === 0 ? 1 : 2;
      G.echo = { leader, seq: [], step: 0, miss, done: null };
      S.hud.set('show', `ROUND ${round + 1}/5`);
      G.phase = 'echoLead'; renderEcho();
      tell(`Player ${leader}: launch 4 shells!`, 2200);
      await new Promise((r) => { G.echo.done = r; });
      if (!alive) return;
      G.phase = 'echoFollow'; G.echo.done = null; renderEcho();
      tell(`Player ${leader === 1 ? 2 : 1}: echo the show!`, 2200);
      await new Promise((r) => { G.echo.done = r; });
      if (!alive) return;
      S.shout('ECHO!', V3(0, 8, 0), { color: '#ff5fa2', size: 50 });
      sfx.drum('clap', 1); cheer(10, 0.6);
      await kit.after(900);
    }
    echoEl.remove(); echoEl = null; G.echo = null; S.view.style.removeProperty('--tell-top');
    G.song = null;
    await finale();
    if (!alive) return;
    const s1 = kit.rate(miss[0], 1, 4), s2 = kit.rate(miss[1], 1, 4);
    ctx.progress(1, 'echo show');
    G.phase = 'card';
    await S.card({ kicker: 'ECHO SHOW', title: 'What a Team!', stars: [Math.max(s1, s2), 3], lines: [`Player 1: ${'★'.repeat(s1)}${'☆'.repeat(3 - s1)}   Player 2: ${'★'.repeat(s2)}${'☆'.repeat(3 - s2)}`, { text: 'Swap sides and play again!', small: true }], keys: [{ key: 'space', label: 'DONE', primary: true }] });
    finish(Math.max(s1, s2));
  }

  /* ── REMIX: Sky Painter ── */
  let stripEl = null;
  function renderStrip() {
    const ty = G.toy; if (!stripEl || !ty) return;
    let html = `<span class="ml-strip__lab">SHOW</span>`;
    for (let i = 0; i < 16; i++) {
      const k = ty.strip[i];
      const now = ty.playing ? i === ty.step : i === ty.cursor;
      html += `<span class="ml-cell${now ? ' is-now' : ''}" style="background:${k ? LANE_COL[k] : '#2a2340'}">${k ? S.keycap(k) : ''}</span>`;
    }
    stripEl.innerHTML = html;
  }
  function toyLane(k) {
    const ty = G.toy;
    if (ty.playing) {
      const s = judgeLane(k);
      if (s) { s.judged = true; s.gone = true; s.result = 'hit'; if (!s.popped) bloom(k, 0); bloom(k, 1); bellNote(s.midi || 72, 0.2); sfx.drum('clap', 0.6); S.shout('CAUGHT!', V3(LANE_X[k], RING_Y + 2.2, TUBE_Z), { color: LANE_COL[k], size: 34 }); }
      else sparkler(k);
      return;
    }
    ty.strip[ty.cursor] = k; ty.cursor = (ty.cursor + 1) % 16; ty.launched++;
    addShell(k, G.t + 0.6, { auto: true, rise: 0.6, midi: [65, 69, 72, 74][LANES.indexOf(k)] });
    renderStrip();
    if (ty.launched === 4) tell('SPACE plays your show!', 2200);
  }
  function startShow() {
    const ty = G.toy;
    ty.playing = true; ty.loops = 0; ty.step = -1;
    G.shells.forEach((s) => { if (s.catchable) { s.gone = true; s.judged = true; } });
    const bpm = bend ? bend.get('tempo') : 76;
    const sg = makeSong(AULD, bpm, { loop: true, phrase: 32 });
    sg.onBeat = (b) => {
      if (!ty.playing) return;
      if (b >= 0) { ty.step = b % 16; renderStrip(); if (b > 0 && b % 16 === 0) toyLoop(); }
      const sb = b + 2;          // the shell for beat sb starts to rise now (rise = 2 beats)
      if (sb >= 0) { const k = ty.strip[sb % 16]; if (k) { const sh = addShell(k, sg.start + sb * sg.beat, { auto: true, rise: 2 * sg.beat, midi: [65, 69, 72, 74][LANES.indexOf(k)] }); sh.catchable = true; } }
    };
    G.song = sg;
    S.rail.glow('space', false);
    spacePin.set(`<span class="s25-key">SPACE</span> STOP`);
    renderStrip();
  }
  function stopShow() { const ty = G.toy; ty.playing = false; G.song = null; spacePin.set(`<span class="s25-key">SPACE</span> PLAY SHOW`); G.shells.forEach((s) => { if (s.catchable) { s.gone = true; s.judged = true; } }); renderStrip(); }
  function toggleShow() {
    const ty = G.toy;
    if (ty.playing) { stopShow(); return; }
    if (!ty.strip.some(Boolean)) { tell('Launch some shells first: ← ↓ ↑ →', 2000); sfx.tick(); return; }
    startShow();
  }
  function toyLoop() {
    const ty = G.toy; ty.loops++;
    const w = bend ? bend.get('word') : 'YEAR';
    sparkWord(w === 'YEAR' ? yearWord() : w);
    F.playJingle(sfx, 'midnight', { gain: 0.08 });
    cheer(10, 0.6);
    if (!G.completed && ty.loops >= 1) { ctx.progress(1, 'sky painter show'); finish(3); G.phase = 'toy'; }
  }
  function startToy() {
    G.phase = 'toy'; setHints('toy');
    G.toy = { strip: Array(16).fill(null), cursor: 0, playing: false, step: -1, loops: 0, launched: 0 };
    const saved = ctx.store.get('skyStrip', null);
    if (Array.isArray(saved) && saved.length === 16) { G.toy.strip = saved.map((k) => (LANES.includes(k) ? k : null)); G.toy.cursor = G.toy.strip.findIndex((k) => !k); if (G.toy.cursor < 0) G.toy.cursor = 0; }
    G.song = null;
    stripEl = S.view.ownerDocument.createElement('div'); stripEl.className = 'ml-strip'; S.view.appendChild(stripEl);
    S.view.style.setProperty('--tell-top', '76px');
    renderStrip();
    S.hud.set('count', null); S.hud.set('show', 'SKY PAINTER');
    spacePin.set(`<span class="s25-key">SPACE</span> PLAY SHOW`); spacePin.show(true);
    tell('Launch shells! CLICK opens SETTINGS.', 2600);
    if (bend) bend.locked = false;
    kit.every(2000, () => { if (alive && G.toy) ctx.store.set('skyStrip', G.toy.strip); });
  }

  /* ── start ── */
  async function start() {
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => (LANES.includes(k) ? (whoosh(k), recoil(k), sparkler(k)) : (sfx.drum('kick', 0.6), sfx.noise(0.2, { filter: 900, gain: 0.08 }))) });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    const k = await S.card({ kicker: remix ? 'FREE PLAY · SKY PAINTER' : 'NEW YEAR', title: 'Midnight Launch',
      lines: remix ? [DIY, 'Launch shells with ← ↓ ↑ →, then SPACE plays your show.', { text: 'CLICK or ⚙ opens SETTINGS: tempo, bursts, gravity!', small: true }]
        : [DIY, 'Count down to midnight with SPACE.', 'Then burst the shells in the rings to Auld Lang Syne!'],
      keys: remix ? [{ key: 'space', label: 'PLAY', primary: true }] : [{ key: 'space', label: 'PLAY', primary: true }, { key: 'down', label: '2 PLAYERS' }] });
    if (!alive) return;
    if (remix) return startToy();
    if (k === 'down') return echoShow();
    return play1P();
  }

  /* ── hooks ── */
  const hooks = {
    state: () => ({
      phase: G.phase, level: G.li + 1, t: +G.t.toFixed(3), completed: G.completed, card: S.cardOpen, countIdx: G.countIdx, countLit: G.countLit,
      hits: G.hits, missed: G.missed, total: G.total, twoP: G.twoP, boomReady: G.boomReady, sparks: G.sparks ? +G.sparks.t.toFixed(2) : null,
      shells: G.shells.filter((s) => !s.judged).map((s) => ({ lane: s.lane, dt: +(s.hitT - G.t).toFixed(3), frozen: s.frozen })),
      toy: G.toy ? { playing: G.toy.playing, filled: G.toy.strip.filter(Boolean).length } : null,
      bend: bend ? bend.values() : null, stats: S.stats(),
    }),
    get level() { return G.li + 1; },
    win() { S.closeCard(); finish(3); },
    async bot() {
      const press = (k) => keys.press(k, 30);
      let lastCount = -1;
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        const ph = G.phase;
        if (ph === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await keys.press(k, 40); await kit.after(90); } await kit.after(300); continue; }
        if (ph === 'count') {
          if (G.countIdx >= 0 && G.countIdx !== lastCount && S.time - G.countAt > 0.3) { lastCount = G.countIdx; await press('space'); }
          await kit.after(40); continue;
        }
        if (ph === 'guided') {
          const s = G.guide && G.guide.shell;
          if (s && G.t >= s.hitT - 0.2 && !s.bot) { s.bot = true; await press(s.lane); await kit.after(80); }
          await kit.after(40); continue;
        }
        if (ph === 'show' || (ph === 'toy' && G.toy && G.toy.playing)) {
          for (const s of G.shells) {
            if (s.judged || s.bot || (s.auto && !s.catchable)) continue;
            const d = s.hitT - G.t;
            if (d < 0.1 && d > -0.3) { s.bot = true; press(s.lane); }
          }
          await kit.after(40); continue;
        }
        if (ph === 'finale') { if (G.boomReady) { await press('space'); } await kit.after(120); continue; }
        if (ph === 'toy') {
          const ty = G.toy;
          if (ty.launched < 8) { await press(['left', 'down', 'up', 'right', 'up', 'down', 'left', 'right'][ty.launched]); await kit.after(450); continue; }
          await press('space'); await kit.after(400); continue;
        }
        await kit.after(100);
      }
      return G.completed;
    },
  };
  window.__game = hooks;
  start();

  return {
    destroy() {
      alive = false;
      for (const off of offs) off();
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
