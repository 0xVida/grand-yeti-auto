// Glacier Plaza Water Drive tower and read-only Sui mainnet verification modal.
// Players send SUI, USDC, or LOFI from an external wallet to the Lofi Foundation address
// (donate.lofifoundation.com) and submit the transaction digest/URL to activate the tower tap.

const LofiWater = (() => {
  const WALLET = '0xb1a99b2135e594ed62506352a79362a146dda11398cacb187cb42533b66ce69c'; // donate.lofifoundation.com
  const NOTES = 'gya_water';                               // Stored independently of save slots to prevent digest replay
  const THANKS = { SUI: 2000, USDC: 3000, LOFI: 15 };      // In-game street cash reward per unit donated
  const MOST = 100000;
  const TALL = 9;                                          // Tower leg height in world units

  const api = {
    isOpen: false,
    busy: false,
    said: '',
    bad: '',
    given: [],                                             // Verified transaction digests
    total: {},                                             // Cumulative verified totals per coin
    burst: 0,                                              // Remaining high-flow animation time (seconds)

    get flows() { return this.given.length > 0; },

    recall() {
      try {
        const n = JSON.parse(localStorage.getItem(NOTES)) || {};
        this.given = n.given || [];
        this.total = n.total || {};
      } catch (_) {}
    },
    note() {
      try { localStorage.setItem(NOTES, JSON.stringify({ given: this.given, total: this.total })); } catch (_) {}
    },

    prompt() { return this.flows ? 'Glacier Plaza Water Drive · Give Again' : 'Glacier Plaza Water Drive'; },

    // Modal lifecycle and DOM binding.
    open(game) {
      this.game = game;
      this.isOpen = true;
      this.said = this.bad = '';
      game.keys = {};
      if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (_) {} }
      this.show();
    },
    close() {
      this.isOpen = false;
      const box = U.hasDOM() && U.el('fc-water');
      if (box) box.remove();
      if (this.game && typeof SideGigs !== 'undefined') SideGigs.complete('water_drive', this.game);
    },

    show() {
      if (!U.hasDOM()) return;
      let box = U.el('fc-water');
      if (!box) {
        box = document.createElement('section');
        box.id = 'fc-water';
        box.setAttribute('aria-label', 'Glacier Plaza Water Drive');
        for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'wheel']) box.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
        box.innerHTML = `
          <header><b>GLACIER PLAZA WATER DRIVE</b><button type="button" data-w="close" aria-label="Close">×</button></header>
          <div class="fc-water-in">
            <p class="fc-water-lead">Clean water funded on-chain. Contributions here use real mainnet assets, separate from Frost City cash.</p>
            <p data-w="guide" class="fc-water-guide" hidden>How it works: copy the Lofi Foundation address below to send real SUI, USDC or LOFI from your own wallet, then paste the transaction link to verify and turn on the tap. No donation is required to finish this side gig.</p>
            <ol>
              <li><span>Send SUI, USDC or LOFI on Sui mainnet from your own wallet to the official Lofi Foundation drive address (donate.lofifoundation.com):</span>
                <code>${WALLET}</code><button type="button" data-w="copy">Copy address</button></li>
              <li><span>Paste your transaction link or digest from your wallet activity to verify on-chain:</span>
                <input type="text" aria-label="Transaction link or digest" placeholder="suiscan.xyz/mainnet/tx/…" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="button" data-w="check">Verify &amp; Run Tap</button></li>
            </ol>
            <p data-w="say" role="status"></p>
            <button type="button" data-w="done" class="fc-water-done" hidden>Got it · Continue</button>
            <p class="fc-water-small">In-game $YETI testnet coins are not accepted here. Mainnet transfers are irreversible.</p>
          </div>`;
        document.body.appendChild(box);
        const input = box.querySelector('input');
        // Prevent typed characters from leaking into player movement controls.
        for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => { if (e.key === 'Escape') return; e.stopPropagation(); if (type === 'keydown' && e.key === 'Enter') this.check(input.value); });
        box.querySelector('[data-w="close"]').addEventListener('click', () => this.close());
        box.querySelector('[data-w="done"]').addEventListener('click', () => this.close());
        box.querySelector('[data-w="check"]').addEventListener('click', () => this.check(input.value));
        box.querySelector('[data-w="copy"]').addEventListener('click', (e) => {
          const b = e.currentTarget;
          navigator.clipboard.writeText(WALLET).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy address'; }, 1500); }, () => {});
        });
      }
      const showGuide = typeof SideGigs === 'undefined' || !SideGigs.isDone('water_drive');
      const guide = box.querySelector('[data-w="guide"]');
      const doneBtn = box.querySelector('[data-w="done"]');
      if (guide) guide.hidden = !showGuide;
      if (doneBtn) doneBtn.hidden = !showGuide;
      const say = box.querySelector('[data-w="say"]'), check = box.querySelector('[data-w="check"]');
      const sum = Object.entries(this.total).map(([coin, n]) => `${+n.toFixed(4)} ${coin}`).join(', ');
      say.textContent = this.bad || this.said || (sum ? `Drive total logged: ${sum}. Glacier Plaza thanks you.` : '');
      say.className = this.bad ? 'is-bad' : this.said ? 'is-good' : '';
      if ((this.bad || this.said) && say.scrollIntoView) say.scrollIntoView({ block: 'nearest' });
      check.disabled = this.busy;
      check.textContent = this.busy ? 'Checking Sui…' : 'Verify & Run Tap';
    },

    key(e) {
      if (e.code === 'Escape' || e.code === 'Backspace') { this.close(); return true; }
      return true;
    },

    async check(text) {
      if (this.busy) return;
      this.busy = true;
      this.said = this.bad = '';
      this.show();
      try {
        const water = await window.loadWaterCheck();
        const digest = water.digestIn(text);
        if (!digest) throw new Error('Invalid Sui transaction link or digest.');
        if (this.given.includes(digest)) throw new Error('That transfer was counted already for the Glacier Plaza Water Drive.');
        const got = await water.look(digest, WALLET);
        if (!got.length) throw new Error('No qualifying SUI, USDC, or LOFI transfer to the drive address found.');
        this.thank(digest, got);
      } catch (e) {
        this.bad = (e && e.message) || 'Verification failed. Please retry.';
      }
      this.busy = false;
      if (this.isOpen) this.show();
    },

    thank(digest, got) {
      let cash = 0;
      for (const { coin, amount } of got) {
        this.total[coin] = (this.total[coin] || 0) + amount;
        cash += amount * THANKS[coin];
      }
      cash = Math.min(MOST, Math.floor(cash));
      this.given.push(digest);
      this.note();
      this.burst = 9;
      this.said = `Verified ${got.map((g) => `${g.amount} ${g.coin}`).join(' + ')}. Glacier Plaza tap is live.${cash ? ` FrostBank credited $${cash.toLocaleString('en-US')} in street cash.` : ''}`;
      const g = this.game;
      if (!g) return;
      g.cash += cash;
      if (Sound.sting) Sound.sting('cash');
      if (typeof SideGigs !== 'undefined') SideGigs.complete('water_drive', g);
      g.autosave();
    },

    // Per-frame stream and splash particle animation.
    update(dt, game) {
      if (this.isOpen && (game.driving || game.player.dead || U.dist2(game.player.pos.x, game.player.pos.z, this.at.x, this.at.z) > 64)) this.close();
      if (!this.stream) return;
      this.burst = Math.max(0, this.burst - dt);
      const t = game.elapsed || 0, wild = Math.min(1, this.burst);
      this.stream.visible = this.flows;
      this.stream.scale.set(1 + wild * 0.9, 1, 1 + wild * 0.9);
      this.pool.position.y = this.poolY + (this.flows ? 0.2 : 0) + Math.sin(t * 5) * 0.008;
      for (const d of this.drops) {
        // Idle state renders a single slow drip until a donation is verified.
        const k = (t * (this.flows ? 1.5 : 0.35) + d.at) % 1;
        d.o.visible = this.flows || d.at === 0;
        const out = this.flows ? 0.28 + wild * 0.75 : 0, up = this.flows ? 0.5 + wild * 1.1 : 0;
        d.o.position.set(d.x * k * out, this.flows ? this.poolY + 0.25 + up * 4 * k * (1 - k) : this.tapY - (this.tapY - this.poolY) * k * k, this.tapZ + d.z * k * out);
      }
    },

    // Construct the 3D Glacier Plaza tower, basin, colliders, and interaction trigger.
    build(shops, block) {
      this.recall();
      // Offset from center to keep the approach lane to the stunt ramp unobstructed.
      const cx = block.cx + 11, cz = block.cz - 7, y = World.CURB + 0.08;
      const g = new THREE.Group();
      g.position.set(cx, y, cz);
      const mat = (c, more) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(c), roughness: 0.6 }, more));
      const steel = mat(0x24435f, { roughness: 0.45, metalness: 0.35 }), stone = mat(0x8d9aa8, { roughness: 0.9 }), snow = mat(0xf1f7fc, { roughness: 0.95 }), fur = mat(0x4f8fd0, { roughness: 0.7 }), wood = mat(0x7a5233, { roughness: 0.85 });
      const wet = mat(0x5cc8f5, { roughness: 0.08, transparent: true, opacity: 0.8 });
      const put = (geo, m, x, yy, z, shade = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.castShadow = shade; o.receiveShadow = true; g.add(o); return o; };
      const beam = (a, b, r, m) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), o = put(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8), m, 0, 0, 0); o.position.copy(from).lerp(to, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); return o; };

      // Circular plaza pad for overhead visibility and map readability.
      put(new THREE.CylinderGeometry(8.4, 8.6, 0.05, 40), stone, 0, 0.025, 0, false);
      put(new THREE.CylinderGeometry(7.7, 7.7, 0.06, 40), mat(0xc9d6e2, { roughness: 0.9 }), 0, 0.032, 0, false);

      // Four tapered steel legs with two cross-braced tiers.
      const foot = 2.5, top = 1.75, at = (h) => foot + (top - foot) * (h / TALL), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      corners.forEach(([sx, sz], i) => {
        const [nx, nz] = corners[(i + 1) % 4];
        beam([sx * foot, 0, sz * foot], [sx * top, TALL, sz * top], 0.17, steel);
        put(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 10), stone, sx * foot, 0.18, sz * foot);
        for (const [lo, hi] of [[3.1, 5.9], [5.9, 8.7]]) {
          const a = at(lo), b = at(hi);
          beam([sx * a, lo, sz * a], [nx * a, lo, nz * a], 0.08, steel);
          beam([sx * a, lo, sz * a], [nx * b, hi, nz * b], 0.05, steel);
          beam([nx * a, lo, nz * a], [sx * b, hi, sz * b], 0.05, steel);
        }
      });

      // Cylindrical tank with wrap-around signage and Yeti horns.
      const R = 3.3, H = 3.9, mid = TALL + H / 2 + 0.2;
      put(new THREE.CylinderGeometry(R + 0.35, R + 0.2, 0.3, 32), steel, 0, TALL + 0.1, 0);
      put(new THREE.CylinderGeometry(R, R, H, 40, 1, true), this.paint(mat), 0, mid, 0);
      put(new THREE.CylinderGeometry(R + 0.08, R + 0.08, 0.16, 40, 1), steel, 0, mid + H / 2, 0);
      put(new THREE.ConeGeometry(R + 0.4, 1.7, 40), snow, 0, mid + H / 2 + 0.9, 0);
      for (const s of [-1, 1]) {
        const bend = [[2.2, 0.55, 0.5], [2.95, 1.15, 0.4], [3.3, 1.95, 0.28], [3.2, 2.75, 0.06]].map(([x, yy, r]) => [s * x, mid + H / 2 + yy, r]);
        for (let i = 0; i < 3; i++) {
          const [ax, ay, ar] = bend[i], [bx, by, br] = bend[i + 1], len = Math.hypot(bx - ax, by - ay), horn = put(new THREE.CylinderGeometry(br, ar, len, 10), fur, (ax + bx) / 2, (ay + by) / 2, 0);
          horn.rotation.z = Math.atan2(-(bx - ax), by - ay);
          put(new THREE.SphereGeometry(br, 10, 8), fur, bx, by, 0);
        }
      }

      // Front standpipe, brass valve, and stone catch basin.
      this.tapZ = 4.35; this.tapY = 1.52; this.poolY = 0.48;
      beam([0, TALL, 1.2], [0, 1.9, 1.2], 0.2, steel);
      beam([0, 1.9, 1.2], [0, 1.9, 4.3], 0.16, steel);
      const brass = mat(0xe0a53a, { roughness: 0.3, metalness: 0.7 });
      put(new THREE.SphereGeometry(0.22, 12, 10), brass, 0, 1.9, 4.35);
      put(new THREE.CylinderGeometry(0.1, 0.13, 0.36, 12), brass, 0, 1.68, 4.35);
      put(new THREE.TorusGeometry(0.24, 0.045, 8, 20).rotateX(Math.PI / 2), mat(0xd8452f), 0, 2.24, 4.35);
      put(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), brass, 0, 2.1, 4.35);
      put(new THREE.CylinderGeometry(1.25, 1.1, 0.75, 24, 1, true), Object.assign(stone.clone(), { side: THREE.DoubleSide }), 0, 0.42, 4.35);
      put(new THREE.TorusGeometry(1.25, 0.13, 8, 32).rotateX(Math.PI / 2), stone, 0, 0.8, 4.35);

      const own = (o) => { o.userData.live = true; o.castShadow = false; return o; };
      this.pool = own(put(new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2), wet, 0, this.poolY, 4.35, false));
      this.stream = own(put(new THREE.CylinderGeometry(0.07, 0.1, 0.95, 10), wet, 0, 1.08, 4.35, false));
      const drop = new THREE.SphereGeometry(0.09, 6, 5);
      this.drops = Array.from({ length: 14 }, (_, i) => ({ o: own(put(drop, wet, 0, this.poolY, 4.35, false)), at: i / 14, x: Math.cos(i * 2.4), z: Math.sin(i * 2.4) }));

      // Wooden buckets staged around the basin.
      for (const [x, z] of [[-1.9, 4.7], [-2.3, 4.0], [2.05, 4.5]]) {
        put(new THREE.CylinderGeometry(0.27, 0.2, 0.42, 12), wood, x, 0.27, z);
        put(new THREE.TorusGeometry(0.265, 0.02, 6, 16).rotateX(Math.PI / 2), steel, x, 0.38, z);
      }

      shops.group.add(g);
      for (const [sx, sz] of corners) World.addCollider(cx + sx * foot, cz + sz * foot, 0.8, 0.8, TALL);
      World.addCollider(cx, cz + 4.35, 2.4, 2.4, 0.9);
      World.addCollider(cx, cz + 1.2, 0.5, 0.5, TALL);
      this.at = { x: cx, z: cz + 6.4 };
      shops.list.push({ id: 'water', kind: 'water', name: 'Lofi Water', x: cx, z: cz + 6.4, radius: 3.4, onFootOnly: true, blipColor: '#2f8fe6' });
    },

    // Generate emissive wrap texture for the tank exterior.
    paint(mat) {
      const c = U.hasDOM() && Tex.canvas(2048, 384);
      if (!c) return mat(0x2f8fe6);
      const q = c.getContext('2d');
      q.fillStyle = '#2f8fe6';
      q.fillRect(0, 0, 2048, 384);
      const wave = (y, color) => { q.fillStyle = color; q.beginPath(); q.moveTo(0, 384); for (let x = 0; x <= 2048; x += 8) q.lineTo(x, y + Math.sin(x / 2048 * Math.PI * 32) * 13); q.lineTo(2048, 384); q.fill(); };
      wave(306, '#8fd3fb');
      wave(340, '#17589f');
      const letters = () => {
        q.fillStyle = '#ffffff';
        q.textAlign = 'center';
        q.textBaseline = 'middle';
        q.font = '700 218px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
        for (const x of [341, 1024, 1707]) q.fillText('LOFI WATER', x, 160, 560);
      };
      letters();
      const map = new THREE.CanvasTexture(c);
      map.anisotropy = 8;
      map.wrapS = THREE.RepeatWrapping;
      map.offset.x = 0.5;
      if ('colorSpace' in map && THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) map.encoding = THREE.sRGBEncoding;
      if (document.fonts && document.fonts.load) document.fonts.load('700 218px "Barlow Condensed"').then(() => { q.fillStyle = '#2f8fe6'; q.fillRect(0, 0, 2048, 290); letters(); map.needsUpdate = true; }, () => {});
      return Env.night(mat(0xffffff, { map, emissive: U.C(0xffffff), emissiveMap: map, roughness: 0.4 }), 0.75, 0);
    }
  };
  return api;
})();
