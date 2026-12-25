// The first lesson, step by step, skipping it, and the way to the car in the garage.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');
(async () => {
  const { run } = await boot({ traffic: 0, peds: 4 });
  const out = JSON.parse(run(`
    const g = Game, P = g.player, h = Safehouse.pos(), res = {}, L = Lesson;
    g.running = true; g.prologueDone = true; g.autosave = () => {}; let started = 0;
    g.hud = Object.assign(g.hud || {}, { bigOpen: false, notify() {}, objective() {}, banner() {}, help() {}, toggleMap() {}, vehicle() {}, radio() {} });
    const c = g.heroCar; res.car = [Math.round(c.pos.x - h.x), Math.round(c.pos.z - h.z)]; const garage = Shops.list.find((s) => s.kind === 'garage'); res.inside = Math.abs(c.pos.x - garage.x) < 9 && c.pos.z < garage.z;
    const tick = () => { L.update(0.05); Missions.update(0.05); };
    const id = () => (L.active ? L.STEPS[L.step].id : '');
    P.pos.set(h.x, 0, h.z + 1); L.begin(() => { started++; Missions.start(Missions.list[0]); }); const seen = [id()]; tick(); res.waits = id(); res.quiet = !Missions.active;
    P.pos.set(h.x, 0, h.z + 9); tick(); seen.push(id());
    g.hud.bigOpen = true; tick(); g.hud.bigOpen = false; tick(); seen.push(id());
    YetiPhone.open = true; tick(); YetiPhone.open = false; tick(); seen.push(id());
    for (let i = 0; i < 3; i++) L.punched(); tick(); seen.push(id());
    // Shooting at the bottles from ten metres
    res.bottles = L.bottles.length; for (const b of L.bottles.slice()) { const o = new THREE.Vector3(b.x + 10, b.y + 0.7, b.z), d = new THREE.Vector3(b.x, b.y + 0.2, b.z).sub(o).normalize(); g.camera.position.copy(o); P.pos.set(b.x + 10, 0, b.z); const hit = g.aimRay(60, d); g._applyShotHit(hit, d, 10, P); }
    tick(); seen.push(id()); tick(); res.gone = L.bottles.length;
    res.target = Missions.target && Math.hypot(Missions.target.x - c.pos.x, Missions.target.z - c.pos.z) < 1;
    g.driving = true; g.currentCar = c; tick(); seen.push(id()); c.pos.z = h.z + 20; tick(); res.end = [id(), started, Missions.active && Missions.active.id]; res.seen = seen;
    // Skipping: he is still shown to his car, and on foot from far away straight to Marco
    g.driving = false; g.currentCar = null; Missions.abandon(); g.placeHeroCar(); P.pos.set(h.x, 0, h.z + 1); L.begin(() => { started++; Missions.start(Missions.list[0]); }); L.skip(); tick();
    res.skip = [L.active, started, Math.hypot(Missions.target.x - g.heroCar.pos.x, Missions.target.z - g.heroCar.pos.z) < 1]; P.pos.set(h.x + 60, 0, h.z); tick(); res.walk = Math.hypot(Missions.target.x - Missions.data.marco.x, Missions.target.z - Missions.data.marco.z) < 1;
    JSON.stringify(res);
  `));
  if (process.env.SHOW) console.log(JSON.stringify(out));
  assert.ok(out.inside, 'the car stands in the garage');
  assert.deepEqual(out.seen, ['walk', 'map', 'phone', 'fists', 'shoot', 'car', 'drive']);
  assert.ok(out.waits === 'walk' && out.quiet && out.bottles === 3 && out.gone === 0 && out.target, 'steps');
  assert.deepEqual(out.end, ['', 1, 'brawl']);
  assert.deepEqual([out.skip, out.walk], [[false, 2, true], true], 'skipping');
  console.log('PASS lesson.cjs: seven steps, skipping, and the car in the garage');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
