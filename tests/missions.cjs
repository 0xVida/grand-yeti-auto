// Plays the whole campaign headlessly: every mission must start, finish and pay out,
// and a failed or abandoned one must clean up after itself.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const { context, run } = await boot({ traffic: 4, peds: 4 });
  run(`
    const g = Game;
    g.prologueDone = true;
    g.godMode = true;
   
    const tick = (n) => { for (let i = 0; i < n; i++) Missions.update(0.05); };
    const go = (x, z) => {
      const at = g.driving ? g.currentCar.pos : g.player.pos;
      at.set(x, World.groundAt(x, z), z);
    };
    const sit = (veh) => { g.driving = true; g.currentCar = veh; veh.occupied = true; };
    const leave = () => { if (g.currentCar) g.currentCar.occupied = false; g.driving = false; g.currentCar = null; };

    // A lost courier car fails the mission, and four failed tries leave no cars behind
    const slalom = Missions.list.find((m) => m.id === 'slalom');
    const before = g.cars.length;
    for (let i = 0; i < 4; i++) { Missions.start(slalom); Missions.fail('test'); }
    const leaked = g.cars.length - before;
    Missions.start(slalom);
    Missions.data.car.sunk = true;
    tick(1);
    const lostCarFails = Missions.active === null;

    const story = [];
    for (let m = 0; m < Missions.list.length; m++) {
      const quest = Missions.next;
      const cashBefore = g.cash;
      const giver = quest.giverPos(g);
      leave();
      go(giver.x, giver.z);
      tick(1);
      const started = Missions.active === quest;
      for (let n = 0; Missions.active && n < 200; n++) {
        const d = Missions.data;
        for (const foe of [].concat(d.rivals || [], d.guards || [], d.crew || [])) foe.dead = true;
        if (quest.id === 'brawl') d.off = true; // he walks
        if (quest.id === 'water' && LofiWater.isOpen) LofiWater.close();
        if (quest.id === 'slalom' && !g.driving) sit(d.car);
        if (quest.id === 'convoy' && Missions.stage === 0) d.car.destroyed = true;
        if (Police.wanted > 0) Police.wanted = 0;
        if (Missions.target) go(Missions.target.x, Missions.target.z);
        tick(1);
      }
      story.push({ id: quest.id, started, passed: Missions.index === m + 1, paid: g.cash - cashBefore === quest.reward });
    }
    globalThis.__out = { leaked, lostCarFails, story, packages: Pickups.items.filter((p) => p.kind === 'package').length };
  `);
  const out = context.__out || context.globalThis.__out;
  assert.equal(out.leaked, 0, 'failed missions leave cars behind');
  assert.equal(out.lostCarFails, true, 'losing the courier car must fail the mission');
  assert.equal(out.packages, 0, 'mission crates are left lying around');
  for (const m of out.story) assert.ok(m.started && m.passed && m.paid, `${m.id} cannot be completed`);
  console.log(`PASS missions.cjs: ${out.story.map((m) => m.id).join(', ')}`);
})().catch((err) => { console.error(err); process.exit(1); });
