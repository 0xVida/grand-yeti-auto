// Frost City Gameplay & Mission smoke test (headless Node).
const assert = require('assert');
const harness = require('./harness.cjs');

async function verifyGameplay() {
  const { run } = await harness.boot({ quality: 'low', traffic: 6, peds: 8 });
  const info = run(`({
    missions: MISSION_LIST.length,
    heroCar: Game.heroCar ? Game.heroCar.name : null,
    spawnY: Game.player.pos.y,
    surface: World.surfaceAt(Game.player.pos.x, Game.player.pos.z),
    shops: Shops.list.map(s => s.kind),
    snowmen: FrostProps.snowmen.length,
    unwanted: FrostProps.bribes.length
  })`);
  assert(info.missions === 6, 'Expected 6 Frost City missions, got ' + info.missions);
  assert(info.heroCar === 'Glacier GT', 'Expected Glacier GT hero car, got ' + info.heroCar);
  assert(info.shops.includes('food') && info.shops.includes('spray') && info.shops.includes('guns') && info.shops.includes('clothes') && info.shops.includes('fuel') && info.shops.includes('spa'), 'Missing expected shops: ' + info.shops.join(','));
  assert(info.snowmen <= 8, 'Expected rare snowmen, got ' + info.snowmen);
  assert(info.unwanted === 6, 'Expected 6 Unwanted badges, got ' + info.unwanted);
  // Step a few ticks headlessly to ensure zero runtime errors
  run(`for (let i = 0; i < 10; i++) Game.update(0.016);`);
  console.log('PASS gameplay.cjs', info);
}

verifyGameplay().catch((err) => {
  console.error(err);
  process.exit(1);
});
