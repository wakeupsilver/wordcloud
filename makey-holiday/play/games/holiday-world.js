// MAKEY HOLIDAY — play/games/holiday-world.js  ·  "Makey Holiday World"
// The arcade's front door: one big snowy Makey Makey world to walk around. A giant Christmas tree, a menorah,
// a dreidel, an ice pond (slippery!), candy canes, snowmen and string lights. Each of the seven games stands
// somewhere in the world as a landmark with a glowing mat in front of it. Walk onto a mat with the ARROWS:
// a sign shows the game, its keys and what to build. Touch SPACE (or CLICK) to go in.
// Leaving a game (ARCADE button) comes back here, standing on that game's mat (?from=<id>).

import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

export const meta = {
  id: 'holiday-world', title: 'Makey Holiday World', pathway: 'start',
  controls: ['left', 'right', 'up', 'down', 'space', 'click'],
  holds: ['left', 'right', 'up', 'down'],
  modes: ['play'],
};

const H = F.HOLIDAY;
// The seven games: where they stand, the mat in front, what the sign says.
export const PLACES = [
  { id: 'jingle-jam', title: 'Jingle Jam', cat: 'Christmas · music', x: -26, z: -12, color: '#e8112d',
    keys: [['← ↓ SPACE ↑ →', '5 BELLS'], ['CLICK', 'JINGLE']], diy: '5 foil cupcake liners (or bananas!) + real jingle bells' },
  { id: 'chimney-drop', title: 'Chimney Drop', cat: 'Christmas · arcade', x: -13, z: -13, color: '#1f9e5a',
    keys: [['↑ ↓', 'STREET'], ['← →', 'WHOA / ZOOM'], ['SPACE', 'DROP']], diy: 'a cardboard-box sleigh + a foil gift to drop' },
  { id: 'tree-trim-duel', title: 'Tree Trim Showdown', cat: 'Christmas · 2P race', x: 13, z: -13, color: '#2fa8e8',
    keys: [['ARROWS', 'ORNAMENTS'], ['SPACE', 'HIGH-FIVE']], diy: 'foil-backed paper ornaments + a high-five star' },
  { id: 'midnight-launch', title: 'Midnight Launch', cat: 'New Year · rhythm', x: 26, z: -12, color: '#f5b400',
    keys: [['ARROWS', '4 TUBES'], ['SPACE', 'COUNT / BOOM']], diy: 'a stomp mat: 4 foil squares (socks on!)' },
  { id: 'robo-reindeer', title: 'Robo-Reindeer', cat: 'Coding · sequences', x: -25, z: 4.5, color: '#ff8a1e',
    keys: [['ARROWS', 'CODE BLOCKS'], ['SPACE', 'RUN'], ['CLICK', 'UNDO']], diy: 'foil arrow cards in a plus + a green RUN pad' },
  { id: 'north-pole-post', title: 'North Pole Post', cat: 'English · phonics', x: 25, z: 4.5, color: '#7a2ee8',
    keys: [['ARROWS', '4 MAIL SACKS'], ['SPACE', 'READ IT']], diy: '4 paper bags with foil patches + a READ button' },
  { id: 'cocoa-count', title: 'Cocoa Count Café', cat: 'Math · skip counting', x: -11, z: 4, color: '#0090b8',
    keys: [['SPACE', 'POUR (HOLD)'], ['← →', 'SCOOP SIZE'], ['↑', 'SERVE'], ['↓', 'SPOON OUT']], diy: 'a metal spoon + foil marshmallow pads' },
];
const MAT_DZ = 4.6;            // the mat sits this far in front (+z) of its landmark
const MAT_R = 2.2;             // standing within this of the mat centre = "on the mat"
const BOUNDS = { x0: -33, x1: 33, z0: -16, z1: 11.5 };
const POND = { x: 9, z: 4.5, rx: 5.2, rz: 2.8 };

export function mount(root, ctx) {
  const kit = ctx.kit, keys = kit.keys, sfx = kit.sfx;
  const S = createStage25d(root, kit, {
    ...F.stageLook('xmas2'),
    label: 'Makey Holiday World: a snowy village with a giant Christmas tree, a menorah, an ice pond and seven game landmarks',
    rail: [
      { key: 'left', label: 'WALK', color: '#ff5fa2', hold: true }, { key: 'up', label: 'WALK', color: '#ff5fa2', hold: true },
      { key: 'down', label: 'WALK', color: '#ff5fa2', hold: true }, { key: 'right', label: 'WALK', color: '#ff5fa2', hold: true },
      { key: 'space', label: 'GO IN', color: '#e0a800' },
    ],
    transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
    hud: [{ id: 'played', label: 'PLAYED', value: '0/7' }],
    camera: { fov: 30, tilt: 40, target: [0, 1.2, 0], fit: [46, 25], sway: 0.12 },
  });
  const T = S.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
  F.dressBezel(S, { kicker: H.holly });
  let alive = true;

  /* ── the land ── */
  F.winterBackdrop(S, { frame: 'xmas2', pines: [[-14, -26, 1.2], [-30, -24, 1.4], [0, -28, 1.1], [16, -27, 1.3], [32, -24, 1.4], [-42, -10, 1.3], [42, -10, 1.3]], drifts: [[-30, -16, 3], [30, -16, 3.4], [-34, 0, 3], [34, -2, 3.2], [-34, 10, 2.6], [34, 10, 2.8], [0, -17, 2.4], [-20, -17, 2.6], [20, -17, 2.2]] });
  const snow = F.snowfall(S, { count: 220, area: [56, 22, 40], center: [0, 0, 0] });
  // paths: cocoa-coloured stepping stones from the plaza out to every mat
  {
    const stones = [];
    for (const p of PLACES) {
      const mx = p.x, mz = p.z + MAT_DZ, n = Math.round(Math.hypot(mx, mz + 1) / 2.4);
      for (let i = 2; i < n; i++) { const k = i / n; stones.push([mx * k, (mz + 1) * k - 1]); }
    }
    const st = S.instanced(S.geo.cyl(1, 1, 0.12, 12), S.mat('#ffffff'), stones.length, { colors: true });
    stones.forEach(([x, z], i) => st.set(i, x, 0.04, z, 0.62, 1, 0.46, i * 0.7, i % 3 ? '#d9e4fb' : '#c8d6f5'));
    st.count(stones.length); st.commit();
  }
  // the plaza: a giant tree on a round rug
  const rug = new T.Mesh(new T.CircleGeometry(5.2, 40).rotateX(-Math.PI / 2), S.mat('#ffd6e4')); rug.position.set(0, 0.03, -3); S.scene.add(rug);
  const rug2 = new T.Mesh(new T.RingGeometry(4.6, 5.2, 40).rotateX(-Math.PI / 2), S.mat(H.berry)); rug2.position.set(0, 0.05, -3); S.scene.add(rug2);
  const bigTree = F.xmasTree(S, { at: [0, 0, -3], h: 12, ornaments: 22, lit: true });
  F.giftPile(S, { at: [0, 0, 0.6], n: 6, seed: 9 });

  // the menorah (Hanukkah): 9 candles, the shamash higher in the middle, every flame lit
  const MEN = { x: -6.5, z: -9 };
  const menorah = (() => {
    const gold = H.gold, deep = H.goldDeep, parts = [];
    parts.push({ g: new T.CylinderGeometry(1.1, 1.4, 0.4, 16), at: [0, 0.2, 0], color: deep });
    parts.push({ g: new T.CylinderGeometry(0.22, 0.3, 3.2, 10), at: [0, 1.9, 0], color: gold });
    parts.push({ g: new T.BoxGeometry(6.4, 0.28, 0.34), at: [0, 3.4, 0], color: gold });
    const flames = [];
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.78, top = i === 4 ? 4.6 : 3.95;
      if (i !== 4) parts.push({ g: new T.CylinderGeometry(0.1, 0.1, 0.5, 6), at: [x, 3.7, 0], color: gold });
      parts.push({ g: new T.CylinderGeometry(0.18, 0.2, 0.18, 10), at: [x, top - 0.25, 0], color: deep });
      parts.push({ g: new T.CylinderGeometry(0.1, 0.1, 0.55, 8), at: [x, top + 0.02, 0], color: i === 4 ? '#ffffff' : '#7fc8ff' });
      flames.push([x, top + 0.52]);
    }
    parts.push({ g: new T.CylinderGeometry(0.14, 0.14, 0.9, 6), at: [0, 3.85, 0], color: gold });
    F.toy(S, parts, { at: [MEN.x, 0, MEN.z] });
    const glow = F.glowPoints(S, 9, { size: 1.3 });
    flames.forEach(([x, y], i) => glow.set(i, MEN.x + x, y, MEN.z, '#ffc24a', 1));
    glow.count(9); glow.commit();
    return { glow, flames };
  })();
  // a big blue dreidel beside it
  const dreidel = F.toy(S, [
    { g: new T.BoxGeometry(1.4, 1.4, 1.4), at: [0, 1.6, 0], color: '#2f6fe8' },
    { g: new T.ConeGeometry(0.99, 1.1, 4), at: [0, 0.35, 0], rot: [Math.PI, Math.PI / 4, 0], color: '#2f6fe8' },
    { g: new T.CylinderGeometry(0.14, 0.14, 0.9, 8), at: [0, 2.7, 0], color: '#f5f9ff' },
    { g: new T.BoxGeometry(1.42, 0.16, 1.42), at: [0, 2.28, 0], color: '#f5f9ff' },
  ], { at: [-3.2, 0, -10.2] });
  // the ice pond: slippery!
  {
    const ice = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), S.mat('#bfe9ff', { emissive: '#3a8fd0' }));
    ice.scale.set(POND.rx, 1, POND.rz); ice.position.set(POND.x, 0.06, POND.z); S.scene.add(ice);
    const rim = new T.Mesh(new T.RingGeometry(1, 1.12, 48).rotateX(-Math.PI / 2), S.mat('#ffffff'));
    rim.scale.set(POND.rx, 1, POND.rz); rim.position.set(POND.x, 0.07, POND.z); S.scene.add(rim);
    const sh = new T.Mesh(new T.PlaneGeometry(2.6, 0.18).rotateX(-Math.PI / 2), S.mat('#ffffff', { transparent: true, opacity: 0.8 }));
    sh.position.set(POND.x - 1, 0.08, POND.z - 0.8); sh.rotation.y = 0.4; S.scene.add(sh);
  }
  // snowmen, candy canes, lamp posts with string lights, gift piles, little pines at the edges
  F.snowman(S, { at: [5.5, 0, -8.5], h: 3.2, ry: -0.3 });
  F.snowman(S, { at: [17, 0, 7], h: 2.8, ry: -0.6, scarf: '#2fa8e8', hat: H.berry });
  F.snowman(S, { at: [-18, 0, 8], h: 2.6, ry: 0.5, scarf: H.gold });
  for (const [x, z, ry] of [[-3.5, 1.2, 0.4], [3.5, 1.2, Math.PI - 0.4], [-19, -4, 0.2], [19, -4, Math.PI - 0.2], [-4, 8.5, 0.5], [4, 8.5, Math.PI - 0.5], [-30, -3, 0.3], [30, -3, Math.PI - 0.3]]) F.candyCane(S, { at: [x, 0, z], h: 2.6, ry });
  const posts = [[-18, -1.5], [-7, -1.5], [7, -1.5], [18, -1.5]];
  const lampG = F.glowPoints(S, posts.length, { size: 3 });
  posts.forEach(([x, z], i) => {
    F.toy(S, [
      { g: new T.CylinderGeometry(0.12, 0.16, 5.2, 8), at: [0, 2.6, 0], color: '#2a2a4a' },
      { g: new T.SphereGeometry(0.4, 12, 8), at: [0, 5.35, 0], color: '#fff2c4' },
      { g: new T.CylinderGeometry(0.5, 0.3, 0.2, 10), at: [0, 5.75, 0], color: '#2a2a4a' },
      { g: new T.CylinderGeometry(0.55, 0.55, 0.12, 10), at: [0, 5.88, 0], color: '#ffffff' },
    ], { at: [x, 0, z] });
    lampG.set(i, x, 5.35, z, '#ffd98a', 0.8);
  });
  lampG.count(posts.length); lampG.commit();
  const strands = [];
  for (let i = 0; i < posts.length - 1; i++) {
    const [ax, az] = posts[i], [bx, bz] = posts[i + 1];
    if (i === 1) { strands.push(F.stringLights(S, { points: [[ax, 5.1, az], [-2.4, 6.6, -3], [0, 9, -3]], sag: 1.2 })); strands.push(F.stringLights(S, { points: [[0, 9, -3], [2.4, 6.6, -3], [bx, 5.1, bz]], sag: 1.2 })); }
    else strands.push(F.stringLights(S, { points: [[ax, 5.1, az], [bx, 5.1, bz]], sag: 1.5 }));
  }
  F.giftPile(S, { at: [-29, 0, 8], n: 4, seed: 4 });
  F.giftPile(S, { at: [29, 0, 8], n: 4, seed: 6 });
  for (const [x, z, h] of [[-34, -18, 5], [-31, -20, 6.5], [34, -18, 5.5], [31, -20, 6], [-36, 4, 5], [36, 4, 5.2], [-5, -19, 4.5], [5, -19.5, 5], [-20, -20, 4.8], [20, -20, 5.2]]) {
    F.xmasTree(S, { at: [x, 0, z], h, ornaments: 0, star: false, pot: '#f5f9ff', twinkle: false });
  }

  /* ── the seven landmarks ── */
  const fwSpots = [];
  const builders = {
    'jingle-jam': (p) => {   // a bell arch
      F.toy(S, [
        { g: new T.BoxGeometry(0.7, 6, 0.7), at: [-2.6, 3, 0], color: H.berry }, { g: new T.BoxGeometry(0.7, 6, 0.7), at: [2.6, 3, 0], color: H.berry },
        { g: new T.BoxGeometry(6.6, 0.8, 0.9), at: [0, 6.2, 0], color: H.holly },
        { g: new T.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), at: [0, 4.2, 0], color: H.gold },
        { g: new T.CylinderGeometry(1.25, 1.65, 1.1, 18, 1, true), at: [0, 3.7, 0], color: H.gold },
        { g: new T.SphereGeometry(0.4, 10, 8), at: [0, 2.95, 0], color: H.goldDeep },
        { g: new T.CylinderGeometry(0.1, 0.1, 0.8, 6), at: [0, 5.6, 0], color: '#2a2a4a' },
        { g: new T.SphereGeometry(0.55, 12, 8), at: [-1.8, 6.9, 0], color: H.berry }, { g: new T.SphereGeometry(0.55, 12, 8), at: [1.8, 6.9, 0], color: H.berry },
      ], { at: [p.x, 0, p.z] });
      return 7.6;
    },
    'chimney-drop': (p) => { F.houseWithChimney(S, { at: [p.x, 0, p.z], w: 5.4, h: 3.2, lit: true }); F.sleigh(S, { at: [p.x + 5.2, 0, p.z + 0.6], ry: -0.5, scale: 0.8 }); return 6.6; },
    'tree-trim-duel': (p) => {
      F.xmasTree(S, { at: [p.x - 2.6, 0, p.z], h: 5.6, ornaments: 10, lit: true });
      F.xmasTree(S, { at: [p.x + 2.6, 0, p.z], h: 5.6, ornaments: 10, lit: true, pot: '#2fa8e8' });
      F.star(S, { at: [p.x, 3.2, p.z + 0.4], size: 0.9 });
      return 7;
    },
    'midnight-launch': (p) => {   // the clock tower; fireworks pop over it now and then
      F.toy(S, [
        { g: new T.BoxGeometry(3, 7, 3), at: [0, 3.5, 0], color: '#5a3aa8' },
        { g: new T.ConeGeometry(2.5, 2.6, 4), at: [0, 8.3, 0], rot: [0, Math.PI / 4, 0], color: '#1f1a5a' },
        { g: new T.CylinderGeometry(1.15, 1.15, 0.2, 24), at: [0, 5.4, 1.52], rot: [Math.PI / 2, 0, 0], color: '#fff4dc' },
        { g: new T.BoxGeometry(0.14, 0.9, 0.08), at: [0, 5.75, 1.66], color: '#1f1a2e' },
        { g: new T.BoxGeometry(0.6, 0.12, 0.08), at: [0.25, 5.4, 1.66], color: '#1f1a2e' },
        { g: new T.BoxGeometry(1.2, 1.9, 0.12), at: [0, 0.95, 1.52], color: H.gold },
        { g: new T.SphereGeometry(0.3, 10, 8), at: [0, 9.8, 0], color: H.gold },
      ], { at: [p.x, 0, p.z] });
      fwSpots.push([p.x, 15, p.z - 4]);
      return 10.6;
    },
    'robo-reindeer': (p) => {    // the workshop and Bolt
      F.toy(S, [
        { g: new T.BoxGeometry(5.2, 3.4, 3.4), at: [0, 1.7, -0.6], color: '#ffb56b' },
        { g: new T.BoxGeometry(5.8, 0.6, 4), at: [0, 3.7, -0.6], color: '#9a4508' },
        { g: new T.BoxGeometry(1.4, 2.2, 0.12), at: [0, 1.1, 1.15], color: '#5a2a15' },
        { g: new T.BoxGeometry(1, 0.8, 0.12), at: [-1.7, 2, 1.15], color: H.window }, { g: new T.BoxGeometry(1, 0.8, 0.12), at: [1.7, 2, 1.15], color: H.window },
        // Bolt: a boxy robot reindeer
        { g: new T.BoxGeometry(1.8, 0.9, 0.9), at: [3.8, 1.5, 0.6], color: '#c0c8dc' },
        { g: new T.BoxGeometry(0.8, 0.8, 0.8), at: [4.9, 2.3, 0.6], color: '#c0c8dc' },
        { g: new T.SphereGeometry(0.2, 10, 8), at: [5.35, 2.25, 0.6], color: H.berry },
        { g: new T.BoxGeometry(0.2, 1.0, 0.2), at: [3.2, 0.55, 0.3], color: '#7d86a0' }, { g: new T.BoxGeometry(0.2, 1.0, 0.2), at: [3.2, 0.55, 0.9], color: '#7d86a0' },
        { g: new T.BoxGeometry(0.2, 1.0, 0.2), at: [4.4, 0.55, 0.3], color: '#7d86a0' }, { g: new T.BoxGeometry(0.2, 1.0, 0.2), at: [4.4, 0.55, 0.9], color: '#7d86a0' },
        { g: new T.BoxGeometry(0.12, 0.7, 0.12), at: [4.75, 3, 0.35], rot: [0, 0, 0.4], color: '#ff8a1e' }, { g: new T.BoxGeometry(0.12, 0.7, 0.12), at: [4.75, 3, 0.85], rot: [0, 0, 0.4], color: '#ff8a1e' },
      ], { at: [p.x, 0, p.z] });
      return 5.4;
    },
    'north-pole-post': (p) => {  // the post office and a big mailbox
      F.houseWithChimney(S, { at: [p.x, 0, p.z - 0.4], w: 5, h: 3, wall: '#9a77ff', roof: '#3d0a8a', lit: true });
      F.toy(S, [
        { g: new T.CylinderGeometry(0.12, 0.12, 1.6, 8), at: [0, 0.8, 0], color: '#2a2a4a' },
        { g: new T.BoxGeometry(1.1, 1.1, 1.5), at: [0, 2.1, 0], color: H.berry },
        { g: new T.CylinderGeometry(0.55, 0.55, 1.5, 16, 1, false, 0, Math.PI), at: [0, 2.65, 0], rot: [Math.PI / 2, 0, Math.PI / 2], color: H.berry },
        { g: new T.BoxGeometry(0.7, 0.12, 0.05), at: [0, 2.4, 0.78], color: '#1f1a2e' },
        { g: new T.BoxGeometry(0.08, 0.6, 0.08), at: [0.6, 2.8, 0.4], color: H.gold },
      ], { at: [p.x + 4, 0, p.z + 1.2] });
      return 6.6;
    },
    'cocoa-count': (p) => {      // a cocoa stand with a giant mug
      F.toy(S, [
        { g: new T.BoxGeometry(4.6, 1.6, 1.6), at: [0, 0.8, 0.4], color: '#fff4dc' },
        { g: new T.BoxGeometry(4.8, 0.2, 1.8), at: [0, 1.7, 0.4], color: H.cocoa },
        { g: new T.BoxGeometry(0.2, 3, 0.2), at: [-2.2, 2.6, 1.1], color: '#ffffff' }, { g: new T.BoxGeometry(0.2, 3, 0.2), at: [2.2, 2.6, 1.1], color: '#ffffff' },
        { g: new T.BoxGeometry(5.2, 0.5, 2.4), at: [0, 4.2, 0.5], color: '#7fe3ff' },
        { g: new T.CylinderGeometry(1.2, 1.05, 2.2, 20), at: [0, 5.55, 0.3], color: '#ffffff' },
        { g: new T.CylinderGeometry(1.05, 1.05, 0.1, 20), at: [0, 6.6, 0.3], color: H.cocoa },
        { g: new T.TorusGeometry(0.6, 0.18, 8, 16), at: [1.3, 5.55, 0.3], color: '#ffffff' },
        { g: new T.BoxGeometry(0.4, 0.4, 0.4), at: [-0.3, 6.75, 0.4], rot: [0.3, 0.5, 0], color: '#fff4dc' }, { g: new T.BoxGeometry(0.4, 0.4, 0.4), at: [0.35, 6.75, 0.1], rot: [0.6, 0.1, 0.2], color: '#ffd6e4' },
      ], { at: [p.x, 0, p.z] });
      return 7.2;
    },
  };

  /* ── mats, signs and the visited stars ── */
  const visited = new Set((() => { try { return ctx.store.get('visited', []) || []; } catch (_) { return []; } })());
  const shadows = S.blobs(4);
  const mats = PLACES.map((p) => {
    const top = builders[p.id](p);
    const mx = p.x, mz = p.z + MAT_DZ;
    const disc = new T.Mesh(new T.CircleGeometry(MAT_R, 36).rotateX(-Math.PI / 2), S.mat(p.color, { emissive: p.color }));
    disc.position.set(mx, 0.07, mz); S.scene.add(disc);
    const ring = new T.Mesh(new T.RingGeometry(MAT_R, MAT_R + 0.32, 36).rotateX(-Math.PI / 2), S.mat('#ffffff', { transparent: true, opacity: 0.9 }));
    ring.position.set(mx, 0.08, mz); S.scene.add(ring);
    const sign = S.pin(`${visited.has(p.id) ? '★ ' : ''}${esc(p.title)}`, V3(p.x, top + 0.6, p.z), { cls: 's25-pill s25-pill--ink hw-sign', anchor: 'bottom' });
    return { ...p, mx, mz, top, disc, ring, sign };
  });
  S.hud.set('played', `${visited.size}/7`);
  // solid things to walk around: [x, z, r]
  const SOLID = [[0, -3, 2.4], [MEN.x, MEN.z, 1.6], [-3.2, -10.2, 1], [5.5, -8.5, 1.1], [17, 7, 1], [-18, 8, 1],
    ...posts.map(([x, z]) => [x, z, 0.4]),
    ...PLACES.map((p) => [p.x, p.z, p.id === 'tree-trim-duel' || p.id === 'jingle-jam' ? 1.6 : 2.6]),
    [-13 + 5.2, -12.4, 1.4], [25 + 4, 4.5 + 1.2, 0.9], [-25 + 4.3, 4.5 + 0.6, 1.2]];

  /* ── the walker (Tally) ── */
  const fromId = (() => { try { return new URLSearchParams(location.search).get('from'); } catch (_) { return null; } })();
  const start = mats.find((m) => m.id === fromId);
  let walkPin_hide = false;
  const P = { x: start ? start.mx : 0, z: start ? start.mz + 0.4 : 5.5, vx: 0, vz: 0, onMat: null, going: false, moved: 0 };
  const tally = S.sprite({ cast: 'tally', mood: 'happy', h: 2.6, at: [P.x, 0, P.z] });
  S.blob(tally.obj, { r: 0.8 });
  const camX = (x) => Math.max(-18, Math.min(18, x)), camZ = (z) => Math.max(-9, Math.min(6, z - 2));
  S.camTarget.set(camX(P.x), 1.2, camZ(P.z));
  if (start) walkPin_hide = true;
  const walkPin = S.pin('<span class="s25-key">←</span><span class="s25-key">↑</span><span class="s25-key">↓</span><span class="s25-key">→</span> WALK',
    () => V3(tally.obj.position.x, -0.1, tally.obj.position.z + 0.9), { html: true, cls: 's25-pill', anchor: 'top' });
  // the info sign sits beside the mat, on whichever side has more room on screen
  const infoR = S.pin('', () => { const m = P.onMat; return m ? V3(m.mx + MAT_R, 1.2, m.mz) : V3(0, -50, 0); }, { html: true, cls: 's25-bubble hw-info', anchor: 'left', offset: [30, 0] });
  const infoL = S.pin('', () => { const m = P.onMat; return m ? V3(m.mx - MAT_R, 1.2, m.mz) : V3(0, -50, 0); }, { html: true, cls: 's25-bubble hw-info', anchor: 'right', offset: [-30, 0] });
  infoR.show(false); infoL.show(false);
  const info = { set(h) { infoR.set(h); infoL.set(h); }, show(on) { const right = P.onMat && P.onMat.mx <= camX(P.x); infoR.show(!!on && right); infoL.show(!!on && !right); } };

  /* ── per frame: walk, slide on ice, bump into things, follow-cam ── */
  const onIce = (x, z) => ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < 1;
  let stepT = 0, fwT = 4, flick = 0;
  S.onFrame((dt, t) => {
    if (!alive) return;
    const ix = (keys.isDown('right') ? 1 : 0) - (keys.isDown('left') ? 1 : 0);
    const iz = (keys.isDown('down') ? 1 : 0) - (keys.isDown('up') ? 1 : 0);
    const busy = S.cardOpen || P.going;
    const len = Math.hypot(ix, iz) || 1, SPEED = 8.5;
    const ice = onIce(P.x, P.z);
    const tvx = busy ? 0 : (ix / len) * SPEED, tvz = busy ? 0 : (iz / len) * SPEED;
    const k = 1 - Math.exp(-(ice ? 1.2 : 14) * dt);       // on ice you keep sliding
    P.vx += (tvx - P.vx) * k; P.vz += (tvz - P.vz) * k;
    let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
    nx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, nx)); nz = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, nz));
    for (const [sx, sz, r] of SOLID) {
      const dx = nx - sx, dz = nz - sz, d = Math.hypot(dx, dz), rr = r + 0.6;
      if (d < rr && d > 1e-4) { nx = sx + (dx / d) * rr; nz = sz + (dz / d) * rr; }
    }
    const sp = Math.hypot(nx - P.x, nz - P.z) / Math.max(dt, 1e-4);
    P.moved += Math.hypot(nx - P.x, nz - P.z);
    P.x = nx; P.z = nz;
    tally.obj.position.set(P.x, 0, P.z);
    if (ix) tally.look = ix;
    if (sp > 1 && !ice) { stepT -= dt; if (stepT <= 0) { stepT = 0.28; tally.hop(0.25, 200); } }
    if (P.moved > 6 || walkPin_hide) walkPin.show(false);
    // follow-cam (keeps the walker a little low in the frame so you see what is ahead)
    const ct = S.camTarget;
    const cx = camX(P.x), cz = camZ(P.z);
    const kc = 1 - Math.exp(-3 * dt);
    ct.x += (cx - ct.x) * kc; ct.z += (cz - ct.z) * kc;
    snow.obj.position.set(ct.x, 0, ct.z);
    // mats
    const m = mats.find((q) => Math.hypot(P.x - q.mx, P.z - q.mz) < MAT_R);
    if (m !== P.onMat) {
      P.onMat = m || null;
      if (m) {
        info.set(`<div class="hw-kick">${esc(m.cat)}</div><div class="hw-title">${esc(m.title)}</div>` +
          `<div class="hw-keys">${m.keys.map(([k2, w]) => `<span><b>${esc(k2)}</b> ${esc(w)}</span>`).join('')}</div>` +
          `<div class="hw-diy">Make it from: ${esc(m.diy)}</div>` +
          `<div class="hw-go"><span class="s25-key">SPACE</span> GO IN</div>`);
        info.show(true); S.rail.glow('space', true);
        sfx.note(76, 0.1, 'triangle', 0.12); setTimeout(() => sfx.note(83, 0.12, 'triangle', 0.1), 70);
      } else { info.show(false); S.rail.glow('space', false); }
    }
    for (const q of mats) {
      const on = q === P.onMat, pulse = 0.5 + 0.5 * Math.sin(t * 3 + q.x);
      q.ring.scale.setScalar(on ? 1.08 + pulse * 0.06 : 1 + pulse * 0.03);
      q.ring.material.opacity = on ? 1 : 0.55 + pulse * 0.35;
    }
    // candle flicker (slow, gentle: well under 3 Hz)
    flick += dt;
    if (flick > 0.15 && !S.reducedMotion) {
      flick = 0;
      menorah.flames.forEach(([x, y], i) => menorah.glow.set(i, MEN.x + x, y + Math.sin(t * 2.3 + i) * 0.04, MEN.z, '#ffc24a', 0.8 + 0.2 * Math.sin(t * 1.7 + i * 1.3)));
      menorah.glow.commit();
    }
    // the odd firework over the clock tower
    fwT -= dt;
    if (fwT <= 0 && fwSpots.length && !S.reducedMotion) {   // silent sky fireworks (no booms in the overworld)
      fwT = 5 + Math.random() * 4;
      const [fx, fy, fz] = fwSpots[0];
      if (Math.abs(fx - ct.x) < 30) F.firework(S, { at: [fx + (Math.random() - 0.5) * 6, fy + Math.random() * 2, fz], colors: F.BULBS }).catch(() => {});
    }
  });

  /* ── going in ── */
  function goIn() {
    const m = P.onMat;
    if (!m || P.going || S.cardOpen) return false;
    P.going = true;
    visited.add(m.id);
    try { ctx.store.set('visited', [...visited]); } catch (_) { /* no store */ }
    S.hud.set('played', `${visited.size}/7`); S.hud.flash('played');
    F.playJingle(sfx, 'twinkle');
    S.burst(V3(m.mx, 1, m.mz), { count: 30, colors: [m.color, '#ffffff', H.gold], up: 5, speed: 4 });
    S.shout("LET'S GO!", V3(m.mx, 4.5, m.mz), { color: H.gold, size: 54 });
    tally.hop(1.2, 420);
    if (G.noNavigate) return true;
    setTimeout(() => { if (alive) location.href = `index.html?game=${encodeURIComponent(m.id)}`; }, 750);
    return true;
  }
  const G = { noNavigate: false };
  const offs = [
    keys.on(['space', 'click'], () => {
      if (S.cardOpen) return;
      if (goIn()) return;
      const near = nearest();
      kit.hud.message(`Walk onto a glowing mat first. ${near.title} is ${dirWord(near)}.`, 2600);
      S.rail.flash('left'); S.rail.flash('right');
    }),
    keys.on('f', () => { if (alive && !S.cardOpen) { const n = nearest(true); kit.hud.message(`Try ${n.title}! It's ${dirWord(n)}.`, 3000); } }),
  ];
  function nearest(unplayed) {
    let best = null, bd = 1e9;
    for (const m of mats) { if (unplayed && visited.has(m.id) && visited.size < 7) continue; const d = Math.hypot(P.x - m.mx, P.z - m.mz); if (d < bd) { bd = d; best = m; } }
    return best;
  }
  function dirWord(m) {
    const dx = m.mx - P.x, dz = m.mz - P.z, w = [];
    if (dz < -1.5) w.push('↑ up'); if (dz > 1.5) w.push('↓ down');
    if (dx < -1.5) w.push('← left'); if (dx > 1.5) w.push('→ right');
    return w.length ? w.join(' and ') : 'right here';
  }

  // styles for the signs and the info bubble
  const css = document.createElement('style');
  css.textContent = `.hw-sign{font-size:18px;white-space:nowrap}
.hw-info{max-width:330px;text-align:left;padding:12px 14px;font-size:16px;line-height:1.3}
.hw-info .hw-kick{font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#6b6580}
.hw-info .hw-title{font-family:Bungee,'Arial Black',sans-serif;font-size:22px;line-height:1.05;margin:2px 0 8px}
.hw-info .hw-keys{display:flex;flex-wrap:wrap;gap:4px 12px;font-family:'Fjalla One','Arial Narrow',sans-serif;font-size:16px;text-transform:uppercase;letter-spacing:.03em}
.hw-info .hw-keys b{font-weight:400;color:#6b6580}
.hw-info .hw-diy{margin-top:6px;font-size:15px;font-weight:500}
.hw-info .hw-go{margin-top:8px;font-family:Bungee,'Arial Black',sans-serif;font-size:18px}`;
  S.view.appendChild(css);

  if (!start) kit.after(900).then(() => { if (alive) kit.hud.message('Walk with the ARROWS. Step on a glowing mat, then touch SPACE!', 4200); });
  ctx.progress && ctx.progress(0, 'world');

  /* ── test hooks ── */
  window.__game = {
    level: 1,
    state: () => ({ x: +P.x.toFixed(2), z: +P.z.toFixed(2), onMat: P.onMat && P.onMat.id, visited: [...visited], going: P.going }),
    win: () => { ctx.complete({ stars: 3 }); },
    // walks to Jingle Jam's mat by holding arrows like a kid would, then "goes in" (without leaving the page)
    async bot() {
      G.noNavigate = true;
      const target = mats[0];
      for (let i = 0; i < 400 && alive && P.onMat !== target; i++) {
        const dx = target.mx - P.x, dz = target.mz - P.z;
        const key = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'right' : 'left') : (dz > 0 ? 'down' : 'up');
        await keys.press(key, 160);
      }
      await kit.tap('space', 600);
      ctx.complete({ stars: 3 });
    },
  };

  return {
    destroy() { alive = false; for (const off of offs) off(); css.remove(); S.destroy(); delete window.__game; },
    pause() {}, resume() {},
  };
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
