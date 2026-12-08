// MAKEY HOLIDAY — play/games/holiday-world-props.js
// The seven landmarks (WORLD-DESIGN §4), the plaza (Great Circuit Tree with its banana-keycap topper, the Current
// Express, the signpost, the gift-pile toy), clip lamps, the Lantern Terrace (menorah, dreidel, lanterns), secrets
// (snowman choir, Bend Stone, Glitch Cave icefall, hat rack), ambient actors (elves, penguins, reindeer, envelopes)
// and the collectibles (24 Banana Bells, 8 gelt). Each landmark has an idle show, a clip-in reaction and an enter beat.

import { THREE, buildToy } from './holiday-world-render.js';
import { PLACES, PLAZA, rbox, clipParts, taperTube, surfaceAt, riverX, RINK, zoneD, spread, BOARD, EARTH, SPREAD } from './holiday-world-map.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - Math.pow(1 - clamp01(k), 3);

/** Vertex-colour a geometry with fn(x, y, z) → hex. */
function paint(g, fn) {
  const P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { c.set(fn(P.getX(i), P.getY(i), P.getZ(i))); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const candy = (r, h, a = '#ffffff', b = '#ec1b31', turns = 3, seg = 18) => paint(new THREE.CylinderGeometry(r, r, h, seg, 12), (x, y, z) => ((Math.floor(((Math.atan2(z, x) / TAU) + (y / h) * turns) * 4) % 2 + 2) % 2 ? a : b));
function taper(g, k) {   // shrink the top of a geometry toward its y axis (k = top scale)
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y; const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - y0) / (y1 - y0 || 1), s = 1 + (k - 1) * t; P.setX(i, P.getX(i) * s); P.setZ(i, P.getZ(i) * s); }
  g.computeVertexNormals(); return g;
}
function lathe(profile, seg = 32) { return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
const bellProfile = (r, h) => [[0.001, 0], [r * 0.32, 0.02 * h], [r * 0.42, 0.18 * h], [r * 0.5, 0.45 * h], [r * 0.7, 0.72 * h], [r * 0.95, 0.9 * h], [r, h], [r * 0.9, h * 1.02]].map(([a, b]) => [a, h - b]);

/** A snowy pine (merged into `parts`): tiers of cones, darker below, snow caps. */
function pine(parts, at, h, o = {}) {
  const tiers = o.tiers || 5, r0 = o.r || h * 0.34;
  parts.push({ g: new THREE.CylinderGeometry(h * 0.04, h * 0.055, h * 0.18, 10), at: [at[0], at[1] + h * 0.09, at[2]], color: '#6b3d22', m: 'paint' });
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers, r = r0 * (1 - t * 0.78), th = h * 0.34 * (1 - t * 0.35), y = at[1] + h * 0.14 + t * h * 0.68;
    const cone = new THREE.ConeGeometry(r, th, o.seg || 22, 2);
    parts.push({ g: cone, at: [at[0], y + th / 2, at[2]], color: '#17784a', grad: [o.dark || '#0b4a2a', o.light || '#1f9e5a'], m: 'plush' });
    if (o.snow !== false) parts.push({ g: new THREE.ConeGeometry(r * 0.55, th * 0.32, o.seg || 22), at: [at[0], y + th * 0.84, at[2]], color: '#eef4ff', m: 'snow' });
  }
}

export function buildProps(W) {
  const { M, scene, glows, smoke, sparks, ripples } = W;
  const root = new THREE.Group(); root.name = 'props'; scene.add(root);
  const disposables = [];
  const colliders = [];          // { x, z, r } circles Kip bumps into
  const occluders = [];          // { mesh(es), x, z, r, top } fade when they hide Kip
  const LM = {};
  const reduced = () => W.reduced();
  const glowSlot = (n) => glows.alloc(n);
  const toy = (parts, o = {}) => buildToy(parts, { M, parent: o.parent || root, ...o });
  const placeOf = (id) => PLACES.find((p) => p.id === id);
  // A zone frame: the block's authored (source-layout) coordinates, moved with its zone as one piece. Shadow the
  // block's root / toy / glows / W / colliders / occluders with these and its code stays in source coordinates.
  const zone = (id) => {
    const [dx, dz] = zoneD(id);
    const zroot = new THREE.Group(); zroot.position.set(dx, 0, dz); root.add(zroot);
    const sh = (q) => (q && q.length >= 3 ? [q[0] + dx, q[1], q[2] + dz, ...q.slice(3)] : q);
    const shc = (c) => ({ ...c, x: c.x + dx, z: c.z + dz });
    return {
      dx, dz, root: zroot,
      toy: (parts, o = {}) => buildToy(parts, { M, parent: o.parent || zroot, ...o }),
      glows: { ...glows, set: (i, x, y, z, ...r) => glows.set(i, x + dx, y, z + dz, ...r), move: (i, x, y, z) => glows.move(i, x + dx, y, z + dz) },
      W: { ...W, burst: (q, ...r) => W.burst(sh(q), ...r), shout: (t, q) => W.shout(t, sh(q)), numberPop: (t, q) => W.numberPop(t, sh(q)), sound: (n, a) => W.sound(n, Array.isArray(a) ? sh(a) : a), letters: (list) => W.letters(list.map(sh)) },
      colliders: { push: (...a) => colliders.push(...a.map(shc)) },
      occluders: { push: (...a) => occluders.push(...a.map(shc)) },
    };
  };

  // ───────── 1. Jingle Jam: the Bell Bandstand (←) ─────────
  {
    const pl = placeOf('jingle-jam'); const [x, y, z] = pl.lm;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.55; root.add(g);
    const parts = [];
    parts.push({ g: new THREE.CylinderGeometry(3.6, 3.7, 0.8, 40), at: [0, 0.4, 0], color: '#ec1b31', m: 'plastic' });
    parts.push({ g: new THREE.CylinderGeometry(3.62, 3.62, 0.12, 40), at: [0, 0.82, 0], color: '#f5f9ff', m: 'snow' });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; parts.push({ g: rbox(0.26, 0.55, 0.06, 0.03), at: [Math.cos(a) * 3.68, 0.42, Math.sin(a) * 3.68], rot: [0, -a + Math.PI / 2, 0], color: '#ffffff', m: 'plastic' }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; parts.push({ g: candy(0.22, 4.2, '#ffffff', '#ec1b31', 4), at: [Math.cos(a) * 3.0, 0.8 + 2.1, Math.sin(a) * 3.0], color: null, m: 'plastic' }); }
    toy(parts, { parent: g });
    // the onion dome: its own mesh so the stripes can light up on clip-in
    const prof = []; for (let i = 0; i <= 18; i++) { const t = i / 18; const r = 3.9 * (t < 0.35 ? 1 + Math.sin((t / 0.35) * Math.PI * 0.5) * 0.12 : Math.max(0.02, (1 - (t - 0.35) / 0.65) * 1.12 * Math.cos(((t - 0.35) / 0.65) * 1.25) + 0.0)); prof.push([Math.max(0.02, r), t * 3.4]); }
    const domeG = paint(lathe(prof, 48), (px, py, pz) => (py > 2.55 ? '#f5f9ff' : (Math.floor(((Math.atan2(pz, px) + Math.PI) / TAU) * 16) % 2 ? '#ffffff' : '#ec1b31')));
    domeG.translate(0, 5.0, 0);
    const domeMat = M.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: new THREE.Color('#ff7a88'), emissiveIntensity: 0 }));
    const dome = new THREE.Mesh(domeG, domeMat); dome.castShadow = true; dome.receiveShadow = true; g.add(dome);
    disposables.push(domeG);
    const vaneParts = [{ g: new THREE.SphereGeometry(0.35, 16, 12), at: [0, 0, 0], color: '#c9ced8', m: 'metal' }, { g: new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), at: [0, 0.45, 0], color: '#c9ced8', m: 'metal' }];
    const bp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; bp.push(new THREE.Vector3((t - 0.5) * 1.6, Math.sin(t * Math.PI) * 0.35, 0)); }
    vaneParts.push({ g: taperTube(new THREE.CatmullRomCurve3(bp), 16, 8, (t) => 0.07 + Math.sin(t * Math.PI) * 0.16), at: [0, 0.95, 0], color: '#ffdd17', m: 'plastic' });
    const vane = toy(vaneParts, { parent: g }); vane.position.y = 8.5;
    // 5 bells (instanced, hung on an arc across the front), rims in the pad colours
    const bellG = paint(lathe(bellProfile(0.75, 1.1), 24), (px, py) => (py < 0.12 ? '#fff' : '#d9dde6'));
    bellG.translate(0, -1.1, 0);
    const bells = new THREE.InstancedMesh(bellG, M.own(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.28 })), 5);
    const rims = new THREE.InstancedMesh(new THREE.TorusGeometry(0.72, 0.07, 8, 24).rotateX(Math.PI / 2).translate(0, -1.08, 0), M.std('#ffffff', { roughness: 0.3 }), 5);
    const rimCols = ['#ff3b4f', '#ff8a1e', '#ffdd17', '#2fbf6e', '#2ea8ff'];
    rimCols.forEach((c, i) => rims.setColorAt(i, new THREE.Color(c)));
    bells.castShadow = true; g.add(bells, rims); disposables.push(bellG, rims.geometry);
    const swing = [0, 0, 0, 0, 0], swingT = [9, 9, 9, 9, 9];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1);
    const bellPos = (i) => [(i - 2) * 1.2, 4.95, 2.15 - Math.abs(i - 2) * 0.35];
    const placeBells = () => { for (let i = 0; i < 5; i++) { const [bx, by, bz] = bellPos(i); E.set(swing[i], 0, 0); q.setFromEuler(E); P.set(bx, by, bz); m4.compose(P, q, Sc); bells.setMatrixAt(i, m4); rims.setMatrixAt(i, m4); } bells.instanceMatrix.needsUpdate = true; rims.instanceMatrix.needsUpdate = true; };
    placeBells();
    let glowK = 0;
    LM['jingle-jam'] = {
      group: g, top: 9.5,
      ring(i, amp = 0.25) { swingT[i] = 0; swing[i] = 0; this._amp = amp; },
      update(dt, t, s) {
        vane.rotation.y += dt * TAU * 0.1 * (reduced() ? 0.3 : 1);
        for (let i = 0; i < 5; i++) { swingT[i] += dt; const k = swingT[i]; swing[i] = k < 1.6 ? Math.sin(k * 9) * Math.exp(-k * 2.2) * (reduced() ? 0.08 : (this._amp || 0.25)) : 0; }
        placeBells();
        glowK = Math.max(0, glowK - dt * 0.5);
        domeMat.emissiveIntensity = glowK * 0.4;
      },
      onBeat(n, bar, s) { if (s.energy > 0.5 && n % 4 === 0) { for (let i = 0; i < 5; i++) setTimeout(() => this.ring(i, 0.24), i * 120); } },
      react() { for (let i = 0; i < 5; i++) setTimeout(() => this.ring(i, 0.45), i * 60); glowK = 1.2; W.burst([x, 9, z], ['#ec1b31', '#ff8a1e', '#ffdd17', '#2fbf6e', '#2ea8ff', '#ffffff'], 40); },
    };
    colliders.push({ x, z, r: 3.7 });
    occluders.push({ obj: g, x, z, r: 3.9, top: 9.5 });
  }

  // ───────── 2. Midnight Launch: the Countdown Clock Tower (↑, on Up Hill) ─────────
  {
    const pl = placeOf('midnight-launch'); const [x, y, z] = pl.lm;
    const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
    const parts = [];
    parts.push({ g: taper(rbox(3.4, 7, 3.4, 0.3, 3), 0.82), at: [0, 3.5, 0], color: '#5b0ecc', grad: ['#480e9e', '#6a22e0'], m: 'plastic' });
    for (const yy of [3, 6]) parts.push({ g: taper(rbox(3.4 - yy * 0.09 + 0.18, 0.28, 3.4 - yy * 0.09 + 0.18, 0.1), 1), at: [0, yy, 0], color: '#ffffff', m: 'plastic' });
    parts.push({ g: new THREE.TorusGeometry(1.55, 0.12, 10, 48), at: [0, 5.4, 1.42], color: '#d9dde6', m: 'metal' });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; parts.push({ g: new THREE.SphereGeometry(0.09, 8, 6), at: [Math.sin(a) * 1.28, 5.4 + Math.cos(a) * 1.28, 1.5], color: '#5b0ecc', m: 'plastic' }); }
    parts.push({ g: new THREE.CircleGeometry(1.5, 48), at: [0, 5.4, 1.44], color: '#fff4dc', e: 2.5 });
    parts.push({ g: new THREE.CylinderGeometry(2.1, 2.1, 0.4, 32), at: [0, 7.2, 0], color: '#ffffff', m: 'plastic' });
    parts.push({ g: paint(new THREE.ConeGeometry(2.2, 2.6, 32, 4), (px, py, pz) => (Math.floor(((Math.atan2(pz, px) + Math.PI) / TAU) * 12) % 2 ? '#9a47ff' : '#ffffff')), at: [0, 8.7, 0], color: null, m: 'plastic' });
    parts.push({ g: starGeo(0.8, 0.25), at: [0, 10.4, 0], color: '#ffffff', m: 'plastic' });
    // launch pad + 4 tubes on foil squares
    parts.push({ g: rbox(6, 0.4, 3, 0.15), at: [0, 0.2, 3.4], color: '#1f1a2e', m: 'plastic' });
    const tubeCols = ['#ec1b31', '#ffdd17', '#2ea8ff', '#2fbf6e'];
    for (let i = 0; i < 4; i++) {
      parts.push({ g: rbox(1.2, 0.06, 1.2, 0.03), at: [-2.1 + i * 1.4, 0.42, 3.4], color: '#d9dce6', m: 'metal' });
      parts.push({ g: candy(0.45, 2.2, '#ffffff', tubeCols[i], 2), at: [-2.1 + i * 1.4, 1.5, 3.25], rot: [-0.17, 0, 0], color: null, m: 'plastic' });
    }
    // pennant strings
    for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) { const px = (s ? 1 : -1) * (1.8 + i * 0.55), py = 6.2 - Math.sin((i / 6) * Math.PI) * 0.6 - i * 0.55; parts.push({ g: new THREE.ConeGeometry(0.22, 0.5, 3), at: [px, py, 1.75], rot: [Math.PI, 0, 0], color: ['#ffdd17', '#f84bf7', '#2ee6e6'][i % 3], m: 'plastic' }); }
    toy(parts, { parent: g, base: y });
    const handM = M.std('#1f1a2e', { roughness: 0.5 });
    const mkHand = (len, w) => { const hg = new THREE.BoxGeometry(w, len, 0.06); hg.translate(0, len / 2 - 0.1, 0); const m = new THREE.Mesh(hg, handM); m.position.set(0, 5.4, 1.52); g.add(m); disposables.push(hg); return m; };
    const minute = mkHand(1.4, 0.12), hour = mkHand(1.0, 0.16);
    let spin = 0, react = 0, tick = 0;
    const setTime = (mins) => { minute.rotation.z = -(mins / 60) * TAU; hour.rotation.z = -((11 + mins / 60) / 12) * TAU; };
    setTime(59);
    const tubes = tubeCols.map((c, i) => [x - 2.1 + i * 1.4, y + 2.6, z + 3.1]);
    let fwT = 3;
    const fire = (i, small) => {
      const [tx, ty, tz] = tubes[i];
      const to = small ? [tx + (i - 1.5) * 1.5, y + 9 + i * 0.7, tz - 2] : [x - 6 + Math.random() * 12, 12 + Math.random() * 3, -24];
      sparks.firework([tx, ty, tz], to, tubeCols[i], { dur: small ? 0.7 : 1.1, n: small ? 26 : 46, reduced: reduced(), onBloom: () => W.sound('firework', to) });
    };
    LM['midnight-launch'] = {
      group: g, top: 12, clockAt: [x, y + 5.4, z + 1.5],
      update(dt, t, s) {
        if (spin > 0) { spin = Math.max(0, spin - dt / 0.6); setTime(59 + (1 - spin) * 1); }
        if (react > 0) react -= dt;
        fwT -= dt;
        if (fwT <= 0) { fwT = s.energy > 0.5 ? 4.5 : 9; if (s.visible) fire(Math.floor(Math.random() * 4)); }
      },
      onBeat(n) { if (spin <= 0 && react <= 0 && n % 4 === 2) { tick = 1 - tick; setTime(58 + tick); } },
      react() { spin = 1; react = 4; for (let i = 0; i < 4; i++) setTimeout(() => fire(i, true), 650 + i * 250); W.shout('3 2 1', [x, y + 8.6, z + 2]); },
    };
    colliders.push({ x, z, r: 2.3 }, { x, z: z + 3.4, r: 1.6 }, { x: x - 2.2, z: z + 3.4, r: 1.0 }, { x: x + 2.2, z: z + 3.4, r: 1.0 });
    occluders.push({ obj: g, x, z, r: 2.6, top: 12 });
  }

  // ───────── 3. Chimney Drop: the Rooftop Runway (→) ─────────
  {
    const pl = placeOf('chimney-drop'); const [x, y, z] = pl.lm;
    const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
    const parts = [];
    const houses = [
      { w: 4, h: 3, d: 3, at: [0, 0, 1.6], rot: 0, wall: '#c97a3d', roof: '#ec1b31' },
      { w: 3.6, h: 5.5, d: 3, at: [-0.6, 0, -0.6], rot: 0.1, wall: '#8a4b2a', roof: '#1f9e5a' },
      { w: 3.2, h: 8, d: 3, at: [0.4, 0, -2.8], rot: -0.09, wall: '#c97a3d', roof: '#2ea8ff' },
    ];
    const chimneyTops = [];
    houses.forEach((hh, k) => {
      const [hx, , hz] = hh.at, c = Math.cos(hh.rot), s2 = Math.sin(hh.rot);
      const L = (lx, ly, lz) => [hx + lx * c + lz * s2, ly, hz - lx * s2 + lz * c];
      parts.push({ g: rbox(hh.w, hh.h, hh.d, 0.12), at: L(0, hh.h / 2, 0), rot: [0, hh.rot, 0], color: hh.wall, m: 'paint' });
      // gable roof: a triangular prism
      const sh = new THREE.Shape(); sh.moveTo(-hh.w / 2 - 0.35, 0); sh.lineTo(hh.w / 2 + 0.35, 0); sh.lineTo(0, 1.6); sh.closePath();
      const rg = new THREE.ExtrudeGeometry(sh, { depth: hh.d + 0.5, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }); rg.translate(0, 0, -(hh.d + 0.5) / 2);
      parts.push({ g: rg, at: L(0, hh.h, 0), rot: [0, hh.rot, 0], color: hh.roof, m: 'plastic' });
      // icing scallops along both eaves
      for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) parts.push({ g: new THREE.SphereGeometry(0.2, 10, 8), at: L(sd * (hh.w / 2 + 0.3) * (1 - i / 7) , hh.h + 0.05 + (i / 7) * 1.55, hh.d / 2 + 0.26), color: '#ffffff', m: 'glossy' });
      // windows (emissive) + a door on the front house
      const rows = Math.max(1, Math.floor(hh.h / 2.4));
      for (let r = 0; r < rows; r++) for (const sd of [-1, 1]) parts.push({ g: rbox(0.7, 0.85, 0.05, 0.08), at: L(sd * hh.w * 0.24, 1.3 + r * 2.3 + (k === 0 ? 0.3 : 0), hh.d / 2 + 0.02), rot: [0, hh.rot, 0], color: '#ffd66b', e: 2.0 });
      if (k === 0) parts.push({ g: rbox(1, 1.6, 0.08, 0.12), at: L(0, 0.8, hh.d / 2 + 0.02), rot: [0, hh.rot, 0], color: '#7d3b1c', m: 'paint' });
      // chimney
      const ch = L(hh.w * 0.25, hh.h + 1.4, -0.3);
      parts.push({ g: rbox(0.8, 1.4, 0.8, 0.08), at: ch, color: '#b0303a', m: 'paint' });
      parts.push({ g: rbox(0.95, 0.22, 0.95, 0.1), at: [ch[0], ch[1] + 0.78, ch[2]], color: '#f5f9ff', m: 'snow' });
      chimneyTops.push([x + ch[0], y + ch[1] + 0.9, z + ch[2]]);
    });
    // ski-jump runway from roof 3's ridge curving up into the sky
    const rp = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; rp.push(new THREE.Vector3(0.4 + 0, 9.4 + t * t * 2.2, -2.8 + 2.2 - t * 5)); }
    const runCurve = new THREE.CatmullRomCurve3(rp);
    const runG = new THREE.TubeGeometry(runCurve, 24, 0.5, 4, false); runG.scale(1, 0.35, 1);
    parts.push({ g: rbox(1.7, 0.18, 5.2, 0.08), at: [0.4, 10.3, -2.9], rot: [0.42, 0, 0], color: '#f5f9ff', m: 'snow' });
    runG.dispose();
    toy(parts, { parent: g });
    // landing strip lights + runway lights
    const nL = 10, lb = glowSlot(nL + 8);
    const strip = []; for (let i = 0; i < nL; i++) { const k = i / (nL - 1); strip.push([x - 0.9 + (i % 2) * 1.8, 0.12, z + 7 - k * 4.2]); }
    for (let i = 0; i < 8; i++) { const k = i / 7; glows.set(lb + nL + i, x + 0.4 + (i % 2 ? 0.82 : -0.82), y + 9.6 + k * 1.6, z - 0.6 - k * 4.6, '#fff2c8', 2.4, 0.45); }
    // the sleigh (cardboard box + runners + a foil gift)
    const sl = toy([
      { g: rbox(1.8, 0.9, 1.1, 0.08), at: [0, 0.65, 0], color: '#c99a5b', m: 'paint' },
      { g: rbox(1.82, 0.22, 1.12, 0.05), at: [0, 0.75, 0], color: '#ec1b31', m: 'paint' },
      { g: rbox(0.6, 0.5, 0.6, 0.08), at: [-0.3, 1.25, 0], color: '#d9dce6', m: 'metal' },
      { g: new THREE.TorusGeometry(0.85, 0.06, 6, 18, Math.PI * 0.6), at: [0, 0.2, 0.45], rot: [0, 0, Math.PI * 1.15], color: '#ffdd17', m: 'metal' },
      { g: new THREE.TorusGeometry(0.85, 0.06, 6, 18, Math.PI * 0.6), at: [0, 0.2, -0.45], rot: [0, 0, Math.PI * 1.15], color: '#ffdd17', m: 'metal' },
    ], { parent: root });
    const restPos = new THREE.Vector3(x + 0.4, y + 10.5, z - 3.2);
    const gift = toy([{ g: rbox(0.45, 0.45, 0.45, 0.06), color: '#d9dce6', m: 'metal' }, { g: new THREE.BoxGeometry(0.47, 0.08, 0.47), at: [0, 0.1, 0], color: '#ec1b31', m: 'plastic' }], { parent: root });
    gift.visible = false;
    let flight = -1, giftT = -1, bars = 0;
    const loopPos = (k, out) => {   // a figure-eight loop round the tower (3 s), starting off the ramp's top
      const a = k * TAU;
      out.set(x + Math.sin(a) * 7, y + 12 + Math.sin(a * 2) * 2.2 + Math.sin(k * Math.PI) * 2, z - 3 + Math.sin(a * 2) * 4.5);
      return out;
    };
    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    sl.position.copy(restPos); sl.rotation.y = Math.PI / 2;
    LM['chimney-drop'] = {
      group: g, top: 11,
      update(dt, t, s) {
        for (let i = 0; i < nL; i++) { const lit = (Math.floor(t * 1.5) % nL) === (nL - 1 - i); glows.set(lb + i, strip[i][0], strip[i][1], strip[i][2], '#fff2c8', lit && !reduced() ? 3.2 : 1.3, 0.5); }
        if (flight >= 0) {
          flight += dt / 3;
          if (flight >= 1) { flight = -1; sl.position.copy(restPos); sl.rotation.set(0, Math.PI / 2, 0); }
          else {
            const k = flight;
            if (k < 0.1) { tmp.copy(restPos).lerp(loopPos(0, tmp2), k / 0.1); } else if (k > 0.9) { loopPos(1, tmp2); tmp.copy(tmp2).lerp(restPos, (k - 0.9) / 0.1); } else loopPos((k - 0.1) / 0.8, tmp);
            const ahead = loopPos(Math.min(1, (k - 0.1) / 0.8 + 0.02), tmp2);
            sl.position.copy(tmp); sl.lookAt(ahead); sl.rotateY(-Math.PI / 2);
            if (Math.random() < 0.9) sparks.sparkle(tmp.x, tmp.y + 0.4, tmp.z, '#ffffff', 0.9, 0.5, 2.6);
          }
        } else if (!reduced()) sl.rotation.z = Math.sin(t * 2.5) * 0.04;
        if (giftT >= 0) {
          giftT += dt / 0.8;
          const c2 = chimneyTops[1];
          if (giftT >= 1) { giftT = -1; gift.visible = false; smoke.puff(c2[0], c2[1], c2[2], { color: '#ffc4dd', size: 0.6 }); }
          else { gift.visible = true; gift.position.set(restPos.x + (c2[0] - restPos.x) * giftT, restPos.y + (c2[1] - restPos.y) * giftT + Math.sin(giftT * Math.PI) * 2, restPos.z + (c2[2] - restPos.z) * giftT); gift.rotation.x += dt * 6; }
        }
      },
      onBeat(n, bar, s) {
        if (n % 4 === 0) { bars++; if (s.visible) chimneyTops.forEach((c, i) => setTimeout(() => smoke.puff(c[0], c[1], c[2], { size: 0.4 }), i * 625)); if (bars % 2 === 0 && flight < 0 && s.energy > 0.2) giftT = 0; }
      },
      react() { flight = 0; W.shout('ZOOM!', [x, y + 12, z]); },
    };
    colliders.push({ x, z: z + 1.6, r: 2.3 }, { x: x - 0.6, z: z - 0.6, r: 2.1 }, { x: x + 0.4, z: z - 2.8, r: 1.9 });
    occluders.push({ obj: g, x, z: z - 0.6, r: 3.2, top: 11 });
  }

  // ───────── 4. Cocoa Count Café: the Mug (↓) ─────────
  {
    const pl = placeOf('cocoa-count'); const [x, y, z] = pl.lm;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(1, 0.6); root.add(g);
    const parts = [];
    parts.push({ g: lathe([[0.01, 0], [2.85, 0], [3.0, 0.15], [3.0, 4.3], [3.08, 4.45], [2.8, 4.5], [2.75, 4.2]], 40), color: '#2ea8ff', m: 'glossy' });
    parts.push({ g: new THREE.CylinderGeometry(3.04, 3.04, 0.7, 40, 1, true), at: [0, 2.1, 0], color: '#ffffff', m: 'glossy' });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; parts.push({ g: new THREE.SphereGeometry(0.13, 8, 6), at: [Math.cos(a) * 3.08, 2.1, Math.sin(a) * 3.08], color: '#2ea8ff', m: 'glossy' }); }
    parts.push({ g: new THREE.CircleGeometry(2.76, 40).rotateX(-Math.PI / 2), at: [0, 4.2, 0], color: '#8a4b2a', m: 'glossy' });
    // handle-door on the side facing the mat (+z local), a warm door inside it, round windows, the striped awning
    parts.push({ g: new THREE.TorusGeometry(1.4, 0.45, 12, 28, Math.PI), at: [0, 0.4, 3.05], color: '#2ea8ff', m: 'glossy' });
    parts.push({ g: new THREE.CircleGeometry(1.0, 24, 0, Math.PI), at: [0, 0.35, 3.02], color: '#fff4dc', e: 2.0 });
    parts.push({ g: new THREE.PlaneGeometry(2, 0.35), at: [0, 0.18, 3.02], color: '#fff4dc', e: 2.0 });
    for (const a of [-0.75, 0.75, 2.3]) parts.push({ g: new THREE.CircleGeometry(0.55, 20), at: [Math.sin(a) * 3.04, 3.2, Math.cos(a) * 3.04], rot: [0, a, 0], color: '#ffd66b', e: 2.2 });
    parts.push({ g: paint(new THREE.CylinderGeometry(0.2, 1.9, 1.1, 24, 1, true, -Math.PI / 2, Math.PI), (px) => (Math.floor((px + 3) * 2.2) % 2 ? '#ffffff' : '#108474')), at: [0, 2.55, 3.35], rot: [0, 0, 0], color: null, m: 'paint' });
    // counter of mug stacks out front
    const mugCols = ['#ec1b31', '#ffdd17', '#2fbf6e', '#ffffff'];
    [2, 4, 6, 8].forEach((n, si) => { for (let k = 0; k < Math.ceil(n / 2); k++) parts.push({ g: new THREE.CylinderGeometry(0.3, 0.26, 0.45, 14), at: [-2.6 + si * 0.75 + (si > 1 ? 3.6 : 0), 0.23 + k * 0.46, 3.9], color: mugCols[(si + k) % 4], m: 'glossy' }); });
    toy(parts, { parent: g });
    // marshmallow roof (instanced, they bob on the beat and hop on clip-in)
    const mg = rbox(0.9, 0.9, 0.9, 0.3, 3);
    const marsh = new THREE.InstancedMesh(mg, M.std('#ffffff', { roughness: 0.7 }), 9);
    for (let i = 0; i < 9; i++) marsh.setColorAt(i, new THREE.Color(i === 4 ? '#ff5fa2' : '#fff4dc'));
    marsh.castShadow = true; g.add(marsh); disposables.push(mg);
    const mPos = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU * 1.3; const r = i === 0 ? 0 : 1.1 + (i % 3) * 0.45; mPos.push([Math.cos(a) * r, 4.55 + (i % 2) * 0.35, Math.sin(a) * r, a]); }
    const hop = new Array(9).fill(-1);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(1, 1, 1);
    // steam: 3 soft ribbons (additive) that curl
    const steamG = new THREE.PlaneGeometry(0.7, 4, 1, 12); steamG.translate(0, 2, 0);
    const steamM = M.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.9, 0.95), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const steam = []; for (let i = 0; i < 3; i++) { const sm = new THREE.Mesh(steamG.clone(), steamM); sm.position.set(-0.9 + i * 0.9, 5.1, -0.3 + i * 0.2); g.add(sm); steam.push(sm); disposables.push(sm.geometry); }
    steamG.dispose();
    const baseSteam = steam.map((sm) => sm.geometry.attributes.position.array.slice());
    let pop = -1;
    LM['cocoa-count'] = {
      group: g, top: 6.5,
      update(dt, t, s) {
        for (let i = 0; i < 9; i++) {
          let [mx, my, mz, a] = mPos[i];
          if (hop[i] >= 0) { hop[i] += dt / 0.6; const k = hop[i]; my += Math.sin(Math.min(1, k) * Math.PI) * 1.4; if (k >= 1) hop[i] = -1; }
          else if (!reduced()) my += Math.sin(t * Math.PI * 2 * 0.4 + i) * 0.08;
          E.set(0.2 * Math.sin(i), a, 0.15 * Math.cos(i)); q.setFromEuler(E); Pv.set(mx, my, mz); m4.compose(Pv, q, Sv); marsh.setMatrixAt(i, m4);
        }
        marsh.instanceMatrix.needsUpdate = true;
        if (s.visible && !reduced()) steam.forEach((sm, k) => { const A = sm.geometry.attributes.position.array, B = baseSteam[k]; for (let v = 0; v < A.length; v += 3) { const yy = B[v + 1]; A[v] = B[v] + Math.sin(yy * 1.3 - t * 1.6 + k * 2) * 0.35 * (yy / 4); A[v + 2] = B[v + 2] + Math.cos(yy * 1.1 - t * 1.2 + k) * 0.25 * (yy / 4); } sm.geometry.attributes.position.needsUpdate = true; });
        if (pop >= 0) { pop += dt; }
      },
      onBeat() {},
      react() {
        for (let i = 0; i < 9; i++) hop[i] = -0.15 * Math.floor(i / 2);
        [2, 4, 6, 8, 10].forEach((n, k) => setTimeout(() => { W.numberPop(String(n), [x + Math.sin(g.rotation.y) * 1.5, y + 7.4 + k * 0.25, z + Math.cos(g.rotation.y) * 1.5 + (k - 2) * 0.9]); W.sound('count', k); }, 300 * k + 150));
        W.burst([x, 5, z], ['#8a4b2a', '#fff4dc', '#ff5fa2'], 30);
      },
    };
    colliders.push({ x, z, r: 3.2 });
    occluders.push({ obj: g, x, z, r: 3.3, top: 6.5 });
  }

  // ───────── 5. Tree Trim Showdown: the Twin-Tree Arena (SPACE circle) ─────────
  {
    const { root, toy, glows, W, colliders, occluders } = zone('tree-trim-duel');
    const cx = 15, cz = -2, cy = 0.3;
    const parts = [];
    const treeAt = [[12.3, -3.5], [17.7, -3.5]];
    treeAt.forEach(([tx, tz], i) => {
      parts.push({ g: new THREE.CylinderGeometry(0.75, 0.6, 0.8, 18), at: [tx, cy + 0.4, tz], color: i ? '#2ab573' : '#ec1b31', m: 'plastic' });
      pine(parts, [tx, cy + 0.6, tz], 6.9, { tiers: 5, r: 2.0 });
    });
    parts.push({ g: new THREE.CylinderGeometry(0.15, 0.15, 6, 10), at: [cx, cy + 3, -4.5], color: '#ffffff', m: 'plastic' });
    parts.push({ g: starGeo(1.4, 0.45), at: [cx, cy + 6.6, -4.5], color: '#ffdd17', m: 'plastic' });
    for (const [bx, sign] of [[12.0, -1], [18.0, 1]]) parts.push({ g: rbox(1.1, 0.8, 0.8, 0.08), at: [bx + sign * 1.6, cy + 0.4, -1.2], color: '#c99a5b', m: 'paint' });
    const gArena = toy(parts);
    // foam hands (pink P1, cyan P2) that swing in and high-five over the star
    const hand = (col) => toy([{ g: new THREE.SphereGeometry(0.7, 16, 12), s: [1, 1.15, 0.6], color: col, m: 'plush' }, { g: new THREE.CapsuleGeometry(0.22, 0.55, 4, 10), at: [0.25, 0.85, 0], rot: [0, 0, -0.3], color: col, m: 'plush' }, { g: new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), at: [-0.62, 0.15, 0], rot: [0, 0, 1.1], color: col, m: 'plush' }, { g: new THREE.CylinderGeometry(0.42, 0.5, 0.8, 14), at: [0, -0.95, 0], color: col, m: 'plush' }]);
    const hP = hand('#ff5fa2'), hC = hand('#2ee6e6'); hC.scale.x = -1;
    // ornaments: the looped ghost race (instanced, colour-coded)
    const ornG = new THREE.SphereGeometry(0.26, 14, 10);
    const orn = new THREE.InstancedMesh(ornG, M.std('#ffffff', { roughness: 0.22, metalness: 0.15 }), 12);
    orn.count = 0; orn.castShadow = true; root.add(orn); disposables.push(ornG);
    const ornCols = ['#ec1b31', '#ffdd17', '#2ea8ff', '#2fbf6e'];
    const slots = []; for (let k = 0; k < 6; k++) { const a = k * 2.1 + 0.6, hh = 1.6 + (k % 3) * 1.4 + Math.floor(k / 3) * 0.6, r = 1.75 * (1 - (hh - 0.6) / 7.2) + 0.15; slots.push([Math.sin(a) * r, cy + 0.6 + hh, Math.cos(a) * r]); }
    let count = [0, 0], turn = 0, swell = 0, high = -1;
    const lights = glowSlot(24);
    for (let i = 0; i < 24; i++) { const tr = treeAt[i % 2], k = Math.floor(i / 2) / 12, a = k * 18; const hh = 1.2 + k * 5.4, r = 2.0 * (1 - (hh) / 7.2) + 0.12; glows.set(lights + i, tr[0] + Math.sin(a) * r, cy + 0.8 + hh, tr[1] + Math.cos(a) * r, ['#ff3b4f', '#ffcf33', '#2ee6e6', '#8ec640', '#ff5fa2'][i % 5], 1.4, 0.35); }
    const m4 = new THREE.Matrix4(), P = new THREE.Vector3(), q = new THREE.Quaternion(), Sv = new THREE.Vector3(1, 1, 1);
    const syncOrn = () => { let n = 0; for (let tI = 0; tI < 2; tI++) for (let k = 0; k < count[tI]; k++) { const s = slots[k]; P.set(treeAt[tI][0] + s[0], s[1], treeAt[tI][1] + s[2]); m4.compose(P, q, Sv); orn.setMatrixAt(n, m4); orn.setColorAt(n, new THREE.Color(ornCols[k % 4])); n++; } orn.count = n; orn.instanceMatrix.needsUpdate = true; if (orn.instanceColor) orn.instanceColor.needsUpdate = true; };
    LM['tree-trim-duel'] = {
      group: gArena, top: 7.5,
      update(dt, t, s) {
        swell = Math.max(0, swell - dt * 1.2);
        for (let i = 0; i < 24; i++) glows.k(lights + i, ['#ff3b4f', '#ffcf33', '#2ee6e6', '#8ec640', '#ff5fa2'][i % 5], 1.3 + swell * 2.2 + (reduced() ? 0 : 0.25 * Math.sin(t * 2 + i)));
        let k = 0;
        if (high >= 0) { high += dt / 0.9; k = Math.sin(Math.min(1, high) * Math.PI); if (high >= 1) high = -1; }
        const rest = 1 - k;
        hP.position.set(cx - 2.2 * rest - 0.45 * k, cy + 4 + k * 2.4, -4.5 + 0.3); hP.rotation.set(0, 0, -0.3 * rest + 0.35 * k);
        hC.position.set(cx + 2.2 * rest + 0.45 * k, cy + 4 + k * 2.4, -4.5 + 0.3); hC.rotation.set(0, 0, 0.3 * rest - 0.35 * k);
        if (!reduced() && high < 0) { hP.position.y += Math.sin(t * 2.5) * 0.1; hC.position.y += Math.sin(t * 2.5 + 1) * 0.1; }
      },
      onBeat(n, bar, s) {
        if (n % 2 !== 0 || s.energy < 0.2) return;
        if (count[0] >= 6 && count[1] >= 6) { swell = 1; count = [0, 0]; for (const [tx, tz] of treeAt) W.burst([tx, 4, tz], ['#ffffff', '#f5f9ff'], 14); syncOrn(); return; }
        if (count[turn] < 6) count[turn]++; turn = 1 - turn; syncOrn();
      },
      react() { high = 0; setTimeout(() => { W.sound('clap'); W.burst([cx, cy + 7, -4.5], ['#ff5fa2', '#2ee6e6', '#ffffff'], 36); W.shout('HIGH FIVE!', [cx, cy + 8.5, -4.5]); }, 420); },
    };
    colliders.push({ x: 12.3, z: -3.5, r: 1.2 }, { x: 17.7, z: -3.5, r: 1.2 }, { x: 15, z: -4.5, r: 0.4 }, { x: 10.4, z: -1.2, r: 0.7 }, { x: 19.6, z: -1.2, r: 0.7 });
    occluders.push({ obj: gArena, x: 15, z: -3.5, r: 4.2, top: 7.5 });
  }

  // ───────── 6. Robo-Reindeer: the Robo Dome (CLICK circle) ─────────
  {
    const pl = placeOf('robo-reindeer'); const [x, , z] = pl.lm; const y = 0.3;
    const g = new THREE.Group(); g.position.set(x, y, z); root.add(g);
    const parts = [];
    parts.push({ g: new THREE.CylinderGeometry(3.3, 3.4, 0.6, 40), at: [0, 0.3, 0], color: '#9a4508', m: 'plastic' });
    parts.push({ g: paint(new THREE.SphereGeometry(3.2, 40, 18, 0, TAU, 0, Math.PI / 2), (px, py, pz) => (Math.abs(Math.sin(Math.atan2(pz, px) * 4)) < 0.08 ? '#9a4508' : '#ff8a1e')), at: [0, 0.6, 0], color: null, m: 'plastic' });
    for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; parts.push({ g: new THREE.CircleGeometry(0.36, 18), at: [Math.sin(a) * 2.92, 2.25, Math.cos(a) * 2.92], rot: [-0.45, a, 0], color: '#2ee6e6', e: 2.0 }); parts.push({ g: new THREE.TorusGeometry(0.38, 0.07, 6, 18), at: [Math.sin(a) * 2.95, 2.25, Math.cos(a) * 2.95], rot: [-0.45, a, 0], color: '#c9ced8', m: 'metal' }); }
    // antenna antlers
    for (const sd of [-1, 1]) {
      const ap = [new THREE.Vector3(sd * 0.4, 3.7, 0), new THREE.Vector3(sd * 0.9, 4.8, 0), new THREE.Vector3(sd * 1.6, 5.6, 0.2)];
      parts.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ap), 10, 0.09, 6), color: '#c9ced8', m: 'metal' });
      parts.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ap[1], new THREE.Vector3(sd * 0.5, 5.5, 0.1)]), 6, 0.07, 6), color: '#c9ced8', m: 'metal' });
      parts.push({ g: new THREE.SphereGeometry(0.2, 12, 8), at: [sd * 1.6, 5.7, 0.2], color: '#ff3b4f', e: 2.6 });
      parts.push({ g: new THREE.SphereGeometry(0.16, 12, 8), at: [sd * 0.5, 5.6, 0.1], color: '#ff3b4f', e: 2.6 });
    }
    toy(parts, { parent: g, base: y });
    // the gear door (turns 30° a bar)
    const gearShape = new THREE.Shape();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 1.05 : 1.3; const a2 = a + TAU / 48; if (i === 0) gearShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else gearShape.lineTo(Math.cos(a) * r, Math.sin(a) * r); gearShape.lineTo(Math.cos(a2) * r, Math.sin(a2) * r); }
    const gearG = new THREE.ExtrudeGeometry(gearShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
    const gear = toy([{ g: gearG, color: '#ffdd17', m: 'plastic' }, { g: new THREE.CylinderGeometry(0.3, 0.3, 0.5, 16), at: [0, 0, 0.25], rot: [Math.PI / 2, 0, 0], color: '#1f1a2e', m: 'plastic' }], { parent: g });
    gear.position.set(0, 1.45, 2.95); gear.rotation.x = -0.2;
    // code grid (4 × 3 tiles), left of the mat
    const tileG = rbox(0.95, 0.12, 0.95, 0.06);
    const tiles = new THREE.InstancedMesh(tileG, M.std('#ffffff', { roughness: 0.4 }), 12);
    const gx0 = 21.9, gz0 = -2.4;
    const tilePos = (i) => [gx0 + (i % 4) * 1.05 + 0.5, 0.36, gz0 + Math.floor(i / 4) * 1.05 + 0.5];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 12; i++) { const [tx, ty, tz] = tilePos(i); m4.makeTranslation(tx, ty, tz); tiles.setMatrixAt(i, m4); tiles.setColorAt(i, new THREE.Color('#2f3043')); }
    tiles.receiveShadow = true; root.add(tiles); disposables.push(tileG);
    // the robo-reindeer
    const deer = toy([
      { g: rbox(1.4, 0.7, 0.8, 0.1), at: [0, 0.95, 0], color: '#d9dce6', m: 'plastic' },
      { g: rbox(1.0, 0.2, 0.82, 0.06), at: [0, 1.0, 0], color: '#ff8a1e', m: 'plastic' },
      { g: rbox(0.6, 0.6, 0.6, 0.1), at: [0.8, 1.55, 0], color: '#d9dce6', m: 'plastic' },
      { g: new THREE.SphereGeometry(0.13, 10, 8), at: [1.12, 1.5, 0], color: '#ff3b4f', e: 2.2 },
      { g: new THREE.SphereGeometry(0.07, 8, 6), at: [1.08, 1.68, 0.18], color: '#1f1a2e', m: 'glossy' }, { g: new THREE.SphereGeometry(0.07, 8, 6), at: [1.08, 1.68, -0.18], color: '#1f1a2e', m: 'glossy' },
      ...[-0.45, 0.45].flatMap((lx) => [0.25, -0.25].map((lz) => ({ g: new THREE.CylinderGeometry(0.07, 0.07, 0.65, 8), at: [lx, 0.32, lz], color: '#9aa1b2', m: 'metal' }))),
      { g: new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), at: [0.7, 2.05, 0.2], rot: [0.3, 0, -0.2], color: '#c9ced8', m: 'metal' }, { g: new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), at: [0.7, 2.05, -0.2], rot: [-0.3, 0, -0.2], color: '#c9ced8', m: 'metal' },
    ], { parent: root });
    deer.scale.setScalar(0.85);
    const programs = [['up', 'right', 'down', 'left'], ['up', 'up', 'right', 'right'], ['right', 'down', 'left', 'up']];
    const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    let cell = 5, from = 5, stepK = 1, prog = 0, stepI = 4, gearRot = 0, dance = -1;
    const cellXZ = (c) => { const p = tilePos(c); return [p[0], p[2]]; };
    const litTiles = new Set();
    const light = () => { for (let i = 0; i < 12; i++) tiles.setColorAt(i, new THREE.Color(litTiles.has(i) ? '#ffdd17' : '#2f3043')); tiles.instanceColor.needsUpdate = true; };
    // 3 floating arrow cards orbiting the dome
    const cardTex = arrowCardTexture(W.doc); disposables.push(cardTex);
    const cardM = M.own(new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.5, side: THREE.DoubleSide }));
    const cards = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 1), cardM, 3); root.add(cards); disposables.push(cards.geometry);
    const Q = new THREE.Quaternion(), Ev = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(1, 1, 1);
    LM['robo-reindeer'] = {
      group: g, top: 7.5,
      update(dt, t, s) {
        gear.rotation.z += ((gearRot - gear.rotation.z) * Math.min(1, dt * 6));
        stepK = Math.min(1, stepK + dt / 0.35);
        const [ax, az] = cellXZ(from), [bx, bz] = cellXZ(cell);
        deer.position.set(ax + (bx - ax) * stepK, y + Math.sin(stepK * Math.PI) * 0.35, az + (bz - az) * stepK);
        if (dance >= 0) { dance += dt; deer.rotation.y += dt * 8; deer.position.y += Math.abs(Math.sin(dance * 8)) * 0.4; if (dance > 1.6) { dance = -1; } }
        for (let i = 0; i < 3; i++) { const a = t * 0.4 + (i * TAU) / 3; Pv.set(x + Math.cos(a) * 4.4, 4.2 + Math.sin(t * 1.2 + i) * 0.3, z + Math.sin(a) * 4.4); Ev.set(0, -a + Math.PI / 2, 0); Q.setFromEuler(Ev); m4.compose(Pv, Q, Sv); cards.setMatrixAt(i, m4); }
        cards.instanceMatrix.needsUpdate = true;
      },
      onBeat(n, bar, s) {
        if (n % 4 === 0) gearRot -= Math.PI / 6;
        if (s.energy < 0.2 || dance >= 0) return;
        if (n % 8 === 0) { prog = (prog + 1) % programs.length; stepI = 0; litTiles.clear(); light(); }
        if (stepI < 4) {
          const d = D[programs[prog][stepI++]];
          let c2 = cell + d[0] + d[1] * 4;
          if (c2 < 0 || c2 > 11 || (d[0] && Math.floor(c2 / 4) !== Math.floor(cell / 4))) c2 = cell;
          from = cell; cell = c2; stepK = 0;
          deer.rotation.y = Math.atan2(-d[1], d[0]);
          litTiles.add(cell); light();
          W.sound('servo');
        }
      },
      react() { dance = 0; deer.rotation.y = -Math.PI / 2 + 0.6; W.shout('BEEP BOOP!', [x, 7.5, z]); },
    };
    colliders.push({ x, z, r: 3.4 });
    occluders.push({ obj: g, x, z, r: 3.4, top: 7.5 });
  }

  // ───────── 7. North Pole Post: the Post Office + the Giant Mailbox (EARTH) ─────────
  {
    const Z = zone('north-pole-post'), { root, toy, glows, W, colliders, occluders } = Z;
    const ox = 18, oz = 12.6;
    const parts = [];
    parts.push({ g: rbox(7, 4.5, 4, 0.15), at: [ox, 2.25, oz], color: '#b0303a', m: 'paint' });
    for (const yy of [0.2, 4.4]) parts.push({ g: rbox(7.2, 0.25, 4.2, 0.08), at: [ox, yy, oz], color: '#ffffff', m: 'plastic' });
    const roofSh = new THREE.Shape(); roofSh.moveTo(-3.9, 0); roofSh.lineTo(3.9, 0); roofSh.lineTo(0, 1.9); roofSh.closePath();
    const roof = new THREE.ExtrudeGeometry(roofSh, { depth: 4.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }); roof.rotateY(Math.PI / 2); roof.translate(0, 0, 0);
    const roof2 = new THREE.ExtrudeGeometry(roofSh, { depth: 4.6, bevelEnabled: false }); roof2.dispose();
    parts.push({ g: new THREE.ExtrudeGeometry(roofSh, { depth: 4.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }).translate(0, 0, -2.3), at: [ox, 4.5, oz], color: '#5b0ecc', m: 'plastic' });
    roof.dispose();
    parts.push({ g: rbox(7.9, 0.3, 4.8, 0.14), at: [ox, 5.85, oz], rot: [0, 0, 0], s: [0.25, 1, 1], color: '#f5f9ff', m: 'snow' });
    // gable with a round window (front)
    parts.push({ g: new THREE.CircleGeometry(0.55, 24), at: [ox, 5.2, oz + 2.42], color: '#ffd66b', e: 2.2 });
    parts.push({ g: new THREE.TorusGeometry(0.58, 0.08, 8, 24), at: [ox, 5.2, oz + 2.44], color: '#ffffff', m: 'plastic' });
    for (const wx of [-2.4, -0.9, 0.9, 2.4]) { parts.push({ g: rbox(0.9, 1.2, 0.06, 0.1), at: [ox + wx, 2.6, oz + 2.02], color: '#ffd66b', e: 2.0 }); parts.push({ g: rbox(1.05, 0.14, 0.12, 0.05), at: [ox + wx, 1.95, oz + 2.05], color: '#ffffff', m: 'plastic' }); }
    parts.push({ g: rbox(1.3, 2.0, 0.1, 0.12), at: [ox, 1.0, oz + 2.03], color: '#5b0ecc', m: 'paint' });
    // the giant mailbox (taller than the roof), on a post
    const mx = 11, mz = 13.5;
    parts.push({ g: new THREE.CylinderGeometry(0.28, 0.32, 1.2, 12), at: [mx, 0.6, mz], color: '#2a2a4a', m: 'paint' });
    parts.push({ g: rbox(2.4, 2.8, 2.4, 0.2), at: [mx, 2.6, mz], color: '#ec1b31', m: 'glossy' });
    parts.push({ g: new THREE.CylinderGeometry(1.2, 1.2, 2.4, 28, 1, false, 0, Math.PI), at: [mx, 4.0, mz], rot: [0, 0, Math.PI / 2], color: '#ec1b31', m: 'glossy' });
    parts.push({ g: rbox(1.2, 0.16, 0.1, 0.05), at: [mx, 3.4, mz + 1.22], color: '#1f1a2e', m: 'plastic' });
    parts.push({ g: starGeo(0.4, 0.15), at: [mx, 2.3, mz + 1.22], rot: [Math.PI / 2, 0, 0], color: '#ffffff', m: 'plastic' });
    parts.push({ g: new THREE.CylinderGeometry(1.25, 1.25, 0.25, 28, 1, false, 0, Math.PI), at: [mx, 4.75, mz], rot: [0, 0, Math.PI / 2], s: [1, 1, 1], color: '#f5f9ff', m: 'snow' });
    // mail sacks on the EARTH pad
    const sackTies = ['#ff3b4f', '#ffdd17', '#2ea8ff', '#2fbf6e'];
    const sackPos = [19.4, 20.8, 22.2, 23.6].map((sx) => [sx, 16.4]);
    sackPos.forEach(([sx, sz], i) => {
      parts.push({ g: new THREE.SphereGeometry(0.62, 16, 12), at: [sx, 0.75, sz], s: [1, 1.15, 0.95], color: '#c99a5b', m: 'plush' });
      parts.push({ g: new THREE.CylinderGeometry(0.22, 0.3, 0.3, 12), at: [sx, 1.45, sz], color: sackTies[i], m: 'plush' });
      parts.push({ g: rbox(0.36, 0.36, 0.04, 0.05), at: [sx + 0.15, 0.85, sz + 0.58], color: '#d9dce6', m: 'metal' });
    });
    const office = toy(parts);
    // the flag (bobs, snaps up on clip-in)
    const flag = toy([{ g: new THREE.BoxGeometry(0.15, 1.4, 0.15), at: [0, 0.7, 0], color: '#ffdd17', m: 'plastic' }, { g: rbox(0.9, 0.6, 0.08, 0.05), at: [0.45, 1.15, 0], color: '#ffdd17', m: 'plastic' }]);
    flag.position.set(mx + 1.25, 2.4, mz + 0.4); flag.rotation.y = Math.PI / 2;
    // envelopes: 14 instanced, a flock circling the mailbox, flaps flapping
    const envG = new THREE.BufferGeometry();
    {
      const w = 0.3, h = 0.2;
      const v = [-w, 0, -h, w, 0, -h, w, 0, h, -w, 0, -h, w, 0, h, -w, 0, h, -w, 0.002, -h, w, 0.002, -h, 0, 0.12, 0.05];
      envG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const c = []; for (let i = 0; i < 6; i++) c.push(1, 1, 1); for (let i = 0; i < 3; i++) c.push(0.93, 0.1, 0.19);
      envG.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      envG.computeVertexNormals();
    }
    const envM = M.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
    const env = new THREE.InstancedMesh(envG, envM, 14); root.add(env); disposables.push(envG);
    const E = new THREE.Euler(), Q = new THREE.Quaternion(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(1.4, 1.4, 1.4), m4 = new THREE.Matrix4();
    let dive = -1, diveI = 0, stream = -1, flagUp = 0;
    LM['north-pole-post'] = {
      group: office, top: 7, sacks: sackPos.map(([sx, sz]) => [sx + Z.dx, sz + Z.dz]), mailbox: [mx + Z.dx, mz + Z.dz],
      update(dt, t, s) {
        flagUp = Math.max(0, flagUp - dt * 0.4);
        flag.rotation.z = -Math.PI / 2 * (1 - Math.min(1, flagUp * 3)) + (reduced() ? 0 : Math.sin(t * 3) * 0.05);
        if (dive >= 0) { dive += dt / 0.9; if (dive >= 1) dive = -1; }
        if (stream >= 0) { stream += dt / 1.6; if (stream >= 1) stream = -1; }
        for (let i = 0; i < 14; i++) {
          const a = t * 0.55 + (i / 14) * TAU, r = 3.5 + Math.sin(i * 1.7) * 0.4, yy = 5 + Math.sin(t * 0.9 + i) * 1.0;
          let ex = mx + Math.cos(a) * r, ey = yy, ez = mz + Math.sin(a) * r;
          let into = 0;
          if (dive >= 0 && i === diveI) into = Math.sin(dive * Math.PI * 0.5);
          if (stream >= 0) into = clamp01(stream * 2 - i / 14);
          if (into > 0) { ex += (mx - ex) * into; ey += (3.4 - ey) * into; ez += (mz + 1.3 - ez) * into; }
          E.set(Math.sin(t * TAU * 1.2 + i) * 0.35, -a, 0.2); Q.setFromEuler(E); Pv.set(ex, ey, ez);
          const sc = into > 0.95 ? 0.01 : 1.4; Sv.setScalar(sc); m4.compose(Pv, Q, Sv); env.setMatrixAt(i, m4);
        }
        env.instanceMatrix.needsUpdate = true;
      },
      onBeat(n, bar, s) { if (n % 4 === 0 && s.energy > 0.2) { dive = 0; diveI = (diveI + 5) % 14; W.sound('fwip', [mx, 3, mz]); } },
      react() { flagUp = 1; stream = 0; W.shout("YOU'VE GOT MAIL!", [mx + 3, 8, mz]); W.letters(sackPos.map(([sx, sz], i) => [sx, 2.6, sz, sackTies[i]])); },
    };
    colliders.push({ x: ox - 2.5, z: oz, r: 2.1 }, { x: ox, z: oz, r: 2.1 }, { x: ox + 2.5, z: oz, r: 2.1 }, { x: mx, z: mz, r: 1.5 });
    for (const [sx, sz] of sackPos) colliders.push({ x: sx, z: sz, r: 0.6 });
    occluders.push({ obj: office, x: ox, z: oz, r: 3.8, top: 7 });
  }

  // ───────── the plaza: Great Circuit Tree, banana-keycap topper, gift pile, train, signpost ─────────
  const plaza = {};
  {
    const tx = PLAZA.x, tz = PLAZA.z;
    const parts = [];
    pine(parts, [tx, 0.1, tz], 14, { tiers: 7, r: 4.6, seg: 28 });
    const tree = toy(parts);
    occluders.push({ obj: tree, x: tx, z: tz, r: 4.8, top: 16.4, tree: true });
    colliders.push({ x: tx, z: tz, r: 3.2 });
    // 30 ornaments (instanced glossy balls)
    const ornG = new THREE.SphereGeometry(0.32, 14, 10);
    const orn = new THREE.InstancedMesh(ornG, M.std('#ffffff', { roughness: 0.18, metalness: 0.25 }), 30);
    const cols = ['#ec1b31', '#ffdd17', '#2ea8ff', '#2fbf6e', '#ff5fa2', '#f5f9ff', '#9a47ff', '#ff8a1e'];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 30; i++) { const k = (i + 0.5) / 30, hh = 2.6 + k * 10.0, r = 4.6 * (1 - (hh - 2.0) / 11.5) * 0.92 + 0.25, a = i * 2.4; m4.makeTranslation(tx + Math.sin(a) * r, hh, tz + Math.cos(a) * r); orn.setMatrixAt(i, m4); orn.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
    orn.castShadow = true; root.add(orn); disposables.push(ornG);
    // light strings as PCB traces: a 45°-bent zigzag wound round the cone
    const NL = 64, lb = glowSlot(NL);
    const lightPos = [];
    for (let i = 0; i < NL; i++) { const k = i / NL, hh = 2.2 + k * 10.6, r = 4.6 * (1 - (hh - 2.0) / 11.5) * 0.95 + 0.3; const a = k * 5 * TAU + (Math.floor(i / 4) % 2 ? 0.25 : -0.25); lightPos.push([tx + Math.sin(a) * r, hh, tz + Math.cos(a) * r]); }
    const bulbCols = ['#ff3b4f', '#ffcf33', '#2ee6e6', '#8ec640', '#ff5fa2', '#ff8a1e'];
    lightPos.forEach(([lx, ly, lz], i) => glows.set(lb + i, lx, ly, lz, bulbCols[i % bulbCols.length], 2.0, 0.42));
    // topper: the giant banana keycap (presses down at the intro and the finale)
    const topper = new THREE.Group(); topper.position.set(tx, 14.6, tz); root.add(topper);
    const capG = taper(rbox(2.4, 1.6, 2.4, 0.3, 3), 0.78);
    const capM = M.own(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    paint(capG, (px, py) => (py > 0.6 ? '#f4f6fb' : py > -0.2 ? '#d9dce6' : '#a9b0c2'));
    const cap = new THREE.Mesh(capG, capM); cap.position.y = 0.8; cap.castShadow = true; topper.add(cap); disposables.push(capG);
    const bpts = []; for (let i = 0; i <= 8; i++) { const t2 = i / 8; bpts.push(new THREE.Vector3((t2 - 0.5) * 1.5, Math.sin(t2 * Math.PI) * -0.3, (t2 - 0.5) * 0.3)); }
    const ban = toy([{ g: taperTube(new THREE.CatmullRomCurve3(bpts), 16, 8, (t2) => 0.08 + Math.sin(t2 * Math.PI) * 0.2), color: '#ffdd17', m: 'plastic' }, { g: new THREE.SphereGeometry(0.1, 8, 6), at: [0.75, 0, 0.15], color: '#6b4a1a', m: 'plastic' }], { parent: topper });
    ban.position.y = 1.75;
    const lampB = glowSlot(8);
    const lampPos = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; lampPos.push([tx + Math.cos(a) * 1.45, 14.7, tz + Math.sin(a) * 1.45]); }
    glows.set(lampB + 7, tx, 15.6, tz - 0.6, '#ffffff', 0.9, 6);
    let press = -1, dbl = 0;
    plaza.tree = tree;
    plaza.lightPos = lightPos;
    plaza.topper = {
      press(n = 1) { press = 0; dbl = n - 1; W.sound('thock'); },
      setLamps(list) { list.forEach((c, i) => { if (c) glows.set(lampB + i, lampPos[i][0], lampPos[i][1], lampPos[i][2], c, 1.1, 0.5); else glows.set(lampB + i, lampPos[i][0], lampPos[i][1], lampPos[i][2], '#3a3550', 0.6, 0.3); }); },
    };
    plaza.updateTree = (dt, t, beatPhase) => {
      topper.rotation.y += dt * TAU * 0.05 * (reduced() ? 0.3 : 1);
      if (press >= 0) { press += dt / 0.32; const k = Math.sin(Math.min(1, press) * Math.PI); topper.position.y = 14.6 - k * 0.55; cap.scale.y = 1 - k * 0.12; if (press >= 1) { if (dbl > 0) { dbl--; press = 0; W.sound('thock'); } else { press = -1; topper.position.y = 14.6; cap.scale.y = 1; } } }
      const breathe = reduced() ? 0 : beatPhase;
      lightPos.forEach(([lx, ly, lz], i) => glows.k(lb + i, bulbCols[i % bulbCols.length], 1.8 + breathe * 0.4 + (reduced() ? 0 : 0.3 * Math.sin(t * 1.3 + i * 0.9))));
    };
    // gift pile: 8 gifts that bounce and jingle when Kip bumps them
    const giftG = rbox(1, 1, 1, 0.12, 2);
    const gifts = new THREE.InstancedMesh(giftG, M.std('#ffffff', { roughness: 0.45 }), 8);
    const ribG = new THREE.BoxGeometry(1.04, 1.04, 0.18); const ribG2 = new THREE.BoxGeometry(0.18, 1.04, 1.04);
    const ribMerged = mergeTwo(ribG, ribG2);
    const ribbons = new THREE.InstancedMesh(ribMerged, M.std('#ffdd17', { roughness: 0.3, metalness: 0.3 }), 8);
    const giftCols = ['#ec1b31', '#2fbf6e', '#2ea8ff', '#9a47ff', '#ff8a1e', '#ff5fa2', '#f5f9ff', '#1f9e5a'];
    const ribCols = ['#ffdd17', '#ffffff', '#ffdd17', '#ffffff', '#ffffff', '#ffdd17', '#ec1b31', '#ffdd17'];
    const gp = []; for (let i = 0; i < 8; i++) { const a = -0.4 + i * 0.42, r = 3.7 + (i % 2) * 0.5; gp.push({ x: tx + Math.sin(a) * r, z: tz + Math.cos(a) * r, s: 0.7 + ((i * 7) % 4) * 0.14, ry: i * 0.7, hop: -1 }); }
    gp.forEach((p, i) => { gifts.setColorAt(i, new THREE.Color(giftCols[i])); ribbons.setColorAt(i, new THREE.Color(ribCols[i])); });
    gifts.castShadow = true; root.add(gifts, ribbons); disposables.push(giftG, ribG, ribG2, ribMerged);
    const Q = new THREE.Quaternion(), Ev = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
    plaza.gifts = gp;
    plaza.bumpGift = (i) => { if (gp[i].hop < 0) { gp[i].hop = 0; return true; } return false; };
    plaza.updateGifts = (dt) => {
      gp.forEach((p, i) => {
        let yy = 0.1 + p.s / 2, rz = 0;
        if (p.hop >= 0) { p.hop += dt / 0.5; yy += Math.sin(Math.min(1, p.hop) * Math.PI) * 0.7; rz = Math.sin(p.hop * 12) * 0.15 * (1 - p.hop); if (p.hop >= 1) p.hop = -1; }
        Ev.set(0, p.ry, rz); Q.setFromEuler(Ev); Pv.set(p.x, yy, p.z); Sv.setScalar(p.s); m4.compose(Pv, Q, Sv);
        gifts.setMatrixAt(i, m4); ribbons.setMatrixAt(i, m4);
      });
      gifts.instanceMatrix.needsUpdate = true; ribbons.instanceMatrix.needsUpdate = true;
    };
    plaza.updateGifts(0);
    // signpost: a candy pole with 7 arrow boards in the game colours, each pointing at its world
    const [spx, spz] = spread(-11.5, 1.5, 'plaza');
    const sp = [{ g: candy(0.16, 4.2, '#ffffff', '#ec1b31', 5), at: [spx, 2.1, spz], color: null, m: 'plastic' }, { g: new THREE.SphereGeometry(0.26, 12, 8), at: [spx, 4.3, spz], color: '#ffdd17', m: 'plastic' }];
    PLACES.forEach((p, i) => {
      const ang = Math.atan2(-(p.mat[2] - spz), p.mat[0] - spx);
      const yy = 3.75 - i * 0.42;
      const arrowSh = new THREE.Shape(); arrowSh.moveTo(0, -0.17); arrowSh.lineTo(1.05, -0.17); arrowSh.lineTo(1.3, 0); arrowSh.lineTo(1.05, 0.17); arrowSh.lineTo(0, 0.17); arrowSh.closePath();
      const ag = new THREE.ExtrudeGeometry(arrowSh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
      ag.translate(0.15, 0, -0.04);
      sp.push({ g: ag, at: [spx, yy, spz], rot: [0, ang, 0], color: p.color, m: 'plastic' });
      const disc = new THREE.CircleGeometry(0.12, 12); disc.translate(0.95, 0, 0.075);
      sp.push({ g: disc, at: [spx, yy, spz], rot: [0, ang, 0], color: '#ffffff', m: 'plastic' });
    });
    toy(sp);
    colliders.push({ x: spx, z: spz, r: 0.35 });
  }

  // ───────── the Current Express: ring track r 8.5, engine + 4 flat cars (+ a passenger car at 18 bells) ─────────
  const train = {};
  {
    const tx = PLAZA.x, tz = PLAZA.z, R = 8.5;
    const rails = toy([
      { g: new THREE.TorusGeometry(R - 0.42, 0.07, 6, 140).rotateX(Math.PI / 2), at: [tx, 0.16, tz], color: '#c9ced8', m: 'metal' },
      { g: new THREE.TorusGeometry(R + 0.42, 0.07, 6, 140).rotateX(Math.PI / 2), at: [tx, 0.16, tz], color: '#c9ced8', m: 'metal' },
    ], { cast: false });
    void rails;
    const slG = rbox(0.4, 0.1, 1.3, 0.04);
    const sleepers = new THREE.InstancedMesh(slG, M.std('#8a4b2a', { roughness: 0.7 }), 54);
    const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Ev = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 54; i++) { const a = (i / 54) * TAU; Ev.set(0, -a, 0); Q.setFromEuler(Ev); Pv.set(tx + Math.cos(a) * R, 0.1, tz + Math.sin(a) * R); m4.compose(Pv, Q, Sv); sleepers.setMatrixAt(i, m4); }
    sleepers.receiveShadow = true; root.add(sleepers); disposables.push(slG);
    const engine = toy([
      { g: rbox(2.2, 0.35, 1.1, 0.08), at: [0, 0.45, 0], color: '#1f1a2e', m: 'plastic' },
      { g: new THREE.CylinderGeometry(0.45, 0.45, 1.3, 18), at: [0.35, 1.0, 0], rot: [0, 0, Math.PI / 2], color: '#ec1b31', m: 'plastic' },
      { g: new THREE.CylinderGeometry(0.47, 0.47, 0.18, 18), at: [0.2, 1.0, 0], rot: [0, 0, Math.PI / 2], color: '#ffffff', m: 'plastic' },
      { g: rbox(0.8, 1.1, 1.05, 0.1), at: [-0.65, 1.15, 0], color: '#ec1b31', m: 'plastic' },
      { g: rbox(1.0, 0.14, 1.2, 0.05), at: [-0.65, 1.78, 0], color: '#ffdd17', m: 'plastic' },
      { g: new THREE.CylinderGeometry(0.16, 0.22, 0.55, 12), at: [0.8, 1.6, 0], color: '#1f1a2e', m: 'plastic' },
      { g: new THREE.SphereGeometry(0.14, 10, 8), at: [1.02, 1.0, 0], color: '#fff4dc', e: 2.5 },
      ...[-0.7, 0, 0.7].flatMap((wx) => [-0.48, 0.48].map((wz) => ({ g: new THREE.CylinderGeometry(0.26, 0.26, 0.12, 16), at: [wx, 0.3, wz], rot: [Math.PI / 2, 0, 0], color: '#2a2a4a', m: 'metal' }))),
    ]);
    const car = (cargo) => toy([
      { g: rbox(1.6, 0.3, 1.05, 0.08), at: [0, 0.45, 0], color: '#2ea8ff', m: 'plastic' },
      ...[-0.5, 0.5].flatMap((wx) => [-0.45, 0.45].map((wz) => ({ g: new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), at: [wx, 0.28, wz], rot: [Math.PI / 2, 0, 0], color: '#2a2a4a', m: 'metal' }))),
      ...cargo,
    ]);
    const banPts = []; for (let i = 0; i <= 8; i++) { const t2 = i / 8; banPts.push(new THREE.Vector3((t2 - 0.5) * 1.4, 0.15 + Math.sin(t2 * Math.PI) * -0.25, 0)); }
    const cars = [
      car([{ g: taperTube(new THREE.CatmullRomCurve3(banPts), 16, 8, (t2) => 0.08 + Math.sin(t2 * Math.PI) * 0.26), at: [0, 0.85, 0], color: '#ffdd17', m: 'plastic' }]),
      car([{ g: rbox(0.8, 0.7, 0.8, 0.08), at: [0, 0.95, 0], color: '#2fbf6e', m: 'plastic' }, { g: new THREE.BoxGeometry(0.82, 0.72, 0.16), at: [0, 0.95, 0], color: '#ffdd17', m: 'plastic' }]),
      car([{ g: rbox(0.55, 0.55, 0.55, 0.06), at: [0, 1.0, 0], color: '#2ea8ff', m: 'plastic' }, { g: new THREE.ConeGeometry(0.39, 0.35, 4), at: [0, 0.6 + 0.05, 0], rot: [Math.PI, Math.PI / 4, 0], color: '#2ea8ff', m: 'plastic' }, { g: new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), at: [0, 1.4, 0], color: '#ffffff', m: 'plastic' }]),
      car([{ g: new THREE.CylinderGeometry(0.38, 0.34, 0.6, 16), at: [0, 0.95, 0], color: '#ffffff', m: 'glossy' }, { g: new THREE.TorusGeometry(0.18, 0.06, 6, 12), at: [0.42, 0.95, 0], color: '#ffffff', m: 'glossy' }, { g: new THREE.CircleGeometry(0.33, 16).rotateX(-Math.PI / 2), at: [0, 1.24, 0], color: '#8a4b2a', m: 'glossy' }]),
    ];
    const passenger = car([{ g: rbox(1.4, 0.9, 0.95, 0.1), at: [0, 1.05, 0], color: '#ffdd17', m: 'plastic' }, { g: rbox(1.5, 0.12, 1.05, 0.05), at: [0, 1.55, 0], color: '#ec1b31', m: 'plastic' }]);
    passenger.visible = false;
    const all = [engine, ...cars, passenger];
    all.forEach((o2) => { o2.traverse((c) => { c.castShadow = true; }); });
    // station platform beside the ring (candy roof), the train-ride spot
    const sa = Math.PI / 4, sx = tx + Math.cos(sa) * 10.3, sz = tz + Math.sin(sa) * 10.3;
    toy([
      { g: rbox(3, 0.3, 1.6, 0.08), at: [0, 0.15, 0], color: '#e7c48d', m: 'paint' },
      ...[-1.3, 1.3].map((px) => ({ g: candy(0.1, 2.4, '#ffffff', '#ec1b31', 3), at: [px, 1.5, 0.55], color: null, m: 'plastic' })),
      { g: paint(rbox(3.4, 0.3, 1.9, 0.12), (px) => (Math.floor((px + 2) * 2.5) % 2 ? '#ffffff' : '#ec1b31')), at: [0, 2.75, 0.2], color: null, m: 'plastic' },
    ], { at: [sx, 0, sz], ry: -sa + Math.PI / 2 + Math.PI });
    colliders.push({ x: sx + Math.cos(sa + Math.PI / 2) * 1.3 + Math.cos(sa) * 0.55, z: sz + Math.sin(sa + Math.PI / 2) * 1.3 + Math.sin(sa) * 0.55, r: 0.2 });
    let ang = Math.PI * 0.5, speed = 2.2, stopped = false, lapAcc = 0;
    const spacing = 2.15 / R;
    train.R = R; train.station = [sx, sz]; train.rideSpot = spread(-9, 4.8, 'plaza');
    train.angle = () => ang;
    train.cars = all;
    train.setPassenger = (on) => { passenger.visible = !!on; };
    train.posOf = (a, out = new THREE.Vector3()) => out.set(tx + Math.cos(a) * R, 0.16, tz + Math.sin(a) * R);
    train.update = (dt, kip, riding) => {
      // stop 2 u before Kip if he stands on the track ahead (rings its bell, waits; never hurts)
      let block = false;
      if (kip && !riding) {
        const kd = Math.hypot(kip.x - tx, kip.z - tz);
        if (Math.abs(kd - R) < 0.9) { let ka = Math.atan2(kip.z - tz, kip.x - tx); let d = (ka - ang) % TAU; if (d < 0) d += TAU; if (d * R < 3.2 && d * R > 0.2) block = true; }
      }
      if (block && !stopped) W.sound('trainbell');
      stopped = block;
      const v = stopped ? 0 : speed;
      ang += (v / R) * dt; lapAcc += (v / R) * dt;
      if (lapAcc >= TAU) { lapAcc -= TAU; W.sound('whistle', train.posOf(ang)); }
      const list = passenger.visible ? all : all.slice(0, 5);
      list.forEach((o2, i) => {
        const a = ang - i * spacing;
        o2.position.set(tx + Math.cos(a) * R, 0.12, tz + Math.sin(a) * R);
        o2.rotation.y = -a - Math.PI / 2;
      });
      return { moving: !stopped, engine: engine.position };
    };
    train.update(0, null);
  }

  // ───────── clip lamps (8): posts with an alligator-clip head biting a warm bulb ─────────
  const lampPts = [[-20.5, 2.6], [-9.5, -5.5], [-9.5, 5.5], [0.5, 1.0], [9.5, 6.5], [10.5, -9.5], [-11, 12.5], [21, 7.5], [-8.5, -2.9], [-20, 11], [2.4, -9], [20, -6.5], [-27.5, -10], [-1, 12.2]].map(([x, z]) => spread(x, z, ''));
  const lamps = { pts: lampPts, base: glowSlot(lampPts.length) };
  {
    const parts = [];
    lampPts.forEach(([lx, lz]) => {
      const gy = surfaceAt(lx, lz).y;
      parts.push({ g: new THREE.CylinderGeometry(0.12, 0.16, 4.4, 10), at: [lx, gy + 2.2, lz], color: '#2a2a4a', m: 'paint' });
      parts.push({ g: new THREE.CylinderGeometry(0.35, 0.4, 0.25, 14), at: [lx, gy + 0.12, lz], color: '#2a2a4a', m: 'paint' });
      clipParts(parts, [lx + 0.55, gy + 4.6, lz], [0, 0, -0.5], 1.6, '#ec1b31');
      parts.push({ g: new THREE.SphereGeometry(0.32, 14, 10), at: [lx - 0.3, gy + 4.05, lz], color: '#fff2d6', e: 3.0 });
    });
    toy(parts);
    lampPts.forEach(([lx, lz], i) => { const gy = surfaceAt(lx, lz).y; glows.set(lamps.base + i, lx - 0.3, gy + 4.05, lz, '#ffe2b0', 1.6, 2.2); colliders.push({ x: lx, z: lz, r: 0.35 }); });
    lamps.pulse = (k) => lampPts.forEach(([lx, lz], i) => glows.k(lamps.base + i, '#ffe2b0', 1.6 * (1 + 0.15 * k)));
  }

  // ───────── Lantern Terrace (Hanukkah): menorah, dreidel, 12 lanterns (hidden until the ceremony) ─────────
  const terrace = {};
  {
    const Z = zone('terrace'), { root, toy, glows, colliders } = Z;
    const mx = 15, my = 1.2, mz = -16.5;
    const parts = [];
    parts.push({ g: new THREE.CylinderGeometry(0.9, 1.2, 0.4, 24), at: [0, 0.2, 0], color: '#d9dde6', m: 'metal' });
    parts.push({ g: new THREE.CylinderGeometry(0.16, 0.24, 2.6, 14), at: [0, 1.6, 0], color: '#d9dde6', m: 'metal' });
    for (let k = 1; k <= 4; k++) {
      const r = k * 0.62;
      const arc = new THREE.TorusGeometry(r, 0.08, 8, 24, Math.PI); arc.rotateZ(Math.PI);
      parts.push({ g: arc, at: [0, 3.1, 0], color: '#d9dde6', m: 'metal' });
    }
    const flames = [];
    for (let i = 0; i < 9; i++) {
      const xx = (i - 4) * 0.62, top = i === 4 ? 4.55 : 3.75;
      if (i !== 4) parts.push({ g: new THREE.CylinderGeometry(0.06, 0.06, top - 3.1 - 0.1, 8), at: [xx, 3.1 + (top - 3.1) / 2 - 0.1, 0], color: '#d9dde6', m: 'metal' });
      parts.push({ g: new THREE.CylinderGeometry(0.15, 0.12, 0.14, 12), at: [xx, top - 0.05, 0], color: '#9aa1b2', m: 'metal' });
      parts.push({ g: candy(0.08, 0.5, '#ffffff', '#2ea8ff', 2, 10), at: [xx, top + 0.25, 0], color: null, m: 'plastic' });
      flames.push([mx + xx, my + top + 0.62, mz]);
    }
    parts.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), at: [0, 3.8, 0], color: '#d9dde6', m: 'metal' });
    const men = toy(parts, { at: [mx, my, mz], base: my });
    void men;
    colliders.push({ x: mx, z: mz, r: 1.3 }, { x: mx - 2.2, z: mz, r: 0.6 }, { x: mx + 2.2, z: mz, r: 0.6 });
    const fb = glowSlot(9);
    terrace.flames = flames; terrace.lit = 0;
    terrace.updateFlames = (t) => { flames.forEach(([fx, fy, fz], i) => { const on = i === 4 || (i < 4 ? 8 - i : 8 - (i - 1)) <= terrace.lit; const sw = reduced() ? 0 : Math.sin(t * TAU * 0.4 + i) * 0.03; if (on) glows.set(fb + i, fx + sw, fy, fz, '#ffb347', 3.0 + (reduced() ? 0 : 0.3 * Math.sin(t * 2.3 + i * 1.7)), 0.8); else glows.hide(fb + i); }); };
    // candle order right to left: candle index from the right end (8 = rightmost slot 8)
    // the dreidel (spins on SPACE; four faces, letters as carved shapes)
    const dx = 19, dz = -14;
    const dr = new THREE.Group(); dr.position.set(dx, my, dz); root.add(dr);
    const dp = [
      { g: rbox(1.3, 1.3, 1.3, 0.12), at: [0, 1.3, 0], color: '#2ea8ff', m: 'glossy' },
      { g: new THREE.ConeGeometry(0.92, 0.95, 4), at: [0, 0.18 + 0.33, 0], rot: [Math.PI, Math.PI / 4, 0], color: '#d9dde6', m: 'metal' },
      { g: new THREE.CylinderGeometry(0.12, 0.12, 0.7, 10), at: [0, 2.3, 0], color: '#ffffff', m: 'glossy' },
    ];
    const faceCols = ['#2ea8ff', '#ffffff', '#d9dde6', '#2ea8ff'];
    for (let f = 0; f < 4; f++) {
      const a = (f * Math.PI) / 2;
      dp.push({ g: rbox(1.0, 1.0, 0.05, 0.04), at: [Math.sin(a) * 0.66, 1.3, Math.cos(a) * 0.66], rot: [0, a, 0], color: faceCols[f], m: f === 2 ? 'metal' : 'glossy' });
      // a carved letter shape (geometry only): simple raised strokes in white/blue
      const L = f % 2 ? '#2ea8ff' : '#ffffff';
      const strokes = [[[0, 0.25, 0.5, 0.08], [0.2, 0, 0.08, 0.5]], [[0, 0.25, 0.5, 0.08], [-0.2, 0, 0.08, 0.5], [0.2, -0.05, 0.08, 0.4]], [[0, 0.25, 0.5, 0.08], [0.2, 0, 0.08, 0.5], [-0.05, -0.25, 0.5, 0.08]], [[0, 0.25, 0.5, 0.08], [0.2, 0.05, 0.08, 0.5], [-0.2, 0, 0.08, 0.3]]][f];
      for (const [sx2, sy2, sw, sh2] of strokes) dp.push({ g: rbox(sw, sh2, 0.06, 0.02), at: [Math.sin(a) * 0.7 + Math.cos(a) * sx2, 1.3 + sy2, Math.cos(a) * 0.7 - Math.sin(a) * sx2], rot: [0, a, 0], color: L, m: 'plastic' });
    }
    const dTop = toy(dp, { parent: dr });
    void dTop;
    colliders.push({ x: dx, z: dz, r: 0.9 });
    let spin = 0, spinV = 0;
    terrace.dreidel = { x: dx + Z.dx, z: dz + Z.dz, spin(v = 14) { spinV = v; spin = 1; }, get spinning() { return spinV > 0.5; } };
    terrace.updateDreidel = (dt, t) => {
      if (spinV > 0) { dr.rotation.y += spinV * dt; spinV = Math.max(0, spinV - dt * 5); dr.rotation.z = Math.sin(t * 9) * 0.06 * Math.min(1, spinV / 4); }
      else if (!reduced()) { dr.rotation.y += dt * 0.25; dr.rotation.z = Math.sin(t * 0.8) * 0.05; }
      return spinV <= 0 && spin ? (spin = 0, Math.round(dr.rotation.y / (Math.PI / 2)) % 4) : -1;
    };
    // lanterns: 12 on two lines, hidden in the snow until the ceremony
    const lanG = paint(new THREE.CylinderGeometry(0.28, 0.28, 0.6, 14, 3), (px, py) => (Math.abs(py) > 0.2 ? '#ffffff' : '#2ea8ff'));
    const lanterns = new THREE.InstancedMesh(lanG, M.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new THREE.Color('#9fd4ff'), emissiveIntensity: 0 })), 12);
    lanterns.visible = false; root.add(lanterns); disposables.push(lanG);
    const lanPos = []; for (let i = 0; i < 12; i++) { const line = i < 6 ? 0 : 1, k = (i % 6) / 5; lanPos.push([10.5 + k * 9, my + 3.2 - Math.sin(k * Math.PI) * 0.7, line ? -18.4 : -13.8]); }
    const lb = glowSlot(12);
    const m4 = new THREE.Matrix4();
    lanPos.forEach(([lx, ly, lz], i) => { m4.makeTranslation(lx, ly, lz); lanterns.setMatrixAt(i, m4); });
    // posts + lines (only shown with the lanterns)
    const lineParts = [];
    for (const lz of [-18.4, -13.8]) { for (const lx of [10, 20]) lineParts.push({ g: new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), at: [lx, my + 1.8, lz], color: '#d9dde6', m: 'metal' }); const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector3(10 + k * 10, my + 3.55 - Math.sin(k * Math.PI) * 0.7, lz)); } lineParts.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.03, 5), color: '#ffffff', m: 'plastic' }); }
    const lineObj = toy(lineParts); lineObj.visible = false;
    terrace.lanterns = { show(n) { lanterns.visible = n > 0; lineObj.visible = n > 0; lanterns.count = n; lanterns.material.emissiveIntensity = 1.6; for (let i = 0; i < 12; i++) { if (i < n) glows.set(lb + i, lanPos[i][0], lanPos[i][1], lanPos[i][2], '#9fd4ff', 2.0, 1.6); else glows.hide(lb + i); } } };
    terrace.center = [mx + Z.dx, mz + Z.dz];
  }

  // ───────── secrets: snowman choir, Bend Stone, icefall (Glitch Cave), hat rack ─────────
  const secrets = {};
  {
    const smD = (SPREAD - 1);
    const men = [[-7, 12, 2.4, '#ec1b31'], [-5.5, 12.6, 2.8, '#2ab573'], [-4, 12, 2.2, '#2ea8ff']].map(([x, z, h, c]) => [x - 5.5 * smD, z + 12.3 * smD, h, c]);
    secrets.snowmen = men.map(([sx, sz, hh, scarf]) => {
      const s = hh / 2.6;
      const sm = toy([
        { g: new THREE.SphereGeometry(0.9 * s, 20, 14), at: [0, 0.8 * s, 0], color: '#f5f9ff', m: 'snow' },
        { g: new THREE.SphereGeometry(0.65 * s, 20, 14), at: [0, 1.85 * s, 0], color: '#f5f9ff', m: 'snow' },
        { g: new THREE.SphereGeometry(0.45 * s, 18, 12), at: [0, 2.65 * s, 0], color: '#f5f9ff', m: 'snow' },
        { g: new THREE.ConeGeometry(0.1 * s, 0.45 * s, 10), at: [0, 2.65 * s, 0.55 * s], rot: [Math.PI / 2, 0, 0], color: '#ff8a1e', m: 'plush' },
        { g: new THREE.SphereGeometry(0.06 * s, 8, 6), at: [-0.15 * s, 2.78 * s, 0.4 * s], color: '#1f1a2e', m: 'glossy' }, { g: new THREE.SphereGeometry(0.06 * s, 8, 6), at: [0.15 * s, 2.78 * s, 0.4 * s], color: '#1f1a2e', m: 'glossy' },
        { g: new THREE.TorusGeometry(0.5 * s, 0.12 * s, 8, 20), at: [0, 2.3 * s, 0], rot: [Math.PI / 2, 0, 0], color: scarf, m: 'plush' },
        { g: new THREE.TorusGeometry(0.42 * s, 0.07 * s, 6, 14, Math.PI), at: [0, 2.5 * s, 0.1], rot: [0, 0, Math.PI], color: '#ffffff', m: 'plush' },
      ], { at: [sx, 0, sz] });
      const hat = toy([{ g: new THREE.ConeGeometry(0.4 * s, 0.9 * s, 16), at: [0, 3.35 * s, 0], rot: [0.2, 0, 0], color: '#ec1b31', m: 'plush' }, { g: new THREE.SphereGeometry(0.12 * s, 10, 8), at: [0, 3.82 * s, 0.1 * s], color: '#ffffff', m: 'plush' }, { g: new THREE.TorusGeometry(0.4 * s, 0.1 * s, 8, 16), at: [0, 2.95 * s, 0], rot: [Math.PI / 2, 0, 0], color: '#ffffff', m: 'plush' }], { parent: sm });
      hat.visible = false;
      colliders.push({ x: sx, z: sz, r: 0.85 * s + 0.1, snowman: true });
      return { obj: sm, x: sx, z: sz, hat, wob: -1 };
    });
    secrets.updateSnowmen = (dt) => { for (const s of secrets.snowmen) { if (s.wob >= 0) { s.wob += dt / 0.6; s.obj.rotation.z = Math.sin(s.wob * 18) * 0.12 * (1 - s.wob); s.obj.scale.y = 1 + Math.sin(s.wob * 10) * 0.05 * (1 - s.wob); if (s.wob >= 1) { s.wob = -1; s.obj.rotation.z = 0; s.obj.scale.y = 1; } } } };
    // Bend Stone: a GameBender console shrine behind a drift, with a big banana button that lights
    const bx = -30 * SPREAD, bz = 16 * SPREAD;
    toy([
      { g: new THREE.SphereGeometry(2.2, 18, 12), at: [2, -0.6, -1.4], s: [1.3, 0.6, 0.8], color: '#eef3ff', m: 'snow' },
      { g: rbox(2.2, 1.2, 1.3, 0.3), at: [0, 0.6, 0], color: '#2f3043', m: 'plastic' },
      { g: rbox(1.6, 0.6, 0.06, 0.08), at: [0, 0.75, 0.66], color: '#54556c', m: 'plastic' },
      { g: new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20), at: [0.55, 1.22, 0.15], color: '#f84bf7', m: 'plastic' },
      { g: rbox(0.3, 0.3, 0.3, 0.05), at: [-0.6, 1.25, 0.2], color: '#2ee6e6', m: 'plastic' },
    ], { at: [bx, 0, bz] });
    const btnB = glowSlot(1);
    secrets.bend = { x: bx, z: bz + 0.6, setLit(on) { if (on) glows.set(btnB, bx + 0.55, 1.45, bz + 0.15, '#ffdd17', 3, 1.2); else glows.set(btnB, bx + 0.55, 1.45, bz + 0.15, '#f84bf7', 1.0, 0.8); } };
    secrets.bend.setLit(false);
    colliders.push({ x: bx, z: bz, r: 1.0 }, { x: bx + 2, z: bz - 1.4, r: 2.0 });
    // the Icefall over the Glitch Cave: a frozen waterfall where the red clip's cable plugs in
    const cz0 = BOARD.z0 + 24;      // the back edge moved: keep the icefall at its edge
    const fx2 = riverX(-22.2 + cz0);
    const ip = [];
    for (let i = 0; i < 11; i++) { const xx = -2 + i * 0.4; const hh = 4.2 + Math.sin(i * 1.3) * 1.4; ip.push({ g: new THREE.CapsuleGeometry(0.32, hh, 4, 10), at: [fx2 + xx, hh / 2 + 0.3, -22.6 + cz0 + Math.sin(i * 2.1) * 0.25], color: '#bfe9ff', m: 'glossy' }); }
    ip.push({ g: rbox(4.6, 1.2, 1.4, 0.4), at: [fx2, 6.1, -22.8 + cz0], color: '#e9f7ff', m: 'snow' });
    ip.push({ g: new THREE.SphereGeometry(1.1, 16, 10, 0, Math.PI), at: [fx2, -0.1, -22.05 + cz0], s: [1.1, 1.4, 0.4], color: '#2a1440', m: 'plastic' });
    const icefall = toy(ip);
    icefall.traverse((c) => { if (c.material && c.material.isMeshStandardMaterial) { /* glassy */ } });
    secrets.cave = { x: fx2, z: -20.6 + cz0, zIn: -20.2 + cz0 };
    // hat rack (after 6 bells): a little candy coat stand with hats
    const rack = toy([
      { g: candy(0.08, 2.2, '#ffffff', '#2ab573', 4), at: [0, 1.1, 0], color: null, m: 'plastic' },
      { g: new THREE.CylinderGeometry(0.5, 0.6, 0.12, 16), at: [0, 0.06, 0], color: '#2ab573', m: 'plastic' },
      { g: new THREE.ConeGeometry(0.3, 0.6, 14), at: [0.35, 2.0, 0], rot: [0, 0, -0.6], color: '#ec1b31', m: 'plush' },
      { g: new THREE.ConeGeometry(0.28, 0.55, 14), at: [-0.35, 1.8, 0], rot: [0, 0, 0.6], color: '#f84bf7', m: 'plush' },
      { g: new THREE.SphereGeometry(0.14, 10, 8), at: [0, 2.3, 0], color: '#ffdd17', m: 'plastic' },
    ], { at: [...spread(-10.5, 8.5, 'plaza')].flatMap((v, k) => (k ? [0, v] : [v])) });
    rack.visible = false;
    secrets.rack = { x: rack.position.x, z: rack.position.z, obj: rack };
  }

  // ───────── ambient actors: elves (3), penguins (4), reindeer (3) ─────────
  const actors = {};
  {
    const elfG = buildToy([
      { g: new THREE.CapsuleGeometry(0.22, 0.3, 4, 10), at: [0, 0.4, 0], color: '#1f9e5a', m: 'plush' },
      { g: new THREE.SphereGeometry(0.2, 14, 10), at: [0, 0.82, 0], color: '#ffe2c4', m: 'plush' },
      { g: new THREE.ConeGeometry(0.2, 0.42, 12), at: [0, 1.12, -0.02], rot: [-0.3, 0, 0], color: '#ec1b31', m: 'plush' },
      { g: new THREE.SphereGeometry(0.07, 8, 6), at: [0, 1.3, -0.12], color: '#ffffff', m: 'plush' },
      { g: new THREE.SphereGeometry(0.035, 6, 5), at: [-0.07, 0.85, 0.18], color: '#1f1a2e', m: 'plush' }, { g: new THREE.SphereGeometry(0.035, 6, 5), at: [0.07, 0.85, 0.18], color: '#1f1a2e', m: 'plush' },
      { g: rbox(0.36, 0.3, 0.3, 0.05), at: [0, 0.55, 0.28], color: '#d9dce6', m: 'plush' },
    ], { M }).children[0].geometry;
    const penG = buildToy([
      { g: new THREE.SphereGeometry(0.4, 16, 12), at: [0, 0.5, 0], s: [1, 1.25, 0.9], color: '#1f1a2e', m: 'plush' },
      { g: new THREE.SphereGeometry(0.3, 14, 10), at: [0, 0.48, 0.13], s: [1, 1.25, 0.8], color: '#ffffff', m: 'plush' },
      { g: new THREE.SphereGeometry(0.26, 14, 10), at: [0, 1.0, 0], color: '#1f1a2e', m: 'plush' },
      { g: new THREE.ConeGeometry(0.06, 0.18, 8), at: [0, 0.98, 0.27], rot: [Math.PI / 2, 0, 0], color: '#ff8a1e', m: 'plush' },
      { g: new THREE.SphereGeometry(0.1, 8, 6), at: [-0.26, 1.02, 0], color: '#ec1b31', m: 'plush' }, { g: new THREE.SphereGeometry(0.1, 8, 6), at: [0.26, 1.02, 0], color: '#ec1b31', m: 'plush' },
      { g: new THREE.SphereGeometry(0.09, 8, 6), at: [-0.12, 0.06, 0.12], s: [1, 0.4, 1.4], color: '#ff8a1e', m: 'plush' }, { g: new THREE.SphereGeometry(0.09, 8, 6), at: [0.12, 0.06, 0.12], s: [1, 0.4, 1.4], color: '#ff8a1e', m: 'plush' },
      { g: new THREE.SphereGeometry(0.03, 6, 5), at: [-0.09, 1.07, 0.22], color: '#ffffff', m: 'plush' }, { g: new THREE.SphereGeometry(0.03, 6, 5), at: [0.09, 1.07, 0.22], color: '#ffffff', m: 'plush' },
    ], { M }).children[0].geometry;
    const deerG = buildToy([
      { g: new THREE.CapsuleGeometry(0.32, 0.8, 4, 12), at: [0, 1.0, 0], rot: [0, 0, Math.PI / 2], color: '#a8693a', m: 'plush' },
      { g: new THREE.CapsuleGeometry(0.13, 0.45, 4, 8), at: [0.55, 1.4, 0], rot: [0, 0, -0.6], color: '#a8693a', m: 'plush' },
      { g: new THREE.SphereGeometry(0.22, 12, 10), at: [0.8, 1.7, 0], s: [1.3, 1, 1], color: '#a8693a', m: 'plush' },
      { g: new THREE.SphereGeometry(0.08, 8, 6), at: [1.07, 1.68, 0], color: '#1f1a2e', m: 'plush' },
      ...[-0.4, 0.4].flatMap((lx) => [-0.16, 0.16].map((lz) => ({ g: new THREE.CylinderGeometry(0.06, 0.05, 0.75, 6), at: [lx, 0.38, lz], color: '#6b3d22', m: 'plush' }))),
      { g: new THREE.CylinderGeometry(0.03, 0.04, 0.5, 5), at: [0.75, 2.05, 0.12], rot: [0.4, 0, 0.2], color: '#e8d2a8', m: 'plush' }, { g: new THREE.CylinderGeometry(0.03, 0.04, 0.5, 5), at: [0.75, 2.05, -0.12], rot: [-0.4, 0, 0.2], color: '#e8d2a8', m: 'plush' },
      { g: new THREE.SphereGeometry(0.13, 8, 6), at: [-0.68, 1.2, 0], color: '#ffffff', m: 'plush' },
    ], { M }).children[0].geometry;
    disposables.push(elfG, penG, deerG);
    const nE = W.tier === 'low' ? 2 : 3, nP = W.tier === 'low' ? 2 : 4;
    const elves = new THREE.InstancedMesh(elfG, M.vc('plush'), nE);
    const pens = new THREE.InstancedMesh(penG, M.vc('plush'), nP);
    const deer = new THREE.InstancedMesh(deerG, M.vc('plush'), 3);
    for (const im of [elves, pens, deer]) { im.castShadow = true; im.frustumCulled = false; root.add(im); }
    const npZ = zoneD('north-pole-post')[1];
    const loops = [
      [[16, 15.6], [13, 14.5], [13, 10], [8.5, 10], [1.5, 10], [-12, 10], [-14.6, 4.8], [-12, 3.8], [-14.6, 4.8], [-12, 10], [1.5, 10], [8.5, 10], [13, 10], [13, 14.5]]
        .map(([x, z]) => (z > 14 ? [x * SPREAD, z + npZ - (z < 15 ? 1.2 : 0)] : spread(x, z, ''))),
      [[-18.5, 7.2], [-15.8, 9.5], [-15.8, 5], [-15.8, 9.5]].map(([x, z]) => spread(x, z, 'cocoa-count')),
      [[25, 1.2], [21, 2.8], [17.5, 3.4], [21, 2.8]].map(([x, z]) => spread(x, z, '')),
    ];
    const elf = loops.slice(0, nE).map((L, i) => ({ L, seg: 0, k: 0, x: L[0][0], z: L[0][1], wave: 0, waveCD: 0, ry: 0, hopT: i }));
    const pen = Array.from({ length: nP }, (_, i) => ({ ph: (i / nP) * TAU, trick: 0, x: 0, z: 0, ry: 0, follow: false }));
    const deers = [[31, -9], [22.5, -10], [33, 2]].map(([x, z]) => spread(x, z)).map(([dx, dz], i) => ({ x: dx, z: dz, hop: -1, t: i * 3 }));
    const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Ev = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(1, 1, 1);
    const noseB = glowSlot(1);
    actors.penguins = pen;
    actors.update = (dt, t, kip, s) => {
      elf.forEach((e, i) => {
        const a = e.L[e.seg], b = e.L[(e.seg + 1) % e.L.length];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const near = kip && Math.hypot(kip.x - e.x, kip.z - e.z) < 2.5;
        if (near && e.waveCD <= 0) { e.wave = 1.6; e.waveCD = 20; }
        e.waveCD -= dt;
        if (e.wave > 0) e.wave -= dt; else { e.k += (3 * dt) / L; if (e.k >= 1) { e.k = 0; e.seg = (e.seg + 1) % e.L.length; } }
        e.x = a[0] + (b[0] - a[0]) * e.k; e.z = a[1] + (b[1] - a[1]) * e.k;
        const ry = e.wave > 0 && kip ? Math.atan2(kip.x - e.x, kip.z - e.z) : Math.atan2(b[0] - a[0], b[1] - a[1]);
        e.ry += (ry - e.ry) * Math.min(1, dt * 8);
        const yy = surfaceAt(e.x, e.z).y + (reduced() ? 0 : Math.abs(Math.sin(t * 9 + i)) * 0.12) + (e.wave > 0 ? Math.abs(Math.sin(e.wave * 9)) * 0.2 : 0);
        Ev.set(0, e.ry, 0); Q.setFromEuler(Ev); Pv.set(e.x, yy, e.z); Sv.setScalar(1.15); m4.compose(Pv, Q, Sv); elves.setMatrixAt(i, m4);
      });
      elves.instanceMatrix.needsUpdate = true;
      pen.forEach((p, i) => {
        let px, pz, ry;
        if (p.follow && kip) {
          const dx = kip.x - p.x, dz = kip.z - p.z, d = Math.hypot(dx, dz);
          if (d > 1.8) { p.x += (dx / d) * Math.min(d - 1.8, 5 * dt); p.z += (dz / d) * Math.min(d - 1.8, 5 * dt); }
          px = p.x; pz = p.z; ry = Math.atan2(dx, dz);
        } else {
          p.ph += (2.5 / 3.6) * dt * (reduced() ? 0.5 : 1);
          const a = p.ph;
          px = RINK.x + Math.sin(a) * (RINK.rx - 1); pz = RINK.z + Math.sin(a * 2) * (RINK.rz - 1) * 0.9;
          const nx = RINK.x + Math.sin(a + 0.05) * (RINK.rx - 1), nz = RINK.z + Math.sin((a + 0.05) * 2) * (RINK.rz - 1) * 0.9;
          ry = Math.atan2(nx - px, nz - pz); p.x = px; p.z = pz;
        }
        p.trick -= dt; if (p.trick < -20 - i * 5) p.trick = 1.2;
        const spinA = p.trick > 0 && !reduced() ? (1.2 - p.trick) * TAU / 1.2 : 0;
        const yy = surfaceAt(px, pz).y;
        Ev.set(p.trick > 0 && i % 2 ? -1.2 : 0, ry + (i % 2 ? 0 : spinA), Math.sin(t * 6 + i) * 0.08); Q.setFromEuler(Ev); Pv.set(px, yy, pz); Sv.setScalar(1.1); m4.compose(Pv, Q, Sv); pens.setMatrixAt(i, m4);
      });
      pens.instanceMatrix.needsUpdate = true;
      deers.forEach((d, i) => {
        d.t += dt; if (d.t > 8) { d.t = 0; d.hop = 0; }
        let yy = surfaceAt(d.x, d.z).y; if (d.hop >= 0 && !reduced()) { d.hop += dt / 0.6; yy += Math.sin(Math.min(1, d.hop) * Math.PI) * 0.6; if (d.hop >= 1) d.hop = -1; }
        const ry = kip ? Math.atan2(-(kip.z - d.z), kip.x - d.x) : 0;
        Ev.set(0, ry * 0.5 + i, 0); Q.setFromEuler(Ev); Pv.set(d.x, yy, d.z); Sv.setScalar(1.15); m4.compose(Pv, Q, Sv); deer.setMatrixAt(i, m4);
        if (i === 0) { const ang = ry * 0.5 + i; glows.set(noseB, d.x + Math.cos(ang) * 1.24, yy + 1.95, d.z - Math.sin(ang) * 1.24, '#ff3b4f', 1.6, 0.4); }
      });
      deer.instanceMatrix.needsUpdate = true;
    };
    colliders.push(...deers.map((d) => ({ x: d.x, z: d.z, r: 0.8 })));
  }

  // ───────── collectibles: 24 Banana Bells (21 fixed + 3 from shooting stars), 8 gelt ─────────
  const BELL_SPOTS = [
    [-29, -16, 2.4], [-26.5, -19, 2.4], [-14, -19, 2.4], [-21, -11.5, 2.4], [-4, -15, 0], [-2.5, 5.5, 0], [5, -10, -0.3], [5, 15, -0.3],
    [5, -1, -0.3], [9.5, -8.5, 0], [15, 1.4, 0.3], [22, -11.5, 0], [31, -8, 0], [31, 6, 0], [23, 17, 0.2], [11, 15.6, 0.2],
    [-28, 17, 0.2], [-26, 11, 0], [-5.5, 11.2, 0], [-15, 5.6, 0], [-8.2, 6.6, 0.3],
  ];
  const GELT_SPOTS = [[11, -18.6, 1.2], [20, -18.6, 1.2], [9.5, -11.5, 0], [23, -12, 0], [24.5, 0.6, 0.3], [31.5, -6, 0], [8.5, 12.5, 0], [19.5, 17, 0.2]];
  // place the authored spots: on the hill / terrace / EARTH strip they keep to those, elsewhere they spread out
  const placeSpot = ([x, z, y]) => {
    if (y === 2.4) return [...spread(x, z, 'midnight-launch'), y];
    if (y === 1.2) return [...spread(x, z, 'terrace'), y];
    if (y === 0.2) return [Math.max(EARTH.x0 + 1.5, Math.min(EARTH.x1 - 1.5, x * SPREAD)), z + zoneD('north-pole-post')[1], y];
    return [...spread(x, z), y];
  };
  BELL_SPOTS.splice(0, BELL_SPOTS.length, ...BELL_SPOTS.map(placeSpot));
  GELT_SPOTS.splice(0, GELT_SPOTS.length, ...GELT_SPOTS.map(placeSpot));
  const collect = {};
  {
    // a banana curled into a bell: bell body (banana yellow) + a curled banana handle on top + a clapper
    const bg = buildToy([
      { g: lathe(bellProfile(0.32, 0.5), 20), at: [0, 0, 0], color: '#ffdd17', m: 'glossy' },
      { g: taperTube(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.18, 0.48, 0), new THREE.Vector3(-0.05, 0.72, 0), new THREE.Vector3(0.15, 0.7, 0), new THREE.Vector3(0.2, 0.55, 0)]), 10, 6, (t) => 0.03 + Math.sin(t * Math.PI) * 0.05), color: '#ffdd17', m: 'glossy' },
      { g: new THREE.SphereGeometry(0.04, 6, 5), at: [0.2, 0.55, 0], color: '#6b4a1a', m: 'glossy' },
      { g: new THREE.SphereGeometry(0.08, 8, 6), at: [0, -0.04, 0], color: '#e0a800', m: 'glossy' },
    ], { M }).children[0].geometry;
    const bells = new THREE.InstancedMesh(bg, M.vc('glossy'), 24);
    bells.castShadow = true; bells.frustumCulled = false; root.add(bells); disposables.push(bg);
    const gg = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 24);
    paint(gg, (px, py) => (Math.abs(py) > 0.03 ? '#2ea8ff' : '#d9dde6'));
    const gelt = new THREE.InstancedMesh(gg, M.own(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.25 })), 8);
    gelt.castShadow = true; gelt.frustumCulled = false; root.add(gelt); disposables.push(gg);
    const bellGlow = glowSlot(24);
    collect.bells = BELL_SPOTS.map(([bx, bz, by], i) => ({ i, x: bx, z: bz, y: by + 1.0, got: false })).concat([0, 1, 2].map((k) => ({ i: 21 + k, x: 0, z: 0, y: -50, got: false, sky: true, dropped: false })));
    collect.gelt = GELT_SPOTS.map(([gx, gz, gy], i) => ({ i, x: gx, z: gz, y: gy + 0.8, got: false }));
    const m4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Ev = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
    collect.update = (dt, t, kip) => {
      collect.bells.forEach((b, i) => {
        const show = !b.got && (!b.sky || b.dropped);
        let yy = b.y; if (b.fall != null) { b.fall = Math.min(1, b.fall + dt / 1.2); yy = b.y + (1 - ease(b.fall)) * 14; }
        Ev.set(0, t * TAU * 0.5 + i, Math.sin(t * 2 + i) * 0.12); Q.setFromEuler(Ev); Pv.set(b.x, yy + (reduced() ? 0 : Math.sin(t * 2.2 + i) * 0.1), b.z); Sv.setScalar(show ? 1.35 : 0.0001); m4.compose(Pv, Q, Sv); bells.setMatrixAt(i, m4);
        const near = show && kip && Math.hypot(kip.x - b.x, kip.z - b.z) < 10;
        if (near) glows.set(bellGlow + i, b.x, yy - 0.75, b.z, '#ffffff', 0.9, 1.6); else glows.hide(bellGlow + i);
      });
      bells.instanceMatrix.needsUpdate = true;
      collect.gelt.forEach((g2, i) => { Ev.set(Math.PI / 2, 0, t * 2 + i); Q.setFromEuler(Ev); Pv.set(g2.x, g2.y + (reduced() ? 0 : Math.sin(t * 2 + i) * 0.08), g2.z); Sv.setScalar(g2.got ? 0.0001 : 1); m4.compose(Pv, Q, Sv); gelt.setMatrixAt(i, m4); });
      gelt.instanceMatrix.needsUpdate = true;
    };
  }

  return {
    group: root, LM, plaza, train, lamps, terrace, secrets, actors, collect, colliders, occluders,
    dispose() { for (const d of disposables) { try { d.dispose(); } catch (_) { /* gone */ } } },
  };
}

function starGeo(r, depth) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y); }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: r * 0.08, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function mergeTwo(a, b) {
  const A = a.index ? a.toNonIndexed() : a, B = b.index ? b.toNonIndexed() : b;
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) { const arr = new Float32Array(A.attributes[k].array.length + B.attributes[k].array.length); arr.set(A.attributes[k].array); arr.set(B.attributes[k].array, A.attributes[k].array.length); g.setAttribute(k, new THREE.BufferAttribute(arr, 3)); }
  return g;
}
function arrowCardTexture(doc) {
  const c = doc.createElement('canvas'); c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(4, 4, 120, 152, 16); g.fill();
  g.fillStyle = '#1f1a2e'; g.beginPath(); g.moveTo(64, 30); g.lineTo(104, 76); g.lineTo(78, 76); g.lineTo(78, 128); g.lineTo(50, 128); g.lineTo(50, 76); g.lineTo(24, 76); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
