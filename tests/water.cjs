// The water tower: where it stands, and that a gift counts once and only when it really arrived
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');
(async () => {
  const { context, run } = await boot();
  const ev = (code) => { run(`globalThis.__r = (${code});`); return context.__r; };
  assert.equal(ev("Shops.list.filter((s) => s.kind === 'water').length"), 1);
  assert.ok(ev("LofiWater.at && World.zoneName(LofiWater.at.x, LofiWater.at.z)").includes('GLACIER PLAZA'));
  assert.ok(ev("Math.abs(LofiWater.at.x - World.ramps.find((r) => r.x === 38).x) > 7"), 'the run-up to the ramp stays free');
  const lib = await import('../wallet/water-check.js');
  const W = '0xb1a99b2135e594ed62506352a79362a146dda11398cacb187cb42533b66ce69c', D = 'A1b2C3d4E5f6G7h8J9kAmBnCpDqErFsGtHuJvKwLxMy1';
  assert.equal(D.length, 44);
  for (const link of [D, ` https://suiscan.xyz/mainnet/tx/${D} `, `https://suivision.xyz/txblock/${D}?tab=Overview`]) assert.equal(lib.digestIn(link), D);
  for (const bad of ['', 'hello', W, 'https://suiscan.xyz/mainnet/account/' + W]) assert.equal(lib.digestIn(bad), null);
  const tx = (ok, address, amount, coinType = '0x2::sui::SUI') => ({ status: { success: ok }, balanceChanges: [{ address, amount, coinType }, { address: '0x5', amount: '-1', coinType }] });
  assert.deepEqual(lib.gifts(tx(true, W, '2500000000'), W), [{ coin: 'SUI', amount: 2.5 }]);
  for (const none of [tx(false, W, '5'), tx(true, '0x7', '5'), tx(true, W, '-5'), tx(true, W, '5', '0x9::fake::SUI'), null]) assert.deepEqual(lib.gifts(none, W), []);
  context.window.loadWaterCheck = async () => ({ digestIn: lib.digestIn, look: async () => lib.gifts(tx(true, W, '2000000000'), W) });
  run('Game.autosave = () => {}; LofiWater.game = Game; Game.cash = 0;');
  context.__D = D;
  run('globalThis.__p = LofiWater.check(__D);'); await context.__p;
  assert.equal(ev('Game.cash'), 4000);
  run('globalThis.__p = LofiWater.check(__D);'); await context.__p;
  assert.equal(ev('Game.cash'), 4000);
  assert.match(ev('LofiWater.bad'), /counted already/);
  console.log('PASS water.cjs: the tower, links, and every gift once');
  process.exit(0);
})().catch((e) => { console.error('FAIL water.cjs', e); process.exit(1); });
