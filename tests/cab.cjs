// Ordered cabs: the way there, the ride, paying, and what happens when he cannot.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 6, peds: 10 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, notes = [], res = { rides: [], moods: {} };
    g.prologueDone = true; g.running = true;
    g.hud = Object.assign(g.hud || {}, { notify: (m) => notes.push(m), objective() {}, banner() {}, help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    YetiPhone.game = g; Police.clear(true);
    const tick = (sec, until) => { for (let i = 0; i < sec * 20; i++) { g.elapsed += 0.05; const c = g.aiCtx(); Traffic.update(0.05, c); Signals.update(0.05); CabRide.update(0.05); if (!CabRide.cab || CabRide.state === 'coming' || CabRide.state === 'waiting') P.pos.y = World.groundAt(P.pos.x, P.pos.z); const pc = g.pedCtx(); for (const p of g.peds) p.update(0.05, pc); if (until && until()) return i / 20; } return -1; };
    const stand = (x, z) => { const s = World.collide(x, z, 0.5); P.pos.set(s.x, World.groundAt(s.x, s.z), s.z); };
    const place = (x, z) => ({ id: 't', name: 'There', x, z, dist: Math.hypot(P.pos.x - x, P.pos.z - z) });

    // A way exists between any two places
    let lost = 0; for (let i = 0; i < 400; i++) { const p = World.randomRoadPoint(), q = World.randomSidewalkPoint(); if (!CabRide.route({ axis: p.axis, line: p.line, sgn: p.sgn }, p.axis === 'z' ? p.z : p.x, CabRide.roadBy(q.x, q.z))) lost++; } res.lost = lost;

    for (const [ax, az, bx, bz] of [[51, -80, -114, 10], [-60, 120, 200, -120], [10, 10, 10, 260], [240, 240, -230, -230]]) {
      stand(ax, az); g.cash = 1000; const to = place(bx, bz);
      let ok = false; for (let k = 0; k < 5 && !ok; k++) ok = CabRide.order(to);
      const came = tick(170, () => CabRide.state === 'waiting' || !CabRide.state);
      const reach = CabRide.cab ? P.pos.distanceTo(CabRide.cab.pos) : 999;
      if (CabRide.cab) { P.pos.set(CabRide.cab.pos.x + 2, 0, CabRide.cab.pos.z + 2); }
      const fare = CabRide.price, inside = CabRide.enter();
      const took = tick(230, () => !CabRide.state);
      res.rides.push({ ok, came, reach: Math.round(reach), inside, took, end: Math.round(Math.hypot(P.pos.x - bx, P.pos.z - bz)), paid: 1000 - g.cash === fare, seen: P.visible });
    }

    // Skipping lands at the same place
    stand(51, -80); g.cash = 500; let ok = false; for (let k = 0; k < 9 && !ok; k++) ok = CabRide.order(place(-114, 10));
    tick(170, () => CabRide.state === 'waiting'); P.pos.copy(CabRide.cab.pos); CabRide.enter(); tick(2); CabRide.skip(); tick(6, () => !CabRide.state);
    res.skip = [Math.round(Math.hypot(P.pos.x + 114, P.pos.z - 10)), g.cash < 500];

    // No money: every kind of driver. On an open stretch of road, away from walls and corners
    const open = () => { for (;;) { const p = World.randomRoadPoint(); if (Math.abs(p.x) < 200 && Math.abs(p.z) < 200 && [-5, -3, 3, 5].every((k) => !World.collide(p.x + k, p.z, 0.5).hit && !World.collide(p.x, p.z + k, 0.5).hit) && !g.cars.some((c) => Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 14)) return p; } };
    for (const mood of ['meek', 'stubborn', 'armed']) {
      stand(0, 60); g.hp = 100; P.dead = false; g.cash = 0;
      const cab = Traffic.spawnAt(open(), 'taxi'); g.cars.push(cab); cab.mission = true; cab.speed = 0;
      P.pos.set(cab.pos.x + 3, World.groundAt(cab.pos.x + 3, cab.pos.z), cab.pos.z);
      let hits = 0, shots = 0; const hurt = g.hurt; g.hurt = () => { hits++; }; const shoot = g.copShoot; g.copShoot = () => { shots++; };
      CabRide.price = 50; CabRide.anger(cab, mood);
      const out1 = tick(6, () => CabRide.fight && CabRide.fight.ped);
      const calm = tick(60, () => !CabRide.fight);
      const first = { out: out1 >= 0, hits, shots, calm: Math.round(calm) };
      if (CabRide.fight) { // run for it
        const far = P.pos.clone(); const s = World.collide(far.x + (far.x > 0 ? -95 : 95), far.z + 8, 0.5); P.pos.set(s.x, 0, s.z); first.lost = tick(12, () => !CabRide.fight) >= 0;
      }
      first.back = tick(40, () => !CabRide.back) >= 0; first.drives = cab.ai === 'traffic' && cab.hasDriver;
      g.hurt = hurt; g.copShoot = shoot; res.moods[mood] = first;
    }
    // Knocking him out ends it, and the cab is there for the taking
    const cab = Traffic.spawnAt(World.randomRoadPoint(), 'taxi'); g.cars.push(cab); P.pos.set(cab.pos.x + 3, 0, cab.pos.z); CabRide.anger(cab, 'stubborn'); tick(5, () => CabRide.fight.ped); CabRide.fight.ped.kill(P.pos); tick(0.2);
    res.down = !CabRide.fight && !cab.hasDriver && !cab.occupied;
    stand(0, 60); Police.setLevel(2); res.wanted = CabRide.order(place(200, 200)); Police.clear(true);
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out, null, 1));
  assert.equal(out.lost, 0, 'no way found');
  for (const r of out.rides) assert.ok(r.ok && r.came >= 0 && r.reach < 40 && r.inside && r.took > 0 && r.end < 45 && r.paid && r.seen, 'ride: ' + JSON.stringify(r));
  assert.ok(out.skip[0] < 45 && out.skip[1], 'skip');
  const m = out.moods;
  assert.ok(m.meek.out && m.meek.calm > 0 && m.meek.calm < 34, 'meek driver');
  assert.ok(m.stubborn.out && m.stubborn.hits > 5 && m.stubborn.calm === -1 && m.stubborn.lost, 'stubborn driver');
  assert.ok(m.armed.out && m.armed.shots > 3, 'armed driver');
  assert.ok(out.down && out.wanted === false, 'ending');
  console.log('PASS cab.cjs: 4 rides, skip, meek, stubborn and armed drivers');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
