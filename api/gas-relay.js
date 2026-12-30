import { TransactionDataBuilder } from '@mysten/sui/transactions';
import { decodeSuiPrivateKey } from '@mysten/sui/cryptography';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Secp256k1Keypair } from '@mysten/sui/keypairs/secp256k1';
import { Secp256r1Keypair } from '@mysten/sui/keypairs/secp256r1';
import { fromBase64, normalizeSuiAddress } from '@mysten/sui/utils';

const DEFAULT_MAX_BUDGET = 50_000_000n;
const MAX_GAS_PRICE = 10_000n;
const MAX_COMMANDS = 24;
const MAX_BODY_BYTES = 32 * 1024;
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;

const ALLOWED_CALLS = {
  frost_city: new Set([
    'mint_starter_pack',
    'mint_vehicle',
    'mint_vehicle_in_slot',
    'respray_vehicle',
    'burn_vehicle',
    'mint_outfit',
    'update_outfit',
    'burn_outfit',
    'mint_weapon',
    'burn_weapon',
    'mint_badge'
  ]),
  yeti_coin: new Set([
    'sync_mint',
    'burn'
  ])
};

const ipHits = new Map();
let cachedKeyStr = '';
let cachedSigner = null;

function loadSponsorSigner(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) return null;
  if (key === cachedKeyStr && cachedSigner) return cachedSigner;
  const { scheme, secretKey } = decodeSuiPrivateKey(key);
  let signer;
  if (scheme === 'ED25519') {
    signer = Ed25519Keypair.fromSecretKey(secretKey);
  } else if (scheme === 'Secp256k1') {
    signer = Secp256k1Keypair.fromSecretKey(secretKey);
  } else if (scheme === 'Secp256r1') {
    signer = Secp256r1Keypair.fromSecretKey(secretKey);
  } else {
    throw new Error(`Unsupported key scheme: ${scheme}`);
  }
  cachedKeyStr = key;
  cachedSigner = signer;
  return signer;
}

function parseMaxBudget(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return DEFAULT_MAX_BUDGET;
  }
  try {
    const val = BigInt(String(raw).trim());
    return val > 0n ? val : DEFAULT_MAX_BUDGET;
  } catch (_) {
    return DEFAULT_MAX_BUDGET;
  }
}

function allowIp(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  let stamps = ipHits.get(key);
  if (!stamps) {
    stamps = [];
    ipHits.set(key, stamps);
  }
  while (stamps.length > 0 && stamps[0] <= cutoff) {
    stamps.shift();
  }
  if (stamps.length >= RATE_LIMIT_MAX) {
    return false;
  }
  stamps.push(now);
  if (ipHits.size > 1000) {
    for (const [k, list] of ipHits) {
      if (list.length === 0 || list[list.length - 1] <= cutoff) {
        ipHits.delete(k);
      }
    }
  }
  return true;
}

export function checkRelayTicket(txBytes, payerAddr, allowedPkg, maxBudget = DEFAULT_MAX_BUDGET) {
  if (!payerAddr || !allowedPkg) {
    return { ok: false, reason: 'Relay configuration missing payer or package' };
  }

  let bytes;
  try {
    bytes = typeof txBytes === 'string' ? fromBase64(txBytes) : txBytes;
    if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
      return { ok: false, reason: 'Empty transaction bytes' };
    }
  } catch (_) {
    return { ok: false, reason: 'Invalid base64 transaction bytes' };
  }

  let data;
  try {
    data = TransactionDataBuilder.fromBytes(bytes);
  } catch (_) {
    return { ok: false, reason: 'Malformed transaction payload' };
  }

  if (!data.sender) {
    return { ok: false, reason: 'Missing transaction sender' };
  }

  const gas = data.gasData;
  if (!gas || !gas.owner) {
    return { ok: false, reason: 'Missing gas owner' };
  }

  let expectedPayer;
  let actualOwner;
  let expectedPkg;
  try {
    expectedPayer = normalizeSuiAddress(payerAddr);
    actualOwner = normalizeSuiAddress(gas.owner);
    expectedPkg = normalizeSuiAddress(allowedPkg);
  } catch (_) {
    return { ok: false, reason: 'Invalid Sui address or package ID' };
  }

  if (actualOwner !== expectedPayer) {
    return { ok: false, reason: 'Gas owner does not match FrostBank relay payer' };
  }

  if (!Array.isArray(gas.payment) || gas.payment.length !== 0) {
    return { ok: false, reason: 'Gas payment must be empty for address-balance sponsorship' };
  }

  let budget;
  let price;
  try {
    budget = BigInt(gas.budget ?? 0);
    price = BigInt(gas.price ?? 0);
  } catch (_) {
    return { ok: false, reason: 'Invalid gas budget or price' };
  }

  if (budget <= 0n || budget > maxBudget) {
    return { ok: false, reason: `Gas budget exceeds limit (${maxBudget} MIST)` };
  }

  if (price <= 0n || price > MAX_GAS_PRICE) {
    return { ok: false, reason: `Gas price exceeds limit (${MAX_GAS_PRICE} MIST)` };
  }

  const commands = data.commands || [];
  if (commands.length === 0) {
    return { ok: false, reason: 'Transaction has no commands' };
  }
  if (commands.length > MAX_COMMANDS) {
    return { ok: false, reason: `Too many commands (max ${MAX_COMMANDS})` };
  }

  const hasYetiBurn = commands.some((cmd) => {
    if (!cmd || cmd.$kind !== 'MoveCall' || !cmd.MoveCall) return false;
    try {
      return (
        normalizeSuiAddress(cmd.MoveCall.package) === expectedPkg &&
        cmd.MoveCall.module === 'yeti_coin' &&
        cmd.MoveCall.function === 'burn'
      );
    } catch (_) {
      return false;
    }
  });

  const isInputArg = (arg) => !!arg && arg.$kind === 'Input';
  const isGasCoinArg = (arg) => !!arg && arg.$kind === 'GasCoin';

  for (const cmd of commands) {
    if (!cmd) {
      return { ok: false, reason: 'Invalid transaction command' };
    }
    if (cmd.$kind === 'MoveCall' && cmd.MoveCall) {
      const mc = cmd.MoveCall;
      let callPkg;
      try {
        callPkg = normalizeSuiAddress(mc.package);
      } catch (_) {
        return { ok: false, reason: 'Invalid MoveCall package' };
      }
      if (callPkg !== expectedPkg) {
        return { ok: false, reason: 'MoveCall targets disallowed package' };
      }
      const allowedFns = ALLOWED_CALLS[mc.module];
      if (!allowedFns || !allowedFns.has(mc.function)) {
        return { ok: false, reason: `Disallowed MoveCall target ${mc.module}::${mc.function}` };
      }
      if (Array.isArray(mc.arguments) && mc.arguments.some(isGasCoinArg)) {
        return { ok: false, reason: 'MoveCall cannot reference GasCoin' };
      }
      continue;
    }

    if (cmd.$kind === 'MergeCoins' && cmd.MergeCoins) {
      if (!hasYetiBurn) {
        return { ok: false, reason: 'MergeCoins is only permitted alongside yeti_coin::burn' };
      }
      const { destination, sources } = cmd.MergeCoins;
      if (!isInputArg(destination) || !Array.isArray(sources) || sources.length === 0 || !sources.every(isInputArg)) {
        return { ok: false, reason: 'MergeCoins must operate only on non-gas Input coin objects' };
      }
      continue;
    }

    if (cmd.$kind === 'SplitCoins' && cmd.SplitCoins) {
      if (!hasYetiBurn) {
        return { ok: false, reason: 'SplitCoins is only permitted alongside yeti_coin::burn' };
      }
      const { coin, amounts } = cmd.SplitCoins;
      if (!isInputArg(coin) || !Array.isArray(amounts) || amounts.length !== 1 || !isInputArg(amounts[0])) {
        return { ok: false, reason: 'SplitCoins must split a single amount from a non-gas Input coin' };
      }
      continue;
    }

    return { ok: false, reason: 'Only MoveCall and yeti_coin burn coin ops are permitted' };
  }

  return { ok: true };
}

export async function handleRelayRequest(method, rawBody, ip, env = process.env) {
  const gasKey = (env && env.FROST_GAS_KEY ? String(env.FROST_GAS_KEY) : '').trim();
  const allowedPkg = (
    (env && (env.VITE_FROST_PACKAGE_ID || env.FROST_PACKAGE_ID))
      ? String(env.VITE_FROST_PACKAGE_ID || env.FROST_PACKAGE_ID)
      : ''
  ).trim();
  const maxBudget = parseMaxBudget(env && env.RELAY_MAX_BUDGET);

  if (!gasKey || !allowedPkg) {
    return { status: 503, body: { error: 'FrostBank gas relay not configured' } };
  }

  let signer;
  try {
    signer = loadSponsorSigner(gasKey);
  } catch (_) {
    return { status: 503, body: { error: 'FrostBank gas relay key invalid' } };
  }

  const payer = signer.toSuiAddress();
  const upper = String(method || 'GET').toUpperCase();

  if (upper === 'GET') {
    return { status: 200, body: { payer } };
  }

  if (upper !== 'POST') {
    return { status: 405, body: { error: 'Method not allowed' } };
  }

  if (!allowIp(ip)) {
    return { status: 429, body: { error: 'Rate limit exceeded' } };
  }

  const bodyStr = typeof rawBody === 'string' ? rawBody : Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : '';
  if (Buffer.byteLength(bodyStr, 'utf8') > MAX_BODY_BYTES) {
    return { status: 413, body: { error: 'Request body too large' } };
  }

  let payload;
  try {
    payload = JSON.parse(bodyStr || '{}');
  } catch (_) {
    return { status: 400, body: { error: 'Invalid JSON body' } };
  }

  if (!payload || typeof payload.txBytes !== 'string' || !payload.txBytes.trim()) {
    return { status: 400, body: { error: 'Missing txBytes' } };
  }

  let rawBytes;
  try {
    rawBytes = fromBase64(payload.txBytes.trim());
  } catch (_) {
    return { status: 400, body: { error: 'Invalid base64 txBytes' } };
  }

  const verdict = checkRelayTicket(rawBytes, payer, allowedPkg, maxBudget);
  if (!verdict.ok) {
    return { status: 403, body: { error: verdict.reason } };
  }

  const { signature } = await signer.signTransaction(rawBytes);
  return { status: 200, body: { sig: signature, payer } };
}

function readNodeBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined && req.body !== null) {
      if (typeof req.body === 'string') return resolve(req.body);
      if (Buffer.isBuffer(req.body)) return resolve(req.body.toString('utf8'));
      try {
        return resolve(JSON.stringify(req.body));
      } catch (e) {
        return reject(e);
      }
    }
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES + 1) {
        req.destroy();
        reject(new Error('BODY_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  const xff = req.headers && req.headers['x-forwarded-for'];
  const ip = (typeof xff === 'string' && xff.split(',')[0].trim())
    || (req.socket && req.socket.remoteAddress)
    || 'unknown';

  let rawBody = '';
  if (String(req.method || '').toUpperCase() === 'POST') {
    try {
      rawBody = await readNodeBody(req);
    } catch (err) {
      const status = err && err.message === 'BODY_TOO_LARGE' ? 413 : 400;
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: status === 413 ? 'Request body too large' : 'Failed to read body' }));
      return;
    }
  }

  const result = await handleRelayRequest(req.method, rawBody, ip, process.env);
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(result.body));
}
