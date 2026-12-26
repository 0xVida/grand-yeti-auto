// Read-only Sui mainnet verifier for the Glacier Plaza Water Drive.
// Inspects finalized balance changes for a given transaction digest without signing or custody.

import { SuiGrpcClient } from '@mysten/sui/grpc';
import { normalizeStructTag, normalizeSuiAddress } from '@mysten/sui/utils';

const mainnetClient = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const ACCEPTED_COINS = [
  { name: 'SUI', decimals: 9, type: '0x2::sui::SUI' },
  { name: 'USDC', decimals: 6, type: '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC' },
  { name: 'LOFI', decimals: 9, type: '0xf22da9a24ad027cccb5f2d496cbe91de953d363513db08a3a734d361c7c17503::LOFI::LOFI' }
];

// Extract a Base58 Sui transaction digest (43-44 chars) from a raw digest or explorer URL.
export function digestIn(text) {
  return String(text).split(/[^0-9A-Za-z]+/).find((part) => /^[1-9A-HJ-NP-Za-km-z]{43,44}$/.test(part)) || null;
}

// Filter positive balance changes credited to `wallet` for supported coin types.
export function gifts(tx, wallet) {
  const deposits = [];
  if (!tx || !tx.status || !tx.status.success) return deposits;
  const target = normalizeSuiAddress(wallet);
  for (const change of tx.balanceChanges || []) {
    if (normalizeSuiAddress(change.address) !== target || BigInt(change.amount) <= 0n) continue;
    const coin = ACCEPTED_COINS.find((c) => normalizeStructTag(c.type) === normalizeStructTag(change.coinType));
    if (coin) deposits.push({ coin: coin.name, amount: Number(change.amount) / 10 ** coin.decimals });
  }
  return deposits;
}

export async function look(digest, wallet) {
  let response;
  try {
    response = await mainnetClient.getTransaction({ digest, include: { balanceChanges: true } });
  } catch (e) {
    console.error(e);
    const notFound = /not.?found|could not find/i.test((e && e.message) || '');
    throw new Error(notFound
      ? 'Transaction not indexed on Sui mainnet yet. Wait a few seconds and retry.'
      : 'Unable to reach Sui mainnet RPC. Try again shortly.');
  }
  return gifts(response.Transaction || response.FailedTransaction, wallet);
}
