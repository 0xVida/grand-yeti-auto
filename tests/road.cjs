// Jams and who gets shouted at, silence towards a passing car, and drivers with a gun who must find a line of fire.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 14 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, res = {}, said = [];
    g.prologueDone = true; g.running = true; g.autosave = () => {};
    g.hud = Object.assign(g.hud || {}, { notify() {}, objective() {}, banner() {}, help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    YetiPhone.game = g; Police.clear(true); StreetLife.cast = () => {};
    let clock = 100; Speech.time = () => clock; Speech.mouth = () => 0;
    Speech.say = (who, what) => { said.push(who + ':' + what); return !!(SPEECH_LINES[who] && SPEECH_LINES[who][what]); };
    const shouts = () => said.filter((s) => s.endsWith(':jam') && !s.startsWith('lofi')).length;
    for (const c of g.cars.splice(0)) if (c.dispose) c.dispose(); Traffic.cars = g.cars;
    g.peds.forEach((p, i) => p.standAt(-280 + i * 2, -290));
    const drive = (sec) => { for (let i = 0; i < sec * 20; i++) { clock += 0.05; g.elapsed += 0.05; Traffic.update(0.05, g.aiCtx()); Signals.update(0.05); } };
    // A queue of cars driving north on one road, the first one 20 m before 'at'
    const queue = (at, n = 3) => { for (const c of g.cars.splice(0)) c.dispose(); said.length = 0; Traffic.nextScream = 0; const lane = { axis: 'z', line: 4, sgn: 1, off: 5.7 }; const list = []; for (let i = 0; i < n; i++) { const z = at - 20 - i * 9, [x] = Traffic.laneXZ(lane, z); const c = Traffic.spawnAt({ axis: 'z', line: 4, sgn: 1, lane: 5.7, x, z, dir: 0 }, 'sedan'); c.fuse = 999; g.cars.push(c); list.push(c); } return [list, Traffic.laneXZ(lane, at)[0]]; };
    const mid = World.lines[4] + 38;

    // Lofi stands in the road
    let [cars, x] = queue(mid); P.pos.set(x, 0, mid); drive(16); res.standing = shouts(); res.turns = new Set(said).size;
    // He steps aside: quiet, and they drive on
    P.pos.set(x + 9, 0, mid); drive(1); said.length = 0; drive(8); res.aside = [shouts(), cars[0].speed > 3];
    // His parked car in the lane
    [cars, x] = queue(mid); P.pos.set(x + 9, 0, mid); const own = new Vehicle(g.scene, x, mid, 0, 1, 'sport'); g.cars.push(own); own.ai = null; own.hasDriver = false; drive(16); res.parked = shouts();
    // A queue at a red light: nobody shouts, also not behind Lofi who waits there too
    const stop = World.lines[5] - World.ROAD / 2 - 3; Signals.state = () => 'red';
    [cars, x] = queue(stop); P.pos.set(x + 9, 0, stop - 8); drive(25); res.light = shouts(); res.stopped = cars.every((c) => c.speed < 0.5);
    [cars, x] = queue(stop - 2); own.pos.set(x, 0, stop - 2); own.yaw = 0; own.occupied = true; g.cars.push(own); g.driving = true; g.currentCar = own; drive(20); res.behindHim = shouts();
    // The same place on green: now he is in the way
    Signals.state = () => 'green'; drive(14); res.green = shouts(); g.driving = false; own.occupied = false; g.currentCar = null;

    // Somebody in the way for long: they go round him without touching him, or get out
    Signals.state = () => 'green';
    const box = (c, p) => { const dx = p.x - c.pos.x, dz = p.z - c.pos.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return Math.max(Math.abs(dx * k - dz * s) - c.halfW, Math.abs(dx * s + dz * k) - c.halfL); };
    const corners = (c) => [-1, 1].flatMap((a) => [-1, 0, 1].map((b) => ({ x: c.pos.x + Math.cos(c.yaw) * c.halfW * a + Math.sin(c.yaw) * c.halfL * b, z: c.pos.z - Math.sin(c.yaw) * c.halfW * a + Math.cos(c.yaw) * c.halfL * b })));
    Traffic.chooseTurn = () => 'straight';
    const jam = (lane, what, plan, sec) => {
      const at = World.lines[4] + 14; for (const c of g.cars.splice(0)) c.dispose(); RoadRage.out = null; said.length = 0;
      const [bx] = Traffic.laneXZ({ axis: 'z', line: 4, sgn: 1, off: lane }, at); const list = [];
      for (let i = 0; i < 3; i++) { const z = at - 16 - i * 9; const c = Traffic.spawnAt({ axis: 'z', line: 4, sgn: 1, lane, x: bx, z, dir: 0 }, 'sedan'); c.plans = plan; c.fuse = 4; c.reckless = false; g.cars.push(c); list.push(c); }
      let stop = null; if (what === 'car') { stop = new Vehicle(g.scene, bx, at, 0, 1, 'sport'); stop.ai = null; stop.hasDriver = false; g.cars.push(stop); P.pos.set(bx + 30, 0, at); Speech.lastCar = null; } else P.pos.set(bx, 0, at);
      let near = 9, wrong = 0, out = 0, hits = 0, back = false; const hurt = g.hurt; g.hurt = () => { hits++; };
      const passed = new Set();
      for (let i = 0; i < sec * 20; i++) { clock += 0.05; g.elapsed += 0.05; Traffic.update(0.05, g.aiCtx()); const pc = g.pedCtx(); if (RoadRage.out) { out++; RoadRage.out.ped.update(0.05, pc); if (plan === 'fight' && i > sec * 13) RoadRage.out.ped.timer = 0; } else if (out) back = true; RoadRage.update(0.05);
        for (const c of list) { if (stop) near = Math.min(near, ...corners(stop).map((q) => box(c, q)), ...corners(c).map((q) => box(stop, q))); else if (plan !== 'fight') near = Math.min(near, box(c, P.pos)); if (c.lane.off < 0) wrong++; if (c.pos.z > at + 8) passed.add(c); } }
      g.hurt = hurt; return { near: +near.toFixed(2), passed: passed.size, wrong, out, hits, back, lanes: list.map((c) => c.lane.off) };
    };
    res.passOuter = jam(5.7, 'car', 'pass', 40); res.passInner = jam(2.1, 'car', 'pass', 40); res.passMan = jam(5.7, 'man', 'pass', 40);
    // Both lanes blocked: over to the other side of the road and back again
    { const was = RoadRage.free; RoadRage.free = function (v, off, ...r) { return off === 5.7 && v.pos.z < World.lines[4] + 20 && v.lane.off > 0 ? false : was.call(this, v, off, ...r); }; res.wrongSide = jam(2.1, 'car', 'pass', 45); RoadRage.free = was; }
    res.fight = jam(5.7, 'man', 'fight', 40);
    Signals.state = () => 'red';

    // Driving past people: not a word. On foot: they talk
    const crowd = () => g.peds.forEach((p, i) => { if (p.kind === 'civ') { p.standAt(x + 3.4, mid + i * 3); p.state = 'walk'; p.chatCd = 0; p.quietUntil = 0; } });
    const pass = () => { said.length = 0; for (let i = 0; i < 200; i++) { clock += 0.05; g.elapsed += 0.05; const at = g.focusPos(); const c = g.pedCtx(); for (const p of g.peds) { p.chatCd = Math.min(p.chatCd, 0.2); p.quietUntil = 0; p.update(0.05, c); } StreetLife.update(0.05); Speech._t = 0; Speech.update(0.05); } return said.filter((s) => !/^lofi|marco|dealer|:near/.test(s)).length; };
    g.driving = true; g.currentCar = own; own.pos.set(x, 0, mid + 10); own.speed = 5; crowd(); res.slow = pass(); own.speed = 14; crowd(); res.fast = pass();
    g.driving = false; g.currentCar = null; own.pos.set(x + 60, 0, mid); P.pos.set(x + 3.4, 0, mid + 9); crowd(); res.foot = pass();

    // Armed cab drivers: Lofi hides behind the corner of a building, or stands on the other side of the cab
    const lots = World.lots.filter((l) => l.h > 6 && Math.abs(l.cx) < 230 && Math.abs(l.cz) < 230), hunts = [];
    for (let k = 0; k < 24; k++) {
      const lot = lots[(k * 7) % lots.length], a = World.collide(lot.cx - lot.w / 2 - 1.2, lot.cz, 0.5), b = World.collide(lot.cx, lot.cz + lot.d / 2 + 1.2, 0.5);
      const ped = g.peds.find((p) => p.kind === 'civ'); ped.dead = false; ped.standAt(a.x, a.z); P.pos.set(b.x, World.groundAt(b.x, b.z), b.z);
      Object.assign(ped, { temper: 'shooter', state: 'shoot', timer: 60, health: 60, cabbie: true, detours: 0, detourT: 0, stuckT: 0 }); if (!ped.gun) ped.gun = makeGunMesh('pistol'); ped.fireCd = 1;
      let shots = 0; const was = g.copShoot; g.copShoot = () => { shots++; }; let first = -1;
      for (let i = 0; i < 700; i++) { ped.timer = 60; ped.update(0.05, g.pedCtx()); if (shots && first < 0) { first = i / 20; break; } }
      g.copShoot = was; hunts.push(first); ped.state = 'walk';
    }
    res.hunts = hunts;
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out, null, 1));
  assert.ok(out.standing >= 2 && out.turns >= 1, 'nobody shouts at Lofi in the road');
  assert.deepEqual(out.aside, [0, true], 'they drive on');
  assert.ok(out.parked >= 2, 'a parked car in the way');
  assert.ok(out.light === 0 && out.behindHim === 0 && out.stopped, 'quiet at a red light');
  assert.ok(out.green >= 1, 'sleeping at a green light');
  for (const k of ['passOuter', 'passInner', 'passMan', 'wrongSide']) assert.ok(out[k].passed >= 1 && out[k].near > 0.1, k + ' ' + JSON.stringify(out[k]));
  assert.ok(out.wrongSide.wrong > 0 && out.wrongSide.lanes.every((l) => l > 0), 'against the traffic and back');
  assert.ok(out.fight.out > 0 && out.fight.hits > 0 && out.fight.back, 'the angry one: ' + JSON.stringify(out.fight));
  assert.ok(out.slow === 0 && out.fast === 0 && out.foot > 0, 'talk only on foot ' + [out.slow, out.fast, out.foot]);
  assert.ok(out.hunts.filter((t) => t >= 0).length >= 22, 'armed drivers find a way: ' + out.hunts);
  console.log('PASS road.cjs: jams, red lights, passing cars and armed drivers');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
