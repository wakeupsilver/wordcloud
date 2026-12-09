// MAKEY HOLIDAY — play/games/holiday-world-kip.js
// Kip the Keycap (WORLD-DESIGN §5.1): a chunky white keycap with a banana riding on top, big friendly eyes, red legs,
// white sneakers, a red striped scarf and a red alligator-clip tail cable (verlet rope). Glossy clearcoat plastic.
// The controller (holiday-world.js) drives { x, y, z, yaw } and the pose knobs; this file animates the parts.

import { THREE, buildToy } from './holiday-world-render.js';
import { rbox, taperTube, clipParts } from './holiday-world-map.js';

const TAU = Math.PI * 2;
function paint(g, fn) {
  const P = g.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { c.set(fn(P.getX(i), P.getY(i), P.getZ(i))); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function taper(g, k) {
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y; const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - y0) / (y1 - y0 || 1), s = 1 + (k - 1) * t; P.setX(i, P.getX(i) * s); P.setZ(i, P.getZ(i) * s); }
  g.computeVertexNormals(); return g;
}

export function buildKip(M, scene, o = {}) {
  const root = new THREE.Group(); root.name = 'kip';
  const body = new THREE.Group(); root.add(body);                 // squash / lean pivot at the feet
  const disposables = [];
  // ── keycap body (tapered rounded box, dished top, metallic graded sides) ──
  const capG = taper(rbox(1.1, 0.8, 1.1, 0.14, 4), 0.8);
  { const P = capG.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.36) { const r = Math.hypot(P.getX(i), P.getZ(i)); P.setY(i, y - 0.05 * Math.max(0, 1 - r / 0.42)); } } capG.computeVertexNormals(); }
  paint(capG, (x, y) => (y > 0.34 ? '#f4f6fb' : new THREE.Color('#8f97ad').lerp(new THREE.Color('#c3c9d8'), Math.max(0, Math.min(1, (y + 0.4) / 0.74))).getHexString().replace(/^/, '#')));
  const capM = M.own(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: new THREE.Color('#141a30'), emissiveIntensity: 0.6 }));
  const cap = new THREE.Mesh(capG, capM); cap.position.y = 0.82; cap.castShadow = true; body.add(cap); disposables.push(capG);
  // ── face: eyes (blink by scaling the eye group), sparkles, cheeks, a little smile ──
  const eyes = buildToy([
    { g: new THREE.SphereGeometry(0.1, 14, 10), at: [-0.17, 0, 0], s: [0.65, 1, 0.4], color: '#1f1a2e', m: 'glossy' },
    { g: new THREE.SphereGeometry(0.1, 14, 10), at: [0.17, 0, 0], s: [0.65, 1, 0.4], color: '#1f1a2e', m: 'glossy' },
    { g: new THREE.SphereGeometry(0.028, 8, 6), at: [-0.15, 0.04, 0.035], color: '#ffffff', e: 1.6 },
    { g: new THREE.SphereGeometry(0.028, 8, 6), at: [0.19, 0.04, 0.035], color: '#ffffff', e: 1.6 },
  ], { M, cast: false });
  eyes.position.set(0, 0.9, 0.5); body.add(eyes);
  const smile = new THREE.TorusGeometry(0.07, 0.016, 6, 14, Math.PI); smile.rotateZ(Math.PI);
  buildToy([
    { g: new THREE.CircleGeometry(0.07, 14), at: [-0.3, 0.76, 0.5], rot: [-0.2, -0.12, 0], color: '#ff8fb1', m: 'plush' },
    { g: new THREE.CircleGeometry(0.07, 14), at: [0.3, 0.76, 0.5], rot: [-0.2, 0.12, 0], color: '#ff8fb1', m: 'plush' },
    { g: smile, at: [0, 0.77, 0.505], rot: [-0.2, 0, 0], color: '#1f1a2e', m: 'glossy' },
  ], { M, parent: body, cast: false });
  // ── banana on the top face (wobbles) ──
  const bp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; bp.push(new THREE.Vector3((t - 0.5) * 0.75, Math.sin(t * Math.PI) * 0.1, Math.sin(t * Math.PI) * -0.16)); }
  const banana = buildToy([
    { g: taperTube(new THREE.CatmullRomCurve3(bp), 18, 10, (t) => 0.035 + Math.sin(t * Math.PI) * 0.1), color: '#ffdd17', m: 'glossy' },
    { g: new THREE.SphereGeometry(0.04, 8, 6), at: [0.375, 0, 0], color: '#6b4a1a', m: 'glossy' },
    { g: new THREE.CylinderGeometry(0.025, 0.035, 0.1, 6), at: [-0.39, 0.03, 0], rot: [0, 0, 1.0], color: '#6b4a1a', m: 'glossy' },
  ], { M }); banana.position.set(0, 1.28, 0.02); banana.rotation.y = 0.35; body.add(banana);
  // ── hats (unlocked by bells): santa, antlers, party, pink keycap ──
  const hats = {};
  hats.santa = buildToy([
    { g: new THREE.ConeGeometry(0.3, 0.6, 18), at: [0, 0.3, 0], rot: [-0.35, 0, 0], color: '#ec1b31', m: 'plush' },
    { g: new THREE.TorusGeometry(0.3, 0.08, 8, 18), rot: [Math.PI / 2, 0, 0], color: '#ffffff', m: 'plush' },
    { g: new THREE.SphereGeometry(0.09, 10, 8), at: [0, 0.55, -0.2], color: '#ffffff', m: 'plush' },
  ], { M });
  hats.antlers = buildToy([0, 1].flatMap((s) => { const sd = s ? 1 : -1; return [
    { g: new THREE.CylinderGeometry(0.035, 0.045, 0.45, 6), at: [sd * 0.25, 0.2, 0], rot: [0, 0, -sd * 0.4], color: '#a8693a', m: 'plush' },
    { g: new THREE.CylinderGeometry(0.03, 0.035, 0.22, 6), at: [sd * 0.38, 0.33, 0], rot: [0, 0, -sd * 1.2], color: '#a8693a', m: 'plush' },
  ]; }), { M });
  hats.party = buildToy([
    { g: paint(new THREE.ConeGeometry(0.22, 0.55, 16, 6), (x, y) => (Math.floor((y + 0.3) * 9) % 2 ? '#2ea8ff' : '#ffdd17')), at: [0.1, 0.28, 0], rot: [0, 0, -0.3], color: null, m: 'plastic' },
    { g: new THREE.SphereGeometry(0.07, 8, 6), at: [0.22, 0.56, 0], color: '#ec1b31', m: 'plush' },
  ], { M });
  hats.pink = buildToy([
    { g: taper(rbox(0.45, 0.28, 0.45, 0.06), 0.75), at: [0, 0.16, 0], color: '#f84bf7', m: 'plastic' },
    { g: rbox(0.2, 0.06, 0.2, 0.02), at: [0, 0.33, 0], color: '#ffffff', m: 'plastic' },
  ], { M });
  const hatHolder = new THREE.Group(); hatHolder.position.set(-0.05, 1.32, -0.12); body.add(hatHolder);
  for (const h of Object.values(hats)) { h.visible = false; hatHolder.add(h); }
  // ── legs + sneakers (one toy per leg, pivot at the hip) ──
  const legs = [-1, 1].map((sd) => {
    const g = buildToy([
      { g: new THREE.CapsuleGeometry(0.11, 0.2, 4, 10), at: [0, -0.2, 0], color: '#ec1b31', m: 'plush' },
      { g: new THREE.TorusGeometry(0.11, 0.015, 4, 12), at: [0, -0.12, 0], rot: [Math.PI / 2, 0, 0], color: '#ffffff', m: 'plush' },
      { g: rbox(0.24, 0.12, 0.32, 0.05), at: [0, -0.38, 0.05], color: '#ffffff', m: 'plastic' },
      { g: rbox(0.25, 0.04, 0.33, 0.02), at: [0, -0.44, 0.05], color: '#1f1a2e', m: 'plastic' },
    ], { M });
    g.position.set(sd * 0.22, 0.46, 0); body.add(g);
    return g;
  });
  // ── scarf (collar ring + two fluttering tails) ──
  const ringG = paint(new THREE.TorusGeometry(0.56, 0.085, 10, 36), (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 14) % 2 ? '#ffffff' : '#ec1b31'));
  const scarf = buildToy([{ g: ringG, at: [0, 0.48, 0], rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.7], color: null, m: 'plush' }], { M });
  body.add(scarf);
  const tailMk = () => { const g = buildToy([{ g: paint(rbox(0.16, 0.5, 0.05, 0.03, 2), (x, y) => (Math.floor((y + 0.3) * 8) % 2 ? '#ffffff' : '#ec1b31')), at: [0, -0.25, 0], color: null, m: 'plush' }], { M }); g.position.set(0.18, 0.5, -0.5); body.add(g); return g; };
  const sTails = [tailMk(), tailMk()]; sTails[1].position.x = 0.32;
  // ── the tail cable (verlet rope, 12 points) + clip ──
  const NP = 12, SEG = 2.2 / (NP - 1), RAD = 6;
  const rope = Array.from({ length: NP }, () => ({ p: new THREE.Vector3(), o: new THREE.Vector3() }));
  const tubeG = new THREE.BufferGeometry();
  const tpos = new Float32Array(NP * RAD * 3);
  const idx = []; for (let i = 0; i < NP - 1; i++) for (let k = 0; k < RAD; k++) { const a = i * RAD + k, b = i * RAD + ((k + 1) % RAD), c2 = (i + 1) * RAD + k, d = (i + 1) * RAD + ((k + 1) % RAD); idx.push(a, c2, b, b, c2, d); }
  tubeG.setIndex(idx); tubeG.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
  const tube = new THREE.Mesh(tubeG, M.std('#ec1b31', { roughness: 0.4 })); tube.castShadow = true; tube.frustumCulled = false; scene.add(tube); disposables.push(tubeG);
  const clipP = []; clipParts(clipP, [0, 0, 0], [0, 0, 0], 1.8, '#ec1b31');   // big enough to read as an alligator clip at play distance
  const clip = buildToy(clipP, { M }); clip.rotation.order = 'YZX'; scene.add(clip);
  // the white "you" ring under him
  const ringM = M.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  const youRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.95, 40).rotateX(-Math.PI / 2), ringM); youRing.renderOrder = 2; scene.add(youRing); disposables.push(youRing.geometry);
  scene.add(root);

  const st = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, run: false, air: 0, squash: 1, lean: 0, eyeX: 0, blinkT: 3, scale: 1, clipped: false, tailTo: null, hidden: false };
  let stepPh = 0, bananaV = 0, bananaA = 0, scarfA = [0, 0], scarfV = [0, 0], prevYaw = 0;
  const anchor = new THREE.Vector3(), tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), nrm = new THREE.Vector3(), dir = new THREE.Vector3();
  function resetRope() { anchorWorld(anchor); rope.forEach((r, i) => { r.p.set(anchor.x - Math.sin(st.yaw) * SEG * i, Math.max(0.05, anchor.y - i * 0.05), anchor.z - Math.cos(st.yaw) * SEG * i); r.o.copy(r.p); }); }
  function anchorWorld(out) { return out.set(0, 0.5 * st.scale, -0.5 * st.scale).applyAxisAngle(up, st.yaw).add(tmp.set(st.x, st.y, st.z)); }

  const api = {
    /** Kip's own scene objects (body, tail cable, clip): for cover-image renders. */
    get parts() { return [root, tube, clip]; },
    root, body, st, hats,
    setHat(name) { for (const [k, h] of Object.entries(hats)) h.visible = k === name || (name === 'antlers+party' && (k === 'antlers' || k === 'party')); },
    resetRope,
    /** dt game s; groundAt(x, z) → y for the rope */
    update(dt, t, groundAt, reduced) {
      const s = st.scale;
      root.position.set(st.x, st.y, st.z); root.rotation.y = st.yaw; root.scale.setScalar(s); root.visible = !st.hidden;
      // step bob + leg swing
      const sp = st.speed;
      const moving = sp > 0.6 && st.air <= 0;
      const per = st.run ? 0.2 : 0.26;
      if (moving) stepPh += dt / per; else stepPh = Math.round(stepPh * 2) / 2 + (stepPh % 0.5) * Math.exp(-dt * 10);
      const bob = moving ? Math.abs(Math.sin(stepPh * Math.PI)) * 0.12 * (reduced ? 0.5 : 1) : 0;
      body.position.y = bob;
      const swing = moving ? Math.sin(stepPh * Math.PI) * 0.6 : 0;
      legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
      const sq = st.squash; body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      st.squash += (1 - st.squash) * Math.min(1, dt * 12);
      const leanT = Math.min(1, sp / 10) * (st.run ? 0.24 : 0.14);
      st.lean += (leanT - st.lean) * Math.min(1, dt * 8);
      body.rotation.x = st.lean;
      // banana wobble (spring)
      const dYaw = ((st.yaw - prevYaw + Math.PI * 3) % TAU) - Math.PI; prevYaw = st.yaw;
      bananaV += (-bananaA * 90 - bananaV * 8) * dt - dYaw * 6 - (moving ? Math.cos(stepPh * Math.PI) * dt * 6 : 0);
      bananaA += bananaV * dt; bananaA = Math.max(-0.5, Math.min(0.5, bananaA));
      banana.rotation.z = bananaA; banana.rotation.x = bananaA * 0.3;
      // scarf tails flutter (fly flat when running)
      for (let i = 0; i < 2; i++) {
        const target = -(Math.min(1, sp / 12) * (st.run ? 1.35 : 0.8)) - (o.windK ? o.windK() * 0.6 : 0);
        scarfV[i] += ((target - scarfA[i]) * 60 - scarfV[i] * 7) * dt + (reduced ? 0 : Math.sin(t * 9 + i * 2) * sp * 0.04);
        scarfA[i] += scarfV[i] * dt;
        sTails[i].rotation.x = scarfA[i]; sTails[i].rotation.z = (i ? 0.15 : -0.15) + Math.sin(t * 6 + i) * 0.05 * Math.min(1, sp / 6);
      }
      // eyes: blink every 3-5 s; look left/right when idle-looking
      st.blinkT -= dt;
      const blink = st.blinkT < 0.12 ? 0.12 : 1; if (st.blinkT < 0) st.blinkT = 3 + Math.random() * 2;
      eyes.scale.set(1, blink, 1); eyes.position.x = st.eyeX * 0.06;
      // the tail cable (verlet)
      anchorWorld(anchor);
      rope[0].p.copy(anchor); rope[0].o.copy(anchor);
      const pinEnd = st.tailTo;
      for (let i = 1; i < NP; i++) {
        const r = rope[i];
        tmp.copy(r.p).sub(r.o).multiplyScalar(0.9);
        r.o.copy(r.p); r.p.add(tmp); r.p.y -= 9.8 * dt * dt * 3;
        const gy = groundAt(r.p.x, r.p.z) + 0.05;
        if (r.p.y < gy) { r.p.y = gy; r.o.x += (r.p.x - r.o.x) * 0.4; r.o.z += (r.p.z - r.o.z) * 0.4; }
      }
      if (pinEnd) rope[NP - 1].p.copy(pinEnd);
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < NP - 1; i++) {
          const a = rope[i].p, b = rope[i + 1].p;
          tmp.copy(b).sub(a); const d = tmp.length() || 1e-4; const diff = (d - SEG * s) / d;
          if (i === 0) b.addScaledVector(tmp, -diff);
          else if (i === NP - 2 && pinEnd) a.addScaledVector(tmp, diff);
          else { a.addScaledVector(tmp, diff * 0.5); b.addScaledVector(tmp, -diff * 0.5); }
        }
        rope[0].p.copy(anchor); if (pinEnd) rope[NP - 1].p.copy(pinEnd);
      }
      // tube mesh
      const R = 0.05 * s;
      for (let i = 0; i < NP; i++) {
        const a = rope[Math.max(0, i - 1)].p, b = rope[Math.min(NP - 1, i + 1)].p;
        dir.copy(b).sub(a).normalize();
        side.copy(dir).cross(up); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
        nrm.copy(side).cross(dir).normalize();
        for (let k = 0; k < RAD; k++) {
          const ang = (k / RAD) * TAU, c = Math.cos(ang) * R, sn = Math.sin(ang) * R, j = (i * RAD + k) * 3;
          tpos[j] = rope[i].p.x + side.x * c + nrm.x * sn; tpos[j + 1] = rope[i].p.y + side.y * c + nrm.y * sn; tpos[j + 2] = rope[i].p.z + side.z * c + nrm.z * sn;
        }
      }
      tubeG.attributes.position.needsUpdate = true; tubeG.computeVertexNormals(); tubeG.computeBoundingSphere();
      tube.visible = !st.hidden;
      const e = rope[NP - 1].p, e0 = rope[NP - 2].p;
      clip.position.copy(e); if (!pinEnd) clip.position.y += 0.12 * s; clip.visible = !st.hidden;   // lying free: sit on the snow, not in it
      dir.copy(e).sub(e0);
      clip.rotation.set(0, Math.atan2(-dir.z, dir.x) + Math.PI, Math.atan2(-dir.y, Math.hypot(dir.x, dir.z)) * (pinEnd ? 1 : 1));
      clip.scale.setScalar(s);
      youRing.position.set(st.x, groundAt(st.x, st.z) + 0.03, st.z); youRing.scale.setScalar(s);
      ringM.opacity = st.hidden ? 0 : st.clipped ? 0.1 : 0.3;
    },
    get tailEnd() { return rope[NP - 1].p; },
    dispose() { for (const d of disposables) { try { d.dispose(); } catch (_) { /* gone */ } } tube.removeFromParent(); clip.removeFromParent(); youRing.removeFromParent(); root.removeFromParent(); },
  };
  return api;
}
