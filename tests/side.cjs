// Side activities: a whole cab shift, ATMs, snowmen, badges, stunt jumps and every shop.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { run } = await boot({ traffic: 0, peds: 6 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, res = {}, notes = [];
    g.prologueDone = true; g.running = true;
    g.hud = Object.assign(g.hud || {}, { notify: (m) => notes.push(m), objective() {}, banner: (a, b) => notes.push(a + ' ' + b), help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    YetiPhone.game = g; Shops.renderMenu = () => {};
    const car = new Vehicle(g.scene, 0, 0, 0, undefined, 'taxi'); g.cars.push(car);
    g.driving = true; g.currentCar = car; car.occupied = true;
    const park = (s) => { car.pos.set(s.x, World.groundAt(s.x, s.z), s.z); car.speed = 0; car.vlat = 0; P.pos.copy(car.pos); };
    const wait = (sec, until) => { for (let i = 0; i < sec * 20; i++) { g.elapsed += 0.05; YetiPhone.update(0.05); if (until && until()) return true; } return false; };

    // Four fares in a row without touching the phone again
    YetiPhone.run('taxi'); res.fares = [];
    for (let k = 0; k < 4; k++) {
      const f = YetiPhone.fare; if (!f) break;
      const cash = g.cash; park(f.pickup);
      const boarded = wait(8, () => f.stage === 'dropoff');
      wait(10); park(f.dropoff); wait(0.1);
      const paid = g.cash - cash; wait(1.2);
      const once = g.cash - cash === paid;
      res.fares.push({ boarded, paid, enough: paid >= f.reward, once, cleared: !YetiPhone.fare });
      wait(5, () => !!YetiPhone.fare);
    }
    res.chain = !!YetiPhone.fare;
    YetiPhone.run('taxi:cancel'); wait(6); res.offDuty = !YetiPhone.fare && !Missions.target;
    YetiPhone.run('taxi'); let f = YetiPhone.fare; park(f.pickup); wait(8, () => f.stage === 'dropoff'); car.destroyed = true; wait(0.2); res.wreck = !YetiPhone.fare; car.destroyed = false;
    YetiPhone.run('taxi'); f = YetiPhone.fare; park(f.pickup); wait(8, () => f.stage === 'dropoff'); const c0 = g.cash; wait(200); res.late = !YetiPhone.fare && g.cash === c0;
    // Every pickup and dropoff must be reachable: on a road, not inside a building
    let bad = 0; for (let i = 0; i < 300; i++) { const s = YetiPhone._pickRoadCurb(P.pos, 45, 250); if (World.collide(s.x, s.z, 1, 0.4).hit) bad++; } res.badSpots = bad;

    // Snowmen, barrels, badges
    res.snow = [FrostProps.snowmen.length, FrostProps.snowmen.filter((s) => World.collide(s.x, s.z, 0.3, World.groundAt(s.x, s.z) + 0.5).hit).length];
    const sm = FrostProps.snowmen[0], before = g.cash; car.pos.set(sm.x, 0, sm.z); car.speed = 9; FrostProps.update(0.05, g); res.smash = [g.cash - before, sm.alive]; car.speed = 0;
    res.badges = FrostProps.bribes.map((b) => {
      const y = World.groundAt(b.x, b.z);
      const free = !World.collide(b.x, b.z, 0.4, y + 0.5).hit;
      Police.setLevel(2); P.pos.set(b.x, y, b.z); g.driving = false; g.currentCar = null; FrostProps.update(0.05, g);
      return free && Math.abs(b.y - y) < 2 && Police.wanted === 1;
    });
    Police.clear(true);

    // Shops: every purchase works and is charged once
    const visit = (kind, drive) => { const s = Shops.list.find((x) => x.kind === kind); P.pos.set(s.x, World.groundAt(s.x, s.z), s.z); if (drive) { g.driving = true; g.currentCar = car; car.pos.copy(P.pos); } else { g.driving = false; g.currentCar = null; } g.cash = 3000; Police.clear(true); Shops.interact(g); return 3000 - g.cash; };
    const pick = (t, i) => { const st = Shops.menuState; st.onSelect(st.tabs[t].items[i], t, g); Shops.closeMenu(); return 3000 - g.cash; };
    g.hp = 20; res.eat = [visit('food'), g.hp];
    car.health = 40; car.nitro = 0; car.fuel = 0.5; res.fuel = [visit('fuel', true), car.nitro, car.health];
    car.health = 40; res.spray = [visit('spray', true), car.health];
    visit('guns'); res.gun = [pick(0, 3), P.owned.rifle, P.weapon]; visit('guns'); res.armor = [pick(1, 4), P.armor];
    visit('spa'); pick(0, 3); res.fur = P.look.fur; visit('clothes'); res.outfit = [pick(0, 1), P.look.outfit];
    g.save = () => { res.saved = true; }; g.hp = 10; visit('home'); pick(0, 0); res.rest = g.hp;
    const atm = visit('atm'); res.atm = [atm < 0, Police.wanted]; const c1 = g.cash; Shops.interact(g); res.atmEmpty = g.cash === c1;

    // Fuel: burns while driving, runs dry, never strands him in a mission, is paid by what is missing
    const pump = Shops.list.find((x) => x.kind === 'fuel'); res.pumps = Shops.list.filter((x) => x.kind === 'fuel').length;
    const ride = (sec, keys) => { g.keys = keys; for (let i = 0; i < sec * 20; i++) { car.pos.set(World.lines[4], 0, 0); g.updateDriving(0.05); } g.keys = {}; };
    g.driving = true; g.currentCar = car; g.boarding = null; car.fuel = 1; car.nitro = 0; ride(30, { w: true }); res.burn = car.fuel;
    car.fuel = 0.001; car.speed = 0; ride(4, { w: true }); car.speed = 0; ride(2, { w: true }); res.dry = [car.fuel, Math.abs(car.speed) < 0.2];
    g.cash = 100; YetiPhone.run('fuelcan'); res.can = [100 - g.cash, +car.fuel.toFixed(2)]; ride(2, { w: true }); res.again = car.speed > 1; car.speed = 0;
    Missions.active = { id: 'x' }; car.fuel = 0.05; ride(60, { w: true }); res.mission = car.fuel > 0.03; Missions.active = null;
    car.fuel = 0.1; g.cash = 20; car.pos.set(pump.x, 0, pump.z); car.speed = 0; Shops.interact(g); res.part = [g.cash, +car.fuel.toFixed(2)];
    car.fuel = 1; car.health = 100; car.nitro = 1; g.cash = 500; Shops.interact(g); res.fullTank = g.cash;

    // Stunt jumps pay
    res.stunts = World.ramps.filter((r) => [38, -326].includes(Math.round(r.x))).map((r) => {
      const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), c = new Vehicle(g.scene, r.x - fx * (r.len / 2 + 55), r.z - fz * (r.len / 2 + 55), r.yaw, 0, 'sport');
      g.currentCar = c; g.driving = true; c.fuel = 1; g.cash = 0; g.airStart = undefined; g.keys = { w: true, shift: true };
      for (let i = 0; i < 480 && g.driving && !g.cash; i++) { g.elapsed += 1 / 60; g.updateDriving(1 / 60); }
      g.keys = {}; return g.cash;
    });

    // Cars: buying, the full garage, selling, saving and loading
    const M = Garage.MODELS; g.driving = false; g.currentCar = null; P.pos.set(0, 0, 0);
    g.cash = 1000; Garage.show(M[4], 0xffffff); res.poor = [Garage.buy(g, M[4], 1), g.cash, Garage.cars.length];
    g.cash = 60000; for (let i = 0; i < 5; i++) { Garage.show(M[i % 7], 0x123456); Garage.buy(g, M[i % 7], 0x123456); }
    res.bought = [60000 - g.cash, Garage.cars.length, new Set(Garage.cars.map((c) => c.bay)).size, Garage.cars.every((c) => g.cars.includes(c.veh))];
    Garage.parkAll(); res.bays = Garage.cars.every((c) => { const p = c.veh.pos; return !World.collide(p.x, p.z, c.veh.halfW, p.y + 0.3).hit; });
    res.outOfBay = Garage.cars.every((c) => { const v = c.veh, z = v.pos.z; for (let i = 0; i < 60; i++) v.drive(0.05, { throttle: 1, steer: 0 }); return v.pos.z - z > 8; });
    Garage.cars[1].veh.fuel = 0.4; Garage.cars[2].veh.destroyed = true;
    const kept = JSON.parse(JSON.stringify(Garage.serialize())), was = g.cars.length; Garage.restore(kept);
    res.loaded = [Garage.cars.length, +Garage.cars[1].veh.fuel.toFixed(2), Garage.cars[2].veh.destroyed, g.cars.length === was, Garage.owns(Garage.cars[0].veh)];
    const c2 = g.cash; YetiPhone.run('car:own0'); res.valet = c2 - g.cash;
    Garage.remove(Garage.cars[0]); res.left = [Garage.cars.length, g.cars.length === was - 1]; Garage.clear(); res.none = Garage.cars.length;
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out));
  assert.equal(out.fares.length, 4, 'the next fare must follow by itself');
  for (const f of out.fares) assert.ok(f.boarded && f.enough && f.once && f.cleared, 'cab fare broken: ' + JSON.stringify(f));
  assert.ok(out.fares[3].paid && out.chain && out.offDuty && out.wreck && out.late, 'cab shift rules');
  assert.equal(out.badSpots, 0, 'cab stops inside buildings');
  assert.ok(out.snow[0] > 0 && out.snow[1] === 0 && out.smash[0] === 15 && !out.smash[1], 'snowmen');
  assert.ok(out.badges.every(Boolean), 'UNWANTED badges');
  assert.deepEqual(out.eat, [25, 100]);
  assert.deepEqual(out.fuel, [40, 1, 75]);
  assert.deepEqual(out.spray, [200, 100]);
  assert.ok(out.pumps === 2 && out.burn < 0.97 && out.burn > 0.85, 'fuel use: ' + out.burn);
  assert.deepEqual([out.dry, out.again, out.mission], [[0, true], true, true], 'running dry');
  assert.deepEqual([out.can, out.part, out.fullTank], [[60, 0.35], [0, 0.35], 500], 'paying for fuel');
  assert.ok(out.stunts.length === 3 && out.stunts.every((c) => c >= 500), 'stunt bonus: ' + out.stunts);
  assert.deepEqual(out.poor, [false, 1000, 0], 'no money, no car');
  assert.deepEqual(out.bought, [5500 + 7500 + 12000 + 16000, 4, 4, true], 'four cars, four bays');
  assert.ok(out.bays && out.outOfBay, 'cars must fit and leave their bays');
  assert.deepEqual([out.loaded, out.valet, out.left, out.none], [[4, 0.4, false, true, true], 75, [3, true], 0], 'saving, valet or selling');
  assert.deepEqual(out.gun, [550, true, 'rifle']);
  assert.deepEqual(out.armor, [180, 100]);
  assert.equal(out.fur, 0x9368de);
  assert.deepEqual(out.outfit, [120, 'hoodie']);
  assert.ok(out.rest === 100 && out.saved && out.atm[0] && out.atm[1] === 1 && out.atmEmpty, 'home or ATM');
  console.log('PASS side.cjs: cab shift, snowmen, badges, ATMs, stunts, all shops, fuel and the garage');
})().catch((err) => { console.error(err); process.exit(1); });
