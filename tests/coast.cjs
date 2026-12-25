// Frost City Harbor & Shoreline integrity test (headless Node).
const assert = require('assert');
const harness = require('./harness.cjs');

async function verifyCoast() {
  const { run } = await harness.boot({ quality: 'low', traffic: 4, peds: 4 });
  const res = run(`({
    blocks: World.blocks.length,
    harborLamps: (World.harborLamps || []).length,
    pines: (World.pines || []).length,
    benches: (World.benches || []).length,
    lots: World.lots.length,
    pier: !!World.pier
  })`);
  assert(res.blocks === 64, 'Expected 8x8 = 64 city blocks, got ' + res.blocks);
  assert(res.harborLamps > 0, 'Expected harbor promenade lamps');
  assert(res.pines > 0, 'Expected snowpine trees planted');
  assert(res.lots > 40, 'Expected varied building lots, got ' + res.lots);
  assert(res.pier, 'Expected Glacier Lighthouse Pier');

  // The mountains are backdrop: none may reach the ground a player can walk, drive or sail on, nor the border forest.
  const range = run(`(() => {
    const edge = World.half + 92, west = World.shoreX - 180;
    const reachE = World.collide(9999, 0, 0).x, reachN = -World.collide(0, -9999, 0).z;
    const reachS = World.collide(0, 9999, 0).z, reachW = World.collide(-9999, 0, 0).x;
    let nearest = Infinity;
    for (const m of World.mountains) {
      const dx = Math.max(m.x - edge, west - m.x, 0), dz = Math.max(Math.abs(m.z) - edge, 0);
      nearest = Math.min(nearest, Math.hypot(dx, dz) - m.baseR);
    }
    return { count: World.mountains.length, nearest: Math.round(nearest), inside: reachE <= edge && reachN <= edge && reachS <= edge && reachW >= west };
  })()`);
  assert(range.count === 28, 'Expected 28 backdrop mountains, got ' + range.count);
  assert(range.inside, 'The area a player can reach grew past the area the mountains keep clear of');
  assert(range.nearest >= 20, 'A mountain comes within ' + range.nearest + ' m of the map');
  console.log('PASS harbor.cjs', res, range);
}

verifyCoast().catch((err) => {
  console.error(err);
  process.exit(1);
});
