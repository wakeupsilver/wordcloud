// MAKEY HOLIDAY — play/games/festive-sampler.js  ·  "Snowy Night Sampler"
// A tiny showcase of play/kit/festive.js on the GameBender stage (docs/STYLE.md). Every festive prop is in one
// winter diorama. Tally walks the snow with the ARROWS to three gifts (each pops open); SPACE switches the
// lights (tree, ornaments, string lights, cottage windows). Open all three with the lights on → fireworks.
// Level 1 only, cannot be failed. Remix mode: CLICK or ⚙ opens SETTINGS (snow, chase, fireworks color).

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'festive-sampler', title: 'Snowy Night Sampler', pathway: 'start',
  controls: ['left', 'right', 'up', 'down', 'space', 'click'],
  modes: ['play', 'remix'],
};

const COLS = [-8, -4, 0, 4, 8];        // walk grid on the snow (x)
const ROWS = [1.2, 5.4];               // back row, front row (z)
const GIFTS = [{ c: 0, r: 0, color: F.HOLIDAY.berry }, { c: 4, r: 1, color: F.HOLIDAY.ice }, { c: 3, r: 0, color: F.HOLIDAY.holly }];

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const remix = ctx.mode === 'remix';
  const S = createStage25d(root, kit, {
    ...F.stageLook('xmas2'),
    label: 'A snowy night: a Christmas tree, a gingerbread cottage, a snowman, a sleigh full of gifts, and Tally on the snow',
    rail: [
      { key: 'left', label: 'WALK', color: '#ff5fa2' }, { key: 'up', label: 'WALK', color: '#ff5fa2' },
      { key: 'down', label: 'WALK', color: '#ff5fa2' }, { key: 'right', label: 'WALK', color: '#ff5fa2' },
      { key: 'space', label: 'LIGHTS', color: '#e0a800' },
      ...(remix ? [{ key: 'click', label: 'SETTINGS', color: F.HOLIDAY.bend }] : []),
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'gifts', label: 'GIFTS', value: '0/3' }, { id: 'lights', label: 'LIGHTS', value: 'OFF' }],
    camera: F.CAMERA.winter,
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: F.HOLIDAY.holly });

  // ── the set ──
  F.winterBackdrop(S, { frame: 'xmas2' });
  const snow = F.snowfall(S, { count: 170 });
  const tree = F.xmasTree(S, { at: [0, 0, -4.2], h: 8.2, ornaments: 14, lit: false });
  const house = F.houseWithChimney(S, { at: [-11.2, 0, -6.4], ry: 0.32, lit: false });
  const man = F.snowman(S, { at: [-12.6, 0, 2.2], h: 3.4, ry: 0.35 });
  const sl = F.sleigh(S, { at: [10.8, 0, -4.6], ry: -0.5, scale: 1.15 });
  F.giftPile(S, { at: [6.6, 0, -7.4], items: [[0, 0, 1.1, F.HOLIDAY.candy, 0.3], [1.2, 0.4, 0.8, F.HOLIDAY.gold, -0.2], [0.6, -0.9, 0.7, '#9a47ff', 0.6]] });
  F.candyCane(S, { at: [-15.2, 0, 5.4], h: 3.2, ry: 0.4 });
  F.candyCane(S, { at: [14.6, 0, 5.4], h: 3.2, ry: Math.PI - 0.4 });
  // string lights swag from the cottage eave to a lamp post and on to the tree
  const post = F.toy(S, [
    { g: new T.CylinderGeometry(0.12, 0.16, 5.4, 8), at: [0, 2.7, 0], color: '#2a2a4a' },
    { g: new T.SphereGeometry(0.42, 12, 8), at: [0, 5.55, 0], color: '#fff2c4' },
    { g: new T.CylinderGeometry(0.5, 0.3, 0.2, 10), at: [0, 5.95, 0], color: '#2a2a4a' },
    { g: new T.CylinderGeometry(0.55, 0.55, 0.12, 10), at: [0, 6.08, 0], color: '#ffffff' },
  ], { at: [-5.6, 0, -2.2] });
  const lamp = F.glowPoints(S, 1, { size: 3.2 }); lamp.set(0, -5.6, 5.55, -2.2, '#ffd98a', 0.8); lamp.count(1); lamp.commit();
  const lights = F.stringLights(S, { points: [[-9.4, 4.2, -4.4], [-5.6, 5.3, -2.2], [-2.6, 4.6, -3.6]], sag: 1.6, lit: false });
  const lights2 = F.stringLights(S, { points: [[2.6, 4.6, -3.6], [6.6, 5.2, -4.2], [9.6, 3.4, -4.4]], sag: 1.6, lit: false });
  // the three gifts to find
  const gifts = GIFTS.map((g, i) => ({ ...g, i, open: false, obj: F.gift(S, { at: [COLS[g.c] + 0.3, 0, ROWS[g.r] - 1.3], size: 1.25, color: g.color, ry: (i - 1) * 0.35 }) }));
  const shadows = S.blobs(8);
  [[0, -4.2, 2.6], [-11.2, -6.4, 3.4], [-12.6, 2.2, 1.3], [10.8, -4.6, 2.6], ...gifts.map((g) => [COLS[g.c] + 0.3, ROWS[g.r] - 1.3, 1])].forEach(([x, z, r], i) => shadows.set(i, x, z, r));
  shadows.count(7); shadows.commit();

  // ── Tally ──
  const G = { c: 2, r: 1, lit: false, opened: 0, phase: 'intro', busy: false, completed: false, presses: 0, chase: false };
  const tally = S.sprite({ cast: 'tally', mood: 'happy', h: 3.3, at: [COLS[G.c], 0, ROWS[G.r]] });
  S.blob(tally.obj, { r: 0.9 });
  const pos = V3(COLS[G.c], 0, ROWS[G.r]);

  // ── labels: what every key does, pinned where it acts ──
  const treePin = F.keyPin(S, 'space', 'LIGHTS', () => tree.top, { anchor: 'bottom', offset: [0, -8] });
  const giftPins = gifts.map((g) => S.pin(String(g.i + 1), () => g.obj.top, { cls: 's25-pill s25-pill--ink', anchor: 'bottom' }));
  const walkPin = S.pin('<span class="s25-key">←</span><span class="s25-key">↑</span><span class="s25-key">↓</span><span class="s25-key">→</span> WALK',
    () => V3(tally.obj.position.x, -0.2, tally.obj.position.z + 1.2), { html: true, cls: 's25-pill', anchor: 'top' });
  let bend = null;
  if (remix) {
    bend = F.bendPanel(S, kit, [
      { id: 'snow', label: 'SNOW', values: ['none', 'light', 'lots'], value: 'lots', onChange: (v) => snow.setAmount({ none: 0, light: 0.35, lots: 1 }[v]) },
      { id: 'chase', label: 'LIGHT CHASE', values: [false, true], value: false, onChange: (v) => { G.chase = v; if (!v) { lights.setAll(G.lit); lights2.setAll(G.lit); } } },
      { id: 'boom', label: 'FIREWORK', values: ['gold', 'red', 'ice', 'mix'], value: 'mix', onChange: (v) => boom(0) },
      { id: 'walk', label: 'WALK SPEED', values: { min: 1, max: 3, step: 1 }, value: 2 },
    ], { toggleKey: 'click', closeKey: 'space', locked: true });
  }
  const BOOM = { gold: F.GOLD_BURST, red: [F.HOLIDAY.berry, '#ff8a9a', '#ffffff'], ice: [F.HOLIDAY.ice, F.HOLIDAY.frost, '#ffffff'], mix: F.BULBS };

  // ── actions ──
  function setLights(on) {
    G.lit = on;
    tree.setAllLit(on); lights.setAll(on); lights2.setAll(on); house.setLit(on);
    S.hud.set('lights', on ? 'ON' : 'OFF'); S.hud.flash('lights');
    S.rail.glow('space', false);
    if (on) {
      F.playJingle(sfx, 'twinkle');
      S.burst(tree.top, { count: 26, colors: F.GOLD_BURST, up: 4, speed: 4, size: 0.8 });
      S.shout('LIGHTS ON!', tree.top.add(V3(0, 1.2, 0)), { color: F.HOLIDAY.gold, size: 50 });
    } else { F.playJingle(sfx, 'off'); }
    treePin.set(`<span class="s25-key">SPACE</span> ${on ? 'LIGHTS OFF' : 'LIGHTS'}`);
  }
  function boom(i) {
    const at = [[-7, 13, -16], [6, 14.5, -18], [0, 16, -20], [-12, 12, -18], [11, 12.5, -16]][i % 5];
    const cols = BOOM[(bend && bend.get('boom')) || 'mix'];
    return F.firework(S, { at, colors: cols }).then(() => { if (alive) { F.playJingle(sfx, 'boom', { gain: 0.1, bell: false }); sfx.noise(0.25, { filter: 900, gain: 0.08 }); } });
  }
  async function walk(dc, dr) {
    const c = Math.max(0, Math.min(4, G.c + dc)), r = Math.max(0, Math.min(1, G.r + dr));
    if (c === G.c && r === G.r) { tally.squash(0.2); sfx.tick(); return; }
    G.c = c; G.r = r; G.busy = true;
    tally.hop(0.5, 300);
    sfx.note(67 + r * 2 + c, 0.08, 'triangle', 0.12);
    const ms = remix && bend ? [0, 420, 300, 200][bend.get('walk')] : 300;
    try { await kit.tween(pos, { x: COLS[c], z: ROWS[r] }, ms, 'out'); } finally { G.busy = false; }
    const g = gifts.find((x) => !x.open && x.c === c && x.r === r);
    if (g) openGift(g);
  }
  function openGift(g) {
    g.open = true; G.opened++;
    g.obj.open();
    giftPins[g.i].remove();
    S.hud.set('gifts', `${G.opened}/3`); S.hud.flash('gifts');
    S.burst(g.obj.top, { count: 30, colors: [g.color, ...F.SNOW_BURST, F.HOLIDAY.gold], up: 6, speed: 4 });
    S.bump(2);
    F.playJingle(sfx, 'open');
    tally.setMood('proud');
    S.shout(['A SCARF!', 'A SLED!', 'A KAZOO!'][G.opened - 1], g.obj.top, { color: '#ffffff', size: 46 });
    if (G.opened === 3 && !G.lit) { S.rail.glow('space', true); kit.hud.message('Now light the tree: SPACE!'); }
    man.wiggle();
    checkDone();
  }
  function checkDone() { if (G.opened === 3 && G.lit && G.phase === 'play') finale(); }
  async function finale() {
    G.phase = 'finale';
    ctx.progress(1, 'gifts open, lights on');
    walkPin.show(false);
    tally.setMood('happy'); tally.hop(1, 420);
    F.playJingle(sfx, 'bells');
    for (let i = 0; i < 5; i++) { if (!alive) return; boom(i); await kit.after(420); }
    await kit.after(900);
    if (!alive || G.completed) return;
    await S.card({ kicker: 'MERRY MAKEY!', title: 'Cozy Night', stars: [3, 3], lines: ['Three gifts open, every light on.', { text: 'Arrows walked. SPACE lit. That is the whole kit!', small: true }], keys: [{ key: 'space', label: 'DONE', primary: true }] });
    finish();
  }
  function finish() { if (G.completed) return; G.completed = true; ctx.complete({ stars: 3, score: G.opened * 100 + (G.lit ? 50 : 0) }); }

  const act = (fn) => (...a) => { if (!alive || G.phase !== 'play' || S.cardOpen || (bend && bend.busy)) return; G.presses++; fn(...a); };
  const offs = [
    keys.on('left', act(() => !G.busy && walk(-1, 0))), keys.on('right', act(() => !G.busy && walk(1, 0))),
    keys.on('up', act(() => !G.busy && walk(0, -1))), keys.on('down', act(() => !G.busy && walk(0, 1))),
    keys.on('space', act(() => setLights(!G.lit) || checkDone())),
    keys.on('f', () => {
      if (G.phase !== 'play') return;
      const g = gifts.find((x) => !x.open);
      if (!g) { S.rail.glow('space', true); kit.hud.message('SPACE lights the tree!'); return; }
      const k = g.r < G.r ? 'up' : g.r > G.r ? 'down' : g.c < G.c ? 'left' : 'right';
      S.rail.flash(k); kit.hud.message(`Gift ${g.i + 1}: walk ${F.KEY_WORD[k]}`);
      S.burst(g.obj.top, { count: 10, colors: F.GOLD_BURST, up: 3, speed: 2, size: 0.6 });
    }),
  ];

  // ── frame ──
  S.onFrame((dt, t) => {
    tally.obj.position.x = pos.x; tally.obj.position.z = pos.z;
    if (G.chase && G.lit) { lights.chase(t); lights2.chase(t + 0.3); }
  });

  let alive = true;
  async function start() {
    // PAD CHECK (docs/GAME-DESIGN.md §1.2): once per session; each pad plays its own note
    G.phase = 'pads';
    const res = await F.padCheck(S, kit, { keys: meta.controls, skip: !!ctx.store.get('padsChecked', false),
      sound: (k) => sfx.note(64 + meta.controls.indexOf(k) * 2, 0.14, 'triangle', 0.14) });
    if (!alive) return;
    if (res.all) ctx.store.set('padsChecked', true);
    G.phase = 'intro';
    await S.card({ kicker: 'FESTIVE SAMPLER', title: 'Snowy Night', lines: ['Walk with the arrows and open 3 gifts.', 'SPACE switches on the lights!'],
      keys: [{ key: 'space', label: 'PLAY', primary: true }] });
    if (!alive) return;
    G.phase = 'play';
    S.rail.glow('space', true);
    if (remix && bend) { bend.locked = false; kit.hud.message('CLICK or ⚙ opens SETTINGS'); }
  }

  const hooks = {
    state: () => ({ phase: G.phase, c: G.c, r: G.r, lit: G.lit, opened: G.opened, busy: G.busy, completed: G.completed, presses: G.presses, card: S.cardOpen, stats: S.stats() }),
    get level() { return 1; },
    win() { S.closeCard(); G.phase = 'done'; finish(); },
    async bot() {
      const press = async (k) => { await keys.press(k, 40); await kit.after(60); while (G.busy && alive) await kit.after(30); };
      while (alive && !G.completed) {
        if (S.cardOpen) { await kit.tap('space', 300, 40); continue; }
        if (G.phase === 'pads') { for (const k of meta.controls) { if (G.phase !== 'pads') break; await keys.press(k, 40); await kit.after(80); } await kit.after(300); continue; }
        if (G.phase !== 'play') { await kit.after(120); continue; }
        if (!G.lit) { await press('space'); continue; }
        const g = gifts.find((x) => !x.open);
        if (!g) { await kit.after(120); continue; }
        await press(g.r < G.r ? 'up' : g.r > G.r ? 'down' : g.c < G.c ? 'left' : 'right');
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
