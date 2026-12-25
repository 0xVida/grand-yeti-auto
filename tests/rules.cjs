// World rules: ramps are walls from the high side, boats can be climbed, drivers react, one star stays on foot.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 10 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player;
    g.prologueDone = true;
    const still = new THREE.Vector3();
    const put = (x, z, y) => { P.climb = null; P.canClimb = false; P.ledgeScan = 0; P.vel.set(0, 0, 0); P.vy = 0; P.pos.set(x, y === undefined ? World.groundAt(x, z) : y, z); P.onGround = y === undefined; P.swimming = false; };
    const walk = (dx, dz, sec, each) => { const d = new THREE.Vector3(dx, 0, dz).normalize(); for (let i = 0; i < sec * 20; i++) { P.update(0.05, d, false, { cars: [], peds: [] }); if (each && each()) return true; } return false; };
    const res = { ramps: [] };

    for (const r of World.ramps.filter((w) => w.h >= 1.9 && w.h < 3.3)) {
      const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), sx = fz, sz = -fx;
      const at = (along, side) => [r.x + fx * along + sx * side, r.z + fz * along + sz * side];
      const top = r.base + r.h;
      put(...at(r.len / 2 + 2, 0)); const y0 = P.pos.y; if (top - y0 < 1) continue; // the pier ramp ends on the pier
      let peak = y0; walk(-fx, -fz, 3, () => { peak = Math.max(peak, P.pos.y); return false; });
      const highBlocked = peak < y0 + 0.5;
      put(...at(r.len * 0.3, r.wid / 2 + 2)); peak = P.pos.y; walk(-sx, -sz, 3, () => { peak = Math.max(peak, P.pos.y); return false; });
      const sideBlocked = peak < y0 + 0.6;
      put(...at(-r.len / 2 - 1, 0)); peak = P.pos.y; walk(fx, fz, 6, () => { peak = Math.max(peak, P.pos.y); return false; });
      const lowWalks = peak > top - 0.35;
      put(...at(r.len / 2 + 0.9, 0)); P.yaw = Math.atan2(-fx, -fz); P.jump(); for (let i = 0; i < 24; i++) P.update(0.05, still, false, { cars: [], peds: [] });
      const climbs = P.pos.y > top - 0.9;
      const car = new Vehicle(g.scene, ...at(-r.len / 2 - 14, 0), r.yaw); car.pos.y = World.groundAt(car.pos.x, car.pos.z);
      let carPeak = 0; for (let i = 0; i < 80; i++) { car.drive(0.05, { throttle: 1, steer: 0, handbrake: false }); carPeak = Math.max(carPeak, car.pos.y); }
      const back = new Vehicle(g.scene, ...at(r.len / 2 + 9, 0), r.yaw + Math.PI); back.pos.y = World.groundAt(back.pos.x, back.pos.z);
      let backPeak = 0; for (let i = 0; i < 50; i++) { back.drive(0.05, { throttle: 0.6, steer: 0, handbrake: false }); backPeak = Math.max(backPeak, back.pos.y); }
      res.ramps.push({ x: Math.round(r.x), highBlocked, sideBlocked, lowWalks, climbs, carUp: carPeak > top - 0.5, carBlocked: backPeak < top - 1 });
    }

    // Every boat, from both sides, by swimming into it
    res.boats = [];
    for (const [x, z] of [[-418, 47], [-436, 33.2], [-408, 86]]) for (const side of [1, -1]) {
      put(x + (side > 0 ? 1 : -1), z + side * 2.7, -1.25); P.yaw = side > 0 ? Math.PI : 0;
      const aboard = walk(0, -side, 6, () => !P.climb && P.onGround && Math.abs(P.pos.y - 1.05) < 0.05 && Math.abs(P.pos.z - z) < 2.1);
      const backInWater = walk(0, side, 3, () => P.swimming);
      res.boats.push({ aboard, backInWater });
    }
    put(-450, 45.5, -1.25); P.yaw = Math.PI; res.pier = walk(0, -1, 6, () => !P.climb && P.onGround && Math.abs(P.pos.y - 2.1) < 0.05);
    put(-470, 0, -1.25); res.openSea = !walk(0, 1, 4, () => !!P.climb || P.canClimb);
    put(-450, 44.6, 2.4); res.noInvisibleFloor = walk(0, 1, 2, () => P.swimming);

    // Drivers: shot, burning, crashed, and one who never gets out
    const road = World.lines[3];
    const spawn = (z) => { const v = Traffic.spawnAt({ x: road - 2.1, z, dir: 0, axis: 'z', line: 3, sgn: 1, lane: 2.1 }); g.cars.push(v); return v; };
    put(road + 9, 0);
    if (!Traffic.cars.length) Traffic.cars = g.cars;
    const sim = { vehicles: g.cars, peds: g.peds, playerPos: P.pos, driving: false };
    const runTraffic = (sec, stop) => { for (let i = 0; i < sec * 20; i++) { Traffic.update(0.05, sim); if (stop && stop()) return true; } return false; };
    let fled = 0, bailed = 0;
    for (let i = 0; i < 24; i++) {
      const v = spawn(-60 + (i % 5) * 9); v.speed = 9;
      Traffic.alarm(v, P.pos, 'shot');
      if (v.panicT > 0) { runTraffic(2); if (v.speed > 14 || !v.hasDriver) fled++; } else { runTraffic(4); if (!v.hasDriver) bailed++; }
      g.cars.splice(g.cars.indexOf(v), 1);
    }
    res.shot = { fled, bailed };
    const burning = spawn(-30); burning.health = 15; runTraffic(3); res.fireBail = !burning.hasDriver;
    res.runner = g.peds.some((p) => p.state === 'flee' && p.pos.distanceTo(burning.pos) < 8);
    const bang = spawn(20); bang.lastHitByPlayer = true; bang.damage(999); res.blastDriver = g.peds.some((p) => p.dead && p.pos.distanceTo(bang.pos) < 9);

    // One star: officers on foot, no cars, no shots
    const chase = (level, sec) => {
      Police.clear(true); Police.setLevel(level); let shots = 0, cars = 0, cops = 0; Police.spawnCd = 0;
      for (let i = 0; i < sec * 20; i++) {
        Police.update(0.05, { focus: P.pos, playerDriving: false, playerDead: true, currentCar: null, playerHostile: true, playerSpeed: 6, carSpeed: 0,
          copCtx: { playerPos: P.pos, wanted: Police.wanted, playerDriving: false, playerSpeed: 6, onCopShoot: () => shots++, carNear: () => false } });
        cars = Math.max(cars, Police.cars.length); cops = Math.max(cops, Police.cops.length);
      }
      return { shots, cars, cops };
    };
    put(road + 9, 0);
    const alive = (level, sec) => { const o = Police.update; Police.update = function (dt, c) { c.playerDead = false; c.playerSpeed = 6; return o.call(this, dt, c); }; g.busted = () => {}; const r = chase(level, sec); Police.update = o; return r; };
    res.star1 = alive(1, 25); res.star2 = alive(2, 40);
    Police.clear(true);
    const civ = () => ({ killedByPlayer: true, kind: 'civ', pos: P.pos }), thug = Object.assign(civ(), { missionEnemy: true });
    const levels = []; g.onPedKilled(thug); levels.push(Police.wanted); g.onPedKilled(civ()); levels.push(Police.wanted); g.onPedKilled(civ()); levels.push(Police.wanted); g.onPedKilled(civ()); levels.push(Police.wanted);
    res.heat = levels; Police.clear(true);
    globalThis.__json = JSON.stringify(res); __json;
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out, null, 1));
  assert.ok(out.ramps.length >= 4, 'ramps missing');
  for (const r of out.ramps) for (const k of ['highBlocked', 'sideBlocked', 'lowWalks', 'climbs', 'carUp', 'carBlocked']) assert.ok(r[k], `ramp at ${r.x}: ${k}`);
  for (const b of out.boats) assert.ok(b.aboard && b.backInWater, 'boat cannot be boarded or left');
  assert.ok(out.openSea && out.pier && out.noInvisibleFloor, 'pier edge');
  assert.ok(out.shot.fled > 3 && out.shot.bailed > 3 && out.fireBail && out.runner && out.blastDriver, 'drivers do not react');
  assert.deepEqual([out.star1.cars, out.star1.shots, out.star1.cops > 0], [0, 0, true], 'one star must be officers on foot');
  assert.ok(out.star2.cars === 1 || out.star2.cars === 2, 'two stars bring one car at a time');
  assert.deepEqual(out.heat, [0, 1, 1, 2]);
  console.log(`PASS rules.cjs: ${out.ramps.length} ramps, ${out.boats.length} boat sides, drivers ${out.shot.fled} fled ${out.shot.bailed} got out`);
})().catch((err) => { console.error(err); process.exit(1); });
