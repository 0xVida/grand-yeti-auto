// FrostBank / YetiPay Sui Testnet wallet module.
// Lazy-loaded when the Yeti OS phone wallet opens to keep initial boot fast.
// Supports WebAuthn passkeys (local keypair) and Enoki zkLogin (Google OAuth).

import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Transaction, TransactionDataBuilder } from '@mysten/sui/transactions';
import { fromBase64, toBase64, isValidSuiAddress } from '@mysten/sui/utils';
import { BrowserPasskeyProvider, PasskeyKeypair, findCommonPublicKey } from '@mysten/sui/keypairs/passkey';
import QRCode from 'qrcode';
import { fetchRelayPayer, requestRelaySig } from './relay.js';

const ENV = import.meta.env;
const NETWORK = 'testnet';
const ENOKI_GOOGLE_READY = !!(ENV.VITE_GOOGLE_CLIENT_ID && ENV.VITE_ENOKI_PUBLIC_KEY);
const MIST_PER_SUI = 1000000000n;
const GAS_RESERVE_MIST = 20000000n;
const STORAGE_KEY = 'gya_vault';

const rpcClient = new SuiGrpcClient({ network: NETWORK, baseUrl: `https://fullnode.${NETWORK}.sui.io:443` });

const YetiPayVault = {
  hasGoogle: ENOKI_GOOGLE_READY,
  hasPasskey: window.isSecureContext && 'PublicKeyCredential' in window,
  door: null,
  mist: null,

  get address() { return this.door ? this.door.address : null; },
  get client() { return rpcClient; },

  // Local persistence for active session metadata and public key material.
  _readStorage() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (_) { return {}; }
  },
  _writeStorage(patch) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this._readStorage(), ...patch })); } catch (_) {}
  },

  // Restore previous session on app launch if credentials are cached.
  async resume() {
    if (this.door) return true;
    const { last, passkey } = this._readStorage();
    if (last === 'passkey' && passkey) this._activatePasskeySession(this._hydratePasskey(passkey));
    if (last === 'google' && ENOKI_GOOGLE_READY) {
      try { await this._connectEnokiGoogle(true); } catch (_) { this._writeStorage({ last: null }); }
    }
    return !!this.door;
  },

  close() {
    const active = this.door;
    this.door = null;
    this.mist = null;
    this._writeStorage({ last: null });
    if (active && active.leave) active.leave();
  },

  // WebAuthn passkey provider and keypair lifecycle.
  _createPasskeyProvider() {
    return new BrowserPasskeyProvider('FrostBank YetiPay', {
      rp: { id: location.hostname },
      user: { name: 'FrostBank YetiPay', displayName: 'FrostBank YetiPay' },
      authenticatorSelection: { authenticatorAttachment: undefined, residentKey: 'required', userVerification: 'required' }
    });
  },
  _hydratePasskey({ pub, id }) {
    return new PasskeyKeypair(fromBase64(pub), this._createPasskeyProvider(), id ? fromBase64(id) : undefined);
  },
  _activatePasskeySession(keypair) {
    const credId = keypair.getCredentialId();
    this._writeStorage({
      last: 'passkey',
      passkey: { pub: toBase64(keypair.getPublicKey().toRawBytes()), id: credId ? toBase64(credId) : null }
    });
    this.door = {
      kind: 'passkey',
      address: keypair.getPublicKey().toSuiAddress(),
      sign: async (tx) => keypair.signTransaction(await tx.build({ client: rpcClient }))
    };
  },
  async withPasskey() {
    const { passkey } = this._readStorage();
    const keypair = passkey
      ? this._hydratePasskey(passkey)
      : await PasskeyKeypair.getPasskeyInstance(this._createPasskeyProvider());
    this._activatePasskeySession(keypair);
  },

  // Cross-device passkey recovery: derive the common public key from two signed challenges.
  async withOldPasskey() {
    const provider = this._createPasskeyProvider();
    const enc = new TextEncoder();
    const sigA = await PasskeyKeypair.signAndRecover(provider, enc.encode('FrostBank YetiPay account lookup (1/2)'));
    const sigB = await PasskeyKeypair.signAndRecover(provider, enc.encode('FrostBank YetiPay account lookup (2/2)'));
    const commonPubKey = findCommonPublicKey(sigA, sigB);
    this._activatePasskeySession(new PasskeyKeypair(commonPubKey.toRawBytes(), provider));
  },
  knowsPasskey() { return !!this._readStorage().passkey; },

  // Enoki zkLogin (Google OAuth). Pre-registered before user click so the OAuth popup stays gesture-bound.
  async prepareGoogle() {
    if (!ENOKI_GOOGLE_READY || this._enokiWallet) return;
    const [enoki, standard] = await Promise.all([import('@mysten/enoki'), import('@mysten/wallet-standard')]);
    enoki.registerEnokiWallets({
      apiKey: ENV.VITE_ENOKI_PUBLIC_KEY,
      providers: { google: { clientId: ENV.VITE_GOOGLE_CLIENT_ID, redirectUrl: `${location.origin}/assets/signed-in.html` } },
      clients: [rpcClient],
      getCurrentNetwork: () => NETWORK
    });
    this._signStandardTx = standard.signTransaction;
    this._enokiWallet = standard.getWallets().get().find((w) => /google/i.test(w.name)) || null;
  },
  async _connectEnokiGoogle(silent) {
    await this.prepareGoogle();
    const wallet = this._enokiWallet;
    if (!wallet) throw new Error('Google sign-in is unavailable.');
    const { accounts } = await wallet.features['standard:connect'].connect(silent ? { silent: true } : undefined);
    if (!accounts.length) throw new Error('Google authentication returned no account.');
    const account = accounts[0];
    this._writeStorage({ last: 'google' });
    this.door = {
      kind: 'google',
      address: account.address,
      sign: (tx) => this._signStandardTx(wallet, { account, chain: `sui:${NETWORK}`, transaction: { toJSON: () => tx.toJSON({ client: rpcClient }) } }),
      leave: () => { const disconnect = wallet.features['standard:disconnect']; if (disconnect) disconnect.disconnect(); }
    };
  },
  withGoogle() { return this._connectEnokiGoogle(false); },

  // Balance queries, MIST conversion, and SUI transfers.
  async refresh() {
    if (!this.door) return null;
    const { balance } = await rpcClient.getBalance({ owner: this.door.address, coinType: '0x2::sui::SUI' });
    this.mist = BigInt(balance.balance);
    return this.mist;
  },

  // Parse decimal SUI string into BigInt MIST without floating-point rounding.
  parse(text) {
    const match = /^(\d{1,9})(?:[.,](\d{1,9}))?$/.exec(String(text).trim());
    const mist = match ? BigInt(match[1]) * MIST_PER_SUI + BigInt((match[2] || '').padEnd(9, '0')) : 0n;
    return mist > 0n ? mist : null;
  },
  format(mist) {
    const whole = mist / MIST_PER_SUI;
    const frac = String(mist % MIST_PER_SUI).padStart(9, '0').slice(0, 4).replace(/0+$/, '');
    return whole.toLocaleString('en-US') + (frac ? '.' + frac : '');
  },
  isAddress(text) { return /^0x[0-9a-f]{64}$/i.test(text) && isValidSuiAddress(text); },

  async signAndExecute(tx, opts = {}) {
    if (!this.door) throw new Error('Connect YetiPay first.');
    tx.setSender(this.door.address);

    let sponsorPayer = null;
    if (opts && opts.sponsored) {
      const candidate = await fetchRelayPayer();
      if (candidate && candidate.toLowerCase() !== this.door.address.toLowerCase()) {
        sponsorPayer = candidate;
        tx.setGasOwner(sponsorPayer);
        tx.setGasPayment([]);
      }
    }

    const { bytes, signature } = await this.door.sign(tx);
    const rawBytes = fromBase64(bytes);
    const signatures = [signature];

    if (sponsorPayer) {
      const relaySig = await requestRelaySig(rawBytes);
      if (!relaySig) {
        throw new Error('FrostBank gas relay is unavailable.');
      }
      signatures.push(relaySig);
    }

    const digest = TransactionDataBuilder.getDigestFromBytes(rawBytes);
    let submitErr = null;
    try { await rpcClient.executeTransaction({ transaction: rawBytes, signatures }); } catch (e) { submitErr = e; }
    let result;
    try {
      result = await rpcClient.waitForTransaction({ digest, timeout: submitErr ? 8000 : 60000, include: { effects: true } });
    } catch (_) {
      if (submitErr) {
        throw submitErr instanceof Error ? submitErr : new Error(String(submitErr));
      }
      throw new Error('Transaction confirmation timed out. Check your balance before retrying.');
    }
    const finalized = result.Transaction || result.FailedTransaction;
    if (!finalized || !finalized.status || !finalized.status.success) {
      const detail = finalized && finalized.status && finalized.status.error ? `: ${finalized.status.error}` : '';
      throw new Error(`Transaction failed on-chain${detail}`);
    }
    return digest;
  },

  async pay(to, mist) {
    if (await this.refresh() < mist + GAS_RESERVE_MIST) {
      throw new Error('Insufficient balance. Keep at least 0.02 SUI for gas.');
    }
    const tx = new Transaction();
    tx.transferObjects([tx.splitCoins(tx.gas, [mist])], to);
    return this.signAndExecute(tx);
  },
  faucet() { return `https://faucet.sui.io/?address=${this.door.address}`; },

  qr(canvas) {
    return QRCode.toCanvas(canvas, this.door.address, { margin: 2, scale: 5, color: { dark: '#0a1220', light: '#e6f1f9' } });
  }
};

export default YetiPayVault;
