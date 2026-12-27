// Read-only Sui Mainnet $LOFI Holder VIP verifier for Grand Yeti Auto.
// Checks whether a user-entered Sui Mainnet address holds > 0 $LOFI without signing or custody.

import { SuiGrpcClient } from '@mysten/sui/grpc';
import { isValidSuiAddress, normalizeSuiAddress } from '@mysten/sui/utils';

export const LOFI_COIN_TYPE =
  '0xf22da9a24ad027cccb5f2d496cbe91de953d363513db08a3a734d361c7c17503::LOFI::LOFI';
export const LOFI_DECIMALS = 9;

const mainnetClient = new SuiGrpcClient({
  network: 'mainnet',
  baseUrl: 'https://fullnode.mainnet.sui.io:443'
});

export function isValidMainnetAddress(text) {
  const clean = String(text || '').trim();
  return /^0x[0-9a-f]{1,64}$/i.test(clean) && isValidSuiAddress(clean);
}

// Parse a Sui RPC getBalance response into { raw, amount, eligible }.
export function parseLofiBalance(response) {
  const rawStr =
    (response && response.balance && (response.balance.balance ?? response.balance.totalBalance)) ??
    (response && response.totalBalance) ??
    '0';
  let raw = 0n;
  try {
    raw = BigInt(String(rawStr));
  } catch (_) {
    raw = 0n;
  }
  const amount = Number(raw) / 10 ** LOFI_DECIMALS;
  return { raw, amount, eligible: raw > 0n };
}

export function formatLofiAmount(amount) {
  if (!Number.isFinite(amount) || amount <= 0) return '0';
  if (amount >= 1000) return Math.round(amount).toLocaleString('en-US');
  return Number(amount.toFixed(2)).toLocaleString('en-US');
}

// Read-only Sui Mainnet balance check for $LOFI.
export async function checkLofiHolder(address) {
  const clean = String(address || '').trim();
  if (!isValidMainnetAddress(clean)) {
    throw new Error('Enter a valid Sui Mainnet address (0x...).');
  }
  const owner = normalizeSuiAddress(clean);
  let response;
  try {
    response = await mainnetClient.getBalance({ owner, coinType: LOFI_COIN_TYPE });
  } catch (e) {
    console.error(e);
    throw new Error('Could not reach Sui Mainnet RPC. Try again in a moment.');
  }
  const parsed = parseLofiBalance(response);
  return { address: owner, ...parsed };
}
