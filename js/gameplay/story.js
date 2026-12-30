// Story scenes acted out inside the game world: one per mission, plus the ending.
// They reuse the letterbox, captions and skip button of the phone-call cutscene, and play once each.

const Story = (() => {
  const VOICE = 'assets/cutscenes/story/';
  const NAMES = {
    lofi: 'Lofi', les: 'Les-Yeti', marco: 'Marco', viktor: 'Viktor Kaine (Black Ice)', officer: 'Officer'
  };
  // Seconds of speech in each recording, used for timing when a file cannot be played.
  const LINES = {
    m1_1: ['marco', "Kaine's boys come every night. Tonight they want the whole shop.", 7.03],
    m1_2: ['lofi', 'Keep the oven hot.', 1.41],
    m2_1: ['les', "That's Kaine's courier car. Take it, lose the patrol, get it painted.", 6.09],
    m2_2: ['lofi', 'And the driver?', 1.25],
    m2_3: ['les', 'Getting coffee. So hurry.', 2.48],
    m3_1: ['les', 'His shipment lands at the pier tonight.', 3.24],
    m3_2: ['lofi', 'Same pier he left me on.', 2.43],
    m4_1: ['viktor', 'Someone hit my dock. Move the ledger, now.', 4.88],
    m4_2: ['officer', 'And the Yeti?', 1.67],
    m4_3: ['viktor', 'In cuffs or on ice.', 2.46],
    m5_1: ['viktor', "You should've stayed locked up.", 2.01],
    m5_2: ['lofi', "You should've driven faster.", 1.67],
    m6_1: ['viktor', "You can't touch me. Half of Frost Patrol is mine.", 5.69],
    m6_2: ['lofi', 'It was. Your ledger has every name in it.', 6.01],
    m6_3: ['viktor', 'Lofi. We can make a deal.', 3.0],
    m6_4: ['lofi', 'Nothing personal, Viktor.', 1.62]
  };
  // Face colours from the character sheets: Les-Yeti light blue, Marco pale grey.
  const PALE_BLUE = { skin: 0x9cc4ee, pale: 0xc9e0f7, dark: 0x6e9fd2, horn: 0xe8eef5, iris: 0x2f7fd6 };
  const PALE = { skin: 0xc6d0da, pale: 0xe4eaf0, dark: 0x97a4b2, horn: 0xe8eef5, iris: 0x4b89c8 };
  const LOOKS = {
    les: { fur: 0x5f9fe6, skin: PALE_BLUE, outfit: 'jersey', shirt: 0x55662f, pants: 0x1e293b, shoeColor: 0x7cc4ea, shorts: true, sleeveless: true, chain: true, headband: true },
    marco: { fur: 0xf6f9fc, skin: PALE, outfit: 'jersey', shirt: 0xc21f2b, pants: 0x1e293b, shoeColor: 0x7cc4ea, shorts: true, sleeveless: true, fat: 0.42 },
    viktor: { fur: 0x223047, skin: 0x8da4be, shirt: 0x0d121a, shorts: 0x0a0e14, outfit: 'polo', boss: true, shades: true, scar: true, chain: true, headband: false }
  };

  const clips = {};
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const vPos = new THREE.Vector3();
  const vLook = new THREE.Vector3();

  const hasDom = () => typeof document !== 'undefined' && !!document.body;
  const el = (id) => (hasDom() ? document.getElementById(id) : null);
  const ease = (x) => { const c = U.clamp(x, 0, 1); return c * c * (3 - 2 * c); };

  const castLook = (who, seed = 7) => {
    const base = Humanoid.randomLook(U.seeded(seed), who === 'officer' ? 'cop' : 'player');
    return Object.assign({}, base, { halo: false, ninjaBand: false, cap: false, visor: false }, LOOKS[who] || {});
  };

  // Chef hat and apron, shared by the shop counter and the last scene.
  const dressChef = (rig) => {
    const cream = new THREE.MeshStandardMaterial({ color: U.C(0xf5efe2), roughness: 0.9 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.13, 14), cream);
    band.position.set(0, 0.16, 0);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), cream);
    puff.scale.set(1.06, 0.78, 1.06);
    puff.position.set(0, 0.27, 0);
    rig.b.head.add(band, puff);
    // Apron: a curved panel over the belly with a strap behind the neck.
    const fat = rig.look ? rig.look.fat || 0 : 0;
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.262 + fat * 0.12, 0.275 + fat * 0.14, 0.44, 12, 1, true, -0.82, 1.64), cream.clone());
    apron.material.side = THREE.DoubleSide;
    apron.scale.z = 0.90 + fat * 0.25;
    apron.position.set(0, 0.02, 0.012 + fat * 0.055);
    apron.position.y = 0.05;
    rig.b.spine.add(apron);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.10, 0.012), new THREE.MeshStandardMaterial({ color: U.C(0xd9cfbc), roughness: 0.95 }));
    pocket.position.set(0, -0.10, 0.252 + fat * 0.25);
    rig.b.spine.add(pocket);
    rig.apron = [apron, pocket];
  };

  // Turns a bone towards an angle without fighting the walk and idle animation underneath.
  const turn = (bone, x, y, z, w, order = 'XYZ') => {
    if (bone) bone.quaternion.slerp(q.setFromEuler(e.set(x, y, z, order)), w);
  };

  const GESTURES = {
    talk(b, w, t, amt) {
      const beat = Math.sin(t * 4.1) * 0.16 * amt;
      turn(b.shoulderR, -0.42 + beat, 0.25, -0.22, w * 0.85);
      turn(b.elbowR, -1.25 + beat * 1.6, 0, 0, w * 0.85);
      turn(b.wristR, 0.1, -0.7, 0, w * 0.7);
    },
    plead(b, w, t, amt) {
      const beat = Math.sin(t * 3.4) * 0.12 * amt;
      for (const [s, k] of [['L', 1], ['R', -1]]) {
        turn(b['shoulder' + s], -0.55 + beat, -k * 0.15, k * 0.34, w);
        turn(b['elbow' + s], -1.15 - beat, 0, 0, w);
        turn(b['wrist' + s], 0, k * 1.2, 0, w);
      }
    },
    point(b, w) {
      turn(b.shoulderL, -1.38, 0, 0.30, w);
      turn(b.elbowL, -0.12, 0, 0, w);
      turn(b.head, 0, 0.34, 0, w * 0.8);
    },
    phone(b, w, t) {
      turn(b.shoulderR, -1.76 + Math.sin(t * 1.4) * 0.02, 0.32, -0.44, w);
      turn(b.elbowR, -1.96, 0, 0, w);
      turn(b.wristR, 0.16, -0.22, 0.18, w);
    },
    radio(b, w, t, amt) {
      turn(b.shoulderR, -0.98 + Math.sin(t * 5) * 0.03 * amt, 0.42, -0.30, w);
      turn(b.elbowR, -1.86, 0, 0, w);
      turn(b.wristR, 0.1, -0.35, 0.1, w);
    },
    hip(b, w) {
      turn(b.shoulderR, 0.35, 1.2, -0.8, w, 'ZYX');
      turn(b.elbowR, -1.75, 0, 0, w);
    },
    arms(b, w) {
      // Folded low across the chest, one forearm over the other.
      turn(b.shoulderR, -0.42, 0.95, -0.16, w); turn(b.elbowR, -1.50, 0, 0, w);
      turn(b.shoulderL, -0.30, -0.95, 0.16, w); turn(b.elbowL, -1.62, 0, 0, w);
    },
    kneel(b, w) {
      b.hips.position.y -= 0.40 * w;
      turn(b.hips, 0.06, 0, 0, w);
      turn(b.hipL, -0.05, 0.10, 0.10, w); turn(b.kneeL, 1.62, 0, 0, w); turn(b.ankleL, 0.6, 0, 0, w);
      turn(b.hipR, -0.05, -0.10, -0.10, w); turn(b.kneeR, 1.62, 0, 0, w); turn(b.ankleR, 0.6, 0, 0, w);
      turn(b.shoulderL, 0.10, 0.2, 0.22, w); turn(b.elbowL, -0.35, 0, 0, w);
      turn(b.shoulderR, 0.10, -0.2, -0.22, w); turn(b.elbowR, -0.35, 0, 0, w);
    },
    cuffed(b, w) {
      for (const [s, k] of [['L', 1], ['R', -1]]) {
        turn(b['shoulder' + s], 0.62, 0, k * 0.02, w);
        turn(b['elbow' + s], -0.25, 0, -k * 0.62, w);
      }
      turn(b.head, 0.28, 0, 0, w);
    },
    hold(b, w) {
      turn(b.shoulderL, -0.55, 0, 0.08, w); turn(b.elbowL, -0.9, 0, 0, w);
    },
    toast(b, w, t) {
      turn(b.shoulderR, -1.15 + Math.sin(t * 1.6) * 0.08, 0.35, -0.12, w);
      turn(b.elbowR, -1.35, 0, 0, w);
    }
  };

  class Actor {
    constructor(scene, who, seed, rig) {
      this.who = who;
      this.scene = scene;
      this.own = !rig;
      this.rig = rig || new Rig(castLook(who, seed));
      this.rig.gunKey = this.own ? null : this.rig.gunKey;
      this.mesh = this.rig.mesh;
      this.pos = new THREE.Vector3();
      this.yaw = 0;
      this.pose = null;
      this.poseW = 0;
      this.state = {};
      this.lookYaw = 0;
      if (this.own) scene.add(this.mesh);
    }
    at(x, y, z, yaw) { this.pos.set(x, y, z); this.yaw = yaw; return this; }
    face(target) { this.yaw = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z); return this; }
    // Turns once around on the spot, slowing into the final direction.
    spin(sec, toYaw) { this.turnBy = { from: this.yaw, to: toYaw + Math.PI * 2, t: 0, sec }; return this; }
    act(pose) { if (pose !== this.pose) { this.pose = pose; this.poseW = 0; } return this; }
    update(dt, t, talking) {
      if (this.walk) {
        const step = Math.min(this.walk.left, this.walk.speed * dt);
        this.pos.x += Math.sin(this.yaw) * step;
        this.pos.z += Math.cos(this.yaw) * step;
        this.walk.left -= step;
        if (this.walk.left <= 0) this.walk = null;
      }
      if (this.turnBy) {
        const k = this.turnBy;
        k.t += dt;
        this.yaw = U.lerp(k.from, k.to, ease(k.t / k.sec));
        if (k.t >= k.sec) { this.yaw = U.wrap(k.to); this.turnBy = null; }
      }
      this.mesh.visible = true;
      this.mesh.position.copy(this.pos);
      this.mesh.rotation.set(this.lie ? -Math.PI / 2 : 0, this.yaw, 0, 'YXZ');
      this.rig.animate(dt, Object.assign({ speed: this.walk ? this.walk.speed : 0, t: t + (this.who === 'les' ? 2.1 : 0), talkAmt: talking }, this.state));
      this.poseW = Math.min(1, this.poseW + dt / 0.35);
      if (this.pose && GESTURES[this.pose]) GESTURES[this.pose](this.rig.b, ease(this.poseW), t, talking > 0 ? 1 : 0.25);
      if (this.lookYaw) turn(this.rig.b.head, 0, this.lookYaw, 0, 0.8);
    }
    dispose() {
      if (!this.own) return;
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
    }
  }

  const prop = (kind) => {
    const g = new THREE.Group();
    const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(c), roughness: 0.6 }, o));
    const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    if (kind === 'radio') {
      box(0.052, 0.13, 0.032, mat(0x14181f));
      box(0.008, 0.11, 0.008, mat(0x0b0d11), 0.016, 0.115, 0);
      box(0.034, 0.03, 0.004, new THREE.MeshBasicMaterial({ color: 0xff8a3d }), 0, 0.03, 0.017);
    } else if (kind === 'phone') {
      box(0.068, 0.140, 0.010, mat(0x0f172a));
      box(0.060, 0.128, 0.002, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), 0, 0, 0.006);
    } else if (kind === 'pizza') {
      box(0.56, 0.05, 0.56, mat(0xd9b98a, { roughness: 0.95 }));
for (const [px, pz, a, c] of [[0, 0.275, 0.56, 0.012], [0, -0.275, 0.56, 0.012], [0.275, 0, 0.012, 0.56], [-0.275, 0, 0.012, 0.56]]) box(a, 0.075, c, mat(0xe7cfa6, { roughness: 0.95 }), px, 0.03, pz);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 20, 1, false, 0, Math.PI * 1.25), mat(0xe9a23b, { side: THREE.DoubleSide })); pie.position.y = 0.035; g.add(pie);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.022, 6, 20, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(Math.PI * 0.75), mat(0xb7742f)); rim.position.y = 0.04; g.add(rim);
      for (let i = 0; i < 7; i++) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8), mat(0xa62318));
const a = 0.25 + i * 0.55, r = i % 2 ? 0.09 : 0.165;
        p.position.set(Math.sin(a) * r, 0.05, Math.cos(a) * r); g.add(p);
      }
    } else if (kind === 'slice') {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.016, 3, 1, false, 0, 0.9), mat(0xe9a23b, { side: THREE.DoubleSide })); g.add(s);
      box(0.10, 0.028, 0.03, mat(0xb7742f), 0.05, 0, 0.10);
    } else if (kind === 'crate') {
      box(1.0, 0.46, 0.52, mat(0x7a5533, { roughness: 0.9 }), 0, 0.23, 0);
      box(1.02, 0.05, 0.54, mat(0xeaf3fb, { roughness: 0.95 }), 0, 0.475, 0);
    } else if (kind === 'case') {
      box(0.56, 0.38, 0.14, mat(0x1b2027, { metalness: 0.5, roughness: 0.35 }));
      box(0.50, 0.012, 0.145, new THREE.MeshBasicMaterial({ color: 0x5fe3ff }), 0, 0.05, 0);
    }
    return g;
  };

  // ------------------------------------------------------------------ scenes
  // A scene builds its set, then lists shots. Shot fields: line, dur (seconds, or length of the line),
  // cam: [from, look, fov] and to: [from, look, fov] in the scene's own frame (x left, y up, z forward).

  const SCENES = {
    brawl(s) {
      const shop = Shops.list.find((it) => it.kind === 'food');
      s.frame(shop.x, World.groundAt(shop.x, shop.z), shop.z, shop.yaw || 0);
      const marco = s.staff(Shops.marco, 'marco');
      const lofi = s.hero(-1.15, -0.18, Math.PI);
      const thugs = Missions.data.rivals || [];
      marco.act('plead');
      return [
        { line: 'm1_1', cut: 3.1, cam: [[1.5, 2.15, 2.5], [-1.0, 1.35, -2.6], 46], to: [[1.15, 2.05, 2.0], [-1.05, 1.4, -2.6], 44] },
        { line: 'm1_1', from: 3.1, cam: [[-0.10, 1.78, -1.95], [-1.2, 1.52, -2.85], 44], to: [[-0.22, 1.76, -2.0], [-1.2, 1.54, -2.85], 42] },
        { line: 'm1_2', dur: 2.1, cam: [[-2.25, 1.66, -1.02], [-1.15, 1.54, -0.18], 40], to: [[-2.15, 1.66, -0.95], [-1.15, 1.56, -0.18], 38], on: () => { marco.act('hold'); } },
        { dur: 2.6, cam: [[-1.9, 1.95, -1.4], [0.3, 1.25, 8.5], 50], to: [[-1.6, 1.85, -0.9], [0.3, 1.25, 8.5], 46], on: () => {
          lofi.yaw = s.yaw(0.2); lofi.act('hip');
          for (const p of thugs) { p.mesh.visible = true; for (let i = 0; i < 12; i++) p.rig.animate(0.05, { speed: 0, boxGuard: true, t: i * 0.05 }); }
        } }
      ];
    },

    slalom(s) {
      const x = World.lines[2] - 10.4, z = World.lines[4] + 9.8;
      s.frame(x, World.groundAt(x, z), z, 0);
      const les = s.waiting ? s.adopt(s.waiting, 'les') : s.actor('les', 11);
      les.at(...s.world(-0.8, 0, -0.6), 0);
      const lofi = s.hero(0.8, 0.6, 0);
      les.face(lofi); lofi.face(les);
      s.car(World.lines[2], World.lines[4] - 10, 0, 'sport', 0x11161f);
      return [
        { line: 'm2_1', cut: 2.0, cam: [[-3.1, 1.70, 2.3], [0.0, 1.28, 0.0], 42], to: [[-2.8, 1.68, 1.9], [0.0, 1.32, 0.0], 39], on: () => les.act('talk') },
        { line: 'm2_1', from: 2.0, cam: [[5.6, 1.0, -13.3], [10.8, 0.75, -19.8], 44], to: [[6.8, 0.95, -14.4], [10.8, 0.75, -19.8], 40], on: () => les.act('point') },
        { line: 'm2_2', dur: 1.8, cam: [[-0.65, 1.66, 0.45], [0.8, 1.55, 0.6], 38], to: [[-0.55, 1.66, 0.45], [0.8, 1.56, 0.6], 36] },
        { line: 'm2_3', dur: 3.0, cam: [[0.55, 1.66, -0.35], [-0.8, 1.55, -0.6], 40], to: [[0.42, 1.66, -0.38], [-0.8, 1.56, -0.6], 37], on: () => les.act('arms') }
      ];
    },

    lighthouse(s) {
      const shop = Shops.list.find((it) => it.kind === 'guns');
      s.frame(shop.x, World.groundAt(shop.x, shop.z), shop.z, 0);
      const lofi = s.hero(0.25, 0.10, 0.45);
      const phone = prop('phone');
      phone.position.set(0.045, -0.088, 0.03);
      phone.rotation.set(0.1, 0.35, 0);
      s.attach(lofi.rig.b.wristR, phone);
      lofi.act('phone');
      const smg = makeGunMesh('smg');
      smg.rotation.set(0, Math.PI / 2, Math.PI / 2);
      smg.position.set(...s.world(-0.35, 1.31, -1.25));
      s.add(smg);
      return [
        { line: 'm3_1', dur: 3.9, cam: [[2.3, 1.70, 1.9], [0.2, 1.42, 0.0], 42], to: [[1.95, 1.68, 1.75], [0.22, 1.46, 0.05], 38] },
        { dur: 1.5, cam: [[0.35, 1.95, -0.35], [-0.35, 1.28, -1.25], 38], to: [[0.25, 1.85, -0.45], [-0.35, 1.28, -1.25], 34], on: () => { phone.visible = false; lofi.act(null); lofi.yaw = s.yaw(Math.PI + 0.5); } },
        { line: 'm3_2', dur: 3.1, cam: [[1.0, 1.62, 1.75], [0.15, 1.42, 0.1], 38], to: [[0.85, 1.62, 1.5], [0.18, 1.46, 0.1], 35], on: () => {
          smg.visible = false;
          lofi.yaw = s.yaw(0.42);
          s.game.player.owned.smg = true;
          s.game.player.selectWeapon('smg');
          lofi.state = { isPlayer: true, weapon: 'smg' };
        } }
      ];
    },

    convoy(s) {
      s.frame(-316, World.groundAt(-316, 55), 55, Math.PI / 2);
      const viktor = s.actor('viktor', 5).at(...s.world(0, 0, 0), s.yaw(0.1));
      const suv = s.car(...s.flat(-1.9, -2.6), s.yaw(0.5), 'suv', 0x11161f);
      suv.occupied = true;
      const radio = prop('radio');
      radio.position.set(0.045, -0.085, 0.02);
      s.attach(viktor.rig.b.wristR, radio);
      viktor.act('radio');
      return [
        { line: 'm4_1', cut: 2.4, cam: [[2.6, 0.75, 4.6], [-0.7, 1.25, -0.8], 44], to: [[2.1, 0.8, 4.0], [-0.6, 1.3, -0.8], 41] },
        { line: 'm4_1', from: 2.4, cam: [[0.95, 1.62, 1.6], [0, 1.50, 0], 38], to: [[0.85, 1.62, 1.45], [0, 1.52, 0], 35] },
        { line: 'm4_2', dur: 1.9, cam: [[1.1, 1.62, 1.15], [0.02, 1.50, 0.12], 32], on: () => { viktor.lookYaw = -0.12; } },
        { line: 'm4_3', dur: 3.2, cam: [[0.25, 1.56, 2.0], [0, 1.52, 0], 36], to: [[0.12, 1.55, 1.3], [0, 1.54, 0], 32], on: () => { viktor.lookYaw = 0; } }
      ];
    },

    king(s) {
      const o = (Missions.list.find((m) => m.id === 'king') || Missions.list[Missions.list.length - 1]).giverPos();
      const gx = o.x + 1.2, gz = o.z + 16;
      s.frame(gx, World.groundAt(gx, gz), gz, 0);
      const viktor = s.actor('viktor', 5).at(...s.world(0.2, 0, 1.7), 0);
      const lofi = s.hero(-0.2, -2.3, 0);
      viktor.face(lofi); lofi.face(viktor);
      viktor.act('arms');
      s.car(gx + 0.4, gz + 6.2, Math.PI + 0.35, 'suv', 0x11161f);
      return [
        { dur: 1.7, cam: [[-4.9, 0.95, 0.9], [0.2, 1.2, -0.35], 46], to: [[-4.5, 1.0, 0.6], [0.2, 1.22, -0.35], 44] },
        { line: 'm5_1', dur: 2.6, cam: [[-0.75, 1.60, 0.10], [0.2, 1.53, 1.7], 38], to: [[-0.65, 1.60, 0.25], [0.2, 1.54, 1.7], 35] },
        { line: 'm5_2', dur: 2.5, cam: [[-0.95, 1.60, -0.75], [-0.2, 1.55, -2.3], 38], to: [[-0.9, 1.60, -0.9], [-0.2, 1.56, -2.3], 34] }
      ];
    },

    ending(s) {
      const o = (Missions.list.find((m) => m.id === 'king') || Missions.list[Missions.list.length - 1]).giverPos();
      const gx = o.x + 1.2, gz = o.z + 16;
      s.frame(gx, World.groundAt(gx, gz), gz, 0);
      const viktor = s.actor('viktor', 5).at(...s.world(1.0, 0, 0.6), 0);
      const lofi = s.hero(-0.9, -0.9, 0);
      viktor.face(lofi); lofi.face(viktor);
      viktor.act('kneel');
      const suv = Missions.data.suv;
      if (suv) suv.mesh.visible = false;
      s.after(() => { if (suv) suv.mesh.visible = true; });
      s.car(gx + 0.4, gz + 8.5, Math.PI + 0.35, 'suv', 0x11161f);
      let cops = null;
      return [
        { line: 'm6_1', dur: 6.0, cam: [[-3.0, 1.15, 1.9], [0.15, 1.12, -0.1], 42], to: [[-2.5, 1.2, 1.9], [0.35, 1.12, 0.05], 39] },
        { line: 'm6_2', dur: 6.3, cam: [[0.75, 1.35, 0.85], [-0.9, 1.56, -0.9], 38], to: [[0.45, 1.42, 0.55], [-0.9, 1.57, -0.9], 34] },
        { line: 'm6_3', dur: 3.5, cam: [[-0.55, 1.42, -0.35], [1.0, 1.10, 0.6], 38], to: [[-0.35, 1.38, -0.2], [1.0, 1.12, 0.6], 35], on: () => {
          const car = s.car(...s.flat(4.6, 6.4), s.yaw(Math.PI + 0.7), 'police');
          car.sirenOn = true;
          s.siren();
          cops = [s.actor('officer', 21).at(...s.world(2.7, 0, 2.6), 0), s.actor('officer', 34).at(...s.world(0.2, 0, 3.2), 0)];
          for (const c of cops) c.face(viktor);
          viktor.lookYaw = -0.5;
        } },
        { line: 'm6_4', dur: 2.9, cam: [[-1.55, 1.62, -2.35], [-0.9, 1.56, -0.9], 36], to: [[-1.5, 1.62, -2.2], [-0.9, 1.57, -0.9], 33], on: () => { lofi.yaw = s.yaw(Math.PI + 0.35); } },
        { dur: 3.8, cam: [[-1.0, 1.4, -5.8], [0.5, 1.1, 1.6], 42], to: [[-1.2, 1.4, -6.2], [0.4, 1.15, 1.2], 42], on: () => {
          viktor.act('cuffed'); viktor.lookYaw = 0;
          viktor.at(...s.world(1.6, 0, 1.6), s.yaw(0.62)); viktor.walk = { left: 3.4, speed: 0.95 };
          cops[0].at(...s.world(2.35, 0, 1.35), s.yaw(0.62)); cops[0].walk = { left: 3.4, speed: 0.95 }; cops[0].act('hold');
          cops[1].at(...s.world(0.95, 0, 1.95), s.yaw(0.62)); cops[1].walk = { left: 3.4, speed: 0.95 };
          lofi.at(...s.world(-1.3, 0, -1.6), s.yaw(Math.PI + 0.42)); lofi.walk = { left: 5, speed: 1.35 };
        }, fadeOut: 0.8 },

        // Sunrise on the pier where it all started.
        { dur: 4.4, fadeIn: 1.2, cam: [[-1.9, 2.0, -3.6], [1.9, 1.75, 3.4], 46], to: [[-1.5, 1.8, -3.2], [2.0, 1.8, 3.6], 44], on: () => {
          s.clearActors([lofi]);
          Env.hours = 6.95;
          Env.envTimer = 0;
          Env.warmth = 1;
          s.after(() => { Env.warmth = 0; Env.envTimer = 0; });
          if (Weather.change) Weather.change(2);
          Weather.rain = 0;
          s.frame(-440, World.groundAt(-440, 40), 40, Math.PI / 2);
          const les = s.actor('les', 11), marco = s.actor('marco', 9);
          marco.rig.look = { fat: LOOKS.marco.fat };
          dressChef(marco.rig);
          for (const part of marco.rig.apron) part.visible = false; // off duty
          for (const [a, x] of [[les, 1.15], [lofi, 0], [marco, -1.2]]) {
            a.act(null); a.lookYaw = 0; a.walk = null;
            a.at(...s.world(x, 0, 0), s.yaw(0));
            a.state = { sit: true, weapon: 'fist' };
            const c = prop('crate'); c.position.set(...s.world(x, 0, -0.10)); c.rotation.y = s.yaw(0); s.add(c);
          }
          s.game.player.selectWeapon('fist');
          lofi.act('toast'); marco.act('toast');
          for (const a of [lofi, marco, les]) { const sl = prop('slice'); sl.position.set(0.05, -0.10, 0.03); s.attach(a.rig.b.wristR, sl); }
          const box = prop('pizza'); box.position.set(...s.world(0.56, 0.525, 1.06)); box.rotation.y = s.yaw(0.2); s.add(box);
          const table = prop('crate'); table.position.set(...s.world(0.56, 0, 1.06)); table.rotation.y = s.yaw(0.2); s.add(table);
          les.lookYaw = -0.4; marco.lookYaw = 0.35;
        } },
        { dur: 4.2, cam: [[1.9, 1.45, 3.7], [0, 1.05, 0], 40], to: [[1.4, 1.4, 3.5], [0, 1.08, 0], 38] },
        { hold: true, cam: [[-0.6, 2.2, -4.2], [3.4, 2.1, 5.0], 48], to: [[-1.4, 3.3, -7.6], [4.6, 3.2, 9.0], 46], glide: 14, on: () => s.endCard() }
      ];
    }
  };

  // ------------------------------------------------------------------ player

  const api = {
    seen: {},
    active: null,
    LINES, SCENES, LOOKS, dressChef, prop,
    kit: { turn, GESTURES }, // for js/gameplay/shop-scenes.js

    has(id) { return !!SCENES[id] && !this.seen[id]; },

    // Fetches a mission's voices ahead of time so the first line is not late.
    preload(id) {
      if (typeof fetch === 'undefined' || typeof Sound === 'undefined' || !Sound.ctx) return;
      const n = { brawl: 1, slalom: 2, lighthouse: 3, convoy: 4, king: 5, ending: 6 }[id];
      for (const key of Object.keys(LINES)) {
        if (!key.startsWith('m' + n + '_') || clips[key]) continue;
        clips[key] = fetch(VOICE + key + '.mp3')
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((buf) => new Promise((ok, no) => Sound.ctx.decodeAudioData(buf, ok, no)))
          .then((audio) => { clips[key] = audio; return audio; })
          .catch(() => { clips[key] = null; return null; });
      }
    },

    // Plays a scene, then calls done(). Runs done() at once if the scene was already seen.
    play(game, id, done) {
      if (!this.has(id) || this.active) { if (done) done(); return false; }
      this.seen[id] = true;
      if (!hasDom()) { if (done) done(); return true; }
      if (game.driving) game.toggleCarForce();
      this.preload(id);
      this._open(game, new Run(game, id, done));
      return true;
    },

    _open(game, run) {
      game.keys = {};
      if (game.mouse) { game.mouse.left = false; game.mouse.right = false; }
      game.aiming = false;
      if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }

      this.active = run;
      Cutscene.active = true;
      Cutscene._duckSound();
      document.body.classList.add('is-cutscene');
      const root = el('fc-cutscene');
      if (root) root.hidden = false;
      const flash = el('fc-cs-flash');
      if (flash) flash.style.background = '#000';
      run.begin();
    },

    // A short shop scene: no voices, can be seen again and again. Returns false if it cannot play now.
    playMoment(game, build, { car = null, done = null } = {}) {
      if (this.active || !hasDom() || Cutscene.active || !game.renderer || game.player.dead) return false;
      this._open(game, new Run(game, 'moment', done, { build, car }));
      return true;
    },

    skip() {
      if (!this.active) return;
      if (this.active.id === 'ending' && !this.active.card) this.active.jumpToCard();
      else if (!this.active.card) this.finish();
    },

    finish() {
      const run = this.active;
      if (!run) return;
      this.active = null;
      Cutscene.active = false;
      run.end();
      Cutscene._restoreSound();
      Cutscene._setSubtitle('');
      document.body.classList.remove('is-cutscene');
      const root = el('fc-cutscene');
      if (root) root.hidden = true;
      const flash = el('fc-cs-flash');
      if (flash) { flash.style.background = ''; flash.style.opacity = ''; flash.style.transition = ''; }
      const game = run.game;
      const touch = typeof TouchControls !== 'undefined' && TouchControls.enabled;
      const canvas = game.renderer && game.renderer.domElement;
      if (!touch && canvas && canvas.requestPointerLock) {
        try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
      }
      if (run.done) run.done();
    },

    update(dt, game) {
      if (this.active) this.active.update(dt, game);
    },

    // Les-Yeti stands on his corner while mission 2 waits for the player.
    updateWaiting(game) {
      const next = !Missions.active && Missions.next;
      if (next && next.id !== this._loaded) { this._loaded = next.id; this.preload(next.id); }
      const wanted = next && next.id === 'slalom' && this.has('slalom') && game.prologueDone !== false;
      if (wanted) {
        const p = next.giverPos();
        const near = Math.hypot(game.player.pos.x - p.x, game.player.pos.z - p.z) < 90;
        if (near && !this.waiting) {
          this.waiting = new Actor(game.scene, 'les', 11);
          this.waiting.at(p.x - 3.2, World.groundAt(p.x - 3.2, p.z + 1.2), p.z + 1.2, 0.9).act('arms');
        }
        if (this.waiting) this.waiting.update(1 / 60, game.elapsed, 0);
        if (!near && this.waiting) { this.waiting.dispose(); this.waiting = null; }
      } else if (this.waiting) {
        this.waiting.dispose();
        this.waiting = null;
      }
    },

    reset() { this.seen = {}; this._loaded = null; }
  };

  class Run {
    constructor(game, id, done, moment = null) {
      this.moment = moment;
      this.ticks = [];
      this.game = game;
      this.id = id;
      this.done = done;
      this.actors = [];
      this.things = [];
      this.cars = [];
      this.cleanups = [];
      this.waiting = id === 'slalom' ? api.waiting : null;
      this.t = 0;
      this.shotT = 0;
      this.index = -1;
      const p = game.player;
      this.home = { pos: p.pos.clone(), yaw: p.yaw, weapon: p.weapon, fov: game.camera.fov, dof: PostFX.params.dof };
      this.origin = { x: 0, y: 0, z: 0, yaw: 0 };
    }

    // ---- helpers for scenes
    frame(x, y, z, yaw) { this.origin = { x, y, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }; }
    world(x, y, z) {
      const o = this.origin;
      return [o.x + x * o.c + z * o.s, o.y + y, o.z - x * o.s + z * o.c];
    }
    flat(x, z) { const w = this.world(x, 0, z); return [w[0], w[2]]; }
    yaw(a) { return this.origin.yaw + a; }
    actor(who, seed) { const a = new Actor(this.game.scene, who, seed); this.actors.push(a); return a; }
    adopt(actor) { api.waiting = null; actor.act(null); this.actors.push(actor); return actor; }
    staff(npc, who) {
      const a = new Actor(this.game.scene, who, 0, npc.rig);
      npc.hold = true;
      this.cleanups.push(() => { npc.hold = false; });
      // Counter staff live inside the shop's own group, so keep their local spot.
      a.pos.copy(npc.rig.mesh.position);
      a.yaw = npc.baseYaw || 0;
      this.actors.push(a);
      return a;
    }
    hero(x, z, yaw) {
      const p = this.game.player;
      const w = this.world(x, 0, z);
      const a = new Actor(this.game.scene, 'lofi', 0, p.rig);
      // New clothes or fur build a new body, so always act with the current one
      Object.defineProperties(a, { rig: { get: () => p.rig }, mesh: { get: () => p.mesh } });
      p.setVisible(true);
      p.selectWeapon('fist');
      a.at(w[0], World.groundAt(w[0], w[2]), w[2], this.yaw(yaw));
      a.state = { isPlayer: true, weapon: 'fist' };
      p.pos.copy(a.pos);
      this.lofi = a;
      this.actors.push(a);
      return a;
    }
    car(x, z, yaw, type, color) {
      const c = new Vehicle(this.game.scene, x, z, yaw, color, type);
      c.ai = null;
      this.cars.push(c);
      return c;
    }
    add(obj) { this.game.scene.add(obj); this.things.push(obj); return obj; }
    attach(bone, obj) { bone.add(obj); this.things.push(obj); return obj; }
    after(fn) { this.cleanups.push(fn); }
    each(fn) { this.ticks.push(fn); }              // every frame
    at(sec, fn) { this.timed = this.timed || []; this.timed.push({ at: this.t + sec, fn }); }
    clearActors(keep) {
      for (const a of this.actors) if (!keep.includes(a)) a.dispose();
      this.actors = this.actors.filter((a) => keep.includes(a));
      for (const c of this.cars) c.dispose();
      this.cars = [];
    }
    siren() {
      if (typeof Sound === 'undefined' || !Sound.ctx || !Sound.samples || !Sound.samples.policeSiren) return;
      const src = Sound.ctx.createBufferSource(), g = Sound.ctx.createGain();
      src.buffer = Sound.samples.policeSiren;
      g.gain.setValueAtTime(0, Sound.ctx.currentTime);
      g.gain.linearRampToValueAtTime(Sound.muted ? 0 : 0.10, Sound.ctx.currentTime + 1.6);
      g.gain.linearRampToValueAtTime(0, Sound.ctx.currentTime + 9);
      src.connect(g).connect(Sound.ctx.destination);
      src.start();
      src.stop(Sound.ctx.currentTime + 9);
      this.after(() => { try { src.stop(); } catch (_) {} });
    }

    // ---- running
    begin() {
      const g = this.game;
      this.onKey = (evt) => {
        if (evt.repeat) return;
        if (evt.code === 'Space' || evt.code === 'Enter' || evt.code === 'Escape') {
          evt.preventDefault();
          evt.stopImmediatePropagation();
          if (this.card) this.card(); else api.skip();
        }
      };
      window.addEventListener('keydown', this.onKey, true);
      const btn = el('fc-cs-skip');
      this.onSkip = (evt) => { evt.preventDefault(); evt.stopPropagation(); api.skip(); };
      if (btn) { btn.addEventListener('click', this.onSkip); btn.style.display = ''; }
      this.shots = (this.moment ? this.moment.build : SCENES[this.id])(this);
      PostFX.params.dof = this.moment ? 0.6 : 0.9;
      if (this.moment) {
        // Any tap ends a shop scene
        this.onTap = (evt) => { evt.preventDefault(); if (this.t > 0.4) api.skip(); };
        window.addEventListener('pointerdown', this.onTap, true);
      }
      this.fade(1, 0);
      this.next();
      if (!this.shots[0].fadeIn) this.fadeTo(0, 0.35);
      g.camera.far = Math.max(g.camera.far, 2400);
    }

    fade(v) { this.fadeV = v; const f = el('fc-cs-flash'); if (f) { f.style.transition = 'none'; f.style.opacity = String(v); } }
    fadeTo(v, sec) { this.fading = { from: this.fadeV, to: v, t: 0, sec }; }

    next() {
      this.index++;
      const shot = this.shots[this.index];
      if (!shot) { api.finish(); return; }
      this.shot = shot;
      this.shotT = 0;
      if (shot.on) shot.on();
      if (shot.fadeIn) { this.fade(1); this.fadeTo(0, shot.fadeIn); }
      const line = shot.line && LINES[shot.line];
      this.length = shot.hold ? Infinity : shot.dur || (shot.cut || (line ? line[2] - (shot.from || 0) + 0.45 : 2));
      if (line && !shot.from) this.say(shot.line);
      if (!line) { this.speaker = null; Cutscene._setSubtitle(''); }
    }

    say(key) {
      const [who, text, sec] = LINES[key];
      this.speaker = who;
      this.speakLeft = sec;
      Cutscene._setSubtitle(NAMES[who] + ': ' + text);
      const start = (audio) => {
        if (!audio || api.active !== this || this.speaker !== who || !Sound.ctx) return;
        this.stopVoice();
        Sound.resume();
        const src = Sound.ctx.createBufferSource(), g = Sound.ctx.createGain(), an = Sound.ctx.createAnalyser();
        src.buffer = audio;
        g.gain.value = Sound.muted ? 0 : Math.min(1, 0.25 + (Cutscene._savedMasterVol === null ? 0.8 : Cutscene._savedMasterVol));
        an.fftSize = 512;
        src.connect(an); an.connect(g); g.connect(Sound.ctx.destination);
        // A recording that arrives late starts partway in, so sound and picture stay together.
        src.start(0, Math.min(audio.duration - 0.05, Math.max(0, sec - this.speakLeft)));
        this.voice = { src, an, buf: new Uint8Array(an.fftSize) };
      };
      const c = clips[key];
      if (c && c.then) c.then(start); else start(c);
    }
    stopVoice() { if (this.voice) { try { this.voice.src.stop(); } catch (_) {} this.voice = null; } }

    mouth() {
      if (!this.speaker || this.speakLeft <= 0) return 0;
      if (this.voice) {
        const { an, buf } = this.voice;
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += (buf[i] - 128) * (buf[i] - 128);
        return U.clamp(Math.sqrt(sum / buf.length) / 26, 0, 1);
      }
      return Math.abs(Math.sin(this.t * 14) * 0.6 + Math.sin(this.t * 23) * 0.4);
    }

    update(dt, game) {
      // The voice runs on real time, so slow phones follow the clock instead of the capped frame step.
      if (typeof performance !== 'undefined') {
        const now = performance.now();
        const real = this.last ? (now - this.last) / 1000 : dt;
        this.last = now;
        dt = U.clamp(Math.max(dt, real), 0, 0.25);
      }
      this.t += dt;
      this.shotT += dt;
      if (this.speakLeft > 0) this.speakLeft -= dt;
      if (this.shotT >= this.length) {
        const wasSpeaking = this.shots[this.index + 1] && this.shots[this.index + 1].from;
        if (!wasSpeaking) { this.speaker = null; }
        this.next();
        if (api.active !== this) return;
      }
      if (this.shot.fadeOut && this.length - this.shotT < this.shot.fadeOut && (!this.fading || this.fading.to !== 1)) this.fadeTo(1, this.shot.fadeOut);
      if (this.fading) {
        const f = this.fading;
        f.t += dt;
        const v = U.lerp(f.from, f.to, ease(f.t / Math.max(0.01, f.sec)));
        this.fade(v);
        if (f.t >= f.sec) this.fading = null;
      }

      for (const m of [Missions.startMarker, Missions.targetMarker]) if (m) m.visible = false;
      const amt = this.mouth();
      for (const a of this.actors) a.update(dt, this.t, a.who === this.speaker ? amt : 0);
      for (const c of this.cars) c.updateLights();
      if (this.timed) {
        const due = this.timed.filter((x) => this.t >= x.at);
        this.timed = this.timed.filter((x) => this.t < x.at);
        for (const x of due) x.fn();
      }
      for (const fn of this.ticks) fn(dt);

      const shot = this.shot, cam = game.camera;
      const k = ease(this.shotT / (shot.glide || (this.length === Infinity ? 8 : this.length)));
      const [p0, l0, f0] = shot.cam;
      const [p1, l1, f1] = shot.to || shot.cam;
      const mix = (a, b) => [U.lerp(a[0], b[0], k), U.lerp(a[1], b[1], k), U.lerp(a[2], b[2], k)];
      vPos.set(...this.world(...mix(p0, p1)));
      vLook.set(...this.world(...mix(l0, l1)));
      // A touch of hand-held life.
      vPos.x += Math.sin(this.t * 0.9) * 0.012; vPos.y += Math.sin(this.t * 1.3) * 0.008;
      cam.position.copy(vPos);
      const fov = U.lerp(f0, f1, k);
      // Tall, narrow screens would crop a two-shot, so widen a little there.
      cam.fov = fov * (cam.aspect < 1.6 ? 1.12 : 1);
      cam.updateProjectionMatrix();
      cam.lookAt(vLook);
      PostFX.params.dofFocus = vPos.distanceTo(vLook);
      this.focus = vLook;
    }

    jumpToCard() {
      this.stopVoice();
      this.speaker = null;
      const pier = this.shots.findIndex((x) => x.fadeIn);
      if (this.index < pier) { this.index = pier - 1; this.next(); }
      this.index = this.shots.length - 2;
      this.next();
      this.fade(0);
      this.fading = null;
    }

    endCard() {
      const btn = el('fc-cs-skip');
      if (btn) btn.style.display = 'none';
      const g = this.game, st = g.stats || {};
      const mins = Math.max(1, Math.round((st.time || 0) / 60));
      const time = mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + ' min';
      const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
      const card = document.createElement('section');
      card.id = 'fc-ending';
      card.innerHTML = '<div class="fc-end-in"><p class="fc-end-kicker">Grand Yeti Auto</p><h2>Frost City is yours</h2><dl>'
        + row('Time played', time) + row('Cash', '$' + Math.round(g.cash + (Missions.active ? Missions.active.reward : 0)).toLocaleString('en-US'))
        + row('Cars stolen', st.stolen || 0) + row('Wasted', st.wasted || 0) + row('Busted', st.busted || 0)
        + '</dl><button type="button">Keep playing</button></div>';
      document.body.appendChild(card);
      let gone = false;
      this.card = () => { if (gone) return; gone = true; api.finish(); };
      card.querySelector('button').addEventListener('click', this.card);
      requestAnimationFrame(() => card.classList.add('is-in'));
      this.after(() => card.remove());
      if (Sound.sting) Sound.sting('pass');
    }

    end() {
      this.stopVoice();
      window.removeEventListener('keydown', this.onKey, true);
      const btn = el('fc-cs-skip');
      if (btn) { btn.removeEventListener('click', this.onSkip); btn.style.display = ''; }
      if (this.onTap) window.removeEventListener('pointerdown', this.onTap, true);
      for (const fn of this.cleanups) fn();
      for (const o of this.things) if (o.parent) o.parent.remove(o);
      for (const c of this.cars) c.dispose();
      for (const a of this.actors) a.dispose();
      const g = this.game, p = g.player;
      g.camera.fov = this.home.fov;
      g.camera.updateProjectionMatrix();
      PostFX.params.dof = this.home.dof;
      p.rig.mouth.gap.visible = false;
      if (this.moment) {
        // Back to where he stood, or behind the wheel
        const car = this.moment.car;
        p.pos.copy(car ? car.pos : this.home.pos);
        p.yaw = this.home.yaw;
        p.mesh.rotation.set(0, p.yaw, 0);
        if (car) { p.setVisible(false); g.camYaw = car.yaw; }
      } else if (this.lofi) {
        p.pos.copy(this.lofi.pos);
        p.yaw = this.lofi.yaw;
        g.camYaw = p.yaw;
      }
      p.vel.set(0, 0, 0);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = p.yaw;
      p.selectWeapon(this.home.weapon);
    }
  }

  return api;
})();
