// Frost City Gameplay & Mission smoke test (headless Node).
const assert = require('assert');
const harness = require('./harness.cjs');

async function verifyGameplay() {
  const { run } = await harness.boot({ quality: 'low', traffic: 6, peds: 8 });
  const info = run(`({
    missions: MISSION_LIST.length,
    sideGigs: SideGigs.list.length,
    heroCar: Game.heroCar ? Game.heroCar.name : null,
    spawnY: Game.player.pos.y,
    surface: World.surfaceAt(Game.player.pos.x, Game.player.pos.z),
    shops: Shops.list.map(s => s.kind),
    snowmen: FrostProps.snowmen.length,
    unwanted: FrostProps.bribes.length
  })`);
  assert(info.missions === 5, 'Expected 5 Frost City missions, got ' + info.missions);
  assert(info.sideGigs === 20, 'Expected 20 Frost City side gigs, got ' + info.sideGigs);
  assert(info.heroCar === 'Glacier GT', 'Expected Glacier GT hero car, got ' + info.heroCar);
  assert(info.shops.includes('food') && info.shops.includes('spray') && info.shops.includes('guns') && info.shops.includes('clothes') && info.shops.includes('fuel') && info.shops.includes('spa'), 'Missing expected shops: ' + info.shops.join(','));
  assert(info.snowmen <= 8, 'Expected rare snowmen, got ' + info.snowmen);
  assert(info.unwanted === 6, 'Expected 6 Unwanted badges, got ' + info.unwanted);
  // Step a few ticks headlessly and verify SideGigs idempotency & payout
  const gigCheck = run(`(() => {
    const startCash = Game.cash;
    const first = SideGigs.complete('street_talk', Game);
    const second = SideGigs.complete('street_talk', Game);
    for (let i = 0; i < 45; i++) Game.update(0.016);
    const gained = Game.cash - startCash;
    const snap = SideGigs.serialize();
    SideGigs.reset();
    SideGigs.restore(snap);
    return { first, second, gained, restored: SideGigs.isDone('street_talk') };
  })()`);
  assert(gigCheck.first === true && gigCheck.second === false, 'SideGigs.complete must be idempotent');
  assert(gigCheck.gained === 200, 'Expected street_talk reward of 200, got ' + gigCheck.gained);
  assert(gigCheck.restored === true, 'SideGigs.restore must restore completed gigs');
  console.log('PASS gameplay.cjs', info);
}

verifyGameplay().catch((err) => {
  console.error(err);
  process.exit(1);
});
