// MAKEY HOLIDAY — play/games/holiday-world-audio.js
// "Cool Yule Lounge" (WORLD-DESIGN §8): a swinging holiday-jazz bed in F at 96 BPM, generated live from public-domain
// carol tunes (our own voicings), plus zone quotes and layers, the clip-in "sing", fatigue guards and the world SFX.
// Every voice is a small Web Audio graph on the kit's own context, wired into the kit's master gain (sfx.output), so
// the host's mute and volume apply. Notes are scheduled on the audio clock (0.15 s lookahead, 25 ms timer).
// The beat clock also runs without audio (no gesture yet, tests): visuals follow `beat` events either way.

const BEAT = 0.625, BAR = BEAT * 4;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const swing = (p) => { const w = Math.floor(p + 1e-6), f = p - w; return Math.abs(f - 0.5) < 0.02 ? w + 0.667 : p; };

// ───────── harmony ─────────
const CH = {
  Fmaj9: { pad: [57, 60, 64, 67], root: 41, third: 45, fifth: 48 },
  Fmaj7: { pad: [53, 57, 60, 64], root: 41, third: 45, fifth: 48 },
  'F6/9': { pad: [57, 60, 62, 67], root: 41, third: 45, fifth: 48 },
  Dm9: { pad: [53, 57, 60, 64], root: 38, third: 41, fifth: 45 },
  Gm9: { pad: [58, 62, 65, 69], root: 43, third: 46, fifth: 50 },
  C13: { pad: [58, 62, 64, 69], root: 48, third: 40, fifth: 43 },
  Am7: { pad: [55, 60, 64, 67], root: 45, third: 48, fifth: 40 },
  D9: { pad: [54, 57, 60, 64], root: 38, third: 42, fifth: 45 },
  'D7#9': { pad: [54, 60, 65, 69], root: 38, third: 42, fifth: 45 },
  Bbmaj7: { pad: [57, 62, 65, 69], root: 46, third: 50, fifth: 41 },
  'Bbmaj7#11': { pad: [57, 62, 64, 69], root: 46, third: 50, fifth: 41 },
  Bbmaj9: { pad: [57, 60, 62, 65], root: 46, third: 50, fifth: 41 },
  Bbm6: { pad: [56, 61, 65, 67], root: 46, third: 49, fifth: 41 },
  G9: { pad: [53, 57, 59, 62], root: 43, third: 47, fifth: 50 },
  A7b9: { pad: [55, 58, 61, 64], root: 45, third: 49, fifth: 40 },
  A7alt: { pad: [55, 58, 61, 65], root: 45, third: 49, fifth: 40 },
};
// ───────── the hook (Jingle Bells chorus, §8.1) ─────────
const JB = [
  { mel: [[69, 1], [69, 1], [69, 2]], ch: ['Fmaj9'], bass: [41, 45, 48, 39] },
  { mel: [[69, 1], [69, 1], [69, 2]], ch: ['Dm9'], bass: [38, 41, 45, 44] },
  { mel: [[69, 1], [72, 1], [65, 1.5], [67, 0.5]], ch: ['Gm9', 'C13'], bass: [43, 46, 48, 46] },
  { mel: [[69, 4]], ch: ['Am7', 'D9'], bass: [45, 48, 50, 44] },
  { mel: [[70, 1], [70, 1], [70, 1.5], [70, 0.5]], ch: ['Gm9'], bass: [43, 46, 50, 47] },
  { mel: [[70, 1], [69, 1], [69, 1], [69, 0.5], [69, 0.5]], ch: ['Bbmaj7'], bass: [46, 50, 48, 44] },
  { mel: [[69, 1], [67, 1], [67, 1], [69, 1]], ch: ['Am7', 'D9'], bass: [45, 48, 38, 42] },
  { mel: [[67, 2], [72, 2]], ch: ['G9', 'C13'], bass: [43, 47, 48, 40] },
];
const JB_END = [
  { mel: [[70, 1], [70, 1], [70, 1], [70, 1]], ch: ['Gm9'], bass: [43, 46, 50, 47] },
  { mel: [[70, 1], [69, 1], [69, 1], [69, 0.5], [69, 0.5]], ch: ['Bbmaj7', 'Bbmaj7', 'Bbmaj7', 'Bbm6'], bass: [46, 50, 49, 44] },
  { mel: [[72, 1], [72, 1], [70, 1], [67, 1]], ch: ['Gm9', 'C13'], bass: [43, 46, 48, 40] },
  { mel: [[65, 3], [0, 1]], ch: ['F6/9'], bass: [41, 45, 48, 40] },
];
const COUNTER = [[81, 79, 76, 72], [77, 76, 72, 69], [77, 74, 76, 74], [79, 76, 78, 74], [77, 74, 72, 69], [77, 76, 74, 72], [76, 72, 74, 72], [74, 71, 76, 74]];

// ───────── zone quotes (§8.2) ─────────
export const QUOTES = {
  'jingle-jam': { lead: 'bell', ch: [['Fmaj9'], ['Dm9'], ['Gm9', 'C13'], ['Fmaj9']], mel: [[[72, 1.5], [70, 0.5], [69, 1], [67, 1]], [[65, 1], [67, 1], [69, 1], [65, 1]], [[67, 0.5], [69, 0.5], [70, 0.5], [67, 0.5], [69, 1.5], [67, 0.5]], [[65, 1], [64, 1], [65, 2]]] },
  'chimney-drop': { lead: 'vib', ch: [['Fmaj9'], ['Fmaj9', 'D7#9'], ['Fmaj9', 'Bbmaj7'], ['Gm9', 'C13']], mel: [[[60, 1], [69, 1], [67, 1], [65, 1]], [[60, 3], [60, 0.5], [60, 0.5]], [[60, 1], [69, 1], [67, 1], [65, 1]], [[62, 4]]] },
  'cocoa-count': { lead: 'rhodes', ch: [['Fmaj9', 'Bbmaj9'], ['Am7', 'Gm9'], ['Bbmaj7', 'C13'], ['Fmaj9']], mel: [[[77, 1], [76, 0.667], [74, 0.333], [72, 1.5], [70, 0.5]], [[69, 1], [67, 1], [65, 1.5], [72, 0.5]], [[74, 1.5], [74, 0.5], [76, 1.5], [76, 0.5]], [[77, 3], [0, 1]]] },
  'tree-trim-duel': { lead: 'vibcel', pickup: 60, ch: [['F6/9'], ['Fmaj7', 'Dm9'], ['Gm9', 'C13'], ['Fmaj9']], mel: [[[65, 1], [65, 1], [65, 1.5], [67, 0.5]], [[69, 1], [69, 1], [69, 1.5], [69, 0.5]], [[67, 1], [69, 1], [70, 1], [64, 1]], [[67, 1], [65, 3]]] },
  'robo-reindeer': { lead: 'square', pickup: 62, ch: [['Dm9'], ['Bbmaj7', 'Gm9'], ['Bbmaj7#11'], ['A7b9']], mel: [[[62, 1], [69, 1], [69, 1], [67, 1]], [[65, 1], [64, 1], [62, 1], [60, 1]], [[62, 1], [64, 1], [65, 1], [67, 1]], [[69, 3], [0, 1]]] },
  'north-pole-post': { lead: 'cel', ch: [['F6/9'], ['Dm9', 'C13'], ['Bbmaj7', 'C13'], ['Fmaj9', 'D7#9']], mel: [[[65, 1], [65, 1], [65, 1], [67, 1]], [[65, 1], [65, 1], [60, 2]], [[62, 1], [60, 1], [62, 1], [64, 1]], [[65, 2], [65, 2]]] },
  'midnight-launch': { lead: 'brass', pickup: 60, ch: [['Fmaj9', 'F6/9'], ['C13', 'Am7'], ['Fmaj9', 'A7alt'], ['Bbmaj9']], mel: [[[65, 1.5], [65, 0.5], [65, 1], [69, 1]], [[67, 1.5], [65, 0.5], [67, 1], [69, 1]], [[65, 1.5], [65, 0.5], [69, 1], [72, 1]], [[74, 3], [0, 1]]] },
  // the Lantern Terrace theme: an original phrase (ours), not a quote
  lantern: { lead: 'glass', ch: [['Dm9'], ['Gm9'], ['Bbmaj7'], ['A7b9']], mel: [[[62, 1], [65, 1], [69, 1.5], [67, 0.5]], [[65, 1], [64, 1], [62, 2]], [[69, 1], [70, 1], [72, 1.5], [70, 0.5]], [[69, 4]]] },
};
const HOOKS = ['jingle', 'jingle-jam', 'north-pole-post'];   // Jingle → Deck → Wenceslas → Jingle …

// ───────── walking bass for written chords ─────────
function walk(chords, nextRoot) {
  const out = [];
  if (chords.length >= 2 && chords[0] !== chords[1] && chords.length === 2) {
    const a = CH[chords[0]], b = CH[chords[1]];
    out.push(a.root, a.fifth, b.root, nextRoot + (b.root > nextRoot ? 1 : -1));
  } else {
    const c = CH[chords[0]];
    out.push(c.root, c.third, c.fifth, nextRoot + (c.fifth > nextRoot ? 1 : -1));
  }
  return out;
}
const chordAt = (chs, beat) => (chs.length === 4 ? chs[beat] : chs.length === 2 ? chs[beat < 2 ? 0 : 1] : chs[0]);

/**
 * createMusic(kit, { env() }) → the music + SFX engine.
 *   env() → { zones: [{ id, d }] (distance to each mat), lantern: d }  read once per bar
 */
export function createMusic(kit, o = {}) {
  const sfx = kit.sfx;
  const win = (kit.playRoot && kit.playRoot.ownerDocument && kit.playRoot.ownerDocument.defaultView) || window;
  let ctx = null, bus = null, fxBus = null, noiseBuf = null;
  let enabled = true, started = false, wantStart = false;
  let pos = 0;                 // song position (s) from the first downbeat
  let anchor = 0;              // ctx time of pos 0
  let schedBeat = 0;           // next beat index to schedule (audio)
  let visBeat = 0;             // next beat index to announce (visuals)
  let barOffset = 0;           // loop jumps (clip-in → bar 9)
  let pendingJump = null;      // zone id to sing on the next downbeat
  let singing = null, singBars = 0;   // zone singing in the quote slot at lead volume
  let duckCard = 1, duckFade = 1, layerW = {}, zoneNow = null, lanternW = 0;
  let playMs = 0, finale = 0;
  const beatFns = [];
  const live = new Set();

  function ensure() {
    const c = sfx.context, out = sfx.output;
    if (ctx && ctx === c && bus && bus.__out === out) return true;
    if (ctx) {                 // the page swapped in a fresh audio context: rebuild the buses on it
      for (const n of live) { try { n.stop(); n.disconnect(); } catch (_) { /* gone */ } }
      live.clear();
      try { bus.disconnect(); fxBus.disconnect(); } catch (_) { /* gone */ }
      ctx = null; bus = null; fxBus = null; started = false;
    }
    if (!c || !out || c.state !== 'running') return false;
    ctx = c;
    bus = c.createGain(); bus.gain.value = 0; bus.connect(out); bus.__out = out;
    fxBus = c.createGain(); fxBus.gain.value = 1; fxBus.connect(out);
    const len = Math.floor(c.sampleRate * 1.0);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    anchor = c.currentTime - pos + 0.05;
    schedBeat = Math.ceil(pos / BEAT);
    return true;
  }
  // The player's MUSIC slider (kit volume panel); default 40 %: the bed sits under the sound effects.
  const prefs = kit.audioPrefs || { music: 0.4, on: () => () => {} };
  const offPrefs = prefs.on(() => setBus(0.15));
  const busLevel = () => (enabled ? 1 : 0) * prefs.music * duckCard * duckFade * (playMs > 600000 ? 0.71 : 1);
  function setBus(t = 0.3) { if (bus) { try { bus.gain.setTargetAtTime(busLevel(), ctx.currentTime, t / 3); } catch (_) { /* closed */ } } }

  // ───────── voices (time t on the audio clock) ─────────
  function env(g, t, a, peak, dec, sus, rel, len) {
    const gg = g.gain;
    gg.setValueAtTime(0.0001, t);
    gg.linearRampToValueAtTime(peak, t + a);
    if (sus > 0) { gg.setTargetAtTime(peak * sus, t + a, dec / 3); gg.setValueAtTime(peak * sus, t + Math.max(a + dec, len)); gg.exponentialRampToValueAtTime(0.0001, t + Math.max(a + dec, len) + rel); }
    else gg.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function osc(type, f, t, end, dest, detune = 0) {
    const n = ctx.createOscillator(); n.type = type; n.frequency.setValueAtTime(f, t); if (detune) n.detune.value = detune;
    n.connect(dest); n.start(t); n.stop(end + 0.05);
    live.add(n); n.onended = () => { live.delete(n); try { n.disconnect(); } catch (_) { /* gone */ } };
    return n;
  }
  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
  function noise(t, dur, type, freq, q, peak, dest, to) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = dur > 0.9;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q || 0.7;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(0.005, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    live.add(src); src.onended = () => { live.delete(src); try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (_) { /* gone */ } };
  }
  const V = {
    vib(t, m, dur, pk, dest) {
      const f = hz(m), g = ctx.createGain(); g.connect(dest);
      const end = t + Math.min(dur + 0.25, 1.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.003); g.gain.exponentialRampToValueAtTime(pk * 0.12, t + Math.min(dur, 1.6)); g.gain.exponentialRampToValueAtTime(0.0001, end);
      const trem = ctx.createGain(); trem.gain.value = 0.78; trem.connect(g);
      const lfo = osc('sine', 5.5, t, end, gain(0.22, trem.gain));
      void lfo;
      osc('sine', f, t, end, trem);
      osc('sine', f * 4, t, end, gain(0.12, trem));
      const hi = ctx.createGain(); hi.gain.setValueAtTime(0.03, t); hi.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); hi.connect(trem);
      osc('sine', f * 10, t, t + 0.5, hi);
    },
    cel(t, m, dur, pk, dest) {
      const f = hz(m), g = ctx.createGain(); g.connect(dest);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 + Math.min(dur, 0.4));
      const end = t + 1.35;
      osc('sine', f, t, end, g); osc('sine', f * 2.76, t, end, gain(0.3, g)); osc('sine', f * 5.4, t, end, gain(0.1, g));
    },
    bell(t, m, dur, pk, dest) {
      const f = hz(m), g = ctx.createGain(); g.connect(dest);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc('triangle', f, t, t + 1.25, g); osc('sine', f * 4, t, t + 0.8, gain(0.35, g)); osc('sine', f * 2.4, t, t + 0.6, gain(0.15, g));
    },
    rhodes(t, m, dur, pk, dest) {
      const f = hz(m), g = ctx.createGain(); g.connect(dest);
      env(g, t, 0.005, pk, 0.5, 0.35, 0.25, dur * 0.95);
      const end = t + dur + 0.3;
      osc('sine', f, t, end, g); osc('sine', f * 2, t, end, gain(0.3, g));
    },
    square(t, m, dur, pk, dest) {
      const f = hz(m), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(dest);
      const g = ctx.createGain(); g.connect(lp);
      const len = Math.max(0.05, BEAT * 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc('square', f, t, t + len, g); osc('square', f * 2, t, t + len, gain(0.2, g));
    },
    glass(t, m, dur, pk, dest) {
      const f = hz(m), g = ctx.createGain(); g.connect(dest);
      env(g, t, 0.25, pk, 0.2, 0.85, 0.8, dur);
      const end = t + dur + 0.9;
      osc('sine', f, t, end, g); osc('sine', f * 2, t, end, gain(0.15, g));
    },
    pad(t, ms, dur, pk, dest, cut = 1100, oscs = 3) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(450, t); lp.frequency.linearRampToValueAtTime(cut * 1.45, t + 0.12); lp.frequency.setTargetAtTime(cut, t + 0.12, 0.08);
      const g = ctx.createGain(); g.connect(dest); lp.connect(g);
      env(g, t, 0.06, 1, 0.2, 0.8, 0.35, dur);
      const end = t + dur + 0.4;
      for (const m of ms) {
        const f = hz(m);
        osc('sawtooth', f, t, end, gain(pk, lp), 6);
        if (oscs > 1) osc('sawtooth', f, t, end, gain(pk, lp), -6);
        if (oscs > 2) osc('square', f / 2, t, end, gain(pk * 0.3, lp));
      }
    },
    bass(t, m, pk, dest) {
      const f = hz(m), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(dest);
      const g = ctx.createGain(); g.connect(lp);
      const len = BEAT * 0.85;
      env(g, t, 0.004, pk, 0.25, 0.4, 0.08, len);
      const end = t + len + 0.12;
      osc('triangle', f, t, end, g); osc('sine', f, t, end, gain(0.7, g)); osc('sine', f * 2, t, end, gain(0.15, g));
      noise(t, 0.015, 'bandpass', 700, 1.5, 0.03, dest);
    },
    kick(t, pk, dest) {
      const g = ctx.createGain(); g.connect(dest);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      const n = osc('sine', 120, t, t + 0.25, g); n.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    },
    tom(t, pk, dest) {
      const g = ctx.createGain(); g.connect(dest);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      const n = osc('sine', 180, t, t + 0.32, g); n.frequency.exponentialRampToValueAtTime(90, t + 0.3);
    },
    clap(t, pk, dest) { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.05, 'bandpass', 1400, 1.2, pk, dest); },
    ride(t, dest) { noise(t, 0.09, 'highpass', 8000, 0.7, 0.012, dest); const g = gain(0.0001, dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.012 * 0.4, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); osc('sine', 5200, t, t + 0.07, g); },
    brush(t, dest) { noise(t, 0.18, 'bandpass', 2200, 0.9, 0.03, dest, 1200); },
    shaker(t, pk, dest) { noise(t, 0.06, 'highpass', 7000, 0.7, pk, dest); },
    tick(t, dest) { noise(t, 0.035, 'bandpass', 5000, 0.7, 0.006, dest); },
    cluster(t, pk, dest) { for (let i = 0; i < 3; i++) noise(t + i * 0.012, 0.06, 'highpass', 7000, 0.7, pk, dest); },
    wood(t, pk, dest) { const g = gain(0.0001, dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03); osc('triangle', 1200, t, t + 0.04, g); },
    sweepN(t, dur, f0, f1, pk, dest) { noise(t, dur, 'bandpass', f0, 1.2, pk, dest, f1); },
    whee(t, pk, dest) { const g = gain(0.0001, dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); const n = osc('triangle', 400, t, t + 0.5, g); n.frequency.exponentialRampToValueAtTime(1200, t + 0.45); },
  };
  function lead(kind, t, m, dur, pk, dest) {
    if (!m) return;
    if (kind === 'vib') V.vib(t, m, dur, pk, dest);
    else if (kind === 'cel') V.cel(t, m, dur, pk, dest);
    else if (kind === 'vibcel') { V.vib(t, m, dur, pk, dest); V.cel(t, m + 12, dur, pk * 0.55, dest); }
    else if (kind === 'bell') V.bell(t, m, dur, pk, dest);
    else if (kind === 'rhodes') V.rhodes(t, m, dur, pk, dest);
    else if (kind === 'square') { V.square(t, m, dur, pk, dest); V.square(t + BEAT * 0.667, m, dur, pk * 0.5, dest); }
    else if (kind === 'glass') V.glass(t, m, dur, pk, dest);
    else if (kind === 'brass') { V.pad(t, [m], dur, 0.06 / 2.3, dest, 2000, 2); V.vib(t, m, dur, pk * 0.6, dest); }
  }

  // ───────── the song map ─────────
  /** What plays in loop bar lb (0..15) of form part `part` with hook carol `hook` and slot zone `zone`. */
  function barPlan(lb, hook, zone) {
    if (lb >= 8 && lb <= 11) {
      let q = zone && QUOTES[zone];
      if (!q || zone === hook) { const b = JB[lb - 8]; return { mel: b.mel, ch: b.ch, bass: b.bass, voice: null, quote: false }; }
      return { mel: q.mel[lb - 8], ch: q.ch[lb - 8], bass: null, voice: q.lead, quote: true, zone };
    }
    if (hook === 'jingle') {
      const b = lb < 8 ? JB[lb] : JB_END[lb - 12];
      return { mel: b.mel, ch: b.ch, bass: b.bass, voice: null };
    }
    const q = QUOTES[hook]; const k = lb < 8 ? lb % 4 : lb - 12;
    return { mel: q.mel[k], ch: q.ch[k], bass: null, voice: null };
  }
  const nextBarRoot = (lb, hook, zone) => { const p = barPlan((lb + 1) % 16, hook, zone); return CH[p.ch[0]].root; };

  function scheduleBeat(b, t) {
    const gb = b;                       // global beat
    const barN = Math.floor(gb / 4), beat = gb % 4;
    if (beat === 0 && pendingJump) { barOffset += 8 - ((((barN + barOffset) % 16) + 16) % 16); singing = pendingJump; pendingJump = null; singBars = 4; }
    const lbRaw = barN + barOffset;
    const lb = ((lbRaw % 16) + 16) % 16;
    const loopN = Math.floor(lbRaw / 16);
    let part = ['A', 'B', 'A', 'C'][((loopN % 4) + 4) % 4];
    if (playMs > 360000 && loopN % 2 === 1) part = 'C';
    if (finale > 0) part = 'A';
    const hook = HOOKS[((Math.floor(lbRaw / 64) % 3) + 3) % 3];
    const zone = singing || zoneNow;
    const plan = barPlan(lb, hook, zone);
    const dest = bus;
    const sing = singing && plan.quote;
    const bed = sing ? 0.6 : 1;
    const transpose = finale > 0 && lb >= 12 ? 2 : 0;
    const chName = chordAt(plan.ch, beat), ch = CH[chName];
    const tr = (m) => (m ? m + transpose : 0);
    // bass: walking quarters
    const bassLine = plan.bass || walk(plan.ch, nextBarRoot(lb, hook, zone));
    if (part === 'C') { if (beat % 2 === 0) V.bass(t, tr(bassLine[beat]), 0.11 * bed, dest); }
    else V.bass(t, tr(bassLine[beat]), 0.11 * bed, dest);
    // harmony
    if (beat === 0) {
      const chs = plan.ch;
      const halves = chs.length >= 2;
      for (let h = 0; h < (halves ? 2 : 1); h++) {
        const c2 = CH[chordAt(chs, h * 2)], th = t + h * 2 * BEAT, len = (halves ? 2 : 4) * BEAT;
        if (part === 'A' && !sing) {
          V.pad(th, c2.pad.map(tr), BEAT * 0.4, 0.016 * bed, dest);
          if (!halves || h === 0) V.pad(t + swing(1.5) * BEAT, c2.pad.map(tr), BEAT * 0.9, 0.016 * bed, dest);
          if (halves && h === 1) V.pad(th, c2.pad.map(tr), BEAT * 0.9, 0.016 * bed, dest);
        } else V.pad(th, c2.pad.map(tr), len * 0.92, 0.016 * (part === 'C' ? 0.7 : 1) * bed, dest);
      }
    }
    // melody (starts within this beat)
    let acc = 0;
    const melVoice = plan.voice || (part === 'B' ? 'cel' : 'vib');
    const melGain = plan.quote ? (sing ? 0.08 : 0.06) : (part === 'B' ? 0.045 : 0.07);
    const restMel = part === 'C' && !plan.quote;
    for (const [m, d] of plan.mel) {
      if (acc >= beat && acc < beat + 1 && m && !restMel) {
        let mm = m;
        // pickups: the slot quote's pickup replaces beat 4 of loop bar 8 (any hook)
        const s0 = swing(acc), s1 = swing(acc + d);
        lead(melVoice, t + (s0 - beat) * BEAT, tr(mm), (s1 - s0) * BEAT, melGain * (plan.quote ? 1 : bed), dest);
      }
      acc += d;
    }
    if (lb === 7 && beat === 3) {
      const nz = singing || pendingJump || zoneNow; const q = nz && QUOTES[nz];
      if (q && q.pickup && nz !== hook) lead(q.lead, t, tr(q.pickup), BEAT, 0.07, dest);
    }
    // celesta counter-line (B, hook bars)
    if (part === 'B' && lb < 8 && hook === 'jingle') V.cel(t, tr(COUNTER[lb][beat]), BEAT, 0.03, dest);
    // drums
    if (part !== 'C' && (beat === 0 || beat === 2)) V.kick(t, 0.2 * bed, dest);
    if (beat === 1 || beat === 3) V.brush(t, dest);
    V.ride(t, dest);
    if (beat === 1 || beat === 3) V.ride(t + swing(0.5) * BEAT, dest);
    V.shaker(t + swing(0.5) * BEAT, 0.018, dest);
    V.tick(t, dest); V.tick(t + swing(0.5) * BEAT, dest);
    if (beat === 3) V.cluster(t + swing(0.5) * BEAT, 0.018, dest);
    // zone layers (≤ 2, by distance)
    for (const [id, w] of Object.entries(layerW)) if (w > 0.02) layer(id, w, lb, beat, t, ch, tr, dest);
    if (lanternW > 0.02 && beat === 0) V.glass(t, tr(CH[chName].pad[3] + 12), BAR * 0.9, 0.03 * lanternW, dest);
    // the bar clock for visuals is driven separately (update)
    if (beat === 3 && lb === 11 && singing) { singBars = 0; singing = null; }
  }
  function layer(id, w, lb, beat, t, ch, tr, dest) {
    const tones = ch.pad;
    if (id === 'jingle-jam') { for (let h = 0; h < 2; h++) V.bell(t + swing(h * 0.5) * BEAT, tr(tones[(beat * 2 + h) % 4] + 12), BEAT / 2, 0.04 * w, dest); }
    else if (id === 'chimney-drop') { for (let h = 0; h < 2; h++) V.cluster(t + swing(h * 0.5) * BEAT, 0.012 * w, dest); if (beat === 0 && lb % 2 === 0) V.whee(t, 0.03 * w, dest); }
    else if (id === 'cocoa-count') { if (beat === 1 || beat === 3) for (const m of tones) V.rhodes(t + swing(0.5) * BEAT, tr(m + 12), BEAT * 0.3, 0.035 * w / 2, dest); }
    else if (id === 'tree-trim-duel') { if (beat === 1 || beat === 3) V.clap(t, 0.05 * w, dest); if (lb % 4 === 3 && beat === 3) { V.tom(t, 0.12 * w, dest); V.tom(t + BEAT / 3, 0.1 * w, dest); V.tom(t + BEAT * 2 / 3, 0.09 * w, dest); } }
    else if (id === 'robo-reindeer') { for (let s = 0; s < 4; s++) V.square(t + s * BEAT / 4, tr(tones[s % 4] + 24), BEAT / 4, 0.018 * w, dest); }
    else if (id === 'north-pole-post') { V.wood(t, 0.03 * w, dest); if (lb % 4 === 3 && beat === 0) V.cel(t, 96, 0.3, 0.04 * w, dest); }
    else if (id === 'midnight-launch') { V.bass(t, tr(ch.root + 12), 0.05 * w, dest); if (lb % 4 === 2 && beat === 0) V.sweepN(t, BAR * 2, 400, 4000, 0.02 * w, dest); }
  }

  // ───────── clock ─────────
  let timer = 0;
  function pump() {
    if (!started || !enabled || kit.paused) return;
    if (!ensure()) return;
    if (sfx.muted) { schedBeat = Math.max(schedBeat, Math.ceil((ctx.currentTime - anchor) / BEAT)); return; }
    const until = ctx.currentTime + 0.15;
    while (anchor + schedBeat * BEAT < until) {
      const t = anchor + schedBeat * BEAT;
      if (t > ctx.currentTime - 0.05) { try { scheduleBeat(schedBeat, t); } catch (err) { console.warn('[world music]', err); } }
      schedBeat++;
    }
  }
  function readEnv() {
    const e = o.env ? o.env() : null;
    if (!e) return;
    const list = (e.zones || []).filter((z) => z.d < 16).sort((a, b) => a.d - b.d).slice(0, 2);
    const nw = {};
    for (const z of list) { const k = Math.max(0, Math.min(1, (16 - z.d) / 10)); nw[z.id] = k * k * (3 - 2 * k); }
    layerW = nw;
    zoneNow = list.length ? list[0].id : (e.lantern < 14 ? 'lantern' : null);
    const lk = Math.max(0, Math.min(1, (16 - (e.lantern || 99)) / 10)); lanternW = lk * lk * (3 - 2 * lk);
  }

  const api = {
    BEAT, BAR,
    /** Start the bed (after the first real key press). Safe to call often. */
    start() {
      wantStart = true;
      if (!timer) timer = win.setInterval(pump, 25);
      if (started && ensure()) return;
      // Only count as started once the audio really runs: a first tap often lands while the context is still
      // waking up, and the bed must fade in when it does (update() keeps asking).
      if (!ensure()) return;
      started = true;
      { setBus(0.1); try { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setValueAtTime(0.0001, ctx.currentTime); bus.gain.linearRampToValueAtTime(busLevel(), ctx.currentTime + 1.2); } catch (_) { /* closed */ } }
    },
    get started() { return started; },
    get playing() { return !!(started && ctx && enabled && !sfx.muted); },
    /** Call every frame with game dt: announces beats to fn(n, loopBar) and keeps the song position. */
    update(dt) {
      if (kit.paused) return;
      if (wantStart && (!started || (ctx && ctx !== sfx.context))) api.start();
      if (ctx && started) {
        const np = ctx.currentTime - anchor;
        if (Math.abs(np - pos) > 0.5) { anchor = ctx.currentTime - pos; schedBeat = Math.ceil(pos / BEAT); }
        else pos = np;
      } else pos += dt;
      playMs += dt * 1000;
      if (finale > 0) finale = Math.max(0, finale - dt);
      while (visBeat * BEAT <= pos) {
        const n = visBeat++;
        const barN = Math.floor(n / 4) + barOffset;
        if (n % 4 === 0) {
          readEnv();
          if (pendingJump && !(ctx && started && enabled && !sfx.muted)) { barOffset += 8 - (((barN % 16) + 16) % 16); singing = pendingJump; pendingJump = null; singBars = 4; }
        }
        const lb = ((Math.floor(n / 4) + barOffset) % 16 + 16) % 16;
        for (const fn of beatFns) { try { fn(n, lb); } catch (err) { console.error('[world beat]', err); } }
      }
    },
    onBeat(fn) { beatFns.push(fn); return () => { const i = beatFns.indexOf(fn); if (i >= 0) beatFns.splice(i, 1); }; },
    /** 0..1 within the current beat (for breathing lights). */
    get beatPhase() { return (pos / BEAT) % 1; },
    get pos() { return pos; },
    /** Clip-in: sing this zone's quote in the slot (jumps to bar 9 on the next downbeat). */
    sing(zoneId) { if (QUOTES[zoneId]) pendingJump = zoneId; },
    duck(k) { duckCard = k; setBus(0.3); },
    fadeOut(sec = 0.6) { duckFade = 0; setBus(sec); },
    set enabled(v) { enabled = !!v; setBus(0.3); },
    get enabled() { return enabled; },
    finale() { finale = 40; },

    // ───────── SFX (§8.3, §8.4) ─────────
    /** Play a world sound. Returns a caption key for sounds that carry meaning (the caller throttles captions). */
    play(name, a) {
      const S = sfx;
      try {
        switch (name) {
          case 'step': S.noise(0.06, { filter: { type: 'lowpass', freq: a ? 1950 : 1700, to: 600 }, gain: 0.035 }); break;
          case 'traceStep': S.noise(0.06, { filter: { type: 'lowpass', freq: 1700, to: 600 }, gain: 0.021 }); S.note(98, 0.02, 'square', 0.012); break;
          case 'via': S.note(91 + (a % 5) * 2, 0.04, 'sine', 0.03); break;
          case 'wood': S.note(64, 0.03, 'triangle', 0.05); S.noise(0.02, { filter: 900, gain: 0.04 }); break;
          case 'plank': S.note(a, 0.35, 'triangle', 0.09); S.note(a + 12, 0.2, 'sine', 0.03); break;
          case 'shhk': S.noise(0.25, { filter: { type: 'highpass', freq: 3000 }, gain: 0.06 }); break;
          case 'hop': S.sweep(180, 60, 0.07, 'sine', 0.12); S.sweep(300, 700, 0.18, 'triangle', 0.07, 0.05); break;
          case 'land': S.noise(0.08, { filter: 1200, gain: 0.05 }); break;
          case 'bump': S.sweep(500, 260, 0.15, 'sine', 0.09); break;
          case 'clip': S.noise(0.03, { filter: { type: 'bandpass', freq: 3200, q: 2 }, gain: 0.12 }); S.note(84, 0.05, 'square', 0.04); S.sweep(110, 220, 0.35, 'sawtooth', 0.03, 0.04); return 'clip';
          case 'unclip': S.sweep(700, 400, 0.08, 'triangle', 0.05); break;
          case 'enter': S.sweep(180, 60, 0.07, 'sine', 0.16); S.sweep(220, 1760, 0.6, 'triangle', 0.1); S.chord([65, 69, 72, 77], 0.8, 'triangle', 0.14, 0.45); break;
          case 'return': S.sweep(1600, 300, 0.4, 'sine', 0.08); S.sweep(300, 700, 0.18, 'triangle', 0.07, 0.4); break;
          case 'whistle': S.chord([74, 77, 81], 0.7, 'sine', 0.06 * (a == null ? 1 : a)); return 'whistle';
          case 'trainbell': S.note(88, 0.12, 'triangle', 0.06); S.note(88, 0.12, 'triangle', 0.06, 0.18); break;
          case 'firework': { const k = a == null ? 1 : a; S.note(48, 0.4, 'triangle', 0.08 * k); S.noise(0.6, { filter: { type: 'lowpass', freq: 900, to: 200 }, gain: 0.07 * k }); S.noise(0.5, { filter: { type: 'highpass', freq: 5000 }, gain: 0.02 * k, delay: 0.12 }); return 'firework'; }
          case 'shooting': S.sweep(2400, 1200, 1.0, 'sine', 0.025); S.noise(1.0, { filter: { type: 'highpass', freq: 6000 }, gain: 0.02 }); break;
          case 'wind': S.noise(3, { filter: { type: 'bandpass', freq: 600, to: 300 }, gain: 0.04 }); break;
          case 'choir': S.note(a, 0.6, 'sine', 0.08); S.note(a + 12, 0.6, 'sine', 0.016); return 'choir';
          case 'gift': [79, 83, 86].forEach((m, i) => S.note(m, 0.18, 'sine', 0.06, i * 0.07)); break;
          case 'bell': { const n = Math.max(0, Math.min(7, a || 0)); const m = [77, 79, 81, 84, 86, 89, 91, 93][n]; S.note(m, 0.25, 'triangle', 0.12); S.note(m + 24, 0.2, 'sine', 0.04); S.noise(0.15, { filter: { type: 'highpass', freq: 7000 }, gain: 0.03 }); break; }
          case 'constellation': [[84, 0], [88, 0.16], [91, 0.32], [96, 0.48]].forEach(([m, d], i) => S.note(m, i === 3 ? 0.8 : 0.2, 'triangle', 0.1, d)); break;
          case 'gelt': S.note(88, 0.08, 'square', 0.05); S.note(95, 0.3, 'sine', 0.07, 0.07); return 'candle';
          case 'lantern': [62, 65, 67, 69, 70, 72, 74, 77].forEach((m, i) => S.note(m, 0.4, 'sine', 0.07, i * 0.3)); S.chord([62, 66, 69, 74], 2, 'sine', 0.06, 2.4); break;
          case 'unlock': S.note(72, 0.1, 'triangle', 0.14); S.note(76, 0.1, 'triangle', 0.14, 0.08); S.note(79, 0.1, 'triangle', 0.14, 0.16); S.note(84, 0.35, 'triangle', 0.14, 0.24); break;
          case 'circuit': [[65, 0], [69, 0.15], [72, 0.3], [77, 0.45], [81, 0.6]].forEach(([m, d], i) => S.note(m, i === 4 ? 0.8 : 0.2, 'sine', 0.1, d)); S.sweep(110, 220, 0.6, 'sawtooth', 0.03, 0.2); break;
          case 'star': S.note([79, 83, 86][a % 3], 0.3, 'triangle', 0.12); S.note([79, 83, 86][a % 3] + 12, 0.2, 'sine', 0.04); break;
          case 'zap': S.sweep([200, 267, 356][a % 3], [800, 1067, 1424][a % 3], 0.4, 'sawtooth', 0.03); break;
          case 'thock': S.sweep(180, 60, 0.08, 'sine', 0.14); S.noise(0.04, { filter: 900, gain: 0.05 }); break;
          case 'boing': S.sweep(300, 700, 0.18, 'triangle', 0.08); break;
          case 'count': S.note([72, 74, 76, 77, 79][a % 5], 0.18, 'triangle', 0.1); break;
          case 'clap': S.noise(0.05, { filter: { type: 'bandpass', freq: 1400, q: 1.2 }, gain: 0.12 }); S.noise(0.05, { filter: { type: 'bandpass', freq: 1400, q: 1.2 }, gain: 0.1, delay: 0.012 }); break;
          case 'servo': S.sweep(600, 900, 0.07, 'square', 0.012); break;
          case 'fwip': S.sweep(900, 1500, 0.08, 'triangle', 0.025); break;
          case 'dreidel': [[74, 0], [77, 0.16], [81, 0.32], [86, 0.48]].forEach(([m, d]) => S.note(m, 0.3, 'sine', 0.08, d)); break;
          case 'zip': S.sweep(300, 1200, 0.35, 'triangle', 0.07); break;
          case 'hint': S.sweep(400, 1600, 0.4, 'sine', 0.05); S.note(88, 0.2, 'sine', 0.04, 0.3); break;
          case 'bend': S.sweep(200, 900, 0.3, 'square', 0.04); S.sweep(900, 300, 0.3, 'square', 0.03, 0.3); break;
          case 'glitch': S.sweep(1200, 200, 0.5, 'square', 0.04); break;
          case 'globe': S.noise(1.2, { filter: { type: 'bandpass', freq: 3000, to: 800 }, gain: 0.06 }); [84, 88, 91, 96].forEach((m, i) => S.note(m, 0.5, 'sine', 0.05, 0.3 + i * 0.12)); break;
          case 'sneeze': S.noise(0.12, { filter: { type: 'bandpass', freq: 2500, q: 1 }, gain: 0.07 }); break;
          case 'tap': S.sweep(160, 70, 0.06, 'sine', 0.08); break;
          case 'finale': S.chord([65, 69, 72, 77], 1.6, 'sawtooth', 0.04); S.chord([67, 71, 74, 79], 1.6, 'sawtooth', 0.04, 1.6); break;
          default: break;
        }
      } catch (_) { /* never throw from a sound */ }
      return null;
    },
    destroy() {
      offPrefs();
      if (timer) win.clearInterval(timer);
      timer = 0; started = false;
      for (const n of live) { try { n.stop(); n.disconnect(); } catch (_) { /* gone */ } }
      live.clear();
      try { if (bus) bus.disconnect(); if (fxBus) fxBus.disconnect(); } catch (_) { /* gone */ }
      beatFns.length = 0;
    },
  };
  return api;
}
