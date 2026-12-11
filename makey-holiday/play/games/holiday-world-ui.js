// MAKEY HOLIDAY — play/games/holiday-world-ui.js
// The overworld's DOM layer (WORLD-DESIGN §1A, §7.6): Fredoka only, vector icons and keycaps, ≤ 12 words.
// Three places: (1) the world row (7 badges + n/7, F and G keycaps) in the bezel strip, (2) the GO prompt (only when
// Kip is clipped in), (3) the rail (only the keys that work now). Plus the nearest ribbon sign, toasts, shouts, the
// WALK pin, the intro skip key, the finale thought cloud and the G menu. Every word is DOM.

const FONT_URL = new URL('../../fonts/Fredoka-var.woff2', import.meta.url).href;
const INK = '#1f1a2e';

// ───────── icons (40 × 40 grid, white silhouettes / ink strokes) ─────────
export const ICON = {
  bell: '<path d="M20 6c-6 0-9 5-9 11v6l-3 4h24l-3-4v-6c0-6-3-11-9-11z"/><circle cx="20" cy="31" r="3.5"/>',
  clock: '<circle cx="20" cy="21" r="12" fill="none" stroke="currentColor" stroke-width="4"/><path d="M20 13v8l5 4" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M14 5h12" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
  sleigh: '<path d="M7 14h18l5 9H10z"/><path d="M5 29h25c4 0 6-3 6-6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><rect x="13" y="9" width="8" height="6" rx="1.5"/>',
  mug: '<path d="M8 12h19v14a6 6 0 0 1-6 6h-7a6 6 0 0 1-6-6z"/><path d="M27 15h3a4 4 0 0 1 0 9h-3" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M13 4c-2 3 2 4 0 7M19 4c-2 3 2 4 0 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  trees: '<path d="M11 5l7 12h-4l5 8H3l5-8H4z"/><path d="M29 5l7 12h-4l5 8H21l5-8h-4z"/><rect x="9" y="25" width="4" height="7"/><rect x="27" y="25" width="4" height="7"/>',
  robot: '<rect x="8" y="13" width="24" height="18" rx="5"/><circle cx="15" cy="22" r="3" fill="#000" fill-opacity=".35"/><circle cx="25" cy="22" r="3" fill="#000" fill-opacity=".35"/><path d="M14 13l-3-7M26 13l3-7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="11" cy="5" r="2.5"/><circle cx="29" cy="5" r="2.5"/>',
  mailbox: '<path d="M6 16a8 8 0 0 1 16 0v12H6z"/><path d="M14 8h14a8 8 0 0 1 8 8v12H22V16a8 8 0 0 0-8-8z"/><rect x="17" y="28" width="5" height="8"/><path d="M29 8V3h6v4" fill="none" stroke="currentColor" stroke-width="3"/>',
  star: '<path d="M20 4l4.8 10 10.9 1.3-8 7.5 2.1 10.8L20 28.3l-9.8 5.3 2.1-10.8-8-7.5L15.2 14z"/>',
  banana: '<path d="M8 12c2 12 12 20 24 18 2 0 3-2 1-3-9-1-16-7-19-17-1-2-6-2-6 2z"/><path d="M30 26l5-3" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  coin: '<circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="8" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="2.5"/>',
  hat: '<path d="M8 30C12 18 18 8 28 8c3 0 4 4 2 6-3 3-5 9-5 16z"/><rect x="5" y="28" width="24" height="6" rx="3"/><circle cx="31" cy="12" r="4"/>',
  globe: '<circle cx="20" cy="17" r="12"/><rect x="11" y="29" width="18" height="6" rx="2"/>',
  train: '<rect x="6" y="14" width="20" height="13" rx="3"/><rect x="20" y="8" width="10" height="19" rx="2"/><circle cx="12" cy="31" r="4"/><circle cx="25" cy="31" r="4"/><rect x="8" y="7" width="5" height="8"/>',
  aurora: '<path d="M4 26c8-10 12 4 20-6s10-8 12-6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M4 33c8-10 12 4 20-6s10-8 12-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".6"/>',
  check: '<path d="M9 21l7 7 15-16" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
  craft: '<circle cx="11" cy="27" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/><circle cx="11" cy="13" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M15 16l19 12M15 24l19-12" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
  invader: '<path d="M10 10h4v4h12v-4h4v4h4v12h-4v4h-4v-4H14v4h-4v-4H6V14h4z"/><rect x="13" y="17" width="4" height="4" fill="#000" fill-opacity=".4"/><rect x="23" y="17" width="4" height="4" fill="#000" fill-opacity=".4"/>',
  note: '<path d="M16 28V8l16-3v19" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><circle cx="12" cy="29" r="5"/><circle cx="28" cy="25" r="5"/>',
  speech: '<path d="M6 8h28v18H18l-8 7v-7H6z" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><circle cx="20" cy="17" r="2.5"/>',
  cc: '<rect x="4" y="9" width="32" height="22" rx="5" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M17 16a4 4 0 1 0 0 8M29 16a4 4 0 1 0 0 8" fill="none" stroke="currentColor" stroke-width="3"/>',
  play: '<path d="M13 8l18 12-18 12z"/>',
  list: '<rect x="6" y="8" width="7" height="7" rx="2"/><rect x="17" y="8" width="7" height="7" rx="2"/><rect x="28" y="8" width="7" height="7" rx="2"/><rect x="6" y="20" width="7" height="7" rx="2"/><rect x="17" y="20" width="7" height="7" rx="2"/><rect x="28" y="20" width="7" height="7" rx="2"/>',
  ease: '<circle cx="20" cy="12" r="5"/><path d="M8 20h24M20 20v14M14 34l6-8 6 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
  pip: '<circle cx="14" cy="13" r="5"/><path d="M5 33c1-8 5-12 9-12s8 4 9 12z"/><circle cx="28" cy="13" r="5" opacity=".7"/><path d="M21 33c1-8 3-12 7-12s8 4 9 12z" opacity=".7"/>',
};
const PAD = {
  left: '<path d="M26 12L12 20l14 8z"/>', up: '<path d="M12 26l8-14 8 14z"/>', right: '<path d="M14 12l14 8-14 8z"/>', down: '<path d="M12 14l8 14 8-14z"/>',
  space: '<circle cx="20" cy="20" r="8" fill="none" stroke="currentColor" stroke-width="4"/>', click: '<circle cx="20" cy="20" r="8"/>',
  earth: '<path d="M20 8v12M10 20h20M13 26h14M16 32h8" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>',
};
export const LM_ICON = { 'jingle-jam': 'bell', 'midnight-launch': 'clock', 'chimney-drop': 'sleigh', 'cocoa-count': 'mug', 'tree-trim-duel': 'trees', 'robo-reindeer': 'robot', 'north-pole-post': 'mailbox' };
const svg = (body, cls = '') => `<svg class="${cls}" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">${body}</svg>`;
const ARROW = (rot) => `<svg class="hw-arrow" viewBox="0 0 40 40" aria-hidden="true" style="transform:rotate(${rot}deg)"><path d="M20 7L33 21H25V33H15V21H7Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
const DPAD = `<svg class="hw-dpad__svg" viewBox="0 0 100 100" aria-hidden="true">
  <path class="hw-dpad__base" d="M36 6h28a6 6 0 0 1 6 6v18a6 6 0 0 0 6 6h12a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H76a6 6 0 0 0-6 6v18a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V70a6 6 0 0 0-6-6H12a6 6 0 0 1-6-6V42a6 6 0 0 1 6-6h12a6 6 0 0 0 6-6V12a6 6 0 0 1 6-6z"/>
  <path data-k="up" class="hw-dpad__arm" d="M50 12l12 16H38z"/><path data-k="down" class="hw-dpad__arm" d="M50 88L38 72h24z"/>
  <path data-k="left" class="hw-dpad__arm" d="M12 50l16-12v24z"/><path data-k="right" class="hw-dpad__arm" d="M88 50L72 62V38z"/>
  <circle cx="50" cy="50" r="7" class="hw-dpad__hub"/></svg>`;

const CSS = `
@font-face{font-family:'Fredoka';src:url(${FONT_URL}) format('woff2');font-weight:300 700;font-display:swap}
.hw-shell,.hw-shell *{font-family:'Fredoka','Nunito','Varela Round',system-ui,sans-serif}
.hw-shell .s25-strip{height:62px;gap:12px}
.hw-shell .s25-view{background:#0b1240;box-shadow:inset 0 0 0 4px rgba(0,0,0,.35),0 0 0 3px var(--frame-dark,#7d0718)}
.hw-shell .s25-view::after{box-shadow:inset 0 0 0 4px rgba(31,26,46,.9),inset 0 14px 30px -10px rgba(0,0,0,.5)}
.hw-shell .s25-rail{display:none!important}
/* (1) world row */
.hw-row{display:flex;align-items:center;gap:8px;min-width:0}
.hw-badge{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--c);color:#fff;flex:none;
  box-shadow:0 0 0 3px rgba(255,255,255,.55),0 4px 10px rgba(11,18,64,.35),inset 0 -4px 0 rgba(0,0,0,.18),inset 0 3px 0 rgba(255,255,255,.3);
  transition:transform .22s cubic-bezier(.3,1.4,.5,1),width .22s,height .22s}
.hw-badge>svg{width:26px;height:26px;opacity:.72}
.hw-badge.is-played{box-shadow:0 0 0 4px #fff,0 4px 10px rgba(11,18,64,.35),inset 0 -4px 0 rgba(0,0,0,.18)}
.hw-badge.is-played>svg{opacity:1}
.hw-badge.is-here{transform:translateY(-4px) scale(1.27);z-index:2}
.hw-badge.is-next{animation:hw-breathe 1.67s ease-in-out infinite}
.hw-badge .hw-dots{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);display:flex;gap:2px}
.hw-badge .hw-dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.4)}
.hw-badge .hw-dots i.on{background:#ffdd17;box-shadow:0 0 0 1px #7d0718}
.hw-badge .hw-padmark{position:absolute;top:-7px;right:-7px;width:18px;height:18px;border-radius:50%;background:#fff;color:${INK};display:grid;place-items:center;box-shadow:0 2px 4px rgba(0,0,0,.3)}
.hw-badge .hw-padmark svg{width:14px;height:14px}
.hw-badge .hw-compass{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px 0 0 -31px;pointer-events:none;display:none}
.hw-badge.is-next .hw-compass{display:block}
.hw-compass .hw-arrow{position:absolute;left:50%;top:-6px;width:20px;height:20px;margin-left:-10px;color:#ffcf33;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 6px #ffcf33)}
.hw-badge .hw-check{position:absolute;inset:0;display:grid;place-items:center;border-radius:50%;background:#2ab573;color:#fff;animation:hw-pop .9s ease-out forwards;pointer-events:none}
.hw-badge .hw-check svg{width:28px;height:28px}
@keyframes hw-pop{0%{transform:scale(.2);opacity:0}25%{transform:scale(1.15);opacity:1}70%{opacity:1}100%{transform:scale(1);opacity:0}}
.hw-count{display:flex;align-items:center;gap:6px;margin-left:6px;padding:4px 14px 4px 8px;border-radius:999px;background:#fff;color:${INK};
  font-weight:600;font-size:24px;line-height:1;box-shadow:0 5px 14px rgba(11,18,64,.3),inset 0 -3px 0 rgba(31,26,46,.08)}
.hw-count svg{width:24px;height:24px;color:#ffdd17;filter:drop-shadow(0 1px 0 #b07a00)}
.hw-count .d{display:inline-block;width:.62em;text-align:center}
.hw-tkeys{display:flex;gap:10px;margin-left:auto}
/* keycaps */
.hw-key{position:relative;display:grid;place-items:center;min-width:40px;height:40px;padding:0 8px;border-radius:12px;background:#fff;color:${INK};
  font-weight:600;font-size:16px;line-height:1;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3);transition:transform .08s,box-shadow .08s,background .12s;cursor:pointer;border:0}
.hw-key svg{width:24px;height:24px}
.hw-key.is-lit,.hw-key:active{background:#ffdd17;transform:translateY(4px);box-shadow:0 1px 0 #c9cede,0 3px 8px rgba(11,18,64,.3)}
.hw-key:focus-visible{outline:3px solid #ffcf33;outline-offset:3px}
.hw-stick{position:absolute;z-index:8;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle,rgba(255,255,255,.18),rgba(255,255,255,.08) 62%,transparent 64%);box-shadow:inset 0 0 0 3px rgba(255,255,255,.55)}
.hw-stick[hidden]{display:none}
.hw-stick i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:#fff;box-shadow:0 4px 10px rgba(11,18,64,.35)}
.hw-play{appearance:none;border:0;cursor:pointer;pointer-events:auto;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;color:#fff;
  background:var(--c,#2ab573);box-shadow:0 0 0 5px #fff,0 6px 0 5px rgba(31,26,46,.35),0 10px 20px rgba(11,18,64,.4);animation:hw-playbob 1.1s ease-in-out infinite}
.hw-play svg{width:34px;height:34px;margin-left:4px}
@keyframes hw-playbob{50%{transform:translateY(-6px) scale(1.06)}}
/* (3) rail */
.hw-rail{flex:none;order:2;width:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:6px 0}
.hw-rbtn{appearance:none;border:0;padding:0;background:none;cursor:pointer;position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;color:#fff;transition:transform .22s cubic-bezier(.3,1.4,.5,1),opacity .2s,filter .2s}
.hw-rbtn:focus-visible{outline:3px solid #ffcf33;outline-offset:4px;border-radius:16px}
.hw-rbtn .lbl{font-weight:600;font-size:18px;letter-spacing:.02em;color:#fff;text-shadow:0 2px 0 #7d0718}
.hw-dpad{width:92px;height:92px;touch-action:none}
.hw-dpad__svg{width:100%;height:100%;filter:drop-shadow(0 5px 0 #c9cede) drop-shadow(0 8px 10px rgba(11,18,64,.4))}
.hw-dpad__base{fill:#fff}
.hw-dpad__arm{fill:${INK};transition:fill .1s}
.hw-dpad__arm.is-lit{fill:#ec1b31}
.hw-dpad__hub{fill:#e7e9f2}
.hw-rail.is-clip .hw-dpad{transform:scale(.72)}
.hw-rail.is-learn .hw-dpad__svg{animation:hw-breathe 1.25s ease-in-out infinite}
.hw-space{width:84px;height:44px;border-radius:14px;background:#fff;color:${INK};display:grid;place-items:center;font-weight:600;font-size:16px;
  box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3);transition:all .22s cubic-bezier(.3,1.4,.5,1)}
.hw-rail.is-walk .hw-space{opacity:.55;transform:scale(.85)}
.hw-rail.is-clip .hw-space{width:92px;height:76px;border-radius:18px;font-size:30px;font-weight:700;color:#fff;background:linear-gradient(#8ec640,#6fae2a);
  -webkit-text-stroke:2px #3f6e12;paint-order:stroke fill;box-shadow:0 6px 0 #4f8a1a,0 10px 18px rgba(11,18,64,.4);animation:hw-breathe 1.25s ease-in-out infinite}
.hw-rail.is-clip.is-wait .hw-space{background:linear-gradient(#c9cede,#aab0c2);-webkit-text-stroke:2px #6b7186;box-shadow:0 6px 0 #8f97ad,0 10px 18px rgba(11,18,64,.3);animation:none}
.hw-space .sub{display:none;font-size:12px;font-weight:600;-webkit-text-stroke:0;color:#fff;opacity:.9;margin-top:-6px}
.hw-rail.is-clip .hw-space .sub{display:block}
.hw-click{width:62px;height:62px;border-radius:50%;background:#fff;color:${INK};display:grid;place-items:center;font-weight:600;font-size:13px;
  box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3);transition:all .2s}
.hw-click .chev{position:absolute;right:-6px;top:50%;margin-top:-10px;width:20px;height:20px;border-radius:50%;background:#ffcf33;color:${INK};display:grid;place-items:center}
.hw-click .chev svg{width:12px;height:12px}
.hw-rail.is-clip .hw-click{transform:scale(.8)}
.hw-rbtn.is-lit .hw-space,.hw-rbtn.is-lit .hw-click{transform:translateY(4px) scale(.96);background:#ffdd17;box-shadow:0 1px 0 #c9cede}
.hw-rail.is-hidden .hw-rbtn{opacity:0;pointer-events:none}
/* touch screens: drag to walk, tap for SPACE, tap a world to zip there; the pad and buttons are for keys and Makey */
@media (pointer:coarse){.hw-rail{display:none!important}}
@media (orientation:portrait) and (max-width:600px){.hw-rail{width:auto;flex-direction:row;padding:4px 0 8px}}
.hw-rail .is-scan{outline:5px solid #ffcf33;outline-offset:6px;border-radius:18px}
.hw-rbtn .hw-ripple{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px;border-radius:50%;border:2px solid #f16921;box-shadow:0 0 0 6px transparent,inset 0 0 0 2px #ffdd17;opacity:0;pointer-events:none}
.hw-rbtn.is-lit .hw-ripple{animation:hw-ripple .45s ease-out}
@keyframes hw-ripple{0%{transform:scale(1);opacity:1}100%{transform:scale(11);opacity:0}}
/* (2) GO prompt */
.hw-go{display:none!important;position:absolute;left:50%;bottom:22px;display:flex;flex-direction:column;gap:6px;padding:14px 18px 12px 16px;border-radius:22px;background:#fff;color:${INK};
  box-shadow:0 10px 28px rgba(11,18,64,.35),inset 0 2px 0 rgba(255,255,255,.9),inset 0 -4px 0 rgba(31,26,46,.08);
  transform:translate(-50%,140%);opacity:0;transition:transform .22s cubic-bezier(.3,1.4,.5,1),opacity .15s;pointer-events:none;z-index:4}
.hw-go.is-on{transform:translate(-50%,0);opacity:1}
.hw-go.dock-left{left:24px;transform:translate(0,140%)}.hw-go.dock-left.is-on{transform:none}
.hw-go.dock-right{left:auto;right:24px;transform:translate(0,140%)}.hw-go.dock-right.is-on{transform:none}
.hw-go__top{display:flex;align-items:center;gap:14px}
.hw-go__badge{width:52px;height:52px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;flex:none;box-shadow:0 0 0 3px #fff,0 0 0 5px var(--c),inset 0 -4px 0 rgba(0,0,0,.18)}
.hw-go__badge svg{width:32px;height:32px}
.hw-go__name{font-weight:700;font-size:34px;line-height:1.1;white-space:nowrap}
.hw-go__stars{display:flex;gap:2px;margin-top:2px}
.hw-go__stars svg{width:20px;height:20px;color:#e3e5ee}
.hw-go__stars svg.on{color:#ffdd17;filter:drop-shadow(0 1px 0 #b07a00)}
.hw-go__btn{display:flex;align-items:center;gap:10px;margin-left:12px;padding:8px 18px 8px 8px;border-radius:18px;background:linear-gradient(#8ec640,#6fae2a);
  box-shadow:0 6px 0 #4f8a1a,0 10px 18px rgba(11,18,64,.3);color:#fff;font-weight:700;font-size:30px;-webkit-text-stroke:2px #3f6e12;paint-order:stroke fill;animation:hw-breathe 1.25s ease-in-out infinite}
.hw-go__btn .hw-key{height:36px;font-size:15px;-webkit-text-stroke:0;box-shadow:0 4px 0 #c9cede}
.hw-go.is-wait .hw-go__btn{background:linear-gradient(#c9cede,#aab0c2);box-shadow:0 6px 0 #8f97ad;-webkit-text-stroke:2px #6b7186;animation:none}
.hw-go__diy{display:flex;align-items:center;gap:8px;font-weight:500;font-size:20px;line-height:1.35;color:#5a5670;padding-left:4px}
.hw-go__diy svg{width:22px;height:22px;color:#f16921;flex:none}
.hw-go__diy.is-hi{color:${INK};background:#fff4c2;border-radius:10px;padding:2px 8px}
.hw-go__p2{display:none;align-items:center;gap:6px;margin-left:8px;color:#2ab573}
.hw-go__p2 svg{width:26px;height:26px}
/* ribbon sign */
.hw-sign{position:relative;display:flex;align-items:center;gap:10px;padding:6px 26px 9px 10px;transform:rotate(-3deg);animation:hw-in .25s cubic-bezier(.3,1.4,.5,1)}
.hw-sign::before{content:'';position:absolute;inset:6px -8px -4px 14px;background:#ffdd17;transform:rotate(7deg);clip-path:polygon(0 0,100% 0,96% 50%,100% 100%,0 100%,4% 50%);z-index:-2}
.hw-sign::after{content:'';position:absolute;inset:0;background:var(--rib,#f16921);clip-path:polygon(0 0,100% 0,95% 50%,100% 100%,0 100%,3% 50%);z-index:-1;box-shadow:inset 0 -3px 0 rgba(0,0,0,.15)}
.hw-sign__disc{width:38px;height:38px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;box-shadow:0 0 0 3px #fff}
.hw-sign__disc svg{width:24px;height:24px}
.hw-sign__name{font-weight:600;font-size:26px;line-height:1.1;color:#fff;-webkit-text-stroke:3px #7d0718;paint-order:stroke fill;text-shadow:0 3px 0 rgba(125,7,24,.55),0 8px 18px rgba(11,18,64,.35)}
.hw-sign__dots{position:absolute;left:58px;bottom:-12px;display:flex;gap:3px}
.hw-sign__dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 1.5px #7d0718}
.hw-sign__dots i.on{background:#ffdd17}
@keyframes hw-in{0%{transform:rotate(-3deg) scale(.4);opacity:0}100%{transform:rotate(-3deg) scale(1);opacity:1}}
/* shouts, toasts, pins */
.hw-shell .s25-shout{font-family:'Fredoka',system-ui,sans-serif;font-weight:700;font-size:var(--sz,40px);color:#fff;-webkit-text-stroke:3px #7d0718;paint-order:stroke fill;
  text-shadow:0 3px 0 rgba(125,7,24,.55),0 8px 18px rgba(11,18,64,.35)}
.hw-toast{position:absolute;left:18px;top:14px;display:flex;align-items:center;gap:10px;padding:6px 18px 6px 8px;border-radius:999px;background:#fff;color:${INK};
  font-weight:600;font-size:22px;box-shadow:0 5px 14px rgba(11,18,64,.3);transform:translateY(-140%);opacity:0;transition:transform .22s cubic-bezier(.3,1.4,.5,1),opacity .15s;z-index:5}
.hw-toast.is-on{transform:none;opacity:1}
.hw-toast .ic{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--c,#ec1b31);color:#fff}
.hw-toast .ic svg{width:24px;height:24px}
.hw-toast.is-pink .ic{background:#f84bf7}
.hw-counter{position:absolute;left:18px;top:14px;display:flex;align-items:center;gap:8px;padding:4px 16px 4px 6px;border-radius:999px;background:#fff;color:${INK};
  font-weight:600;font-size:24px;box-shadow:0 5px 14px rgba(11,18,64,.3);transform:translateY(-140%);opacity:0;transition:transform .22s cubic-bezier(.3,1.4,.5,1),opacity .15s;z-index:5}
.hw-counter.is-on{transform:none;opacity:1}
.hw-counter svg{width:30px;height:30px;color:#ffdd17;filter:drop-shadow(0 1px 0 #b07a00)}
.hw-counter.is-gelt svg{color:#2ea8ff;filter:none}
.hw-pin{display:flex;flex-direction:column;align-items:center;gap:4px;animation:hw-in .25s ease-out}
.hw-pin .hw-key svg{width:22px;height:22px}
.hw-pin .w{font-weight:600;font-size:20px;color:#fff;-webkit-text-stroke:3px #7d0718;paint-order:stroke fill}
.hw-pin .dp{width:58px;height:58px}
.hw-bob{animation:hw-bob 1.25s ease-in-out infinite}
.hw-cross{display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(3,44px);gap:12px;place-items:center}
.hw-cross [data-k=up]{grid-area:1/2}.hw-cross [data-k=left]{grid-area:2/1}.hw-cross [data-k=right]{grid-area:2/3}.hw-cross [data-k=down]{grid-area:3/2}
.hw-nk{pointer-events:auto;width:42px;min-width:0;padding:0;animation:hw-press 2.4s ease-in-out infinite}
.hw-nk--solo{width:auto;padding:0 14px;height:44px;font-size:17px;animation-duration:1.1s}
.hw-cross [data-k=right]{animation-delay:.6s}.hw-cross [data-k=down]{animation-delay:1.2s}.hw-cross [data-k=left]{animation-delay:1.8s}
@keyframes hw-press{0%,30%,100%{transform:none;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3)}
  10%,20%{transform:translateY(5px);background:#ffdd17;box-shadow:0 0 0 #c9cede,0 3px 6px rgba(11,18,64,.3)}}
.hw-nk--solo{animation-name:hw-press1}
@keyframes hw-press1{0%,55%,100%{transform:none;box-shadow:0 5px 0 #c9cede,0 8px 14px rgba(11,18,64,.3)}
  20%,40%{transform:translateY(5px);background:#ffdd17;box-shadow:0 0 0 #c9cede,0 3px 6px rgba(11,18,64,.3)}}
@media (prefers-reduced-motion:reduce){.hw-nk{animation:none}}
@keyframes hw-bob{50%{transform:translateY(-6px)}}
.hw-skip{position:absolute;right:16px;bottom:14px;display:flex;align-items:center;gap:8px;opacity:.85;z-index:4}
.hw-hero{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.6);opacity:0;padding:26px 42px 30px;border-radius:60px;background:#fff;color:${INK};
  font-weight:700;font-size:56px;line-height:1;white-space:nowrap;box-shadow:0 10px 28px rgba(11,18,64,.35),-40px 50px 0 -28px #fff,-70px 80px 0 -36px #fff;transition:all .35s cubic-bezier(.3,1.4,.5,1);z-index:6}
.hw-hero.is-on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.hw-num{position:absolute;left:0;top:0;font-weight:700;font-size:34px;color:#fff;-webkit-text-stroke:3px #0b5d52;paint-order:stroke fill;animation:hw-num 1s ease-out forwards;pointer-events:none}
@keyframes hw-num{0%{transform:translate(-50%,-50%) scale(.4);opacity:0}25%{transform:translate(-50%,-60%) scale(1.15);opacity:1}100%{transform:translate(-50%,-160%) scale(1);opacity:0}}
.hw-fade{position:absolute;inset:0;pointer-events:none;opacity:0;z-index:3}
.hw-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(26,20,80,.45));display:none}
.hw-shell[data-tier=low] .hw-vig{display:block}
/* menu */
.hw-menu{position:absolute;inset:0;display:grid;place-items:center;background:rgba(11,18,64,.45);z-index:8;opacity:0;transition:opacity .15s;pointer-events:none}
.hw-menu.is-on{opacity:1;pointer-events:auto}
.hw-menu__box{width:min(560px,92%);max-height:92%;overflow:auto;padding:18px 18px 14px;border-radius:22px;background:#fff;color:${INK};box-shadow:0 10px 28px rgba(11,18,64,.35)}
.hw-menu__keys{display:flex;justify-content:center;gap:16px;align-items:center;margin-bottom:10px;font-weight:600;font-size:18px;color:#5a5670}
.hw-menu__keys span{display:flex;align-items:center;gap:6px}
.hw-mi{display:flex;align-items:center;gap:12px;width:100%;padding:7px 12px;border-radius:14px;border:0;background:none;color:${INK};font-weight:600;font-size:22px;text-align:left;cursor:pointer}
.hw-mi .ic{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--c,#ececf3);color:#fff;flex:none}
.hw-mi .ic svg{width:22px;height:22px}
.hw-mi .ic.ink{color:${INK}}
.hw-mi .st{margin-left:auto;display:flex;gap:2px}.hw-mi .st svg{width:18px;height:18px;color:#e3e5ee}.hw-mi .st svg.on{color:#ffdd17}
.hw-mi .val{margin-left:auto;font-size:18px;color:#5a5670}
.hw-mi.is-sel{background:#fff4c2;box-shadow:inset 0 0 0 3px #ffcf33}
.hw-menu hr{border:0;border-top:2px solid #eceef4;margin:6px 4px}
@keyframes hw-breathe{50%{transform:scale(1.05)}}
.hw-shell[data-motion=reduced] *{animation:none!important;transition-duration:.12s!important}
.hw-shell[data-motion=reduced] .hw-sign{transform:rotate(-3deg)}
/* host bar while the world is mounted (approved deviation from STYLE §2.1) */
.mmk.world-on .mmk-hud{font-family:'Fredoka',system-ui,sans-serif}
.mmk.world-on .mmk-hud__title{font-size:0;width:44px;height:44px;flex:none;border-radius:12px;background:#fff center/34px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cpath d='M6 12h28l-3 20H9z' fill='%23c9cede'/%3E%3Cpath d='M8 8h24l2 6H6z' fill='%23f4f6fb' stroke='%239aa1b2'/%3E%3Cpath d='M12 9c4 4 12 4 16-1' stroke='%23ffdd17' stroke-width='4' fill='none' stroke-linecap='round'/%3E%3C/svg%3E");box-shadow:0 4px 0 #c9cede}
.mmk.world-on .mmk-hud__level,.mmk.world-on .mmk-hud__score,.mmk.world-on .mmk-hud__stars{display:none}
/* phone held upright (the game is turned sideways, so the bar is shorter): tighter still */
@media (orientation:portrait) and (max-width:600px){
  .hw-shell .s25-strip{gap:3px!important}
  .hw-shell .hw-badge{width:27px!important;height:27px!important}
  .hw-shell .hw-badge>svg{width:16px!important;height:16px!important}
  .hw-shell .hw-key,.hw-shell .s25-strip .mmk-iconbtn,.hw-shell .s25-strip .arcade-back{min-width:28px!important;width:28px!important;height:28px!important;min-height:28px!important;padding:4px!important}
  .hw-shell .hw-count{font-size:15px!important;padding:2px 7px 2px 4px!important;flex:none}
}
@media (max-height:520px),(max-width:600px){
  .hw-shell .s25-strip{height:44px;gap:6px}
  .hw-badge{width:32px;height:32px}
  .hw-badge>svg{width:19px;height:19px}
  .hw-badge .hw-padmark{width:14px;height:14px;top:-5px;right:-5px}
  .hw-badge .hw-padmark svg{width:11px;height:11px}
  .hw-badge .hw-compass{width:46px;height:46px;margin:-23px 0 0 -23px}
  .hw-row{gap:5px}
  .hw-count{font-size:17px;padding:3px 10px 3px 6px}
  .hw-count svg{width:18px;height:18px}
  .hw-key{min-width:32px;height:32px;border-radius:10px;box-shadow:0 3px 0 #c9cede}
  .hw-key svg{width:20px;height:20px}
  .hw-rail{gap:8px;padding:2px 0}
  .hw-dpad{width:104px;height:104px}
  .hw-rail{width:108px}
  .hw-space{width:70px;height:36px;font-size:14px}
  .hw-rail.is-clip .hw-space{width:76px;height:58px;font-size:22px}
  .hw-rbtn .lbl{font-size:14px}
  .hw-go{zoom:.72}
}

`;

/** createUI(S, kit, { places, press(key, ms), hold(key, on) }) → the DOM API. */
export function createUI(S, kit, o) {
  const doc = S.view.ownerDocument, win = doc.defaultView;
  const PL = o.places;
  const css = doc.createElement('style'); css.textContent = CSS; doc.head.appendChild(css);
  S.shell.classList.add('hw-shell');
  if (kit.el) kit.el.classList.add('world-on');
  const mk = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const strip = S.shell.querySelector('.s25-strip');
  const hudEl = strip.querySelector('.s25-hud');
  const offs = [];

  // ───────── (1) world row ─────────
  const row = mk('div', 'hw-row'); row.setAttribute('role', 'list'); row.setAttribute('aria-label', 'The seven worlds');
  const badges = {};
  for (const p of PL) {
    const b = mk('div', 'hw-badge', svg(ICON[LM_ICON[p.id]]) + `<span class="hw-padmark">${svg(PAD[p.pad])}</span><span class="hw-dots"><i></i><i></i><i></i></span><span class="hw-compass">${ARROW(0)}</span>`);
    b.style.setProperty('--c', p.color); b.setAttribute('role', 'listitem'); b.setAttribute('aria-label', p.title); b.title = p.title;
    row.appendChild(b); badges[p.id] = b;
    b.style.cursor = 'pointer'; b.addEventListener('click', () => { if (o.zip) o.zip(p.id); });   // tap a world: Kip zips there
  }
  const count = mk('div', 'hw-count'); count.setAttribute('role', 'listitem'); count.setAttribute('aria-label', 'Worlds played');
  row.appendChild(count);
  hudEl.appendChild(row);
  const tk = mk('div', 'hw-tkeys');
  const keyF = mk('button', 'hw-key', svg(ICON.speech)); keyF.type = 'button'; keyF.setAttribute('aria-label', 'Hint (F)'); keyF.title = 'Hint (F)';
  const keyG = mk('button', 'hw-key', svg('<circle cx="10" cy="20" r="4"/><circle cx="20" cy="20" r="4"/><circle cx="30" cy="20" r="4"/>')); keyG.type = 'button'; keyG.setAttribute('aria-label', 'Menu (G)'); keyG.title = 'Menu (G)';
  keyF.addEventListener('click', () => { o.press('f', 90); kit.focus && kit.focus(); });
  keyG.addEventListener('click', () => { o.press('g', 90); kit.focus && kit.focus(); });
  tk.append(keyF, keyG);
  strip.querySelector('.s25-transport').appendChild(tk);

  // ───────── (3) rail ─────────
  const rail = mk('div', 'hw-rail is-walk'); rail.setAttribute('aria-label', 'Keys');
  const bDpad = mk('div', 'hw-rbtn hw-rbtn--dpad', `<div class="hw-dpad">${DPAD}</div><span class="lbl" hidden>WALK</span>`);
  bDpad.setAttribute('role', 'group'); bDpad.setAttribute('aria-label', 'Walk: arrows');
  const bSpace = mk('button', 'hw-rbtn', '<span class="hw-ripple"></span><div class="hw-space"><span class="w">SPACE</span><span class="sub">SPACE</span></div>');
  bSpace.type = 'button'; bSpace.setAttribute('aria-label', 'SPACE');
  const bClick = mk('button', 'hw-rbtn', `<span class="hw-ripple"></span><div class="hw-click">CLICK<span class="chev">${svg(PAD.right)}</span></div>`);
  bClick.type = 'button'; bClick.setAttribute('aria-label', 'CLICK: next world');
  rail.append(bDpad, bSpace, bClick);
  rail.setAttribute('data-keys-ignore', '');   // a touch on the rail is never also a CLICK on the scene
  // touchscreens: a finger on the scene is not CLICK (it zipped Kip away by accident); the rail's CLICK button is
  try { if (S.view && win.matchMedia && win.matchMedia('(pointer: coarse)').matches) S.view.setAttribute('data-keys-ignore', ''); } catch (_) { /* old browser */ }
  S.shell.insertBefore(rail, S.shell.firstChild);
  const arms = {}; bDpad.querySelectorAll('.hw-dpad__arm').forEach((a) => { arms[a.dataset.k] = a; });
  // D-pad: the WHOLE pad is the touch area (a thumb rarely lands on the small arrow shapes). The direction comes from
  // where the finger is relative to the pad's centre, and it follows the finger as it slides (diagonals too).
  // Directions are measured along the pad's own up/right axes, so it also works when the page is turned sideways.
  const padEl = bDpad.querySelector('.hw-dpad') || bDpad;
  padEl.style.cursor = 'pointer'; padEl.style.touchAction = 'none';
  const padHeld = new Set(), padPtrs = new Set();
  const ctr = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  function padSet(want) {
    for (const k of [...padHeld]) if (!want.has(k)) { padHeld.delete(k); o.hold(k, false); }
    for (const k of want) if (!padHeld.has(k)) { padHeld.add(k); o.hold(k, true); }
  }
  function padAim(e) {
    const [cx, cy] = ctr(padEl);
    const [ux, uy] = ctr(arms.up), [rx, ry] = ctr(arms.right);
    let ax = ux - cx, ay = uy - cy, bx = rx - cx, by = ry - cy;
    const al = Math.hypot(ax, ay) || 1, bl = Math.hypot(bx, by) || 1; ax /= al; ay /= al; bx /= bl; by /= bl;
    const dx = e.clientX - cx, dy = e.clientY - cy, len = Math.hypot(dx, dy);
    const want = new Set();
    if (len > 6) {
      const u = (dx * ax + dy * ay) / len, r = (dx * bx + dy * by) / len;
      if (u > 0.38) want.add('up'); else if (u < -0.38) want.add('down');
      if (r > 0.38) want.add('right'); else if (r < -0.38) want.add('left');
    }
    padSet(want);
  }
  padEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); try { padEl.setPointerCapture(e.pointerId); } catch (_) { /* old */ }
    padPtrs.add(e.pointerId); padAim(e);
  });
  padEl.addEventListener('pointermove', (e) => { if (padPtrs.has(e.pointerId)) padAim(e); });
  const padEnd = (e) => { if (padPtrs.delete(e.pointerId) && !padPtrs.size) padSet(new Set()); };
  padEl.addEventListener('pointerup', padEnd); padEl.addEventListener('pointercancel', padEnd); padEl.addEventListener('lostpointercapture', padEnd);
  // Drag to walk (touch): put a thumb anywhere on the scene and drag the way Kip should go. A soft ring appears
  // where the thumb landed and a knob follows it. Screen-up is "up" (the camera always looks north), so it also works
  // when the page is turned sideways on an upright phone (the drag is mapped back through that rotation).
  const stick = mk('div', 'hw-stick'); stick.innerHTML = '<i></i>'; stick.hidden = true; S.view.appendChild(stick);
  const knob = stick.firstChild;
  const stickHeld = new Set(); let stickId = null, sx0 = 0, sy0 = 0;
  const stickSet = (want) => {
    for (const k of [...stickHeld]) if (!want.has(k)) { stickHeld.delete(k); o.hold(k, false); }
    for (const k of want) if (!stickHeld.has(k)) { stickHeld.add(k); o.hold(k, true); }
  };
  const pageRot = () => {   // the page's own turn (play/index.html rotates #game 90° on upright phones)
    try { const g = doc.getElementById('game'); const t = g && win.getComputedStyle(g).transform; if (t && t !== 'none') { const m = new win.DOMMatrixReadOnly(t); return [m.a, m.b, m.c, m.d]; } } catch (_) { /* none */ }
    return [1, 0, 0, 1];
  };
  let rot = [1, 0, 0, 1], t0 = 0, moved = false;
  const toLocal = (dx, dy) => { const [a, b, c, d] = rot; const det = a * d - b * c || 1; return [(d * dx - c * dy) / det, (-b * dx + a * dy) / det]; };
  const viewXY = (e) => { const r = S.view.getBoundingClientRect(); return toLocal(e.clientX - r.left - (r.width / 2), e.clientY - r.top - (r.height / 2)); };
  S.view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || stickId !== null) return;
    if (e.target.closest && e.target.closest('button, a, .s25-pin, .hw-rail')) return;
    e.preventDefault(); try { S.view.setPointerCapture(e.pointerId); } catch (_) { /* old */ }
    rot = pageRot(); stickId = e.pointerId; sx0 = e.clientX; sy0 = e.clientY; t0 = win.performance.now(); moved = false;
    const [lx, ly] = viewXY(e);
    stick.style.left = `calc(50% + ${lx}px)`; stick.style.top = `calc(50% + ${ly}px)`; knob.style.transform = ''; stick.hidden = false;
  });
  S.view.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const [dx, dy] = toLocal(e.clientX - sx0, e.clientY - sy0), len = Math.hypot(dx, dy);
    const k = Math.min(1, 34 / (len || 1)); knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const want = new Set();
    if (len > 12) {
      moved = true;
      const ux = dx / len, uy = dy / len;
      if (uy < -0.38) want.add('up'); else if (uy > 0.38) want.add('down');
      if (ux > 0.38) want.add('right'); else if (ux < -0.38) want.add('left');
    }
    stickSet(want);
  });
  const stickEnd = (e) => {
    if (e.pointerId !== stickId) return; stickId = null; stick.hidden = true; stickSet(new Set());
    // a tap (no drag) is SPACE: hop, or step into the game Kip is standing on
    if (e.type === 'pointerup' && !moved && win.performance.now() - t0 < 400) o.press('space', 90);
  };
  S.view.addEventListener('pointerup', stickEnd); S.view.addEventListener('pointercancel', stickEnd); S.view.addEventListener('lostpointercapture', stickEnd);
  bSpace.addEventListener('click', () => { o.press('space', 90); kit.focus && kit.focus(); });
  bClick.addEventListener('click', () => { o.press('click', 90); kit.focus && kit.focus(); });
  const railItems = { dpad: bDpad, space: bSpace, click: bClick };
  if (kit.scan) {
    offs.push(kit.scan.use({
      items() { return [{ key: 'up', el: arms.up, hold: true }, { key: 'down', el: arms.down, hold: true }, { key: 'left', el: arms.left, hold: true }, { key: 'right', el: arms.right, hold: true }, { key: 'space', el: bSpace }, { key: 'click', el: bClick }]; },
      active: () => !menuOpen,
    }));
  }

  // ───────── (2) GO prompt ─────────
  const go = mk('div', 'hw-go'); go.setAttribute('aria-hidden', 'true');
  go.innerHTML = `<div class="hw-go__top"><div class="hw-go__badge"></div><div><div class="hw-go__name"></div><div class="hw-go__stars"></div></div>
    <div class="hw-go__btn"><span class="hw-key">SPACE</span>GO</div><span class="hw-go__p2">${svg(ICON.pip)}</span></div>
    <div class="hw-go__diy">${svg(ICON.craft)}<span></span></div>`;
  S.view.appendChild(go);
  const goEls = { badge: go.querySelector('.hw-go__badge'), name: go.querySelector('.hw-go__name'), stars: go.querySelector('.hw-go__stars'), diy: go.querySelector('.hw-go__diy'), diyT: go.querySelector('.hw-go__diy span'), p2: go.querySelector('.hw-go__p2') };
  const starRow = (n) => [0, 1, 2].map((i) => svg(ICON.star, i < n ? 'on' : '')).join('');

  // ───────── overlays ─────────
  const fade = mk('div', 'hw-fade'); S.view.appendChild(fade);
  const vig = mk('div', 'hw-vig'); S.view.appendChild(vig);
  const toastEl = mk('div', 'hw-toast'); toastEl.setAttribute('role', 'status'); S.view.appendChild(toastEl);
  const counterEl = mk('div', 'hw-counter'); S.view.appendChild(counterEl);
  const skip = mk('div', 'hw-skip', `<span class="hw-key">${svg(ICON.play)}</span>`); skip.hidden = true; skip.setAttribute('aria-hidden', 'true'); S.view.appendChild(skip);
  const hero = mk('div', 'hw-hero'); S.view.appendChild(hero);
  const live = mk('div'); live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)'; S.view.appendChild(live);

  // sign (nearest only) and the WALK pin
  let signId = null;
  const signEl = mk('div', 'hw-sign');
  const signPin = S.pin(signEl, [0, -99, 0], { anchor: 'bottom', offset: [0, -8] }); signPin.show(false);
  // touch screens: a round PLAY button bobs over Kip while he stands on a game's mat (tap it, or anywhere, to go in)
  const playEl = mk('button', 'hw-play'); playEl.type = 'button'; playEl.setAttribute('aria-label', 'Play');
  playEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l12 7-12 7z" fill="currentColor"/></svg>';
  playEl.addEventListener('click', () => { o.press('space', 90); });
  const playPin = S.pin(playEl, [0, -99, 0], { anchor: 'bottom', offset: [0, -70] }); playPin.show(false);
  let goP = null;
  const coarse = () => !!(win.matchMedia && win.matchMedia('(pointer:coarse)').matches);
  signEl.style.pointerEvents = 'auto'; signEl.style.cursor = 'pointer';
  signEl.addEventListener('click', () => { if (signId && o.zip) o.zip(signId, true); });   // tap the sign: go there, or in
  // the wordless nudge: four keycaps around Kip take turns pressing down; tap one to walk that way
  const walkEl = mk('div', 'hw-pin hw-cross', ['up', 'left', 'right', 'down'].map((k) => `<button type="button" class="hw-key hw-nk" data-k="${k}" aria-label="${k}">${svg(PAD[k])}</button>`).join(''));
  walkEl.querySelectorAll('button').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); o.press(b.dataset.k, 380); }); });
  const walkPin = S.pin(walkEl, [0, -99, 0], { anchor: 'center', offset: [0, 0] }); walkPin.show(false);
  const spaceEl = mk('div', 'hw-pin', '<button type="button" class="hw-key hw-nk hw-nk--solo" aria-label="SPACE">SPACE</button>');
  spaceEl.querySelector('button').addEventListener('pointerdown', (e) => { e.preventDefault(); o.press('space', 90); });
  const spacePin = S.pin(spaceEl, [0, -99, 0], { anchor: 'bottom', offset: [0, -6] }); spacePin.show(false);

  // ───────── menu ─────────
  const menu = mk('div', 'hw-menu'); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Menu');
  const box = mk('div', 'hw-menu__box');
  box.innerHTML = `<div class="hw-menu__keys"><span><span class="hw-key">${svg(PAD.up)}</span><span class="hw-key">${svg(PAD.down)}</span></span><span><span class="hw-key">SPACE</span>GO</span><span><span class="hw-key">G</span>${svg('<path d="M10 10l20 20M30 10L10 30" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>').replace('<svg ', '<svg style="width:22px;height:22px" ')}</span></div><div class="hw-menu__list"></div>`;
  menu.appendChild(box); S.view.appendChild(menu);
  const listEl = box.querySelector('.hw-menu__list');
  let menuOpen = false, menuItems = [], menuSel = 0, menuPick = null;
  function renderMenu() {
    listEl.innerHTML = '';
    menuItems.forEach((it, i) => {
      if (it.sep) { listEl.appendChild(mk('hr')); return; }
      const b = mk('button', 'hw-mi' + (i === menuSel ? ' is-sel' : ''));
      b.type = 'button';
      b.innerHTML = `<span class="ic${it.ink ? ' ink' : ''}" style="--c:${it.color || '#ececf3'}">${svg(ICON[it.icon] || ICON.star)}</span><span>${it.label}</span>` +
        (it.stars != null ? `<span class="st">${starRow(it.stars)}</span>` : '') + (it.value != null ? `<span class="val">${it.value}</span>` : '');
      b.addEventListener('click', () => { menuSel = i; renderMenu(); if (menuPick) menuPick(menuItems[i]); });
      listEl.appendChild(b);
    });
  }

  let toastT = 0, counterT = 0;
  const api = {
    el: { rail, go, fade },
    setCount(n) { count.innerHTML = svg(ICON.star) + `<span class="d">${n}</span>/<span class="d">7</span>`; count.setAttribute('aria-label', `${n} of 7 worlds played`); },
    setBadge(id, { played, stars, here, next, angle }) {
      const b = badges[id]; if (!b) return;
      b.classList.toggle('is-played', !!played); b.classList.toggle('is-here', !!here); b.classList.toggle('is-next', !!next);
      b.querySelectorAll('.hw-dots i').forEach((d, i) => d.classList.toggle('on', i < (stars || 0)));
      if (next && angle != null) { const c = b.querySelector('.hw-compass'); c.style.transform = `rotate(${Math.round(angle)}deg)`; }
    },
    checkPop(id) { const b = badges[id]; if (!b) return; const c = mk('span', 'hw-check', svg(ICON.check)); b.appendChild(c); win.setTimeout(() => c.remove(), 950); },
    badgeRect(id) { const b = badges[id]; return b ? b.getBoundingClientRect() : null; },
    viewRect() { return S.view.getBoundingClientRect(); },
    rail(mode, o2 = {}) {
      rail.classList.toggle('is-walk', mode === 'walk'); rail.classList.toggle('is-clip', mode === 'clip'); rail.classList.toggle('is-hidden', mode === 'hidden');
      rail.classList.toggle('is-wait', !!o2.wait); rail.classList.toggle('is-learn', !!o2.learn);
      bDpad.querySelector('.lbl').hidden = !o2.learn;
      bSpace.querySelector('.w').textContent = mode === 'clip' ? 'GO' : 'SPACE';
      bSpace.setAttribute('aria-label', mode === 'clip' ? 'GO (SPACE)' : 'SPACE: hop');
    },
    lit(key, on) {
      if (arms[key]) arms[key].classList.toggle('is-lit', on);
      const b = key === 'space' ? bSpace : key === 'click' ? bClick : null;
      if (b) { if (on) { b.classList.remove('is-lit'); void b.offsetWidth; } b.classList.toggle('is-lit', on); }
      if (key === 'f') keyF.classList.toggle('is-lit', on);
      if (key === 'g') keyG.classList.toggle('is-lit', on);
    },
    goShow(p, stars, o2 = {}) {
      goP = p;
      go.style.setProperty('--c', p.color);
      goEls.badge.innerHTML = svg(ICON[LM_ICON[p.id]]); goEls.badge.style.setProperty('--c', p.color);
      goEls.name.textContent = p.title; goEls.stars.innerHTML = starRow(stars);
      goEls.diyT.textContent = p.diy; goEls.diy.classList.remove('is-hi');
      goEls.p2.style.display = p.id === 'tree-trim-duel' ? 'flex' : 'none';
      go.classList.add('is-on'); go.setAttribute('aria-hidden', 'false');
      live.textContent = `${p.title}. Touch SPACE to go in.`;
      api.goWait(!!o2.wait);
    },
    goHide() { goP = null; playPin.show(false); go.classList.remove('is-on'); go.setAttribute('aria-hidden', 'true'); },
    goWait(w) { if (goP && !w && coarse()) { playEl.style.setProperty('--c', goP.color); playPin.retarget([goP.mat[0], goP.mat[1] + 1.2, goP.mat[2]]); playPin.show(true); } else playPin.show(false);
      go.classList.toggle('is-wait', !!w); rail.classList.toggle('is-wait', !!w); },
    goDock(side) { go.classList.toggle('dock-left', side === 'left'); go.classList.toggle('dock-right', side === 'right'); },
    goDiyHi() { goEls.diy.classList.add('is-hi'); },
    sign(p, stars, at) {
      if (!p) { if (signId) { signPin.show(false); signId = null; } return; }
      if (signId !== p.id) {
        signId = p.id;
        signEl.style.setProperty('--c', p.color); signEl.style.setProperty('--rib', p.ribbon);
        signEl.innerHTML = `<span class="hw-sign__disc">${svg(ICON[LM_ICON[p.id]])}</span><span class="hw-sign__name">${p.title}</span><span class="hw-sign__dots">${[0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}"></i>`).join('')}</span>`;
        signEl.style.animation = 'none'; void signEl.offsetWidth; signEl.style.animation = '';
        signPin.retarget(at); signPin.show(true);
      }
    },
    // shown only while the player stands still (the game decides when), so they never clutter play
    walkPin(at) { if (at) { walkPin.retarget(at); if (!walkPin.shown) walkPin.show(true); } else if (walkPin.shown) walkPin.show(false); },
    spacePin(at) { if (at) { spacePin.retarget(at); if (!spacePin.shown) spacePin.show(true); } else if (spacePin.shown) spacePin.show(false); },
    toast(icon, words, o2 = {}) {
      toastEl.innerHTML = `<span class="ic" style="--c:${o2.color || '#ec1b31'}">${svg(ICON[icon] || ICON.star)}</span><span>${words}</span>`;
      toastEl.classList.toggle('is-pink', !!o2.pink);
      counterEl.classList.remove('is-on');
      toastEl.classList.add('is-on');
      win.clearTimeout(toastT); toastT = win.setTimeout(() => toastEl.classList.remove('is-on'), (o2.ms || 3000) / Math.max(1, kit.speed || 1));
    },
    counter(kind, n, of) {
      if (toastEl.classList.contains('is-on')) return;
      counterEl.className = 'hw-counter' + (kind === 'gelt' ? ' is-gelt' : '');
      counterEl.innerHTML = `${svg(kind === 'gelt' ? ICON.coin : ICON.banana)}<span class="d">${n}</span>/${of}`;
      void counterEl.offsetWidth; counterEl.classList.add('is-on');
      win.clearTimeout(counterT); counterT = win.setTimeout(() => counterEl.classList.remove('is-on'), 3000 / Math.max(1, kit.speed || 1));
    },
    shout(text, pos, size = 40) { const e = S.shout(text, pos, { size }); return e; },
    numberPop(text, pos) {
      const p = S.project(pos);
      const e = mk('div', 'hw-num'); e.textContent = text; e.style.left = Math.round(p.x) + 'px'; e.style.top = Math.round(p.y) + 'px';
      S.view.appendChild(e); win.setTimeout(() => e.remove(), 1050);
    },
    skip(on) { skip.hidden = !on; },
    hero(text, ms = 3200) { hero.textContent = text; hero.classList.add('is-on'); win.setTimeout(() => hero.classList.remove('is-on'), ms); },
    fade(color, k) { fade.style.background = color; fade.style.opacity = String(k); },
    say(text) { live.textContent = text; },
    menu: {
      get open() { return menuOpen; },
      show(items, onPick) { menuItems = items; menuSel = items.findIndex((x) => !x.sep); menuPick = onPick; renderMenu(); menuOpen = true; menu.classList.add('is-on'); },
      hide() { menuOpen = false; menu.classList.remove('is-on'); },
      move(d) { let i = menuSel; for (let k = 0; k < menuItems.length; k++) { i = (i + d + menuItems.length) % menuItems.length; if (!menuItems[i].sep) break; } menuSel = i; renderMenu(); const s = listEl.querySelector('.is-sel'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' }); },
      pick() { if (menuPick && menuItems[menuSel]) menuPick(menuItems[menuSel]); },
      refresh(items) { menuItems = items; renderMenu(); },
    },
    railItems,
    destroy() {
      for (const off of offs) { try { off(); } catch (_) { /* gone */ } }
      win.clearTimeout(toastT); win.clearTimeout(counterT);
      css.remove(); rail.remove(); go.remove(); fade.remove(); vig.remove(); toastEl.remove(); counterEl.remove(); skip.remove(); hero.remove(); menu.remove(); live.remove();
      signPin.remove(); walkPin.remove(); spacePin.remove(); row.remove(); tk.remove();
      if (kit.el) kit.el.classList.remove('world-on');
    },
  };
  api.setCount(0);
  return api;
}
