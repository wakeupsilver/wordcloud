// MAKEY HOLIDAY — play/games/cocoa-count.js  ·  "Cocoa Count Café" (docs/GAME-DESIGN.md §8)
// A cozy café counter. Customers ask for a number of marshmallows; HOLD SPACE and the machine pours scoops of
// 1, 2, 5, 10… into a glass mug, counting out loud ("5… 10… 15…"). The mug is a ten-frame: rows of 10, scoops
// alternate white / pink so groups show, a gold "order line" marks the order, a running count and a number
// sentence (5 + 5 + 5 = 15 → 3 × 5 = 15) sit on the mug. Overshoot and the extra marshmallows pop forward and
// wobble, foam puffs, and the café reindeer slurps the spill. ← → scoop size, ↓ SPOON OUT, ↑ / CLICK SERVE.
// Remix ("Cocoa Lab"): free pouring with a number line; ↑ DRINKS; CLICK or ⚙ opens SETTINGS.
// Pure logic + content checks: ./cocoa-count-data.js (selfTest()).

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';
import { LEVELS, frameFor, judge, bestForm, plan, marks, validSizes, minTensOnes, customerOrder } from './cocoa-count-data.js';

export { selfTest } from './cocoa-count-data.js';

export const meta = {
  id: 'cocoa-count', title: 'Cocoa Count Café', pathway: 'holiday',
  controls: ['space', 'left', 'right', 'down', 'up', 'click'],
  holds: ['space'],
  modes: ['play', 'remix'],
};

const INK = F.INK;
const CUBE = 0.54, PITCH = 0.64, GAP = 0.26;          // ten-frame tray: cell cube, pitch, the 5|5 gap
const COUNTER_TOP = 1.72, MM_Z = 0.2;
const MUG_X = -1.4, MUG_R = 1.75, MUG_H = 4.7, TRAY_X = 6.1, TRAY_Z = -0.35;
const PILE_S = { 10: 0.95, 20: 0.8, 50: 0.62, 100: 0.5 };   // marshmallow size in the mug per frame
const CUST_X = -10.6, CUST_Z = -2.4, MUG_HOME = [MUG_X, COUNTER_TOP, 0.35];
const SPOON_AT = [-5.8, COUNTER_TOP, 1.0], JAR_AT = [11.1, COUNTER_TOP, 0.1];
const SCOOP_COL = ['#fffaf2', '#ff9cc6'];
const TOPPINGS = {
  MARSHMALLOWS: { colors: ['#fffaf2', '#ff9cc6'], s: [1, 1, 1] },
  SPRINKLES: { colors: ['#ff5fa2', '#2ee6e6'], s: [0.42, 1.05, 0.42], rz: 0.7 },
  SNOWFLAKES: { colors: ['#ffffff', '#9fe0ff'], s: [1.15, 1.15, 0.5] },
  'TINY REINDEER': { colors: ['#b9773f', '#e0a96a'], s: [1.05, 1.05, 1.05] },
};
const SIZE_SETS = { '1·2': [1, 2], '2·5·10': [2, 5, 10], '3·4': [3, 4], '6·7·8·9': [6, 7, 8, 9], ALL: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
const SPEEDS = { 1: 1.2, 2: 0.8, 3: 0.5 };

/* ───────────── customers: drawn sprites (canvas art, no words) ───────────── */
function outline(g, w = 7) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; }
function circ(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); g.stroke(); }
function ell(g, x, y, rx, ry, fill, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); g.stroke(); }
function poly(g, pts, fill) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); }
/** A face: eyes at (x ± 22s, y), mouth below. mood: happy | wait | sip | oops | laugh | slurp */
function face(g, x, y, s, mood, o = {}) {
  const ink = o.ink || INK, ex = 22 * s;
  g.save(); outline(g, 5 * s); g.strokeStyle = ink;
  // cheeks
  g.fillStyle = 'rgba(255,95,162,.55)';
  g.beginPath(); g.ellipse(x - ex - 10 * s, y + 20 * s, 11 * s, 7 * s, 0, 0, 7); g.ellipse(x + ex + 10 * s, y + 20 * s, 11 * s, 7 * s, 0, 0, 7); g.fill();
  if (mood === 'sip' || mood === 'laugh' || mood === 'slurp') {
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(x + sx * ex, y + 4 * s, 9 * s, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  } else if (mood === 'oops') {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(x + sx * ex, y, 11 * s, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke();
      g.beginPath(); g.arc(x + sx * ex, y + 2 * s, 5 * s, 0, 7); g.fillStyle = ink; g.fill();
      g.beginPath(); g.moveTo(x + sx * ex - 10 * s, y - 20 * s); g.lineTo(x + sx * ex + 8 * s, y - 24 * s + sx * 2 * s); g.stroke();
    }
  } else {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(x + sx * ex, y, 7 * s, 9 * s, 0, 0, 7); g.fillStyle = ink; g.fill();
      g.beginPath(); g.arc(x + sx * ex + 2.5 * s, y - 3.5 * s, 2.8 * s, 0, 7); g.fillStyle = '#fff'; g.fill();
    }
  }
  const my = y + (o.mouthY || 26) * s;
  g.beginPath();
  if (mood === 'happy') { g.arc(x, my - 6 * s, 16 * s, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  else if (mood === 'wait') { g.arc(x, my - 8 * s, 10 * s, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }
  else if (mood === 'sip') { g.arc(x, my, 6 * s, 0, 7); g.fillStyle = '#7d2a3a'; g.fill(); g.stroke(); }
  else if (mood === 'oops') { g.ellipse(x, my + 2 * s, 9 * s, 12 * s, 0, 0, 7); g.fillStyle = '#7d2a3a'; g.fill(); g.stroke(); }
  else if (mood === 'laugh' || mood === 'slurp') {
    g.moveTo(x - 18 * s, my - 6 * s); g.quadraticCurveTo(x, my - 2 * s, x + 18 * s, my - 6 * s); g.quadraticCurveTo(x, my + 24 * s, x - 18 * s, my - 6 * s);
    g.fillStyle = '#7d2a3a'; g.fill(); g.stroke();
    if (mood === 'slurp') { g.beginPath(); g.ellipse(x + 4 * s, my + 12 * s, 9 * s, 11 * s, 0.2, 0, 7); g.fillStyle = '#ff6f9c'; g.fill(); g.stroke(); }
  }
  g.restore();
}
const DRAW = {
  snowman(g, W, H, mood) {
    outline(g);
    circ(g, 128, 300, 92, '#f4f8ff');
    circ(g, 128, 212, 70, '#f8fbff');
    poly(g, [[62, 172], [194, 172], [200, 196], [56, 196]], '#e8112d');
    poly(g, [[150, 186], [176, 186], [186, 252], [158, 252]], '#e8112d');
    circ(g, 128, 118, 60, '#ffffff');
    ell(g, 128, 66, 74, 11, INK);
    poly(g, [[86, 66], [170, 66], [164, 6], [92, 6]], INK);
    g.fillStyle = '#e8112d'; g.fillRect(90, 44, 76, 14);
    face(g, 128, 112, 1.05, mood, { mouthY: 30 });
    g.lineWidth = 5; poly(g, [[124, 126], [176, 134], [124, 140]], '#ff8a1e');
    g.fillStyle = INK; for (const y of [222, 246]) { g.beginPath(); g.arc(128, y, 7, 0, 7); g.fill(); }
  },
  penguin(g, W, H, mood) {
    outline(g);
    ell(g, 128, 220, 98, 128, '#2a2d4a');
    ell(g, 40, 230, 22, 60, '#2a2d4a', 0.35); ell(g, 216, 230, 22, 60, '#2a2d4a', -0.35);
    ell(g, 128, 236, 64, 88, '#ffffff');
    ell(g, 128, 128, 62, 50, '#ffffff');
    poly(g, [[60, 98], [196, 98], [178, 30], [78, 30]], '#e8112d');
    g.fillStyle = '#fff'; g.fillRect(58, 88, 140, 16); g.strokeRect(58, 88, 140, 16);
    circ(g, 128, 26, 18, '#ffffff');
    face(g, 128, 124, 1, mood, { mouthY: 34 });
    g.lineWidth = 5; poly(g, [[112, 138], [144, 138], [128, 154]], '#ffb21e');
  },
  elf(g, W, H, mood) {
    outline(g);
    poly(g, [[48, 320], [70, 196], [186, 196], [208, 320]], '#1f9e5a');
    const zig = []; for (let i = 0; i <= 8; i++) zig.push([70 + i * 14.5, i % 2 ? 222 : 196]);
    poly(g, [[70, 196], ...zig, [186, 196]], '#e8112d');
    poly(g, [[66, 120], [20, 92], [70, 148]], '#ffd2b0');
    poly(g, [[190, 120], [236, 92], [186, 148]], '#ffd2b0');
    circ(g, 128, 136, 62, '#ffd2b0');
    g.beginPath(); g.moveTo(70, 104); g.quadraticCurveTo(128, 70, 186, 104); g.lineTo(186, 116); g.quadraticCurveTo(128, 92, 70, 116); g.closePath(); g.fillStyle = '#8a4b2a'; g.fill(); g.stroke();
    poly(g, [[62, 102], [194, 102], [150, 20], [214, 40], [128, 2]], '#1f9e5a');
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(58, 92, 140, 20, 10); g.fill(); g.stroke();
    circ(g, 216, 44, 13, '#ffcf33');
    face(g, 128, 136, 1, mood, { mouthY: 28 });
  },
  reindeer(g, W, H, mood) {
    outline(g);
    g.lineWidth = 13; g.strokeStyle = INK;
    const antler = (sx) => { g.beginPath(); g.moveTo(128 + sx * 34, 84); g.lineTo(128 + sx * 62, 30); g.lineTo(128 + sx * 92, 12); g.moveTo(128 + sx * 62, 30); g.lineTo(128 + sx * 54, 6); g.moveTo(128 + sx * 48, 58); g.lineTo(128 + sx * 86, 52); g.stroke(); };
    antler(-1); antler(1);
    g.lineWidth = 7; g.strokeStyle = '#d9a066';
    antler(-1); antler(1);
    outline(g);
    ell(g, 128, 300, 92, 90, '#a0643a');
    poly(g, [[60, 226], [196, 226], [204, 252], [52, 252]], '#1f9e5a');
    ell(g, 58, 112, 30, 15, '#a0643a', -0.5); ell(g, 198, 112, 30, 15, '#a0643a', 0.5);
    ell(g, 128, 140, 62, 72, '#a0643a');
    ell(g, 128, 180, 42, 30, '#e8c193');
    circ(g, 128, 164, 14, mood === 'slurp' ? '#e8112d' : '#3a2230');
    face(g, 128, 124, 0.95, mood, { mouthY: 72 });
  },
};
const CAST = [
  { id: 'snowman', name: 'BUTTONS' }, { id: 'penguin', name: 'PIP' }, { id: 'elf', name: 'HOLLY' }, { id: 'reindeer', name: 'PEPPER' },
];

const CSS = `
.cc-count{display:flex;flex-direction:row;align-items:center;gap:10px;padding:3px 16px 5px;border-radius:20px;background:${INK};color:#fff;
  border:4px solid #fff;box-shadow:4px 4px 0 rgba(0,0,0,.35);position:relative}
.cc-count small.cc-sc{position:absolute;left:50%;bottom:calc(100% + 2px);transform:translateX(-50%);background:${INK};color:#fff;padding:3px 10px;border-radius:10px;border:3px solid #fff}
.cc-count small{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:19px;letter-spacing:.05em;color:#ffcf33;line-height:1.05;white-space:nowrap}
.cc-count b{font-family:'Bungee','Arial Black',sans-serif;font-size:50px;line-height:1;font-weight:400}
.cc-count.is-pop{animation:s25-pop .3s ease-out}
.cc-count.is-over b{color:#ffab5e}
.cc-count.is-exact b{color:#9df06b}
.cc-sent{display:inline-flex;align-items:center;gap:7px;padding:6px 18px 7px;border-radius:999px;background:#fff;color:${INK};border:4px solid ${INK};
  box-shadow:4px 4px 0 ${INK};font-family:'Bungee','Arial Black',sans-serif;font-size:26px;line-height:1.1}
.cc-sent .t{display:inline-grid;place-items:center;min-width:40px;padding:1px 7px 2px;border-radius:11px;background:#fffaf2;border:3px solid ${INK}}
.cc-sent .t.p{background:#ff9cc6}
.cc-sent i{font-style:normal;color:#6b6280}
.cc-sent b{font-weight:400;color:#c40e26}
.cc-sent small{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:18px;color:#5f5f6b;margin-left:4px}
.cc-sent.is-best{background:#ffcf33;animation:s25-pop .4s ease-out}
.cc-sent.is-best b{color:${INK}}
.cc-dial{display:grid;place-items:center;width:104px;height:104px;border-radius:50%;background:#fff;color:${INK};border:5px solid ${INK};
  box-shadow:0 5px 0 ${INK},inset 0 -6px 0 rgba(0,0,0,.08);text-align:center;line-height:1}
.cc-dial small{display:block;font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:18px;letter-spacing:.06em;color:#0090b8;margin-top:6px}
.cc-dial b{display:block;font-family:'Bungee','Arial Black',sans-serif;font-weight:400;font-size:46px;margin-top:-4px}
.cc-dial.is-turn{animation:cc-turn .35s ease-out}
.cc-dial.is-wob{animation:cc-wob .5s ease-out}
.cc-dial.is-lock{background:#e9e4f2}
.s25[data-motion=reduced] .cc-dial.is-wob,.s25[data-motion=reduced] .cc-dial.is-turn{animation:none;outline:4px dashed #ffcf33;outline-offset:3px}
@keyframes cc-turn{0%{transform:rotate(-40deg) scale(.9)}70%{transform:rotate(8deg) scale(1.05)}100%{transform:none}}
@keyframes cc-wob{20%{transform:rotate(-14deg)}45%{transform:rotate(11deg)}70%{transform:rotate(-6deg)}100%{transform:none}}
.cc-tick{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;line-height:1;padding:1px 6px 2px;border-radius:8px;background:rgba(31,26,46,.72);color:#fff;border:2px solid #fff}
.cc-tick.is-lit{background:#ffcf33;color:${INK};border-color:${INK}}
.cc-star{font-family:'Bungee','Arial Black',sans-serif;font-size:20px;line-height:1;padding:2px 8px 3px;border-radius:12px;background:#ffcf33;color:${INK};border:3px solid ${INK};box-shadow:3px 3px 0 ${INK}}
.cc-star.is-pop{animation:s25-pop .35s ease-out}
.cc-gap{font-family:'Bungee','Arial Black',sans-serif;font-size:21px;line-height:1;padding:5px 12px 6px;border-radius:12px;color:${INK};border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};animation:s25-pop .35s ease-out}
.cc-gap.over{background:#ffab5e}.cc-gap.under{background:#8ef0d0}
.cc-order{max-width:300px}
.cc-order.cc-narrow{max-width:250px}.cc-order.cc-narrow .big{font-size:33px}.cc-order.cc-narrow .sm{font-size:19px}
.cc-vpin{flex-direction:column;gap:3px;padding:5px 9px 6px;font-size:19px;border-radius:16px}
.cc-order .big{display:block;font-family:'Bungee','Arial Black',sans-serif;font-size:40px;line-height:1.05;color:#c40e26;white-space:nowrap;letter-spacing:.01em}
.cc-order .sm{display:block;font-size:21px;margin-top:2px}
.cc-order .s25-bubble__who{background:#ffcf33}
.cc-heart{font-size:44px;line-height:1;color:#ff5fa2;-webkit-text-stroke:2px ${INK};animation:cc-heart 1.3s ease-out forwards}
.s25[data-motion=reduced] .cc-heart{animation:s25-fade 1.3s ease-out forwards}
@keyframes cc-heart{0%{transform:translateY(0) scale(.4);opacity:0}20%{transform:translateY(-14px) scale(1.15);opacity:1}100%{transform:translateY(-110px) scale(.9);opacity:0}}
.cc-big3{font-family:'Bungee','Arial Black',sans-serif;font-size:34px;line-height:1.1;padding:8px 18px 9px;border-radius:16px;background:#fff;color:${INK};border:4px solid ${INK};box-shadow:5px 5px 0 ${INK};animation:s25-pop .4s ease-out}
.cc-mark{font-family:'Bungee','Arial Black',sans-serif;font-size:18px;line-height:1;padding:2px 6px 3px;border-radius:8px;background:#fff;color:${INK};border:2px solid ${INK}}
.cc-scoopn{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:24px;letter-spacing:.04em}
.cc-nline{position:absolute;left:5%;right:5%;bottom:10px;height:90px;z-index:3;border-radius:18px;background:rgba(255,255,255,.94);border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};pointer-events:none}
.cc-nline__in{position:absolute;left:24px;right:24px;top:0;bottom:0}
.cc-nline svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.cc-nline__dot{position:absolute;top:43px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#ffcf33;border:2px solid ${INK}}
.cc-nline__goal{position:absolute;top:2px;transform:translateX(-50%);font-size:24px;line-height:1;color:#e0a800;-webkit-text-stroke:1.5px ${INK}}
.cc-sent--tab{position:absolute;left:50%;top:-34px;transform:translateX(-50%);white-space:nowrap}
.cc-sent--tab.is-best{animation:none}
.cc-nline__lab{position:absolute;top:60px;transform:translateX(-50%);font-family:'Bungee','Arial Black',sans-serif;font-size:18px;line-height:1;color:#6b6280}
.cc-nline__lab.is-lit{color:${INK}}
`;

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const S = createStage25d(root, kit, {
    ...F.stageLook('math'),
    label: 'A cozy cocoa café: a wooden counter, a glass mug, a marshmallow machine above it, a customer waiting, a Christmas tree and snowy windows',
    rail: [
      { key: 'left', label: 'SMALLER', color: '#ff5fa2' }, { key: 'right', label: 'BIGGER', color: '#ff5fa2' },
      { key: 'up', label: remix ? 'DRINK' : 'SERVE', color: '#1f9e5a' }, { key: 'down', label: 'SPOON', color: '#2fa8e8' },
      { key: 'space', label: 'POUR', color: '#e0a800', hold: true },
      remix ? { key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend } : { key: 'click', label: 'SERVE', color: '#1f9e5a' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: remix ? [{ id: 'cups', label: 'DRINKS', value: '0' }, { id: 'scoop', label: 'SCOOP', value: '2' }]
      : [{ id: 'cups', label: 'CUPS', value: '0/2' }, { id: 'scoop', label: 'SCOOP', value: '1' }, { id: 'bonus', label: 'BONUS', value: null }],
    camera: { fov: 24, tilt: 15, target: [0, 5.7, 0], fit: [24, 13.4], sway: 0.18 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.berry });
  const style = document.createElement('style'); style.textContent = CSS; S.shell.appendChild(style);
  const ownGeo = [];                                  // geometries not always in the scene (topping swaps): freed in destroy

  /* ───────────── state ───────────── */
  const G = {
    phase: 'intro', li: 0, oi: 0, order: null, orderId: 0, total: 0, scoops: [], sizeIdx: 0, sizes: [1], wrong: 0, cups: 0,
    completed: false, busy: false, holding: false, nextT: 0, stopped: false, levelStars: [], notSize: null, lastSize: {}, pours: 0,
    bonus: 0, drinks: 0, overShown: false, hideTarget: false, custSeq: [], serves: 0,
  };
  const L = () => LEVELS[G.li];
  const curSize = () => G.sizes[Math.max(0, Math.min(G.sizes.length - 1, G.sizeIdx))];
  const MM = [];                                          // marshmallows in the mug: { x,y,z, color, t0, dur, fx,fy,fz, spin, ry }
  const FLY = [];                                         // spooned-out ones flying to the spoon
  let topping = 'MARSHMALLOWS';


  /* ───────────── the café ───────────── */
  F.winterBackdrop(S, { frame: 'math', pines: [[-14, -15, 1.1], [-19, -19, 1.3], [-9, -20, 0.9], [4, -18, 1.2], [12, -16, 1], [17, -21, 1.3], [-24, -13, 1.2], [24, -14, 1.2]] });
  F.snowfall(S, { count: 130, area: [44, 18, 10], center: [0, 0, -14] });
  const WALL_Z = -7.2, WIN = [[-12.2, -3.6], [3.6, 8.4]], WY = [3.4, 9.2], WTOP = 22;
  {
    const P = [];
    const wall = (x0, x1, y0, y1, color) => P.push({ g: new T.BoxGeometry(x1 - x0, y1 - y0, 0.5), at: [(x0 + x1) / 2, (y0 + y1) / 2, WALL_Z], color });
    const peach = '#ffe2c4', wood = '#a8582c';
    wall(-34, 34, 0, WY[0], wood);                                  // wainscot
    for (let x = -33; x < 34; x += 2.2) P.push({ g: new T.BoxGeometry(0.09, WY[0] - 0.4, 0.08), at: [x, WY[0] / 2, WALL_Z + 0.28], color: '#7d3f1f' });
    P.push({ g: new T.BoxGeometry(68, 0.3, 0.7), at: [0, WY[0], WALL_Z + 0.2], color: '#7d3f1f' });   // chair rail
    wall(-34, WIN[0][0], WY[0], WTOP, peach); wall(WIN[0][1], WIN[1][0], WY[0], WTOP, peach); wall(WIN[1][1], 34, WY[0], WTOP, peach);
    for (const [x0, x1] of WIN) {
      wall(x0, x1, WY[1], WTOP, peach);
      const cx = (x0 + x1) / 2, w = x1 - x0, h = WY[1] - WY[0], cy = (WY[0] + WY[1]) / 2;
      const fr = '#ffffff';
      P.push({ g: new T.BoxGeometry(w + 0.6, 0.36, 0.7), at: [cx, WY[1], WALL_Z + 0.1], color: fr });
      P.push({ g: new T.BoxGeometry(w + 1.0, 0.4, 1.1), at: [cx, WY[0] - 0.05, WALL_Z + 0.25], color: fr });
      P.push({ g: new T.BoxGeometry(w + 0.8, 0.22, 0.9), at: [cx, WY[0] + 0.22, WALL_Z + 0.3], color: '#f5f9ff' });   // snow on the sill
      P.push({ g: new T.BoxGeometry(0.36, h, 0.7), at: [x0, cy, WALL_Z + 0.1], color: fr });
      P.push({ g: new T.BoxGeometry(0.36, h, 0.7), at: [x1, cy, WALL_Z + 0.1], color: fr });
      P.push({ g: new T.BoxGeometry(0.18, h, 0.3), at: [cx, cy, WALL_Z], color: fr });
      P.push({ g: new T.BoxGeometry(w, 0.18, 0.3), at: [cx, cy + 0.4, WALL_Z], color: fr });
    }
    // wallpaper candy stripes (thin, warm) and a shelf with mugs on the middle wall
    for (let x = -33; x < 34; x += 1.6) if (!WIN.some(([a, b]) => x > a - 0.3 && x < b + 0.3)) P.push({ g: new T.BoxGeometry(0.22, WTOP - WY[0], 0.05), at: [x, (WY[0] + WTOP) / 2, WALL_Z + 0.26], color: '#ffd0a8' });
    // floor
    P.push({ g: new T.BoxGeometry(70, 0.1, 30), at: [0, -0.02, 7], color: '#c98a55' });
    for (let z = WALL_Z + 1; z < 20; z += 1.5) P.push({ g: new T.BoxGeometry(70, 0.02, 0.07), at: [0, 0.04, z], color: '#9c6538' });
    F.toy(S, P);
  }
  // counter: wood front with planks, a candy-striped trim, a cream top
  {
    const P = [{ g: new T.BoxGeometry(30, 1.5, 2.9), at: [0, 0.75, 0.3], color: '#a0522d' }];
    for (let x = -14.4; x <= 14.4; x += 1.6) P.push({ g: new T.BoxGeometry(0.1, 1.3, 0.06), at: [x, 0.75, 1.77], color: '#7d3f1f' });
    for (let x = -15; x < 15; x += 0.8) P.push({ g: new T.BoxGeometry(0.4, 0.16, 0.06), at: [x + 0.2, 1.43, 1.8], color: (Math.round(x / 0.8) % 2) ? '#e8112d' : '#ffffff' });
    P.push({ g: new T.BoxGeometry(30.6, 0.24, 3.4), at: [0, 1.6, 0.3], color: '#fff4dc' });
    F.toy(S, P);
  }
  const tree = F.xmasTree(S, { at: [14.2, 0, -5.8], h: 7.8, ornaments: 12, lit: true });
  const lights = F.stringLights(S, { points: [[-15, 10.6, -6.8], [-8, 11.4, -6.6], [0, 10.8, -6.6], [8, 11.4, -6.6], [15, 10.6, -6.8]], sag: 1.4 });
  F.giftPile(S, { at: [12.2, 0, -3.4], items: [[-0.8, 0.4, 0.8, F.HOLIDAY.berry, 0.3], [0.5, 0.6, 0.7, F.HOLIDAY.gold, -0.2]] });
  const signPin = S.pin('<span class="cc-scoopn">☕ COCOA COUNT CAFÉ</span>', V3(-8.2, 11.4, WALL_Z + 0.3), { html: true, cls: 's25-pill s25-pill--big' });

  /* ───────────── the mug: a tall glass of cocoa ───────────── */
  const mugG = S.group({ at: MUG_HOME });
  const glassMat = S.mat('#d8f3ff', { transparent: true, opacity: 0.24 });
  const glass = S.cyl(MUG_R, MUG_R * 0.93, MUG_H, { seg: 32, parent: mugG, at: [0, MUG_H / 2, 0], mat: glassMat }); glass.renderOrder = 4;
  S.cyl(MUG_R * 0.95, MUG_R * 0.9, 0.24, { seg: 32, color: '#e8f7ff', parent: mugG, at: [0, 0.12, 0] });
  const rimM = new T.Mesh(new T.TorusGeometry(MUG_R, 0.1, 8, 40), S.mat('#ffffff')); ownGeo.push(rimM.geometry);
  rimM.rotation.x = Math.PI / 2; rimM.position.y = MUG_H; mugG.add(rimM);
  const handle = new T.Mesh(new T.TorusGeometry(1.2, 0.3, 12, 26, Math.PI * 1.15), S.mat('#e8f7ff')); ownGeo.push(handle.geometry);
  handle.rotation.z = -Math.PI * 0.575; handle.position.set(MUG_R + 0.1, MUG_H * 0.52, 0); mugG.add(handle);
  const cocoa = S.cyl(MUG_R - 0.1, MUG_R * 0.93 - 0.1, 1, { seg: 32, color: '#6e3519', parent: mugG });
  const cocoaTop = S.cyl(MUG_R - 0.1, MUG_R - 0.1, 0.06, { seg: 32, color: '#b8763f', parent: mugG });
  // the ten-frame tray beside the mug: a light board, faint cells, filled cells pop in
  const trayG = S.group({ at: [TRAY_X, COUNTER_TOP, TRAY_Z] });
  trayG.rotation.x = -0.06;
  const board = S.box(7.3, 1, 0.16, { r: 0.07, color: '#fffaf0', parent: trayG });
  const boardEdge = S.box(7.6, 1, 0.12, { r: 0.08, color: '#e2bf92', parent: trayG, at: [0, 0, -0.08] });
  const wells = S.instanced(S.geo.box(1, 1, 1, 0.08), S.mat('#f1e4cc'), 100, { parent: trayG });
  const mmGeo = {
    MARSHMALLOWS: S.geo.box(1, 1, 1, 0.2),
    SPRINKLES: S.geo.cyl(0.5, 0.5, 1, 8),
    SNOWFLAKES: new T.OctahedronGeometry(0.62, 0),
    'TINY REINDEER': F.mergeParts(S, [
      { g: new T.SphereGeometry(0.42, 10, 8), at: [0, -0.1, 0], s: [1.15, 0.9, 0.9] },
      { g: new T.SphereGeometry(0.26, 10, 8), at: [0.36, 0.26, 0.05] },
      { g: new T.CylinderGeometry(0.05, 0.06, 0.4, 5), at: [0.3, 0.6, 0], rot: [0, 0, 0.4] },
      { g: new T.CylinderGeometry(0.05, 0.06, 0.4, 5), at: [0.5, 0.56, 0], rot: [0, 0, -0.4] },
    ]),
  };
  ownGeo.push(mmGeo.SNOWFLAKES, mmGeo['TINY REINDEER']);
  mmGeo.MARSHMALLOWS = S.geo.box(1, 1, 1, 0.34);
  const mmIns = S.instanced(mmGeo.MARSHMALLOWS, S.mat('#ffffff'), 120, { parent: mugG, colors: true });
  const trayIns = S.instanced(S.geo.box(1, 1, 1, 0.22), S.mat('#ffffff'), 100, { parent: trayG, colors: true });
  const ghostIns = S.instanced(S.geo.box(1, 1, 1, 0.2), S.mat('#fff6e8', { transparent: true, opacity: 0.5 }), 100, { parent: trayG });
  ghostIns.mesh.renderOrder = 3;
  const lineIns = S.instanced(S.geo.box(1, 1, 1), S.mat('#ffcf33', { emissive: '#8a6a00' }), 3, { parent: trayG, colors: true });
  const flyIns = S.instanced(mmGeo.MARSHMALLOWS, S.mat('#ffffff'), 12, { colors: true });
  const steam = F.glowPoints(S, 8, { size: 1.3 });
  const slotX = (c) => (c - 4.5) * PITCH + (c >= 5 ? GAP / 2 : -GAP / 2);
  const slotY = (r) => 0.3 + CUBE / 2 + r * PITCH;
  const slot = (i) => [slotX(i % 10), slotY(Math.floor(i / 10)), MM_Z];
  const M = { F: 10, rows: 1, cap: 100, s: 0.95, cocoaY: 2, trayTop: 1, pile: [] };
  /** Pile spots in the mug for a frame size: layers of puffy marshmallows on the cocoa, front ones first. */
  function pileFor(F) {
    const sz = PILE_S[F] || 0.5, step = sz * 1.04, rIn = MUG_R - 0.16 - sz * 0.5, lift = step * 0.78;
    const layer = (par) => {
      const pts = [];
      for (let ix = -6; ix <= 6; ix++) for (let iz = -6; iz <= 6; iz++) {
        const x = (ix + (par ? 0.5 : 0)) * step, z = (iz + (par ? 0.5 : 0)) * step;
        if (x * x + z * z <= rIn * rIn + 1e-6) pts.push([x, z]);
      }
      return pts.sort((p, q) => q[1] - p[1] || Math.abs(p[0]) - Math.abs(q[0]));
    };
    const out = []; let L = 0;
    while (out.length < F) { for (const [x, z] of layer(L % 2)) if (out.length < F) out.push([x, L, z]); L++; }
    const cy = Math.max(0.8, Math.min(MUG_H * 0.62, MUG_H - 0.2 - L * lift));
    const rnd = (k) => { const v = Math.sin(k * 12.9898 + F * 78.233) * 43758.5453; return v - Math.floor(v); };
    return { sz, cy, pts: out.map(([x, l, z], i) => [x + (rnd(i) - 0.5) * 0.08, cy + sz * 0.42 + l * lift, z + (rnd(i + 50) - 0.5) * 0.08, (rnd(i + 99) - 0.5) * 0.9]) };
  }
  function setFrame(F, animate) {
    const changed = F !== M.F;
    M.F = F; M.rows = F / 10;
    if (remix) M.cap = F;
    const h = M.rows * PITCH + 0.5;
    board.scale.y = h; board.position.y = h / 2; boardEdge.scale.y = h + 0.24; boardEdge.position.y = h / 2;
    M.trayTop = h;
    for (let i = 0; i < 100; i++) { const [x, y] = slot(i); wells.set(i, x, y, 0.1, 0.58, 0.58, 0.03); }
    wells.count(F); wells.commit();
    const pl = pileFor(F);
    M.s = pl.sz; M.cocoaY = pl.cy; M.pile = pl.pts;
    cocoa.scale.y = pl.cy - 0.2; cocoa.position.y = 0.2 + (pl.cy - 0.2) / 2; cocoaTop.position.y = pl.cy;
    const now = S.time;
    MM.forEach((m, i) => {
      const [x, y, z, ry] = M.pile[Math.min(i, M.pile.length - 1)];
      if (animate && changed) { m.fx = m.x; m.fy = m.y; m.fz = m.z; m.t0 = now; m.dur = 0.25; m.spin = 0; }
      m.x = x; m.y = y; m.z = z; m.ry = ry;
    });
    if (changed || !ruler.length) rulerBuild(); else rulerPaint();
    orderLine(G.order && !G.hideTarget ? G.order.n : 0);
    if (G.ghostTo) showGhosts(G.total, G.ghostTo);
  }
  /** Play: the frame is the smallest of 10/20/50/100 that holds the order and what is poured. */
  function fitFrame() { if (!remix) setFrame(frameFor(Math.max(G.order ? G.order.n : 1, G.total)), true); }
  const mugWorld = (x, y, z) => mugG.localToWorld(V3(x, y, z));
  const trayWorld = (x, y, z) => trayG.localToWorld(V3(x, y, z));

  /* ───────────── the marshmallow machine ───────────── */
  const machG = S.group({ at: [MUG_X, 9, -0.1] });
  const CHUTE_Y = -2.05;                                  // chute mouth, machine-local
  {
    const P = [
      { g: S.geo.box(4.6, 2.3, 2.3, 0.4).clone(), at: [0, 0, 0], color: '#fff4dc' },
      { g: S.geo.box(4.7, 0.5, 2.4, 0.2).clone(), at: [0, 0.95, 0], color: '#e8112d' },
      { g: S.geo.box(4.7, 0.36, 2.4, 0.16).clone(), at: [0, -1.0, 0], color: '#0090b8' },
      { g: new T.CylinderGeometry(0.52, 0.36, 0.95, 16), at: [0, -1.55, 0.1], color: '#b8c4d6' },
      { g: new T.TorusGeometry(0.4, 0.1, 8, 18), at: [0, -2.0, 0.1], rot: [Math.PI / 2, 0, 0], color: '#8a96ab' },
      { g: new T.CylinderGeometry(1.1, 1.25, 0.32, 18), at: [0, 1.36, 0], color: '#e8112d' },
      { g: new T.SphereGeometry(1.15, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 1.5, 0], color: '#d8f3ff' },
      { g: new T.SphereGeometry(0.2, 10, 8), at: [0, 2.72, 0], color: '#ffcf33' },
      { g: new T.CylinderGeometry(0.06, 0.06, 0.4, 6), at: [0, 2.55, 0], color: '#8a96ab' },
      { g: new T.SphereGeometry(0.34, 12, 8), at: [-2.42, 0.05, 0.4], color: '#ff5fa2' },
      { g: new T.SphereGeometry(0.34, 12, 8), at: [2.42, 0.05, 0.4], color: '#ff5fa2' },
      { g: new T.CylinderGeometry(0.12, 0.12, 14, 8), at: [-1.8, 8, -0.7], color: '#8a96ab' },
      { g: new T.CylinderGeometry(0.12, 0.12, 14, 8), at: [1.8, 8, -0.7], color: '#8a96ab' },
    ];
    // marshmallows waiting in the glass dome
    const rnd = F.mulberry(5);
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.3, r = rnd() * 0.75; P.push({ g: S.geo.box(0.34, 0.34, 0.34, 0.08).clone(), at: [Math.cos(a) * r, 1.62 + rnd() * 0.5, Math.sin(a) * r * 0.8], rot: [rnd(), rnd(), rnd()], color: i % 2 ? '#ff9cc6' : '#fffaf2' }); }
    F.toy(S, P, { parent: machG });
  }
  const machBody = machG.children[0];
  const leverG = S.group({ parent: machG, at: [2.35, 0.7, 0.2] });
  F.toy(S, [{ g: new T.CylinderGeometry(0.09, 0.09, 1.5, 8), at: [0.55, 0.55, 0], rot: [0, 0, -0.75], color: '#8a96ab' }, { g: new T.SphereGeometry(0.3, 12, 8), at: [1.08, 1.08, 0], color: '#e8112d' }], { parent: leverG });
  const bulb = F.glowPoints(S, 1, { size: 1.6 });
  const machState = { y: 9, wob: 0, lever: 0, bulb: '#8ec640' };
  function layoutMachine() {
    machState.y = COUNTER_TOP + MUG_H + 2.6;
    machG.position.y = machState.y;
    bulb.set(0, MUG_X, machState.y + 2.72, -0.1, machState.bulb, 0.9); bulb.count(1); bulb.commit();
  }
  function setBulb(c) { machState.bulb = c; bulb.set(0, MUG_X, machState.y + 2.72, -0.1, c, 0.9); bulb.commit(); }
  const chuteWorld = () => V3(MUG_X, machState.y + CHUTE_Y, 0);

  // dial + key pins on the machine
  const dialEl = document.createElement('div'); dialEl.className = 'cc-dial'; dialEl.innerHTML = '<div><small>SCOOP</small><b>1</b></div>';
  const dialNum = dialEl.querySelector('b');
  const dialPin = S.pin(dialEl, () => V3(MUG_X, machState.y + 0.02, 1.2), { anchor: 'center' });
  const vpin = (k, w) => `<span class="s25-key">${S.keycap(k)}</span><span>${w}</span>`;
  // wide view: ← left of the dial, → right of it. When the order bubble needs the left side: ← then → both right of the dial.
  const offL = [0, 0];
  let narrow = false, smallView = false;
  const pinL = S.pin(vpin('left', 'SMALLER'), () => (narrow ? V3(MUG_X + 2.45, machState.y + 0.05, 0.6) : V3(MUG_X - 2.45, machState.y + 0.05, 0.6)), { html: true, cls: 's25-pill cc-vpin', anchor: 'left', offset: offL });
  const pinR = S.pin(vpin('right', 'BIGGER'), () => V3(MUG_X + (narrow ? 5.5 : 2.45), machState.y + 0.05, 0.6), { html: true, cls: 's25-pill cc-vpin', anchor: 'left' });
  const pinPour = F.keyPin(S, 'space', 'POUR', () => V3(MUG_X + 3.7, machState.y + 1.95, 0.2), { anchor: 'left' });

  /* ───────────── spoon, tip jar, café reindeer ───────────── */
  const spoonG = S.group({ at: SPOON_AT });
  F.toy(S, [{ g: new T.CylinderGeometry(0.95, 0.7, 0.18, 20), at: [0, 0.09, 0], color: '#ffffff' }, { g: new T.CylinderGeometry(0.8, 0.8, 0.04, 20), at: [0, 0.19, 0], color: '#9fe0ff' }], { parent: spoonG });
  const spoonArm = S.group({ parent: spoonG, at: [0, 0.3, 0] });
  F.toy(S, [{ g: new T.BoxGeometry(1.9, 0.12, 0.22), at: [0.55, 0.16, 0], rot: [0, 0, 0.18], color: '#c9d3e3' }, { g: new T.SphereGeometry(0.42, 12, 8), at: [-0.55, 0, 0], s: [1, 0.35, 0.8], color: '#e2e8f2' }], { parent: spoonArm });
  const pinSpoon = F.keyPin(S, 'down', 'SPOON', () => V3(SPOON_AT[0], SPOON_AT[1] - 0.15, SPOON_AT[2] + 0.8), { anchor: 'top' });
  const jarG = S.group({ at: JAR_AT });
  const jar = S.cyl(0.95, 0.85, 2.0, { seg: 18, parent: jarG, at: [0, 1.0, 0], mat: S.mat('#d8f3ff', { transparent: true, opacity: 0.28 }) }); jar.renderOrder = 4;
  S.cyl(1.0, 1.0, 0.16, { color: '#e8112d', parent: jarG, at: [0, 2.0, 0] });
  const coins = S.instanced(S.geo.cyl(0.32, 0.32, 0.09, 12), S.mat('#ffcf33', { emissive: '#5a4300' }), 48, { parent: jarG });
  let coinN = 0;
  function addCoins(n) {
    for (let k = 0; k < n; k++) {
      const i = coinN; if (i >= 48) break;
      coinN++;
      const r = F.mulberry(i + 3);
      kit.after(120 * k).then(() => {
        if (!alive) return;
        coins.set(i, (r() - 0.5) * 0.9, 0.12 + Math.floor(i / 4) * 0.085, (r() - 0.5) * 0.7, 1, 1, 1, r() * 3, undefined, (r() - 0.5) * 0.5);
        coins.count(coinN); coins.commit();
        sfx.note(88 + (k % 3) * 3, 0.08, 'triangle', 0.08);
      });
    }
  }
  const pinServe = F.keyPin(S, 'up', remix ? 'DRINK' : 'SERVE', () => V3(-9.9, COUNTER_TOP - 0.1, 1.75), { anchor: 'top' });
  // the café reindeer pup who slurps spills
  const pup = S.sprite({ draw: DRAW.reindeer, w: 256, h2: 320, height: 3.4, at: [15, -2.2, -1.2], mood: 'happy' });
  const puddle = S.sphere(1, { seg: 16, color: '#fff1dc', at: [MUG_X - 2.6, COUNTER_TOP + 0.02, 1.35], sy: 0.12 });
  puddle.scale.set(0.001, 0.001, 0.001);

  /* ───────────── customers ───────────── */
  const custs = CAST.map((c) => ({ ...c, spr: S.sprite({ draw: DRAW[c.id], w: 256, h2: 320, height: 5.4, at: [-18, 0, CUST_Z], mood: 'happy' }) }));
  custs.forEach((c) => { c.spr.obj.visible = false; });
  let cur = null;
  const bubble = document.createElement('div'); bubble.className = 's25-bubble cc-order';
  bubble.innerHTML = '<span class="s25-bubble__who"></span><span class="cc-say"></span>';
  const bubWho = bubble.querySelector('.s25-bubble__who'), bubSay = bubble.querySelector('.cc-say');
  const bubOff = [0, 0];
  const bubPin = S.pin(bubble, () => V3(cur ? cur.spr.obj.position.x + 0.4 : -8, 6.3, CUST_Z), { anchor: 'bottom', offset: bubOff });
  bubPin.show(false);
  function say(html, mood) {
    bubSay.innerHTML = html;
    bubble.classList.remove('is-new'); void bubble.offsetWidth; bubble.classList.add('is-new');
    if (cur && mood) cur.spr.setMood(mood);
  }

  /* ───────────── DOM models on the mug: count, sentence, ruler, order line, gap ───────────── */
  const countEl = document.createElement('div'); countEl.className = 'cc-count'; countEl.innerHTML = '<small>IN THE<br>MUG</small><b>0</b><small class="cc-sc"></small>';
  const countNum = countEl.querySelector('b'), countSc = countEl.querySelector('.cc-sc');
  const countPin = S.pin(countEl, () => (remix ? V3(mugG.position.x - MUG_R - 0.6, 3.2, 0.6) : V3(mugG.position.x, 0.86, 1.9)), { anchor: remix ? 'right' : 'center' });
  const sentEl = document.createElement('div'); sentEl.className = 'cc-sent';
  const sentOff = [0, 0];
  const sentPin = remix ? null : S.pin(sentEl, () => V3(MUG_X + 2.7, 0.86, 1.9), { anchor: 'left', offset: sentOff });
  let ruler = [];
  const starEl = document.createElement('div'); starEl.className = 'cc-star';
  const starPin = S.pin(starEl, () => trayWorld(4.0, slotY(Math.floor(Math.max(0, (G.order ? G.order.n : 1) - 1) / 10)), MM_Z), { anchor: 'left' });
  starPin.show(false);
  function rulerBuild() {
    for (const r of ruler) r.pin.remove();
    ruler = [];
    for (let r = 0; r < M.rows; r++) {
      const el = document.createElement('div'); el.className = 'cc-tick'; el.textContent = String((r + 1) * 10);
      ruler.push({ el, pin: S.pin(el, () => trayWorld(4.0, slotY(r), MM_Z), { anchor: 'left' }) });
    }
    rulerPaint();
  }
  function rulerPaint() {
    const n = G.order && !G.hideTarget ? G.order.n : -1;
    const starRow = n > 0 ? Math.floor((n - 1) / 10) : -1;
    ruler.forEach((r, i) => { r.el.classList.toggle('is-lit', G.total >= (i + 1) * 10); r.pin.show(i !== starRow); });
    if (n > 0) { starEl.textContent = `★ ${n}`; starPin.show(true); } else starPin.show(false);
  }
  const gapEl = document.createElement('div'); gapEl.className = 'cc-gap';
  // play: beside the mug (left), never under the count badge where the frame edge clips it
  const gapPin = S.pin(gapEl, () => (remix ? V3(mugG.position.x, -0.05, 1.9) : V3(mugG.position.x - MUG_R + 0.25, COUNTER_TOP + 1.5, 1.2)), { anchor: remix ? 'top' : 'right' });
  gapPin.show(false);
  const bigEl = document.createElement('div'); bigEl.className = 'cc-big3';
  const bigOff = [0, 0];
  const bigPin = S.pin(bigEl, () => trayWorld(0, M.trayTop + 0.35, 0.3), { anchor: 'bottom', offset: bigOff });
  bigPin.show(false);
  let markPins = [];
  // order line: the edge of the first n slots (a staircase in a ten-frame)
  function orderLine(n) {
    if (!n || n <= 0) { lineIns.count(0); lineIns.commit(); return; }
    const f = Math.floor(n / 10), r = n % 10, th = 0.09, z = MM_Z + 0.28;
    const L = slotX(0) - PITCH / 2, Rx = slotX(9) + PITCH / 2;
    const top = (row) => slotY(row) + PITCH / 2 - 0.01;
    const segs = [];
    if (r === 0) segs.push([L, Rx, top(f - 1), top(f - 1)]);
    else {
      const xr = slotX(r - 1) + PITCH / 2 + (r === 5 ? GAP / 2 : 0);
      segs.push([L, xr, top(f), top(f)]);
      segs.push([xr, xr, top(f) - PITCH, top(f)]);
      if (f > 0) segs.push([xr, Rx, top(f - 1), top(f - 1)]);
    }
    segs.forEach(([x0, x1, y0, y1], i) => {
      const w = Math.abs(x1 - x0) + th, h = Math.abs(y1 - y0) + th;
      lineIns.set(i, (x0 + x1) / 2, (y0 + y1) / 2, z, w, h, th, 0, '#ffcf33');
    });
    lineIns.count(segs.length); lineIns.commit();
  }
  function showGhosts(from, to) {
    G.ghostTo = to > from ? to : (to || 0);
    let k = 0;
    for (let i = from; i < Math.min(to, 100); i++) { const [x, y, z] = slot(i); ghostIns.set(k++, x, y, z, CUBE, CUBE, CUBE); }
    ghostIns.count(k); ghostIns.commit();
  }
  function clearMarks() { for (const p of markPins) p.remove(); markPins = []; }

  /* ───────────── BEND panel (remix): created before any game key handler ───────────── */
  let bend = null;
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'sizes', label: 'SCOOP SIZES', values: Object.keys(SIZE_SETS), value: '2·5·10', onChange: () => applySizes(true) },
      { id: 'speed', label: 'POUR SPEED', values: { min: 1, max: 3, step: 1 }, value: 2, format: (v) => ({ 1: 'SLOW 1.2 S', 2: '0.8 S', 3: 'FAST 0.5 S' })[v] },
      { id: 'mug', label: 'MUG SIZE', values: [20, 50, 100], value: 50, onChange: () => applyMug() },
      { id: 'topping', label: 'TOPPING', values: Object.keys(TOPPINGS), value: 'MARSHMALLOWS', format: (v) => ({ MARSHMALLOWS: 'MALLOWS', 'TINY REINDEER': 'REINDEER' })[v] || v, onChange: (v) => applyTopping(v) },
      { id: 'auto', label: 'AUTO-STOP', values: [false, true], value: false, onChange: () => { G.stopped = false; } },
      { id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—', onChange: (v) => { if (v === 'RESET!') { bend.reset(); bend.set('reset', '—'); } } },
    ], { toggleKey: 'click', closeKey: 'space', locked: true, store: ctx.store, side: 'right' });
  }
  const interval = () => (remix ? SPEEDS[bend.get('speed')] || 0.8 : 0.8) * ((kit.settings && kit.settings.timeScale) || 1);

  /* ───────────── number line (remix) ───────────── */
  let nline = null;
  if (remix) {
    nline = document.createElement('div'); nline.className = 'cc-nline';
    nline.innerHTML = '<div class="cc-nline__in"></div>';
    sentEl.classList.add('cc-sent--tab');
    nline.appendChild(sentEl);
    S.view.appendChild(nline);
  }
  function nlinePaint() {
    if (!nline) return;
    const inner = nline.querySelector('.cc-nline__in'), max = M.cap;
    const step = max <= 20 ? 2 : max <= 50 ? 5 : 10;
    const xs = (v) => (v / max) * 100;
    const lit = new Set([0]); let t = 0; const hops = [];
    for (const s of G.scoops) { hops.push([t, t + s]); t += s; lit.add(t); }
    const NS = 'vector-effect="non-scaling-stroke"';
    let svg = `<svg viewBox="0 0 100 86" preserveAspectRatio="none"><line x1="0" y1="50" x2="100" y2="50" stroke="${INK}" ${NS} style="stroke-width:4px"/>`;
    for (let v = 0; v <= max; v++) svg += `<line x1="${xs(v)}" x2="${xs(v)}" y1="${v % step ? 46 : 42}" y2="54" stroke="${INK}" ${NS} style="stroke-width:${v % step ? 1.5 : 3}px"/>`;
    hops.forEach(([a, b], i) => { const m = (xs(a) + xs(b)) / 2; svg += `<path d="M${xs(a)} 48 Q${m} ${Math.max(14, 46 - Math.min(30, ((b - a) / max) * 150))} ${xs(b)} 48" fill="none" stroke="${i % 2 ? '#ff5fa2' : '#0090b8'}" ${NS} style="stroke-width:4px"/>`; });
    svg += '</svg>';
    let labs = '';
    for (const v of lit) labs += `<span class="cc-nline__dot" style="left:${xs(v)}%"></span>`;
    if (G.goal) labs += `<span class="cc-nline__goal" style="left:${xs(G.goal)}%">★</span>`;
    for (let v = 0; v <= max; v += step) labs += `<span class="cc-nline__lab${lit.has(v) ? ' is-lit' : ''}" style="left:${xs(v)}%">${v}</span>`;
    inner.innerHTML = svg + labs;
  }

  /* ───────────── models: paint ───────────── */
  function sentPaint(best) {
    sentEl.classList.toggle('is-best', !!best);
    if (best) { sentEl.innerHTML = `<b>${best}</b>`; return; }
    const sc = G.scoops;
    if (!sc.length) { sentEl.innerHTML = '<b>0</b> <small>EMPTY MUG</small>'; return; }
    let terms = sc.map((s, i) => `<span class="t${i % 2 ? ' p' : ''}">${s}</span>`);
    let more = '';
    if (remix) {
      if (terms.length > 8) { terms = [terms[0], terms[1], '<i>…</i>', ...terms.slice(-3)]; more = `<small>(${sc.length} SCOOPS)</small>`; }
    } else if (terms.length > (smallView ? 3 : 5)) {
      // long sums in the counter pill: equal scoops read as n × s, mixed ones as first + … + last
      if (sc.every((v) => v === sc[0])) { sentEl.innerHTML = `<span class="t">${sc.length}</span><i>×</i><span class="t p">${sc[0]}</span><i>=</i><b>${G.total}</b>`; return; }
      terms = smallView ? [terms[0], '<i>…</i>', terms[terms.length - 1]] : [terms[0], terms[1], '<i>…</i>', ...terms.slice(-2)];
    }
    sentEl.innerHTML = terms.join('<i>+</i>') + `<i>=</i><b>${G.total}</b>${more}`;
  }
  function countPaint(pop) {
    countNum.textContent = String(G.total);
    const n = G.order && !remix ? G.order.n : remix && G.goal ? G.goal : 0;
    countEl.classList.toggle('is-over', n > 0 && G.total > n);
    countEl.classList.toggle('is-exact', n > 0 && G.total === n);
    if (pop) { countEl.classList.remove('is-pop'); void countEl.offsetWidth; countEl.classList.add('is-pop'); }
  }
  function overPaint() {
    const n = G.order ? G.order.n : 0;
    if (!remix && n && G.total > n) {
      const d = G.total - n;
      gapEl.className = 'cc-gap over';
      gapEl.textContent = L().mode === 'groups' ? `+${G.scoops.length - G.order.k} ${G.scoops.length - G.order.k === 1 ? 'SCOOP' : 'SCOOPS'} OVER` : `${d} TOO MANY`;
      gapPin.show(true);
      setBulb('#ff8a1e');
    } else if (!G.underShown) { gapPin.show(false); setBulb(G.stopped ? '#ffcf33' : '#8ec640'); }
  }
  function dialPaint(turn) {
    dialNum.textContent = String(curSize());
    S.hud.set('scoop', String(curSize()));
    if (turn) { dialEl.classList.remove('is-turn', 'is-wob'); void dialEl.offsetWidth; dialEl.classList.add('is-turn'); }
  }
  function dialWobble() { dialEl.classList.remove('is-turn', 'is-wob'); void dialEl.offsetWidth; dialEl.classList.add('is-wob'); machState.wob = 1; }
  function scoopColor(i) { const t = TOPPINGS[topping] || TOPPINGS.MARSHMALLOWS; return t.colors[i % 2]; }
  function recolor() { let k = 0; G.scoops.forEach((s, si) => { for (let j = 0; j < s; j++) if (MM[k]) MM[k++].color = scoopColor(si); }); }

  /* ───────────── actions ───────────── */
  function canPlay() { return alive && G.phase === 'play' && !S.cardOpen && !(bend && bend.busy); }
  function pour() {
    if (!canPlay() || G.busy) return false;
    const s = curSize(), lv = L(), o = G.order, n = o ? o.n : 0;
    if (!remix && lv.mode === 'groups' && s !== o.size) {
      dialWobble(); sfx.tick();
      say(`The dial says <b>${s}</b>. Set it to <b>${o.size}</b> first!`, 'wait');
      S.notYet('space', { right: s < o.size ? 'right' : 'left' });
      return false;
    }
    if (G.stopped) {
      machState.wob = 0.5; sfx.tick();
      S.rail.glow('up', true);
      kit.hud.message(remix ? 'Stopped at the ★! ↑ DRINK or ↓ SPOON' : 'The machine clicked shut. ↑ SERVE!', 1800);
      return false;
    }
    if (G.total + s > M.cap) {
      machState.wob = 0.7; sfx.tick();
      kit.hud.message(`The mug is full! ${M.cap} is the most.`, 1800);
      return false;
    }
    const k0 = G.total, prev = G.total, si = G.scoops.length;
    G.scoops.push(s); G.total += s; G.pours++; G.underShown = false;
    if (G.ghostTo) showGhosts(G.total, G.ghostTo);
    if (!remix && lv.id === 1 && G.total === 1 && G.oi === 0) kit.hud.message('Keep holding SPACE: 1, 2, 3…', 2200);
    const now = S.time, rm = S.reducedMotion, from = mugG.worldToLocal(chuteWorld());
    fitFrame();
    for (let j = 0; j < s; j++) {
      const [x, y, z, ry] = M.pile[Math.min(k0 + j, M.pile.length - 1)];
      MM.push({ x, y, z, ry, color: scoopColor(si), t0: now + j * (rm ? 0.02 : 0.045), dur: rm ? 0.2 : 0.26 + (from.y - y) * 0.02, fx: from.x + (Math.random() - 0.5) * 0.4, fy: from.y, fz: from.z + 0.2, spin: rm ? 0 : (Math.random() - 0.5) * 6 });
      MM[MM.length - 1].land = MM[MM.length - 1].t0 + MM[MM.length - 1].dur;
    }
    machState.lever = 1; machState.wob = Math.max(machState.wob, 0.25);
    sfx.sweep(520, 300, 0.12, 'triangle', 0.06);
    const total = G.total, my = G.orderId, landMs = (rm ? 200 : 300 + s * 45);
    kit.afterExact(landMs).then(() => {
      if (!alive || my !== G.orderId) return;
      sfx.note(60 + Math.min(si, 12) * 2, 0.12, 'sine', 0.2);
      sfx.noise(0.06, { filter: 1800, gain: 0.05 });
      sfx.say(String(total), { interrupt: true });
      countPaint(true);
      S.shout(`${total}!`, mugWorld(0, MUG_H + 0.6, 1), { size: 40, color: si % 2 ? '#ff9cc6' : '#ffffff' });
      rulerPaint();
      if (total % 10 === 0) sfx.note(84, 0.1, 'triangle', 0.08);
    });
    // live model reactions
    if (!remix && o) {
      if (lv.autoStop && G.total >= n) { G.stopped = true; kit.after(landMs + 120).then(() => { if (!alive || my !== G.orderId) return; machineClick(); }); }
      if (prev <= n && G.total > n && !G.overShown) {
        G.overShown = true;
        kit.after(landMs + 60).then(() => { if (alive && my === G.orderId && G.total > n) overshoot(s, n, prev); });
      }
    } else if (remix) {
      if (bend.get('auto') && G.goal && G.total >= G.goal) { G.stopped = true; kit.after(landMs + 120).then(() => { if (alive && my === G.orderId) machineClick(); }); }
      nlinePaint();
    }
    sentPaint(); countPaint(false); overPaint(); scoopCountPaint();
    if (!remix && lv.mode !== 'free' && lv.id > 1) { S.rail.glow('space', false); }
    return true;
  }
  function machineClick() {
    sfx.note(79, 0.06, 'square', 0.06); sfx.note(72, 0.1, 'triangle', 0.1, 0.07);
    S.shout('CLICK!', V3(0, machState.y + 1, 1.4), { size: 38, color: '#ffcf33' });
    setBulb('#ffcf33');
    S.rail.glow('space', false); S.rail.glow('up', true); S.rail.glow('click', !remix);
    if (!remix) { say(`<span class="big">${G.order.n}!</span><span class="sm">Now ↑ SERVE it to me!</span>`, 'happy'); pinServe.show(true); }
  }
  function overshoot(s, n, prev) {
    if (G.phase !== 'play') return;
    sfx.sweep(700, 260, 0.35, 'sine', 0.1);
    S.burst(mugWorld(0, MUG_H + 0.2, 0.6), { count: 18, colors: ['#fff1dc', '#ffffff', '#ffd9b0'], up: 3, speed: 2.4, size: 0.7 });
    if (cur) { cur.spr.setMood('oops'); cur.spr.hop(0.3, 300); }
    S.rail.glow('down', true);
    if (L().mode === 'factors' && n % s !== 0 && prev < n) {
      dialWobble();
      say(`<b>${s}s</b> jump over <b>${n}</b>! Spoon out and try another scoop.`, 'oops');
      kit.hud.message(`${s}s jump over ${n}! Try another scoop.`, 2400);
    } else {
      say(`Whoa! That's over <b>${n}</b>. ↓ SPOON takes a scoop out.`, 'oops');
    }
  }
  function scoopCountPaint() {
    const on = !remix && G.order && L().mode === 'groups';
    countSc.textContent = on ? `SCOOP ${G.scoops.length} OF ${G.order.k}` : '';
    countSc.style.display = on ? '' : 'none';
  }
  function spoonOut() {
    if (!canPlay() || G.busy) return;
    spoonState.dip = 1;
    if (!G.scoops.length) { sfx.tick(); kit.hud.message('The mug is empty!', 1200); return; }
    const s = G.scoops.pop();
    G.total -= s;
    const out = MM.splice(MM.length - s, s);
    const to = SPOON_AT, rm = S.reducedMotion;
    for (const m of out) { const w = mugWorld(m.x, m.y, m.z); FLY.push({ fx: w.x, fy: w.y, fz: w.z, tx: to[0] - 0.5, ty: to[1] + 0.6, tz: to[2], t0: S.time, dur: rm ? 0.2 : 0.38, color: m.color }); }
    sfx.sweep(900, 600, 0.1, 'triangle', 0.08); sfx.note(86, 0.06, 'sine', 0.06, 0.08);
    if (G.order && G.total <= G.order.n) { G.overShown = false; if (cur && !G.busy) cur.spr.setMood('wait'); S.rail.glow('down', false); }
    if (G.stopped && (!G.order || remix || G.total < G.order.n)) { G.stopped = false; S.rail.glow('up', false); }
    if (remix && G.goal && G.total < G.goal) G.stopped = false;
    G.underShown = false; gapPin.show(false); fitFrame(); if (G.ghostTo) showGhosts(G.total, G.ghostTo);
    sentPaint(); countPaint(true); overPaint(); rulerPaint(); scoopCountPaint(); nlinePaint();
    sfx.say(String(G.total), { interrupt: true });
  }
  function changeSize(dir) {
    if (!canPlay() || G.busy) return;
    const lv = L();
    if (!remix && lv.mode === 'fixed') {
      dialWobble(); sfx.tick();
      if (lv.id === 1) { S.notYet(dir < 0 ? 'left' : 'right', { right: G.stopped ? 'up' : 'space' }); kit.hud.message('Today the machine only does 1s!', 1600); }
      else { kit.hud.message(`${cur ? cur.name : 'The customer'} picked ${curSize()}s for this cup.`, 1600); }
      return;
    }
    if (!remix && (lv.mode === 'groups' || lv.mode === 'factors') && G.scoops.length) {
      dialWobble(); sfx.tick();
      S.notYet(dir < 0 ? 'left' : 'right', { right: 'down' });
      kit.hud.message('One scoop size per mug: ↓ SPOON out first.', 2000);
      return;
    }
    const ni = Math.max(0, Math.min(G.sizes.length - 1, G.sizeIdx + dir));
    if (ni === G.sizeIdx) { dialWobble(); sfx.tick(); return; }
    G.sizeIdx = ni;
    sfx.note(67 + ni * 2, 0.08, 'triangle', 0.12); sfx.tick();
    dialPaint(true);
    machState.wob = 0.3;
    if (!remix && lv.mode === 'groups' && curSize() === G.order.size) { S.rail.glow('space', true); S.rail.off('space', false); S.rail.off('up', false); say(`<span class="big">${G.order.k} scoops of ${G.order.size}!</span><span class="sm">Yes, ${G.order.size}s! Now pour.</span>`, 'happy'); }
    else if (!remix && lv.mode === 'groups') { S.rail.off('space', true); S.rail.off('up', true); }
  }

  async function serve() {
    if (!canPlay() || G.busy) return;
    if (remix) return drink();
    const o = G.order, lv = L(), my = G.orderId;
    if (lv.mode === 'groups' && curSize() !== o.size && !G.scoops.length) { dialWobble(); S.notYet('up', { right: curSize() < o.size ? 'right' : 'left' }); say(`Set the dial to <b>${o.size}</b> first!`, 'wait'); return; }
    if (lv.autoStop && G.total < o.n) {
      S.notYet('up', { right: 'space' });
      say(`<span class="big">${o.n}, please!</span><span class="sm">I see ${G.total}. Hold SPACE for ${o.n - G.total} more.</span>`, 'wait');
      cur.spr.hop(0.25, 300);
      return;
    }
    const res = judge(lv, o, G.scoops, o.again ? G.notSize : null);
    G.busy = true; G.holding = false; G.serves++;
    S.rail.glow('up', false); S.rail.glow('click', false);
    await kit.tween(mugG.position, { x: -2.3 }, 320, 'out');
    if (!alive || my !== G.orderId) return;
    if (res.kind === 'exact') return served(o, lv, my);
    // not yet: the model shows the difference, the mug comes back
    if (res.kind !== 'same') G.wrong++;
    const n = o.n, t = res.total, d = res.diff;
    sfx.miss();
    if (res.kind === 'over') {
      cur.spr.setMood('oops'); cur.spr.squash(0.3);
      const many = lv.mode === 'groups' ? `I wanted <b>${o.k} scoops of ${o.size}</b>. That's ${G.scoops.length} scoops: <b>${res.scoopDiff} too many!</b>`
        : `I wanted <b>${n}</b>. That's ${t}: <b>${d} too many!</b>`;
      say(many, 'oops');
      spill();
      S.rail.glow('down', true);
      kit.hud.caption('[foam spills over]', 1800);
    } else if (res.kind === 'under') {
      cur.spr.setMood('wait'); cur.spr.hop(0.25, 300);
      say(lv.mode === 'groups' ? `<b>${o.k} scoops of ${o.size}</b>, please. I see ${G.scoops.length}. <b>Just ${res.scoopDiff} more!</b>`
        : `<b>${n}</b>, please. I see ${t}. <b>Just ${d} more!</b>`, 'wait');
      showGhosts(t, n);
      G.underShown = true;
      gapEl.className = 'cc-gap under'; gapEl.textContent = lv.mode === 'groups' ? `${res.scoopDiff} MORE ${res.scoopDiff === 1 ? 'SCOOP' : 'SCOOPS'}` : `${d} MORE`;
      gapPin.show(true);
      S.rail.glow('space', true);
    } else {
      cur.spr.setMood('laugh'); cur.spr.hop(0.5, 380);
      sfx.note(76, 0.1, 'triangle', 0.1); sfx.note(81, 0.14, 'triangle', 0.1, 0.1);
      say(`Ha! <b>${G.notSize}s</b> again! Same as last time! Try a <b>different scoop</b>.`, 'laugh');
      S.rail.glow('down', true);
    }
    await kit.after(500);
    if (!alive || my !== G.orderId) return;
    await kit.tween(mugG.position, { x: MUG_HOME[0] }, 360, 'out');
    if (!alive || my !== G.orderId) return;
    G.busy = false;
  }
  async function spill() {
    const rm = S.reducedMotion;
    S.burst(mugWorld(0, MUG_H + 0.2, 0.5), { count: 30, colors: ['#fff1dc', '#ffffff', '#ffd9b0', '#c98a55'], up: 5, speed: 3.5, size: 0.8 });
    S.bump(2);
    sfx.noise(0.35, { filter: 700, gain: 0.08 });
    const pz = { k: 0 };
    kit.tween(pz, { k: 1 }, rm ? 100 : 400, 'out').then(() => {});
    const offP = S.onFrame(() => { const k = Math.max(0.001, pz.k); puddle.scale.set(1.5 * k, 0.12 * k + 0.001, 1.1 * k); });
    await kit.after(450);
    // the café reindeer pops up and slurps it
    pup.setBase(-2.2); pup.obj.position.x = -6.9; pup.setMood('happy');
    const up = { y: -2.2 };
    const offU = S.onFrame(() => pup.setBase(up.y));
    await kit.tween(up, { y: 0.9 }, rm ? 80 : 320, 'out');
    if (!alive) return;
    pup.setMood('slurp');
    S.shout('SLURP!', V3(-6.9, COUNTER_TOP + 3.2, 1), { size: 40, color: '#ff9cc6' });
    sfx.noise(0.3, { filter: 900, gain: 0.1 });
    kit.hud.caption('[slurp!] The café reindeer drinks the spill.', 1800);
    for (let i = 0; i < 3; i++) { pup.squash(0.25); await kit.after(160); if (!alive) return; }
    await kit.tween(pz, { k: 0 }, 260, 'in');
    pup.setMood('laugh');
    await kit.after(380);
    if (!alive) return;
    await kit.tween(up, { y: -2.4 }, rm ? 80 : 300, 'in');
    offU(); offP(); puddle.scale.set(0.001, 0.001, 0.001);
  }
  async function served(o, lv, my) {
    G.phase = 'served';
    // slide the mug all the way down the counter to the customer
    sfx.noise(0.35, { filter: 1400, gain: 0.08 });
    await kit.tween(mugG.position, { x: CUST_X + 2.2 }, 460, 'out');
    if (!alive || my !== G.orderId) return;
    const best = bestForm(G.scoops, lv.id);
    cur.spr.setMood('sip'); cur.spr.hop(0.6, 420);
    sfx.good(); sfx.noise(0.3, { filter: 900, gain: 0.1, delay: 0.15 });
    kit.hud.caption('[slurp] Yum!', 1400);
    sentPaint(best);
    if (lv.id > 1) sfx.say(best.replace('×', 'times'), { interrupt: true });
    say(`<span class="big">Yum!</span><span class="sm">${best}</span>`, 'sip');
    hearts(cur.spr.obj.position.x + 0.4, 5.2);
    S.burst(mugWorld(0, MUG_H, 0.6), { count: 24, colors: ['#ff5fa2', '#ff9cc6', '#ffffff', '#ffcf33'], up: 5, speed: 3, size: 0.7 });
    if (Date.now() - lastPraise > 3000) { lastPraise = Date.now(); S.shout(kit.praise().toUpperCase(), V3(0, machState.y + 1.6, 1), { size: 44, color: '#ffcf33' }); }
    G.cups++;
    S.hud.set('cups', `${G.cups}/${lv.orders.length}`); S.hud.flash('cups');
    addCoins(3);
    if (lv.mode === 'factors') { G.lastSize[o.n] = G.scoops[0]; }
    if (lv.mode === 'free' && G.pours === minTensOnes(o.n)) {
      G.bonus++;
      S.hud.set('bonus', `⚙ ${G.bonus}`); S.hud.flash('bonus');
      kit.after(500).then(() => { if (!alive) return; S.shout('BONUS GEAR!', V3(4.5, machState.y + 1, 1), { size: 40, color: '#8ef0d0' }); F.playJingle(sfx, 'twinkle'); });
    }
    await kit.after(1500);
    if (!alive || my !== G.orderId) return;
    // the customer drinks it: the mug empties, they wave and go
    countPaint(false); sentPaint(); scoopCountPaint(); orderLine(0); showGhosts(0, 0); rulerPaint(); gapPin.show(false); bigPin.show(false); clearMarks();
    // the customer picks the mug up and takes it with them
    await kit.tween(mugG.position, { x: CUST_X + 1.1, y: MUG_HOME[1] + 1.1 }, 320, 'out');
    if (!alive || my !== G.orderId) return;
    const walkOff = customerOut();
    await kit.tween(mugG.position, { x: -18 + 1.1 }, 520, 'in');
    await walkOff;
    if (!alive || my !== G.orderId) return;
    // a fresh mug pops onto the counter
    MM.length = 0; G.scoops = []; G.total = 0;
    countPaint(false); sentPaint(); scoopCountPaint();
    mugG.position.set(MUG_HOME[0], MUG_HOME[1], MUG_HOME[2]);
    mugG.scale.setScalar(0.01);
    sfx.note(79, 0.08, 'triangle', 0.1);
    await kit.tween(mugG.scale, { x: 1, y: 1, z: 1 }, 260, 'out');
    if (!alive || my !== G.orderId) return;
    G.busy = false;
    nextOrder();
  }
  function hearts(x, y) {
    for (let i = 0; i < 4; i++) {
      kit.after(i * 140).then(() => {
        if (!alive) return;
        const el = document.createElement('div'); el.className = 'cc-heart'; el.textContent = '♥';
        const p = S.pin(el, V3(x + (i - 1.5) * 0.7, y + (i % 2) * 0.4, CUST_Z + 1), { anchor: 'center' });
        kit.after(1400).then(() => p.remove());
      });
    }
  }
  let lastPraise = 0;

  /* ───────────── customers in / out ───────────── */
  async function customerIn(ci) {
    cur = custs[ci];
    cur.spr.obj.visible = true; cur.spr.obj.position.x = -18; cur.spr.setMood('happy');
    bubWho.textContent = cur.name;
    sfx.note(72, 0.06, 'triangle', 0.06); sfx.note(76, 0.06, 'triangle', 0.06, 0.1);
    if (!S.reducedMotion) cur.spr.hop(0.4, 380);
    await kit.tween(cur.spr.obj.position, { x: CUST_X }, 650, 'out');
  }
  async function customerOut() {
    bubPin.show(false);
    if (!cur) return;
    const c = cur;
    c.spr.setMood('happy');
    if (!S.reducedMotion) c.spr.hop(0.5, 380);
    await kit.tween(c.spr.obj.position, { x: -18 }, 520, 'in');
    c.spr.obj.visible = false;
  }

  /* ───────────── orders, levels ───────────── */
  function orderBubble(o, lv) {
    if (lv.mode === 'groups') return `<span class="big">${o.k} scoops of ${o.size}!</span><span class="sm">Set the dial, then pour.</span>`;
    if (lv.mode === 'factors' && o.again) return `<span class="big">${o.n} again!</span><span class="sm">A <b>different scoop</b> than last time (not ${G.notSize}s)!</span>`;
    if (lv.mode === 'factors') return `<span class="big">${o.n}, please!</span><span class="sm">Any scoop that lands right on ${o.n}.</span>`;
    if (lv.mode === 'free') return `<span class="big">${o.n}, please!</span><span class="sm">Tens and ones.</span>`;
    if (lv.id === 1) return `<span class="big">${o.n}, please!</span><span class="sm">Hold SPACE to pour.</span>`;
    return `<span class="big">${o.n}, please!</span><span class="sm">Count by ${o.size}s!</span>`;
  }
  function hintLadder(o, lv) {
    const p = plan(lv, o, G.notSize), k = p.reduce((a, [, c]) => a + c, 0);
    const first = p[0] ? p[0][0] : 2;
    const skip = (s) => [s, 2 * s, 3 * s].join(', ') + '…';
    if (lv.id === 1) return ['Hold SPACE and count with the machine: 1, 2, 3…', 'Fill the mug up to the gold line.', 'Pour until the machine clicks, then ↑ SERVE!'];
    if (lv.mode === 'free') return ['Tens are quick! Count 10, 20, 30… then the ones.', 'Look: the ghost marshmallows show each scoop.', p.map(([s, c]) => `${c} ${s === 10 ? (c === 1 ? 'ten' : 'tens') : (c === 1 ? 'one' : 'ones')}`).join(', then ')];
    if (lv.mode === 'groups') return [`Set the dial to ${o.size} with ← →, then pour.`, 'Look: the ghost marshmallows show each scoop.', `${o.k} scoops of ${o.size}!`];
    if (lv.mode === 'factors') return [`Which scoops land right on ${o.n}? Try counting by 2s, 3s, 4s, 5s.`, `Look: ${first}s land right on ${o.n}.`, `${first}s: ${k} scoops!`];
    return [`Count out loud with the machine: ${skip(o.size)}`, 'Look: the ghost marshmallows show each scoop.', `${k} scoops!`];
  }
  let hints = null, hintStep = 0;
  function onHint() {
    if (!alive || S.cardOpen) return;
    if (remix) { kit.hud.message('Hold SPACE to pour, ↑ to drink. CLICK bends the café!', 2400); return; }
    if (G.phase !== 'play' || !G.order || !hints) return;
    hints.next(); hintStep = Math.min(3, hintStep + 1);
    const lv = L(), o = G.order, p = plan(lv, o, G.notSize);
    if (hintStep === 1) { S.rail.glow('space', true); return; }
    // step 2+: ghost marshmallows + skip-count marks where each scoop lands
    showGhosts(G.total, o.n);
    clearMarks();
    const ms = marks(p);
    const show = [];
    for (let i = ms.length - 1; i >= 0; i--) if (!show.length || show[show.length - 1] - ms[i] >= 2) show.push(ms[i]);
    for (const v of show.slice(0, 12)) {
      const el = document.createElement('div'); el.className = 'cc-mark'; el.textContent = String(v);
      const [x, y] = slot(v - 1);
      markPins.push(S.pin(el, () => trayWorld(x, y, MM_Z + 0.45), { anchor: 'center' }));
    }
    if (hintStep >= 3) {
      bigEl.innerHTML = hintLadder(o, lv)[2].toUpperCase();
      bigPin.show(true);
      const s0 = p[0] ? p[0][0] : curSize();
      if ((lv.mode === 'free' || lv.mode === 'factors' || lv.mode === 'groups') && curSize() !== s0 && !G.scoops.length) S.rail.glow(curSize() < s0 ? 'right' : 'left', true);
      else S.rail.glow(G.total >= o.n ? (G.total > o.n ? 'down' : 'up') : 'space', true);
    }
  }

  async function startLevel() {
    const lv = L(), my = ++run;
    G.phase = 'card'; G.oi = 0; G.wrong = 0; G.cups = 0; G.bonus = 0;
    kit.hud.level(G.li + 1, LEVELS.length);
    S.hud.set('cups', `0/${lv.orders.length}`);
    S.hud.set('bonus', lv.mode === 'free' ? '⚙ 0' : null);
    setFrame(10);
    G.sizes = lv.sizes.slice(); G.sizeIdx = 0; dialPaint(false);
    const fixed = lv.mode === 'fixed';
    S.rail.off('left', fixed); S.rail.off('right', fixed);
    pinL.show(!fixed); pinR.show(!fixed);
    dialEl.classList.toggle('is-lock', fixed);
    G.custSeq = lv.mode === 'factors' ? customerOrder(lv, G.li % 4) : lv.orders.map((_, i) => (i + G.li) % 4);
    const lines = {
      1: ['Hold SPACE: the machine pours 1 at a time.', 'It stops at the gold line. Then ↑ SERVE!'],
      2: ['Each customer sets the scoop: 2s, 5s or 10s.', 'Count along, stop at the order, ↑ SERVE.'],
      3: ['← → swaps the scoop: 1 or 10.', 'Tens first, then ones: fewest scoops = BONUS!'],
      4: ['"4 scoops of 5": set the dial with ← →.', 'Then pour that many scoops.'],
      5: ['Any scoop that lands right on the number!', 'Some customers come back for a different scoop.'],
    }[lv.id];
    await S.card({ kicker: `LEVEL ${lv.id} OF ${LEVELS.length}`, title: lv.name, lines, keys: [{ key: 'space', label: 'OPEN UP', primary: true }] });
    if (!alive || my !== run) return;
    startOrder();
  }
  async function startOrder() {
    const lv = L(), o = lv.orders[G.oi], my = ++run;
    G.orderId++; G.order = o; G.phase = 'walkin'; G.busy = true;
    G.scoops = []; G.total = 0; MM.length = 0; G.stopped = false; G.pours = 0; G.overShown = false; G.underShown = false; hintStep = 0;
    G.notSize = o.again ? G.lastSize[o.n] : null;
    G.hideTarget = lv.mode === 'groups';
    setFrame(frameFor(o.n));
    if (lv.mode === 'fixed') { G.sizeIdx = Math.max(0, lv.sizes.indexOf(o.size)); dialPaint(true); }
    orderLine(G.hideTarget ? 0 : o.n);
    showGhosts(0, lv.autoStop ? o.n : 0);
    clearMarks(); gapPin.show(false); bigPin.show(false);
    sentPaint(); countPaint(false); rulerPaint(); overPaint(); scoopCountPaint(); setBulb('#8ec640');
    S.rail.glow('up', false); S.rail.glow('down', false); S.rail.glow('click', false);
    pinServe.show(lv.id <= 2); pinSpoon.show(lv.id <= 3); pinPour.show(lv.id <= 2);
    hints = kit.hint(hintLadder(o, lv));
    await customerIn(G.custSeq[G.oi]);
    if (!alive || my !== run) return;
    bubPin.show(true);
    say(orderBubble(o, lv), 'wait');
    sfx.say(lv.mode === 'groups' ? `${o.k} scoops of ${o.size}, please!` : o.again ? `${o.n} again, with a different scoop!` : `${o.n}, please!`, { interrupt: true });
    if (lv.mode === 'groups') {
      scoopCountPaint();
      const ok = curSize() === o.size;
      S.rail.off('space', !ok); S.rail.off('up', !ok);
      S.rail.glow(ok ? 'space' : curSize() < o.size ? 'right' : 'left', true);
    } else { S.rail.off('space', false); S.rail.off('up', false); S.rail.glow('space', true); }
    G.phase = 'play'; G.busy = false;
  }
  function nextOrder() {
    G.oi++;
    if (G.oi < L().orders.length) return startOrder();
    levelDone();
  }
  async function levelDone() {
    const lv = L(), my = ++run;
    G.phase = 'card'; G.order = null; orderLine(0); rulerPaint(); bigPin.show(false);
    ['left', 'right', 'space', 'up'].forEach((k) => { S.rail.glow(k, false); S.rail.off(k, false); });
    const stars = lv.id === 1 ? 3 : kit.rate(G.wrong, 1, 4);
    G.levelStars.push(stars);
    ctx.progress((G.li + 1) / LEVELS.length, `level ${lv.id} done`);
    F.playJingle(sfx, 'open');
    S.burst(mugWorld(0, MUG_H, 0.6), { count: 40, colors: F.GOLD_BURST, up: 7, speed: 4 });
    if (G.li + 1 >= LEVELS.length) return finish();
    const extra = lv.mode === 'free' ? `Bonus gears: ${G.bonus} of ${lv.orders.length}.` : G.wrong ? `Mugs sent back: ${G.wrong}.` : 'Every cup just right!';
    await S.card({ kicker: `LEVEL ${lv.id} DONE`, title: lv.name, stars: [stars, 3], lines: [`${G.cups} cups served!`, { text: extra, small: true }], keys: [{ key: 'space', label: 'NEXT', primary: true }] });
    if (!alive || my !== run) return;
    G.li++;
    startLevel();
  }
  function finalStars() {
    const a = G.levelStars.length ? G.levelStars.reduce((x, y) => x + y, 0) / G.levelStars.length : 3;
    return Math.max(1, Math.min(3, Math.round(a)));
  }
  function complete(stars, data) {
    if (G.completed) return;
    G.completed = true;
    ctx.complete({ stars, score: G.levelStars.reduce((a, b) => a + b, 0) || stars, data });
  }
  async function finish() {
    const my = ++run;
    G.phase = 'done';
    const stars = finalStars();
    complete(stars, { levelStars: G.levelStars.slice() });
    F.playJingle(sfx, 'bells');
    for (let i = 0; i < 4; i++) {
      kit.after(i * 380).then(() => { if (alive) S.burst(V3(-6 + i * 4, 7 + (i % 2), 0.5), { count: 30, colors: i % 2 ? F.XMAS_BURST : F.GOLD_BURST, up: 6, speed: 5 }); });
    }
    await kit.after(1200);
    if (!alive || my !== run) return;
    await S.card({ kicker: 'COCOA COUNT CAFÉ', title: 'Café Champion!', stars: [stars, 3], lines: ['Every customer got just the right cup.', { text: 'You counted by 1s, 2s, 5s, 10s… and found many ways!', small: true }], keys: [{ key: 'space', label: 'DONE', primary: true }] });
  }

  /* ───────────── remix: Cocoa Lab ───────────── */
  function applySizes(fromRow) {
    G.sizes = (SIZE_SETS[bend.get('sizes')] || [2, 5, 10]).slice();
    G.sizeIdx = Math.min(G.sizeIdx, G.sizes.length - 1);
    dialPaint(fromRow);
    if (fromRow) newGoal();
  }
  function applyMug() {
    const cap = bend.get('mug');
    while (G.total > cap && G.scoops.length) { const s = G.scoops.pop(); G.total -= s; MM.splice(MM.length - s, s); }
    setFrame(cap);
    newGoal();
    sentPaint(); countPaint(false); nlinePaint();
  }
  function applyTopping(v) {
    topping = TOPPINGS[v] ? v : 'MARSHMALLOWS';
    mmIns.mesh.geometry = mmGeo[topping];
    recolor();
  }
  function newGoal() {
    if (!remix) return;
    const r = Math.random;
    const s = G.sizes[Math.floor(r() * G.sizes.length)];
    const kMax = Math.max(2, Math.floor(M.cap / s));
    const k = Math.max(2, Math.min(kMax, 2 + Math.floor(r() * Math.min(8, kMax - 1))));
    G.goal = Math.min(M.cap, s * k);
    G.order = { n: G.goal };
    G.stopped = false;
    orderLine(G.goal); rulerPaint(); nlinePaint(); countPaint(false);
    if (cur) say(`<span class="big">Try ${G.goal}!</span><span class="sm">Or pour anything you like.</span>`, 'happy');
  }
  async function drink() {
    const my = G.orderId;
    if (!G.total) { sfx.tick(); kit.hud.message('Pour something first: hold SPACE!', 1600); S.rail.glow('space', true); return; }
    G.busy = true; G.holding = false;
    const hit = G.goal && G.total === G.goal;
    await kit.tween(mugG.position, { x: -2.3 }, 300, 'out');
    if (!alive) return;
    sfx.noise(0.5, { filter: 800, gain: 0.12 });
    kit.hud.caption('[big slurp]', 1400);
    S.shout(hit ? 'PERFECT!' : 'SLURRRP!', V3(-3, machState.y, 1), { size: 46, color: hit ? '#ffcf33' : '#ff9cc6' });
    if (cur) { cur.spr.setMood('sip'); cur.spr.hop(0.5, 380); }
    if (hit) { sfx.good(); hearts(CUST_X + 0.4, 5.2); }
    if (G.total) say(`<span class="big">${bestForm(G.scoops, 0)}</span><span class="sm">${hit ? 'Right on the ★!' : 'Yum!'}</span>`, 'sip');
    S.burst(mugWorld(0, MUG_H, 0.6), { count: 22, colors: ['#ff9cc6', '#ffffff', '#c98a55'], up: 4, speed: 3 });
    await kit.after(900);
    if (!alive) return;
    MM.length = 0; G.scoops = []; G.total = 0;
    G.drinks++; S.hud.set('cups', String(G.drinks)); S.hud.flash('cups');
    addCoins(2);
    await kit.tween(mugG.position, { x: MUG_HOME[0] }, 300, 'out');
    if (!alive) return;
    G.orderId = my + 1;
    newGoal(); sentPaint(); countPaint(false); nlinePaint(); rulerPaint();
    G.busy = false;
    if (G.drinks >= 3 && !G.completed) { ctx.progress(1, 'three drinks in the lab'); complete(3, { remix: true, drinks: G.drinks }); }
  }
  async function startRemix() {
    G.phase = 'card';
    G.li = 4;                                 // a factors-style lab level (only used for labels)
    applySizes(false);
    applyTopping(bend.get('topping'));
    setFrame(bend.get('mug'));
    pinL.show(true); pinR.show(true); pinPour.show(true); pinSpoon.show(false); pinServe.show(false);
    await S.card({ kicker: 'FREE PLAY', title: 'Cocoa Lab', lines: ['Pour anything into the giant mug!', '↑ DRINKS it. CLICK opens SETTINGS.'], keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    await customerIn(3);
    if (!alive) return;
    bubPin.show(true);
    newGoal();
    sentPaint(); countPaint(false); nlinePaint();
    G.phase = 'play';
    bend.locked = false;
    S.rail.glow('space', true);
    kit.hud.message('CLICK or ⚙ opens SETTINGS', 2200);
  }

  /* ───────────── keys (after the BEND panel) ───────────── */
  const offs = [
    keys.on('space', () => {
      if (!canPlay()) return;
      if (pour()) { G.holding = true; G.nextT = S.time + interval(); S.rail.glow('space', false); }
    }),
    keys.onUp('space', () => { G.holding = false; }),
    keys.on('left', () => changeSize(-1)),
    keys.on('right', () => changeSize(1)),
    keys.on('down', () => spoonOut()),
    keys.on('up', () => serve()),
    keys.on('click', () => { if (!remix) serve(); }),
    keys.on('f', onHint),
  ];

  /* ───────────── frame ───────────── */
  const spoonState = { dip: 0 };
  S.onFrame((dt, t) => {
    // keep the order bubble inside the play view (narrow windows)
    if (bubPin.shown) {
      const vr = S.view.getBoundingClientRect(), br = bubble.getBoundingClientRect();
      if (br.width) {
        const nat = br.left - bubOff[0], natTop = br.top - bubOff[1];
        bubOff[0] = Math.max(0, vr.left + 12 - nat) - Math.max(0, nat + br.width - (vr.right - 12));
        bubOff[1] = Math.max(0, vr.top + 22 - natTop);
      }
    }
    {
      const vr = S.view.getBoundingClientRect();
      const small = vr.width < 1000;
      if (small !== smallView) { smallView = small; if (G.scoops && !sentEl.classList.contains('is-best')) sentPaint(); }
      bubble.classList.toggle('cc-narrow', small);
      // ← goes right of the dial too whenever the order bubble would reach it
      const dr = dialEl.getBoundingClientRect(), br = bubPin.shown ? bubble.getBoundingClientRect() : null;
      narrow = small || !!(br && br.width && br.right + 14 > dr.left - pinL.el.offsetWidth - 70);
      offL[0] = narrow ? 0 : -pinL.el.offsetWidth;
      if (sentPin) {
        const sr = sentEl.getBoundingClientRect();
        if (sr.width) { const nat = sr.left - sentOff[0]; sentOff[0] = -Math.max(0, nat + sr.width - (vr.right - 12)); }
      }
      if (bigPin.shown) {
        const br = bigEl.getBoundingClientRect();
        if (br.width) { const nat = br.left - bigOff[0]; bigOff[0] = Math.max(0, vr.left + 12 - nat) - Math.max(0, nat + br.width - (vr.right - 12)); }
      }
    }
    // held pour: one scoop every interval while SPACE is down (easy input: one per tap)
    if (G.holding) {
      if (!keys.isDown('space') || !canPlay() || G.busy) G.holding = false;
      else if (!(kit.settings && kit.settings.easyInput) && S.time >= G.nextT) {
        if (pour()) G.nextT += interval(); else G.holding = false;
      }
    }
    const rm = S.reducedMotion;
    // marshmallows
    const ts = TOPPINGS[topping] || TOPPINGS.MARSHMALLOWS, n = G.order && !remix ? G.order.n : 1e9;
    for (let i = 0; i < MM.length; i++) {
      const m = MM[i];
      let x = m.x, y = m.y, z = m.z, rx = 0, sc = 1, sy = 1;
      const k = (t - m.t0) / m.dur;
      if (k < 0) { x = m.fx; y = m.fy; z = m.fz; sc = 0.001; }
      else if (k < 1) { const e = 1 - (1 - k) * (1 - k); x = m.fx + (m.x - m.fx) * e; y = m.fy + (m.y - m.fy) * k * k; z = m.fz + (m.z - m.fz) * e; rx = (1 - k) * m.spin; }
      else if (!rm) { const b = t - m.t0 - m.dur; if (b < 0.2) sy = 1 - 0.28 * Math.sin((b / 0.2) * Math.PI); }
      const over = i >= n && k >= 1;
      if (over && !rm) { y += 0.08 + Math.sin(t * 5 + i) * 0.06; rx = Math.sin(t * 4 + i * 1.7) * 0.15; }
      const c = M.s * sc;
      mmIns.set(i, x, y - (1 - sy) * c * 0.4, z, c * ts.s[0] * (2 - sy), c * ts.s[1] * sy * 0.88, c * ts.s[2], m.ry, m.color, rx, ts.rz || 0);
      // the same marshmallow as a filled ten-frame cell on the tray
      const [tx, ty, tz] = slot(i);
      const b = t - m.land;
      let ps = b < 0 ? 0.001 : b < 0.22 && !rm ? 1 + 0.25 * Math.sin((b / 0.22) * Math.PI) : 1;
      let oz = 0, oy = 0, orx = 0;
      if (over) { oz = 0.3; if (!rm) { oy = Math.sin(t * 5 + i) * 0.05; orx = Math.sin(t * 4 + i * 1.7) * 0.2; } }
      trayIns.set(i, tx, ty + oy, tz + oz, CUBE * ps, CUBE * ps, CUBE * ps, 0, m.color, orx);
    }
    mmIns.count(MM.length); mmIns.commit();
    trayIns.count(Math.min(100, MM.length)); trayIns.commit();
    // spooned-out flyers
    for (let i = FLY.length - 1; i >= 0; i--) if (t - FLY[i].t0 > FLY[i].dur) FLY.splice(i, 1);
    FLY.forEach((f, i) => {
      const k = Math.min(1, (t - f.t0) / f.dur), e = 1 - (1 - k) * (1 - k);
      const fs = M.s * 0.9 * (1 - k * 0.8);
      flyIns.set(i, f.fx + (f.tx - f.fx) * e, f.fy + (f.ty - f.fy) * e + Math.sin(k * Math.PI) * 1.2, f.fz + (f.tz - f.fz) * e, fs, fs * 0.88, fs, k * 4, f.color);
    });
    flyIns.count(Math.min(12, FLY.length)); flyIns.commit();
    // machine wobble + lever
    machState.wob = Math.max(0, machState.wob - dt * 2.2);
    machG.rotation.z = rm ? 0 : Math.sin(t * 22) * 0.035 * machState.wob;
    machBody.scale.y = 1 - (rm ? 0 : 0.05 * machState.wob);
    machState.lever = Math.max(0, machState.lever - dt * 3.2);
    leverG.rotation.z = -0.9 * Math.sin(Math.min(1, machState.lever) * Math.PI);
    spoonState.dip = Math.max(0, spoonState.dip - dt * 3);
    spoonArm.rotation.z = (rm ? 0.3 : 1) * 0.5 * Math.sin(spoonState.dip * Math.PI);
    spoonArm.position.y = 0.3 + 0.5 * Math.sin(spoonState.dip * Math.PI);
    // steam curls from the mug (slow)
    const mx = mugG.position.x, top = COUNTER_TOP + MUG_H + 0.3;
    for (let i = 0; i < 8; i++) {
      const ph = ((rm ? 0.3 : t * 0.28) + i / 8) % 1;
      steam.set(i, mx - 2 + (i % 4) * 1.3 + Math.sin(ph * 6 + i) * 0.25, top + ph * 1.6, 0.6, '#ffffff', Math.sin(ph * Math.PI) * 0.4);
    }
    steam.count(8); steam.commit();
  });

  /* ───────────── start ───────────── */
  let alive = true, run = 0;
  async function start() {
    G.phase = 'pads';
    layoutMachine();
    setFrame(remix ? 50 : 10);
    sentPaint(); countPaint(false); dialPaint(false); scoopCountPaint();
    const padSound = { space: () => { sfx.note(64, 0.12, 'sine', 0.2); sfx.noise(0.06, { filter: 1800, gain: 0.05 }); }, left: () => sfx.note(67, 0.08, 'triangle', 0.12), right: () => sfx.note(71, 0.08, 'triangle', 0.12),
      down: () => sfx.sweep(900, 600, 0.1, 'triangle', 0.08), up: () => sfx.noise(0.25, { filter: 900, gain: 0.1 }), click: () => sfx.note(88, 0.08, 'triangle', 0.1) };
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false), sound: (k) => (padSound[k] || sfx.blip)() });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    if (remix) return startRemix();
    await S.card({ kicker: 'COCOA COUNT CAFÉ', title: 'Cocoa Count', lines: [
      { text: 'Make it from: a metal spoon on SPACE + foil marshmallow pads.', small: true },
      'Hold SPACE: marshmallows pour and count up!', 'Stop at the order, then ↑ SERVE.'],
    keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    G.li = Math.max(0, Math.min(LEVELS.length - 1, (Number(ctx.level) || 1) - 1));
    startLevel();
  }

  const hooks = {
    state: () => ({
      phase: G.phase, level: remix ? 0 : L().id, orderIndex: G.oi, order: G.order ? G.order.n : null, orderSize: G.order ? G.order.size || null : null,
      total: G.total, scoop: curSize(), sizes: G.sizes.slice(), scoops: G.scoops.slice(), notSize: G.notSize, cups: G.cups, wrong: G.wrong, bonus: G.bonus,
      levelStars: G.levelStars.slice(), busy: G.busy, stopped: G.stopped, holding: G.holding, completed: G.completed, card: S.cardOpen, orderId: G.orderId,
      drinks: G.drinks, goal: G.goal || null, bend: bend ? bend.values() : null, stats: S.stats(),
    }),
    get level() { return remix ? 0 : L().id; },
    win() { S.closeCard(); run++; G.phase = 'done'; if (!G.levelStars.length) G.levelStars.push(3); complete(remix ? 3 : finalStars(), { win: true }); },
    async bot() {
      const wait = async (ms) => { await kit.after(ms); };
      const setDial = async (size) => {
        for (let i = 0; i < 14 && alive && curSize() !== size; i++) {
          const want = G.sizes.indexOf(size);
          if (want < 0) break;
          await kit.tap(want > G.sizeIdx ? 'right' : 'left', 260, 60);
        }
      };
      const pourN = async (count) => { for (let i = 0; i < count && alive && G.phase === 'play'; i++) { await keys.press('space', 100); await wait(420); } };
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await keys.press(k, 40); await wait(90); } await wait(300); continue; }
        if (G.phase !== 'play' || G.busy) { await wait(120); continue; }
        if (remix) {
          await setDial(G.sizes[Math.min(1, G.sizes.length - 1)]);
          const k = Math.max(1, Math.floor((G.goal || 6) / curSize()));
          while (G.scoops.length && alive) await kit.tap('down', 260, 60);
          await pourN(Math.min(k, 4));
          await kit.tap('up', 300, 60);
          await wait(400); while (alive && G.busy) await wait(100);
          continue;
        }
        const id = G.orderId, lv = L();
        while (G.scoops.length && alive && G.orderId === id && G.phase === 'play') await kit.tap('down', 260, 60);
        for (const [size, count] of plan(lv, G.order, G.notSize)) {
          if (lv.mode !== 'fixed') await setDial(size);
          await pourN(count);
        }
        if (G.orderId === id && G.phase === 'play') await kit.tap('up', 300, 60);
        await wait(400);
        while (alive && G.busy && G.orderId === id) await wait(100);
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
      if (nline) nline.remove();
      for (const g of ownGeo) { try { g.dispose(); } catch (_) { /* gone */ } }
      S.destroy();
      if (window.__game === hooks) delete window.__game;
    },
    pause() {}, resume() {},
  };
}
