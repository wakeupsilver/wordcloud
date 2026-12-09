// MAKEY MAKEY WORLD — shared/sfx.js
// A tiny, dependency-free Web Audio synth for the 2D pages and mini-games.
// Every sound in the world is synthesized: no audio files, nothing fetched.
//
//     import { createSfx } from '../shared/sfx.js';
//     const sfx = createSfx();
//     sfx.good();                         // friendly "yes" chime
//     sfx.miss();                         // gentle "not yet" (never a buzzer)
//     sfx.note(60, 0.4);                  // middle C for 0.4 s
//     await sfx.say('Land on one half.'); // on-device speech (resolves when done, or at once if unavailable)
//
// Promises this module keeps:
//   - It NEVER throws. No audio device, no gesture yet, old browser: every call is a quiet no-op.
//   - It never makes the AudioContext before the user has interacted (no console warnings),
//     and it resumes by itself on the first key / tap / click.
//   - A soft limiter sits on the master bus, so stacked sounds cannot clip or hurt.
//   - Sounds are short and soft by default. Classrooms have thirty of these running at once.

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0));
const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MAX_VOICES = 28;   // low-end Chromebooks choke on big graphs; extra voices are simply skipped

export { midiToHz };

// The player's volume choices, kept for the whole site: SOUND (everything) and MUSIC (the background bed).
const PREF_KEY = 'mmw-audio';
const PREF_DEF = { sound: 0.8, music: 0.4 };
const prefs = (() => {
  try { const v = JSON.parse(window.localStorage.getItem(PREF_KEY) || '{}'); return { sound: clamp01(v.sound ?? PREF_DEF.sound), music: clamp01(v.music ?? PREF_DEF.music) }; }
  catch (_) { return { ...PREF_DEF }; }
})();
const prefFns = new Set();
export const audioPrefs = {
  get sound() { return prefs.sound; },
  get music() { return prefs.music; },
  set(k, v) {
    prefs[k] = clamp01(v);
    try { window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (_) { /* storage blocked */ }
    for (const f of prefFns) { try { f(prefs); } catch (_) { /* ignore */ } }
  },
  on(fn) { prefFns.add(fn); return () => prefFns.delete(fn); },
};

/**
 * @param {object} [opts]
 * @param {number} [opts.volume=0.8]  master volume 0..1
 * @param {boolean} [opts.muted=false]
 */
// One AudioContext for the whole page. When a game is swapped in place (the world opens a game without
// loading a new page), the new game keeps the running, already unlocked context: iPhone needs no fresh tap.
const SPEECH_ON = false;
let SHARED = null, SHARED_GESTURE = false, SHARED_MEDIA = false;

// Page-wide recovery. iPhone stops the context now and then (another app's sound, speech, a call, the screen
// locking) and does not always let it resume. Every touch or key while it is stopped tries to resume it. Only if
// it is STILL stopped 6 s after the first try does a touch swap in a fresh context (each game's sound chain
// rebuilds on its own). Never sooner: some computers (Bluetooth headphones) take a second or two to start audio,
// and replacing a context that is still starting would keep the sound off for good.
const W = typeof window !== 'undefined' ? window : null;
const G_EVENTS = ['pointerdown', 'keydown', 'touchend', 'click', 'pointerup'];
const STUCK_MS = 6000, REPLACE_GAP_MS = 20000;
let recoverArmed = false, failedAt = 0, replacedAt = 0;
function sharedResume() { try { const p = SHARED.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ } }
function armRecover() {
  if (recoverArmed || !W) return;
  recoverArmed = true;
  for (const t of G_EVENTS) W.addEventListener(t, recover, true);
}
function disarmRecover() {
  if (!recoverArmed || !W) return;
  recoverArmed = false; failedAt = 0;
  for (const t of G_EVENTS) W.removeEventListener(t, recover, true);
}
function recover(e) {
  if (e && e.isTrusted === false) return;
  const c = SHARED;
  if (!c || c.state === 'running') { disarmRecover(); return; }
  const now = Date.now();
  if (c.state === 'closed' || (failedAt && now - failedAt > STUCK_MS && now - replacedAt > REPLACE_GAP_MS)) {
    replacedAt = now;
    const AC = W.AudioContext || W.webkitAudioContext;
    try { c.close(); } catch (_) { /* gone */ }
    try { SHARED = new AC({ latencyHint: 'interactive' }); watchShared(SHARED); } catch (_) { SHARED = null; }
    failedAt = 0;
  } else if (!failedAt) failedAt = now;
  if (SHARED) sharedResume();
}
function watchShared(c) {
  if (!c || !c.addEventListener) return;
  c.addEventListener('statechange', () => {
    if (c !== SHARED) return;
    if (c.state === 'running') { disarmRecover(); return; }
    if (!SHARED_GESTURE) return;
    sharedResume(); armRecover();
  });
}
if (W && W.document && W.document.addEventListener) {
  const wake = () => { if (SHARED && SHARED_GESTURE && !W.document.hidden && SHARED.state !== 'running') { sharedResume(); armRecover(); } };
  W.document.addEventListener('visibilitychange', wake);
  W.addEventListener('pageshow', wake);
  W.addEventListener('focus', wake);
}

export function createSfx({ volume = 0.8, muted = false } = {}) {
  const win = typeof window !== 'undefined' ? window : null;
  let AC = win && (win.AudioContext || win.webkitAudioContext);
  let ctx = null, master = null, limiter = null, noiseBuf = null;
  let vol = clamp01(volume);
  let isMuted = !!muted;
  let dead = false;
  let gestured = false;
  let voices = 0;
  let speechToken = 0;

  // ---- context ---------------------------------------------------------------------------------

  function gestureSeen() {
    if (gestured || SHARED_GESTURE) return true;
    // Same-origin frames share activation with their parent page, so a game opened inside the
    // world's portal frame can make sound right away.
    try { return !!(win && win.navigator && win.navigator.userActivation && win.navigator.userActivation.hasBeenActive); } catch (_) { return false; }
  }

  function build() {
    if (ctx && ctx !== SHARED && !dead) {     // the page swapped in a fresh context: rebuild this chain on it
      try { limiter.disconnect(); } catch (_) { /* gone */ }
      ctx = null; master = null; limiter = null; noiseBuf = null; voices = 0;
    }
    if (ctx || dead || !AC || !gestureSeen()) return ctx;
    try {
      if (!SHARED || SHARED.state === 'closed') { SHARED = new AC({ latencyHint: 'interactive' }); watchShared(SHARED); }
      ctx = SHARED;
      master = ctx.createGain();
      master.gain.value = isMuted ? 0 : vol;
      // The "soft limiter": a fast, firm compressor. Loud stacks get squeezed instead of clipping.
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 10;
      limiter.ratio.value = 14;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      master.connect(limiter);
      limiter.connect(ctx.destination);
    } catch (_) {
      ctx = null; AC = null;      // audio is not available here; stay silent forever
    }
    return ctx;
  }

  // Returns a running context, or null (and then the caller just skips the sound).
  function ready() {
    if (dead || isMuted) return null;
    const c = build();
    if (!c) return null;
    if (c.state !== 'running') {
      try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ }
      if (gestureSeen()) armRecover();
      return null;                // do not queue sounds on a sleeping context: they would all fire late at once
    }
    if (voices >= MAX_VOICES) return null;
    return c;
  }

  function unlock() {
    gestured = true; SHARED_GESTURE = true;
    const c = build();
    if (c && c.state === 'suspended') {
      try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ }
    }
    return api;
  }

  // One-time listener: the first real gesture anywhere on the page wakes the audio up.
  const GESTURES = ['pointerdown', 'keydown', 'touchend', 'click', 'pointerup'];
  // iPhone: Web Audio follows the ring/silent switch unless the page plays as media. Ask for "playback"
  // (Safari 16.4+) and start a silent looping <audio> once, so the music plays with the switch on silent too.
  let mediaKick = false;
  function kickMedia() {
    if (mediaKick || SHARED_MEDIA || !win) return;
    mediaKick = true; SHARED_MEDIA = true;
    try { if (win.navigator && win.navigator.audioSession) win.navigator.audioSession.type = 'playback'; } catch (_) { /* ignore */ }
    try {
      const a = win.document.createElement('audio');
      a.setAttribute('playsinline', ''); a.loop = true; a.volume = 0.01;
      // 0.25 s of 8-bit silence as a tiny WAV
      const n = 2000, b = new Uint8Array(44 + n), dv = new DataView(b.buffer), str = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
      str(0, 'RIFF'); dv.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); str(36, 'data'); dv.setUint32(40, n, true);
      b.fill(128, 44);
      a.src = win.URL.createObjectURL(new win.Blob([b], { type: 'audio/wav' }));
      const p = a.play(); if (p && p.catch) p.catch(() => { mediaKick = false; SHARED_MEDIA = false; });
    } catch (_) { mediaKick = false; SHARED_MEDIA = false; }
  }
  function onGesture(evt) {
    if (evt && evt.isTrusted === false) return;    // synthetic bot presses are not gestures
    kickMedia();
    unlock();
    watchState(ctx);
    // keep listening until the context really runs (iOS ignores resume() on some gesture types)
    const c = ctx;
    if (c && c.state === 'running') removeGestureListeners();
    else if (c && c.resume) { try { const p = c.resume(); if (p && p.then) p.then(() => { if (c.state === 'running') removeGestureListeners(); }, () => {}); } catch (_) { /* ignore */ } }
  }
  // iOS suspends ("interrupts") audio when the tab is hidden or a call comes in: wake it when we come back.
  if (win && win.document && win.document.addEventListener) {
    win.document.addEventListener('visibilitychange', () => {
      if (!win.document.hidden && ctx && ctx.state !== 'running' && gestured && !dead) {
        try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ }
        for (const t of GESTURES) win.addEventListener(t, onGesture, true);
      }
    });
  }
  // iOS also stops the audio while the page is visible (AirPods connect, a notification sound, Siri): the context
  // goes 'interrupted' or 'suspended'. Try to resume at once, and let the next touch or key wake it if that fails.
  let watched = null;
  function watchState(c) {
    if (!c || watched === c || !c.addEventListener) return;
    watched = c;
    c.addEventListener('statechange', () => {
      if (dead || !gestured || c.state === 'running' || c.state === 'closed') return;
      try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* ignore */ }
      if (win) for (const t of GESTURES) win.addEventListener(t, onGesture, true);
    });
  }
  function removeGestureListeners() {
    if (!win) return;
    for (const t of GESTURES) win.removeEventListener(t, onGesture, true);
  }
  if (win && win.addEventListener) {
    for (const t of GESTURES) win.addEventListener(t, onGesture, true);
  }

  // ---- voices ------------------------------------------------------------------------------------

  function track(node, ...others) {
    voices++;
    node.onended = () => {
      voices = Math.max(0, voices - 1);
      try { node.disconnect(); for (const o of others) o.disconnect(); } catch (_) { /* ignore */ }
    };
  }

  // One enveloped oscillator. Everything tonal is built from this.
  function tone(freq, sec, type, gain, delay, slideTo, attack) {
    const c = ready();
    if (!c) return;
    try {
      const t0 = c.currentTime + Math.max(0, delay || 0);
      const dur = Math.max(0.02, sec);
      const a = Math.min(attack || 0.008, dur / 2);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.03);
      track(o, g);
    } catch (_) { /* never throw from a sound */ }
  }

  function noiseBuffer(c) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * 1.0);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function burst(sec, filterOpt, gain, delay) {
    const c = ready();
    if (!c) return;
    try {
      const t0 = c.currentTime + Math.max(0, delay || 0);
      const dur = Math.max(0.01, sec);
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(c);
      src.loop = dur > 1;
      const f = c.createBiquadFilter();
      const fo = typeof filterOpt === 'number' ? { freq: filterOpt } : (filterOpt || {});
      f.type = fo.type || 'lowpass';
      f.frequency.setValueAtTime(fo.freq || 2400, t0);
      if (fo.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, fo.to), t0 + dur);
      f.Q.value = fo.q || 0.7;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.006, dur / 2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
      track(src, f, g);
    } catch (_) { /* ignore */ }
  }

  // ---- speech --------------------------------------------------------------------------------------

  function synth() {
    try { return (win && 'speechSynthesis' in win && typeof win.SpeechSynthesisUtterance === 'function') ? win.speechSynthesis : null; } catch (_) { return null; }
  }

  function pickVoice(s, want, lang) {
    let list = [];
    try { list = s.getVoices() || []; } catch (_) { return null; }
    if (!list.length) return null;
    if (want) {
      const w = String(want).toLowerCase();
      const hit = list.find((v) => v.name.toLowerCase().includes(w));
      if (hit) return hit;
    }
    const base = (lang || 'en').slice(0, 2).toLowerCase();
    // Prefer an on-device voice: the brief says nothing leaves the machine.
    return list.find((v) => v.localService && v.lang && v.lang.toLowerCase().startsWith(base))
        || list.find((v) => v.lang && v.lang.toLowerCase().startsWith(base)) || null;
  }

  // ---- public API ------------------------------------------------------------------------------------

  const api = {
    /** Wake the audio up. Called for you on the first key / tap / click; safe to call any time. */
    unlock,

    // -- ready-made sounds: use these first so all thirty games sound like one world --

    /** UI move / select: one tiny blip. */
    blip() { tone(660, 0.07, 'triangle', 0.14); },

    /** Clock tick / step / counter. */
    tick() { tone(1250, 0.03, 'square', 0.045); },

    /** "Yes!": a quick rising pair. */
    good() { tone(midiToHz(72), 0.14, 'triangle', 0.17); tone(midiToHz(79), 0.24, 'triangle', 0.17, 0.09); },

    /** "Not yet": soft, low, short and round. Deliberately not a buzzer. */
    miss() { tone(midiToHz(64), 0.16, 'sine', 0.15); tone(midiToHz(59), 0.26, 'sine', 0.13, 0.11); },

    /** Level / game won: a little fanfare. */
    win() {
      const seq = [60, 64, 67, 72, 76];
      seq.forEach((m, i) => tone(midiToHz(m), 0.3, 'triangle', 0.16, i * 0.085));
      tone(midiToHz(84), 0.6, 'sine', 0.1, seq.length * 0.085);
      burst(0.5, { type: 'highpass', freq: 5000 }, 0.03, seq.length * 0.085);
    },

    // -- building blocks --

    /** One note. midi 60 = middle C. type: sine | triangle | square | sawtooth. delay in seconds. */
    note(midi, seconds = 0.3, type = 'triangle', gain = 0.2, delay = 0) {
      tone(midiToHz(midi), seconds, type, clamp01(gain), delay);
    },

    /** Several notes together. Gain is shared out so big chords are not louder than single notes. */
    chord(midis, sec = 0.5, type = 'triangle', gain = 0.22, delay = 0) {
      const list = Array.isArray(midis) ? midis : [];
      const each = clamp01(gain) / Math.max(1, Math.sqrt(list.length));
      for (const m of list) tone(midiToHz(m), sec, type, each, delay);
    },

    /** Filtered noise: whoosh, shh, static. filter: Hz number or { type, freq, to, q }. */
    noise(sec = 0.2, { filter = 2400, gain = 0.12, delay = 0 } = {}) { burst(sec, filter, clamp01(gain), delay); },

    /** A pitch slide from f0 to f1 Hz: zip up, slide down, power-up. */
    sweep(f0 = 220, f1 = 880, sec = 0.25, type = 'sine', gain = 0.15, delay = 0) {
      tone(f0, sec, type, clamp01(gain), delay, f1, 0.01);
    },

    /** Drum hits for rhythm games: 'kick' | 'snare' | 'hat' | 'clap'. */
    drum(kind = 'kick', gain = 1, delay = 0) {
      const k = clamp01(gain);
      if (kind === 'kick') {
        tone(150, 0.22, 'sine', 0.5 * k, delay, 42, 0.002);
      } else if (kind === 'snare') {
        burst(0.14, { type: 'bandpass', freq: 1900, q: 0.8 }, 0.26 * k, delay);
        tone(190, 0.09, 'triangle', 0.14 * k, delay, 120, 0.002);
      } else if (kind === 'hat') {
        burst(0.045, { type: 'highpass', freq: 7000 }, 0.11 * k, delay);
      } else if (kind === 'clap') {
        for (let i = 0; i < 3; i++) burst(0.035, { type: 'bandpass', freq: 1300, q: 1.1 }, 0.2 * k, delay + i * 0.012);
        burst(0.14, { type: 'bandpass', freq: 1300, q: 0.9 }, 0.17 * k, delay + 0.036);
      }
    },

    /**
     * Say text aloud with the browser's on-device speech. Always resolves (true if it was spoken):
     * at the end of the speech, or right away when speech is unavailable or sound is muted.
     * Never make gameplay wait on it without also showing the words (hud.caption does that).
     * opts: { pitch = 1, rate = 0.95, voice (name contains…), lang = 'en-US', onend, interrupt = true }
     */
    say(text, { pitch = 1, rate = 0.95, voice, lang = 'en-US', onend, interrupt = true } = {}) {
      return new Promise((resolve) => {
        let done = false;
        let guard = 0;
        const finish = (spoken) => {
          if (done) return;
          done = true;
          clearTimeout(guard);
          if (typeof onend === 'function') { try { onend(spoken); } catch (err) { console.error('[sfx] say onend error', err); } }
          resolve(spoken);
        };
        const s = synth();
        const str = String(text == null ? '' : text).trim();
        if (!s || dead || isMuted || !str) { finish(false); return; }
        // The built-in browser voices sound robotic, so speech stays off: the caption carries the words,
        // and awaiting callers still get a short reading pause before the game moves on.
        if (!SPEECH_ON) { guard = setTimeout(() => finish(false), Math.min(2400, 500 + str.length * 35)); return; }
        try {
          if (interrupt) s.cancel();
          const token = ++speechToken;
          const u = new win.SpeechSynthesisUtterance(str);
          u.lang = lang;
          u.pitch = Math.max(0, Math.min(2, pitch));
          u.rate = Math.max(0.5, Math.min(2, rate));
          u.volume = vol;
          const v = pickVoice(s, voice, lang);
          if (v) u.voice = v;
          u.onend = () => finish(true);
          u.onerror = () => finish(false);
          // Some browsers never fire onend (no voices installed, tab backgrounded). Never hang a game on that.
          const estimate = 1200 + (str.length * 95) / u.rate;
          guard = setTimeout(() => finish(token === speechToken), estimate);
          s.speak(u);
        } catch (_) { finish(false); }
      });
    },

    /** Stop any speech right now. */
    stopSpeech() {
      speechToken++;
      const s = synth();
      if (s) { try { s.cancel(); } catch (_) { /* ignore */ } }
    },

    /** Master volume 0..1. */
    setVolume(v) {
      vol = clamp01(v);
      if (ctx && master && !isMuted) {
        try { master.gain.setTargetAtTime(vol, ctx.currentTime, 0.02); } catch (_) { /* ignore */ }
      }
      return vol;
    },

    /** mute(true) / mute(false). With no argument: toggle. Returns the new muted state. */
    mute(flag) {
      isMuted = flag === undefined ? !isMuted : !!flag;
      if (ctx && master) {
        try { master.gain.setTargetAtTime(isMuted ? 0 : vol, ctx.currentTime, 0.02); } catch (_) { /* ignore */ }
      }
      if (isMuted) api.stopSpeech();
      return isMuted;
    },

    get volume() { return vol; },
    set volume(v) { api.setVolume(v); },
    get muted() { return isMuted; },

    /** True once the audio device is actually running (after the first gesture). */
    get unlocked() { return !!(ctx && ctx.state === 'running'); },

    /** The raw AudioContext (or null) for the rare game that needs its own nodes. Connect to `sfx.output`. */
    get context() { build(); return ctx; },
    get output() { build(); return master; },

    /** Silence everything and free the audio device. Safe to call twice. */
    destroy() {
      if (dead) return;
      api.stopSpeech();
      dead = true;
      removeGestureListeners();
      // Keep the page's shared context alive for the next game; just cut this game's chain off the speakers.
      if (master) { try { master.gain.value = 0; } catch (_) { /* ignore */ } }
      if (limiter) { try { limiter.disconnect(); } catch (_) { /* ignore */ } }
      ctx = null; master = null; limiter = null; noiseBuf = null;
    },
  };

  return api;
}
