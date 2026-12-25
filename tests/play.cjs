// Drift contest and penalties.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 16 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, notes = [], res = {};
    g.prologueDone = true; g.running = true; g.autosave = () => {};
    g.hud = Object.assign(g.hud || {}, { notify: (m) => notes.push(m), objective() {}, banner: (a, b) => notes.push(a + ' ' + b), help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    Shops.renderMenu = () => {}; Police.clear(true);
    // ---- drift: driven by a simple driver who circles on the ice
    const d = DriftNight.ring(), c = new Vehicle(g.scene, d.x, d.z, Math.PI, 0, 'sport'); g.cars.push(c); c.fuel = 1;
    const lap = (skill, sec) => { for (let i = 0; i < sec * 20 && DriftNight.active; i++) { const t = i / 20; g.keys = skill(t, c); g.elapsed += 0.05; g.updateDriving(0.05); DriftNight.update(0.05); } g.keys = {}; };
    const go = (skill) => { g.driving = true; g.currentCar = c; c.health = 100; c.pos.set(d.x, 0, d.z); g.cash = 0; notes.length = 0; Shops.interact(g); const start = !!DriftNight.active; lap(skill, 70); return { start, over: !DriftNight.active, cash: g.cash, note: notes.filter((n) => /points|GOLD|SILVER|BRONZE/.test(n))[0] || notes[notes.length - 1] }; };
    const circle = (t, v) => { const r = Math.hypot(v.pos.x - d.cx, v.pos.z - d.cz); return { w: v.speed < 11 || r > 30, s: v.speed > 13, d: true }; };
    res.good = go(circle); res.best = DriftNight.best;
    res.straight = go((t, v) => ({ w: t < 0.4 }));
    res.lazy = go((t, v) => { const on = Math.floor(t / 2.2) % 2 === 0; return { w: v.speed < 10, s: v.speed > 12, d: on, a: false }; });
    const again = go(circle); res.again = again.cash; res.saved = DriftNight.serialize();
    // a crash loses the open slide
    g.driving = true; g.currentCar = c; c.health = 100; c.pos.set(d.x, 0, d.z); Shops.interact(g); lap(circle, 8); const open = DriftNight.active.chain; c.health -= 20; DriftNight.update(0.05); res.crash = [open > 50, DriftNight.active.chain < 20]; DriftNight.stop();
    g.driving = false; g.currentCar = null;

    // ---- penalties
    const p = Penalty.pitch(), civ = g.peds.filter((q) => q.kind === 'civ');
    const step = (sec, until) => { for (let i = 0; i < sec * 20; i++) { g.elapsed += 0.05; const x = g.pedCtx(); for (const q of g.peds) q.update(0.05, x); Penalty.update(0.05); if (until && until()) return i / 20; } return -1; };
    const stand = () => { P.pos.set(p.x + 1, World.groundAt(p.x, p.z), p.z + 1); };
    civ.forEach((q, i) => { q.pos.set(-200, 0, -200 + i * 6); q.state = 'walk'; });
    stand(); Shops.interact(g); res.alone = Penalty.state; step(3); res.still = Penalty.state; Shops.interact(g); res.down = Penalty.state;
    // somebody passes by while he waits
    Shops.interact(g); civ[0].place({ x: p.x + 14, z: p.gateZ + 8, block: civ[0].nearestBlock(), side: 0 }); civ[0].standAt(p.x + 14, p.gateZ + 8); step(1.5); res.asked = Penalty.state;
    res.walk = step(45, () => Penalty.playing);
    const games = [];
    const match = (aim, power) => {
      g.cash = 0; notes.length = 0; let goals = 0;
      for (let n = 0; n < 5 && Penalty.active; n++) { step(0.5); Penalty.aim = { x: aim(n)[0], y: aim(n)[1] }; Penalty.power = power; Penalty.shoot(); step(4, () => Penalty.state === 'aim' || !Penalty.state); }
      games.push([notes.find((m) => /of 5/.test(m)), g.cash]);
    };
    match((n) => [n % 2 ? 2.3 : -2.3, 0.5], 0.75); res.first = games[0]; res.after = [Penalty.state, civ[0].state, Math.abs(civ[0].mesh.rotation.z) < 0.01];
    const stats = (aim, power, skill) => { let k = 0; const N = 400; Penalty.state = 'aim'; Penalty.skill = skill; for (let i = 0; i < N; i++) { Penalty.aim = { x: aim(i)[0], y: aim(i)[1] }; Penalty.power = power; Penalty.shoot(); if (Penalty.kick.goal) k++; } Penalty.state = ''; return Math.round(k / N * 100); };
    res.odds = { cornerGood: stats((i) => [i % 2 ? 2.35 : -2.35, 0.5], 0.75, 0.8), cornerWeak: stats((i) => [i % 2 ? 2.35 : -2.35, 0.5], 0.3, 0.8), middle: stats(() => [0, 0.8], 0.7, 0.65), cornerEasy: stats((i) => [i % 2 ? 2.35 : -2.35, 0.5], 0.75, 0.45), full: stats((i) => [i % 2 ? 2.3 : -2.3, 1.2], 1, 0.6) };
    // the police end it
    stand(); civ[1].place({ x: p.x, z: p.gateZ + 6, block: civ[1].nearestBlock(), side: 0 }); civ[1].standAt(p.x, p.gateZ + 6); Shops.interact(g); step(1); Police.setLevel(1); step(0.2); res.police = Penalty.state; Police.clear(true);
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out, null, 1));
  assert.ok(out.good.start && out.good.over && out.good.cash >= 250, 'a steady drift should win something: ' + JSON.stringify(out.good));
  assert.ok(out.straight.cash === 0 && out.again < out.good.cash && out.saved.best > 0, 'drift prizes');
  assert.deepEqual(out.crash, [true, true], 'a crash loses the slide');
  assert.deepEqual([out.alone, out.still, out.down, out.asked], ['asking', 'asking', '', 'coming'], 'finding a keeper');
  assert.ok(out.walk > 0 && out.walk < 40, 'the keeper must reach his goal: ' + out.walk);
  assert.ok(/of 5/.test(out.first[0]) && out.after[0] === '' && out.after[1] === 'walk' && out.after[2], 'five shots');
  assert.ok(out.odds.middle < 45 && out.odds.cornerGood > 32 && out.odds.cornerGood < 85 && out.odds.cornerWeak < out.odds.cornerGood && out.odds.full < 65, 'penalty odds ' + JSON.stringify(out.odds));
  assert.equal(out.police, '');
  console.log('PASS play.cjs: drift contest and penalties');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
