// Penalties on the snow pitch
// Lofi picks up the ball and somebody walking past offers to keep goal. Five shots each time.
// With nobody around there is no keeper, and no game.

const Penalty = (() => {
  const SHOTS = 5;
  const GOAL = { half: 2.9, high: 2.25 };
  const SPOT = 8.6;         // metres from the goal line
  const CALL = 48;          // how far away a volunteer can be
  const WIN = 3, PER_GOAL = 40, PERFECT = 300;
  const { turn } = Story.kit;
  const ease = (k) => k * k * (3 - 2 * k);
  const money = (n) => '$' + Math.round(n).toLocaleString();

  const api = {
    SHOTS, GOAL,
    state: '',    // asking, coming, aim, flight, result
    keeper: null,

    get active() { return !!this.state; },
    get playing() { return this.state === 'aim' || this.state === 'flight' || this.state === 'result'; },
    pitch() { return Shops.list.find((s) => s.kind === 'pitch'); },

    // ---------------------------------------------------- finding a keeper
    begin(game) {
      if (this.active) { this.end('You put the ball back'); return; }
      if (Missions.active || YetiPhone.fare) return void game.hud.notify('Finish what you are doing first');
      if (Police.wanted > 0) return void game.hud.notify('Not with the police after you');
      this.state = 'asking';
      this.t = 0;
      this.look = 0;
      if (typeof SideGigs !== 'undefined') SideGigs.complete('penalty', game);
      if (!this.ask()) game.hud.notify('You need a keeper. Wait for somebody to walk past');
    },

    ask() {
      const p = this.pitch(), at = { x: p.x, z: p.goalZ + SPOT };
      const free = Game.peds.filter((q) => q.kind === 'civ' && !q.dead && !q.inCar && !q.missionEnemy && !q.cabbie && (q.state === 'walk' || q.state === 'hangout' || q.state === 'sit') && Math.hypot(q.pos.x - at.x, q.pos.z - at.z) < CALL);
      const ped = free.sort((a, b) => Math.hypot(a.pos.x - at.x, a.pos.z - at.z) - Math.hypot(b.pos.x - at.x, b.pos.z - at.z))[0];
      if (!ped) return false;
      ped.releaseBench();
      ped.state = 'keeper';
      ped.quietUntil = 0;
      this.keeper = ped;
      this.skill = { gramps: 0.8, denise: 0.75, mike: 0.65, kev: 0.55, tasha: 0.5, nana: 0.5 }[ped.voice] || 0.5;
      this.state = 'coming';
      this.t = 0;
      // Round by the gate, then to the goal line
      this.path = [[p.x, p.gateZ + 2.5], [p.x, p.gateZ - 2], [p.x + 3.4, p.goalZ + 4], [p.x, p.goalZ + 0.35]];
      if (ped.pos.z < p.gateZ + 1) this.path.unshift([p.x + (ped.pos.x < p.x ? -1 : 1) * 13.4, p.gateZ + 2.5]);
      if (!ped.say('goal')) Speech.say(ped.voice, 'goal', { actor: ped, dist: Math.min(12, ped.pos.distanceTo(Game.player.pos)) });
      Game.hud.notify('Somebody wants to keep goal');
      return true;
    },

    // Called by the citizen itself every step
    brain(ped) {
      if (ped !== this.keeper || !this.active) { ped.state = 'walk'; return { speed: 0, desiredYaw: null }; }
      if (this.state !== 'coming') return { speed: 0, desiredYaw: 0 };
      const [x, z] = this.path[0], dx = x - ped.pos.x, dz = z - ped.pos.z, gap = Math.hypot(dx, dz);
      if (gap < (this.path.length > 1 ? 1.1 : 0.4)) {
        this.path.shift();
        this.leg = 0;
        if (!this.path.length) this.ready();
        return { speed: 0, desiredYaw: 0 };
      }
      return { speed: Math.min(ped.voice === 'nana' || ped.voice === 'gramps' ? 3.4 : 4.6, 1.2 + gap * 1.6), desiredYaw: Math.atan2(dx, dz) };
    },

    ready() {
      const g = Game, p = this.pitch(), hero = g.player;
      this.shot = 0;
      this.goals = 0;
      this.marks = [];
      hero.vel.set(0, 0, 0);
      hero.selectWeapon('fist');
      g.keys = {};
      g.mouse.left = g.mouse.right = false;
      this.keeper.pos.set(p.x, World.groundAt(p.x, p.goalZ), p.goalZ + 0.35);
      this.keeper.yaw = 0;
      this.next();
      g.hud.help(U.tip('Aim with the movement keys. Hold fire for power, let go to shoot.', 'Aim with the stick. Hold the big button for power, let go to shoot.'), 6);
    },

    next() {
      const p = this.pitch();
      this.state = 'aim';
      this.aim = { x: 0, y: 0.9 };
      this.power = 0;
      this.t = 0;
      p.ball.position.set(p.x, p.y + 0.16, p.goalZ + SPOT);
      this.panel(true);
    },

    // ---------------------------------------------------- shooting
    shoot() {
      const p = this.pitch(), k = this.power, wild = Math.max(0, k - 0.82) * 3.2;
      const jitter = 0.12 + wild * 0.55;
      const x = this.aim.x + (Math.random() - 0.5) * 2 * jitter, y = Math.max(0.12, this.aim.y + (Math.random() - 0.5) * jitter + wild * 1.7);
      const speed = 11 + k * 15, time = SPOT / speed;
      // The keeper guesses from what he sees: the later he moves, the less he covers
      const react = 0.25 - this.skill * 0.12 + Math.random() * 0.1;
      const fooled = Math.random() > 0.46 + this.skill * 0.32;
      const guess = fooled ? -Math.sign(x || 1) * (0.8 + Math.random() * 1.6) : x + (Math.random() - 0.5) * (1.5 - this.skill);
      const cover = Math.max(0, time - react) * (7.2 + this.skill * 3);
      const dive = U.clamp(guess, -cover, cover);
      const inGoal = Math.abs(x) < GOAL.half - 0.08 && y < GOAL.high - 0.08;
      const reachX = Math.abs(x - dive) < 0.8, reachY = y < 1.55 + Math.abs(dive) * 0.02 + this.skill * 0.55;
      const saved = inGoal && reachX && reachY;
      this.kick = { x, y, time, dive, react, saved, goal: inGoal && !saved, from: p.goalZ + SPOT };
      this.shotPower = k;
      this.state = 'flight';
      this.t = -0.28; // the run-up
    },

    settle() {
      const { kick } = this;
      this.shot++;
      this.marks.push(kick.goal);
      if (kick.goal) this.goals++;
      const ped = this.keeper;
      if (Math.random() < 0.75 || kick.saved) Speech.say(ped.voice, kick.saved ? 'save' : 'miss', { actor: ped, dist: 7 });
      if (Sound.sting && kick.goal) Sound.sting('cash');
      this.word = kick.goal ? 'GOAL!' : kick.saved ? 'SAVED!' : 'MISSED!';
      this.state = 'result';
      this.t = 0;
      this.draw();
    },

    finish() {
      const g = Game, won = this.goals >= WIN, cash = won ? this.goals * PER_GOAL + (this.goals === SHOTS ? PERFECT : 0) : 0;
      g.cash += cash;
      g.hud.banner(this.goals === SHOTS ? 'PERFECT' : won ? 'YOU WIN' : 'KEEPER WINS', `${this.goals} of ${SHOTS}${cash ? ' · ' + money(cash) : ''}`, won ? 'pass' : 'stunt', 3.5);
      if (won && Sound.sting) Sound.sting('pass');
      if (typeof SideGigs !== 'undefined') SideGigs.complete('penalty', g);
      this.end();
    },

    end(why) {
      const p = this.pitch(), ped = this.keeper;
      this.state = '';
      this.keeper = null;
      this.panel(false);
      if (p) p.ball.position.set(p.x, p.y + 0.16, p.goalZ + SPOT);
      if (ped && !ped.dead) {
        ped.mesh.rotation.set(0, ped.yaw, 0);
        if (ped.state === 'keeper') {
          ped.block = ped.nearestBlock();
          ped.state = 'walk';
          ped.target.set(p.x, 0, p.gateZ + 3);
        }
      }
      if (why) Game.hud.notify(why);
    },

    // ---------------------------------------------------- every frame, after everybody has moved
    update(dt) {
      if (!this.active) return;
      const g = Game, hero = g.player, p = this.pitch(), ped = this.keeper;
      this.t += dt;
      if (Police.wanted > 0 || hero.dead || g.driving) return this.end('Game over');
      if (ped && (ped.dead || ped.state !== 'keeper')) return this.end('Your keeper left');

      if (this.state === 'asking') {
        hero.rig.b && this.hold(p, hero);
        if (hero.pos.distanceTo(p.ballHome) > 16) return this.end('You put the ball back');
        if ((this.look -= dt) <= 0) { this.look = 0.6; this.ask(); }
        return;
      }
      if (this.state === 'coming') {
        this.hold(p, hero);
        if (hero.pos.distanceTo(p.ballHome) > 18) return this.end('You put the ball back');
        this.leg = (this.leg || 0) + dt;
        if (this.leg > 9) { const [x, z] = this.path[0]; ped.pos.set(x, World.groundAt(x, z), z); } // stuck behind something
        return;
      }

      // Lofi stands behind the ball
      const run = this.state === 'flight' && this.t < 0 ? 1 + this.t / 0.28 : this.state === 'aim' ? 0 : 1;
      hero.pos.set(p.x - 0.45 + run * 0.12, World.groundAt(p.x, p.goalZ + SPOT), p.goalZ + SPOT + 1.75 - run * 1.25);
      hero.yaw = Math.PI;
      hero.vel.set(0, 0, 0);
      hero.mesh.position.copy(hero.pos);
      hero.mesh.rotation.y = hero.yaw;
      hero.rig.animate(dt, { isPlayer: true, speed: this.state === 'flight' && this.t < 0 ? 4 : 0, weapon: 'fist', t: g.elapsed, talkAmt: Speech.mouth(hero) });
      const swing = this.state === 'flight' ? U.clamp((this.t + 0.12) / 0.3, 0, 1) : 0;
      if (swing > 0 && swing < 1) { const k = Math.sin(swing * Math.PI); turn(hero.rig.b.hipR, -1.25 * k, 0, 0, 1); turn(hero.rig.b.spine, 0.18 * k, 0, 0, 1); }

      if (this.state === 'aim') this.steer(dt, g);
      else if (this.state === 'flight') this.fly(p, ped);
      else if (this.t > 1.5) { if (this.shot >= SHOTS) return this.finish(); this.next(); }
      this.poseKeeper(ped, p, dt);
      this.draw();
    },

    // The ball under his arm while he waits
    hold(p, hero) {
      const s = Math.sin(hero.yaw), c = Math.cos(hero.yaw);
      p.ball.position.set(hero.pos.x + c * -0.32 + s * 0.24, hero.pos.y + 0.98, hero.pos.z + s * 0.32 + c * 0.24);
    },

    steer(dt, g) {
      const tc = typeof TouchControls !== 'undefined' && TouchControls.enabled ? TouchControls : { moveX: 0, moveY: 0 };
      const x = (g.keys.d ? 1 : 0) - (g.keys.a ? 1 : 0) + tc.moveX + Pads.x, y = (g.keys.w ? 1 : 0) - (g.keys.s ? 1 : 0) + tc.moveY + Pads.y;
      this.aim.x = U.clamp(this.aim.x + U.clamp(x, -1, 1) * dt * 4.2, -GOAL.half - 0.4, GOAL.half + 0.4);
      this.aim.y = U.clamp(this.aim.y + U.clamp(y, -1, 1) * dt * 2.6, 0.15, GOAL.high + 0.3);
      if (this.t < 0.35) return; // the press that started this must not count
      if (g.mouse.left) { this.charging = true; this.power = Math.min(1, this.power + dt * 0.95); }
      else if (this.charging) { this.charging = false; if (this.power > 0.08) this.shoot(); else this.power = 0; }
    },

    fly(p, ped) {
      const { kick } = this, k = U.clamp(this.t / kick.time, 0, this.kick.goal || !kick.saved ? 1.18 : 1);
      if (this.t < 0) return;
      if (!kick.hit) { kick.hit = true; if (Sound.punch) Sound.punch(true); }
      p.ball.position.set(p.x + kick.x * k, p.y + 0.16 + (kick.y - 0.16) * Math.min(1, k) + Math.sin(Math.min(1, k) * Math.PI) * 0.22, kick.from - SPOT * k);
      p.ball.rotation.x -= 0.4;
      if (this.t > kick.time * (kick.saved ? 1 : 1.18)) this.settle();
    },

    // How he goes for it: a split for the low ones near him, down on it, straight up, or full stretch
    style(kick) {
      const far = Math.abs(kick.dive), y = kick.y;
      if (far < 0.55) return y > 1.35 ? 'leap' : y < 0.65 ? 'smother' : 'block';
      if (far < 1.35 && y < 0.6) return 'split';
      return y < 0.75 ? 'low' : 'high';
    },

    // On his toes between shots, then the whole save: load, flight, landing and back up again
    poseKeeper(ped, p, dt) {
      const { kick } = this, b = ped.rig.b, ground = World.groundAt(p.x, p.goalZ), CENTRE = 0.95, side = kick ? Math.sign(kick.dive) || 1 : 1;
      const live = this.state !== 'aim' && kick;
      if (live && this.t >= 0 || this.state === 'result') kick.clock = (kick.clock || 0) + dt;
      const c = live ? kick.clock || 0 : 0, style = live ? kick.style || (kick.style = this.style(kick)) : '';
      const load = live ? U.clamp((c + 0.12) / Math.max(0.1, kick.react), 0, 1) : 0;
      const u = live ? ease(U.clamp((c - kick.react) / Math.max(0.14, kick.time - kick.react), 0, 1)) : 0;
      const after = live ? Math.max(0, c - kick.time) : 0, fall = ease(U.clamp(after / 0.3, 0, 1)), rise = ease(U.clamp((after - 0.8) / 0.55, 0, 1));
      const w = u * (1 - rise), beat = Game.elapsed * 6.2, idle = live ? 1 - u : 1;

      // Where the middle of his body is, and how far it is tipped over
      let x = Math.sin(Game.elapsed * 2.1) * 0.28 * (live ? 1 - load : 1), y = CENTRE - 0.13 + Math.abs(Math.sin(beat)) * 0.05 * idle - load * (1 - u) * 0.14, lean = 0;
      if (live) {
        const full = { low: 1.42, high: 1.2, split: 0.22, leap: 0.05, smother: 0, block: 0.12 }[style], ty = U.clamp(kick.y, 0.25, 2.1);
        lean = side * full;
        const reach = style === 'low' || style === 'high' ? 1.12 : style === 'split' ? 0.62 * Math.abs(kick.dive) : 0;
        const tx = kick.dive - side * reach * (style === 'split' ? 1 : Math.sin(full));
        const top = style === 'high' ? Math.max(0.75, ty - Math.cos(full) * 1.05) : style === 'low' ? 0.42 : style === 'leap' ? U.clamp(ty - 0.62, 1.05, 1.5) : style === 'split' ? 0.5 : style === 'smother' ? 0.55 : 0.86;
        const down = style === 'high' || style === 'low' ? 0.3 : style === 'leap' ? CENTRE - 0.12 : top;
        const arc = style === 'low' ? Math.sin(u * Math.PI) * 0.16 : 0;
        lean = side * (full + (style === 'high' ? 0.34 * fall : 0)) * w;
        x = U.lerp(x, tx + side * (style === 'high' || style === 'low' ? 0.3 * fall : 0), u) * (1 - rise * 0.75);
        y = U.lerp(U.lerp(y, U.lerp(top, down, fall) + arc + (fall > 0 && fall < 1 ? 0 : 0), u), CENTRE - 0.13, rise) + (style === 'high' ? Math.abs(Math.sin(U.clamp((after - 0.3) / 0.22, 0, 1) * Math.PI)) * 0.07 : 0);
        if (rise > 0 && rise < 1) y -= Math.sin(rise * Math.PI) * 0.22;
      }
      const s = Math.sin(lean), co = Math.cos(lean);
      ped.pos.set(p.x + U.clamp(x, -GOAL.half, GOAL.half), ground, p.goalZ + 0.35);
      ped.yaw = 0;
      ped.mesh.position.set(ped.pos.x - s * CENTRE, ground + y - co * CENTRE, ped.pos.z + (style === 'smother' ? 0.2 * w : 0));
      ped.mesh.rotation.set(0, 0, -lean);

      // Knees bent and hands out while he waits, deeper just before he goes
      const crouch = (0.5 + load * 0.35) * (1 - w) + (rise > 0 && rise < 1 ? Math.sin(rise * Math.PI) * 0.9 : 0), step = Math.sin(beat) * 0.12 * idle;
      for (const [n, k] of [['L', 1], ['R', -1]]) {
        turn(b['hip' + n], -crouch + step * k, 0, k * 0.22, 1);
        turn(b['knee' + n], crouch * 1.75, 0, 0, 1);
        turn(b['ankle' + n], -crouch * 0.75, 0, 0, 1);
        turn(b['shoulder' + n], -0.55, 0, k * (0.95 + Math.sin(beat * 0.5) * 0.06), 1);
        turn(b['elbow' + n], -0.75, 0, 0, 1);
      }
      turn(b.spine, 0.24 * (1 - w), 0, 0, 1);
      if (!live || w <= 0) return this.after(p, ped, dt, rise);

      // Arms go straight at the ball, whatever way up he is
      const bx = p.x + (kick.saved || u < 0.9 ? kick.x : kick.dive * 1.1) - ped.pos.x, by = kick.y - y - 0.35, flatLocal = Math.atan2(bx * co - by * s, bx * s + by * co);
      const stretch = style === 'low' || style === 'high' || style === 'leap', at = stretch ? U.clamp(flatLocal, -0.85, 0.85) : 0;
      const lead = side > 0 ? 'L' : 'R', back = side > 0 ? 'R' : 'L', k = side;
      if (stretch) {
        turn(b['shoulder' + lead], -0.12, 0, Math.PI - at - 0.1 * (lead === 'L' ? 1 : -1), w);
        turn(b['shoulder' + back], -0.12, 0, Math.PI - at + 0.16 * (lead === 'L' ? 1 : -1), w);
        for (const n of ['L', 'R']) turn(b['elbow' + n], -0.1 - fall * 0.35, 0, 0, w);
      } else if (style === 'split') {
        turn(b['shoulder' + lead], -0.5, 0, k * 0.85, w); turn(b['elbow' + lead], -0.15, 0, 0, w);
        turn(b['shoulder' + back], -0.2, 0, -k * 1.9, w); turn(b['elbow' + back], -0.4, 0, 0, w);
      } else for (const [n, q] of [['L', 1], ['R', -1]]) { turn(b['shoulder' + n], style === 'smother' ? -1.0 : -1.45, 0, -q * 0.12, w); turn(b['elbow' + n], style === 'smother' ? -0.35 : -0.7, 0, 0, w); }

      // Legs: one drives, the other trails; a split is all legs
      if (style === 'split') {
        turn(b['hip' + lead], -0.25, 0, k * 1.32, w); turn(b['knee' + lead], 0.05, 0, 0, w); turn(b['ankle' + lead], -0.35, 0, 0, w);
        turn(b['hip' + back], -0.95, 0, -k * 0.5, w); turn(b['knee' + back], 2.0, 0, 0, w);
      } else if (style === 'smother') {
        for (const [n, q] of [['L', 1], ['R', -1]]) { turn(b['hip' + n], -0.75, 0, q * 0.35, w); turn(b['knee' + n], 2.25, 0, 0, w); turn(b['ankle' + n], 0.7, 0, 0, w); }
        turn(b.spine, 0.62, 0, 0, w);
      } else if (style === 'leap') {
        turn(b.hipL, -0.75, 0, 0.1, w * (1 - fall)); turn(b.kneeL, 1.35, 0, 0, w * (1 - fall)); turn(b.hipR, 0.22, 0, -0.08, w * (1 - fall)); turn(b.kneeR, 0.35, 0, 0, w * (1 - fall));
        turn(b.spine, -0.2, 0, 0, w * (1 - fall));
      } else if (stretch) {
        const kickUp = Math.sin(U.clamp(u * 1.1, 0, 1) * Math.PI) * 0.35;
        turn(b['hip' + lead], -0.95 + fall * 0.3, 0, k * 0.1, w); turn(b['knee' + lead], 1.45 - fall * 0.45, 0, 0, w);
        turn(b['hip' + back], 0.3, 0, -k * (0.3 + kickUp), w); turn(b['knee' + back], 0.3 + kickUp, 0, 0, w); turn(b['ankle' + back], 0.6, 0, 0, w);
        turn(b.spine, -0.24 * (1 - fall), 0, -k * 0.2, w); turn(b.chest, -0.14, k * 0.25, -k * 0.12, w);
      }
      turn(b.head, U.clamp(-by * 0.35, -0.5, 0.5), U.clamp(bx * 0.3, -0.7, 0.7), 0, w * 0.8);
      this.after(p, ped, dt, rise);
    },

    // What the ball does once he has got to it: he holds the softer ones and pushes the others away
    after(p, ped, dt, rise) {
      const { kick } = this;
      if (this.state !== 'result' || !kick.saved) return;
      if (!kick.fate) {
        kick.fate = this.shotPower < 0.62 && kick.style !== 'split' ? 'hold' : 'parry';
        const out = Math.sign(kick.x) || 1;
        kick.v = new THREE.Vector3(out * (2.6 + Math.random() * 2), kick.style === 'split' ? 1.4 : 2.6, 2.4 + Math.random() * 2);
        if (Sound.punch) Sound.punch(true);
      }
      const ball = p.ball.position;
      if (kick.fate === 'hold') {
        ped.mesh.updateMatrixWorld(true);
        const l = ped.rig.b.wristL.getWorldPosition(this._l || (this._l = new THREE.Vector3())), r = ped.rig.b.wristR.getWorldPosition(this._r || (this._r = new THREE.Vector3()));
        l.add(r).multiplyScalar(0.5); l.z += 0.14; l.y = Math.max(l.y, p.y + 0.16);
        ball.lerp(l, 0.55);
        return;
      }
      kick.v.y -= 9.8 * dt;
      ball.addScaledVector(kick.v, dt);
      if (ball.y < p.y + 0.16) { ball.y = p.y + 0.16; kick.v.y = Math.abs(kick.v.y) * 0.45; kick.v.x *= 0.8; kick.v.z *= 0.8; }
      ball.x = U.clamp(ball.x, p.x - 9, p.x + 9);
      p.ball.rotation.x += kick.v.z * dt * 4;
    },

    view(cam) {
      const p = this.pitch(), wide = cam.aspect < 1.2 ? 1.5 : 1;
      const back = p.goalZ + SPOT + 4.4 * wide;
      cam.position.set(p.x + 0.95, p.y + 2.35, back);
      cam.lookAt(p.x, p.y + 1.05, p.goalZ);
      if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); }
    },

    // ---------------------------------------------------- on screen
    panel(on) {
      if (!U.hasDOM()) return;
      let box = U.el('fc-penalty');
      if (!box) {
        box = document.createElement('div');
        box.id = 'fc-penalty';
        box.innerHTML = '<div data-p="marks"></div><b data-p="word"></b><div data-p="cross"></div><div data-p="power"><u></u></div>';
        document.body.appendChild(box);
      }
      box.classList.toggle('is-in', on);
    },
    draw() {
      const box = U.hasDOM() && U.el('fc-penalty');
      if (!box) return;
      const part = (k) => box.querySelector(`[data-p="${k}"]`);
      const marks = Array.from({ length: SHOTS }, (_, i) => `<i class="${this.marks[i] === undefined ? '' : this.marks[i] ? 'is-goal' : 'is-miss'}"></i>`).join('');
      if (part('marks').innerHTML !== marks) part('marks').innerHTML = marks;
      part('word').textContent = this.state === 'result' ? this.word : '';
      part('power').style.visibility = this.state === 'aim' ? 'visible' : 'hidden';
      part('power').firstElementChild.style.width = this.power * 100 + '%';
      part('power').classList.toggle('is-wild', this.power > 0.82);
      const p = this.pitch(), cross = part('cross');
      cross.style.visibility = this.state === 'aim' ? 'visible' : 'hidden';
      if (this.state !== 'aim') return;
      const v = (this._v || (this._v = new THREE.Vector3())).set(p.x + this.aim.x, p.y + this.aim.y, p.goalZ).project(Game.camera);
      cross.style.left = (v.x * 0.5 + 0.5) * 100 + '%';
      cross.style.top = (0.5 - v.y * 0.5) * 100 + '%';
    },

    // ---------------------------------------------------- the ball and the goal net
    build(shops, x, z) {
      const y = World.groundAt(x, z + 9) + 0.07, goalZ = z - 6.6;
      const g = new THREE.Group();
      const mat = (c, more) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(c), roughness: 0.6 }, more));
      const post = mat(0xf2f6fa, { roughness: 0.35 }), box = (a, b, c, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(a, b, c); o.castShadow = true; g.add(o); return o; };
      for (const s of [-1, 1]) { box(x + s * GOAL.half, y + GOAL.high / 2, goalZ, 0.12, GOAL.high, 0.12, post); box(x + s * GOAL.half, y + GOAL.high / 2 - 0.2, goalZ - 1.3, 0.06, GOAL.high - 0.4, 0.06, post); }
      box(x, y + GOAL.high, goalZ, GOAL.half * 2 + 0.12, 0.12, 0.12, post);
      if (U.hasDOM()) {
        const c = Tex.canvas(128, 128), q = c.getContext('2d');
        q.strokeStyle = 'rgba(235,244,252,.85)'; q.lineWidth = 3;
        for (let i = 0; i <= 128; i += 16) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, 128); q.moveTo(0, i); q.lineTo(128, i); q.stroke(); }
        const net = (w, h) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w, h); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.75 }); };
        const back = new THREE.Mesh(new THREE.PlaneGeometry(GOAL.half * 2, 2.35), net(5, 2)); back.position.set(x, y + 0.98, goalZ - 1.25); back.rotation.x = 0.14; g.add(back);
        const roof = new THREE.Mesh(new THREE.PlaneGeometry(GOAL.half * 2, 1.2).rotateX(-Math.PI / 2), net(5, 1)); roof.position.set(x, y + GOAL.high - 0.05, goalZ - 0.6); g.add(roof);
        for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, GOAL.high).rotateY(Math.PI / 2), net(1, 2)); m.position.set(x + s * GOAL.half, y + GOAL.high / 2, goalZ - 0.62); g.add(m); }
      }
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), mat(0xf6f9fc, { roughness: 0.45 }));
      const patch = mat(0x141a22);
      for (const v of [[0, 1, 0], [0, -1, 0], [0.9, 0.4, 0], [-0.9, 0.4, 0], [0.3, 0.4, 0.85], [0.3, 0.4, -0.85], [-0.4, -0.45, 0.8], [-0.4, -0.45, -0.8], [0.85, -0.45, 0.3]]) {
        const o = new THREE.Mesh(new THREE.CircleGeometry(0.062, 5), patch), n = new THREE.Vector3(...v).normalize();
        o.position.copy(n).multiplyScalar(0.171); o.lookAt(n.multiplyScalar(2)); ball.add(o);
      }
      ball.castShadow = true;
      ball.userData.live = true;
      ball.position.set(x, y + 0.16, goalZ + SPOT);
      g.add(ball);
      shops.group.add(g);
      World.addCollider(x, goalZ - 1.3, GOAL.half * 2, 0.2, 2);
      for (const s of [-1, 1]) World.addCollider(x + s * GOAL.half, goalZ - 0.6, 0.15, 1.3, 2);
      shops.list.push({ id: 'pitch', kind: 'pitch', name: 'Snow Pitch', x, z: goalZ + SPOT, y, goalZ, gateZ: z + 9.6, ball, ballHome: ball.position.clone(), radius: 2.6, onFootOnly: true, blipColor: '#e6f1f9' });
    }
  };
  return api;
})();
