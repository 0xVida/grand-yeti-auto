// FrostBank / YetiPay Save-Synced On-Chain Economy (Sui Testnet).
// Batches YetiCoin ($YETI) cash deltas, Vehicles (mint / respray / wreck burn),
// Drip Lab Outfits, Cold Steel Weapons, and Mission Badges into one atomic Save PTB.

import { Transaction } from '@mysten/sui/transactions';

const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const FROST_PACKAGE_ID = (ENV.VITE_FROST_PACKAGE_ID || '').trim();
export const YETI_TREASURY_ID = (ENV.VITE_YETI_TREASURY_ID || ENV.VITE_FROST_TREASURY_ID || '').trim();
export const EXPLORER_TX_BASE = 'https://suiscan.xyz/testnet/tx/';

export function isConfigured(packageId = FROST_PACKAGE_ID, treasuryId = YETI_TREASURY_ID) {
  return !!(packageId && treasuryId);
}

export function coinTypeOf(packageId = FROST_PACKAGE_ID) {
  return packageId ? `${packageId}::yeti_coin::YETI_COIN` : '';
}

export function structTypesOf(packageId = FROST_PACKAGE_ID) {
  if (!packageId) return null;
  return {
    vehicle: `${packageId}::frost_city::Vehicle`,
    outfit: `${packageId}::frost_city::Outfit`,
    weapon: `${packageId}::frost_city::Weapon`,
    badge: `${packageId}::frost_city::MissionBadge`
  };
}

export function hexColor(color) {
  if (typeof color === 'string') {
    const clean = color.trim();
    return clean.startsWith('#') ? clean.toLowerCase() : `#${clean.toLowerCase()}`;
  }
  const num = Number(color);
  if (!Number.isFinite(num)) return '#0ea5e9';
  return '#' + (Math.max(0, Math.round(num)) & 0xffffff).toString(16).padStart(6, '0');
}

export function makePlate(modelId, slot = 0) {
  const tag = String(modelId || 'YETI').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'YETI';
  return `${tag}-${String(slot + 1).padStart(2, '0')}`;
}

export function defaultSyncedState() {
  return {
    starterClaimed: false,
    syncedYeti: 0,
    heroCarId: null,
    heroPaintHex: '#0ea5e9',
    outfitId: null,
    outfitStyle: 'jersey',
    outfitFurHex: '#f8fbff',
    outfitAccessory: 'chain',
    mintedOutfits: [],
    mintedWeapons: [],
    mintedBadges: [],
    garageMap: {},
    lastDigest: null,
    lastSyncedAt: null
  };
}

/**
 * Pure Save-Sync Diff Planner.
 * Compares live game state against the last on-chain synced state and produces
 * a deterministic atomic PTB plan. Wrecked vehicles are ONLY scheduled for burn
 * here when the player saves, never mid-gameplay.
 */
export function planSaveSync(snapshot, syncedState) {
  const prev = { ...defaultSyncedState(), ...(syncedState || {}) };
  const snap = snapshot || {};
  const cash = Math.max(0, Math.round(Number(snap.cash) || 0));

  const hero = snap.heroCar || { model: 'Glacier GT', paintHex: '#0ea5e9', wrecked: false };
  const heroPaint = hexColor(hero.paintHex || '#0ea5e9');
  const outfit = snap.outfit || { style: 'jersey', furHex: '#f8fbff', accessory: 'chain' };
  const outfitStyle = String(outfit.style || 'jersey');
  const outfitFur = hexColor(outfit.furHex || '#f8fbff');
  const outfitAcc = String(outfit.accessory || 'none');

  let starterPack = null;
  let yetiMint = 0;
  let yetiBurn = 0;
  const mintVehicles = [];
  const resprayVehicles = [];
  const burnVehicles = [];
  let updateOutfit = null;
  const mintOutfits = [];
  const mintWeapons = [];
  const mintBadges = [];
  const summaryLines = [];

  if (!prev.starterClaimed) {
    const starterYeti = Math.max(500, cash);
    starterPack = {
      model: hero.model || 'Glacier GT',
      paintHex: heroPaint,
      outfitStyle,
      furHex: outfitFur,
      starterYeti
    };
    summaryLines.push(`Claim Starter Pack: ${starterPack.model} + ${outfitStyle} fit + ${starterYeti.toLocaleString()} $YETI`);
  } else {
    const delta = cash - Math.max(0, Math.round(Number(prev.syncedYeti) || 0));
    if (delta > 0) {
      yetiMint = delta;
      summaryLines.push(`Mint +${delta.toLocaleString()} $YETI street cash`);
    } else if (delta < 0) {
      yetiBurn = Math.abs(delta);
      summaryLines.push(`Burn -${yetiBurn.toLocaleString()} $YETI spent cash`);
    }

    // Hero car: wreck burn OR respray mutation
    const heroId = hero.onChainId || prev.heroCarId;
    if (heroId) {
      if (hero.wrecked) {
        burnVehicles.push({ localId: 'hero', objectId: heroId, model: hero.model || 'Glacier GT' });
        summaryLines.push(`Burn wrecked ${hero.model || 'Glacier GT'}`);
      } else if (heroPaint !== hexColor(prev.heroPaintHex || heroPaint)) {
        resprayVehicles.push({ localId: 'hero', objectId: heroId, newPaintHex: heroPaint });
        summaryLines.push(`Respray ${hero.model || 'Glacier GT'} → ${heroPaint}`);
      }
    }

    // Active outfit mutation
    const outfitId = outfit.onChainId || prev.outfitId;
    if (
      outfitId &&
      (outfitStyle !== prev.outfitStyle || outfitFur !== hexColor(prev.outfitFurHex) || outfitAcc !== prev.outfitAccessory)
    ) {
      updateOutfit = { objectId: outfitId, style: outfitStyle, furHex: outfitFur, accessory: outfitAcc };
      summaryLines.push(`Update fit → ${outfitStyle} (${outfitFur})`);
    }
  }

  // Garage cars (bought at Snowline Motors OR hijacked & parked in Lofi's House garage)
  const garageMap = prev.garageMap || {};
  const seenGarageIds = new Set();
  for (const car of snap.garageCars || []) {
    const localId = String(car.localId || `bay_${car.bay}`);
    seenGarageIds.add(localId);
    const tracked = garageMap[localId];
    const objectId = car.onChainId || (tracked && tracked.objectId) || null;
    const paintHex = hexColor(car.paintHex || '#e2eef8');
    const plate = car.plate || makePlate(car.model, car.bay || 0);

    if (car.wrecked || car.sold) {
      if (objectId) {
        burnVehicles.push({ localId, objectId, model: car.model || 'Garage Car' });
        summaryLines.push(`Burn ${car.sold ? 'sold' : 'wrecked'} ${car.model || 'Garage Car'}`);
      }
      continue;
    }

    if (!objectId) {
      mintVehicles.push({
        localId,
        model: car.model || 'Street Ride',
        paintHex,
        bay: Number.isInteger(car.bay) ? car.bay : 0,
        plate
      });
      summaryLines.push(`Mint ${car.hijacked ? 'garaged hijack' : 'ride'}: ${car.model || 'Street Ride'} (${paintHex})`);
    } else if (tracked && hexColor(tracked.paintHex) !== paintHex) {
      resprayVehicles.push({ localId, objectId, newPaintHex: paintHex });
      summaryLines.push(`Respray ${car.model || 'Garage Car'} → ${paintHex}`);
    }
  }

  // Explicitly queued wrecked on-chain IDs (e.g., car exploded and was removed from garage)
  for (const wrecked of snap.pendingBurns || []) {
    if (!wrecked || !wrecked.objectId) continue;
    if (burnVehicles.some((b) => b.objectId === wrecked.objectId)) continue;
    burnVehicles.push({
      localId: wrecked.localId || wrecked.objectId,
      objectId: wrecked.objectId,
      model: wrecked.model || 'Wrecked Ride'
    });
    summaryLines.push(`Burn wrecked ${wrecked.model || 'Ride'}`);
  }

  // Drip Lab owned outfits beyond starter
  const mintedOutfits = new Set(prev.mintedOutfits || []);
  if (starterPack) mintedOutfits.add(starterPack.outfitStyle);
  for (const style of snap.wardrobe || []) {
    if (!style || mintedOutfits.has(style)) continue;
    mintOutfits.push({ style, furHex: outfitFur, accessory: outfitAcc });
    mintedOutfits.add(style);
    summaryLines.push(`Mint Drip Lab fit: ${style}`);
  }

  // Cold Steel owned weapons
  const mintedWeapons = new Set(prev.mintedWeapons || []);
  for (const w of snap.weapons || []) {
    if (!w || !w.kind || w.kind === 'fist' || mintedWeapons.has(w.kind)) continue;
    mintWeapons.push({ kind: w.kind, label: w.label || w.kind.toUpperCase() });
    mintedWeapons.add(w.kind);
    summaryLines.push(`Mint Cold Steel: ${w.label || w.kind.toUpperCase()}`);
  }

  // Completed story missions -> MissionBadge NFTs
  const mintedBadges = new Set((prev.mintedBadges || []).map(Number));
  for (const m of snap.completedMissions || []) {
    const id = Number(m.missionId);
    if (!Number.isFinite(id) || mintedBadges.has(id)) continue;
    const wantedPeak = Math.max(0, Math.min(5, Math.round(Number(m.wantedPeak) || 0)));
    mintBadges.push({ missionId: id, title: m.title || `Mission #${id}`, wantedPeak });
    mintedBadges.add(id);
    summaryLines.push(`Mint Mission Badge #${id}: ${m.title || `Mission #${id}`}`);
  }

  const totalActions =
    (starterPack ? 1 : 0) +
    (yetiMint > 0 ? 1 : 0) +
    (yetiBurn > 0 ? 1 : 0) +
    mintVehicles.length +
    resprayVehicles.length +
    burnVehicles.length +
    (updateOutfit ? 1 : 0) +
    mintOutfits.length +
    mintWeapons.length +
    mintBadges.length;

  return {
    starterPack,
    yetiMint,
    yetiBurn,
    mintVehicles,
    resprayVehicles,
    burnVehicles,
    updateOutfit,
    mintOutfits,
    mintWeapons,
    mintBadges,
    totalActions,
    summaryLines
  };
}

/**
 * Builds a single atomic Programmable Transaction Block (PTB) for the Save Sync plan.
 */
export function buildSaveSyncTransaction({
  plan,
  sender,
  packageId = FROST_PACKAGE_ID,
  treasuryId = YETI_TREASURY_ID,
  yetiCoins = []
}) {
  if (!isConfigured(packageId, treasuryId)) {
    throw new Error('Set VITE_FROST_PACKAGE_ID and VITE_YETI_TREASURY_ID in .env after publishing move/.');
  }
  if (!plan || plan.totalActions === 0) {
    throw new Error('Nothing new to sync on-chain.');
  }

  const tx = new Transaction();
  if (sender) tx.setSender(sender);

  if (plan.starterPack) {
    const s = plan.starterPack;
    tx.moveCall({
      target: `${packageId}::frost_city::mint_starter_pack`,
      arguments: [
        tx.object(treasuryId),
        tx.pure.string(s.model),
        tx.pure.string(s.paintHex),
        tx.pure.string(s.outfitStyle),
        tx.pure.string(s.furHex),
        tx.pure.u64(s.starterYeti)
      ]
    });
  }

  if (plan.yetiMint > 0) {
    tx.moveCall({
      target: `${packageId}::yeti_coin::sync_mint`,
      arguments: [tx.object(treasuryId), tx.pure.u64(plan.yetiMint)]
    });
  }

  if (plan.yetiBurn > 0 && yetiCoins.length > 0) {
    const primary = tx.object(yetiCoins[0].objectId);
    if (yetiCoins.length > 1) {
      tx.mergeCoins(
        primary,
        yetiCoins.slice(1).map((c) => tx.object(c.objectId))
      );
    }
    const [toBurn] = tx.splitCoins(primary, [tx.pure.u64(plan.yetiBurn)]);
    tx.moveCall({
      target: `${packageId}::yeti_coin::burn`,
      arguments: [tx.object(treasuryId), toBurn]
    });
  }

  for (const car of plan.mintVehicles || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::mint_vehicle_in_slot`,
      arguments: [
        tx.pure.string(car.model),
        tx.pure.string(car.paintHex),
        tx.pure.u8(car.bay),
        tx.pure.string(car.plate)
      ]
    });
  }

  for (const r of plan.resprayVehicles || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::respray_vehicle`,
      arguments: [tx.object(r.objectId), tx.pure.string(r.newPaintHex)]
    });
  }

  for (const b of plan.burnVehicles || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::burn_vehicle`,
      arguments: [tx.object(b.objectId)]
    });
  }

  if (plan.updateOutfit) {
    const o = plan.updateOutfit;
    tx.moveCall({
      target: `${packageId}::frost_city::update_outfit`,
      arguments: [
        tx.object(o.objectId),
        tx.pure.string(o.style),
        tx.pure.string(o.furHex),
        tx.pure.string(o.accessory)
      ]
    });
  }

  for (const o of plan.mintOutfits || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::mint_outfit`,
      arguments: [tx.pure.string(o.style), tx.pure.string(o.furHex), tx.pure.string(o.accessory)]
    });
  }

  for (const w of plan.mintWeapons || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::mint_weapon`,
      arguments: [tx.pure.string(w.kind), tx.pure.string(w.label)]
    });
  }

  for (const m of plan.mintBadges || []) {
    tx.moveCall({
      target: `${packageId}::frost_city::mint_badge`,
      arguments: [tx.pure.u8(m.missionId), tx.pure.string(m.title), tx.pure.u8(m.wantedPeak)]
    });
  }

  if (tx.getData().commands.length === 0) {
    throw new Error('Nothing new to sync on-chain.');
  }

  return tx;
}

export function formatRunTag(runId) {
  return String(runId || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
}

export function belongsToRun(obj, runId, knownIds = null) {
  const tag = formatRunTag(runId);
  if (!tag) return true;
  if (!obj || typeof obj !== 'object') return false;
  if (knownIds && obj.objectId) {
    const hasId = knownIds instanceof Set ? knownIds.has(obj.objectId) : Array.isArray(knownIds) && knownIds.includes(obj.objectId);
    if (hasId) return true;
  }
  const plate = String(obj.plate || '').toLowerCase();
  if (plate.startsWith(`r-${tag}-`) || plate === `r-${tag}`) return true;
  const combined = `${obj.accessory || ''} ${obj.label || ''} ${obj.title || ''}`.toLowerCase();
  return combined.includes(`|run:${tag}`);
}

export function filterPortfolioByRun(portfolio, runId, knownIds = null) {
  if (!portfolio) return { configured: false, yeti: 0, vehicles: [], outfits: [], weapons: [], badges: [] };
  const tag = formatRunTag(runId);
  if (!tag) return portfolio;
  const idSet = knownIds instanceof Set ? knownIds : Array.isArray(knownIds) ? new Set(knownIds) : null;
  return {
    ...portfolio,
    vehicles: (portfolio.vehicles || []).filter((v) => belongsToRun(v, tag, idSet)),
    outfits: (portfolio.outfits || []).filter((o) => belongsToRun(o, tag, idSet)),
    weapons: (portfolio.weapons || []).filter((w) => belongsToRun(w, tag, idSet)),
    badges: (portfolio.badges || []).filter((b) => belongsToRun(b, tag, idSet))
  };
}

/**
 * Fetches live on-chain YetiCoin balance and owned Frost City NFTs from Sui Testnet.
 */
export async function fetchPortfolio(vault, packageId = FROST_PACKAGE_ID, runId = '', knownIds = null) {
  if (!vault || !vault.address || !packageId) {
    return { configured: isConfigured(packageId), yeti: 0, vehicles: [], outfits: [], weapons: [], badges: [] };
  }
  const client = vault.client;
  const types = structTypesOf(packageId);
  const owner = vault.address;

  const [yetiBal, vehRes, outfitRes, weaponRes, badgeRes] = await Promise.all([
    client.getBalance({ owner, coinType: coinTypeOf(packageId) }).catch(() => null),
    client.listOwnedObjects({ owner, type: types.vehicle, include: { json: true } }).catch(() => ({ objects: [] })),
    client.listOwnedObjects({ owner, type: types.outfit, include: { json: true } }).catch(() => ({ objects: [] })),
    client.listOwnedObjects({ owner, type: types.weapon, include: { json: true } }).catch(() => ({ objects: [] })),
    client.listOwnedObjects({ owner, type: types.badge, include: { json: true } }).catch(() => ({ objects: [] }))
  ]);

  const mapObjects = (res) =>
    ((res && res.objects) || []).map((obj) => ({
      objectId: obj.objectId,
      ...(obj.json || {})
    }));

  const full = {
    configured: true,
    yeti: Number((yetiBal && yetiBal.balance && yetiBal.balance.balance) || 0),
    vehicles: mapObjects(vehRes),
    outfits: mapObjects(outfitRes),
    weapons: mapObjects(weaponRes),
    badges: mapObjects(badgeRes)
  };
  return runId ? filterPortfolioByRun(full, runId, knownIds) : full;
}

/**
 * Executes the atomic Save Sync PTB via YetiPayVault and returns the digest + refreshed portfolio.
 */
export async function executeSaveSync(vault, plan) {
  if (!vault || !vault.door) throw new Error('Connect YetiPay on Sui Testnet first.');
  if (!isConfigured()) {
    throw new Error('Testnet package not configured yet. Deploy move/ and set VITE_FROST_PACKAGE_ID & VITE_YETI_TREASURY_ID in .env.');
  }

  let effectivePlan = plan;
  let yetiCoins = [];
  if (plan.yetiBurn > 0) {
    const coinsRes = await vault.client
      .listCoins({ owner: vault.address, coinType: coinTypeOf() })
      .catch(() => ({ objects: [] }));
    const coins = coinsRes.objects || [];
    const available = coins.reduce((acc, c) => acc + Number(c.balance || 0), 0);
    if (available > 0) {
      yetiCoins = coins;
      if (available < plan.yetiBurn) {
        effectivePlan = { ...plan, yetiBurn: available };
      }
    } else {
      effectivePlan = { ...plan, yetiBurn: 0 };
    }
  }

  const tx = buildSaveSyncTransaction({
    plan: effectivePlan,
    sender: vault.address,
    packageId: FROST_PACKAGE_ID,
    treasuryId: YETI_TREASURY_ID,
    yetiCoins
  });

  const digest = await vault.signAndExecute(tx, { sponsored: true });
  const portfolio = await fetchPortfolio(vault);
  return {
    digest,
    explorerUrl: `${EXPLORER_TX_BASE}${digest}`,
    portfolio
  };
}
