// YetiPay mobile banking & on-chain garage UI for Yeti OS (FrostBank · Sui Testnet + Mainnet $LOFI VIP).
// Delegates Testnet SUI to wallet/vault.js, Save-Synced $YETI/NFTs to wallet/assets.js,
// and read-only Mainnet $LOFI holder verification to wallet/lofi-vip.js.

const PhoneWallet = (() => {
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  return {
    vault: null,
    assetsMod: null,
    vipMod: null,
    portfolio: null,
    page: 'main',
    busy: '',
    trouble: '',
    good: '',
    lastTxUrl: '',
    draft: { to: '', amount: '', vipAddr: '' },

    async start() {
      if (!this.vault) {
        this.busy = 'Loading YetiPay';
        this.draw();
        try {
          const [vaultMod, assetsMod, vipMod] = await Promise.all([
            window.loadFrostVault(),
            window.loadFrostAssets ? window.loadFrostAssets() : Promise.resolve(null),
            window.loadLofiVip ? window.loadLofiVip() : Promise.resolve(null)
          ]);
          this.vault = vaultMod.default;
          this.assetsMod = assetsMod;
          this.vipMod = vipMod;
          await this.vault.resume();
          if (!this.vault.door) await this.vault.prepareGoogle();
        } catch (e) {
          console.error(e);
          if (!this.vault) this.trouble = 'YetiPay failed to load. Check your connection and retry.';
        }
        this.busy = '';
      }
      if (typeof Game !== 'undefined' && Game.lofiVip && Game.lofiVip.address && !this.draft.vipAddr) {
        this.draft.vipAddr = Game.lofiVip.address;
      }
      this.draw();
      this.look();
    },

    look() {
      if (!this.vault || !this.vault.door) return;
      this.vault.refresh().then(() => { this.draw(); }, (e) => {
        console.error(e);
        this.trouble = 'RPC timeout — displayed balance may be stale.';
        this.draw();
      });
      if (this.assetsMod && this.assetsMod.fetchPortfolio) {
        const runId = typeof Game !== 'undefined' ? Game.gameRunId : '';
        this.assetsMod.fetchPortfolio(this.vault, undefined, runId).then((p) => {
          this.portfolio = p;
          this.draw();
        }, () => {});
      }
    },

    // Serialize async wallet operations and surface status/errors in the UI.
    async job(label, work) {
      if (this.busy) return;
      this.busy = label;
      this.trouble = this.good = '';
      this.draw();
      try {
        await work();
      } catch (e) {
        console.error(e);
        const name = (e && e.name) || '';
        const cancelled = /NotAllowed|Abort/.test(name) || /closed|cancel|reject/i.test((e && e.message) || '');
        this.trouble = cancelled ? 'Action cancelled. Nothing moved.' : (e && e.message) || 'Request failed.';
      }
      this.busy = '';
      this.draw();
    },

    // Render active view while preserving focused input across redraws.
    draw() {
      const box = U.el('fc-app-wallet');
      if (!box) return;
      const activeField = document.activeElement && box.contains(document.activeElement) ? document.activeElement.name : '';
      box.innerHTML = '';
      const v = this.vault;
      if (!v) {
        box.appendChild(make('p', 'fc-job-tip', this.busy ? `${this.busy}…` : ''));
      } else if (this.page === 'vip') {
        this.drawTabs(box, !!v.door);
        this.drawVip(box);
      } else if (!v.door) {
        this.drawTabs(box, false);
        this.drawDoors(box);
      } else {
        this.drawTabs(box, true);
        if (this.page === 'assets') this.drawAssets(box);
        else if (this.page === 'get') this.drawGet(box);
        else if (this.page === 'send') this.drawPay(box);
        else this.drawMain(box);
      }
      if (this.good) {
        const g = make('p', 'fc-w-good', this.good);
        if (this.lastTxUrl && this.page === 'assets') {
          g.appendChild(document.createTextNode(' '));
          const a = make('a', 'fc-w-txlink', 'View on SuiScan ↗');
          Object.assign(a, { href: this.lastTxUrl, target: '_blank', rel: 'noopener' });
          g.appendChild(a);
        }
        box.appendChild(g);
      }
      if (this.trouble) {
        const p = make('p', 'fc-w-bad', this.trouble);
        p.setAttribute('role', 'alert');
        box.appendChild(p);
      }
      if (activeField) {
        const field = box.querySelector(`[name="${activeField}"]`);
        if (field) field.focus();
      }
    },

    drawTabs(box, connected) {
      const bar = make('div', 'fc-w-tabs');
      const items = connected
        ? [['main', 'SUI'], ['assets', 'Assets'], ['vip', '$LOFI VIP']]
        : [['main', 'YetiPay'], ['vip', '$LOFI VIP']];
      for (const [id, label] of items) {
        const active = (id === 'main' && (this.page === 'main' || this.page === 'send' || this.page === 'get')) || this.page === id;
        const b = this.button(label, `fc-w-tab${active ? ' is-on' : ''}`, () => this.turn(id));
        bar.appendChild(b);
      }
      box.appendChild(bar);
    },

    button(text, cls, tap) {
      const b = make('button', cls, this.busy && cls.includes('primary') ? `${this.busy}…` : text);
      b.type = 'button';
      b.disabled = !!this.busy;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (Sound.ui) Sound.ui(); tap(); });
      return b;
    },

    turn(page) {
      this.page = page;
      this.trouble = this.good = '';
      if (page !== 'send') this.draft.to = this.draft.amount = '';
      this.draw();
    },

    drawDoors(box) {
      const v = this.vault;
      box.appendChild(make('p', 'fc-job-tip', 'YetiPay · FrostBank mobile banking on Sui Testnet. Sync your $YETI cash, rides, weapons, fits, and badges on save.'));
      const connect = (label, open) => this.job(label, async () => { await open(); this.page = 'assets'; this.look(); });
      if (v.hasPasskey) {
        box.appendChild(this.button(
          v.knowsPasskey() ? 'Unlock Passkey' : 'Set up Passkey',
          'fc-primary-cta',
          () => connect('Confirm in the browser prompt', () => v.withPasskey())
        ));
      }
      if (v.hasGoogle) {
        box.appendChild(this.button('Continue with Google', 'fc-mini-btn fc-w-wide', () => connect('Connecting to Google', () => v.withGoogle())));
      }
      if (v.hasPasskey && !v.knowsPasskey()) {
        box.appendChild(this.button('Restore from another device', 'fc-w-link', () => connect('Confirm in the browser prompt', () => v.withOldPasskey())));
      }
      if (!v.hasPasskey && !v.hasGoogle) {
        box.appendChild(make('p', 'fc-job-tip', 'WebAuthn requires HTTPS in a modern browser.'));
      }
      box.appendChild(make(
        'p',
        'fc-ios-footnote',
        v.hasGoogle
          ? 'Passkey uses WebAuthn in this browser. Google uses Enoki zkLogin and creates a separate Sui address.'
          : 'Passkey uses WebAuthn in this browser. Keep it saved — it is the only key to this address.'
      ));
    },

    drawMain(box) {
      const v = this.vault;
      const top = make('div', 'fc-w-top');
      top.appendChild(make('span', '', 'YetiPay · Testnet SUI (Gas)'));
      const sum = make('b', '', v.mist === null ? '…' : v.format(v.mist));
      sum.appendChild(make('i', '', 'SUI'));
      top.appendChild(sum);
      box.appendChild(top);
      const row = make('div', 'fc-w-row');
      row.appendChild(this.button('Send', 'fc-mini-btn is-cab', () => this.turn('send')));
      row.appendChild(this.button('Receive', 'fc-mini-btn', () => this.turn('get')));
      box.appendChild(row);
      const faucetLink = make('a', 'fc-mini-btn fc-w-wide fc-w-free', 'Claim Testnet SUI');
      Object.assign(faucetLink, { href: v.faucet(), target: '_blank', rel: 'noopener' });
      box.appendChild(faucetLink);
      box.appendChild(this.button('Sign out', 'fc-w-link', () => {
        v.close();
        this.portfolio = null;
        this.turn('main');
        v.prepareGoogle().then(() => this.draw(), () => {});
      }));
    },

    drawAssets(box) {
      const mod = this.assetsMod;
      const snap = typeof Game !== 'undefined' && Game.buildOnChainSnapshot ? Game.buildOnChainSnapshot() : null;
      const synced = (typeof Game !== 'undefined' && Game.onChain) || null;
      const plan = mod && snap ? mod.planSaveSync(snap, synced) : null;
      const configured = mod ? mod.isConfigured() : false;
      const port = this.portfolio || { yeti: (synced && synced.syncedYeti) || 0, vehicles: [], outfits: [], weapons: [], badges: [] };

      const top = make('div', 'fc-w-top fc-w-top-assets');
      top.appendChild(make('span', '', 'On-Chain Vault · YetiCoin ($YETI)'));
      const sum = make('b', '', Number(port.yeti || 0).toLocaleString('en-US'));
      sum.appendChild(make('i', '', '$YETI'));
      top.appendChild(sum);
      box.appendChild(top);

      // Compact 4-tile on-chain inventory strip
      const grid = make('div', 'fc-w-grid');
      const tiles = [
        ['Rides', port.vehicles.length],
        ['Fits', port.outfits.length],
        ['Guns', port.weapons.length],
        ['Badges', port.badges.length]
      ];
      for (const [label, count] of tiles) {
        const cell = make('div', 'fc-w-cell');
        cell.appendChild(make('b', '', String(count)));
        cell.appendChild(make('span', '', label));
        grid.appendChild(cell);
      }
      box.appendChild(grid);

      // Pending Save Sync diff queue
      const queue = make('div', 'fc-w-queue');
      const head = make('div', 'fc-w-qhead');
      head.appendChild(make('span', '', 'Pending Save Sync'));
      head.appendChild(make('em', '', plan && plan.totalActions ? `${plan.totalActions} queued` : 'Synced'));
      queue.appendChild(head);

      if (plan && plan.summaryLines.length) {
        const ul = make('ul', 'fc-w-list');
        for (const line of plan.summaryLines.slice(0, 6)) ul.appendChild(make('li', '', line));
        if (plan.summaryLines.length > 6) ul.appendChild(make('li', '', `+${plan.summaryLines.length - 6} more changes`));
        queue.appendChild(ul);
      } else {
        queue.appendChild(make('p', 'fc-ios-footnote', 'Your street cash, garage, fits, weapons, and badges match Sui Testnet.'));
      }
      box.appendChild(queue);

      if (!configured) {
        box.appendChild(make('p', 'fc-ios-footnote', 'Preview mode: publish move/ to Sui Testnet and set VITE_FROST_PACKAGE_ID & VITE_YETI_TREASURY_ID in .env to broadcast Save PTBs.'));
      }

      const ctaLabel = plan && plan.starterPack ? 'Claim Starter Car & Fit' : 'Save & Sync to Sui';
      const syncBtn = this.button(ctaLabel, 'fc-primary-cta', () => this.job('Signing Save PTB', async () => {
        if (!mod || !plan || plan.totalActions === 0) {
          this.good = 'Already up to date on Sui Testnet.';
          return;
        }
        if (typeof Garage !== 'undefined' && Garage.captureParkedHijack && typeof Game !== 'undefined') {
          Garage.captureParkedHijack(Game);
        }
        const livePlan = mod.planSaveSync(Game.buildOnChainSnapshot(), Game.onChain);
        if (!livePlan.totalActions) {
          this.good = 'Already up to date on Sui Testnet.';
          return;
        }
        const res = await mod.executeSaveSync(this.vault, livePlan);
        this.portfolio = res.portfolio;
        this.lastTxUrl = res.explorerUrl;
        if (typeof Game !== 'undefined' && Game.commitOnChainSync) {
          Game.commitOnChainSync(livePlan, res);
        }
        this.good = `Synced ${livePlan.totalActions} change${livePlan.totalActions === 1 ? '' : 's'} to Sui!`;
      }));
      if (!plan || plan.totalActions === 0 || !configured) syncBtn.disabled = true;
      box.appendChild(syncBtn);

      if (synced && synced.lastDigest && !this.lastTxUrl && mod) {
        const a = make('a', 'fc-w-link', `Last sync tx: ${synced.lastDigest.slice(0, 10)}… ↗`);
        Object.assign(a, { href: `${mod.EXPLORER_TX_BASE}${synced.lastDigest}`, target: '_blank', rel: 'noopener' });
        box.appendChild(a);
      }
    },

    drawVip(box) {
      const vip = typeof Game !== 'undefined' ? Game.lofiVip : null;
      const top = make('div', 'fc-w-top fc-w-top-vip');
      top.appendChild(make('span', '', 'Sui Mainnet · $LOFI Holder Perk'));
      const sum = make('b', '', vip && vip.verified ? 'VIP' : 'LOCKED');
      sum.appendChild(make('i', '', '$LOFI'));
      top.appendChild(sum);
      box.appendChild(top);

      box.appendChild(make(
        'p',
        'fc-job-tip',
        vip && vip.verified
          ? `Verified ${this.vipMod ? this.vipMod.formatLofiAmount(vip.amount) : vip.amount} $LOFI on Mainnet. Your icy chrome Frost Supercar is parked outside Lofi's House.`
          : 'Enter any Sui Mainnet address holding $LOFI (read-only check, no signing) to unlock the icy chrome VIP Frost Supercar outside Lofi\'s House.'
      ));

      const wrap = make('label', 'fc-w-field', 'Sui Mainnet address');
      const input = make('input');
      Object.assign(input, {
        name: 'vipAddr',
        value: this.draft.vipAddr,
        placeholder: '0x…',
        autocomplete: 'off',
        spellcheck: false
      });
      input.addEventListener('input', () => { this.draft.vipAddr = input.value; });
      const verify = () => this.job('Checking Sui Mainnet', async () => {
        if (!this.vipMod) throw new Error('$LOFI verifier failed to load.');
        const res = await this.vipMod.checkLofiHolder(this.draft.vipAddr);
        if (!res.eligible) {
          throw new Error('No $LOFI balance found on that Mainnet address yet.');
        }
        if (typeof Game !== 'undefined' && Game.unlockLofiVip) Game.unlockLofiVip(res);
        this.good = `Verified ${this.vipMod.formatLofiAmount(res.amount)} $LOFI! Frost Supercar spawned at Lofi's House.`;
      });
      for (const type of ['keydown', 'keyup']) {
        input.addEventListener(type, (e) => {
          e.stopPropagation();
          if (type === 'keydown' && e.key === 'Enter') verify();
        });
      }
      wrap.appendChild(input);
      box.appendChild(wrap);

      box.appendChild(this.button(vip && vip.verified ? 'Re-verify $LOFI Address' : 'Verify $LOFI Holder', 'fc-primary-cta', verify));
      if (vip && vip.verified) {
        box.appendChild(this.button('Respawn VIP Supercar at House', 'fc-mini-btn fc-w-wide', () => {
          if (typeof Game !== 'undefined' && Game.placeVipCar) {
            Game.placeVipCar();
            this.good = 'VIP $LOFI Frost Supercar parked outside Lofi\'s House.';
            this.draw();
          }
        }));
      }
      box.appendChild(make('p', 'fc-ios-footnote', 'Read-only check against fullnode.mainnet.sui.io. Never asks for your Mainnet keys.'));
    },

    drawGet(box) {
      const v = this.vault;
      const code = make('canvas', 'fc-w-qr');
      box.appendChild(code);
      v.qr(code);
      box.appendChild(make('p', 'fc-w-address', v.address));
      box.appendChild(this.button('Copy address', 'fc-primary-cta', () => { navigator.clipboard.writeText(v.address).then(() => { this.good = 'Address copied'; this.draw(); }, () => {}); }));
      box.appendChild(make('p', 'fc-ios-footnote', 'Testnet SUI only. Never send mainnet funds to this address.'));
      box.appendChild(this.button('Back', 'fc-w-link', () => this.turn('main')));
    },

    drawPay(box) {
      const v = this.vault;
      box.appendChild(make('p', 'fc-job-tip', 'On-chain transfers are permanent. Verify the destination address before sending.'));
      const field = (name, label, mode) => {
        const wrap = make('label', 'fc-w-field', label);
        const input = make('input');
        Object.assign(input, { name, value: this.draft[name], autocomplete: 'off', spellcheck: false, inputMode: mode });
        input.addEventListener('input', () => { this.draft[name] = input.value; });
        for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown' && e.key === 'Enter') submit(); });
        wrap.appendChild(input);
        box.appendChild(wrap);
      };
      const submit = () => this.job('Confirm in the browser prompt', async () => {
        const mist = v.parse(this.draft.amount);
        const to = this.draft.to.trim();
        if (!mist) throw new Error('Enter a valid SUI amount (e.g. 1 or 0.5).');
        if (!v.isAddress(to)) throw new Error('Enter a valid 66-character Sui address.');
        await v.pay(to, mist);
        this.turn('main');
        this.good = `Sent ${v.format(mist)} SUI.`;
        this.look();
      });
      field('to', 'Destination address', 'text');
      field('amount', `Amount (Available: ${v.mist === null ? '…' : v.format(v.mist)} SUI)`, 'decimal');
      box.appendChild(this.button('Send', 'fc-primary-cta', submit));
      box.appendChild(this.button('Back', 'fc-w-link', () => this.turn('main')));
    }
  };
})();
