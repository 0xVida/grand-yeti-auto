import { toBase64 } from '@mysten/sui/utils';

const RELAY_PATH = '/api/gas-relay';
let cachedPayer = null;

export async function fetchRelayPayer() {
  if (cachedPayer) return cachedPayer;
  try {
    const res = await fetch(RELAY_PATH, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data.payer === 'string' && data.payer) {
      cachedPayer = data.payer;
      return cachedPayer;
    }
    return null;
  } catch (_) {
    return null;
  }
}

export async function requestRelaySig(txBytes) {
  const encoded = typeof txBytes === 'string' ? txBytes : toBase64(txBytes);
  const res = await fetch(RELAY_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ txBytes: encoded })
  });
  if (res.status === 503) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `FrostBank gas relay rejected request (${res.status})`);
  }
  if (!data || typeof data.sig !== 'string' || !data.sig) {
    throw new Error('FrostBank gas relay returned no signature');
  }
  return data.sig;
}
