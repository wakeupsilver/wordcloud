// MAKEY MAKEY WORLD — play/kit/stage25d.js
// The shared 2.5D stage for PLAY games: "a 2.5D toybox in a GameBender bezel" (docs/design/07 §Games).
// A game calls createStage25d() once in mount() and gets a three.js diorama inside a thick rounded
// red bezel on the night shell, with a side rail of candy tool buttons, a top strip of HUD counters and
// keycaps, DOM label pills pinned to 3D positions, juice (bursts, bump, hit-pause, squash & stretch),
// brand cards, a quality tier and a clean destroy. Games never touch WebGL setup themselves.
//
//   import { createStage25d } from '../kit/stage25d.js';
//   const S = createStage25d(root, kit, {
//     frame: '#e8112d',                                  // bezel color (red, or a pathway color)
//     frameDark: '#7d0718',                              // the bezel's drop edge (pick a dark of `frame`)
//     label: 'A toy scoreboard in Angle Park',           // canvas aria-label
//     rail: [{ key: 'right', label: 'ONES', color: '#ffcf33' }, …],   // tool buttons (click = that key;
//                                                        hold: true = the key stays down while the button is held,
//                                                        and Tap to latch toggles it)
//     scanKeys: ['space', 'click'] or () => [...] | null,   // optional: which rail keys one-switch scanning visits
//                                                        right now (default: every rail button that is not .is-off)
//     transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],   // keycaps on the top strip
//     hud: [{ id: 'taps', label: 'TAPS', value: 0 }, …],                       // Fredoka counter pills
//     camera: { fov: 24, tilt: 26, target: [0, 4, 0], fit: [28, 14], sway: 0.35 },
//     sky: ['#7fe3ff', '#ffe1f0'], ground: '#bff3d6',
//     quality: 'auto' | 'low' | 'high',                 // also ?quality=low|high in the page URL
//     // opt-in extras (an overworld with its own render pipeline; every other game leaves them out):
//     render: (renderer, scene, camera, dt) => {},      // draw the frame yourself (e.g. an EffectComposer); S.setRender(fn) too
//     manualCamera: true,                               // the stage never places the camera (you do it in onFrame)
//     autoTier: false,                                  // no automatic HIGH → LOW drop on slow frames
//     antialias: false,                                 // override the canvas MSAA choice (default: tier === 'high')
//     // the premium look (ON by default; off when render/manualCamera is given): soft PCF shadows from the key light
//     // (every lit opaque mesh casts + receives; mark userData.noCast = true to only receive), Neutral tone mapping,
//     // and on HIGH an HDR composer: gentle bloom (threshold above lit white: only glows bloom) + SMAA. LOW: none.
//     premium: false,                                   // the old flat render
//     exposure: 1.12, bloom: 0.42, post: false,         // tone-mapping exposure, bloom strength, no composer (shadows only)
//   });
//
// THE STAGE (S)
//   S.THREE, S.scene, S.camera, S.renderer      the three.js objects (r170, vendored)
//   S.view                                     the element over the canvas (pins, shouts, cards live in it)
//   S.tier ('low'|'high'), S.reducedMotion, S.time (seconds of game time)
//   S.onFrame(fn(dt, t)) → off                 every rendered frame; dt/t are GAME seconds (stop on pause,
//                                              0 during a hit-pause, ×speed under ?speed=)
//   S.stats() → { calls, triangles, fps, tier }   (budget: ≤ 100 draw calls, ≥ 30 fps)
//   S.onResize(fn(w, h)) → off                 after the view is laid out (w, h in CSS px); S.size → { w, h }
//   S.setRender(fn | null)                     opts.render, set later
//   S.destroy()                                disposes every geometry/material/texture, the renderer, DOM
//
// BUILDING (all return THREE objects already added to `parent` (default: the scene))
//   S.mat(color, { emissive, basic, transparent, opacity }) → a cached toon (cel) material
//   S.box(w, h, d, { r, color, at:[x,y,z], parent, mat })   chunky box; r > 0 = pillowy rounded edges
//   S.cyl(rTop, rBot, h, { color, seg, at, parent })        S.sphere(r, { color, seg, at, parent, sy })
//   S.cone(r, h, { color, seg, at, parent })                S.group({ at, parent })
//   S.instanced(geometry, material, max, { parent, colors }) → { mesh, set(i, x,y,z, sx,sy,sz, ry, color), count(n), commit() }
//   S.geo.box(w,h,d,r) / S.geo.sphere(r, seg) / …            cached geometries for your own meshes
//   S.backdrop({ hills, clouds, trees, ramps })              parallax layers: far hills, drifting clouds,
//                                                            trees and quarter-pipe ramps (cheap, instanced)
//   S.mat2d(w, h, draw(ctx, w, h)) → a flat textured plane lying on the ground (a play mat, a sign)
//
// CHARACTERS
//   S.sprite({ cast: 'tally', mood: 'happy', h: 3.6, at }) or S.sprite({ draw(ctx, w, h), w: 256, h: 256, height })
//     → { obj, setMood(m), squash(amount), hop(height, ms), look(dx) }   billboard, pivot at the feet,
//        springy squash & stretch; cast art comes from shared/cast.js (drawn to a canvas, cached per mood)
//   S.blob(obj, { r, opacity }) → a soft contact shadow that follows obj on the ground
//   S.blobs(max) → instanced contact shadows: { set(i, x, z, r), count(n), commit() }
//
// JUICE
//   S.burst(pos, { count, colors, speed, up, size, life })   3D confetti/particle burst (instanced)
//   S.bump(px = 3)          screen bump (off with reduced motion)
//   S.hitPause(ms = 90)     freeze game motion for a beat (render keeps going)
//   S.shout(text, pos?, { color, size })   a big Fredoka word that pops and floats (DOM, ≤ 1 s)
//
// DOM ON TOP OF 3D (every word is DOM, never canvas text)
//   S.pin(content, target, { cls, anchor, offset:[dx,dy], html }) → { el, set(text|html), show(on), remove() }
//     target: an Object3D, a Vector3, [x,y,z] or a function returning a Vector3. anchor: center|top|bottom|left|right.
//     Ready-made classes: s25-pill, s25-pill--big, s25-pill--ink, s25-key (keycap), s25-digit, s25-bubble
//   S.keycap(name) → the glyph text for a key name ('right' → '→', 'space' → 'SPACE'); S.keyFace(name) → keycap HTML
//     (a vector arrow or the board word). Text arrows put into a .s25-key or rail glyph become vector icons by themselves.
//   SAY IT ONCE (kit rules): a pin or card kicker/title that repeats the game's name (the host title bar) is hidden;
//     a card shows ONE button (its primary key; other keys still work); F / G are icon keycaps (bulb, dots).
//   S.card({ kicker, title, lines, stars:[n, max], body, keys:[{ key, label, primary }] }) → Promise<keyName>
//     a brand card (soft white panel, ribbon kicker, one lime GO button). S.cardOpen is true while one is up;
//     S.closeCard(key) closes it from code (tests, win()).
//     Cards keep three playtest rules by themselves: a card ignores keys for 600 ms × timeScale after it appears
//     (so a mashed pad never closes it unread); a card asked for right after another one closed waits a short
//     visible beat (S.cardOpen is already true meanwhile, S.closeCard still works); never two cards back to back.
//   S.settled(ms = 900) → true when no key went down for `ms` × timeScale of game time (end free play only then:
//     `if (timeUp && !busy && S.settled()) endToy()`), S.idle → seconds since the last key press
//   S.notYet(key, { right, line, pos, shout }) → a wrong press in a guided step still answers: a boing, the pressed
//     rail button wobbles, the right one (key name or list) flashes and glows; `line` goes to opts.say(line) if the
//     game passed one. Returns how many not-yets so far (S.notYet.reset() starts over, e.g. on a new step).
//   S.hud.set(id, value), S.hud.flash(id), S.hud.mark(id, on)   the counter pills on the top strip
//   S.rail.glow(key, on), S.rail.flash(key)   tool buttons light up with their keys by themselves
//
// EASIER CONTROLS (kit.settings, README): the rail is the one-switch scan rail (a lit ring walks down the buttons;
// SPACE / CLICK picks), a latched hold button shows HELD, a stage card stops latching and lets latched keys go.
//   S.strip.flash(key)      flash a transport keycap
//
// RULES IT KEEPS: inputs only via kit.keys (rail buttons call kit.keys.press); pixel ratio ≤ 1 on LOW,
// ≤ 1.5 on HIGH; LOW renders at ~30 fps and halves particles; a slow machine drops to LOW by itself;
// reduced motion = no sway, bump, flying confetti or big squash (colors and sound stay).

import * as THREE from 'three';
import { drawTo as drawCast } from '../../shared/cast.js';

const KEYCAP = { up: '↑', down: '↓', left: '←', right: '→', space: 'SPACE', click: 'CLICK', w: 'W', a: 'A', s: 'S', d: 'D', f: 'F', g: 'G' };
const INK = '#1f1a2e';
const FONT = "'Fredoka','Nunito','Varela Round',system-ui,sans-serif";
const FONT_URL = new URL('../../fonts/Fredoka-var.woff2', import.meta.url).href;

// ── vector key icons (40 × 40, currentColor; WORLD-DESIGN §1A.4): never a text glyph as an icon ──
const ARROW_PATH = 'M20 5.5L34 20.5H25.5V33a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 14.5 33V20.5H6z';
const ROT = { up: 0, right: 90, down: 180, left: 270 };
const GLYPH_DIR = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };
const ICONS = {
  bulb: '<path d="M20 4.5a11 11 0 0 0-6.6 19.8c1.3 1 2.1 2.4 2.1 4V29h9v-.7c0-1.6.8-3 2.1-4A11 11 0 0 0 20 4.5z"/><rect x="15.5" y="31" width="9" height="3.6" rx="1.8"/><rect x="17.2" y="35.6" width="5.6" height="2.6" rx="1.3"/>',
  dots: '<circle cx="9.5" cy="20" r="4.2"/><circle cx="20" cy="20" r="4.2"/><circle cx="30.5" cy="20" r="4.2"/>',
  star: '<path d="M20 4l4.8 10 10.9 1.3-8 7.5 2.1 10.8L20 28.3l-9.8 5.3 2.1-10.8-8-7.5L15.2 14z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>',
};
/** SVG markup for a key arrow (dir: up|down|left|right). */
export function arrowSvg(dir, cls = 's25-ico') {
  return `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="${ARROW_PATH}" transform="rotate(${ROT[dir] || 0} 20 20)" fill="currentColor" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
export const iconSvg = (name, cls = 's25-ico') => `<svg class="${cls}" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">${ICONS[name] || ''}</svg>`;
/** The inner HTML of a keycap: a vector arrow, or the word printed on the board (SPACE, CLICK, W …). */
export function keyFace(name) {
  const dir = ROT[name] != null ? name : GLYPH_DIR[name];
  if (dir) return arrowSvg(dir);
  const t = String(KEYCAP[name] || name).replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
  return t;
}
/** Upgrade text arrows ('→') inside keycaps / rail glyphs to the vector icons (game code may still set text). */
function upgradeKeys(rootEl) {
  const list = rootEl.matches && rootEl.matches('.s25-key,.s25-tool__glyph') ? [rootEl] : [];
  if (rootEl.querySelectorAll) list.push(...rootEl.querySelectorAll('.s25-key,.s25-tool__glyph'));
  for (const el of list) {
    if (el.firstElementChild) continue;
    const t = el.textContent.trim();
    const dir = GLYPH_DIR[t];
    if (dir) { el.innerHTML = arrowSvg(dir); el.classList.add('is-icon'); el.classList.remove('is-word'); }
    else { el.classList.remove('is-icon'); el.classList.toggle('is-word', t.length > 2); }
  }
}

// One family (Fredoka), soft plush-toy surfaces (no ink outlines, no hard offset shadows), vector key icons.
const CSS = `
@font-face{font-family:'Fredoka';src:url(${FONT_URL}) format('woff2');font-weight:300 700;font-display:swap}
.s25{position:absolute;inset:0;display:flex;gap:12px;padding:10px 10px 12px 14px;box-sizing:border-box;background:#14121c;
  background-image:radial-gradient(circle at 20% 10%,rgba(232,17,45,.18),transparent 45%),radial-gradient(circle at 90% 90%,rgba(46,230,230,.12),transparent 40%);
  font-family:${FONT};font-weight:500;color:${INK};user-select:none;-webkit-user-select:none}
.s25 *{box-sizing:border-box}
.s25 .s25-ico{display:block;width:1.3em;height:1.3em;overflow:visible}
/* rail: one style, plush candy buttons; a white keycap (vector icon or board word) + one Fredoka word */
.s25-rail{flex:none;order:2;width:92px;display:flex;flex-direction:column;gap:10px;justify-content:center;padding:4px 0}
.s25-tool{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;appearance:none;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;
  width:92px;min-height:64px;flex:1 1 0;max-height:96px;padding:8px 4px 9px;border:0;border-radius:20px;cursor:pointer;font-family:${FONT};
  background:var(--c,#2ee6e6);color:#fff;
  box-shadow:0 5px 0 color-mix(in srgb,var(--c,#2ee6e6) 58%,#1f1a2e),0 10px 18px rgba(11,18,64,.4),inset 0 2px 0 rgba(255,255,255,.4),inset 0 -5px 0 rgba(0,0,0,.1);
  transition:transform .08s,box-shadow .08s,filter .15s}
.s25-tool:focus-visible{outline:3px solid #ffcf33;outline-offset:3px}
.s25-tool__glyph{display:grid;place-items:center;min-width:40px;height:32px;padding:0 7px;border-radius:10px;background:#fff;color:${INK};
  font-weight:600;font-size:20px;line-height:1;box-shadow:0 3px 0 rgba(31,26,46,.22)}
.s25-tool__glyph.is-word{font-size:13px;letter-spacing:.02em;padding:0 8px}
.s25-tool__glyph .s25-ico{width:22px;height:22px}
.s25-tool__label{font-weight:600;font-size:17px;line-height:1.05;letter-spacing:.01em;color:#fff;white-space:nowrap;text-shadow:0 1.5px 0 rgba(31,26,46,.35)}
.s25-tool.is-light .s25-tool__label{color:${INK};text-shadow:none}
.s25-tool.is-lit{transform:translateY(4px);box-shadow:0 1px 0 color-mix(in srgb,var(--c,#2ee6e6) 58%,#1f1a2e),0 0 0 4px #fff,0 0 22px 4px var(--c)}
.s25-tool.is-lit .s25-tool__glyph{background:#ffdd17}
.s25-tool.is-glow{animation:s25-glow 1s ease-in-out infinite}
.s25-tool.is-off{filter:grayscale(.85) brightness(.6)}
.s25-tool.is-nope{animation:s25-nope .42s ease-out}
.s25[data-motion=reduced] .s25-tool.is-nope{animation:none;outline:4px dashed #fff;outline-offset:2px}
@keyframes s25-nope{20%{transform:translateX(-7px) rotate(-4deg)}45%{transform:translateX(6px) rotate(3deg)}70%{transform:translateX(-3px)}100%{transform:none}}
.s25-tool.is-right{animation:s25-glow .5s ease-in-out 3;box-shadow:0 5px 0 color-mix(in srgb,var(--c,#2ee6e6) 58%,#1f1a2e),0 0 0 5px #fff,0 0 26px 8px var(--c)}
.s25-tool.is-scan{z-index:2;outline:5px solid #ffcf33;outline-offset:4px;box-shadow:0 5px 0 color-mix(in srgb,var(--c,#2ee6e6) 58%,#1f1a2e),0 0 30px 10px var(--c)}
.s25-tool.is-scan::after{content:'SPACE';position:absolute;left:calc(100% + 14px);top:50%;transform:translateY(-50%);padding:5px 12px;border-radius:12px;
  background:#fff;color:${INK};box-shadow:0 4px 0 #c9cede,0 6px 12px rgba(11,18,64,.3);font-family:${FONT};font-weight:600;font-size:14px;white-space:nowrap;pointer-events:none}
.s25-tool.is-latched{background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.28) 0 8px,transparent 8px 16px)}
.s25-tool.is-latched::before{content:'HELD';position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:2px 9px;border-radius:999px;
  background:#fff;color:${INK};box-shadow:0 3px 8px rgba(11,18,64,.3);font-family:${FONT};font-weight:600;font-size:12px;line-height:1.1;pointer-events:none}
.s25-rail.is-scanning .s25-tool:not(.is-scan){filter:saturate(.55) brightness(.82)}
.s25-rail.is-scanning .s25-tool.is-off{filter:grayscale(.85) brightness(.6)}
.s25-nudge{position:absolute;z-index:7;appearance:none;border:0;padding:0;background:none;cursor:pointer;display:flex;align-items:center;gap:6px;pointer-events:auto;-webkit-tap-highlight-color:transparent}
.s25-nudge[hidden]{display:none}
.s25-nudge--d{flex-direction:column}
.s25-nudge .s25-nudge__cap{height:46px;min-width:52px;padding:0 14px;font-size:18px;border-radius:13px;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.35);animation:s25-npress 1.1s ease-in-out infinite}
.s25-nudge .s25-nudge__cap .s25-ico{width:26px;height:26px}
.s25-nudge__tip{width:0;height:0;border:11px solid transparent;border-left:14px solid #fff;filter:drop-shadow(0 3px 0 rgba(31,26,46,.25));animation:s25-ntip 1.1s ease-in-out infinite}
.s25-nudge--d .s25-nudge__tip{border:11px solid transparent;border-top:14px solid #fff;animation-name:s25-ntipd}
@keyframes s25-npress{0%,55%,100%{transform:none;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.35)}20%,40%{transform:translateY(5px);background:#ffdd17;box-shadow:0 0 0 #c9cede,0 3px 6px rgba(11,18,64,.3)}}
@keyframes s25-ntip{50%{transform:translateX(5px)}}
@keyframes s25-ntipd{50%{transform:translateY(5px)}}
.s25[data-motion=reduced] .s25-nudge__cap,.s25[data-motion=reduced] .s25-nudge__tip{animation:none}
@media (prefers-reduced-motion:reduce){.s25-nudge__cap,.s25-nudge__tip{animation:none}}
@keyframes s25-glow{50%{box-shadow:0 5px 0 color-mix(in srgb,var(--c,#2ee6e6) 58%,#1f1a2e),0 0 0 5px #fff,0 0 26px 8px var(--c)}}
.s25-frame{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;border-radius:34px;padding:0 14px 14px;
  background:var(--frame,#e8112d);box-shadow:inset 0 -8px 0 rgba(0,0,0,.18),inset 0 6px 0 rgba(255,255,255,.28),0 8px 0 var(--frame-dark,#7d0718),0 18px 40px -10px #000}
.s25-strip{flex:none;display:flex;align-items:center;gap:10px;height:56px;padding:0 4px}
.s25-hud{display:flex;gap:10px;align-items:center;min-width:0}
/* HUD counters: soft white pills, Fredoka 600 (t-count) */
.s25-count{display:flex;align-items:center;gap:8px;padding:5px 16px 5px 14px;border-radius:999px;background:#fff;color:${INK};
  box-shadow:0 5px 14px rgba(11,18,64,.3),inset 0 -3px 0 rgba(31,26,46,.08);font-family:${FONT};white-space:nowrap;transition:transform .15s}
.s25-count__l{font-weight:600;font-size:15px;letter-spacing:.03em;color:#6b6684}
.s25-count__l:empty{display:none}
.s25-count__v{font-weight:600;font-size:24px;line-height:1;color:${INK};font-variant-numeric:tabular-nums}
.s25-count.is-flash{animation:s25-pop .35s ease-out}
.s25-count.is-mark{background:#fff4c2;box-shadow:0 0 0 3px #ffcf33,0 5px 14px rgba(11,18,64,.3)}
.s25-grow{flex:1}
/* transport (F / G): icon-only keycaps, the overworld's hw-key */
.s25-transport{display:flex;gap:10px;align-items:center}
.s25-tkey{appearance:none;border:0;display:grid;place-items:center;min-width:40px;height:40px;padding:0 8px;border-radius:12px;background:#fff;color:${INK};cursor:pointer;
  font-family:${FONT};font-weight:600;font-size:15px;line-height:1;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3);transition:transform .08s,box-shadow .08s,background .12s}
.s25-tkey .s25-ico{width:24px;height:24px}
.s25-tkey:focus-visible{outline:3px solid #ffcf33;outline-offset:3px}
.s25-tkey.is-flash,.s25-tkey:active{background:#ffdd17;transform:translateY(4px);box-shadow:0 1px 0 #c9cede,0 3px 8px rgba(11,18,64,.3)}
.s25-view{position:relative;flex:1;min-height:0;border-radius:22px;overflow:hidden;background:#9fe7ff;
  box-shadow:inset 0 0 0 4px rgba(0,0,0,.35),0 0 0 3px var(--frame-dark,#7d0718)}
.s25-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.s25-pins,.s25-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.s25-view::after{content:'';position:absolute;inset:0;border-radius:22px;box-shadow:inset 0 0 0 4px rgba(31,26,46,.9),inset 0 14px 30px -10px rgba(0,0,0,.5);pointer-events:none}
.s25-pin{position:absolute;left:0;top:0;will-change:transform;white-space:nowrap}
.s25-pin.is-dup{display:none!important}
.s25-pill{display:inline-flex;align-items:center;gap:8px;padding:5px 16px 6px;border-radius:999px;background:#fff;color:${INK};
  box-shadow:0 5px 14px rgba(11,18,64,.3),inset 0 -3px 0 rgba(31,26,46,.08);font-family:${FONT};font-weight:600;font-size:21px;letter-spacing:.01em;line-height:1.1}
.s25-pill--big{font-size:27px;padding:7px 20px 8px}
.s25-pill--ink{background:rgba(31,26,46,.88);color:#fff;box-shadow:0 5px 14px rgba(11,18,64,.35)}
.s25-pill--read{font-weight:600;letter-spacing:0}
/* keycap (§1A.3): white top, grey lip, a vector arrow or the board word */
.s25-key{display:inline-grid;place-items:center;min-width:34px;height:32px;padding:0 8px;border-radius:10px;background:#fff;color:${INK};border:0;
  box-shadow:0 4px 0 #c9cede,0 5px 10px rgba(11,18,64,.22);font-family:${FONT};font-weight:600;font-size:15px;line-height:1;letter-spacing:.02em;vertical-align:middle}
.s25-key .s25-ico{width:1.35em;height:1.35em}
.s25-digit{display:grid;place-items:center;width:78px;height:92px;border-radius:18px;background:#2a2340;color:#5a5275;
  font-family:${FONT};font-weight:700;font-size:64px;line-height:1;box-shadow:inset 0 -6px 0 rgba(0,0,0,.35),0 6px 16px rgba(11,18,64,.4);transition:color .2s,background .2s}
.s25-digit.is-lit{color:#ffcf33;background:#3a1f4f;text-shadow:0 0 18px rgba(255,207,51,.8)}
.s25-bubble{position:relative;max-width:340px;white-space:normal;padding:12px 18px 13px;border-radius:22px;background:#fff;color:${INK};
  box-shadow:0 10px 28px rgba(11,18,64,.35),inset 0 2px 0 rgba(255,255,255,.9),inset 0 -4px 0 rgba(31,26,46,.08);font-family:${FONT};font-weight:500;font-size:23px;line-height:1.3}
.s25-bubble b{color:#c40e26;font-weight:700}
.s25-bubble__who{position:absolute;top:-15px;left:14px;padding:2px 12px 3px;border-radius:999px;background:#2ee6e6;color:${INK};box-shadow:0 3px 8px rgba(11,18,64,.3);
  font-family:${FONT};font-weight:600;font-size:15px;letter-spacing:.03em}
.s25-bubble.is-new{animation:s25-pop .3s ease-out}
/* shouts: the soft "logo" text style (§1A.2) */
.s25-shout{position:absolute;left:0;top:0;font-family:${FONT};font-weight:700;font-size:var(--sz,52px);color:var(--col,#ffcf33);white-space:nowrap;
  -webkit-text-stroke:7px var(--shout-ink,#1f1a2e);paint-order:stroke fill;animation:s25-shout 1s ease-out forwards;
  text-shadow:0 4px 0 rgba(31,26,46,.45),0 10px 22px rgba(11,18,64,.4)}
.s25-shout--pill{padding:4px 24px 8px;border-radius:999px;background:#fff;-webkit-text-stroke:0;color:var(--col,#ff5fa2);text-shadow:none;
  box-shadow:0 10px 28px rgba(11,18,64,.4),inset 0 -4px 0 rgba(31,26,46,.08)}
.mmk.s25-on .mmk-toast{top:78px;z-index:5;color:${INK};background:#fff;border:0;border-radius:999px;padding:8px 22px;box-shadow:0 6px 18px rgba(11,18,64,.35);
  font-family:${FONT};font-weight:600;font-size:22px}
.mmk.s25-on .mmk-body:has(.mmk-hintbox:not([hidden])) .mmk-toast{left:138px;transform:none;max-width:calc(100% - min(360px,46%) - 200px);white-space:normal;font-size:19px}
.mmk.s25-on .mmk-hintbox{top:80px;right:42px;z-index:5;width:min(360px,46%);padding:12px 16px 4px;background:#fff;color:${INK};border:0;border-radius:22px;
  box-shadow:0 10px 28px rgba(11,18,64,.35),inset 0 -4px 0 rgba(31,26,46,.08);font-family:${FONT};font-weight:500;font-size:20px;line-height:1.35}
.mmk.s25-on .mmk-hintbox__kicker{display:inline-block;padding:3px 12px;border-radius:999px;background:#8ec640;color:#fff;font-family:${FONT};font-weight:600;font-size:14px;letter-spacing:.03em}
.mmk.s25-on.s25-hasF .mmk-iconbtn--hint{display:none}
@keyframes s25-shout{0%{transform:translate(-50%,-50%) scale(.3) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.15) rotate(3deg);opacity:1}
  35%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}80%{opacity:1}100%{transform:translate(-50%,-110%) scale(1) rotate(0);opacity:0}}
.s25[data-motion=reduced] .s25-shout{animation:s25-fade 1s ease-out forwards;transform:translate(-50%,-50%)}
@keyframes s25-fade{0%,80%{opacity:1}100%{opacity:0}}
@keyframes s25-pop{0%{transform:scale(.85)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
/* cards: the soft white panel (§1A.3), a ribbon kicker, one primary button */
.s25-cardwrap{position:absolute;inset:0;display:grid;place-items:center;padding:18px;background:rgba(11,18,64,.42)}
.s25-card{position:relative;width:min(620px,92%);padding:34px 34px 26px;border-radius:26px;background:#fff;color:${INK};text-align:center;font-family:${FONT};
  box-shadow:0 14px 36px rgba(11,18,64,.45),inset 0 2px 0 rgba(255,255,255,.9),inset 0 -5px 0 rgba(31,26,46,.07);animation:s25-cardin .35s cubic-bezier(.3,1.5,.6,1) both}
.s25[data-motion=reduced] .s25-card{animation:none}
@keyframes s25-cardin{0%{transform:translateY(30px) scale(.8);opacity:0}100%{transform:none;opacity:1}}
.s25-card__kicker{position:absolute;top:-20px;left:24px;padding:6px 22px 8px 18px;background:#e8112d;color:#fff;border:0;border-radius:4px;
  clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,4% 50%);transform:rotate(-3deg);font-family:${FONT};font-weight:600;font-size:19px;letter-spacing:.02em;
  box-shadow:inset 0 -3px 0 rgba(0,0,0,.15);filter:drop-shadow(0 4px 6px rgba(11,18,64,.3))}
.s25-card__title{margin:4px 0 8px;background:none;-webkit-text-fill-color:currentColor;font-family:${FONT};font-weight:700;font-size:38px;line-height:1.1;color:#e8112d}
.s25-card__lines p{margin:6px 0;font-family:${FONT};font-weight:500;font-size:23px;line-height:1.35}
.s25-card__lines p.is-small{font-size:20px;color:#5f5a73}
.s25-card__stars{display:flex;justify-content:center;gap:8px;margin:6px 0 8px;line-height:1}
.s25-card__stars span{display:inline-block;width:50px;height:50px;color:#e3e5ee}
.s25-card__stars span .s25-ico{width:100%;height:100%}
.s25-card__stars .on{color:#ffdd17;filter:drop-shadow(0 2px 0 #b07a00);animation:s25-pop .5s ease-out both}
.s25-card__keys{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:18px}
.s25-go{appearance:none;display:inline-flex;align-items:center;gap:12px;padding:8px 22px 8px 8px;border:0;border-radius:18px;cursor:pointer;
  background:#fff;color:${INK};box-shadow:0 6px 0 #c9cede,0 10px 18px rgba(11,18,64,.3);font-family:${FONT};font-weight:700;font-size:26px}
.s25-go .s25-key{height:38px;min-width:44px;font-size:15px;box-shadow:0 4px 0 #c9cede}
.s25-go--primary{background:linear-gradient(#8ec640,#6fae2a);color:#fff;-webkit-text-stroke:2px #3f6e12;paint-order:stroke fill;
  box-shadow:0 6px 0 #4f8a1a,0 10px 18px rgba(11,18,64,.3);animation:s25-breathe 1.4s ease-in-out infinite}
.s25-go--primary .s25-key{-webkit-text-stroke:0}
.s25[data-motion=reduced] .s25-go--primary{animation:none}
@keyframes s25-breathe{50%{transform:translateY(-3px)}}
/* the host title bar inside a stage game: Fredoka, soft keycap buttons (the overworld's host bar) */
.mmk.s25-on .mmk-hud{background:var(--s25-bar,#e8112d);border-bottom:0;box-shadow:inset 0 -4px 0 rgba(0,0,0,.14);min-height:58px;font-family:${FONT}}
.mmk.s25-on .mmk-hud__title{font-family:${FONT};font-weight:700;color:#fff;font-size:25px;letter-spacing:.01em;-webkit-text-stroke:4px rgba(31,26,46,.35);paint-order:stroke fill;text-shadow:0 3px 8px rgba(11,18,64,.3)}
.mmk.s25-on .mmk-hud .mmk-hud__label{color:rgba(255,255,255,.85);font-family:${FONT};font-weight:600;font-size:15px;letter-spacing:.03em}
.mmk.s25-on .mmk-pip{background:rgba(255,255,255,.28);border:0;color:#fff;font-family:${FONT};font-weight:600;font-size:15px;width:30px;height:30px}
.mmk.s25-on .mmk-pip.is-done{background:#8ec640;color:#fff}
.mmk.s25-on .mmk-pip.is-current{background:#fff;color:${INK};box-shadow:0 3px 0 #c9cede}
.mmk.s25-on .mmk-hud__num{font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-iconbtn{background:#fff;color:${INK};border:0;border-radius:12px;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3);font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-iconbtn[aria-pressed='true']{background:#ffdd17}
.mmk.s25-on .mmk-caption{font-family:${FONT};font-weight:500;font-size:20px;background:rgba(31,26,46,.86);color:#fff;border:0;border-radius:999px;padding:7px 20px;bottom:24px;box-shadow:0 6px 18px rgba(11,18,64,.35)}
.mmk.s25-on .mmk-cards{background:rgba(11,18,64,.45)}
.mmk.s25-on .mmk-card{background:#fff;color:${INK};border:0;border-radius:26px;box-shadow:0 14px 36px rgba(11,18,64,.45);font-family:${FONT}}
.mmk.s25-on .mmk-card__kicker{display:inline-block;padding:4px 16px;background:#e8112d;color:#fff;border:0;border-radius:999px;transform:rotate(-3deg);font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-card__title{font-family:${FONT};font-weight:700;color:#e8112d;font-size:36px;text-shadow:none}
.mmk.s25-on .mmk-card__lines p{font-family:${FONT};font-weight:500;font-size:22px;color:${INK}}
.mmk.s25-on .mmk-card__score .mmk-hud__num{color:${INK};font-family:${FONT};font-weight:700}.mmk.s25-on .mmk-card__score .mmk-hud__label{color:#5f5a73}
.mmk.s25-on .mmk-prompt{font-family:${FONT};font-weight:600;color:${INK}}
.mmk.s25-on .mmk-card .star{color:#e3e5ee}.mmk.s25-on .mmk-card .star.is-on{color:#ffdd17}
.mmk.s25-on .mmk-veil{background:rgba(11,18,64,.45)}
.mmk.s25-on .mmk-veil__box{background:#fff;color:${INK};border:0;border-radius:26px;box-shadow:0 14px 36px rgba(11,18,64,.45);font-family:${FONT}}
.mmk.s25-on .mmk-veil__title{font-family:${FONT};font-weight:700;color:#e8112d;text-shadow:none;text-transform:none;font-size:34px}
.mmk.s25-on .mmk-menu__kicker{display:inline-block;padding:3px 14px;margin-bottom:6px;color:#fff;background:#e8112d;border:0;border-radius:999px;transform:rotate(-3deg);font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-menu__item{color:${INK};background:#fff;border:0;border-radius:16px;box-shadow:0 4px 0 #dfe1ea,0 6px 14px rgba(11,18,64,.15);font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-menu__item.is-sel{outline:0;background:#fff4c2;box-shadow:inset 0 0 0 3px #ffcf33,0 4px 0 #e8d48a}
.mmk.s25-on .mmk-menu__val{color:#5f5a73;background:#eef0f6;border:0;border-radius:999px;font-family:${FONT};font-weight:600}
.mmk.s25-on .mmk-menu__val.is-on{color:#fff;background:#8ec640}
.mmk.s25-on .mmk-menu__help{color:#5f5a73;font-family:${FONT};font-weight:500}
.mmk.s25-on .mmk-menu__keys{color:${INK};font-family:${FONT}}
.mmk.s25-on .keycap{font-family:${FONT};font-weight:600;border:0;border-radius:10px;background:#fff;color:${INK};box-shadow:0 4px 0 #c9cede}
/* phones: the rail buttons ARE the touch keys (say it once), so the separate key strip goes; the game fills the screen */
.mmk.s25-on .mmk-touch{display:none!important}
.mmk.s25-on .mmk-iconbtn--keys{display:none}
.s25{padding-left:max(14px,env(safe-area-inset-left));padding-right:max(10px,env(safe-area-inset-right));padding-bottom:max(12px,env(safe-area-inset-bottom))}
.s25-splash{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:6;pointer-events:none;text-align:center;font-family:${FONT};width:max-content;max-width:88%;
  animation:s25-splin .45s cubic-bezier(.3,1.6,.6,1) both}
.s25-splash.is-out{animation:s25-splout .35s ease-in both}
.s25-splash__title{font-weight:700;font-size:64px;line-height:1.05;color:#fff;-webkit-text-stroke:9px ${INK};paint-order:stroke fill;text-shadow:0 7px 0 ${INK},0 12px 26px rgba(11,18,64,.45)}
.s25-splash__line{margin-top:10px;display:inline-block;font-weight:600;font-size:24px;color:${INK};background:#fff;border-radius:999px;padding:6px 20px;box-shadow:0 5px 0 rgba(31,26,46,.25)}
.s25-splash__kick{display:inline-block;margin-bottom:6px;padding:4px 14px;border-radius:6px;background:#e8112d;color:#fff;font-weight:700;font-size:16px;letter-spacing:.06em;box-shadow:0 3px 0 rgba(31,26,46,.3)}
.s25-splash__line.is-small{font-size:18px;font-weight:500;color:#5f5a73;margin-top:6px}
.s25-splash__chips{margin-top:12px;display:flex;justify-content:center;gap:10px;pointer-events:auto}
.s25-splash__chip{appearance:none;border:0;cursor:pointer;display:inline-flex;align-items:center;gap:8px;padding:6px 14px 6px 6px;border-radius:14px;background:#fff;color:${INK};
  font-family:${FONT};font-weight:600;font-size:18px;box-shadow:0 4px 0 #c9cede,0 8px 14px rgba(11,18,64,.3)}
.s25-splash__stars{display:flex;justify-content:center;gap:6px;margin-bottom:4px}
.s25-splash__stars span{width:58px;height:58px;color:rgba(255,255,255,.55);filter:drop-shadow(0 3px 0 ${INK})}
.s25-splash__stars span .s25-ico{width:100%;height:100%}
.s25-splash__stars .on{color:#ffdd17;animation:s25-pop .5s ease-out both}
.s25[data-motion=reduced] .s25-splash,.s25[data-motion=reduced] .s25-splash.is-out{animation:none}
@keyframes s25-splin{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}100%{transform:translate(-50%,-50%);opacity:1}}
@keyframes s25-splout{100%{transform:translate(-50%,-90%) scale(.9);opacity:0}}
/* One window: no title bar and no frame round the scene; the counter and buttons float on the scene's top edge */
.mmk.s25-on.s25-onebar .mmk-hud{display:none}
.s25-onebar .s25{padding-top:max(10px,env(safe-area-inset-top))}
.s25-frame{background:none!important;box-shadow:none!important;padding:0!important;border-radius:0!important}
.s25-frame::before{display:none!important}
.s25-strip{position:absolute!important;top:10px;left:12px;right:12px;z-index:7;height:auto!important;pointer-events:none}
.s25-strip>*:not(.s25-grow){pointer-events:auto}
.s25-strip .mmk-hud__btns{display:flex;gap:8px;align-items:center;flex:none}
.s25-strip .mmk-hud__level{display:inline-flex;align-items:center;gap:5px;padding:5px 7px;border-radius:999px;background:#fff;box-shadow:0 4px 0 #c9cede;flex:none}
.s25-strip .mmk-hud__level[hidden]{display:none}
.s25-strip .mmk-hud__level .mmk-hud__label{display:none}
.mmk.s25-on .s25-strip .mmk-pip{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#eef1f8;color:#8a90a6;font:600 13px/1 ${FONT};cursor:pointer;box-shadow:none;transition:transform .15s}
.mmk.s25-on .s25-strip .mmk-pip:hover{transform:scale(1.12)}
.mmk.s25-on .s25-strip .mmk-pip.is-done{background:#8ec640;color:#fff}
.mmk.s25-on .s25-strip .mmk-pip.is-current{background:#2ea8ff;color:#fff;cursor:default;transform:none}
.s25-view{border-radius:22px}
.s25-view::after{box-shadow:inset 0 0 0 2px rgba(31,26,46,.6)}
.s25-onebar .s25-splash{top:42%}
@media (max-height:520px),(max-width:600px){
  .s25-onebar .s25{padding-top:max(6px,env(safe-area-inset-top))}
  .s25-strip{top:6px;left:8px;right:8px}
  .s25-view{border-radius:16px}
.s25-splash__kick{font-size:11px;padding:2px 9px}.s25-splash__line.is-small{font-size:11px}.s25-splash__chip{font-size:13px;padding:3px 9px 3px 3px}.s25-splash__title{font-size:34px;-webkit-text-stroke:5px ${INK};text-shadow:0 4px 0 ${INK}}.s25-splash__line{font-size:13px;padding:3px 12px;margin-top:6px}.s25-splash__stars span{width:38px;height:38px}
  .mmk.s25-on .mmk-hud{min-height:44px;padding:3px max(8px,env(safe-area-inset-right)) 3px max(10px,env(safe-area-inset-left));gap:8px}
  .mmk.s25-on .mmk-hud__title{font-size:19px;-webkit-text-stroke:3px rgba(31,26,46,.35)}
  .mmk.s25-on .mmk-iconbtn{width:36px;height:36px;padding:6px;border-radius:10px;box-shadow:0 3px 0 #c9cede}
  .mmk.s25-on .mmk-hud__btns{gap:6px}
  .s25-strip .mmk-hud__btns{display:flex;gap:6px;align-items:center;flex:none}
  .s25-strip .mmk-hud__level{gap:4px;padding:4px 5px}
  .mmk.s25-on .s25-strip .mmk-pip{width:20px;height:20px;font-size:11px}
  .s25-strip .mmk-iconbtn,.s25-strip .arcade-back{width:32px;height:32px;min-width:32px;min-height:32px;padding:5px;border-radius:10px;box-shadow:0 3px 0 #c9cede}
  .s25-strip .arcade-back{font-size:0;padding:0 6px;justify-content:center;gap:0}
  .mmk.s25-on .mmk-hud__label{display:none}
  .mmk.s25-on .mmk-pip{width:22px;height:22px;font-size:12px}
  .s25{gap:6px;padding:5px max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left))}
  .s25-frame{border-radius:20px;padding:0 7px 7px;box-shadow:inset 0 -5px 0 rgba(0,0,0,.18),inset 0 4px 0 rgba(255,255,255,.28),0 4px 0 var(--frame-dark,#7d0718)}
  .s25-strip{height:40px;gap:6px}
  .s25-view{border-radius:14px}
  .s25-count{padding:3px 10px;gap:5px}
  .s25-count__l{font-size:12px}
  .s25-count__v{font-size:18px}
  .s25-tkey{min-width:32px;height:32px;border-radius:10px;box-shadow:0 3px 0 #c9cede}
  .s25-tkey .s25-ico{width:20px;height:20px}
  .s25-rail{width:76px;gap:6px;padding:0}
  .s25-tool{width:76px;min-height:40px;padding:4px 3px 5px;gap:3px;border-radius:14px}
  .s25-tool__glyph{min-width:30px;height:24px;font-size:15px;border-radius:8px}
  .s25-tool__glyph.is-word{font-size:10px;padding:0 5px}
  .s25-tool__label{font-size:13px}
  .s25-pin>*{zoom:.68}
  .s25-cardwrap{padding:8px}
}
/* phone held upright (WCAG 1.3.4: never forced sideways): the scene on top, the rail as big keys below it */
@media (orientation:portrait) and (max-width:600px){
  .s25{flex-direction:column;gap:10px}
  .s25-frame{flex:none}
  .s25:has(.s25-rail .s25-tool) .s25-view{flex:none;aspect-ratio:5/4;max-height:62vh;max-height:62dvh}
  .s25-frame:only-of-type,.s25:not(:has(.s25-rail .s25-tool)) .s25-frame{flex:1}
  .s25-rail{order:2;width:auto;flex:1;flex-direction:row;flex-wrap:wrap;align-content:center;justify-content:center;gap:12px;padding:0 0 6px}
  .s25-strip{position:relative!important;top:auto;left:auto;right:auto;flex-wrap:wrap;row-gap:6px;margin:0 2px 8px}
  .s25-tool{flex:1 1 calc(33.3% - 12px);width:auto;min-height:84px;max-height:120px;height:auto;border-radius:20px;gap:6px}
  .s25-tool__glyph{min-width:40px;height:32px;font-size:20px}
  .s25-tool__glyph.is-word{font-size:13px}
  .s25-tool__label{font-size:17px}
}
.s25{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
`;

let cssUsers = 0;
function ensureCss(doc) {
  if (!doc.querySelector('link[data-s25-brand]') && !Array.from(doc.querySelectorAll('link[rel=stylesheet]')).some((l) => /shared\/brand\.css/.test(l.href))) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = new URL('../../shared/brand.css', import.meta.url).href; link.dataset.s25Brand = '';
    doc.head.appendChild(link);
  }
  cssUsers++;
  if (doc.querySelector('style[data-s25]')) return;
  const st = doc.createElement('style');
  st.dataset.s25 = '';
  st.textContent = CSS;
  doc.head.appendChild(st);
}
function releaseCss(doc) {
  cssUsers = Math.max(0, cssUsers - 1);
  if (!cssUsers) { const st = doc.querySelector('style[data-s25]'); if (st) st.remove(); }
}

/** True for light candy colors (yellow, cyan …): the rail word is ink there, white elsewhere. */
// WCAG relative luminance of a #rrggbb colour (null if it isn't one)
function lum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** A rail label that passes WCAG AA (4.5:1): ink on light colours, white on dark ones, and for the few mid-tones
 *  where neither passes, the button colour darkens just enough for white. → { light, color } */
function labelInk(hex) {
  const L = lum(hex);
  if (L == null) return { light: false, color: hex };
  const inkL = lum(INK);
  if (contrast(L, inkL) >= 4.5) return { light: true, color: hex };
  if (contrast(L, 1) >= 4.5) return { light: false, color: hex };
  const n = parseInt(String(hex).replace('#', ''), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255, out = hex;
  for (let k = 0.97; k > 0.4; k -= 0.03) {
    out = '#' + [r, g, b].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
    if (contrast(lum(out), 1) >= 4.5) break;
  }
  return { light: false, color: out };
}
/** 'Cocoa Count Café' → 'COCOACOUNTCAFE': compare words, not accents, emoji or punctuation. */
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function h(doc, tag, cls, text) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/** A rounded-rectangle extrusion: chunky "pillowy" toy blocks (centered on the origin). */
function roundedBoxGeometry(w, hgt, d, r) {
  const b = Math.min(r, w / 2 - 0.01, hgt / 2 - 0.01, d / 2 - 0.01);
  const iw = w - 2 * b, ih = hgt - 2 * b, cr = Math.min(b * 0.9, iw / 2, ih / 2);
  const s = new THREE.Shape();
  const x0 = -iw / 2, y0 = -ih / 2;
  s.moveTo(x0 + cr, y0);
  s.lineTo(x0 + iw - cr, y0); s.quadraticCurveTo(x0 + iw, y0, x0 + iw, y0 + cr);
  s.lineTo(x0 + iw, y0 + ih - cr); s.quadraticCurveTo(x0 + iw, y0 + ih, x0 + iw - cr, y0 + ih);
  s.lineTo(x0 + cr, y0 + ih); s.quadraticCurveTo(x0, y0 + ih, x0, y0 + ih - cr);
  s.lineTo(x0, y0 + cr); s.quadraticCurveTo(x0, y0, x0 + cr, y0);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -(d - 2 * b) / 2);
  g.computeVertexNormals();
  return g;
}

export function createStage25d(root, kit, opts = {}) {
  if (!root || root.nodeType !== 1) throw new TypeError('createStage25d: root must be an element');
  const doc = root.ownerDocument, win = doc.defaultView;
  ensureCss(doc);
  try { if (doc.fonts && doc.fonts.load) { doc.fonts.load('600 20px Fredoka').catch(() => {}); doc.fonts.load('700 20px Fredoka').catch(() => {}); } } catch (_) { /* no FontFace API */ }
  let reducedMotion = !!kit.reducedMotion;      // live: the pause menu's "Less motion" changes it
  const params = new URLSearchParams(win.location.search);
  let tier = opts.quality === 'low' || opts.quality === 'high' ? opts.quality : (params.get('quality') || 'auto');
  const tierLocked = params.get('quality') === 'low' || params.get('quality') === 'high';   // a tier asked for in the URL stays
  if (tier !== 'low' && tier !== 'high') {
    const cores = (win.navigator && win.navigator.hardwareConcurrency) || 4;
    const mem = (win.navigator && win.navigator.deviceMemory) || 8;
    tier = cores <= 4 || mem <= 4 || kit.lowPower ? 'low' : 'high';
  }
  if (kit.el) kit.el.classList.add('s25-on');

  // ── DOM: shell → rail + bezel frame → strip + view (canvas, pins, fx, cards) ──
  const shell = h(doc, 'div', 's25');
  if (reducedMotion) shell.dataset.motion = 'reduced';
  shell.dataset.tier = tier;
  const rail = h(doc, 'div', 's25-rail');
  const frame = h(doc, 'div', 's25-frame');
  frame.style.setProperty('--frame', opts.frame || '#e8112d');
  if (opts.frameDark) frame.style.setProperty('--frame-dark', opts.frameDark);
  const strip = h(doc, 'div', 's25-strip');
  const hudEl = h(doc, 'div', 's25-hud');
  const transport = h(doc, 'div', 's25-transport');
  strip.append(hudEl, h(doc, 'div', 's25-grow'), transport);
  const view = h(doc, 'div', 's25-view');
  const canvas = h(doc, 'canvas', 's25-canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', opts.label || 'Game');
  const pinsEl = h(doc, 'div', 's25-pins');
  const fxEl = h(doc, 'div', 's25-fx');
  view.append(canvas, pinsEl, fxEl);
  frame.append(strip, view);
  shell.append(rail, frame);
  if (!opts.rail || !opts.rail.length) rail.style.display = 'none';
  root.appendChild(shell);

  const offs = [];
  // Phones: one window. The host title bar goes; its buttons (World, settings, sound, pause) join the frame's own strip.
  {
    const mq = { matches: true };   // one window everywhere (phones in desktop mode report big screens)
    let home = null;
    const oneBar = () => {
      const host = kit.el || root.closest('.mmk');
      const btns = host && host.querySelector('.mmk-hud__btns');
      if (!btns) return;
      if (!home) home = { parent: btns.parentNode, next: btns.nextSibling };
      if (mq.matches) {
        if (btns.parentNode !== strip) strip.appendChild(btns); host.classList.add('s25-onebar');
        // the level dots (kit.hud.level) ride along, next to the counters: where am I, and tap a dot to jump there
        const lvl = host.querySelector('.mmk-hud__level');
        if (lvl && lvl.parentNode !== strip) strip.insertBefore(lvl, hudEl.nextSibling);
      }
      else { if (btns.parentNode === strip) home.parent.insertBefore(btns, home.next); host.classList.remove('s25-onebar'); }
    };
    oneBar(); win.requestAnimationFrame(oneBar);
    const jump = (e) => {
      const pip = e.target && e.target.closest && e.target.closest('.mmk-hud__level .mmk-pip');
      if (!pip || pip.classList.contains('is-current')) return;
      const n = parseInt(pip.textContent, 10);
      const q = new URLSearchParams(win.location.search);
      if (!n || q.get('mode') === 'remix') return;
      e.preventDefault(); e.stopPropagation();
      q.set('level', String(n));
      const url = win.location.pathname + '?' + q.toString();
      if (typeof win.__mmwGo === 'function') win.__mmwGo(url); else win.location.href = url;
    };
    strip.addEventListener('click', jump);
    offs.push(() => strip.removeEventListener('click', jump));
  }
  // Text arrows set by game code ('→' in a .s25-key or a rail glyph) become the vector icons.
  if (typeof win.MutationObserver === 'function') {
    const mo = new win.MutationObserver((recs) => {
      for (const r of recs) {
        const n = r.type === 'characterData' ? r.target.parentElement : r.target;
        if (n && n.nodeType === 1) { upgradeKeys(n); if (n.closest) { const k = n.closest('.s25-key,.s25-tool__glyph'); if (k && k !== n) upgradeKeys(k); } }
      }
    });
    mo.observe(shell, { childList: true, subtree: true, characterData: true });
    offs.push(() => mo.disconnect());
  }
  // The game's name lives in the host title bar only: a pin, card kicker or card title that repeats it is dropped.
  const gameTitle = () => { const t = kit.el && kit.el.querySelector('.mmk-hud__title'); return norm(t && t.textContent); };
  const isTitle = (text) => { const g = gameTitle(); return g.length >= 4 && norm(text) === g; };
  const dropTitle = (text) => (text == null ? text : String(text).split('·').map((x) => x.trim()).filter((x) => x && !isTitle(x)).join(' · '));
  const railBtns = {};
  // A rail button is the key itself: it skips the one-switch scanner (older kits have no pressDirect).
  const press = (key, ms) => (kit.keys.pressDirect ? kit.keys.pressDirect(key, ms) : kit.keys.press(key, ms));
  const railItems = [];
  for (const t of opts.rail || []) {
    const b = h(doc, 'button', 's25-tool');
    b.type = 'button';
    b.dataset.key = t.key;
    const ink = labelInk(t.color || '#2ee6e6');
    b.style.setProperty('--c', ink.color);
    const glyph = t.glyph || KEYCAP[t.key] || t.key;
    const gEl = h(doc, 'span', 's25-tool__glyph' + (String(glyph).length > 2 ? ' is-word' : ''), glyph);
    b.append(gEl, h(doc, 'span', 's25-tool__label', t.label || ''));
    upgradeKeys(gEl);
    if (ink.light) b.classList.add('is-light');
    b.setAttribute('aria-label', `${t.label || ''} (${KEYCAP[t.key] || t.key})`);
    if (t.hold) {
      // Hold buttons: the key stays down while the pointer does (a mouse/touch stand-in for holding a pad).
      const downs = new Set();
      const end = (evt) => { if (downs.delete(evt.pointerId) && !downs.size) kit.keys.release(t.key); };
      b.addEventListener('pointerdown', (evt) => {
        if (evt.pointerType === 'mouse' && evt.button !== 0) return;
        evt.preventDefault();
        try { b.setPointerCapture(evt.pointerId); } catch (_) { /* older browsers */ }
        downs.add(evt.pointerId);
        press(t.key, Infinity);
      });
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
      b.addEventListener('click', (evt) => { if (evt.detail === 0) press(t.key, 90); kit.focus && kit.focus(); });
    } else {
      // touch: fire the moment the finger lands (a game button, not a link); the browser's later click is swallowed
      // the key is down while the finger is, like a real pad (a fast second tap is never lost inside a fixed press time)
      let touchAt = -1e9;
      const fingers = new Set();
      const lift = (evt) => { if (fingers.delete(evt.pointerId) && !fingers.size) { try { kit.keys.release(t.key); } catch (_) { /* gone */ } } };
      b.addEventListener('pointerdown', (evt) => {
        if (evt.pointerType === 'mouse') return;
        evt.preventDefault(); touchAt = win.performance.now();
        try { b.setPointerCapture(evt.pointerId); } catch (_) { /* old */ }
        if (fingers.size) { try { kit.keys.release(t.key); } catch (_) { /* gone */ } }
        fingers.add(evt.pointerId); press(t.key, Infinity);
      });
      b.addEventListener('pointerup', lift); b.addEventListener('pointercancel', lift); b.addEventListener('lostpointercapture', lift);
      b.addEventListener('click', () => { if (win.performance.now() - touchAt < 800) return; press(t.key, 90); kit.focus && kit.focus(); });
    }
    rail.appendChild(b);
    railBtns[t.key] = b;
    railItems.push({ key: t.key, el: b, hold: !!t.hold });
  }
  // ── easier controls (all optional on the kit side, so an older kit still works) ──
  const holdList = railItems.filter((it) => it.hold).map((it) => it.key);
  if (holdList.length && kit.keys.holds) offs.push(kit.keys.holds(holdList));
  if (kit.keys.blockLatch) offs.push(kit.keys.blockLatch(() => !!cardOpen));       // SPACE on a card just closes it
  if (kit.keys.onLatch) offs.push(kit.keys.onLatch((key, on) => { const b = railBtns[key]; if (b) b.classList.toggle('is-latched', !!on); }));
  if (kit.scan && railItems.length) {
    offs.push(kit.scan.use({
      items() {
        let only = typeof opts.scanKeys === 'function' ? opts.scanKeys() : opts.scanKeys;
        if (!Array.isArray(only) || !only.length) only = null;
        return railItems.filter((it) => !only || only.includes(it.key));
      },
      active: () => alive && !cardOpen,
    }));
  }
  if (kit.onSettings) {
    offs.push(kit.onSettings(() => {
      reducedMotion = !!kit.reducedMotion;
      if (reducedMotion) shell.dataset.motion = 'reduced'; else delete shell.dataset.motion;
    }));
  }
  const tkeys = {};
  // F / G: icon-only keycaps (a hint bulb, a menu of dots), the overworld's host-bar look. The word is the tooltip.
  const T_ICON = { f: 'bulb', g: 'dots' };
  for (const t of opts.transport || []) {
    const k = h(doc, 'button', 's25-tkey');
    k.type = 'button';
    const word = t.label ? t.label.charAt(0) + t.label.slice(1).toLowerCase() : (KEYCAP[t.key] || t.key);
    k.setAttribute('aria-label', `${word} (${KEYCAP[t.key] || t.key})`); k.title = `${word} (${KEYCAP[t.key] || t.key})`;
    if (T_ICON[t.key]) k.innerHTML = iconSvg(T_ICON[t.key]); else k.textContent = t.label || KEYCAP[t.key] || t.key;
    k.addEventListener('click', () => { press(t.key, 90); kit.focus && kit.focus(); });
    transport.appendChild(k);
    tkeys[t.key] = k;
  }
  if (tkeys.f && kit.el) kit.el.classList.add('s25-hasF');      // the host bar's "?" is the same hint: say it once
  const counts = {};
  for (const c of opts.hud || []) {
    const box = h(doc, 'div', 's25-count');
    const v = h(doc, 'span', 's25-count__v', c.value == null ? '' : String(c.value));
    box.append(h(doc, 'span', 's25-count__l', c.label || ''), v);
    if (c.hidden || c.value == null) box.hidden = true;
    hudEl.appendChild(box);
    counts[c.id] = { box, v };
  }
  let lastDownT = -99;            // game time of the last key press (S.settled)
  offs.push(kit.keys.any((name, type) => {
    if (type === 'down' && name !== 'g' && name !== 'f') lastDownT = gameT;
    const b = railBtns[name];
    if (b) b.classList.toggle('is-lit', type === 'down');
    if (type === 'down' && tkeys[name]) flashT(name);
  }));
  function flashT(key) {
    const k = tkeys[key]; if (!k) return;
    k.classList.remove('is-flash'); void k.offsetWidth; k.classList.add('is-flash');
    win.setTimeout(() => k.classList.remove('is-flash'), 250);
  }

  // ── three.js ──
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: opts.antialias != null ? !!opts.antialias : tier === 'high', alpha: false, powerPreference: tier === 'low' ? 'low-power' : 'default' });
  // iPhone can take the GPU away (memory pressure, too many 3D pages). A lost context freezes the picture: reload instead.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (alive) win.setTimeout(() => { if (alive) win.location.reload(); }, 400); });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const maxPR = () => (tier === 'low' ? 1 : 1.5);
  renderer.setPixelRatio(Math.min(win.devicePixelRatio || 1, maxPR()));
  const scene = new THREE.Scene();
  const camO = Object.assign({ fov: 24, tilt: 26, target: [0, 4, 0], fit: [28, 14], sway: 0.35 }, opts.camera || {});
  const camera = new THREE.PerspectiveCamera(camO.fov, 16 / 9, 0.5, 400);
  const camTarget = new THREE.Vector3(...camO.target);
  let camDist = 40;

  const sky = opts.sky || ['#6fdcff', '#ffe3f1'];
  {
    const c = doc.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, sky[0]); gr.addColorStop(0.75, sky[1]); gr.addColorStop(1, sky[2] || sky[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
  }
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8c8ff, 1.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-8, 16, 10);
  scene.add(hemi, sun);

  // ── premium look (default for games; an overworld with its own pipeline opts out by passing render/manualCamera):
  // soft PCF shadows from the key light, Neutral tone mapping, and on HIGH an HDR composer
  // (RenderPass → gentle UnrealBloom, threshold above lit white so only glows bloom → Output → SMAA). LOW: none of it.
  const premium = opts.premium !== false && !opts.manualCamera && !opts.render;
  const SUN_DIR = new THREE.Vector3(-8, 16, 10).normalize();
  if (premium) {
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = opts.exposure || 1.12;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.enabled = tier !== 'low';
    sun.castShadow = tier !== 'low';
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
    scene.add(sun.target);
  }
  function aimSun() {
    // the shadow box covers the framed play area (camera fit) around the camera target
    const half = Math.max(10, Math.max(camO.fit[0], camO.fit[1] * 1.6) * 0.62);
    const sc = sun.shadow.camera;
    if (sc.right !== half) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 140; sc.updateProjectionMatrix(); }
    sun.target.position.set(camTarget.x, 0, camTarget.z);
    sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 60);
    sun.target.updateMatrixWorld();
  }
  // Every lit, opaque mesh casts and receives (games build with S.box/S.mat, so this covers them); things marked
  // userData.noCast (ground, far hills, clouds) only receive; Basic/unlit, transparent, points and sprites stay out.
  const shadowSeen = new WeakSet();
  function scanShadows() {
    scene.traverse((o) => {
      if (shadowSeen.has(o)) return;
      shadowSeen.add(o);
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.isMeshBasicMaterial || m.isShadowMaterial || m.isShaderMaterial || m.isRawShaderMaterial) return;
      o.receiveShadow = true;
      if (!m.transparent && !o.userData.noCast) o.castShadow = true;
    });
  }
  let post = null, postMods = null, mainCalls = 0;
  function buildPost() {
    if (post) { try { post.composer.dispose(); } catch (_) { /* gone */ } post = null; }
    if (!premium || !postMods || tier === 'low' || !alive || opts.post === false) return;
    const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, SMAAPass } = postMods;
    const pr = renderer.getPixelRatio();
    const composer = new EffectComposer(renderer);       // HalfFloat targets: HDR into the bloom
    composer.setPixelRatio(pr); composer.setSize(vw, vh);
    const rp = new RenderPass(scene, camera);
    const r0 = rp.render.bind(rp);
    rp.render = (...a) => { const c0 = renderer.info.render.calls; r0(...a); mainCalls = renderer.info.render.calls - c0; };
    composer.addPass(rp);
    const bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(2, vw / 2), Math.max(2, vh / 2)), opts.bloom == null ? 0.42 : opts.bloom, 0.5, 1.08);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new SMAAPass(vw * pr, vh * pr));
    post = { composer, bloom };
  }
  if (premium && opts.post !== false) {
    Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/postprocessing/SMAAPass.js'),
    ]).then((m) => {
      postMods = Object.assign({}, ...m);
      buildPost();
    }).catch(() => { /* no import map on this page: shadows + tone mapping only */ });
  }

  // Toon ramp: three soft steps, bright, so candy colors stay candy.
  const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;

  const owned = new Set();           // every geometry/material/texture we make, for destroy()
  const own = (x) => { owned.add(x); return x; };
  own(ramp); own(scene.background);
  const matCache = new Map();
  function mat(color = '#ffffff', o = {}) {
    const key = `${color}|${o.emissive || ''}|${o.basic ? 1 : 0}|${o.transparent ? 1 : 0}|${o.opacity == null ? 1 : o.opacity}|${o.side || 0}`;
    let m = matCache.get(key);
    if (m) return m;
    const common = { color: new THREE.Color(color), transparent: !!o.transparent, opacity: o.opacity == null ? 1 : o.opacity, side: o.side || THREE.FrontSide };
    m = o.basic ? new THREE.MeshBasicMaterial(common) : new THREE.MeshToonMaterial({ ...common, gradientMap: ramp, emissive: new THREE.Color(o.emissive || '#000000') });
    if (o.transparent) m.depthWrite = false;
    matCache.set(key, own(m));
    return m;
  }
  const geoCache = new Map();
  function cacheGeo(key, make) { let g = geoCache.get(key); if (!g) { g = own(make()); geoCache.set(key, g); } return g; }
  const geo = {
    box: (w, hh, d, r = 0) => cacheGeo(`b${w}|${hh}|${d}|${r}`, () => (r > 0 ? roundedBoxGeometry(w, hh, d, r) : new THREE.BoxGeometry(w, hh, d))),
    sphere: (r, seg = 12) => cacheGeo(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)))),
    cyl: (rt, rb, hh, seg = 16) => cacheGeo(`c${rt}|${rb}|${hh}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, hh, seg)),
    cone: (r, hh, seg = 8) => cacheGeo(`k${r}|${hh}|${seg}`, () => new THREE.ConeGeometry(r, hh, seg)),
    plane: (w, hh) => cacheGeo(`p${w}|${hh}`, () => new THREE.PlaneGeometry(w, hh)),
  };
  function place(obj, o) {
    if (o.at) obj.position.set(o.at[0] || 0, o.at[1] || 0, o.at[2] || 0);
    (o.parent || scene).add(obj);
    return obj;
  }
  const box = (w, hh, d, o = {}) => place(new THREE.Mesh(geo.box(w, hh, d, o.r || 0), o.mat || mat(o.color)), o);
  const cyl = (rt, rb, hh, o = {}) => place(new THREE.Mesh(geo.cyl(rt, rb, hh, o.seg || 16), o.mat || mat(o.color)), o);
  const sphere = (r, o = {}) => { const m = place(new THREE.Mesh(geo.sphere(r, o.seg || 12), o.mat || mat(o.color)), o); if (o.sy) m.scale.y = o.sy; return m; };
  const cone = (r, hh, o = {}) => place(new THREE.Mesh(geo.cone(r, hh, o.seg || 8), o.mat || mat(o.color)), o);
  const group = (o = {}) => place(new THREE.Group(), o);

  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  function instanced(g, m, max, o = {}) {
    const mesh = new THREE.InstancedMesh(g, m, max);
    mesh.frustumCulled = false;
    if (o.colors) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); }
    mesh.count = 0;
    (o.parent || scene).add(mesh);
    return {
      mesh,
      set(i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, color, rx = 0, rz = 0) {
        _p.set(x, y, z); _s.set(sx, sy, sz); _e.set(rx, ry, rz); _q.setFromEuler(_e);
        _m4.compose(_p, _q, _s); mesh.setMatrixAt(i, _m4);
        if (color != null && mesh.instanceColor) { _c.set(color); mesh.setColorAt(i, _c); }
      },
      count(n) { mesh.count = Math.min(max, n); },
      commit() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; },
    };
  }

  // ── soft contact shadows ──
  const blobTex = (() => {
    const c = doc.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(40,20,70,.55)'); gr.addColorStop(0.55, 'rgba(40,20,70,.28)'); gr.addColorStop(1, 'rgba(40,20,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return own(new THREE.CanvasTexture(c));
  })();
  const blobMat = own(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  const blobGeo = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const followers = [];
  function blob(obj, o = {}) {
    const m = new THREE.Mesh(blobGeo, o.opacity != null ? own(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: o.opacity })) : blobMat);
    m.renderOrder = -1;
    const r = o.r || 1;
    scene.add(m);
    followers.push({ m, obj, r, y: o.y || 0.02 });
    return m;
  }
  function blobs(max) {
    const ins = instanced(blobGeo, blobMat, max);
    ins.mesh.renderOrder = -1;
    return { set(i, x, z, r, y = 0.03) { ins.set(i, x, y, z, r * 2, 1, r * 2); }, count: ins.count, commit: ins.commit, mesh: ins.mesh };
  }

  // ── flat textured planes (mats, signs) ──
  function mat2d(w, hh, draw, o = {}) {
    const px = o.px || 64;
    const c = doc.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(hh * px);
    draw(c.getContext('2d'), c.width, c.height);
    const tex = own(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, hh)), own(new THREE.MeshToonMaterial({ map: tex, gradientMap: ramp, transparent: !!o.transparent })));
    if (!o.upright) m.rotation.x = -Math.PI / 2;
    return place(m, o);
  }

  // ── billboard sprites with squash & stretch ──
  const sprites = [];
  function sprite(o = {}) {
    const W = o.w || 256, H = o.h2 || o.w || 256;
    const texFor = new Map();
    const paint = (mood) => {
      let t = texFor.get(mood);
      if (t) return t;
      const c = doc.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      if (o.cast) { if (drawCast(g, o.cast, W / 2, H / 2, Math.min(W, H) * 0.98, mood) === false) { g.fillStyle = '#9a47ff'; g.beginPath(); g.arc(W / 2, H / 2, W * 0.4, 0, 7); g.fill(); } }
      else if (o.draw) o.draw(g, W, H, mood);
      t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
      texFor.set(mood, t);
      return t;
    };
    const m = own(new THREE.SpriteMaterial({ map: paint(o.mood || 'happy'), transparent: true, depthWrite: true, alphaTest: 0.08 }));
    const spr = new THREE.Sprite(m);
    spr.center.set(0.5, o.pivot == null ? 0 : o.pivot);
    const height = o.height || o.h || 3;
    const base = { x: height * (W / H), y: height };
    spr.scale.set(base.x, base.y, 1);
    place(spr, o);
    const rec = {
      obj: spr, base, sq: 0, sv: 0, hopY: 0, look: 0, bob: o.bob == null ? 0.06 : o.bob, t: Math.random() * 6, y0: spr.position.y, mood: o.mood || 'happy',
      setMood(mood) { if (mood && mood !== rec.mood) { rec.mood = mood; m.map = paint(mood); m.needsUpdate = true; } return rec; },
      /** amount > 0 squashes (wide + short), < 0 stretches; it springs back. */
      squash(amount = 0.25) { rec.sv += (reducedMotion ? 0.3 : 1) * amount * 14; return rec; },
      hop(hgt = 0.6, ms = 380) {
        if (reducedMotion) { rec.squash(0.12); return rec; }
        rec.squash(-0.2);
        const st = { k: 0 };
        kit.tween(st, { k: 1 }, ms, 'linear');
        rec.hopping = st; rec.hopH = hgt;
        return rec;
      },
      setBase(y) { rec.y0 = y; spr.position.y = y; return rec; },
      paint,
    };
    sprites.push(rec);
    return rec;
  }
  function stepSprites(dt) {
    for (const r of sprites) {
      // damped spring for squash & stretch
      r.sv += (-90 * r.sq - 9 * r.sv) * dt; r.sq += r.sv * dt;
      const q = Math.max(-0.45, Math.min(0.45, r.sq));
      r.t += dt;
      let y = r.y0 + (reducedMotion ? 0 : Math.sin(r.t * 2.2) * r.bob);
      if (r.hopping) {
        const k = r.hopping.k; y += Math.sin(Math.PI * k) * r.hopH;
        if (k >= 1) { r.hopping = null; r.squash(0.22); }
      }
      r.obj.position.y = y;
      r.obj.scale.set(r.base.x * (1 + q * 0.6), r.base.y * (1 - q), 1);
    }
  }

  // ── particles ──
  const MAXP = tier === 'low' ? 80 : 160;
  const pGeo = own(new THREE.BoxGeometry(0.22, 0.22, 0.06));
  const pMat = own(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const pIns = instanced(pGeo, pMat, MAXP, { colors: true });
  const parts = [];
  const CANDY = ['#ffcf33', '#ff5fa2', '#2ee6e6', '#8ec640', '#9a47ff', '#ff8a1e', '#ffffff', '#e8112d'];
  function burst(pos, o = {}) {
    const p = pos.isVector3 ? pos : new THREE.Vector3(...pos);
    let n = Math.round((o.count || 24) * (tier === 'low' ? 0.5 : 1));
    const cols = o.colors || CANDY;
    const sp = (o.speed || 6) * (reducedMotion ? 0.25 : 1);
    while (n-- > 0) {
      if (parts.length >= MAXP) parts.shift();
      const a = Math.random() * Math.PI * 2, r = Math.random();
      parts.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * sp * r, vy: (o.up || 5) * (0.5 + Math.random()) * (reducedMotion ? 0.3 : 1), vz: Math.sin(a) * sp * r * 0.6 + 1,
        rx: Math.random() * 6, ry: Math.random() * 6, vr: (Math.random() - 0.5) * 16, life: 0, max: (o.life || 0.9) * (0.7 + Math.random() * 0.6),
        s: (o.size || 1) * (0.6 + Math.random() * 0.8), col: cols[(Math.random() * cols.length) | 0] });
    }
  }
  function stepParts(dt) {
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt;
      if (q.life >= q.max) { parts.splice(i, 1); continue; }
      q.vy -= 16 * dt; q.vx *= 1 - 1.5 * dt; q.vz *= 1 - 1.5 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.05) { q.y = 0.05; q.vy *= -0.35; }
      q.rx += q.vr * dt; q.ry += q.vr * 0.7 * dt;
    }
    for (const q of parts) {
      const k = 1 - Math.max(0, (q.life / q.max - 0.7) / 0.3);
      pIns.set(n++, q.x, q.y, q.z, q.s * k, q.s * k, q.s * k, q.ry, q.col, q.rx);
    }
    pIns.count(n);
    if (n || pIns._was) pIns.commit();
    pIns._was = n;
  }

  // ── backdrop: parallax layers ──
  const clouds = [];
  let cloudIns = null;
  function backdrop(o = {}) {
    const groundCol = opts.ground || '#bff3d6';
    const ground = new THREE.Mesh(own(new THREE.CircleGeometry(90, 40).rotateX(-Math.PI / 2)), mat(groundCol));
    ground.userData.noCast = true;
    scene.add(ground);
    // far hills (one instanced draw)
    const hills = o.hills || ['#8ee6b8', '#7fd6f0', '#b6a6ff', '#ffb3d6'];
    const hIns = instanced(geo.sphere(1, 10), mat('#ffffff'), 12, { colors: true });
    for (let i = 0; i < 12; i++) {
      const x = -70 + i * 13 + (i % 2) * 4, s = 9 + ((i * 7) % 5) * 2.2;
      hIns.set(i, x, -s * 0.35, -48 - (i % 3) * 6, s * 1.5, s * 0.55, s * 0.6, 0, hills[i % hills.length]);
    }
    hIns.count(12); hIns.commit(); hIns.mesh.userData.noCast = true;
    // trees (two instanced draws)
    if (o.trees !== false) {
      const spots = o.trees || [[-19, -10], [-23, -16], [20, -12], [25, -18], [-29, -6], [30, -6], [-14, -20], [15, -22]];
      const trunk = instanced(geo.cyl(0.25, 0.32, 1.6, 6), mat('#a0663d'), spots.length);
      const crown = instanced(geo.cone(1.5, 3.4, 7), mat('#ffffff'), spots.length, { colors: true });
      spots.forEach(([x, z], i) => {
        const s = 0.9 + ((i * 37) % 7) / 10;
        trunk.set(i, x, 0.8 * s, z, s); crown.set(i, x, (1.6 + 1.6) * s, z, s, s, s, i * 0.7, ['#3fcf8e', '#2fb57a', '#5ee0a0'][i % 3]);
      });
      trunk.count(spots.length); crown.count(spots.length); trunk.commit(); crown.commit();
    }
    // quarter-pipe ramps (a skate-park mid layer): extruded curve profiles
    for (const r of (o.ramps || [])) {
      const s = new THREE.Shape();
      const H = r.h || 3, D = r.d || 3.2;
      s.moveTo(0, 0); s.lineTo(D, 0); s.lineTo(D, H);
      s.quadraticCurveTo(D * 0.1, H * 0.9, 0, 0);
      const g = own(new THREE.ExtrudeGeometry(s, { depth: r.w || 6, bevelEnabled: false, curveSegments: 6 }));
      g.translate(0, 0, -(r.w || 6) / 2);
      const m = new THREE.Mesh(g, mat(r.color || '#ff8a1e'));
      m.position.set(r.x, 0, r.z);
      m.rotation.y = r.ry || 0;
      scene.add(m);
      const lip = new THREE.Mesh(geo.cyl(0.14, 0.14, r.w || 6, 8), mat('#ffffff'));
      lip.rotation.x = Math.PI / 2; lip.position.set(D, H, 0); m.add(lip);
    }
    // clouds: puffs in one instanced draw, drifting
    const nC = o.clouds == null ? 5 : o.clouds;
    if (nC) {
      cloudIns = instanced(geo.sphere(1, 9), mat('#ffffff'), nC * 3);
      cloudIns.mesh.userData.noCast = true;
      for (let i = 0; i < nC; i++) clouds.push({ x: -40 + i * 19, y: 15 + (i % 3) * 2.5, z: -36 - (i % 2) * 6, s: 1.6 + (i % 3) * 0.5, v: 0.5 + (i % 3) * 0.25 });
      cloudIns.count(nC * 3);
    }
    return ground;
  }
  function stepClouds(dt) {
    if (!cloudIns) return;
    clouds.forEach((c, i) => {
      c.x += c.v * dt * (reducedMotion ? 0.3 : 1);
      if (c.x > 55) c.x = -55;
      cloudIns.set(i * 3, c.x, c.y, c.z, c.s * 1.6, c.s, c.s);
      cloudIns.set(i * 3 + 1, c.x + c.s * 1.5, c.y - 0.3, c.z, c.s * 1.2, c.s * 0.8, c.s);
      cloudIns.set(i * 3 + 2, c.x - c.s * 1.4, c.y - 0.4, c.z, c.s, c.s * 0.7, c.s);
    });
    cloudIns.commit();
  }

  // ── DOM pins ──
  const pins = [];
  const _v = new THREE.Vector3();
  let vw = 1, vh = 1;
  function project(target, out = { x: 0, y: 0, behind: false }) {
    if (typeof target === 'function') _v.copy(target());
    else if (Array.isArray(target)) _v.set(target[0], target[1], target[2]);
    else if (target && target.isObject3D) target.getWorldPosition(_v);
    else if (target && target.isVector3) _v.copy(target);
    else _v.set(0, 0, 0);
    _v.project(camera);
    out.x = (_v.x * 0.5 + 0.5) * vw; out.y = (-_v.y * 0.5 + 0.5) * vh; out.behind = _v.z > 1;
    return out;
  }
  const ANCHOR = { center: '-50%,-50%', top: '-50%,0', bottom: '-50%,-100%', left: '0,-50%', right: '-100%,-50%', 'bottom-right': '-100%,-100%', 'bottom-left': '0,-100%' };
  function pin(content, target, o = {}) {
    const el = h(doc, 'div', 's25-pin');
    const inner = content && content.nodeType === 1 ? content : h(doc, 'div', o.cls || 's25-pill');
    if (!(content && content.nodeType === 1)) { if (o.html) inner.innerHTML = content; else inner.textContent = content == null ? '' : String(content); }
    el.appendChild(inner);
    pinsEl.appendChild(el);
    const dup = () => el.classList.toggle('is-dup', isTitle(inner.textContent));
    const rec = { el, inner, target, o, last: '', shown: true, pt: { x: 0, y: 0 },
      set(v, html) { if (html || o.html) inner.innerHTML = v; else inner.textContent = v == null ? '' : String(v); dup(); return rec; },
      show(on = true) { rec.shown = !!on; el.style.display = on ? '' : 'none'; return rec; },
      remove() { el.remove(); const i = pins.indexOf(rec); if (i >= 0) pins.splice(i, 1); },
      retarget(t) { rec.target = t; return rec; },
    };
    pins.push(rec);
    dup(); upgradeKeys(el);
    placePin(rec);
    return rec;
  }
  function placePin(r) {
    if (!r.shown) return;
    const p = project(r.target, r.pt);
    const off = r.o.offset || [0, 0];
    const tr = `translate(${Math.round(p.x + off[0])}px,${Math.round(p.y + off[1])}px) translate(${ANCHOR[r.o.anchor || 'center']})`;
    if (tr !== r.last) { r.el.style.transform = tr; r.last = tr; }
    r.el.style.visibility = p.behind ? 'hidden' : '';
  }

  function shout(text, pos, o = {}) {
    const el = h(doc, 'div', 's25-shout', text);
    if (o.color) el.style.setProperty('--col', o.color);
    if (o.size) el.style.setProperty('--sz', o.size + 'px');
    const p = pos ? project(pos) : { x: vw / 2, y: vh * 0.4 };
    el.style.left = Math.round(Math.max(120, Math.min(vw - 120, p.x))) + 'px';
    el.style.top = Math.round(Math.max(50, p.y)) + 'px';
    fxEl.appendChild(el);
    win.setTimeout(() => el.remove(), 1050 / Math.max(0.5, kit.speed || 1));
    return el;
  }

  // ── juice: bump + hit-pause ──
  let bumpAmt = 0, hitT = 0;
  function bump(px = 3) { if (!reducedMotion) bumpAmt = Math.max(bumpAmt, px); }
  function hitPause(ms = 90) { hitT = Math.max(hitT, ms / 1000); }

  // ── cards ──
  let cardOpen = null, cardClosedAt = -1e9;
  const tScale = () => Math.max(1, (kit.settings && kit.settings.timeScale) || 1);
  const CARD_GUARD_MS = 600;      // a card ignores keys this long after it appears (× timeScale)
  const CARD_BEAT_MS = 650;       // a card right after another waits this long first: never back to back
  function card(o = {}) {
    if (!o.body && !o.box) return splashCard(o);   // no boxes: a card is a splash over the scene (o.box keeps the old box)
    if (cardOpen) cardOpen.close(null);
    if (kit.keys.unlatch) kit.keys.unlatch();          // a card lets go of latched keys (as it would a real hold)
    const gap = (CARD_BEAT_MS * tScale()) / Math.max(1, kit.speed || 1) - (win.performance.now() - cardClosedAt);
    if (gap > 30 && !o.noBeat) {
      // a visible beat between two cards: the stage shows for a moment, keys still belong to the card (ignored)
      return new Promise((resolve) => {
        let t = 0;
        const pend = { wrap: null, kind: o.kind || 'card', pending: true, close: (key) => { win.clearTimeout(t); if (cardOpen === pend) cardOpen = null; resolve(key); } };
        cardOpen = pend;
        t = win.setTimeout(() => { if (cardOpen !== pend || !alive) return; cardOpen = null; resolve(card({ ...o, noBeat: true })); }, gap);
      });
    }
    return new Promise((resolve) => {
      const wrap = h(doc, 'div', 's25-cardwrap');
      wrap.setAttribute('data-keys-ignore', '');
      const c = h(doc, 'div', 's25-card');
      c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true');
      const kicker = dropTitle(o.kicker);
      if (kicker) c.appendChild(h(doc, 'div', 's25-card__kicker', kicker));
      if (o.title && !isTitle(o.title)) { const t = h(doc, 'div', 's25-card__title', o.title); t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '2'); c.appendChild(t); }
      if (o.stars) {
        const s = h(doc, 'div', 's25-card__stars');
        const [n, max] = o.stars;
        s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} of ${max} stars`);
        for (let k = 1; k <= max; k++) { const st = h(doc, 'span', k <= n ? 'on' : ''); st.innerHTML = iconSvg('star'); st.style.animationDelay = `${k * 0.15}s`; s.appendChild(st); }
        c.appendChild(s);
      }
      if (o.lines && o.lines.length) {
        const L = h(doc, 'div', 's25-card__lines');
        for (const l of o.lines) { if (!l) continue; const p = h(doc, 'p', typeof l === 'object' && l.small ? 'is-small' : '', typeof l === 'object' ? l.text : l); L.appendChild(p); }
        c.appendChild(L);
      }
      if (o.body) c.appendChild(o.body);
      const ks = o.keys || [{ key: 'space', label: 'GO', primary: true }];
      const row = h(doc, 'div', 's25-card__keys');
      const shownAt = win.performance.now();
      const handlers = [];
      let done = false;
      const close = (key) => {
        if (done) return;
        done = true;
        for (const off of handlers) off();
        wrap.remove();
        if (cardOpen && cardOpen.wrap === wrap) cardOpen = null;
        cardClosedAt = win.performance.now();
        if (key) { try { kit.sfx.blip(); } catch (_) { /* muted */ } }
        resolve(key);
      };
      // Say it once: the card shows ONE button (the primary key, else the first). Its other keys still work.
      const shown = ks.find((k) => k.primary) || ks[0];
      for (const k of ks) {
        if (k === shown) {
          const b = h(doc, 'button', 's25-go s25-go--primary');
          b.type = 'button';
          const cap = h(doc, 'span', 's25-key'); cap.innerHTML = keyFace(k.key);
          b.append(cap, k.label || '');
          b.setAttribute('aria-label', `${k.label || ''} (${KEYCAP[k.key] || k.key})`);
          b.addEventListener('click', () => close(k.key));
          row.appendChild(b);
        }
        const keysFor = k.key === 'space' ? ['space', 'click'] : [k.key];
        handlers.push(kit.keys.on(keysFor, () => { if (win.performance.now() - shownAt >= (CARD_GUARD_MS * tScale()) / Math.max(1, kit.speed || 1)) close(k.key); }));
      }
      c.appendChild(row);
      wrap.appendChild(c);
      view.appendChild(wrap);
      // Always fits: shrink the card to the room the view has (phones, short landscape screens, split windows).
      const fit = () => {
        if (done) return;
        c.style.zoom = '';
        const small = view.clientHeight < 520 || view.clientWidth < 600;
        const z = Math.min(small ? 0.62 : 1, (view.clientHeight - 28) / Math.max(1, c.offsetHeight), (view.clientWidth - 28) / Math.max(1, c.offsetWidth));
        if (z < 0.999) c.style.zoom = String(Math.max(0.3, z));
      };
      fit();
      resizeFns.push(fit);
      handlers.push(() => { const i = resizeFns.indexOf(fit); if (i >= 0) resizeFns.splice(i, 1); });
      cardOpen = { wrap, close, kind: o.kind || 'card' };
    });
  }

  // ── splash: the level's name (and stars) over the scene, no box and no button; it goes by itself (SPACE/CLICK skip) ──
  function splash(o = {}) {
    return new Promise((resolve) => {
      const el = h(doc, 'div', 's25-splash');
      el.setAttribute('role', 'status');
      if (o.stars) {
        const st = h(doc, 'div', 's25-splash__stars'); const [n, max] = o.stars;
        st.setAttribute('aria-label', `${n} of ${max} stars`);
        for (let k = 1; k <= max; k++) { const sp = h(doc, 'span', k <= n ? 'on' : ''); sp.innerHTML = iconSvg('star'); sp.style.animationDelay = `${0.2 + k * 0.15}s`; st.appendChild(sp); }
        el.appendChild(st);
      }
      if (o.title) el.appendChild(h(doc, 'div', 's25-splash__title', o.title));
      if (o.line) el.appendChild(h(doc, 'div', 's25-splash__line', o.line));
      view.appendChild(el);
      const ms = ((o.ms || 2200) * tScale()) / Math.max(1, kit.speed || 1);
      let done = false, t = 0;
      const off = kit.keys.on(['space', 'click'], () => end());
      function end() {
        if (done) return; done = true; win.clearTimeout(t); off();
        el.classList.add('is-out');
        win.setTimeout(() => { el.remove(); resolve(); }, 300);
      }
      t = win.setTimeout(end, ms);
    });
  }

  // A card as a splash: kicker, stars, title, up to two lines (and a small one), any other choice as a tappable chip.
  // It goes by itself after a reading time and answers the primary key; SPACE/CLICK skip; a chip's key picks it.
  function splashCard(o = {}) {
    if (cardOpen) cardOpen.close(null);
    if (kit.keys.unlatch) kit.keys.unlatch();
    return new Promise((resolve) => {
      const el = h(doc, 'div', 's25-splash');
      el.setAttribute('role', 'status'); el.setAttribute('data-keys-ignore', '');
      const kicker = dropTitle(o.kicker);
      if (kicker) el.appendChild(h(doc, 'div', 's25-splash__kick', kicker));
      if (o.stars) {
        const st = h(doc, 'div', 's25-splash__stars'); const [n, max] = o.stars;
        st.setAttribute('aria-label', `${n} of ${max} stars`);
        for (let k = 1; k <= max; k++) { const sp = h(doc, 'span', k <= n ? 'on' : ''); sp.innerHTML = iconSvg('star'); sp.style.animationDelay = `${0.2 + k * 0.15}s`; st.appendChild(sp); }
        el.appendChild(st);
      }
      if (o.title && !isTitle(o.title)) el.appendChild(h(doc, 'div', 's25-splash__title', o.title));
      const all = (o.lines || []).filter(Boolean);
      const big = all.filter((l) => !(typeof l === 'object' && l.small)).slice(0, 2).map((l) => (typeof l === 'object' ? l.text : l));
      const small = all.filter((l) => typeof l === 'object' && l.small).slice(0, 1).map((l) => l.text);
      let words = String(o.title || '').split(/\s+/).length;
      for (const t of big) { el.appendChild(h(doc, 'div', 's25-splash__line', t)); el.appendChild(h(doc, 'br')); words += t.split(/\s+/).length; }
      for (const t of small) { el.appendChild(h(doc, 'div', 's25-splash__line is-small', t)); words += t.split(/\s+/).length; }
      const ks = o.keys || [{ key: 'space', label: 'GO', primary: true }];
      const prim = ks.find((k) => k.primary) || ks[0];
      const others = ks.filter((k) => k !== prim);
      if (others.length) {
        const row = h(doc, 'div', 's25-splash__chips');
        for (const k of others) {
          const b = h(doc, 'button', 's25-splash__chip'); b.type = 'button';
          const cap = h(doc, 'span', 's25-key'); cap.innerHTML = keyFace(k.key);
          b.append(cap, k.label || ''); b.addEventListener('click', () => end(k.key));
          row.appendChild(b);
        }
        el.appendChild(row);
      }
      view.appendChild(el);
      const shownAt = win.performance.now();
      const guard = (CARD_GUARD_MS * tScale()) / Math.max(1, kit.speed || 1);
      const ms = ((Math.min(6000, Math.max(2200, 1200 + words * 260)) + (others.length ? 2500 : 0)) * tScale()) / Math.max(1, kit.speed || 1);
      let done = false, t = 0;
      const offs2 = [];
      for (const k of ks) {
        const keysFor = k.key === 'space' || k === prim ? [...new Set([k.key, 'space', 'click'])] : [k.key];
        offs2.push(kit.keys.on(keysFor, () => { if (win.performance.now() - shownAt >= guard) end(k === prim ? prim.key : k.key); }));
      }
      function end(key) {
        if (done) return; done = true; win.clearTimeout(t); for (const off of offs2) off();
        if (cardOpen && cardOpen.wrap === el) cardOpen = null;
        cardClosedAt = win.performance.now();
        el.classList.add('is-out');
        win.setTimeout(() => el.remove(), 300);
        resolve(key == null ? null : key);
      }
      cardOpen = { wrap: el, close: (key) => end(key), kind: o.kind || 'card' };
      t = win.setTimeout(() => end(prim.key), ms);
    });
  }

  // ── not yet: every press answers, even a wrong one in a guided step ──
  let nopeRow = 0;
  function notYet(key, o = {}) {
    nopeRow++;
    try { kit.sfx.miss(); } catch (_) { /* muted */ }
    const b = railBtns[key];
    if (b) { b.classList.remove('is-nope'); void b.offsetWidth; b.classList.add('is-nope'); win.setTimeout(() => b.classList.remove('is-nope'), 450); }
    const rights = o.right == null ? [] : [].concat(o.right);
    for (const r of rights) { const rb = railBtns[r]; if (rb) { rb.classList.remove('is-right'); void rb.offsetWidth; rb.classList.add('is-right'); win.setTimeout(() => rb.classList.remove('is-right'), 1600); } }
    if (o.shout !== false) shout(o.shout || 'NOT YET!', o.pos || null, { color: '#ff5fa2', size: 40 }).classList.add('s25-shout--pill');
    bump(2);
    if (o.line && typeof opts.say === 'function') { try { opts.say(o.line); } catch (_) { /* game gone */ } }
    return nopeRow;
  }
  notYet.reset = () => { nopeRow = 0; };

  // ── sizing + camera ──
  function layout() {
    // clientWidth/Height, not getBoundingClientRect: on a phone held upright the page is turned 90° and the rect is swapped
    vw = Math.max(2, view.clientWidth); vh = Math.max(2, view.clientHeight);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    const t = Math.tan(THREE.MathUtils.degToRad(camO.fov / 2));
    const [fw0, fh] = camO.fit;
    // tall (phone-upright) views: scenes are laid out for wide screens and spill past fit[0], so frame a bit wider
    const fw = camera.aspect < 1.4 ? fw0 * 1.25 : fw0;   // the portrait layout's 5:4 scene and tall views frame wider too
    camDist = Math.max((fh / 2) / t, (fw / 2) / (t * camera.aspect)) * 1.02;
    camera.updateProjectionMatrix();
    if (post) { const pr = renderer.getPixelRatio(); post.composer.setPixelRatio(pr); post.composer.setSize(vw, vh); }
    if (!opts.manualCamera) placeCamera(0);
    for (const fn of resizeFns) { try { fn(vw, vh); } catch (err) { console.error('[stage25d] onResize', err); } }
  }
  const resizeFns = [];
  let renderHook = typeof opts.render === 'function' ? opts.render : null;
  const tiltR = THREE.MathUtils.degToRad(camO.tilt);
  function placeCamera(t) {
    const sway = reducedMotion ? 0 : camO.sway;
    const sx = Math.sin(t * 0.23) * sway * 2.2, sy = Math.sin(t * 0.31) * sway * 0.6;
    camera.position.set(camTarget.x + sx, camTarget.y + Math.sin(tiltR) * camDist + sy, camTarget.z + Math.cos(tiltR) * camDist);
    camera.lookAt(camTarget.x + sx * 0.25, camTarget.y, camTarget.z);
  }
  const ro = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(() => layout()) : null;
  if (ro) ro.observe(view);
  win.addEventListener('resize', layout);
  offs.push(() => win.removeEventListener('resize', layout));

  // ── nudge: nobody has pressed anything for a while and a rail key glows → a pressing keycap points at it.
  // Wordless ("press this"), and tapping it presses the key. Every game gets it: the next step is never a guess.
  const glowAt = {}, glowOffAt = {};
  // first time: soon (2.5 s), it teaches the step; after that 5 s, so a player who is thinking is not nagged
  let nudgeSeen = false;
  const nudgeAfter = () => (opts.nudgeAfter || (nudgeSeen ? 5 : 2.5));
  const nudge = h(doc, 'button', 's25-nudge');
  nudge.type = 'button'; nudge.hidden = true; nudge.setAttribute('data-keys-ignore', '');
  const nudgeCap = h(doc, 'span', 's25-key s25-nudge__cap');
  const nudgeTip = h(doc, 'span', 's25-nudge__tip');
  nudge.append(nudgeCap, nudgeTip);
  shell.appendChild(nudge);
  let nudgeKey = null, nudgeN = 0, nudgeShownT = 0;
  nudge.addEventListener('click', () => {
    if (!nudgeKey) return;
    const it = railItems.find((r) => r.key === nudgeKey);
    press(nudgeKey, it && it.hold ? 700 : 90);
    kit.focus && kit.focus();
  });
  function stepNudge() {
    let pick = null;
    if (opts.nudge !== false && !cardOpen && !doc.hidden) {
      const glowing = (it) => it.el.classList.contains('is-glow') || (glowOffAt[it.key] != null && gameT - glowOffAt[it.key] < 0.4 && glowAt[it.key] < glowOffAt[it.key]);
      const lit = railItems.filter((it) => glowing(it) && !it.el.classList.contains('is-off') && it.el.offsetParent);
      const best = lit.find((it) => it.key === 'space') || lit[0];
      const showing = !nudge.hidden && best && nudgeKey === best.key && lastDownT < nudgeShownT;   // stays up until a press
      if (best && (showing || gameT - Math.max(lastDownT, glowAt[best.key] == null ? -99 : glowAt[best.key]) > nudgeAfter())) pick = best;
    }
    if (!pick) { if (!nudge.hidden) { nudge.hidden = true; nudgeKey = null; } return; }
    if (pick.key !== nudgeKey) {
      nudgeKey = pick.key;
      nudgeCap.innerHTML = keyFace(pick.key);
      nudge.setAttribute('aria-label', `Press ${KEYCAP[pick.key] || pick.key}`);
    }
    if (nudge.hidden) nudgeShownT = gameT;
    nudge.hidden = false; nudgeSeen = true;
    const sr = shell.getBoundingClientRect(), br = pick.el.getBoundingClientRect(), vr = view.getBoundingClientRect();
    const down = br.left < vr.right - 4;                 // rail below the scene (phone upright) → point down at it
    nudge.classList.toggle('s25-nudge--d', down);
    const nw = nudge.offsetWidth, nh = nudge.offsetHeight;
    const x = down ? br.left + br.width / 2 - nw / 2 : br.left - nw - 8;
    const y = down ? br.top - nh - 6 : br.top + br.height / 2 - nh / 2;
    const yy = down ? y : Math.max(Math.max(vr.top, strip.getBoundingClientRect().bottom) + 8, Math.min(y, vr.bottom - nh - 8));   // inside the scene, never on its top bar
    nudge.style.left = `${Math.round(x - sr.left)}px`;
    nudge.style.top = `${Math.round(yy - sr.top)}px`;
  }

  // ── the loop ──
  const fns = [];
  let railScanning = false;
  let frameN = 0;
  let raf = 0, alive = true, lastKT = kit.time, lastRender = 0, fps = 60, fpsN = 0, fpsT = 0, slowFrames = 0, gameT = 0;
  function loop(now) {
    if (!alive) return;
    raf = win.requestAnimationFrame(loop);
    if (tier === 'low' && now - lastRender < 30) return;     // ~30 fps on LOW
    const realDt = lastRender ? Math.min(0.1, (now - lastRender) / 1000) : 1 / 60;
    lastRender = now;
    fpsN++; fpsT += realDt;
    if (fpsT >= 1) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (fps < 26 && tier === 'high' && opts.autoTier !== false && !tierLocked) { if (++slowFrames >= 3) setTier('low'); } else slowFrames = 0; }
    let dt = Math.max(0, Math.min(0.1, kit.time - lastKT));
    lastKT = kit.time;
    if (hitT > 0) { hitT -= dt; dt = 0; }
    gameT += dt;
    if ((++nudgeN & 7) === 0) stepNudge();
    for (let i = 0; i < fns.length; i++) { try { fns[i](dt, gameT); } catch (err) { console.error('[stage25d] onFrame', err); fns.splice(i--, 1); } }
    stepSprites(dt);
    stepParts(dt);
    stepClouds(dt);
    for (const f of followers) { f.obj.getWorldPosition(_p); f.m.position.set(_p.x, f.y, _p.z); const k = Math.max(0.3, 1 - Math.max(0, _p.y - (f.obj.userData.floor || 0)) * 0.12); f.m.scale.set(f.r * 2 * k, 1, f.r * 2 * k); }
    if (!opts.manualCamera) placeCamera(gameT);
    if (bumpAmt > 0.2) {
      const a = bumpAmt; bumpAmt *= Math.pow(0.0005, realDt);
      view.style.transform = `translate(${((Math.random() - 0.5) * 2 * a).toFixed(1)}px,${((Math.random() - 0.5) * 2 * a).toFixed(1)}px)`;
    } else if (bumpAmt) { bumpAmt = 0; view.style.transform = ''; }
    for (const p of pins) placePin(p);
    const scanning = !!(kit.scan && kit.settings && kit.settings.oneSwitch && kit.scan.on);
    if (scanning !== railScanning) { railScanning = scanning; rail.classList.toggle('is-scanning', scanning); }
    if (renderHook) renderHook(renderer, scene, camera, realDt);
    else if (premium) {
      if (tier !== 'low') { if ((frameN++ % 20) === 0) scanShadows(); aimSun(); }
      renderer.info.reset();
      if (post) post.composer.render(realDt);
      else { renderer.render(scene, camera); mainCalls = renderer.info.render.calls; }
    } else renderer.render(scene, camera);
  }
  function setTier(t) {
    tier = t; shell.dataset.tier = t;
    renderer.setPixelRatio(Math.min(win.devicePixelRatio || 1, maxPR()));
    if (premium) {
      renderer.shadowMap.enabled = t !== 'low'; sun.castShadow = t !== 'low';
      scene.traverse((x) => { if (x.material) for (const m of [].concat(x.material)) m.needsUpdate = true; });
      buildPost();
    }
    layout();
  }
  if (premium) renderer.info.autoReset = false;
  layout();
  raf = win.requestAnimationFrame(loop);

  const S = {
    THREE, scene, camera, renderer, view, shell, frameEl: frame, camTarget,   // camTarget: move it to pan the camera (an overworld follow-cam)
    get tier() { return tier; }, get reducedMotion() { return reducedMotion; },
    /** True while one-switch scanning walks the rail. */
    get scanning() { return !!(kit.scan && kit.scan.on); },
    get time() { return gameT; },
    get cardOpen() { return !!cardOpen; },
    get cardKind() { return cardOpen ? cardOpen.kind : null; },
    /** Seconds of game time since the last key press. */
    get idle() { return gameT - lastDownT; },
    /** No key went down for ms × timeScale: the current action has had time to play out. */
    settled(ms = 900) { return (gameT - lastDownT) * 1000 >= ms * tScale(); },
    notYet,
    /** Close the open card (its promise resolves with `key`, default null). */
    closeCard(key = null) { if (cardOpen) cardOpen.close(key); },
    onFrame(fn) { fns.push(fn); return () => { const i = fns.indexOf(fn); if (i >= 0) fns.splice(i, 1); }; },
    /** fn(w, h) after every layout (CSS px of the view). Returns off(). */
    onResize(fn) { resizeFns.push(fn); return () => { const i = resizeFns.indexOf(fn); if (i >= 0) resizeFns.splice(i, 1); }; },
    /** Draw frames with fn(renderer, scene, camera, realDt) instead of renderer.render (null: back to the default). */
    setRender(fn) { renderHook = typeof fn === 'function' ? fn : null; },
    get size() { return { w: vw, h: vh }; },
    mat, geo, box, cyl, sphere, cone, group, instanced, blob, blobs, mat2d, sprite, backdrop,
    burst, bump, hitPause, shout, pin, project, card, splash,
    keycap: (n) => KEYCAP[n] || String(n).toUpperCase(),
    /** Keycap inner HTML: a vector arrow or the board word ('space' → SPACE). Put it in a .s25-key. */
    keyFace,
    colors: CANDY,
    hud: {
      set(id, v) { const c = counts[id]; if (c) { const s = v == null ? '' : String(v); if (c.v.textContent !== s) c.v.textContent = s; c.box.hidden = v == null; } },
      flash(id) { const c = counts[id]; if (!c) return; c.box.classList.remove('is-flash'); void c.box.offsetWidth; c.box.classList.add('is-flash'); },
      mark(id, on) { const c = counts[id]; if (c) c.box.classList.toggle('is-mark', !!on); },
    },
    rail: {
      glow(key, on) {
        const b = railBtns[key]; if (!b) return;
        const was = b.classList.contains('is-glow');
        // a glow that blinks off for a frame (games re-set it each update) is the same glow: keep its start time
        if (on && !was && gameT - (glowOffAt[key] == null ? -99 : glowOffAt[key]) > 0.5) glowAt[key] = gameT;
        if (!on && was) glowOffAt[key] = gameT;
        b.classList.toggle('is-glow', !!on);
      },
      off(key, on) { const b = railBtns[key]; if (b) b.classList.toggle('is-off', !!on); },
      flash(key) { const b = railBtns[key]; if (!b) return; b.classList.add('is-lit'); win.setTimeout(() => b.classList.remove('is-lit'), 160); },
    },
    strip: { flash: flashT },
    stats() { return { calls: premium ? mainCalls : renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(fps), tier, post: !!post, shadows: premium && tier !== 'low' }; },
    destroy() {
      if (!alive) return;
      alive = false;
      win.cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      for (const off of offs) { try { off(); } catch (_) { /* gone */ } }
      if (cardOpen) cardOpen.close(null);
      if (post) { try { post.composer.dispose(); } catch (_) { /* gone */ } post = null; }
      scene.traverse((o) => { if (o.geometry) owned.add(o.geometry); if (o.material) owned.add(o.material); });
      for (const x of owned) { try { x.dispose(); } catch (_) { /* already gone */ } }
      owned.clear(); matCache.clear(); geoCache.clear();
      try { renderer.dispose(); renderer.forceContextLoss(); } catch (_) { /* lost */ }
      shell.remove();
      if (kit.el) kit.el.classList.remove('s25-on', 's25-hasF');
      releaseCss(doc);
      fns.length = 0; resizeFns.length = 0; renderHook = null; pins.length = 0; sprites.length = 0; parts.length = 0;
    },
  };
  return S;
}

export default createStage25d;
