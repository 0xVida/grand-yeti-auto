// Save-Synced On-Chain Economy & Mainnet $LOFI Holder VIP verification tests.
const assert = require('node:assert/strict');
const { boot } = require('./harness.cjs');

(async () => {
  const assets = await import('../wallet/assets.js');
  const vip = await import('../wallet/lofi-vip.js');
  const relay = await import('../api/gas-relay.js');
  const { Transaction, Inputs } = await import('@mysten/sui/transactions');

  const PKG = '0x' + '1'.repeat(64);
  const TREASURY = '0x' + '2'.repeat(64);
  const SENDER = '0x' + 'a'.repeat(64);
  const HERO_OBJ = '0x' + 'b'.repeat(64);
  const GARAGE_OBJ = '0x' + 'c'.repeat(64);
  const OUTFIT_OBJ = '0x' + 'd'.repeat(64);

  // 1. Starter pack mint on fresh wallet
  const freshSnap = {
    cash: 250,
    heroCar: { model: 'Glacier GT', paintHex: '#0ea5e9', wrecked: false },
    garageCars: [],
    pendingBurns: [],
    outfit: { style: 'jersey', furHex: '#f8fbff', accessory: 'chain' },
    wardrobe: ['jersey'],
    weapons: [],
    completedMissions: []
  };
  const starterPlan = assets.planSaveSync(freshSnap, null);
  assert.ok(starterPlan.starterPack, 'fresh wallet queues starter pack');
  assert.equal(starterPlan.starterPack.model, 'Glacier GT');
  assert.equal(starterPlan.starterPack.starterYeti, 500);
  assert.equal(starterPlan.yetiMint, 0);
  assert.equal(starterPlan.burnVehicles.length, 0);

  // 2. Wrecked car is ONLY burned when saving (wrecked: true in save snapshot);
  //    respray mutates existing car; hijacked & garaged car mints new Vehicle;
  //    Cold Steel weapons, Drip Lab outfits, Mission Badges & $YETI delta batch together.
  const synced = {
    ...assets.defaultSyncedState(),
    starterClaimed: true,
    syncedYeti: 500,
    heroCarId: HERO_OBJ,
    heroPaintHex: '#0ea5e9',
    outfitId: OUTFIT_OBJ,
    outfitStyle: 'jersey',
    outfitFurHex: '#f8fbff',
    outfitAccessory: 'chain',
    mintedOutfits: ['jersey'],
    mintedWeapons: [],
    mintedBadges: [],
    garageMap: {
      bay_0: { objectId: GARAGE_OBJ, paintHex: '#e2eef8' }
    }
  };

  // Before wrecking: no burn queued
  const preWreckPlan = assets.planSaveSync(
    {
      cash: 500,
      heroCar: { model: 'Glacier GT', paintHex: '#0ea5e9', onChainId: HERO_OBJ, wrecked: false },
      garageCars: [{ localId: 'bay_0', model: 'Glacier GT-S', paintHex: '#e2eef8', bay: 0, onChainId: GARAGE_OBJ, wrecked: false }],
      pendingBurns: [],
      outfit: { style: 'jersey', furHex: '#f8fbff', accessory: 'chain', onChainId: OUTFIT_OBJ },
      wardrobe: ['jersey'],
      weapons: [],
      completedMissions: []
    },
    synced
  );
  assert.equal(preWreckPlan.totalActions, 0, 'clean state has zero pending actions');

  // After gameplay session: +1200 $YETI, hero car resprayed, bay_0 wrecked, bay_1 hijacked & garaged,
  // new Drip Lab hoodie, Cold Steel SMG, and Mission #1 badge.
  const savePlan = assets.planSaveSync(
    {
      cash: 1700,
      heroCar: { model: 'Glacier GT', paintHex: '#e0408f', onChainId: HERO_OBJ, wrecked: false },
      garageCars: [
        { localId: 'bay_0', model: 'Glacier GT-S', paintHex: '#e2eef8', bay: 0, onChainId: GARAGE_OBJ, wrecked: true },
        { localId: 'bay_1', model: 'Avalanche Midnight', paintHex: '#0f1318', bay: 1, plate: 'AVAL-02', hijacked: true, wrecked: false }
      ],
      pendingBurns: [],
      outfit: { style: 'hoodie', furHex: '#9368de', accessory: 'cap', onChainId: OUTFIT_OBJ },
      wardrobe: ['jersey', 'hoodie'],
      weapons: [{ kind: 'smg', label: 'FROST SMG' }],
      completedMissions: [{ missionId: 1, title: 'Harbor Heist', wantedPeak: 3 }]
    },
    synced
  );

  assert.equal(savePlan.yetiMint, 1200);
  assert.equal(savePlan.resprayVehicles.length, 1);
  assert.equal(savePlan.resprayVehicles[0].objectId, HERO_OBJ);
  assert.equal(savePlan.resprayVehicles[0].newPaintHex, '#e0408f');
  assert.equal(savePlan.burnVehicles.length, 1);
  assert.equal(savePlan.burnVehicles[0].objectId, GARAGE_OBJ);
  assert.equal(savePlan.mintVehicles.length, 1);
  assert.equal(savePlan.mintVehicles[0].bay, 1);
  assert.ok(savePlan.updateOutfit);
  assert.equal(savePlan.mintOutfits.length, 1);
  assert.equal(savePlan.mintWeapons.length, 1);
  assert.equal(savePlan.mintBadges.length, 1);
  assert.equal(savePlan.totalActions, 8);

  // 3. Build actual atomic Sui PTB and verify Move call targets
  const tx = assets.buildSaveSyncTransaction({
    plan: savePlan,
    sender: SENDER,
    packageId: PKG,
    treasuryId: TREASURY
  });
  const data = tx.getData();
  const targets = data.commands
    .filter((c) => c.$kind === 'MoveCall')
    .map((c) => `${c.MoveCall.module}::${c.MoveCall.function}`);
  assert.deepEqual(targets, [
    'yeti_coin::sync_mint',
    'frost_city::mint_vehicle_in_slot',
    'frost_city::respray_vehicle',
    'frost_city::burn_vehicle',
    'frost_city::update_outfit',
    'frost_city::mint_outfit',
    'frost_city::mint_weapon',
    'frost_city::mint_badge'
  ]);

  // 4. Mainnet $LOFI VIP parser & address validation
  assert.equal(vip.isValidMainnetAddress(SENDER), true);
  assert.equal(vip.isValidMainnetAddress('not-an-address'), false);
  const rich = vip.parseLofiBalance({ balance: { balance: '250000000000' } });
  assert.equal(rich.eligible, true);
  assert.equal(rich.amount, 250);
  const empty = vip.parseLofiBalance({ balance: { balance: '0' } });
  assert.equal(empty.eligible, false);
  assert.equal(empty.amount, 0);

  // 5. Game runtime integration: unlock $LOFI VIP spawns icy chrome Frost Supercar
  const { context, run } = await boot();
  const ev = (code) => { run(`globalThis.__r = (${code});`); return context.__r; };
  run(`Game.unlockLofiVip({ address: '${SENDER}', amount: 250 });`);
  assert.equal(ev('!!Game.lofiVip && Game.lofiVip.verified'), true);
  assert.equal(ev('!!Game.vipCar && Game.vipCar.name'), '$LOFI Frost Supercar');

  // 6. FrostBank gas relay ticket validation (address-balance sponsorship)
  const PAYER = '0x' + '9'.repeat(64);
  const WRONG_PAYER = '0x' + '8'.repeat(64);
  const OTHER_PKG = '0x' + '7'.repeat(64);
  const FAKE_COIN_REF = {
    objectId: '0x' + 'e'.repeat(64),
    version: '1',
    digest: '11111111111111111111111111111111'
  };
  const sharedTreasury = Inputs.SharedObjectRef({
    objectId: TREASURY,
    initialSharedVersion: 1,
    mutable: true
  });

  async function buildRelayTx(customize) {
    const t = new Transaction();
    t.setSender(SENDER);
    t.setGasOwner(PAYER);
    t.setGasPayment([]);
    t.setGasBudget(25_000_000);
    t.setGasPrice(1_000);
    t.setExpiration({ None: true });
    customize(t);
    return t.build();
  }

  // Valid address-balance Save Sync PTB
  const validBytes = await buildRelayTx((t) => {
    t.moveCall({
      target: `${PKG}::yeti_coin::sync_mint`,
      arguments: [t.object(sharedTreasury), t.pure.u64(1200)]
    });
    t.moveCall({
      target: `${PKG}::frost_city::mint_vehicle_in_slot`,
      arguments: [t.pure.string('Avalanche Midnight'), t.pure.string('#0f1318'), t.pure.u8(1), t.pure.string('AVAL-02')]
    });
    t.moveCall({
      target: `${PKG}::frost_city::mint_weapon`,
      arguments: [t.pure.string('smg'), t.pure.string('FROST SMG')]
    });
  });
  assert.equal(relay.checkRelayTicket(validBytes, PAYER, PKG).ok, true, 'valid address-balance Save Sync PTB passes');

  // Non-empty gas.payment rejected
  const nonEmptyPaymentBytes = await buildRelayTx((t) => {
    t.setGasPayment([FAKE_COIN_REF]);
    t.moveCall({
      target: `${PKG}::frost_city::mint_weapon`,
      arguments: [t.pure.string('smg'), t.pure.string('FROST SMG')]
    });
  });
  assert.equal(relay.checkRelayTicket(nonEmptyPaymentBytes, PAYER, PKG).ok, false, 'non-empty gas.payment rejected');

  // Wrong gas owner rejected
  const wrongOwnerBytes = await buildRelayTx((t) => {
    t.setGasOwner(WRONG_PAYER);
    t.moveCall({
      target: `${PKG}::frost_city::mint_weapon`,
      arguments: [t.pure.string('smg'), t.pure.string('FROST SMG')]
    });
  });
  assert.equal(relay.checkRelayTicket(wrongOwnerBytes, PAYER, PKG).ok, false, 'wrong gas owner rejected');

  // SUI transfer commands rejected
  const transferBytes = await buildRelayTx((t) => {
    const [coin] = t.splitCoins(t.gas, [1000]);
    t.transferObjects([coin], WRONG_PAYER);
  });
  assert.equal(relay.checkRelayTicket(transferBytes, PAYER, PKG).ok, false, 'SUI transfer commands rejected');

  // Unknown package rejected
  const wrongPkgBytes = await buildRelayTx((t) => {
    t.moveCall({
      target: `${OTHER_PKG}::frost_city::mint_weapon`,
      arguments: [t.pure.string('smg'), t.pure.string('FROST SMG')]
    });
  });
  assert.equal(relay.checkRelayTicket(wrongPkgBytes, PAYER, PKG).ok, false, 'unknown package rejected');

  // Disallowed function rejected
  const badFnBytes = await buildRelayTx((t) => {
    t.moveCall({
      target: `${PKG}::frost_city::admin_drain`,
      arguments: []
    });
  });
  assert.equal(relay.checkRelayTicket(badFnBytes, PAYER, PKG).ok, false, 'disallowed function rejected');

  // Oversized gas budget rejected
  const bigBudgetBytes = await buildRelayTx((t) => {
    t.setGasBudget(50_000_001);
    t.moveCall({
      target: `${PKG}::frost_city::mint_weapon`,
      arguments: [t.pure.string('smg'), t.pure.string('FROST SMG')]
    });
  });
  assert.equal(relay.checkRelayTicket(bigBudgetBytes, PAYER, PKG).ok, false, 'oversized gas budget rejected');

  // 7. End-to-end buildSaveSyncTransaction + handleRelayRequest (starter pack & yetiBurn with merge/split)
  const { Ed25519Keypair } = await import('@mysten/sui/keypairs/ed25519');
  const { toBase64 } = await import('@mysten/sui/utils');
  const sponsorKp = new Ed25519Keypair();
  const sponsorAddr = sponsorKp.toSuiAddress();
  const relayEnv = {
    FROST_GAS_KEY: sponsorKp.getSecretKey(),
    VITE_FROST_PACKAGE_ID: PKG
  };

  // GET /api/gas-relay returns sponsor payer
  const getRes = await relay.handleRelayRequest('GET', '', '127.0.0.1', relayEnv);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.payer, sponsorAddr);

  // Starter pack via buildSaveSyncTransaction + handleRelayRequest
  const starterTx = assets.buildSaveSyncTransaction({
    plan: starterPlan,
    sender: SENDER,
    packageId: PKG,
    treasuryId: sharedTreasury
  });
  starterTx.setGasOwner(sponsorAddr);
  starterTx.setGasPayment([]);
  starterTx.setGasBudget(25_000_000);
  starterTx.setGasPrice(1_000);
  starterTx.setExpiration({ None: true });
  const starterBytes = await starterTx.build();
  const starterRelayRes = await relay.handleRelayRequest(
    'POST',
    JSON.stringify({ txBytes: toBase64(starterBytes) }),
    '127.0.0.1',
    relayEnv
  );
  assert.equal(starterRelayRes.status, 200, `starter pack relay should pass: ${JSON.stringify(starterRelayRes.body)}`);
  assert.equal(typeof starterRelayRes.body.sig, 'string');

  // yetiBurn (MergeCoins + SplitCoins + yeti_coin::burn) via buildSaveSyncTransaction + handleRelayRequest
  const burnPlan = assets.planSaveSync(
    {
      cash: 200,
      heroCar: { model: 'Glacier GT', paintHex: '#0ea5e9', onChainId: HERO_OBJ, wrecked: false },
      garageCars: [],
      pendingBurns: [],
      outfit: { style: 'jersey', furHex: '#f8fbff', accessory: 'chain', onChainId: OUTFIT_OBJ },
      wardrobe: ['jersey'],
      weapons: [],
      completedMissions: []
    },
    synced
  );
  assert.equal(burnPlan.yetiBurn, 300);

  const coinRef1 = Inputs.ObjectRef({ objectId: '0x' + '3'.repeat(64), version: '1', digest: '11111111111111111111111111111111' });
  const coinRef2 = Inputs.ObjectRef({ objectId: '0x' + '4'.repeat(64), version: '1', digest: '11111111111111111111111111111111' });
  const burnTx = assets.buildSaveSyncTransaction({
    plan: burnPlan,
    sender: SENDER,
    packageId: PKG,
    treasuryId: sharedTreasury,
    yetiCoins: [{ objectId: coinRef1 }, { objectId: coinRef2 }]
  });
  burnTx.setGasOwner(sponsorAddr);
  burnTx.setGasPayment([]);
  burnTx.setGasBudget(25_000_000);
  burnTx.setGasPrice(1_000);
  burnTx.setExpiration({ None: true });
  const burnBytes = await burnTx.build();
  const burnRelayRes = await relay.handleRelayRequest(
    'POST',
    JSON.stringify({ txBytes: toBase64(burnBytes) }),
    '127.0.0.1',
    relayEnv
  );
  assert.equal(burnRelayRes.status, 200, `yetiBurn merge/split relay should pass: ${JSON.stringify(burnRelayRes.body)}`);
  assert.equal(typeof burnRelayRes.body.sig, 'string');

  // GasCoin split even alongside yeti_coin::burn MUST still be rejected
  const gasSplitWithBurnBytes = await buildRelayTx((t) => {
    const [stolen] = t.splitCoins(t.gas, [1000]);
    t.moveCall({
      target: `${PKG}::yeti_coin::burn`,
      arguments: [t.object(sharedTreasury), stolen]
    });
  });
  assert.equal(relay.checkRelayTicket(gasSplitWithBurnBytes, PAYER, PKG).ok, false, 'GasCoin split rejected even with yeti_coin::burn');

  // Known IDs keep starter car & outfit visible when filtering by runId
  const starterFiltered = assets.filterPortfolioByRun(
    {
      configured: true,
      yeti: 500,
      vehicles: [{ objectId: HERO_OBJ, plate: 'LOFI-01', paint_hex: '#e0408f' }],
      outfits: [{ objectId: OUTFIT_OBJ, style: 'jersey', accessory: 'chain' }],
      weapons: [],
      badges: []
    },
    'run123',
    new Set([HERO_OBJ, OUTFIT_OBJ])
  );
  assert.equal(starterFiltered.vehicles.length, 1, 'knownIds preserves starter car in run filter');
  assert.equal(starterFiltered.outfits.length, 1, 'knownIds preserves starter outfit in run filter');

  console.log('PASS onchain-assets.cjs: save-sync PTB planner, wreck burn on save, hijack garage mint, respray, gas relay checks, yetiBurn relay, and $LOFI VIP supercar');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL onchain-assets.cjs', e);
  process.exit(1);
});
