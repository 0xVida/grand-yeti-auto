// Frost City Lighting & Atmosphere smoke test (headless Node).
const assert = require('assert');
const harness = require('./harness.cjs');

async function verifyLighting() {
  const { run } = await harness.boot({ quality: 'low', traffic: 2, peds: 2 });
  const res = run(`({
    hours: Env.hours,
    harborLamps: (World.harborLamps || []).length,
    lampLight: !!Lighting.bake,
    weatherNames: Weather.names
  })`);
  assert(res.hours >= 0 && res.hours < 24, 'Valid initial hour');
  assert(res.harborLamps > 0, 'Harbor lamps registered for lighting bake');
  assert(res.lampLight, 'Lighting.bake exists');
  assert(Array.isArray(res.weatherNames) && res.weatherNames.length >= 3, 'Weather modes exist');
  console.log('PASS lighting.cjs', res);
}

verifyLighting().catch((err) => {
  console.error(err);
  process.exit(1);
});
