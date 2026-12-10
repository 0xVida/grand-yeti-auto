// Hands and guns: finger curl for every yeti, plus a two-bone arm solver that puts both hands on the weapon.
// Works on the skeleton only (no extra meshes), so it costs phones nothing to draw.

const Hands = (() => {
  // Points on each gun in its own space: f = forward along the barrel, u = up. Metres.
  // grip = middle of the handle, fore = where the left hand supports it, mag = bottom of the magazine,
  // rack = slide or bolt, lean = how far the handle tips back, out = which way the left hand comes in.
  const GUNS = {
    pistol:  { grip: [-0.088, -0.022], lean: 0.24, side: 0.047, fore: [-0.066, -0.040], mag: [-0.100, -0.090], rack: [-0.080, 0.085], cup: true },
    smg:     { grip: [-0.158, -0.012], lean: 0.42, side: 0.046, fore: [0.085, 0.062], mag: [0.010, -0.140], rack: [-0.030, 0.150] },
    shotgun: { grip: [-0.178, 0.004], lean: 0.95, side: 0.044, fore: [0.140, -0.004], mag: [-0.020, -0.005], rack: [0.085, -0.004] },
    rifle:   { grip: [-0.303, -0.040], lean: 0.34, side: 0.046, fore: [0.070, 0.034], mag: [-0.095, -0.135], rack: [-0.120, 0.130] },
    box:     { grip: [0, -0.03], lean: 0.25, side: 0.047, fore: [0.02, -0.05], mag: [0, -0.09], rack: [0, 0.05], cup: true }
  };

  // Where the grip hand holds the gun, on a yeti facing +Z with +X on his left. Heights scale with the body.
  const STANCE = {
    pistol:  { chest: -0.10, at: [-0.035, 1.425, 0.470] },
    smg:     { chest: -0.34, at: [-0.100, 1.335, 0.300] },
    shotgun: { chest: -0.42, at: [-0.125, 1.385, 0.225] },
    rifle:   { chest: -0.40, at: [-0.120, 1.335, 0.185] }
  };
  const CARRY = { at: [-0.150, 1.045, 0.215], yaw: 0.78, pitch: -0.24 };

  const V = () => new THREE.Vector3();
  const Q = () => new THREE.Quaternion();
  const vS = V(), vE = V(), vW = V(), vDir = V(), vPole = V(), vU = V(), vF = V(), vN = V(), vA = V(), vB = V();
  const gunPos = V(), handPos = V(), forePos = V(), tmp = V();
  const gunQ = Q(), handQ = Q(), qA = Q(), qB = Q(), qSh = Q(), qEl = Q(), qLocal = Q();
  const chestM = new THREE.Matrix4(), mA = new THREE.Matrix4(), chestInv = Q(), chestQ = Q(), chestP = V(), one = V();
  const eul = new THREE.Euler();

  const basis = (dir, axis, out) => {
    vA.copy(axis).addScaledVector(dir, -axis.dot(dir)).normalize();
    vB.crossVectors(vA, dir);
    mA.makeBasis(vA, dir, vB);
    // makeBasis wants X, Y, Z right-handed: axis, dir, axis x dir
    return out.setFromRotationMatrix(mA);
  };

  // Chest transform in body space, without touching world matrices.
  const readChest = (b) => {
    chestM.identity();
    for (const k of ['root', 'hips', 'spine', 'chest']) {
      const bone = b[k];
      mA.compose(bone.position, bone.quaternion, bone.scale);
      chestM.multiply(mA);
    }
    chestM.decompose(chestP, chestQ, one);
    chestInv.copy(chestQ).invert();
  };

  // Bends shoulder and elbow so the wrist lands on `target` (body space) with rotation `rot`.
  const reach = (b, side, target, rot, poleX, poleY, poleZ, weight) => {
    const sh = b['shoulder' + side], el = b['elbow' + side], wr = b['wrist' + side];
    const upper = el.position.length(), lower = wr.position.length();
    vS.copy(sh.position).applyMatrix4(chestM);
    vDir.subVectors(target, vS);
    const dist = U.clamp(vDir.length(), Math.abs(upper - lower) + 0.02, (upper + lower) * 0.996);
    vDir.normalize();
    const along = (upper * upper - lower * lower + dist * dist) / (2 * dist);
    const off = Math.sqrt(Math.max(0, upper * upper - along * along));
    vPole.set(poleX, poleY, poleZ);
    vPole.addScaledVector(vDir, -vPole.dot(vDir)).normalize();
    vE.copy(vS).addScaledVector(vDir, along).addScaledVector(vPole, off);
    vW.copy(vS).addScaledVector(vDir, dist);
    vU.subVectors(vE, vS).normalize();
    vF.subVectors(vW, vE).normalize();
    vN.crossVectors(vU, vF);
    if (vN.lengthSq() < 1e-6) vN.crossVectors(vU, vPole).negate();
    vN.normalize().negate();

    basis(tmp.copy(el.position).normalize(), one.set(1, 0, 0), qB).invert();
    basis(vU, vN, qSh).multiply(qB);
    basis(tmp.copy(wr.position).normalize(), one.set(1, 0, 0), qB).invert();
    basis(vF, vN, qEl).multiply(qB);

    qLocal.copy(chestInv).multiply(qSh);
    sh.quaternion.slerp(qLocal, weight);
    qLocal.copy(qSh).invert().multiply(qEl);
    el.quaternion.slerp(qLocal, weight);
    qLocal.copy(qEl).invert().multiply(rot);
    wr.quaternion.slerp(qLocal, weight);
  };

  // curl: 0 open .. 1 closed. trigger: same for the index finger. thumb: 0 out .. 1 wrapped over.
  const curl = (b, side, amount, trigger, thumb) => {
    if (!b['fingers' + side]) return;
    const s = side === 'L' ? -1 : 1;
    b['fingers' + side].rotation.set(0, 0, s * amount * 1.02);
    b['knuckle' + side].rotation.set(0, 0, s * amount * 1.42);
    b['trigger' + side].rotation.set(0, 0, s * trigger * 1.02);
    b['tip' + side].rotation.set(0, 0, s * trigger * 1.42);
    b['thumb' + side].rotation.set(thumb * 0.62, 0, s * thumb * 0.50);
  };

  // Seats a gun in the right palm: handle across the palm, barrel out past the knuckles.
  const seat = (mount, key, H = 1) => {
    const g = GUNS[key] || GUNS.box;
    const a = Math.PI / 2 - g.lean;
    mount.rotation.set(a, 0, 0);
    // Handle middle goes to the palm point below; undo the gun's own offset after the turn.
    tmp.set(0, g.grip[1], g.grip[0]).applyEuler(mount.rotation);
    mount.position.set(g.side, -0.088 * H, -0.006).sub(tmp);
    mount.userData.gunKey = key;
  };

  const gunPoint = (g, pt, x = 0) => tmp.set(x, pt[1] - g.grip[1], pt[0] - g.grip[0]).applyQuaternion(gunQ).add(gunPos);

  const smooth = (x) => { const c = U.clamp(x, 0, 1); return c * c * (3 - 2 * c); };

  // Left hand rotation from "palm faces" and "fingers point" directions given in gun space.
  const leftRot = (palm, fingers, out) => {
    vA.copy(palm).negate();
    vB.copy(fingers).negate();
    vB.addScaledVector(vA, -vA.dot(vB)).normalize();
    vN.crossVectors(vA, vB);
    mA.makeBasis(vA, vB, vN);
    return out.setFromRotationMatrix(mA).premultiply(gunQ);
  };
  const UNDER = { palm: new THREE.Vector3(-0.30, 0.95, 0).normalize(), fingers: new THREE.Vector3(-0.80, 0, 0.60).normalize(), hold: [-0.034, -0.066, 0.004] };
  const CUP = { palm: new THREE.Vector3(-0.90, 0.05, -0.42).normalize(), fingers: new THREE.Vector3(-0.42, -0.10, 0.90).normalize(), hold: [-0.034, -0.052, 0.004] };

  const holdLong = (rig, s, key, g) => {
    const b = rig.b, H = rig.bodyH || 1, aim = rig.aim;
    const st = STANCE[key] || STANCE.smg;
    const reloading = s.reloadT > 0;
    const isPistol = key === 'pistol';
    const ready = reloading ? 1 : isPistol ? aim : 1;
    if (ready < 0.02) { rig.gripL = 0; return 0; }

    const aimW = reloading ? 0 : smooth(aim);
    if (!reloading && aimW > 0.01) {
      b.chest.rotation.y = U.lerp(b.chest.rotation.y, st.chest, aimW);
      b.head.rotation.y = U.lerp(b.head.rotation.y, -st.chest * 0.92, aimW);
      b.head.rotation.x = U.lerp(b.head.rotation.x, -(s.aimPitch || 0) * 0.55, aimW);
      if (!isPistol) b.head.rotation.z = U.lerp(b.head.rotation.z, -0.10, aimW);
    }
    readChest(b);

    const kick = (s.recoil || 0);
    const pitch = (s.aimPitch || 0) + kick * (key === 'shotgun' ? 0.20 : isPistol ? 0.24 : 0.07);

    // Carry pose rides on the chest; aim pose is fixed to where he is looking.
    vA.set(CARRY.at[0], CARRY.at[1] * H, CARRY.at[2]).sub(tmp.set(0, 1.25 * H, 0)).applyMatrix4(chestM);
    qA.copy(chestQ).multiply(qB.setFromEuler(eul.set(-CARRY.pitch, CARRY.yaw, 0, 'YXZ')));
    // Aim pivots around the shoulders, so looking up or down swings the whole weapon.
    vB.set(st.at[0], (st.at[1] - 1.38) * H, st.at[2] - kick * (key === 'shotgun' ? 0.07 : 0.035)).applyEuler(eul.set(-pitch, 0, 0, 'XYZ'));
    vB.y += 1.38 * H + (chestP.y - 1.25 * H);
    vB.z += chestP.z;
    qB.setFromEuler(eul.set(-pitch, 0, 0, 'XYZ'));

    let leftW = ready, leftCurl = isPistol ? 0.70 : 1.0;
    if (reloading) {
      // 1 tip the gun, 2 fresh magazine from the hip, 3 push it home, 4 rack, 5 back to grip.
      const p = U.clamp(1 - s.reloadT / 1.05, 0, 1);
      const cant = p < 0.18 ? smooth(p / 0.18) : p > 0.82 ? 1 - smooth((p - 0.82) / 0.18) : 1;
      const slap = p > 0.50 && p < 0.60 ? Math.sin((p - 0.50) / 0.10 * Math.PI) : 0;
      const pull = p > 0.68 && p < 0.80 ? Math.sin((p - 0.68) / 0.12 * Math.PI) : 0;
      gunPos.set(-0.095, 1.225 * H + slap * 0.022, 0.330 - pull * 0.02);
      gunQ.setFromEuler(eul.set(-0.42, 0.42, 0.34, 'YXZ'));
      const home = isPistol ? vB : vB.lerpVectors(vA, vB, smooth(aim));
      const homeQ = isPistol ? qB : qA.slerp(qB, smooth(aim));
      gunPos.lerp(home, 1 - cant);
      gunQ.slerp(homeQ, 1 - cant);
      const fore = vS.copy(gunPoint(g, g.fore)).clone();
      const mag = vS.copy(gunPoint(g, g.mag)).clone();
      const rack = vS.copy(gunPoint(g, [g.rack[0] - pull * 0.06, g.rack[1]])).clone();
      const hip = new THREE.Vector3(0.20, 0.93 * H, 0.13);
      forePos.copy(fore);
      if (p < 0.24) { forePos.lerpVectors(fore, hip, smooth(p / 0.24)); leftCurl = 0.35; }
      else if (p < 0.52) { forePos.lerpVectors(hip, mag, smooth((p - 0.24) / 0.28)); leftCurl = 0.72; }
      else if (p < 0.68) { forePos.lerpVectors(mag, rack, smooth((p - 0.56) / 0.12)); leftCurl = 0.45; }
      else if (p < 0.82) { forePos.copy(rack); leftCurl = 0.8; }
      else forePos.lerpVectors(rack, fore, smooth((p - 0.82) / 0.18));
    } else if (isPistol) {
      gunPos.copy(vB); gunQ.copy(qB);
    } else {
      gunPos.lerpVectors(vA, vB, aimW);
      gunQ.copy(qA).slerp(qB, aimW);
    }

    const rightW = reloading ? 1 : isPistol ? smooth(aim) : 1;
    // Right wrist = grip point minus the seated offset, turned back by the handle lean.
    handQ.copy(gunQ).multiply(qLocal.setFromEuler(eul.set(Math.PI / 2 - g.lean, 0, 0, 'XYZ')).invert());
    handPos.set(g.side, -0.088 * H, -0.006).applyQuaternion(handQ).negate().add(gunPos);
    const elbowOut = isPistol ? -0.35 : -0.62;
    reach(b, 'R', handPos, handQ, elbowOut, -1, -0.25, rightW);

    const way = g.cup ? CUP : UNDER;
    if (!reloading) forePos.copy(gunPoint(g, g.fore, g.cup ? 0.040 : 0));
    leftRot(way.palm, way.fingers, handQ);
    handPos.set(way.hold[0], way.hold[1] * H, way.hold[2]).applyQuaternion(handQ).negate().add(forePos);
    reach(b, 'L', handPos, handQ, 0.45, -1, -0.10, isPistol && !reloading ? smooth(aim) : leftW);
    rig.gripL = leftCurl;
    return 1;
  };

  // Called at the end of every animation step.
  const pose = (rig, dt, s) => {
    const b = rig.b;
    if (!b.fingersR) return;
    const wp = s.weapon;
    const armed = !!rig.gunKey && !!wp && wp !== 'fist' && !s.dead && !s.swim && !s.sit && !s.handsUp && !(s.eatT > 0);
    let left = 0.24, right = 0.24, trig = 0.16, thumb = 0.10, thumbL = 0.10;

    if (armed) {
      const g = GUNS[rig.gunKey] || GUNS.box;
      const held = holdLong(rig, s, wp, g);
      right = 0.80;
      trig = s.aim || (s.recoil || 0) > 0.01 ? 0.52 : 0.14;
      thumb = 0.95;
      if (held) { left = rig.gripL; thumbL = 0.75; }
    } else if (s.boxGuard || (s.punchT || 0) > 0.001 || rig.guard > 0.3) {
      left = right = trig = 1.0; thumb = thumbL = 1.0;
    } else if (s.eatT > 0 || s.grab) {
      right = 0.62; trig = 0.55; thumb = 0.7;
    } else if (s.swim) {
      left = right = trig = 0.05;
    } else if ((s.speed || 0) > 3.5) {
      left = right = 0.55; trig = 0.5; thumb = thumbL = 0.5;
    }

    const c = rig.fingers || (rig.fingers = { l: left, r: right, t: trig, th: thumb, tl: thumbL });
    const k = U.damp(16, dt);
    c.l += (left - c.l) * k; c.r += (right - c.r) * k; c.t += (trig - c.t) * k;
    c.th += (thumb - c.th) * k; c.tl += (thumbL - c.tl) * k;
    curl(b, 'R', c.r, c.t, c.th);
    curl(b, 'L', c.l, c.l * 0.92, c.tl);
  };

  return { GUNS, STANCE, CARRY, UNDER, CUP, seat, pose, curl };
})();
