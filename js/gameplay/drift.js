// Drift night
// Sixty seconds on the ice of Glacier Plaza. Sliding sideways earns points; keep one slide going and it is
// worth more and more, but only counts once it ends cleanly. A crash throws the open slide away.

const DriftNight = (() => {
  const TIME = 60;
  const HALF = 27;          // half the width of the rink
  const LINK = 1.1;         // seconds to start the next slide before the chain is banked
  const MEDALS = [['GOLD', 9000, 1200, 300], ['SILVER', 5000, 600, 150], ['BRONZE', 2200, 250, 75]]; // name, points, first prize, prize after that
  const money = (n) => '$' + Math.round(n).toLocaleString();
  const points = (n) => Math.round(n).toLocaleString();

  const api = {
    MEDALS,
    active: null,
    best: 0,
    medal: 3,   // index of the best medal so far, 3: none

    ring() { return Shops.list.find((s) => s.kind === 'drift'); },

    start(game) {
      if (this.active) return;
      if (Missions.active || YetiPhone.fare) return void game.hud.notify('Finish what you are doing first');
      if (Police.wanted > 0) return void game.hud.notify('Lose the police first. Nobody drifts with sirens on');
      const car = game.currentCar, r = this.ring();
      car.pos.set(r.cx, World.groundAt(r.cx, r.cz + 17), r.cz + 17);
      Object.assign(car, { yaw: Math.PI, speed: 0, vlat: 0, yawRate: 0, nitro: 1 });
      car.updateTransform();
      game.camYaw = Math.PI;
      this.active = { car, t: -3.2, score: 0, chain: 0, slide: 0, mult: 1, gap: 0, off: 0, health: car.health, beep: 4 };
      // Nobody strolls across the ice during a run
      for (const p of game.peds) if (!p.dead && !p.missionEnemy && Math.abs(p.pos.x - r.cx) < HALF + 3 && Math.abs(p.pos.z - r.cz) < HALF + 3) p.place(World.randomSidewalkPoint());
      this.panel(true);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('drift_night', game);
      game.hud.help('Slide sideways to score. Keep the slide going to raise the multiplier. Crashing loses the open slide.', 7);
    },

    stop(why) {
      if (!this.active) return;
      this.active = null;
      this.panel(false);
      if (why) Game.hud.notify(why);
    },

    bank() {
      const a = this.active;
      if (a.chain >= 60) {
        a.score += a.chain;
        if (a.chain >= 900) { if (Sound.sting) Sound.sting('cash'); this.cheer = 1.6; }
        this.flash(`+${points(a.chain)}`);
      }
      a.chain = a.slide = a.gap = 0;
      a.mult = 1;
    },

    // While the lights count down the car stays put
    holds(car) { return !!this.active && this.active.car === car && this.active.t < 0; },

    update(dt) {
      this.cheer = Math.max(0, (this.cheer || 0) - dt);
      const a = this.active;
      if (!a) return;
      const g = Game, { car } = a, r = this.ring();
      if (!g.driving || g.currentCar !== car || car.destroyed) return this.stop('Drift contest over. You left the car');
      if (Police.wanted > 0) return this.stop('The police broke up the drift contest');
      const before = a.t;
      a.t += dt;
      if (a.t < 0) {
        const n = Math.ceil(-a.t);
        if (n !== a.beep && n <= 3) { a.beep = n; this.flash(String(n)); if (Sound.ui) Sound.ui(); }
        return this.draw();
      }
      if (before < 0) { this.flash('GO!'); Sound.horn(); }

      const v = Math.abs(car.speed), side = Math.abs(car.vlat);
      const inside = Math.abs(car.pos.x - r.cx) < HALF && Math.abs(car.pos.z - r.cz) < HALF;
      if (car.health < a.health - 1.5) {
        if (a.chain > 100) this.flash('Crash! Slide lost');
        a.chain = a.slide = 0;
        a.mult = 1;
      }
      a.health = car.health;
      a.off = inside ? 0 : a.off + dt;
      if (a.off > 6) return this.stop('Drift contest over. You left the ice');

      if (inside && side > 2 && v > 4.5) {
        a.slide += dt;
        a.gap = 0;
        a.mult = Math.min(5, 1 + Math.floor(a.slide / 2));
        a.chain += side * Math.min(v, 22) * 0.55 * a.mult * dt;
      } else if (a.chain) {
        a.gap += dt;
        if (a.gap > LINK) this.bank();
      }
      if (a.t >= TIME) { this.bank(); return this.finish(); }
      this.draw();
    },

    finish() {
      const g = Game, score = Math.round(this.active.score), won = MEDALS.findIndex((m) => score >= m[1]);
      const record = score > this.best;
      this.best = Math.max(this.best, score);
      this.stop();
      this.cheer = 4;
      let sub = `${points(score)} points`;
      if (won >= 0) {
        const [name, , first, again] = MEDALS[won], prize = won < this.medal ? first : again;
        this.medal = Math.min(this.medal, won);
        g.cash += prize;
        sub += ` · ${money(prize)}`;
        g.hud.banner(name.toUpperCase(), sub, 'pass', 4);
        if (Sound.sting) Sound.sting('pass');
      } else {
        g.hud.banner('TIME', `${sub} · ${points(MEDALS[2][1])} for bronze`, 'stunt', 4);
      }
      if (record && score > 0) g.hud.notify(`New best score: ${points(score)}`);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('drift_night', g);
      g.autosave();
    },

    serialize() { return { best: this.best, medal: this.medal }; },
    restore(saved) { this.best = (saved && saved.best) || 0; this.medal = saved && saved.medal >= 0 ? saved.medal : 3; },

    prompt() { return this.best ? `Drift Contest (Best ${points(this.best)})` : 'Drift Contest: 60 Seconds'; },

    // ---------------------------------------------------- what the player sees
    panel(on) {
      if (!U.hasDOM()) return;
      let box = U.el('fc-drift');
      if (!box) {
        box = document.createElement('div');
        box.id = 'fc-drift';
        box.innerHTML = '<div class="fc-drift-row"><span data-d="time"></span><b data-d="score"></b><em data-d="mult"></em></div><i><u></u></i><div data-d="chain"></div>';
        document.body.appendChild(box);
      }
      box.classList.toggle('is-in', on);
      if (on) this.draw();
    },
    draw() {
      const a = this.active, box = U.hasDOM() && U.el('fc-drift');
      if (!a || !box) return;
      const put = (k, v) => { const n = box.querySelector(`[data-d="${k}"]`); if (n.textContent !== v) n.textContent = v; };
      put('time', String(Math.ceil(TIME - Math.max(0, a.t))));
      put('score', points(a.score));
      put('mult', 'x' + a.mult);
      if (!(this._flashT > 0)) put('chain', a.chain > 20 ? '+' + points(a.chain) : a.off > 0.5 ? 'Back on the ice!' : '');
      const next = MEDALS.slice().reverse().find((m) => a.score < m[1]) || MEDALS[0];
      box.querySelector('u').style.width = Math.min(100, (a.score / next[1]) * 100) + '%';
      this._flashT = Math.max(0, (this._flashT || 0) - 0.016);
    },
    flash(text) {
      const box = U.hasDOM() && U.el('fc-drift');
      if (!box) return;
      box.querySelector('[data-d="chain"]').textContent = text;
      this._flashT = 0.7;
    },

    // ---------------------------------------------------- the place
    build(shops, block) {
      const { cx, cz } = block, y = World.CURB;
      const g = new THREE.Group();
      g.position.set(cx, y, cz);
      const mat = (c, more) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(c), roughness: 0.6 }, more));
      const dark = mat(0x1b222b), pale = mat(0x9aa6b2);
      const glow = (c) => Env.night(mat(c, { emissive: U.C(c) }), 1.8, 0.45);
      const blue = glow(0x5fe0ff), pink = glow(0xff5fae);
      const box = (x, yy, z, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy + h / 2, z); o.castShadow = h > 0.3; g.add(o); return o; };
      // Boards round three sides, open towards the street in front
      for (const [x, z, w, d, m] of [[0, -28.4, 56, 0.4, blue], [-28.4, 0, 0.4, 56, pink], [28.4, 0, 0.4, 56, pink]]) {
        box(x, 0, z, w, 0.95, d, dark);
        box(x, 0.95, z, w + 0.05, 0.1, d + 0.06, m);
        World.addCollider(cx + x, cz + z, w, d + 0.1, 1.05);
      }
      // The way in
      for (const s of [-1, 1]) { box(s * 7, 0, 28.6, 0.5, 6, 0.5, dark); box(s * 7, 0.4, 28.9, 0.12, 5.2, 0.08, s < 0 ? pink : blue); World.addCollider(cx + s * 7, cz + 28.6, 0.6, 0.6, 6); }
      box(0, 5.6, 28.6, 14.6, 0.5, 0.6, dark);
      const sign = shops.makeSign('DRIFT NIGHT', '#0d1622', '#e6f1f9', 7.2, 1.2, null, 0xff5fae);
      sign.position.set(0, 6.9, 28.7);
      g.add(sign);
      // Two lamp frames, and tyres to hide behind
      for (const s of [-1, 1]) { box(s * 27, 0, -27, 0.3, 7, 0.3, dark); box(s * 27, 6.6, -27, 2.4, 0.5, 0.5, pale); box(s * 27, 6.5, -26.7, 2.1, 0.1, 0.1, blue); }
      for (const [x, z] of [[-12, -29.6], [4, -29.6], [15, -29.6]]) for (let i = 0; i < 3; i++) box(x + i * 0.9, 0, z, 0.8, 0.5, 0.8, dark);
      // The crowd behind the boards
      this.crowd = [[-9, 11], [-6.6, 12], [-3, 13], [1, 14], [6, 15], [9, 16], [12.5, 17]].map(([x, seed]) => shops.spawnShopYeti(g, x, -30.2, 0, seed * 37, null, 'crowd')).filter(Boolean);
      for (const p of this.crowd) p.rig.mesh.position.y = 0;
      shops.group.add(g);
      shops.list.push({ id: 'drift', kind: 'drift', name: 'Drift Night', x: cx, z: cz + 20, cx, cz, radius: 9, carOnly: true, blipColor: '#ff5fae' });
    },

    // People at the boards jump when a slide is worth cheering for
    pose(npc, t) {
      const loud = this.cheer > 0 ? 1 : this.active && this.active.chain > 400 ? 0.5 : 0, b = npc.rig.b;
      npc.rig.mesh.position.y = Math.abs(Math.sin(t * 6 + npc.phase * 3)) * 0.22 * loud;
      if (!loud || !b) return;
      b.shoulderL.rotation.set(-0.2, 0, 2.2 + Math.sin(t * 9 + npc.phase) * 0.3);
      b.shoulderR.rotation.set(-0.2, 0, -2.2 - Math.sin(t * 9 + npc.phase) * 0.3);
    }
  };
  return api;
})();
