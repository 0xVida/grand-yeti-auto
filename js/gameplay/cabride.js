// Cab rides
// Lofi orders a cab on his phone, it drives up, he rides in it and pays at the end.
// Short of money, the driver gets out: some swing a little and give up, some never let go, some are armed.

const CabRide = (() => {
  const REACH = 7;         // metres to the cab to get in
  const PATIENCE = 45;     // seconds the cab waits at the kerb
  const money = (n) => '$' + Math.round(n).toLocaleString();
  const lastLine = () => World.lines.length - 1;

  // ---------------------------------------------------- finding the way
  // The road next to a spot: which road, and how far along it
  function roadBy(x, z) {
    let best = null;
    const edge = World.half - 10;
    World.lines.forEach((at, line) => {
      for (const [axis, off, along] of [['z', x - at, z], ['x', z - at, x]]) {
        const gap = Math.abs(off);
        // stop clear of the crossings
        let stop = U.clamp(along, -edge, edge);
        for (const cross of World.lines) if (Math.abs(stop - cross) < World.ROAD * 0.5 + 5) stop = cross + (stop >= cross ? 1 : -1) * (World.ROAD * 0.5 + 5);
        stop = U.clamp(stop, -edge, edge);
        const cost = gap + Math.abs(stop - along) * 0.7;
        if (!best || cost < best.cost) best = { axis, line, along: stop, cost };
      }
    });
    return best;
  }

  const rightOf = (axis, sgn) => (axis === 'z' ? -sgn : sgn);

  // Turns to take at each crossing, by breadth-first search over the street grid. null: no way there.
  function route(lane, along, goal) {
    const passes = (axis, line, from, to) => axis === goal.axis && line === goal.line && (goal.along - from) * Math.sign(to - from) > 0 && Math.abs(goal.along - from) <= Math.abs(to - from);
    const nextIdx = (axis, sgn, at) => { for (let i = sgn > 0 ? 0 : lastLine(); i >= 0 && i <= lastLine(); i += sgn) if ((World.lines[i] - at) * sgn > 1.5) return i; return -1; };
    const first = nextIdx(lane.axis, lane.sgn, along);
    if (first < 0) return passes(lane.axis, lane.line, along, along + lane.sgn * 60) ? [] : null;
    if (passes(lane.axis, lane.line, along + lane.sgn * 9, World.lines[first])) return [];
    const queue = [{ axis: lane.axis, line: lane.line, sgn: lane.sgn, node: first, turns: [] }], seen = new Set();
    while (queue.length) {
      const s = queue.shift(), key = [s.axis, s.line, s.sgn, s.node].join();
      if (seen.has(key)) continue;
      seen.add(key);
      const r = rightOf(s.axis, s.sgn), other = s.axis === 'z' ? 'x' : 'z';
      for (const [turn, axis, line, sgn, at] of [['straight', s.axis, s.line, s.sgn, s.node], ['right', other, s.node, r, s.line], ['left', other, s.node, -r, s.line]]) {
        const to = at + sgn;
        if (to < 0 || to > lastLine()) continue;
        const turns = [...s.turns, turn];
        if (passes(axis, line, World.lines[at] + sgn * 9, World.lines[to])) return turns;
        queue.push({ axis, line, sgn, node: to, turns });
      }
    }
    return null;
  }

  const api = {
    state: '',      // coming, waiting, riding, paying
    cab: null,
    place: null,
    fight: null,    // { ped, cab, mood } once he is out of the car

    get riding() { return this.state === 'riding'; },
    get inside() { return this.state === 'riding' || this.state === 'paying'; }, // nothing outside can touch him
    fare(place) { return Math.round((25 + place.dist * 0.35) / 5) * 5; },

    // ---------------------------------------------------- ordering
    order(place) {
      const g = Game;
      const no = Police.wanted > 0 ? 'No cab will stop while Frost Patrol is after you'
        : Missions.active || YetiPhone.fare ? 'Finish what you are doing first'
        : g.driving ? 'Get out of the car first'
        : this.fight ? 'Not until that driver has calmed down'
        : place.dist < 45 ? 'That is just around the corner' : '';
      if (no) { g.hud.notify(no); return false; }
      if (this.state) this.cancel();
      this.place = { name: place.name, x: place.x, z: place.out === undefined ? place.z : place.out, dist: place.dist };
      this.price = this.fare(place);
      const at = g.player.pos, goal = roadBy(at.x, at.z);
      let best = null;
      for (let i = 0; i < 60; i++) {
        const p = World.randomRoadPoint(), away = Math.hypot(p.x - at.x, p.z - at.z);
        if (away < 55 || away > 150 || g.cars.some((c) => U.dist2(c.pos.x, c.pos.z, p.x, p.z) < 100)) continue;
        const way = route({ axis: p.axis, line: p.line, sgn: p.sgn }, p.axis === 'z' ? p.z : p.x, goal);
        if (way && (!best || way.length * 76 + away < best.cost)) best = { p, cost: way.length * 76 + away };
      }
      if (!best) { g.hud.notify('No cab free right now. Try again in a moment'); return false; }
      const cab = Traffic.spawnAt(best.p, 'taxi');
      Object.assign(cab, { mission: true, hire: true, cruise: 19 });
      g.cars.push(cab);
      this.cab = cab;
      this.state = 'coming';
      this.goal = goal;
      this.t = 0;
      this.sayAt = 0;
      if (Sound.sting) Sound.sting('pickup');
      g.hud.notify(`Cab to ${place.name} is on its way. ${money(this.price)}${g.cash < this.price ? `, and you have ${money(g.cash)}` : ''}`);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('cab_hail', g);
      return true;
    },

    cancel(why) {
      if (why) Game.hud.notify(why);
      this.release(this.cab);
      this.state = '';
      this.cab = null;
    },

    reset() {
      if (this.riding) this.throwOut(this.cab);
      if (this.state) this.cancel();
      if (this.fight && this.fight.ped) this.calm('');
      this.fight = null;
    },

    // Back to being an ordinary taxi in traffic
    release(cab) {
      if (!cab) return;
      cab.hire = cab.mission = false;
      cab.cruise = 12 + Math.random() * 4;
    },

    // ---------------------------------------------------- steering, called by Traffic
    turnFor(cab) {
      if (cab !== this.cab || !this.goal) return null;
      const way = route(cab.lane, Traffic.along(cab), this.goal);
      return way && way.length ? way[0] : null;
    },

    // Top speed right now: slows for the stop, stands still while waiting
    speedLimit(cab) {
      if (cab !== this.cab || !this.goal) return Infinity;
      if (this.state === 'waiting' || this.state === 'paying') return 0;
      if (cab.turn || cab.lane.axis !== this.goal.axis || cab.lane.line !== this.goal.line) return Infinity;
      const left = (this.goal.along - Traffic.along(cab)) * cab.lane.sgn;
      return left < -4 ? Infinity : left < 1.2 ? 0 : Math.max(2, Math.sqrt(9 * left));
    },

    // Close enough, or held up just short of it by somebody standing in the road
    there() {
      const { cab, goal } = this;
      if (cab.turn || cab.lane.axis !== goal.axis || cab.lane.line !== goal.line || Math.abs(cab.speed) > 0.6) return false;
      const left = Math.abs(goal.along - Traffic.along(cab));
      return left < 3.5 || (left < 22 && cab.wait > 1.5);
    },

    // ---------------------------------------------------- getting in and out
    near() {
      const g = Game;
      return this.state === 'waiting' && !g.driving && !g.player.dead && g.player.pos.distanceTo(this.cab.pos) < REACH;
    },

    // The enter key: get in, or ask to stop
    enter() {
      if (this.riding) { this.arrive(true); return true; }
      if (!this.near()) return false;
      const hero = Game.player;
      this.state = 'riding';
      this.goal = roadBy(this.place.x, this.place.z);
      this.from = this.cab.pos.clone();
      this.t = this.stuck = 0;
      this.sayAt = 5;
      hero.setVisible(false);
      hero.vel.set(0, 0, 0);
      Game.camYaw = this.cab.yaw;
      Game.exitingCar = null;
      this.cab.openDoor(0.8, 1.05, 'right');
      if (Sound.carDoor) Sound.carDoor();
      this.line('hello');
      return true;
    },

    // Straight to the end of the ride behind a black screen
    skip() {
      if (!this.riding || this.skipping) return;
      this.skipping = true;
      const land = () => {
        this.skipping = false;
        if (!this.riding) return;
        const { cab, goal } = this, sgn = goal.axis === 'z' ? (this.place.x < World.lines[goal.line] ? 1 : -1) : (this.place.z > World.lines[goal.line] ? 1 : -1);
        cab.turn = null; cab.plan = undefined; cab.planNode = cab.passedNode = null;
        cab.lane = { axis: goal.axis, line: goal.line, sgn, off: cab.lane.off };
        const [x, z] = Traffic.laneXZ(cab.lane, goal.along);
        cab.pos.set(x, World.groundAt(x, z), z);
        cab.yaw = Traffic.yawFor(goal.axis, sgn);
        cab.speed = 0;
        cab.updateTransform();
        for (const other of Game.cars) if (other !== cab && other.ai === 'traffic' && other.pos.distanceTo(cab.pos) < 7) other.pos.set(x + 400, 0, z);
        Env.hours = (Env.hours + this.place.dist / 500) % 24;
        Env.envTimer = 0;
        Game.camYaw = cab.yaw;
        this.arrive(false);
      };
      if (!U.hasDOM()) { land(); return; }
      const curtain = document.createElement('div');
      curtain.className = 'fc-ride';
      curtain.innerHTML = `<b>${this.place.name}</b><span>Ice Cab · ${money(this.price)}</span>`;
      document.body.appendChild(curtain);
      requestAnimationFrame(() => curtain.classList.add('is-in'));
      setTimeout(land, 750);
      setTimeout(() => curtain.classList.remove('is-in'), 1500);
      setTimeout(() => curtain.remove(), 2100);
    },

    arrive(early) {
      const { cab } = this, hero = Game.player;
      if (early) { // pay for the part he rode
        const done = U.clamp(this.from.distanceTo(cab.pos) / Math.max(30, this.place.dist), 0.25, 1);
        this.price = Math.max(20, Math.round(this.price * done / 5) * 5);
      }
      this.state = 'paying';
      this.t = 0;
      this.early = early;
    },

    // The car has stopped: let him out on the pavement side and settle up
    settle() {
      const g = Game, { cab } = this, hero = g.player;
      const side = cab.halfW + 1.3, sy = Math.sin(cab.yaw), cy = Math.cos(cab.yaw);
      const spot = World.collide(cab.pos.x - cy * side, cab.pos.z + sy * side, hero.radius);
      hero.pos.set(spot.x, World.groundAt(spot.x, spot.z), spot.z);
      hero.yaw = cab.yaw;
      hero.vel.set(0, 0, 0);
      hero.setVisible(true);
      g.exitingCar = null;
      cab.openDoor(0.8, 1.05, 'right');
      if (Sound.carDoor) Sound.carDoor();
      this.state = '';
      this.cab = this.goal = null;
      if (g.cash >= this.price) {
        g.cash -= this.price;
        if (Sound.sting) Sound.sting('cash');
        g.hud.notify(`Cab: -${money(this.price)}`);
        this.line('paid');
        this.release(cab);
        return;
      }
      this.anger(cab);
    },

    // ---------------------------------------------------- when he cannot pay
    MOODS: {
      meek: { share: 0.35, lasts: 9, lose: 16, health: 45, pace: 1 },      // a few swings, then it is not worth it
      stubborn: { share: 0.4, lasts: 240, lose: 36, health: 85, pace: 1.16 }, // chases until he loses him
      armed: { share: 0.25, lasts: 60, lose: 55, health: 60, pace: 1 }
    },

    anger(cab, mood) {
      const g = Game;
      if (!mood) {
        let roll = Math.random();
        mood = Object.keys(this.MOODS).find((k) => (roll -= this.MOODS[k].share) < 0) || 'meek';
      }
      cab.hire = false;
      cab.ai = 'wreck'; // stands where it is
      cab.turn = null;
      cab.speed = 0;
      this.fight = { cab, mood, ped: null, t: 1.6, away: 0 };
      g.hud.notify(`You are ${money(this.price - g.cash)} short`);
      this.line('short');
    },

    // The driver steps out
    getOut() {
      const f = this.fight, m = this.MOODS[f.mood];
      f.cab.openDoor(1.4);
      const ped = Traffic.pullDriver(f.cab);
      if (!ped) { this.fight = null; return; }
      f.ped = ped;
      f.t = m.lasts;
      if (f.mood === 'armed') {
        if (!ped.gun) { ped.gun = makeGunMesh('pistol'); ped.rig.b.wristR.add(ped.gun); }
        ped.fireCd = 1.3;
        ped.gun.visible = true;
      } else if (ped.gun) ped.gun.visible = false;
      Object.assign(ped, { health: m.health, temper: f.mood === 'armed' ? 'shooter' : 'boxer', stubborn: f.mood === 'stubborn', pace: m.pace, cabbie: true, chatCd: 999 });
      this.press();
      this.line(f.mood === 'armed' ? 'gun' : 'angry');
    },
    press() {
      const f = this.fight;
      f.ped.state = f.mood === 'armed' ? 'shoot' : 'box';
      f.ped.timer = 20;
    },

    // He gets out on the road side and Lofi stands on the pavement, so first he has to walk round the bonnet
    roundTheCar(ped, cab, hero) {
      const s = Math.sin(cab.yaw), c = Math.cos(cab.yaw);
      const local = (p) => { const dx = p.x - cab.pos.x, dz = p.z - cab.pos.z; return [dx * c - dz * s, dx * s + dz * c]; };
      const [px, pz] = local(ped.pos), [hx, hz] = local(hero.pos);
      const nose = cab.halfL + 1;
      if (px * hx > 0 || Math.abs(pz) > nose || hz > nose || hz < -nose) return false;
      const x = Math.sign(px) * (cab.halfW + 0.9), z = nose + 0.6;
      ped.state = 'walk';
      ped.crossing = false;
      ped.walkSpeed = 4.6;
      ped.target.set(cab.pos.x + x * c + z * s, 0, cab.pos.z - x * s + z * c);
      return true;
    },

    calm(kind) {
      const { ped, cab } = this.fight;
      this.fight = null;
      Object.assign(ped, { stubborn: false, pace: 1, timer: 0, walkSpeed: 1.7 });
      if (ped.gun && !ped.dead) ped.gun.visible = false;
      if (kind) this.line(kind);
      if (ped.dead || cab.destroyed || cab.occupied || cab.sunk) { cab.mission = false; ped.cabbie = false; if (!ped.dead) ped.state = 'walk'; return; }
      this.back = { ped, cab, t: 25 }; // walks back and drives off
      ped.state = 'walk';
    },

    walkBack(dt) {
      const b = this.back, { ped, cab } = b;
      b.t -= dt;
      if (ped.dead || ped.state !== 'walk' || cab.occupied || cab.destroyed || b.t <= 0) {
        cab.mission = ped.cabbie = false;
        this.back = null;
        return;
      }
      const door = cab.driverDoorPos(0.9);
      ped.target.set(door.x, 0, door.z);
      ped.crossing = false;
      if (Math.hypot(ped.pos.x - door.x, ped.pos.z - door.z) > 1.7) return;
      cab.openDoor(0.6);
      ped.cabbie = false;
      ped.place(World.randomSidewalkPoint());
      cab.hasDriver = true;
      cab.ai = 'traffic';
      cab.plan = undefined; cab.planNode = cab.passedNode = null;
      this.release(cab);
      this.back = null;
    },

    // ---------------------------------------------------- every frame
    update(dt) {
      const g = Game, hero = g.player;
      if (this.back) this.walkBack(dt);
      if (this.fight) this.tickFight(dt);
      if (!this.state) return;
      const { cab } = this;
      this.t += dt;
      if (cab.destroyed || cab.sunk || cab.ai !== 'traffic' || cab.occupied) {
        const inside = this.riding || this.state === 'paying';
        this.state = ''; this.cab = this.goal = null;
        cab.hire = cab.mission = false;
        if (inside) { this.place = null; this.throwOut(cab); }
        g.hud.notify('Your cab is out of the game');
        return;
      }
      if (this.state === 'coming') {
        if (Police.wanted > 0) return this.cancel('The cab saw the police and drove off');
        if (this.there()) { this.state = 'waiting'; this.t = 0; Sound.horn(); g.hud.notify('Your cab is here'); }
        else if (this.t > 90) this.bringCloser();
      } else if (this.state === 'waiting') {
        if (Police.wanted > 0) return this.cancel('The cab saw the police and drove off');
        if (this.t > PATIENCE) return this.cancel('The cab got tired of waiting');
      } else {
        if (hero.dead) { hero.setVisible(true); return this.cancel(); }
        hero.pos.copy(cab.pos);
        if (this.state === 'paying') {
          if (Math.abs(cab.speed) < 0.5 || this.t > 4) { cab.speed = 0; this.settle(); }
          return;
        }
        this.stuck = Math.abs(cab.speed) < 0.5 ? this.stuck + dt : 0;
        if (this.t > this.sayAt) { this.sayAt = this.t + 16; this.line('chat'); }
        if (this.there()) this.arrive(false);
        else if (this.stuck > 10 || this.t > 200) this.skip();
      }
    },

    // Traffic got in its way for too long: put it round the corner from the kerb
    bringCloser() {
      const { cab, goal } = this, sgn = cab.lane.sgn, along = goal.along - sgn * 14;
      cab.turn = null; cab.plan = undefined; cab.planNode = cab.passedNode = null;
      cab.lane = { axis: goal.axis, line: goal.line, sgn, off: cab.lane.off };
      const [x, z] = Traffic.laneXZ(cab.lane, along);
      cab.pos.set(x, World.groundAt(x, z), z);
      cab.yaw = Traffic.yawFor(goal.axis, sgn);
      this.t = 60;
    },

    throwOut(cab) {
      const hero = Game.player, spot = World.collide(cab.pos.x - Math.cos(cab.yaw) * 2.6, cab.pos.z + Math.sin(cab.yaw) * 2.6, hero.radius);
      hero.pos.set(spot.x, World.groundAt(spot.x, spot.z), spot.z);
      hero.setVisible(true);
    },

    tickFight(dt) {
      const f = this.fight, hero = Game.player;
      if (!f.ped) { f.t -= dt; if (f.t <= 0) this.getOut(); return; }
      const { ped } = f, m = this.MOODS[f.mood];
      if (ped.dead) return this.calm('');
      if (hero.dead) return this.calm('');
      if (ped.state === 'flee' || ped.state === 'cower') return this.calm('giveup');
      const gap = ped.pos.distanceTo(Game.focusPos());
      f.all = (f.all || 0) + dt;
      if (gap < 4 || f.mood === 'armed' || f.all > 20) f.t -= dt; // his patience runs out while fighting, not while walking over
      f.away = gap > m.lose ? f.away + dt : 0;
      if (f.t <= 0 || f.away > (f.mood === 'stubborn' ? 3 : 2)) return this.calm('giveup');
      // A gun reaches over the bonnet; fists have to go round it
      if (ped.state !== 'knocked' && (f.mood === 'armed' || !this.roundTheCar(ped, f.cab, hero))) this.press();
      f.say = (f.say || 7) - dt;
      if (f.say <= 0) { f.say = 9; if (gap > 5 && f.mood !== 'armed') this.line('chase'); }
    },

    // ---------------------------------------------------- words
    line(kind) { Speech.say('cabbie', kind, { actor: this.fight && this.fight.ped, dist: 0 }); },

    // What the prompt in the middle of the screen says, or '' for the usual ones
    prompt() {
      if (this.riding) return `${U.key('enter', 'enter')} Stop Here &nbsp; ${U.key('interact', 'interact')} Skip Ride`;
      if (this.near()) return `${U.key('enter', 'enter')} Get In: ${this.place.name} (${money(this.price)})`;
      return '';
    },
    route, roadBy
  };
  return api;
})();
