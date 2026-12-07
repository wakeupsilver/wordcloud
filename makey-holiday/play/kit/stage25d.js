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
//     hud: [{ id: 'taps', label: 'TAPS', value: 0 }, …],                       // Silkscreen counters
//     camera: { fov: 24, tilt: 26, target: [0, 4, 0], fit: [28, 14], sway: 0.35 },
//     sky: ['#7fe3ff', '#ffe1f0'], ground: '#bff3d6',
//     quality: 'auto' | 'low' | 'high',                 // also ?quality=low|high in the page URL
//     // opt-in extras (an overworld with its own render pipeline; every other game leaves them out):
//     render: (renderer, scene, camera, dt) => {},      // draw the frame yourself (e.g. an EffectComposer); S.setRender(fn) too
//     manualCamera: true,                               // the stage never places the camera (you do it in onFrame)
//     autoTier: false,                                  // no automatic HIGH → LOW drop on slow frames
//     antialias: false,                                 // override the canvas MSAA choice (default: tier === 'high')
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
//   S.shout(text, pos?, { color, size })   a big Bungee word that pops and floats (DOM, ≤ 1 s)
//
// DOM ON TOP OF 3D (every word is DOM, never canvas text)
//   S.pin(content, target, { cls, anchor, offset:[dx,dy], html }) → { el, set(text|html), show(on), remove() }
//     target: an Object3D, a Vector3, [x,y,z] or a function returning a Vector3. anchor: center|top|bottom|left|right.
//     Ready-made classes: s25-pill, s25-pill--big, s25-pill--ink, s25-key (keycap), s25-digit, s25-bubble
//   S.keycap(name) → the glyph text for a key name ('right' → '→', 'space' → 'SPACE')
//   S.card({ kicker, title, lines, stars:[n, max], body, keys:[{ key, label, primary }] }) → Promise<keyName>
//     a brand card (white, ink outline, hard shadow, red ribbon). S.cardOpen is true while one is up;
//     S.closeCard(key) closes it from code (tests, win()).
//     Cards keep three playtest rules by themselves: a card ignores keys for 600 ms × timeScale after it appears
//     (so a mashed pad never closes it unread); a card asked for right after another one closed waits a short
//     visible beat (S.cardOpen is already true meanwhile, S.closeCard still works); never two cards back to back.
//   S.settled(ms = 900) → true when no key went down for `ms` × timeScale of game time (end free play only then:
//     `if (timeUp && !busy && S.settled()) endToy()`), S.idle → seconds since the last key press
//   S.notYet(key, { right, line, pos, shout }) → a wrong press in a guided step still answers: a boing, the pressed
//     rail button wobbles, the right one (key name or list) flashes and glows; `line` goes to opts.say(line) if the
//     game passed one. Returns how many not-yets so far (S.notYet.reset() starts over, e.g. on a new step).
//   S.hud.set(id, value), S.hud.flash(id), S.hud.mark(id, on)   the Silkscreen counters on the top strip
//   S.rail.glow(key, on), S.rail.flash(key)   tool buttons light up with their keys by themselves
//
// EASIER CONTROLS (kit.settings, README): the rail is the one-switch scan rail (a lit ring walks down the buttons;
// SPACE / CLICK picks), a latched hold button shows HELD, a stage card stops latching and lets latched keys go.
//   S.strip.flash(key)      flash a transport keycap
//
// RULES IT KEEPS: inputs only via kit.keys (rail buttons call kit.keys.press); pixel ratio ≤ 1 on LOW,
// ≤ 1.5 on HIGH; LOW renders at ~30 fps and halves particles; a slow machine drops to LOW by itself;
// reduced motion = no sway, bump, flying confetti or big squash (colors and sound stay).

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { drawTo as drawCast } from '../../shared/cast.js';

const KEYCAP = { up: '↑', down: '↓', left: '←', right: '→', space: 'SPACE', click: 'CLICK', w: 'W', a: 'A', s: 'S', d: 'D', f: 'F', g: 'G' };
const INK = '#1f1a2e';

const CSS = `
.s25{position:absolute;inset:0;display:flex;gap:12px;padding:10px 10px 12px 14px;box-sizing:border-box;background:#14121c;
  background-image:radial-gradient(circle at 20% 10%,rgba(232,17,45,.18),transparent 45%),radial-gradient(circle at 90% 90%,rgba(46,230,230,.12),transparent 40%);
  font-family:'Lexend','Segoe UI',Roboto,Arial,sans-serif;color:${INK};user-select:none;-webkit-user-select:none}
.s25 *{box-sizing:border-box}
.s25-rail{flex:none;order:2;width:84px;display:flex;flex-direction:column;gap:8px;justify-content:center;padding:4px 0}
.s25-tool{appearance:none;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
  width:84px;min-height:64px;flex:1 1 0;max-height:92px;padding:6px 4px;border:4px solid ${INK};border-radius:18px;cursor:pointer;
  background:var(--c,#2ee6e6);color:#fff;box-shadow:0 5px 0 ${INK},inset 0 -6px 0 rgba(0,0,0,.18),inset 0 4px 0 rgba(255,255,255,.35);
  transition:transform .08s,box-shadow .08s,filter .15s}
.s25-tool__glyph{font-family:'Bungee','Arial Black',sans-serif;font-size:26px;line-height:1;text-shadow:0 2px 0 ${INK},2px 0 0 ${INK},-2px 0 0 ${INK},0 -2px 0 ${INK}}
.s25-tool__glyph.is-word{font-size:15px}
.s25-tool__label{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:17px;letter-spacing:.03em;color:#fff;text-shadow:0 1.5px 0 ${INK},1.5px 0 0 ${INK},-1.5px 0 0 ${INK},0 -1.5px 0 ${INK};white-space:nowrap}
.s25-tool.is-lit{transform:translateY(4px);box-shadow:0 1px 0 ${INK},inset 0 -3px 0 rgba(0,0,0,.18),0 0 0 4px #fff,0 0 22px 4px var(--c)}
.s25-tool.is-glow{animation:s25-glow 1s ease-in-out infinite}
.s25-tool.is-off{filter:grayscale(.85) brightness(.6)}
.s25-tool.is-nope{animation:s25-nope .42s ease-out}
.s25[data-motion=reduced] .s25-tool.is-nope{animation:none;outline:4px dashed #fff;outline-offset:2px}
@keyframes s25-nope{20%{transform:translateX(-7px) rotate(-4deg)}45%{transform:translateX(6px) rotate(3deg)}70%{transform:translateX(-3px)}100%{transform:none}}
.s25-tool.is-right{animation:s25-glow .5s ease-in-out 3;box-shadow:0 5px 0 ${INK},0 0 0 5px #fff,0 0 26px 8px var(--c)}
.s25-tool.is-scan{z-index:2;outline:6px solid #fff;outline-offset:3px;box-shadow:0 5px 0 ${INK},0 0 0 13px ${INK},0 0 30px 12px var(--c)}
.s25-tool.is-scan::after{content:'◀ SPACE';position:absolute;left:calc(100% + 14px);top:50%;transform:translateY(-50%);padding:3px 9px 4px;border-radius:10px;
  background:#ffcf33;color:${INK};border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:14px;white-space:nowrap;pointer-events:none}
.s25-tool.is-latched{background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.28) 0 8px,transparent 8px 16px)}
.s25-tool.is-latched::before{content:'HELD';position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:1px 7px 2px;border-radius:8px;
  background:#fff;color:${INK};border:3px solid ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:12px;line-height:1.1;pointer-events:none}
.s25-rail.is-scanning .s25-tool:not(.is-scan){filter:saturate(.55) brightness(.82)}
.s25-rail.is-scanning .s25-tool.is-off{filter:grayscale(.85) brightness(.6)}
@keyframes s25-glow{50%{box-shadow:0 5px 0 ${INK},0 0 0 5px #fff,0 0 26px 8px var(--c)}}
.s25-frame{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;border-radius:34px;padding:0 14px 14px;
  background:var(--frame,#e8112d);box-shadow:inset 0 -8px 0 rgba(0,0,0,.22),inset 0 6px 0 rgba(255,255,255,.28),0 8px 0 var(--frame-dark,#7d0718),0 18px 40px -10px #000}
.s25-strip{flex:none;display:flex;align-items:center;gap:10px;height:50px;padding:0 4px}
.s25-hud{display:flex;gap:8px;align-items:center;min-width:0}
.s25-count{display:flex;align-items:baseline;gap:6px;padding:3px 12px 4px;border-radius:12px;background:${INK};color:#fff;border:3px solid rgba(0,0,0,.35);
  font-family:'Silkscreen','Courier New',monospace;white-space:nowrap;transition:transform .15s}
.s25-count__l{font-size:17px;color:#ffcf33;letter-spacing:.05em}
.s25-count__v{font-size:22px;font-weight:700;color:#fff}
.s25-count.is-flash{animation:s25-pop .35s ease-out}
.s25-count.is-mark{background:transparent;border:3px dashed #fff}
.s25-grow{flex:1}
.s25-transport{display:flex;gap:8px;align-items:center}
.s25-tkey{display:flex;align-items:center;gap:6px;padding:3px 10px 3px 4px;border-radius:12px;background:rgba(0,0,0,.22);color:#fff;
  font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:17px;letter-spacing:.03em;white-space:nowrap}
.s25-tkey.is-flash .s25-key{background:#ffcf33}
.s25-view{position:relative;flex:1;min-height:0;border-radius:22px;overflow:hidden;background:#9fe7ff;
  box-shadow:inset 0 0 0 5px rgba(0,0,0,.55),0 0 0 3px var(--frame-dark,#7d0718)}
.s25-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.s25-pins,.s25-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.s25-view::after{content:'';position:absolute;inset:0;border-radius:22px;box-shadow:inset 0 0 0 5px ${INK},inset 0 10px 24px -8px rgba(0,0,0,.45);pointer-events:none}
.s25-pin{position:absolute;left:0;top:0;will-change:transform;white-space:nowrap}
.s25-pill{display:inline-flex;align-items:center;gap:8px;padding:4px 14px 5px;border-radius:999px;background:#fff;color:${INK};
  border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:22px;letter-spacing:.03em;line-height:1.1}
.s25-pill--big{font-size:28px;padding:6px 18px 7px}
.s25-pill--ink{background:${INK};color:#fff;border-color:#fff;box-shadow:3px 3px 0 rgba(0,0,0,.4)}
.s25-pill--read{font-family:'Lexend','Segoe UI',sans-serif;font-weight:700;letter-spacing:0}
.s25-key{display:inline-grid;place-items:center;min-width:34px;height:32px;padding:0 8px;border-radius:9px;background:#fff;color:${INK};
  border:3px solid ${INK};box-shadow:0 3px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:16px;line-height:1}
.s25-digit{display:grid;place-items:center;width:78px;height:92px;border-radius:16px;background:#2a2340;color:#5a5275;border:4px solid ${INK};
  font-family:'Bungee','Arial Black',sans-serif;font-size:64px;line-height:1;box-shadow:inset 0 -6px 0 rgba(0,0,0,.35),0 4px 0 ${INK};transition:color .2s,background .2s}
.s25-digit.is-lit{color:#ffcf33;background:#3a1f4f;text-shadow:0 0 18px rgba(255,207,51,.8)}
.s25-bubble{position:relative;max-width:340px;white-space:normal;padding:12px 18px 14px;border-radius:22px;background:#fff;color:${INK};
  border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};font-family:'Lexend','Segoe UI',sans-serif;font-weight:600;font-size:24px;line-height:1.3}
.s25-bubble b{color:#c40e26}
.s25-bubble__who{position:absolute;top:-16px;left:14px;padding:1px 10px 2px;border-radius:999px;background:#2ee6e6;border:3px solid ${INK};
  font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:16px;letter-spacing:.06em}
.s25-bubble.is-new{animation:s25-pop .3s ease-out}
.s25-shout{position:absolute;left:0;top:0;font-family:'Bungee','Arial Black',sans-serif;font-size:var(--sz,56px);color:var(--col,#ffcf33);white-space:nowrap;
  -webkit-text-stroke:3px ${INK};paint-order:stroke fill;animation:s25-shout 1s ease-out forwards;
  text-shadow:3px 0 0 ${INK},-3px 0 0 ${INK},0 3px 0 ${INK},0 -3px 0 ${INK},2px 2px 0 ${INK},-2px 2px 0 ${INK},2px -2px 0 ${INK},-2px -2px 0 ${INK},6px 6px 0 ${INK}}
.s25-shout--pill{padding:2px 22px 6px;border-radius:999px;background:#fff;border:5px solid ${INK};box-shadow:5px 5px 0 ${INK};-webkit-text-stroke:2px ${INK};
  text-shadow:2px 0 0 ${INK},-2px 0 0 ${INK},0 2px 0 ${INK},0 -2px 0 ${INK},3px 3px 0 ${INK}}
.mmk.s25-on .mmk-toast{top:72px;z-index:5;color:${INK};background:#ffcf33;border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif}
.mmk.s25-on .mmk-body:has(.mmk-hintbox:not([hidden])) .mmk-toast{left:138px;transform:none;max-width:calc(100% - min(360px,46%) - 200px);white-space:normal;font-size:18px}
.mmk.s25-on .mmk-hintbox{top:74px;right:42px;z-index:5;width:min(360px,46%);padding:12px 16px 4px;background:#fff;color:${INK};border:4px solid ${INK};border-radius:18px;
  box-shadow:5px 5px 0 ${INK};font-family:'Lexend','Segoe UI',sans-serif;font-weight:600;font-size:20px;line-height:1.3}
.mmk.s25-on .mmk-hintbox__kicker{display:inline-block;padding:2px 10px 3px;border-radius:8px;background:#8ec640;color:#173300;border:3px solid ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:14px;letter-spacing:.04em}
@keyframes s25-shout{0%{transform:translate(-50%,-50%) scale(.3) rotate(-8deg);opacity:0}18%{transform:translate(-50%,-50%) scale(1.15) rotate(3deg);opacity:1}
  35%{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}80%{opacity:1}100%{transform:translate(-50%,-110%) scale(1) rotate(0);opacity:0}}
.s25[data-motion=reduced] .s25-shout{animation:s25-fade 1s ease-out forwards;transform:translate(-50%,-50%)}
@keyframes s25-fade{0%,80%{opacity:1}100%{opacity:0}}
@keyframes s25-pop{0%{transform:scale(.85)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
.s25-cardwrap{position:absolute;inset:0;display:grid;place-items:center;padding:18px;background:rgba(20,18,28,.45)}
.s25-card{position:relative;width:min(620px,92%);padding:34px 34px 24px;border-radius:24px;background:#fff;color:${INK};text-align:center;
  border:6px solid ${INK};box-shadow:8px 8px 0 ${INK};animation:s25-cardin .35s cubic-bezier(.3,1.5,.6,1) both}
.s25[data-motion=reduced] .s25-card{animation:none}
@keyframes s25-cardin{0%{transform:translateY(30px) scale(.8);opacity:0}100%{transform:none;opacity:1}}
.s25-card__kicker{position:absolute;top:-22px;left:24px;padding:6px 18px 7px;background:#e8112d;color:#fff;border:4px solid ${INK};border-radius:10px;
  transform:rotate(-4deg);font-family:'Bungee','Arial Black',sans-serif;font-size:18px;letter-spacing:.02em;box-shadow:3px 3px 0 ${INK}}
.s25-card__title{margin:2px 0 8px;background:none;-webkit-text-fill-color:currentColor;font-family:'Bungee','Arial Black',sans-serif;font-size:40px;line-height:1.05;color:#e8112d;text-transform:uppercase}
.s25-card__lines p{margin:6px 0;font-family:'Lexend','Segoe UI',sans-serif;font-weight:500;font-size:24px;line-height:1.35}
.s25-card__lines p.is-small{font-size:20px;color:#5f5f6b}
.s25-card__stars{font-size:46px;letter-spacing:6px;line-height:1;margin:4px 0 6px;color:#d9d3e6;-webkit-text-stroke:2px ${INK}}
.s25-card__stars .on{color:#ffcf33;display:inline-block;animation:s25-pop .5s ease-out both}
.s25-card__keys{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:16px}
.s25-go{appearance:none;display:inline-flex;align-items:center;gap:10px;padding:8px 20px 9px 10px;border-radius:16px;cursor:pointer;
  border:4px solid ${INK};box-shadow:0 5px 0 ${INK};background:#fff;color:${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:20px}
.s25-go--primary{background:#8ec640;color:#173300;animation:s25-breathe 1.4s ease-in-out infinite}
.s25[data-motion=reduced] .s25-go--primary{animation:none}
@keyframes s25-breathe{50%{transform:translateY(-3px);box-shadow:0 8px 0 ${INK}}}
.mmk.s25-on .mmk-hud{background:#e8112d;border-bottom:4px solid #7d0718;box-shadow:none;min-height:54px}
.mmk.s25-on .mmk-hud__title{font-family:'Bungee','Arial Black',sans-serif;color:#fff;font-size:22px;text-shadow:2px 2px 0 #7d0718}
.mmk.s25-on .mmk-hud__label{color:#fff;font-family:'Fjalla One',sans-serif;font-size:15px}
.mmk.s25-on .mmk-pip{background:rgba(255,255,255,.25);border:3px solid #fff;color:#fff;font-family:'Bungee',sans-serif;width:30px;height:30px}
.mmk.s25-on .mmk-pip.is-done{background:#8ec640;color:#173300;border-color:${INK}}
.mmk.s25-on .mmk-pip.is-current{background:#fff;color:#e8112d;border-color:${INK};box-shadow:0 3px 0 ${INK}}
.mmk.s25-on .mmk-iconbtn{background:#fff;color:${INK};border:3px solid ${INK};box-shadow:0 3px 0 ${INK}}
.mmk.s25-on .mmk-iconbtn[aria-pressed='true']{background:#ffcf33}
.mmk.s25-on .mmk-caption{font-family:'Lexend',sans-serif;font-weight:600;font-size:20px;background:${INK};color:#fff;border:3px solid #fff;border-radius:14px;bottom:24px}
.mmk.s25-on .mmk-cards{background:rgba(20,18,28,.55)}
.mmk.s25-on .mmk-card{background:#fff;color:${INK};border:6px solid ${INK};border-radius:24px;box-shadow:8px 8px 0 ${INK}}
.mmk.s25-on .mmk-card__kicker{display:inline-block;padding:4px 14px;background:#e8112d;color:#fff;border:3px solid ${INK};border-radius:10px;transform:rotate(-3deg);font-family:'Bungee',sans-serif}
.mmk.s25-on .mmk-card__title{font-family:'Bungee',sans-serif;color:#e8112d;font-size:38px;text-transform:uppercase}
.mmk.s25-on .mmk-card__lines p{font-family:'Lexend',sans-serif;font-weight:500;font-size:22px;color:${INK}}
.mmk.s25-on .mmk-card__score .mmk-hud__num{color:${INK};font-family:'Bungee',sans-serif}.mmk.s25-on .mmk-card__score .mmk-hud__label{color:#5f5f6b}
.mmk.s25-on .mmk-prompt{font-family:'Lexend',sans-serif;color:${INK}}
.mmk.s25-on .mmk-card .star{color:#d9d3e6}.mmk.s25-on .mmk-card .star.is-on{color:#ffcf33;-webkit-text-stroke:2px ${INK}}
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
  let reducedMotion = !!kit.reducedMotion;      // live: the pause menu's "Less motion" changes it
  const params = new URLSearchParams(win.location.search);
  let tier = opts.quality === 'low' || opts.quality === 'high' ? opts.quality : (params.get('quality') || 'auto');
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
  const railBtns = {};
  // A rail button is the key itself: it skips the one-switch scanner (older kits have no pressDirect).
  const press = (key, ms) => (kit.keys.pressDirect ? kit.keys.pressDirect(key, ms) : kit.keys.press(key, ms));
  const railItems = [];
  for (const t of opts.rail || []) {
    const b = h(doc, 'button', 's25-tool');
    b.type = 'button';
    b.style.setProperty('--c', t.color || '#2ee6e6');
    const glyph = t.glyph || KEYCAP[t.key] || t.key;
    b.append(h(doc, 'span', 's25-tool__glyph' + (String(glyph).length > 2 ? ' is-word' : ''), glyph), h(doc, 'span', 's25-tool__label', t.label || ''));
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
    } else b.addEventListener('click', () => { press(t.key, 90); kit.focus && kit.focus(); });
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
  for (const t of opts.transport || []) {
    const k = h(doc, 'div', 's25-tkey');
    k.append(h(doc, 'span', 's25-key', KEYCAP[t.key] || t.key), t.label || '');
    transport.appendChild(k);
    tkeys[t.key] = k;
  }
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
    scene.add(ground);
    // far hills (one instanced draw)
    const hills = o.hills || ['#8ee6b8', '#7fd6f0', '#b6a6ff', '#ffb3d6'];
    const hIns = instanced(geo.sphere(1, 10), mat('#ffffff'), 12, { colors: true });
    for (let i = 0; i < 12; i++) {
      const x = -70 + i * 13 + (i % 2) * 4, s = 9 + ((i * 7) % 5) * 2.2;
      hIns.set(i, x, -s * 0.35, -48 - (i % 3) * 6, s * 1.5, s * 0.55, s * 0.6, 0, hills[i % hills.length]);
    }
    hIns.count(12); hIns.commit();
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
    const rec = { el, inner, target, o, last: '', shown: true, pt: { x: 0, y: 0 },
      set(v, html) { if (html || o.html) inner.innerHTML = v; else inner.textContent = v == null ? '' : String(v); return rec; },
      show(on = true) { rec.shown = !!on; el.style.display = on ? '' : 'none'; return rec; },
      remove() { el.remove(); const i = pins.indexOf(rec); if (i >= 0) pins.splice(i, 1); },
      retarget(t) { rec.target = t; return rec; },
    };
    pins.push(rec);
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
      if (o.kicker) c.appendChild(h(doc, 'div', 's25-card__kicker', o.kicker));
      if (o.title) { const t = h(doc, 'div', 's25-card__title', o.title); t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '2'); c.appendChild(t); }
      if (o.stars) {
        const s = h(doc, 'div', 's25-card__stars');
        const [n, max] = o.stars;
        s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} of ${max} stars`);
        for (let k = 1; k <= max; k++) { const st = h(doc, 'span', k <= n ? 'on' : '', '★'); st.style.animationDelay = `${k * 0.15}s`; s.appendChild(st); }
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
      for (const k of ks) {
        const b = h(doc, 'button', 's25-go' + (k.primary ? ' s25-go--primary' : ''));
        b.type = 'button';
        b.append(h(doc, 'span', 's25-key', KEYCAP[k.key] || k.key), k.label);
        b.addEventListener('click', () => close(k.key));
        row.appendChild(b);
        const keysFor = k.key === 'space' ? ['space', 'click'] : [k.key];
        handlers.push(kit.keys.on(keysFor, () => { if (win.performance.now() - shownAt >= (CARD_GUARD_MS * tScale()) / Math.max(1, kit.speed || 1)) close(k.key); }));
      }
      c.appendChild(row);
      wrap.appendChild(c);
      view.appendChild(wrap);
      cardOpen = { wrap, close, kind: o.kind || 'card' };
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
    const r = view.getBoundingClientRect();
    vw = Math.max(2, Math.round(r.width)); vh = Math.max(2, Math.round(r.height));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    const t = Math.tan(THREE.MathUtils.degToRad(camO.fov / 2));
    const [fw, fh] = camO.fit;
    camDist = Math.max((fh / 2) / t, (fw / 2) / (t * camera.aspect)) * 1.02;
    camera.updateProjectionMatrix();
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

  // ── the loop ──
  const fns = [];
  let railScanning = false;
  let raf = 0, alive = true, lastKT = kit.time, lastRender = 0, fps = 60, fpsN = 0, fpsT = 0, slowFrames = 0, gameT = 0;
  function loop(now) {
    if (!alive) return;
    raf = win.requestAnimationFrame(loop);
    if (tier === 'low' && now - lastRender < 30) return;     // ~30 fps on LOW
    const realDt = lastRender ? Math.min(0.1, (now - lastRender) / 1000) : 1 / 60;
    lastRender = now;
    fpsN++; fpsT += realDt;
    if (fpsT >= 1) { fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (fps < 26 && tier === 'high' && opts.autoTier !== false) { if (++slowFrames >= 3) setTier('low'); } else slowFrames = 0; }
    let dt = Math.max(0, Math.min(0.1, kit.time - lastKT));
    lastKT = kit.time;
    if (hitT > 0) { hitT -= dt; dt = 0; }
    gameT += dt;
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
    if (renderHook) renderHook(renderer, scene, camera, realDt); else renderer.render(scene, camera);
  }
  function setTier(t) {
    tier = t; shell.dataset.tier = t;
    renderer.setPixelRatio(Math.min(win.devicePixelRatio || 1, maxPR()));
    layout();
  }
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
    burst, bump, hitPause, shout, pin, project, card,
    keycap: (n) => KEYCAP[n] || String(n).toUpperCase(),
    colors: CANDY,
    hud: {
      set(id, v) { const c = counts[id]; if (c) { const s = v == null ? '' : String(v); if (c.v.textContent !== s) c.v.textContent = s; c.box.hidden = v == null; } },
      flash(id) { const c = counts[id]; if (!c) return; c.box.classList.remove('is-flash'); void c.box.offsetWidth; c.box.classList.add('is-flash'); },
      mark(id, on) { const c = counts[id]; if (c) c.box.classList.toggle('is-mark', !!on); },
    },
    rail: {
      glow(key, on) { const b = railBtns[key]; if (b) b.classList.toggle('is-glow', !!on); },
      off(key, on) { const b = railBtns[key]; if (b) b.classList.toggle('is-off', !!on); },
      flash(key) { const b = railBtns[key]; if (!b) return; b.classList.add('is-lit'); win.setTimeout(() => b.classList.remove('is-lit'), 160); },
    },
    strip: { flash: flashT },
    stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(fps), tier }; },
    destroy() {
      if (!alive) return;
      alive = false;
      win.cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      for (const off of offs) { try { off(); } catch (_) { /* gone */ } }
      if (cardOpen) cardOpen.close(null);
      scene.traverse((o) => { if (o.geometry) owned.add(o.geometry); if (o.material) owned.add(o.material); });
      for (const x of owned) { try { x.dispose(); } catch (_) { /* already gone */ } }
      owned.clear(); matCache.clear(); geoCache.clear();
      try { renderer.dispose(); renderer.forceContextLoss(); } catch (_) { /* lost */ }
      shell.remove();
      if (kit.el) kit.el.classList.remove('s25-on');
      releaseCss(doc);
      fns.length = 0; resizeFns.length = 0; renderHook = null; pins.length = 0; sprites.length = 0; parts.length = 0;
    },
  };
  return S;
}

export default createStage25d;
