// Street life
// Greeting people and what they say back, couples walking hand in hand, friends gossiping on the corner,
// sitting down on benches and cafe chairs, and the talking that goes with a fist fight.

const StreetLife = (() => {
  const { turn } = Story.kit;
  const REACH = 3.4;                 // how close somebody must be to greet
  const ARM = 0.74;                  // metres between two people holding hands
  const LOVERS = [['tasha', 'kev'], ['denise', 'mike'], ['nana', 'gramps']];
  const FRIENDS = [['tasha', 'denise'], ['kev', 'mike']];
  const CALM = { walk: 1, hangout: 1, sit: 1, beside: 1, gossip: 1 };
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const facing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const free = (p) => p.kind === 'civ' && !p.dead && !p.inCar && !p.missionEnemy && !p.cabbie && !p.pair;

  const api = {
    seat: null,          // where Lofi sits
    pairs: [],           // { kind, a, b }
    talk: null,          // the conversation going on: { steps, people }
    waveT: 0,
    t: 0,

    get sitting() { return !!this.seat; },

    reset() {
      if (this.seat) this.stand();
      for (const pair of this.pairs.slice()) this.split(pair);
      this.talk = null;
      this.waveT = 0;
    },

    // ---------------------------------------------------- talking in turns
    // Each step waits for the one before: { actor, what, line } or { run }
    converse(people, steps) {
      if (this.talk && this.talk.people.includes(Game.player)) return false; // Lofi is in the middle of one
      this.talk = { people, steps, wait: 0 };
      return true;
    },
    converseTick(dt) {
      const c = this.talk;
      if (!c) return;
      const hero = Game.player, gone = c.people.some((p) => p !== hero && (p.dead || (!CALM[p.state] && p.state !== 'chat')));
      if (gone || Game.driving && c.people.includes(hero)) { this.talk = null; return; }
      if ((c.wait -= dt) > 0 || c.people.some((p) => Speech.mouth(p) > 0)) return;
      const step = c.steps.shift();
      if (!step) { this.talk = null; return; }
      c.wait = step.pause || 0.25;
      if (step.run) return void step.run();
      const who = step.actor === hero ? 'lofi' : step.actor.voice, dist = step.actor === hero ? 0 : step.actor.pos.distanceTo(Game.focusPos());
      if (dist > 24) { this.talk = null; return; }
      Speech.say(who, step.what, { actor: step.actor, dist, line: step.line, name: c.people.includes(hero) ? Speech.PEOPLE[who] : '' });
      if (step.actor !== hero) step.actor.quietUntil = Speech.time() + 6;
    },

    // ---------------------------------------------------- greeting
    // The nearest calm person in front of him
    somebody() {
      const g = Game, hero = g.player;
      if (g.driving || hero.dead || hero.swimming || this.talk && this.talk.people.includes(hero) || Penalty.active) return null;
      let best = null, gap = REACH;
      for (const p of g.peds) {
        if (p.kind !== 'civ' || p.dead || p.inCar || p.missionEnemy || p.cabbie || !CALM[p.state]) continue;
        const d = flat(p.pos, hero.pos);
        if (d < gap && (d < 1.4 || Math.abs(U.wrap(facing(hero.pos, p.pos) - g.camYaw)) < 1.25)) { gap = d; best = p; }
      }
      return best;
    },

    greet(ped) {
      const hero = Game.player, h = Env.hours, when = h > 4.5 && h < 12 ? 'morning' : h < 18 && h >= 12 ? 'day' : 'evening';
      const who = ped.voice, lines = SPEECH_LINES[who];
      ped.greeted = (ped.greeted || 0) + 1;
      const rude = ped.manner === 'rude', fed = rude && ped.greeted >= 3 && ped.temper === 'boxer';
      const what = ped.greeted >= 2 ? 'again' : !rude ? 'polite' : when === 'morning' && lines.rudeam && Math.random() < 0.5 ? 'rudeam' : 'rude';
      const back = ped.greeted >= 2 ? null : rude ? (Math.random() < 0.65 ? 'comeback' : null) : (Math.random() < 0.5 ? 'nice' : null);
      const steps = [{ actor: hero, what: when, pause: 0.3 }, { actor: ped, what, pause: 0.3 }];
      if (back) steps.push({ actor: hero, what: back });
      this.converse([hero, ped], steps);
      this.waveT = 1.3;
      if (typeof SideGigs !== 'undefined') SideGigs.complete('street_talk', Game);
      if (!this.seat) { hero.yaw = facing(hero.pos, ped.pos); hero.greetYaw = 0.6; }
      if (fed) { // the third time is one too many for some
        steps.length = 1;
        steps.push({ run() { ped.state = 'box'; ped.timer = 6 + ped.nerve * 20; ped.say('box'); } });
      } else if (ped.state === 'walk' || ped.state === 'hangout') { ped.state = 'chat'; ped.timer = rude ? 5 : 7; if (ped.pair) ped.pair.hold = 6; }
    },

    // ---------------------------------------------------- pairs
    match(sets, near) {
      const at = Game.focusPos(), pool = Game.peds.filter((p) => free(p) && p.state === 'walk' && (near || flat(p.pos, at) > 34));
      const old = (p) => p.voice === 'nana' || p.voice === 'gramps';
      for (const [va, vb] of sets.slice().sort(() => Math.random() - 0.5)) {
        const suits = (v) => (p) => (old(p) ? p.voice === v : v !== 'nana' && v !== 'gramps' && !!p.look.female === (v === 'tasha' || v === 'denise'));
        const a = pool.find(suits(va)), b = a && pool.find((p) => p !== a && suits(vb)(p));
        if (b) { a.voice = va; b.voice = vb; return [a, b]; }
      }
      return null;
    },

    join(kind, a, b) {
      const pair = { kind, a, b, side: 1, next: 2 + Math.random() * 6, hold: 0, life: 45 + Math.random() * 40 };
      a.pair = b.pair = pair;
      this.pairs.push(pair);
      if (kind === 'love') {
        a.walkSpeed = b.walkSpeed = Math.min(a.walkSpeed, b.walkSpeed, 1.15);
        a.state = 'walk';
        b.state = 'beside';
        this.slot(pair, b.pos, 1);
        b.yaw = a.yaw;
      } else {
        a.state = b.state = 'gossip';
        const s = Math.sin(a.yaw), c = Math.cos(a.yaw);
        b.pos.set(a.pos.x + s * 1.05, a.pos.y, a.pos.z + c * 1.05);
      }
      return pair;
    },

    split(pair) {
      const i = this.pairs.indexOf(pair);
      if (i >= 0) this.pairs.splice(i, 1);
      for (const p of [pair.a, pair.b]) {
        p.pair = null;
        if (!p.dead && (p.state === 'beside' || p.state === 'gossip')) {
          p.state = 'walk';
          p.block = p.nearestBlock();
          p.target = computeCornerPoint(p.block, p.corner || 0);
        }
      }
    },

    // The place next to the one who leads
    slot(pair, out, k) {
      const a = pair.a, gap = a.state === 'hangout' ? 0.98 : ARM;
      if (gap > ARM) { const d = Math.max(0.01, flat(a.pos, out)); out.x += (a.pos.x + (out.x - a.pos.x) / d * gap - out.x) * k; out.z += (a.pos.z + (out.z - a.pos.z) / d * gap - out.z) * k; return; }
      const x = a.pos.x + Math.cos(a.yaw) * gap * pair.side, z = a.pos.z - Math.sin(a.yaw) * gap * pair.side;
      out.x = U.lerp(out.x, x, k);
      out.z = U.lerp(out.z, z, k);
      out.y = World.groundAt(out.x, out.z);
    },

    // What the second of a couple and both gossips do. Called by the citizen every step.
    brain(ped, ctx) {
      const pair = ped.pair;
      if (!pair) { ped.state = 'walk'; return { speed: 0, desiredYaw: null }; }
      if (ped.state === 'beside') {
        const a = pair.a, still = a.state !== 'walk';
        const hero = Game.player.pos, near = still && a.state === 'chat';
        return { speed: 0, desiredYaw: near ? facing(ped.pos, hero) : still ? facing(ped.pos, a.pos) : a.yaw, stride: still ? 0 : a.walkSpeed };
      }
      const other = pair.a === ped ? pair.b : pair.a, d = flat(ped.pos, ctx.playerPos);
      const stare = d < 3.6 && !Game.driving;
      return { speed: 0, desiredYaw: stare ? facing(ped.pos, ctx.playerPos) : facing(ped.pos, other.pos) };
    },

    pairTick(dt) {
      const at = Game.focusPos();
      for (const pair of this.pairs.slice()) {
        const { a, b } = pair, upset = [a, b].find((p) => p.dead || !(CALM[p.state] || p.state === 'chat'));
        if (upset) {
          const other = upset === a ? b : a;
          this.split(pair);
          if (!other.dead && pair.kind === 'love' && CALM[other.state] && flat(at, other.pos) < 24 && (upset.dead || upset.hurtByLofi)) this.defend(other);
          else if (!other.dead && CALM[other.state]) other.scare(at, 7);
          continue;
        }
        const gap = flat(a.pos, at);
        if (gap > 140) { this.split(pair); continue; }
        if (pair.kind === 'love') {
          this.slot(pair, b.pos, a.state === 'walk' ? U.damp(7, dt) : U.damp(3, dt));
          const wall = World.collide(b.pos.x, b.pos.z, b.radius, b.pos.y + 0.5);
          if (wall.hit) { b.pos.x = wall.x; b.pos.z = wall.z; }
          pair.apart = wall.hit && Math.abs(flat(a.pos, b.pos) - ARM) > 0.12 ? (pair.apart || 0) + dt : 0;
          if (pair.apart > 0.4) { pair.apart = 0; pair.side = -pair.side; } // something is in the way on this side
          b.mesh.position.copy(b.pos);
          b.rig.phase = a.rig.phase;
        } else if ((pair.life -= dt) < 0 && gap > 12) { this.split(pair); continue; }
        if (gap < 60) this.pose(pair);
        // Their own little talks, when Lofi can hear them
        if ((pair.next -= dt) > 0 || this.talk || gap > 7 || Speech.inCar()) continue;
        pair.next = 9 + Math.random() * 9;
        const n = SPEECH_LINES[a.voice][pair.kind] ? SPEECH_LINES[a.voice][pair.kind].length : 0;
        if (pair.kind === 'gossip' && gap < 3.4) { this.converse([a, b], [{ actor: U.pick([a, b]), what: 'hush' }]); continue; }
        if (!n) continue;
        pair.said = ((pair.said === undefined ? Math.floor(Math.random() * n) : pair.said) + 1) % n;
        this.converse([a, b], [{ actor: a, what: pair.kind, line: pair.said, pause: 0.35 }, { actor: b, what: pair.kind, line: pair.said }]);
      }
    },

    // Somebody hit the one he loves
    defend(ped) {
      ped.quietUntil = 0;
      Speech.say(ped.voice, 'partner', { actor: ped, dist: ped.pos.distanceTo(Game.focusPos()) });
      ped.quietUntil = Speech.time() + 5;
      ped.releaseBench();
      ped.temper = ped.temper === 'shooter' ? 'shooter' : 'boxer';
      ped.state = ped.temper === 'shooter' ? 'shoot' : 'box';
      ped.timer = 14 + ped.nerve * 16;
      if (ped.gun) ped.gun.visible = ped.state === 'shoot';
    },

    // Hand in hand; standing gossips talk with their hands
    pose(pair) {
      const { a, b } = pair;
      if (pair.kind === 'love') {
        if (a.state !== 'walk' && a.state !== 'chat') { // stopped, face to face, holding both hands
          for (const p of [a, b]) for (const [s, k] of [['L', 1], ['R', -1]]) { turn(p.rig.b['shoulder' + s], -0.62, 0, k * 0.1, 1); turn(p.rig.b['elbow' + s], -0.5, 0, 0, 1); }
          return;
        }
        const sway = Math.sin(a.rig.phase) * (a.state === 'walk' ? 0.2 : 0.03);
        const [inA, inB] = pair.side > 0 ? [['L', 1], ['R', -1]] : [['R', -1], ['L', 1]];
        for (const [p, [s, k]] of [[a, inA], [b, inB]]) { turn(p.rig.b['shoulder' + s], sway, 0, k * 0.2, 1); turn(p.rig.b['elbow' + s], -0.12, 0, 0, 1); turn(p.rig.b['wrist' + s], 0, 0, 0, 1); }
        return;
      }
      for (const p of [a, b]) {
        const talk = Speech.mouth(p), t = p.t;
        if (talk > 0) { turn(p.rig.b.shoulderR, -0.62 + Math.sin(t * 5) * 0.14, 0.2, -0.2, 0.8); turn(p.rig.b.elbowR, -1.35 + Math.sin(t * 6.3) * 0.25, 0, 0, 0.8); } else { turn(p.rig.b.shoulderL, -0.55, 0.45, 0.1, 0.8); turn(p.rig.b.elbowL, -1.5, 0, 0, 0.8); turn(p.rig.b.shoulderR, -0.55, -0.45, -0.1, 0.8); turn(p.rig.b.elbowR, -1.5, 0, 0, 0.8); }
      }
    },

    // Keeps a couple or two and some gossips somewhere around him
    cast(dt) {
      this._cast = (this._cast || 0) - dt;
      if (this._cast > 0) return;
      this._cast = 3;
      const count = Game.peds.filter((p) => p.kind === 'civ').length, want = count > 18 ? 2 : 1;
      for (const [kind, sets] of [['love', LOVERS], ['gossip', FRIENDS]]) {
        if (this.pairs.filter((p) => p.kind === kind).length >= want) continue;
        const two = this.match(sets);
        if (two) { this.join(kind, ...two); return; }
      }
    },

    // ---------------------------------------------------- sitting down
    // Long benches are two seats. Runs once, before the first citizen looks for a place.
    seats() {
      const out = [];
      for (const s of World.benches) {
        if (s.single) { out.push(s); continue; }
        const c = Math.cos(s.yaw), n = Math.sin(s.yaw), two = [-0.48, 0.48].map((k) => ({ x: s.x + c * k, z: s.z - n * k, yaw: s.yaw, occupied: false }));
        two[0].mate = two[1]; two[1].mate = two[0];
        out.push(...two);
      }
      World.benches = out;
    },
    freeSeat() {
      const g = Game, hero = g.player;
      if (g.driving || hero.dead || hero.swimming || this.seat || Police.wanted > 0 || Missions.active || Penalty.active) return null;
      let best = null, gap = 1.9;
      for (const s of World.benches) { if (s.occupied) continue; const d = Math.hypot(s.x - hero.pos.x, s.z - hero.pos.z); if (d < gap) { gap = d; best = s; } }
      return best;
    },
    sit(seat) {
      const hero = Game.player;
      seat.occupied = true;
      this.seat = seat;
      this.satT = 0;
      this.askT = 3.5;
      hero.selectWeapon('fist');
      hero.vel.set(0, 0, 0);
      Game.keys = {};
      if (Math.random() < 0.6) Speech.lofi('sit', { every: 40 });
    },
    stand() {
      const s = this.seat, hero = Game.player;
      if (!s) return;
      s.occupied = false;
      this.seat = null;
      if (this.talk && this.talk.people.includes(hero)) this.talk = null;
      const x = s.x + Math.sin(s.yaw) * 0.85, z = s.z + Math.cos(s.yaw) * 0.85;
      hero.pos.set(x, World.groundAt(x, z), z);
    },
    neighbour() {
      const s = this.seat;
      return s ? Game.peds.filter((p) => p.state === 'sit' && !p.dead && p.bench && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 2.6)[0] : null;
    },

    sitTick(dt) {
      const g = Game, hero = g.player, s = this.seat, k = g.keys;
      if (!s) return;
      this.satT += dt;
      const stick = typeof TouchControls !== 'undefined' && TouchControls.enabled ? Math.hypot(TouchControls.moveX, TouchControls.moveY) : 0;
      if (hero.dead || g.driving || Police.wanted > 0 || this.satT > 0.4 && (k.w || k.a || k.s || k.d || k[' '] || g.mouse.left || stick > 0.35 || Math.hypot(Pads.x, Pads.y) > 0.35)) return this.stand();
      hero.pos.set(s.x, World.groundAt(s.x, s.z), s.z);
      hero.vel.set(0, 0, 0);
      hero.yaw = s.yaw;
      hero.mesh.position.copy(hero.pos);
      hero.mesh.rotation.y = s.yaw;
      hero.rig.animate(dt, { isPlayer: true, sit: true, weapon: 'fist', speed: 0, t: g.elapsed, talkAmt: Speech.mouth(hero) });
      g.hp = Math.min(100, g.hp + dt * 1.5); // a rest does him good

      const n = this.neighbour();
      if (n) n.timer = Math.max(n.timer, 12);
      if ((this.askT -= dt) > 0 || this.talk) return;
      if (n) { // whoever sits there has something to get off his chest
        this.askT = 9 + Math.random() * 6;
        const steps = [{ actor: n, what: 'bench', pause: 0.5 }];
        if (Math.random() < 0.7) steps.push({ actor: hero, what: 'listen' });
        n.quietUntil = 0;
        this.converse([hero, n], steps);
        return;
      }
      this.askT = 5;
      const spot = s.mate && !s.mate.occupied ? s.mate : World.benches.find((b) => b !== s && !b.occupied && Math.hypot(b.x - s.x, b.z - s.z) < 2.4);
      const who = spot && g.peds.filter((p) => free(p) && (p.state === 'walk' || p.state === 'hangout') && flat(p.pos, s) < 30).sort((p, q) => flat(p.pos, s) - flat(q.pos, s))[0];
      if (!who) return;
      spot.occupied = true;
      who.bench = spot;
      who.state = 'toseat';
      who.timer = 14;
      this.askT = 3;
    },

    // A passer-by on his way to a seat
    toSeat(ped, dt) {
      const s = ped.bench;
      if (!s || (ped.timer -= dt) < 0) { ped.releaseBench(); ped.state = 'walk'; return { speed: 0, desiredYaw: null }; }
      // To the front of the bench first, then down
      const fx = s.x + Math.sin(s.yaw) * 0.8, fz = s.z + Math.cos(s.yaw) * 0.8, d = Math.hypot(fx - ped.pos.x, fz - ped.pos.z);
      if (d < 0.45) {
        ped.pos.set(s.x, World.groundAt(s.x, s.z), s.z);
        ped.yaw = s.yaw;
        ped.state = 'sit';
        ped.timer = 40;
        return { speed: 0, desiredYaw: null, sit: true };
      }
      return { speed: Math.min(ped.walkSpeed * 1.5, 0.7 + d), desiredYaw: Math.atan2(fx - ped.pos.x, fz - ped.pos.z) };
    },

    // ---------------------------------------------------- fists and words
    // Now and then during a fight. Some beg when they are losing; the proud never do.
    trash(ped, dt) {
      if (ped.cabbie || ped.missionEnemy || ped.kind !== 'civ') return;
      ped.trashT = (ped.trashT === undefined ? 1.5 : ped.trashT) - dt;
      if (ped.trashT > 0) return;
      ped.trashT = 3.5 + Math.random() * 3;
      const his = ped.health / 48, mine = Game.hp / 100;
      const what = his < 0.55 && his < mine + 0.1 ? (ped.proud ? 'defiant' : 'beg') : mine < 0.8 && mine <= his ? 'winning' : null;
      if (!what) return;
      ped.quietUntil = 0;
      if (!ped.say(what) || what !== 'beg') return;
      ped.state = 'cower'; // had enough
      ped.timer = 2.4;
      if (ped.gun) ped.gun.visible = false;
    },

    // ---------------------------------------------------- the interact key
    prompt() {
      if (this.seat) { if (this.satT > 6) return ''; const p = this.talk ? null : this.neighbour(); return U.key('interact', 'interact') + (p && !p.greeted ? ' Say Hi' : ' Stand Up'); }
      const p = this.somebody();
      if (p) return U.key('interact', 'interact') + ' Say Hi';
      return this.freeSeat() ? U.key('interact', 'interact') + ' Sit Down' : '';
    },
    use() {
      if (this.seat) { const p = this.talk ? null : this.neighbour(); if (p && !p.greeted) this.greet(p); else this.stand(); return true; }
      const p = this.somebody();
      if (p) { this.greet(p); return true; }
      const s = this.freeSeat();
      if (s) { this.sit(s); return true; }
      return false;
    },

    // After everybody has moved
    update(dt) {
      this.t += dt;
      this.cast(dt);
      this.pairTick(dt);
      this.converseTick(dt);
      this.sitTick(dt);
      if (this.waveT > 0 && !Game.driving) { // his hand goes up
        this.waveT -= dt;
        const b = Game.player.rig.b, w = U.clamp(Math.min(this.waveT, 1.3 - this.waveT) * 5, 0, 1);
        turn(b.shoulderR, -0.5, 0, -2.2, w);
        turn(b.elbowR, -0.75 + Math.sin(this.t * 13) * 0.35, 0, 0, w);
      }
    },

    // ---------------------------------------------------- cafe tables in front of the pizza shop
    build(shops) {
      const diner = shops.list.find((s) => s.kind === 'food');
      if (diner) {
        const g = new THREE.Group(), mat = (c, r) => new THREE.MeshStandardMaterial({ color: U.C(c), roughness: r });
        const wood = mat(0x5a4636, 0.8), iron = mat(0x232b34, 0.5), snow = mat(0xe9f2f9, 0.9), cloth = mat(0x2f5d7c, 0.85);
        const z = diner.z + 8.9;
        g.position.set(diner.x, 0, z);
        for (const dx of [-6.2, 6.2]) {
          const x = diner.x + dx, y = World.groundAt(x, z), put = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px - diner.x, y + py, pz - z); o.castShadow = true; o.userData.outdoor = true; g.add(o); return o; };
          put(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 18), wood, x, 0.76, z);
          put(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), iron, x, 1.25, z);
          put(new THREE.CylinderGeometry(0.26, 0.3, 0.05, 14), iron, x, 0.03, z);
          put(new THREE.ConeGeometry(1.5, 0.42, 8), cloth, x, 2.55, z);
          put(new THREE.ConeGeometry(1.16, 0.33, 8), snow, x, 2.65, z);
          for (const k of [-0.18, 0.2]) put(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 10), snow, x + k, 0.84, z + k * 0.6);
          World.addCollider(x, z, 0.6, 0.6, 1);
          for (const s of [-1, 1]) {
            const cx = x + s * 0.98;
            put(new THREE.BoxGeometry(0.5, 0.06, 0.5), wood, cx, 0.47, z);
            put(new THREE.BoxGeometry(0.05, 0.5, 0.5), wood, cx + s * 0.25, 0.8, z);
            for (const a of [-0.21, 0.21]) for (const b of [-0.21, 0.21]) put(new THREE.BoxGeometry(0.045, 0.46, 0.045), iron, cx + a, 0.23, z + b);
            World.benches.push({ x: cx, z, yaw: -s * Math.PI / 2, occupied: false, single: true });
          }
        }
        shops.group.add(g);
      }
      const pitch = shops.list.find((s) => s.kind === 'pitch');
      if (pitch) World.benches.push({ x: pitch.x - 8.75, z: pitch.goalZ + 10.6, yaw: Math.PI / 2, occupied: false });
      this.seats();
    }
  };
  return api;
})();
