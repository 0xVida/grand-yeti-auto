// Shop moments
// Short acted scenes for everything Lofi can do in a shop: eat, fill up, respray, sit in the spa chair,
// try a gun, change clothes, crack an ATM, sleep. They run on the story player (js/gameplay/story.js),
// so a tap, SPACE or SKIP ends them, and what was bought is applied either way.

const ShopScenes = (() => {
  const { turn } = Story.kit;
  const wave = (t, speed, amount) => Math.sin(t * speed) * amount;

  // ---------------------------------------------------------------- acting
  Object.assign(Story.kit.GESTURES, {
    // Brings a slice up, bites, chews, lowers it a little
    eat(b, w, t) {
      const up = 0.5 + 0.5 * Math.sin(t * 2.6);
      turn(b.shoulderR, U.lerp(-0.62, -0.98, up), 0.48, U.lerp(-0.05, -0.36, up), w);
      turn(b.elbowR, U.lerp(-1.35, -1.98, up), 0, 0, w);
      turn(b.wristR, 0.25, -0.5, 0, w);
      turn(b.head, 0.10 * up + wave(t, 13, 0.035) * (1 - up), 0, 0, w);
      turn(b.shoulderL, -0.62, 0.1, 0.1, w); turn(b.elbowL, -1.05, 0, 0, w);
    },
    belly(b, w, t) {
      for (const [s, k] of [['L', 1], ['R', -1]]) {
        turn(b['shoulder' + s], -0.18 + wave(t, 5, 0.06), -k * 0.62, k * 0.10, w);
        turn(b['elbow' + s], -1.55 + wave(t, 5, 0.08), 0, 0, w);
      }
      turn(b.head, -0.16, 0, 0, w);
    },
    // One hand on the nozzle, the other on the roof of the car
    pump(b, w, t) {
      turn(b.spine, 0.16, 0, 0, w);
      turn(b.shoulderR, -0.72, 0.05, -0.06, w); turn(b.elbowR, -0.50, 0, 0, w); turn(b.wristR, 0.1, 0, 0, w);
      turn(b.shoulderL, -1.22, 0, 0.30, w); turn(b.elbowL, -0.35, 0, 0, w);
      turn(b.head, 0.16 + wave(t, 1.3, 0.05), wave(t, 0.9, 0.2), 0, w);
    },
    relax(b, w, t) {
      turn(b.spine, -0.16, 0, 0, w);
      turn(b.head, -0.30 + wave(t, 1.1, 0.03), 0, 0, w);
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -0.30, 0, k * 0.36, w); turn(b['elbow' + s], -1.00, 0, 0, w); }
    },
    // Working on someone's fur with both hands
    groom(b, w, t) {
      turn(b.spine, 0.12, wave(t, 1.6, 0.08), 0, w);
      turn(b.shoulderR, -1.25 + wave(t, 7, 0.12), 0.1, -0.05 + wave(t, 3.2, 0.12), w); turn(b.elbowR, -0.72 + wave(t, 7, 0.12), 0, 0, w);
      turn(b.shoulderL, -1.18 - wave(t, 7, 0.12), -0.1, 0.05, w); turn(b.elbowL, -0.80 - wave(t, 7, 0.12), 0, 0, w);
      turn(b.head, 0.22, 0, 0, w);
    },
    give(b, w, t) {
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -1.02, 0, k * 0.02, w); turn(b['elbow' + s], -0.42 + wave(t, 2, 0.03), 0, 0, w); }
      turn(b.spine, 0.14, 0, 0, w);
    },
    type(b, w, t) {
      turn(b.spine, 0.10, 0, 0, w); turn(b.head, 0.12, 0, 0, w);
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -0.92 + wave(t + k, 15, 0.05), 0, k * 0.0, w); turn(b['elbow' + s], -0.85 + wave(t + k * 0.7, 17, 0.09), 0, 0, w); }
    },
    browse(b, w, t) {
      turn(b.shoulderR, -1.30, 0, -0.05 + wave(t, 2.6, 0.22), w); turn(b.elbowR, -0.45, 0, 0, w);
      turn(b.shoulderL, 0.05, 0, 0.12, w); turn(b.elbowL, -0.5, 0, 0, w);
      turn(b.head, 0.06, wave(t, 2.6, 0.24), 0, w);
    },
    show(b, w) {
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -0.10, 0, k * 0.85, w); turn(b['elbow' + s], -0.55, 0, 0, w); }
      turn(b.head, -0.05, 0, 0, w);
    },
    stretch(b, w, t) {
      turn(b.spine, -0.14 + wave(t, 1.8, 0.04), 0, 0, w); turn(b.head, -0.25, 0, 0, w);
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -2.75, 0, k * 0.30, w); turn(b['elbow' + s], -0.55, 0, 0, w); }
    },
    sleep(b, w, t) {
      const breath = wave(t, 1.5, 0.025);
      turn(b.spine, breath, 0, 0, w); turn(b.head, 0.10, 0.35, 0, w);
      for (const [s, k] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + s], -0.12, -k * 0.35, k * 0.12, w); turn(b['elbow' + s], -1.35 + breath, 0, 0, w); turn(b['hip' + s], 0, 0, 0, w); turn(b['knee' + s], 0.06, 0, 0, w); }
    }
  });

  // ---------------------------------------------------------------- sounds
  // Small made-up noises: [filter, frequency, sharpness, loudness, seconds]
  const NOISES = {
    crunch: ['bandpass', 1500, 1.2, 0.16, 0.09],
    spray: ['highpass', 2600, 0.6, 0.05, 2.2],
    pump: ['lowpass', 240, 1.5, 0.30, 3.4],
    cloth: ['bandpass', 900, 0.7, 0.09, 0.32],
    brush: ['bandpass', 2300, 1.0, 0.05, 0.22],
    water: ['lowpass', 900, 3.0, 0.10, 1.6],
    metal: ['bandpass', 3200, 6.0, 0.22, 0.08]
  };
  function noise(kind, delay = 0) {
    if (!Sound.ctx || Sound.muted || !Sound.noiseBuf) return;
    const [type, freq, q, loud, len] = NOISES[kind];
    const at = Sound.ctx.currentTime + delay;
    const src = Sound.noise(true), f = Sound.ctx.createBiquadFilter(), g = Sound.ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const peak = loud * Math.min(1, 0.25 + (Cutscene._savedMasterVol === null ? Sound.volume : Cutscene._savedMasterVol));
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(0.12, len * 0.2));
    g.gain.setValueAtTime(peak, at + len * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(Sound.ctx.destination);
    src.start(at); src.stop(at + len + 0.05);
  }
  function beep(freq, delay = 0, len = 0.07) {
    if (!Sound.ctx || Sound.muted) return;
    const at = Sound.ctx.currentTime + delay, o = Sound.ctx.createOscillator(), g = Sound.ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.035 * Math.min(1, 0.25 + Sound.volume), at); g.gain.linearRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(Sound.ctx.destination); o.start(at); o.stop(at + len);
  }

  // ---------------------------------------------------------------- props
  const mat = (hex, more = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(hex), roughness: 0.6 }, more));

  function nozzle() {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.06), mat(0x222a33)); grip.position.set(0, -0.02, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.20), mat(0xdc2626)); body.position.set(0, 0.06, 0.09);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.30, 8).rotateX(Math.PI / 2), mat(0xdfe6ee, { metalness: 0.8, roughness: 0.25 })); spout.position.set(0, 0.05, 0.32); spout.rotation.x = 0.2;
    g.add(grip, body, spout);
    return g;
  }

  let dot = null;
  function softDot() {
    if (dot) return dot;
    const c = Tex.canvas(64, 64), x = c.getContext('2d'), fade = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.45, 'rgba(255,255,255,0.45)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = fade; x.fillRect(0, 0, 64, 64);
    return (dot = new THREE.CanvasTexture(c));
  }

  // A cloud of soft puffs that grows and fades. `at` is in the scene's own frame.
  function mist(s, hex, points, size = 0.5, life = 2.2) {
    for (const [i, p] of points.entries()) {
      const m = new THREE.SpriteMaterial({ map: softDot(), color: U.C(hex), transparent: true, opacity: 0, depthWrite: false });
      const puff = new THREE.Sprite(m);
      puff.position.set(...s.world(...p));
      s.add(puff);
      const start = s.t + i * 0.09;
      s.each(() => {
        const k = U.clamp((s.t - start) / life, 0, 1);
        puff.scale.setScalar(size * (1.4 + k * 3.4));
        puff.position.y += 0.002;
        m.opacity = Math.sin(k * Math.PI) * 0.42;
      });
    }
  }

  function bills(s, x, y, z) {
    const m = mat(0x4d9a62, { side: THREE.DoubleSide });
    for (let i = 0; i < 22; i++) {
      const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.06), m);
      s.add(bill);
      const a = (i * 2.4) % 1 - 0.5, born = s.t + i * 0.05, up = 0.5 + ((i * 7) % 5) * 0.16;
      s.each(() => {
        const k = s.t - born;
        bill.visible = k > 0;
        if (k <= 0) return;
        const h = Math.max(0.03, y + up * k - 1.5 * k * k);
        bill.position.set(...s.world(x + a * k * 0.9, h, z + 0.15 + k * (0.55 + (i % 3) * 0.16)));
        if (h > 0.03) bill.rotation.set(k * 7 + i, k * 5, i); else bill.rotation.set(-Math.PI / 2, 0, i);
      });
    }
  }

  // ---------------------------------------------------------------- scenes
  const shopOf = (kind) => Shops.list.find((it) => it.kind === kind);
  const inShop = (s, shop) => s.frame(shop.x, World.groundAt(shop.x, shop.z) - 0.15, shop.z, shop.yaw || 0);

  const SCENES = {
    eat(s, d) {
      inShop(s, shopOf('food'));
      const marco = s.staff(Shops.marco, 'marco');
      const lofi = s.hero(-1.15, -0.30, Math.PI);
      marco.act('give');
      const slice = Story.prop('slice');
      slice.position.set(0.05, -0.11, 0.04);
      return [
        { dur: 1.7, cam: [[-3.3, 1.85, 0.9], [-1.0, 1.25, -1.35], 44], to: [[-3.0, 1.8, 0.8], [-1.0, 1.28, -1.35], 41] },
        { dur: 3.4, cam: [[-2.75, 1.62, 2.2], [-4.95, 1.12, 0.95], 38], to: [[-2.95, 1.55, 2.05], [-4.95, 1.14, 0.95], 34], on: () => {
          d.apply();
          lofi.at(...s.world(-4.95, 0.15, 0.78), s.yaw(0));
          lofi.state = { sit: true, isPlayer: true, weapon: 'fist' };
          lofi.act('eat');
          s.attach(lofi.rig.b.wristR, slice);
          for (const at of [0.7, 1.0, 1.25, 3.0]) noise('crunch', at);
        } },
        { dur: 1.7, cam: [[-3.85, 1.42, 1.75], [-4.95, 1.30, 0.8], 30], to: [[-3.95, 1.40, 1.65], [-4.95, 1.32, 0.8], 27], on: () => { slice.visible = false; lofi.act('belly'); } }
      ];
    },

    fuel(s, d) {
      const shop = d.shop || shopOf('fuel'), car = d.car;
      s.frame(shop.x, World.groundAt(shop.x, shop.z - 1.4) - 0.0, shop.z - 1.4, 0);
      const spot = s.world(-1.95, 0, 1.6);
      car.pos.set(spot[0], World.groundAt(spot[0], spot[2]), spot[2]);
      car.yaw = 0; car.speed = 0; car.vlat = 0; car.yawRate = 0;
      car.updateTransform();
      const rear = 1.6 - car.halfL * 0.62;
      const guy = s.staff(shop.attendant, 'attendant');
      if (shop.attendant.nozzle) shop.attendant.nozzle.visible = false;
      guy.at(-3.55, 0.02, 3.5, 2.6).act('arms');
      const lofi = s.hero(-1.95 - car.halfW - 0.62, rear, Math.PI / 2);
      lofi.act('pump');
      const tool = nozzle();
      tool.position.set(0, -0.07, 0.02); tool.rotation.x = 0.95;
      s.attach(lofi.rig.b.wristR, tool);
      // The hose hangs from the pump to the nozzle
      const hose = s.add(new THREE.Mesh(new THREE.BufferGeometry(), mat(0x12171d, { roughness: 0.9 })));
      const from = new THREE.Vector3(...s.world(-4.14, 1.2, 0.55)), to = new THREE.Vector3(), mid = new THREE.Vector3();
      s.each(() => {
        tool.updateWorldMatrix(true, false);
        tool.getWorldPosition(to);
        mid.lerpVectors(from, to, 0.5); mid.y = Math.min(from.y, to.y) - 0.75;
        hose.geometry.dispose();
        hose.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 14, 0.024, 6);
      });
      s.after(() => hose.geometry.dispose());
      const lx = -1.95 - car.halfW;
      return [
        { dur: 2.2, cam: [[lx - 1.35, 1.75, rear - 2.6], [lx - 0.3, 1.0, rear + 0.4], 44], to: [[lx - 1.15, 1.6, rear - 2.2], [lx - 0.3, 1.02, rear + 0.4], 41], on: () => { noise('metal', 0.1); noise('pump', 0.3); } },
        { dur: 1.7, cam: [[lx - 0.75, 1.40, rear + 1.15], [lx - 0.20, 0.98, rear + 0.05], 36], to: [[lx - 0.70, 1.36, rear + 1.05], [lx - 0.20, 0.98, rear + 0.05], 33], on: d.apply },
        { dur: 1.7, cam: [[1.1, 1.75, rear + 2.3], [lx - 0.5, 1.30, rear], 38], to: [[0.9, 1.7, rear + 2.1], [lx - 0.5, 1.32, rear], 35], on: () => { noise('metal', 0.9); beep(1180, 1.2); } }
      ];
    },

    // The dealer hands over the keys, a slow look at the car, and Lofi showing off
    car(s, d) {
      const shop = shopOf('cars'), car = d.car, y = shop.floorY;
      s.frame(shop.x, y, shop.z, 0);
      const dealer = s.staff(shop.attendant, 'dealer');
      dealer.at(0.72, 0.15, 3.92, -1.5).act('give'); // staff stand in the shop's own frame
      const lofi = s.hero(-0.28, 1.32, 1.55);
      lofi.act('give');
      const keys = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14), mat(0xdfe6ee, { metalness: 0.8, roughness: 0.3 })), fob = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.025), mat(0x12171d));
      fob.position.y = -0.08; keys.add(ring, fob); keys.position.set(0, -0.13, 0.04);
      s.attach(dealer.rig.b.wristR, keys);
      const flash = () => { if (car.updateLights) { beep(1500, 0, 0.06); beep(1500, 0.14, 0.06); } };
      const L = car.halfL, W = car.halfW, cz = shop.floorZ - shop.z;
      return [
        { dur: 2.0, cam: [[0.55, 1.65, 4.3], [0.22, 1.25, 1.3], 40], to: [[0.4, 1.6, 3.9], [0.22, 1.28, 1.3], 37], on: () => { noise('metal', 0.9); s.at(1.1, () => { lofi.rig.b.wristR.add(keys); dealer.act('hip'); }); } },
        { dur: 2.4, cam: [[-W - 3.0, 0.85, cz + L + 1.6], [0, 0.65, cz], 44], to: [[W + 2.6, 1.05, cz + L + 2.0], [0, 0.65, cz], 42], on: () => { d.apply(); flash(); } },
        { dur: 2.0, cam: [[1.9, 1.5, 4.0], [-0.1, 1.15, 0.8], 42], to: [[1.5, 1.45, 3.6], [-0.1, 1.2, 0.8], 39], on: () => { lofi.at(...s.world(-0.1, 0.02, 1.25), s.yaw(0.3)); lofi.act('show'); s.at(1.0, () => lofi.act('hip')); } }
      ];
    },

    spray(s, d) {
      const shop = d.shop, car = d.car;
      s.frame(shop.x, World.groundAt(shop.x, shop.z), shop.z, shop.yaw);
      const spot = s.world(0, 0, -0.4);
      car.pos.set(spot[0], World.groundAt(spot[0], spot[2]), spot[2]);
      car.yaw = s.yaw(0); car.speed = 0; car.vlat = 0; car.yawRate = 0;
      car.updateTransform();
      const from = car.paint.color.clone(), to = U.C(d.color);
      const L = car.halfL, W = car.halfW;
      let painting = 0;
      s.each((dt) => { if (painting) { painting = Math.min(1, painting + dt / 2.4); car.paint.color.lerpColors(from, to, painting); } });
      s.after(() => car.paint.color.copy(to));
      return [
        { dur: 1.5, cam: [[3.0, 1.9, 11.0], [0, 1.6, 2.0], 46], to: [[2.5, 1.8, 10.2], [0, 1.6, 2.0], 44], on: () => { Shops.sprayBusy = 4.6; Shops.activeSpray = shop; noise('metal', 0.2); } },
        { dur: 2.9, cam: [[W + 1.9, 1.75, L + 1.0], [0, 0.75, -0.4], 52], to: [[-W - 1.2, 1.95, L + 1.3], [0, 0.75, -0.4], 50], on: () => {
          painting = 0.001;
          noise('spray', 0); noise('spray', 0.9);
          mist(s, d.color, [[W + 0.4, 0.9, 1.2], [-W - 0.4, 1.0, 0.4], [W + 0.3, 1.3, -0.6], [0, 1.7, 0.6], [-W - 0.3, 0.7, -1.4], [W + 0.4, 0.8, -1.8], [0, 1.4, L - 0.2], [-0.6, 1.8, -1.2]], 0.55, 1.9);
        } },
        { dur: 1.8, cam: [[-3.2, 1.35, 9.2], [0, 0.9, 1.0], 42], to: [[-2.6, 1.3, 8.4], [0, 0.9, 1.0], 39], on: () => { painting = Math.max(painting, 0.98); d.apply(); Shops.sprayBusy = 0; } }
      ];
    },

    spa(s, d) {
      const shop = shopOf('spa');
      inShop(s, shop);
      const stylist = s.staff(shop.attendant, 'stylist');
      const lofi = s.hero(4.10, 0.6, Math.PI / 2);
      lofi.at(...s.world(4.12, 0.36, 0.6), s.yaw(Math.PI / 2));
      lofi.state = { sit: true, isPlayer: true, weapon: 'fist' };
      lofi.act('relax');
      stylist.at(3.15, 0.18, 0.6, Math.PI / 2).act('groom');
      // Towel round the shoulders
      const towel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 8, 18).rotateX(Math.PI / 2), mat(0xfaf5f0, { roughness: 0.95 }));
      towel.scale.set(0.95, 1.1, 0.85); towel.position.set(0, 0.42, 0.0);
      s.attach(lofi.rig.b.spine, towel);
      s.each(() => { if (towel.parent !== lofi.rig.b.spine) lofi.rig.b.spine.add(towel); });
      return [
        { dur: 2.0, cam: [[2.2, 1.95, 3.0], [3.9, 1.15, 0.6], 42], to: [[2.5, 1.85, 2.8], [3.95, 1.18, 0.6], 39], on: () => { for (const at of [0.2, 0.6, 1.0, 1.4, 1.8]) noise('brush', at); } },
        { dur: 2.3, cam: [[5.05, 1.78, 2.2], [4.02, 1.58, 0.6], 44], to: [[5.05, 1.75, 2.0], [4.02, 1.62, 0.6], 40], on: () => {
          noise('water', 0); noise('brush', 0.9); noise('brush', 1.4);
          mist(s, 0xffffff, [[4.2, 1.5, 0.9], [4.0, 1.7, 0.4], [4.3, 1.8, 0.7], [3.9, 1.4, 0.8]], 0.30, 1.7);
          s.at(1.05, d.apply);
        } },
        { dur: 2.1, cam: [[1.2, 1.75, 4.1], [1.4, 1.27, 1.0], 47], to: [[1.25, 1.72, 3.6], [1.4, 1.36, 1.0], 44], on: () => {
          towel.visible = false;
          lofi.at(...s.world(1.4, 0.19, 1.0), s.yaw(-0.9));
          lofi.state = { isPlayer: true, weapon: 'fist' };
          lofi.spin(1.5, s.yaw(0.12)); lofi.act('show');
          s.at(1.2, () => lofi.act('hip'));
        } }
      ];
    },

    guns(s, d) {
      const shop = shopOf('guns');
      inShop(s, shop);
      const smith = s.staff(shop.attendant, 'gunsmith');
      const lofi = s.hero(0, -0.30, Math.PI);
      smith.act('give');
      const p = s.game.player;
      const shots = [
        { dur: 1.5, cam: [[1.7, 1.85, 0.9], [-0.1, 1.35, -1.9], 42], to: [[1.45, 1.8, 0.7], [-0.1, 1.38, -1.9], 39], on: () => {
          shop.serveBox.visible = true; shop.serveBoxT = 2.2; noise('metal', 0.5);
        } }
      ];
      if (d.armor) {
        shots.push({ dur: 1.9, cam: [[1.2, 1.80, 2.1], [0, 1.42, 0], 44], to: [[1.0, 1.75, 1.9], [0, 1.48, 0], 40], on: () => {
          d.apply(); noise('cloth', 0.1); noise('cloth', 0.5);
          lofi.at(...s.world(0, 0.19, 0), s.yaw(0.35)); lofi.act('belly');
        } });
        return shots;
      }
      const armed = (more) => Object.assign({ isPlayer: true, weapon: d.key, recoil: 0, reloadT: 0, aimPitch: 0.04 }, more);
      shots.push({ dur: 1.9, cam: [[1.2, 1.80, 2.1], [0.10, 1.52, 0], 44], to: [[1.0, 1.76, 1.9], [0.10, 1.56, 0], 40], on: () => {
        d.apply();
        lofi.act(null);
        p.selectWeapon(d.key);
        s.home.weapon = d.key; // keep the new gun out afterwards
        lofi.at(...s.world(0, 0.19, 0), s.yaw(0.9));
        lofi.state = armed({ aim: true });
        noise('metal', 0.15);
      } });
      shots.push({ dur: 1.5, cam: [[0.95, 1.70, 1.55], [0.1, 1.46, 0.1], 44], to: [[0.9, 1.66, 1.45], [0.1, 1.46, 0.1], 41], on: () => {
        lofi.state = armed({ aim: false, reloadT: 1 });
        s.each(() => { lofi.state.reloadT = Math.max(0, 1 - s.shotT / 1.2); });
        if (Sound.reload) Sound.reload();
      } });
      return shots;
    },

    clothes(s, d) {
      if (d.home) {
        const h = shopOf('home');
        inShop(s, h);
      } else {
        const shop = shopOf('clothes');
        inShop(s, shop);
        s.staff(shop.attendant, 'stylist').act('hip');
      }
      // The rail he browses, and an open spot to show off
      const rail = d.home ? [-4.15, 1.42, -Math.PI / 2] : [3.7, 0.9, Math.PI / 2];
      const show = d.home ? [-1.2, 1.2] : [0, 1.0];
      const side = Math.sign(rail[0]);
      const lofi = s.hero(rail[0], rail[1], rail[2]);
      lofi.act('browse');
      return [
        { dur: 1.6, cam: [[rail[0] - side * 2.0, 1.7, rail[1] + 1.9], [rail[0] + side * 0.3, 1.25, rail[1]], 42], to: [[rail[0] - side * 1.7, 1.65, rail[1] + 1.8], [rail[0] + side * 0.3, 1.28, rail[1]], 39], on: () => { for (const at of [0.2, 0.7, 1.2]) noise('cloth', at); } },
        { dur: 2.5, fadeIn: 0.25, cam: [[show[0] - 0.3, 1.70, show[1] + 3.3], [show[0], 1.26, show[1]], 47], to: [[show[0] - 0.2, 1.68, show[1] + 2.8], [show[0], 1.34, show[1]], 44], on: () => {
          d.apply(); noise('cloth', 0);
          lofi.at(...s.world(show[0], 0.19, show[1]), s.yaw(-1.2));
          lofi.spin(1.7, s.yaw(0.1)); lofi.act('show');
          s.at(1.5, () => lofi.act('hip'));
        } }
      ];
    },

    sleep(s, d) {
      inShop(s, shopOf('home'));
      const lofi = s.hero(-2.35, -2.4, -Math.PI / 2);
      const bed = s.world(-4.05, 0, -2.75);
      lofi.act('sleep');
      lofi.lie = true;
      lofi.at(bed[0], s.origin.y + 0.93, bed[2] + 0.92, s.yaw(0));
      // A blanket over him
      const quilt = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3b82d6, { roughness: 0.95 }));
      quilt.scale.set(0.62, 0.30, 0.98);
      quilt.position.set(...s.world(-4.05, 0.80, -2.05));
      s.add(quilt);
      return [
        { dur: 2.3, fadeOut: 0.8, cam: [[-2.2, 2.15, -0.9], [-4.05, 0.95, -3.0], 44], to: [[-2.35, 2.05, -1.2], [-4.05, 1.0, -3.1], 39] },
        { dur: 2.4, fadeIn: 0.7, cam: [[-1.3, 1.65, 0.1], [-2.45, 1.42, -2.3], 47], to: [[-1.45, 1.7, -0.1], [-2.45, 1.46, -2.3], 44], on: () => {
          d.apply();
          quilt.visible = false;
          lofi.lie = false;
          lofi.at(...s.world(-2.45, 0.19, -2.3), s.yaw(0.5));
          lofi.act('stretch');
          s.at(1.5, () => lofi.act('hip'));
        } }
      ];
    },

    atm(s, d) {
      s.frame(d.shop.x, World.groundAt(d.shop.x, d.shop.z), d.shop.z, 0);
      const lofi = s.hero(0, 0.92, Math.PI);
      lofi.act('type');
      return [
        { dur: 1.9, cam: [[-1.75, 1.85, 2.0], [0.05, 1.42, 0.55], 46], to: [[-1.6, 1.8, 1.85], [0.05, 1.44, 0.55], 43], on: () => { for (let i = 0; i < 9; i++) beep(620 + (i * 173) % 500, 0.15 + i * 0.17, 0.05); } },
        { dur: 1.9, cam: [[2.0, 1.65, 2.3], [0, 1.15, 0.6], 48], to: [[1.8, 1.6, 2.1], [0, 1.18, 0.6], 45], on: () => { d.apply(); bills(s, 0, 0.95, 0.38); beep(1400, 0, 0.12); lofi.act('give'); } }
      ];
    }
  };

  return {
    SCENES,
    // Plays a scene and makes sure the purchase happens exactly once, even when skipped or without a screen.
    play(game, id, data, done) {
      let applied = false;
      Speech.scene(id, data);
      const buy = data.apply || (() => {});
      const once = Object.assign({}, data, { apply: () => { if (!applied) { applied = true; buy(); } } });
      const finish = () => { once.apply(); if (done) done(); };
      if (!Story.playMoment(game, (s) => {
        // The glowing rings at the doors are for playing, not for scenes
        const rings = (Shops.beacons || []).map((b) => b.mesh);
        s.each(() => { for (const r of rings) r.visible = false; });
        s.after(() => { for (const r of rings) r.visible = true; });
        return SCENES[id](s, once);
      }, { car: data.car, done: finish })) finish();
    }
  };
})();
