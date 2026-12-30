// Frost City Core Engine & Session Controller
// Owns boot sequencing, renderer/world lifecycle, home & pause screens, input routing,
// driving/on-foot simulation, chase/aim camera rig, and local save persistence.

const SAVE_KEY = 'grandyetiauto_save_v1';
const VOLUME_KEY = 'gya_volume';
const RADIO_VOLUME_KEY = 'gya_radio_volume';
const AUTOSAVE_SECONDS = 20;

const QUALITY = Object.freeze({
  low: { pr: 0.75, traffic: 12, peds: 14, shadow: true },
  medium: { pr: 1.0, traffic: 18, peds: 22, shadow: true },
  high: { pr: 1.25, traffic: 22, peds: 30, shadow: true },
  ultra: { pr: 2.0, traffic: 28, peds: 38, shadow: true }
});

// How many frames a second to draw. Heat comes from pixels times frames, so phones on Low draw 30 sharp
// frames instead of 60 rough ones. Players can pick 30 or 60 in the graphics settings.
const FrameRate = {
  KEY: 'gya_fps',
  cap: 0,
  _last: 0,

  choice() {
    try { return Number(localStorage.getItem(this.KEY)) || 0; } catch (_) { return 0; }
  },

  apply(quality) {
    const phone = typeof TouchControls !== 'undefined' && TouchControls.isPhone();
    this.cap = !phone ? 0 : this.choice() || (quality === 'low' ? 30 : 60);
    document.querySelectorAll('[data-fc-fps]').forEach((btn) => {
      const on = Number(btn.dataset.fcFps) === this.cap;
      btn.toggleAttribute('data-active', on);
      btn.classList.toggle('is-active', on);
    });
  },

  // True when this screen refresh should be skipped.
  skip() {
    if (!this.cap) return false;
    const now = performance.now();
    const step = 1000 / this.cap;
    if (now - this._last < step - 3) return true;
    this._last = now - this._last > step * 2 ? now : this._last + step;
    return false;
  }
};

// Phones (at every graphics level) and Low on computers pick the sharpest picture the device can hold:
// start sharp, step down when frames run slow, step back up when there is room.
// Medium and up on computers keep their fixed resolution.
const Sharpness = {
  STEPS: [0.75, 0.9, 1, 1.25, 1.5, 1.75, 2],
  step: 0,
  floor: 0,
  ceiling: 0,
  active: false,

  start(quality) {
    const screen = window.devicePixelRatio || 1;
    const phone = typeof TouchControls !== 'undefined' && TouchControls.isPhone();
    this.active = quality === 'low' || phone;
    if (!this.active) return Math.min(screen, QUALITY[quality].pr);
    this.floor = phone ? this.STEPS.indexOf(1.25) : 0; // never as rough as it used to get
    this.ceiling = this.STEPS.length - 1;
    while (this.ceiling > 0 && this.STEPS[this.ceiling] > screen) this.ceiling--;
    const first = !phone ? 1 : { low: 1.75, ultra: 2 }[quality] || 1.5;
    this.step = Math.min(this.ceiling, this.STEPS.indexOf(first));
    this.frames = this.time = this.calm = 0;
    this.trial = null;
    this.settled = false;
    this.wait = 4; // let loading hiccups pass first
    return Math.min(screen, this.STEPS[this.step]);
  },

  watch(dt, engine) {
    if (!this.active || dt > 0.5) return; // a hidden tab or a hitch says nothing about speed
    if (this.wait > 0) { this.wait -= dt; return; }
    if (engine.elapsed - (engine.lastShotAt || -99) < 3) { this.frames = this.time = 0; return; }
    this.frames++;
    this.time += dt;
    if (this.time < 2.5) return;
    const target = FrameRate.cap || 60;
    const fps = this.frames / this.time;
    this.frames = this.time = 0;
    this.calm = fps > target * 0.9 ? this.calm + 1 : 0;
    if (this.trial) {
      // Did the last step down help? If not (battery saver holds phones at 30), sharpness was not the problem.
      const { from, fps: before } = this.trial;
      this.trial = null;
      if (fps < before * 1.08) {
        this.settled = true;
        this.set(from, engine);
        return;
      }
      this.ceiling = Math.max(this.step, from - 1); // do not climb back to a level that was too slow
    }
    const slow = target * (target > 30 ? 0.64 : 0.8);
    if (fps < slow && this.step > this.floor && !this.settled) {
      this.trial = { from: this.step, fps };
      this.set(this.step - (fps < slow * 0.68 ? 2 : 1), engine);
    } else if (this.calm >= 5 && this.step < this.ceiling && !this.settled) {
      this.set(this.step + 1, engine);
    }
  },

  set(step, engine) {
    this.step = U.clamp(step, Math.min(this.floor, this.ceiling), this.STEPS.length - 1);
    this.calm = 0;
    this.wait = 4;
    engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.STEPS[this.step]));
    engine.onResize(); // the effects buffers follow the new size
  }
};

const YETI_PRESETS = {
  jersey: { bodyType: 'slim', female: false, outfit: 'jersey', bareFeet: false, fur: 0xf8fbff, skin: YETI_SKINS[0], shirt: 0x0ea5e9, pants: 0x1e3050, shoeColor: 0x0ea5e9, skirt: false, sleeveless: true, shorts: true, halo: false, ninjaBand: false, chain: true, headband: true, visor: false, cap: false, shades: false, blazer: false, height: 1.03, build: 0.88 },
  bare:   { bodyType: 'slim', female: false, outfit: 'bare', bareFeet: true, fur: 0xf6f9fc, skin: YETI_SKINS[0], shirt: 0xf6f9fc, pants: 0xf6f9fc, shoeColor: 0x5c8dc4, skirt: false, sleeveless: true, shorts: false, halo: false, ninjaBand: false, chain: false, headband: false, visor: false, cap: false, shades: false, blazer: false, height: 1.03, build: 0.88 },
  ninja:  { bodyType: 'classic', female: false, outfit: 'bare', bareFeet: true, fur: 0x25385c, skin: YETI_SKINS[0], shirt: 0x25385c, pants: 0x25385c, shoeColor: 0x5c8dc4, skirt: false, sleeveless: true, shorts: false, halo: false, ninjaBand: true, ninjaColor: 0xe11d48, chain: false, headband: false, visor: false, cap: false, shades: true, blazer: false, height: 1.04, build: 0.96 },
  halo:   { bodyType: 'slim', female: false, outfit: 'bare', bareFeet: true, fur: 0x1d9b77, skin: YETI_SKINS[0], shirt: 0x1d9b77, pants: 0x1d9b77, shoeColor: 0x5c8dc4, skirt: false, sleeveless: true, shorts: false, halo: true, ninjaBand: false, chain: true, headband: false, visor: false, cap: false, shades: false, blazer: false, height: 1.03, build: 0.88 },
  female: { bodyType: 'female', female: true, outfit: 'skirt', bareFeet: false, fur: 0xf6f9fc, skin: YETI_SKINS[2], shirt: 0xf472b6, pants: 0xf8fafc, shoeColor: 0xf472b6, skirt: true, sleeveless: true, shorts: false, halo: false, ninjaBand: false, chain: false, headband: false, visor: true, cap: false, shades: false, blazer: false, height: 0.97, build: 0.88 },
  hoodie: { bodyType: 'slim', female: false, outfit: 'hoodie', bareFeet: false, fur: 0x9368de, skin: YETI_SKINS[4], shirt: 0x1e293b, pants: 0x334155, shoeColor: 0x8b5cf6, skirt: false, sleeveless: false, shorts: false, halo: false, ninjaBand: false, chain: true, headband: false, visor: false, cap: true, capColor: 0x0ea5e9, shades: false, blazer: false, height: 1.03, build: 0.88 }
};

const Game = (() => {
  const LOADING_HINTS = [
    'TIP: Hold Right-Click with Fists to enter Boxing Guard, tap Left-Click for a 3-hit combo.',
    'TIP: Pull the handbrake while cornering at speed to snow-drift around Frost City blocks.',
    'TIP: Walk into Lofi\'s House anytime and step up to the counter to heal, save, and advance time!',
    'TIP: Every key and button can be changed under Controls.'
  ];

  const HOME_WARDROBE_CYCLE = [
    ['jersey', 'LOFI JERSEY'],
    ['bare',   'BARE NATURAL'],
    ['ninja',  'CYBER NINJA'],
    ['halo',   'HALO CODER'],
    ['female', 'PINK YETI'],
    ['hoodie', 'STREET HOODIE']
  ];

  const SLOT_WEAPONS = { '1': 'fist', '2': 'pistol', '3': 'smg', '4': 'shotgun', '5': 'rifle' };
  const AUTOSPRINT_KEY = 'gya_autosprint';
  const GRAPHICS_KEY = 'gya_graphics';
  const START_TRAFFIC_Z = [-185, -133, -101, -41, 18, 70, 114];
  const CURB_PARKED_Z = [-170, -124, -115, -93, 42, 110];

  function requestLockSafe(canvas) {
    if (typeof TouchControls !== 'undefined' && TouchControls.enabled) return;
    if (canvas && typeof canvas.requestPointerLock === 'function') {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    }
  }

  function syncPauseWorldActive() {
    if (typeof document === 'undefined') return;
    if (typeof Weather !== 'undefined') {
      document.querySelectorAll('[data-fc-weather]').forEach((btn) => {
        const modeIdx = parseInt(btn.dataset.fcWeather, 10);
        btn.classList.toggle('is-active', modeIdx === Weather.mode);
      });
    }
    if (typeof Env !== 'undefined') {
      const hourBtns = Array.from(document.querySelectorAll('[data-fc-hour]'));
      let closestBtn = null;
      let bestDiff = Infinity;
      const curH = ((Env.hours % 24) + 24) % 24;
      for (const btn of hourBtns) {
        const h = parseFloat(btn.dataset.fcHour);
        const raw = Math.abs(h - curH);
        const circ = Math.min(raw, 24 - raw);
        if (circ < bestDiff) {
          bestDiff = circ;
          closestBtn = btn;
        }
      }
      for (const btn of hourBtns) {
        btn.classList.toggle('is-active', btn === closestBtn);
      }
    }
  }

  function rememberVolume(key, percent) {
    try { localStorage.setItem(key, String(percent)); } catch (_) {}
  }

  function restoreVolumes() {
    const read = (key) => {
      try {
        const raw = localStorage.getItem(key);
        const v = raw === null ? NaN : Number(raw);
        return v >= 0 && v <= 100 ? v : null;
      } catch (_) {
        return null;
      }
    };
    const fill = (percent, ids) => {
      for (const id of ids) {
        const slider = U.el(id);
        if (slider) slider.value = percent;
      }
    };
    const master = read(VOLUME_KEY);
    if (master !== null) {
      Sound.setVolume(master / 100);
      fill(master, ['fc-volume', 'fc-set-volume']);
    }
    const radio = read(RADIO_VOLUME_KEY);
    if (radio !== null) {
      Sound.musicVolume = radio / 100;
      fill(radio, ['fc-musicvol', 'fc-set-musicvol']);
    }
  }

  // Everything about Lofi that a new game has to put back.
  function snapshotPlayer(hero) {
    return {
      owned: Object.assign({}, hero.owned),
      ammo: Object.assign({}, hero.ammo),
      clip: Object.assign({}, hero.clip),
      armor: hero.armor,
      look: Object.assign({}, hero.look)
    };
  }

  function syncPauseMenuControls(engine) {
    const resumeBtn = U.el('fc-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        engine.setPaused(false);
        requestLockSafe(engine.renderer.domElement);
      });
    }

    const masterSlider = U.el('fc-volume');
    if (masterSlider) {
      masterSlider.addEventListener('input', () => {
        Sound.setVolume(masterSlider.value / 100);
        rememberVolume(VOLUME_KEY, masterSlider.value);
      });
    }

    const musicSlider = U.el('fc-musicvol');
    if (musicSlider) {
      musicSlider.addEventListener('input', () => {
        Sound.musicVolume = musicSlider.value / 100;
        rememberVolume(RADIO_VOLUME_KEY, musicSlider.value);
      });
    }

    const saveBtn = U.el('fc-save');
    if (saveBtn) {
      const defaultSaveLabel = saveBtn.textContent || 'SAVE GAME';
      let saveFlashTimer = null;
      saveBtn.addEventListener('click', async () => {
        engine.save();
        if (saveFlashTimer) { clearTimeout(saveFlashTimer); saveFlashTimer = null; }
        saveBtn.textContent = 'SYNCING TO SUI…';
        saveBtn.classList.add('is-active');
        const sync = await engine.syncOnChain();
        const label = sync && sync.synced ? 'SAVED & SYNCED ✓' : 'GAME SAVED ✓';
        saveBtn.textContent = label;
        engine.hud.notify(sync && sync.synced ? `Saved & synced ${sync.actions} change${sync.actions === 1 ? '' : 's'} to Sui` : 'Progress saved');
        saveFlashTimer = setTimeout(() => {
          saveBtn.textContent = defaultSaveLabel;
          saveBtn.classList.remove('is-active');
          saveFlashTimer = null;
        }, 2200);
        const summary = U.el('fc-pause-stat');
        if (summary && engine.player) {
          const district = World.zoneName(engine.player.pos.x, engine.player.pos.z);
          summary.textContent = `${label} · $${Math.round(engine.cash).toLocaleString()} · ${district} · ${U.fmtTime(Env.hours)}`;
        }
      });
    }

    const mainMenuBtn = U.el('fc-mainmenu');
    if (mainMenuBtn) {
      mainMenuBtn.addEventListener('click', () => {
        engine.autosave();
        engine.refreshContinueTile();
        if (typeof YetiPhone !== 'undefined' && YetiPhone.open) YetiPhone.toggle(false);
        if (typeof Shops !== 'undefined' && Shops.menuOpen && Shops.closeMenu) Shops.closeMenu();
        if (engine.hud && engine.hud.bigOpen) engine.hud.toggleMap(false);
        engine.paused = false;
        engine.running = false;
        const pauseEl = U.el('fc-pause');
        if (pauseEl) pauseEl.hidden = true;
        document.body.classList.remove('is-playing');
        const startOverlay = U.el('fc-start');
        if (startOverlay) startOverlay.classList.remove('is-dismissed');
        if (typeof Sound !== 'undefined' && Sound.master && Sound.ctx) {
          Sound.master.gain.setTargetAtTime(0, Sound.ctx.currentTime, 0.12);
        }
        engine.startSnowOverlay();
      });
    }

    // Pause menu tab switching via delegated click handler (immune to child-node click targets)
    const pauseRoot = U.el('fc-pause');
    const pauseTabTitles = { world: 'WEATHER & CLOCK', audio: 'AUDIO', controls: 'CONTROLS' };
    if (pauseRoot) {
      pauseRoot.addEventListener('click', (evt) => {
        evt.stopPropagation();
        const tabBtn = evt.target && evt.target.closest ? evt.target.closest('[data-fc-tab]') : null;
        if (!tabBtn) return;
        document.querySelectorAll('[data-fc-tab]').forEach((node) => node.removeAttribute('data-active'));
        document.querySelectorAll('.fc-pause-pane').forEach((pane) => pane.removeAttribute('data-active'));
        tabBtn.setAttribute('data-active', 'true');
        const key = tabBtn.dataset.fcTab;
        const targetPane = U.el('fc-pane-' + key);
        if (targetPane) targetPane.setAttribute('data-active', 'true');
        const titleEl = U.el('fc-pause-title');
        if (titleEl && pauseTabTitles[key]) titleEl.textContent = pauseTabTitles[key];
      });
    }

    // Live weather & clock selectors
    document.querySelectorAll('[data-fc-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modeIdx = parseInt(btn.dataset.fcWeather, 10);
        Weather.change(modeIdx);
        syncPauseWorldActive();
        engine.hud.notify('Weather: ' + Weather.names[modeIdx]);
      });
    });

    document.querySelectorAll('[data-fc-hour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Env.hours = parseFloat(btn.dataset.fcHour);
        Env.envTimer = 0;
        syncPauseWorldActive();
        engine.hud.notify('Time set to ' + U.fmtTime(Env.hours));
      });
    });
  }

  function syncGraphicsButtons(level) {
    const active = QUALITY[level] ? level : 'medium';
    document.querySelectorAll('[data-fc-gfx]').forEach((btn) => {
      const match = btn.dataset.fcGfx === active;
      if (match) btn.setAttribute('data-active', 'true');
      else btn.removeAttribute('data-active');
      btn.classList.toggle('is-active', match);
    });
    const qualitySelect = U.el('fc-quality');
    if (qualitySelect) qualitySelect.value = active;
  }

  function applyGraphicsQuality(engine, nextLevel, notifyUser = false) {
    const chosen = QUALITY[nextLevel] ? nextLevel : 'medium';
    engine.quality = chosen;
    if (typeof ViewBudget !== 'undefined') ViewBudget.setQuality(chosen);
    try { localStorage.setItem(GRAPHICS_KEY, chosen); } catch (_) {}
    syncGraphicsButtons(chosen);
    const tier = QUALITY[chosen];
    if (engine.renderer) {
      FrameRate.apply(chosen);
      engine.renderer.setPixelRatio(Sharpness.start(chosen));
      engine.renderer.shadowMap.enabled = tier.shadow;
      engine.renderer.shadowMap.needsUpdate = true;
      if (typeof PostFX !== 'undefined' && PostFX.init) PostFX.init(engine.renderer, chosen);
      Env.setQuality(chosen);
      Effects.setQuality(chosen);
      engine.onResize();
    }
    if (engine.running) engine.save(true);
    if (notifyUser && engine.hud) {
      const pretty = chosen.replace(/^./, (c) => c.toUpperCase());
      engine.hud.notify(`Graphics: ${pretty}`);
    }
  }

  function bindHomeScreenWidgets(engine, savedData, qualitySelect) {
    let vaultInst = null;
    let vaultPromise = null;
    let pendingLaunch = null;

    const acctStatus = U.el('fc-account-status');
    const acctBtn = U.el('fc-account-btn');
    const wgModal = U.el('fc-wallet-gate');
    const wgClose = U.el('fc-wg-close');
    const wgPasskey = U.el('fc-wg-passkey');
    const wgGoogle = U.el('fc-wg-google');
    const wgRecover = U.el('fc-wg-recover');
    const wgMsg = U.el('fc-wg-msg');
    const wgFoot = U.el('fc-wg-foot');
    const wgSignout = U.el('fc-wg-signout');

    const shortAddr = (a) => (a && a.length > 14 ? `${a.slice(0, 6)}...${a.slice(-4)}` : a || '');

    const refreshAccountUi = () => {
      const door = vaultInst && vaultInst.door;
      if (acctStatus && acctBtn) {
        if (door && door.address) {
          acctStatus.textContent = `Sui Testnet · ${shortAddr(door.address)}`;
          acctStatus.classList.add('is-linked');
          acctBtn.textContent = 'Account';
        } else {
          acctStatus.textContent = 'Sui Testnet · Not signed in';
          acctStatus.classList.remove('is-linked');
          acctBtn.textContent = 'Sign in';
        }
      }
      if (vaultInst) {
        if (wgPasskey) {
          wgPasskey.hidden = !vaultInst.hasPasskey;
          wgPasskey.textContent = vaultInst.knowsPasskey() ? 'Unlock Passkey' : 'Set up Passkey';
        }
        if (wgGoogle) wgGoogle.hidden = !vaultInst.hasGoogle;
        if (wgRecover) wgRecover.hidden = !(vaultInst.hasPasskey && !vaultInst.knowsPasskey());
        if (wgFoot) wgFoot.hidden = !(door && door.address);
      }
    };

    const ensureVault = () => {
      if (vaultInst) return Promise.resolve(vaultInst);
      if (vaultPromise) return vaultPromise;
      if (typeof window.loadFrostVault !== 'function') return Promise.resolve(null);
      vaultPromise = (async () => {
        try {
          const mod = await window.loadFrostVault();
          vaultInst = mod && mod.default ? mod.default : mod;
          if (!vaultInst.door && vaultInst.resume) await vaultInst.resume();
          if (!vaultInst.door && vaultInst.prepareGoogle) {
            vaultInst.prepareGoogle().then(refreshAccountUi, () => {});
          }
          refreshAccountUi();
        } catch (_) {
          vaultPromise = null;
        }
        return vaultInst;
      })();
      return vaultPromise;
    };

    // Warm up saved Passkey/Google session in the background on title load
    ensureVault();

    const closeWalletGate = () => {
      if (wgModal) wgModal.hidden = true;
      pendingLaunch = null;
    };

    const openWalletGate = async (afterConnect) => {
      pendingLaunch = afterConnect || null;
      if (wgMsg) { wgMsg.textContent = ''; wgMsg.classList.remove('is-err'); }
      if (wgModal) wgModal.hidden = false;
      await ensureVault();
      refreshAccountUi();
    };

    const runWalletAction = async (label, fn) => {
      const v = await ensureVault();
      if (!v) return;
      if (wgMsg) { wgMsg.textContent = label; wgMsg.classList.remove('is-err'); }
      [wgPasskey, wgGoogle, wgRecover].forEach((b) => { if (b) b.disabled = true; });
      try {
        await fn(v);
        refreshAccountUi();
        if (wgMsg) wgMsg.textContent = `Connected ${shortAddr(v.door && v.door.address)}`;
        const next = pendingLaunch;
        if (wgModal) wgModal.hidden = true;
        pendingLaunch = null;
        if (next) next();
      } catch (err) {
        if (wgMsg) {
          wgMsg.textContent = (err && err.message) || 'Could not sign in.';
          wgMsg.classList.add('is-err');
        }
      } finally {
        [wgPasskey, wgGoogle, wgRecover].forEach((b) => { if (b) b.disabled = false; });
      }
    };

    if (acctBtn) acctBtn.addEventListener('click', () => openWalletGate(null));
    if (wgClose) wgClose.addEventListener('click', closeWalletGate);
    if (wgPasskey) wgPasskey.addEventListener('click', () => runWalletAction('Confirm passkey in browser...', (v) => v.withPasskey()));
    if (wgGoogle) wgGoogle.addEventListener('click', () => runWalletAction('Opening Google sign-in...', (v) => v.withGoogle()));
    if (wgRecover) wgRecover.addEventListener('click', () => runWalletAction('Confirm passkey twice to restore...', (v) => v.withOldPasskey()));
    if (wgSignout) {
      wgSignout.addEventListener('click', () => {
        if (vaultInst && vaultInst.close) vaultInst.close();
        refreshAccountUi();
        if (wgMsg) wgMsg.textContent = 'Disconnected.';
      });
    }

    const launch = () => {
      engine.start();
      if (engine.hydrateFromWallet) engine.hydrateFromWallet();
    };
    const launchWithAccount = async () => {
      const v = await ensureVault();
      const linked = !!(v && v.door && v.door.address);
      if (!linked && typeof window.loadFrostVault === 'function' && wgModal) {
        openWalletGate(launch);
        return;
      }
      launch();
    };

    const newGameModal = U.el('fc-newgame');
    const playBtn = U.el('fc-play');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (engine.hasProgress()) {
          if (newGameModal) newGameModal.hidden = false;
          const back = U.el('fc-newgame-back');
          if (back) back.focus();
          return;
        }
        launchWithAccount();
      });
    }

    const closeNewGame = () => { if (newGameModal) newGameModal.hidden = true; };
    const newGameBack = U.el('fc-newgame-back');
    if (newGameBack) newGameBack.addEventListener('click', closeNewGame);
    const newGameYes = U.el('fc-newgame-yes');
    if (newGameYes) {
      newGameYes.addEventListener('click', () => {
        closeNewGame();
        engine.resetProgress();
        launchWithAccount();
      });
    }

    const continueBtn = U.el('fc-continue');
    if (continueBtn) continueBtn.addEventListener('click', launchWithAccount);

    if (qualitySelect) {
      qualitySelect.addEventListener('change', () => {
        applyGraphicsQuality(engine, qualitySelect.value, true);
      });
    }

    // Settings modal (Home Screen) + shared Graphics Quality buttons (Home + Pause)
    const settingsTile = U.el('fc-btn-settings');
    const settingsModal = U.el('fc-settings-modal');
    const settingsClose = U.el('fc-settings-close');
    const controlsTile = U.el('fc-tile-controls');
    const controlsModal = U.el('fc-home-controls');
    const controlsClose = U.el('fc-hc-close');
    const captionNode = U.el('fc-tile-caption');

    syncGraphicsButtons(engine.quality || 'medium');

    document.querySelectorAll('[data-fc-fps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        try { localStorage.setItem(FrameRate.KEY, btn.dataset.fcFps); } catch (_) {}
        FrameRate.apply(engine.quality);
        engine.renderer.setPixelRatio(Sharpness.start(engine.quality));
        engine.onResize();
      });
    });

    document.querySelectorAll('[data-fc-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyGraphicsQuality(engine, btn.dataset.fcGfx, true);
      });
    });

    const setVolSlider = U.el('fc-set-volume');
    const pauseVolSlider = U.el('fc-volume');
    restoreVolumes();
    if (setVolSlider) {
      setVolSlider.addEventListener('input', () => {
        const v = setVolSlider.value;
        if (typeof Sound !== 'undefined' && Sound.setVolume) Sound.setVolume(v / 100);
        rememberVolume(VOLUME_KEY, v);
        if (pauseVolSlider) pauseVolSlider.value = v;
      });
    }
    if (pauseVolSlider && setVolSlider) {
      pauseVolSlider.addEventListener('input', () => { setVolSlider.value = pauseVolSlider.value; });
    }

    const setMusicSlider = U.el('fc-set-musicvol');
    const pauseMusicSlider = U.el('fc-musicvol');
    if (setMusicSlider) {
      setMusicSlider.addEventListener('input', () => {
        const v = setMusicSlider.value;
        if (typeof Sound !== 'undefined') Sound.musicVolume = v / 100;
        rememberVolume(RADIO_VOLUME_KEY, v);
        if (pauseMusicSlider) pauseMusicSlider.value = v;
      });
    }
    if (pauseMusicSlider && setMusicSlider) {
      pauseMusicSlider.addEventListener('input', () => { setMusicSlider.value = pauseMusicSlider.value; });
    }

    // Default-sprint preference toggle
    try { engine.autoSprint = localStorage.getItem(AUTOSPRINT_KEY) === '1'; } catch (_) { engine.autoSprint = false; }
    const setSprintBtn = U.el('fc-set-autosprint');
    const syncSetSprintBtn = () => {
      if (!setSprintBtn) return;
      const on = !!engine.autoSprint;
      setSprintBtn.dataset.enabled = on ? 'true' : 'false';
      setSprintBtn.textContent = on ? 'ON' : 'OFF';
    };
    syncSetSprintBtn();
    if (setSprintBtn) {
      setSprintBtn.addEventListener('click', () => {
        engine.autoSprint = !engine.autoSprint;
        try { localStorage.setItem(AUTOSPRINT_KEY, engine.autoSprint ? '1' : '0'); } catch (_) {}
        syncSetSprintBtn();
        const pauseSprintBtn = U.el('fc-autosprint');
        if (pauseSprintBtn) {
          pauseSprintBtn.textContent = engine.autoSprint ? 'ALWAYS SPRINT: ON (hold the sprint key to walk)' : 'ALWAYS SPRINT: OFF (hold the sprint key to sprint)';
          pauseSprintBtn.classList.toggle('is-active', engine.autoSprint);
        }
      });
    }

    if (settingsTile && settingsModal) {
      settingsTile.addEventListener('click', () => {
        syncGraphicsButtons(engine.quality || 'medium');
        syncSetSprintBtn();
        settingsModal.hidden = false;
      });
    }
    if (settingsClose && settingsModal) {
      settingsClose.addEventListener('click', () => { settingsModal.hidden = true; });
    }

    if (controlsTile && controlsModal) {
      controlsTile.addEventListener('click', () => { controlsModal.hidden = false; });
    }
    if (controlsClose && controlsModal) {
      controlsClose.addEventListener('click', () => { controlsModal.hidden = true; });
    }

    const tileDeck = U.el('fc-tile-deck');
    if (tileDeck) {
      const visibleTiles = () => Array.from(tileDeck.querySelectorAll('.fc-tile')).filter((t) => !t.hidden);
      let selIdx = 0;
      const applySelection = (idx) => {
        const list = visibleTiles();
        if (!list.length) return;
        selIdx = ((idx % list.length) + list.length) % list.length;
        list.forEach((btn, i) => btn.classList.toggle('is-selected', i === selIdx));
        if (captionNode) captionNode.textContent = list[selIdx].dataset.caption || '';
      };

      const initTiles = visibleTiles();
      initTiles.forEach((btn) => {
        btn.addEventListener('mouseenter', () => {
          const list = visibleTiles();
          const idx = list.indexOf(btn);
          if (idx >= 0) applySelection(idx);
        });
      });
      applySelection(0);
      engine.selectTile = applySelection;

      window.addEventListener('keydown', (ev) => {
        if (engine.running) return;
        if (newGameModal && !newGameModal.hidden) {
          if (ev.code === 'Escape' || ev.code === 'Backspace') closeNewGame();
          return;
        }
        if (controlsModal && !controlsModal.hidden) {
          if (ev.code === 'Escape' || ev.code === 'Backspace') controlsModal.hidden = true;
          return;
        }
        if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
          ev.preventDefault();
          applySelection(selIdx + 1);
        } else if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
          ev.preventDefault();
          applySelection(selIdx - 1);
        } else if (ev.code === 'Enter' || ev.code === 'Space') {
          const list = visibleTiles();
          if (list[selIdx]) {
            ev.preventDefault();
            list[selIdx].click();
          }
        }
      });
    }

    // Pause-menu default-sprint toggle
    const autoSprintBtn = U.el('fc-autosprint');
    if (autoSprintBtn) {
      const refreshLabel = () => {
        autoSprintBtn.textContent = engine.autoSprint
          ? 'ALWAYS SPRINT: ON (hold the sprint key to walk)'
          : 'ALWAYS SPRINT: OFF (hold the sprint key to sprint)';
        autoSprintBtn.dataset.enabled = engine.autoSprint ? 'true' : 'false';
      };
      refreshLabel();
      autoSprintBtn.addEventListener('click', () => {
        engine.autoSprint = !engine.autoSprint;
        try { localStorage.setItem(AUTOSPRINT_KEY, engine.autoSprint ? '1' : '0'); } catch (_) {}
        refreshLabel();
      });
    }
  }

  function reloadEquippedWeapon(engine) {
    const hero = engine.player;
    const spec = WEAPONS[hero.weapon];
    const missing = spec.clip - (hero.clip[hero.weapon] || 0);
    if (missing > 0 && hero.ammo[hero.weapon] > 0 && hero.reloadT <= 0) {
      const loaded = Math.min(missing, hero.ammo[hero.weapon]);
      hero.clip[hero.weapon] += loaded;
      hero.ammo[hero.weapon] -= loaded;
      hero.reloadT = 1.05;
      engine.fireCd = 1.05;
      if (typeof Sound !== 'undefined' && Sound.reload) Sound.reload();
      engine.hud.notify('Reloading...');
    }
  }

  const engine = {
    scene: null,
    camera: null,
    renderer: null,
    clock: null,
    player: null,
    cars: [],
    peds: [],
    police: [],
    driving: false,
    currentCar: null,
    boarding: null,
    camYaw: 0,
    camPitch: 0.22,
    camDist: 5,
    keys: {},
    mouse: { left: false, right: false },
    locked: false,
    cash: 0,
    hp: 100,
    running: false,
    paused: false,
    prologueDone: false,
    stats: { time: 0, stolen: 0, wasted: 0, busted: 0 },
    _phoneRingT: 0,
    elapsed: 0,
    timeScale: 1,
    quality: 'high',
    heroCarColor: 0x0ea5e9,
    onChain: null,
    onChainPendingBurns: [],
    completedMissionLog: [],
    lofiVip: null,
    vipCar: null,

    get wanted() {
      return typeof Police !== 'undefined' ? Police.wanted : 0;
    },
    set wanted(level) { if (typeof Police !== 'undefined') Police.setLevel(level); },

    focusPos() {
      return this.driving && this.currentCar ? this.currentCar.pos : this.player.pos;
    },

    reload() {
      reloadEquippedWeapon(this);
    },

    // ---- Save & Load Persistence ----

    loadSave() {
      try {
        return JSON.parse(localStorage.getItem(SAVE_KEY));
      } catch (_) {
        return null;
      }
    },

    save(onlySettings) {
      try {
        const existing = this.loadSave() || {};
        const payload = onlySettings
          ? Object.assign(existing, { quality: this.quality, prologueDone: !!this.prologueDone })
          : {
              v: 2,
              cash: this.cash,
              missions: Missions.serialize(),
              hours: Env.hours,
              quality: this.quality,
              prologueDone: !!this.prologueDone,
              owned: this.player.owned,
              ammo: this.player.ammo,
              clip: this.player.clip,
              armor: this.player.armor,
              look: this.player.look,
              stats: this.stats,
              garage: Garage.serialize(),
              drift: DriftNight.serialize(),
              sideGigs: typeof SideGigs !== 'undefined' ? SideGigs.serialize() : [],
              onChain: this.onChain,
              onChainPendingBurns: this.onChainPendingBurns,
              completedMissionLog: this.completedMissionLog,
              gameRunId: this.gameRunId || (this.gameRunId = Date.now().toString(36)),
              lofiVip: this.lofiVip
            };
        localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      } catch (_) {
        // Ignore storage quota or private-browsing failures
      }
    },

    // Quiet save on a timer, when the tab is hidden or closed, and on the way to the main menu.
    autosave() {
      this._autosaveT = AUTOSAVE_SECONDS;
      if (!this.played || (typeof Cutscene !== 'undefined' && Cutscene.active)) return;
      this.save();
    },

    hasProgress() {
      const record = this.loadSave();
      return !!(record && (record.missions || record.prologueDone));
    },

    refreshContinueTile() {
      const record = this.loadSave();
      const tile = U.el('fc-continue');
      if (!tile) return;
      tile.hidden = !(record && record.missions);
      if (tile.hidden) return;
      tile.dataset.caption = `Resume Game · ${record.missions.completed || 0}/${Missions.list.length} · $${Math.round(record.cash || 0).toLocaleString()}`;
      if (this.selectTile) this.selectTile(0);
    },

    applySave(record) {
      if (record && record.prologueDone !== undefined) {
        this.prologueDone = !!record.prologueDone;
      }
      if (!record || !record.missions) return;
      this.cash = record.cash || 0;
      Object.assign(this.stats, record.stats);
      Missions.restore(record.missions);
      if (record.owned) Object.assign(this.player.owned, record.owned);
      if (record.ammo) Object.assign(this.player.ammo, record.ammo);
      if (record.clip) Object.assign(this.player.clip, record.clip);
      this.player.armor = record.armor || 0;
      if (record.look) this.player.setLook(record.look);
      Garage.restore(record.garage);
      DriftNight.restore(record.drift);
      if (typeof SideGigs !== 'undefined') SideGigs.restore(record.sideGigs);
      this.onChain = record.onChain || null;
      this.onChainPendingBurns = Array.isArray(record.onChainPendingBurns) ? record.onChainPendingBurns : [];
      this.completedMissionLog = Array.isArray(record.completedMissionLog) ? record.completedMissionLog : [];
      this.gameRunId = record.gameRunId || Date.now().toString(36);
      this.lofiVip = record.lofiVip || null;
      if (this.lofiVip && this.lofiVip.verified) this.placeVipCar();
    },

    // Hydrate in-game state from the connected Sui Testnet wallet for the active runId only.
    async hydrateFromWallet() {
      if (typeof window.loadFrostVault !== 'function' || typeof window.loadFrostAssets !== 'function') return;
      try {
        const [vMod, aMod] = await Promise.all([window.loadFrostVault(), window.loadFrostAssets()]);
        const vault = vMod && vMod.default ? vMod.default : vMod;
        if (!vault || !vault.door || !vault.door.address || !aMod.isConfigured()) return;
        if (!this.gameRunId) this.gameRunId = Date.now().toString(36);
        const knownIds = new Set();
        if (this.onChain) {
          if (this.onChain.heroCarId) knownIds.add(this.onChain.heroCarId);
          if (this.onChain.outfitId) knownIds.add(this.onChain.outfitId);
          for (const g of Object.values(this.onChain.garageMap || {})) {
            if (g && g.objectId) knownIds.add(g.objectId);
          }
        }
        const portfolio = await aMod.fetchPortfolio(vault, undefined, this.gameRunId, knownIds);
        if (!portfolio) return;

        // Unlock weapons minted in this run
        if (this.player && this.player.owned && Array.isArray(portfolio.weapons)) {
          for (const w of portfolio.weapons) {
            const kind = String(w.kind || '').toLowerCase();
            if (kind && Object.prototype.hasOwnProperty.call(this.player.owned, kind)) {
              this.player.owned[kind] = true;
            }
          }
        }
        // Apply on-chain hero car paint if minted in this run
        const heroId = this.onChain && this.onChain.heroCarId;
        const heroObj =
          (heroId && (portfolio.vehicles || []).find((v) => v.objectId === heroId)) ||
          (portfolio.vehicles || []).find((v) => String(v.plate || '').toLowerCase().endsWith('-gt')) ||
          (this.onChain && this.onChain.starterClaimed && (portfolio.vehicles || []).find((v) => String(v.plate || '').toUpperCase() === 'LOFI-01' || Number(v.garage_slot) === 3));
        if (heroObj && heroObj.paint_hex && this.heroCar && this.heroCar.setColor) {
          const parsed = parseInt(String(heroObj.paint_hex).replace('#', ''), 16);
          if (!Number.isNaN(parsed)) {
            this.heroCarColor = parsed;
            this.heroCar.setColor(parsed);
          }
        }
      } catch (_) {}
    },

    // ---- Save-Synced On-Chain Economy & $LOFI Holder VIP ----

    queueOnChainBurn(localId, objectId, model) {
      if (!objectId) return;
      if (!Array.isArray(this.onChainPendingBurns)) this.onChainPendingBurns = [];
      if (this.onChainPendingBurns.some((b) => b.objectId === objectId)) return;
      this.onChainPendingBurns.push({ localId, objectId, model });
    },

    buildOnChainSnapshot() {
      if (!this.gameRunId) this.gameRunId = Date.now().toString(36);
      const runTag = String(this.gameRunId).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
      const hex = (c) => {
        if (typeof c === 'string') return c.startsWith('#') ? c.toLowerCase() : `#${c.toLowerCase()}`;
        return '#' + (Math.max(0, Math.round(Number(c) || 0)) & 0xffffff).toString(16).padStart(6, '0');
      };
      const look = (this.player && this.player.look) || {};
      const rawAcc = look.halo ? 'halo' : look.ninjaBand ? 'ninja_band' : look.cap ? 'cap' : look.shades ? 'shades' : look.chain ? 'chain' : 'none';
      const accessory = `${rawAcc}|run:${runTag}`;
      const weaponNames = { pistol: 'FROST PISTOL', smg: 'FROST SMG', shotgun: 'ICE SHOTGUN', rifle: 'GLACIER RIFLE' };
      const ownedWeapons = Object.entries((this.player && this.player.owned) || {})
        .filter(([k, has]) => has && k !== 'fist' && weaponNames[k])
        .map(([k]) => ({ kind: k, label: `${weaponNames[k]}|run:${runTag}` }));
      const wardrobe = typeof Shops !== 'undefined' && Shops.getOwnedWardrobe ? Shops.getOwnedWardrobe() : ['jersey'];

      return {
        runId: runTag,
        cash: Math.max(0, Math.round(this.cash || 0)),
        heroCar: {
          model: (this.heroCar && this.heroCar.name) || 'Glacier GT',
          paintHex: hex(this.heroCarColor !== undefined ? this.heroCarColor : 0x0ea5e9),
          plate: `R-${runTag.toUpperCase()}-GT`,
          onChainId: (this.onChain && this.onChain.heroCarId) || null,
          wrecked: !!(this.heroCar && (this.heroCar.destroyed || this.heroCar.sunk))
        },
        garageCars: (typeof Garage !== 'undefined' ? Garage.cars : []).map((c) => ({
          localId: c.localId || `bay_${c.bay}`,
          model: Garage.nameOf(c),
          paintHex: hex(c.color),
          bay: c.bay,
          plate: `R-${runTag.toUpperCase()}-B${c.bay}`,
          onChainId: c.onChainId || null,
          hijacked: !!c.hijacked,
          wrecked: !!(c.wrecked || (c.veh && (c.veh.destroyed || c.veh.sunk)))
        })),
        pendingBurns: Array.isArray(this.onChainPendingBurns) ? this.onChainPendingBurns.slice() : [],
        outfit: {
          style: look.outfit || 'jersey',
          furHex: hex(look.fur !== undefined ? look.fur : 0xf8fbff),
          accessory,
          onChainId: (this.onChain && this.onChain.outfitId) || null
        },
        wardrobe,
        weapons: ownedWeapons,
        completedMissions: (Array.isArray(this.completedMissionLog) ? this.completedMissionLog : []).map((m) => ({
          ...m,
          title: String(m.title || '').includes('|run:') ? m.title : `${m.title}|run:${runTag}`
        }))
      };
    },

    commitOnChainSync(plan, result) {
      const snap = this.buildOnChainSnapshot();
      const prev = Object.assign({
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
      }, this.onChain || {});

      const portfolio = (result && result.portfolio) || {};
      const vehicles = portfolio.vehicles || [];
      const outfits = portfolio.outfits || [];
      const garageMap = Object.assign({}, prev.garageMap || {});
      const burnedIds = new Set((plan.burnVehicles || []).map((b) => b.objectId));

      if (burnedIds.has(prev.heroCarId)) prev.heroCarId = null;
      for (const [k, v] of Object.entries(garageMap)) {
        if (v && burnedIds.has(v.objectId)) delete garageMap[k];
      }

      if (plan.starterPack) {
        prev.starterClaimed = true;
        prev.syncedYeti = plan.starterPack.starterYeti;
        if (this.cash < plan.starterPack.starterYeti) this.cash = plan.starterPack.starterYeti;
        const heroObj = vehicles.find((v) => String(v.plate || '') === 'LOFI-01' || Number(v.garage_slot) === 3) || vehicles[0];
        if (heroObj) prev.heroCarId = heroObj.objectId;
        const fitObj = outfits[0];
        if (fitObj) prev.outfitId = fitObj.objectId;
      } else {
        prev.syncedYeti = snap.cash;
      }

      prev.heroPaintHex = snap.heroCar.paintHex;
      prev.outfitStyle = snap.outfit.style;
      prev.outfitFurHex = snap.outfit.furHex;
      prev.outfitAccessory = snap.outfit.accessory;

      // Match newly minted garage cars by plate/slot
      for (const minted of plan.mintVehicles || []) {
        const match = vehicles.find((v) => v.plate === minted.plate) || vehicles.find((v) => Number(v.garage_slot) === minted.bay);
        if (match) {
          garageMap[minted.localId] = { objectId: match.objectId, paintHex: minted.paintHex };
          const gEntry = typeof Garage !== 'undefined' && Garage.cars.find((c) => (c.localId || `bay_${c.bay}`) === minted.localId);
          if (gEntry) gEntry.onChainId = match.objectId;
        }
      }
      for (const r of plan.resprayVehicles || []) {
        if (r.localId === 'hero') prev.heroPaintHex = r.newPaintHex;
        else if (garageMap[r.localId]) garageMap[r.localId].paintHex = r.newPaintHex;
      }

      // Remove permanently burned garage cars & clear burn queue
      if (typeof Garage !== 'undefined') {
        for (const c of Garage.cars.slice()) {
          if (c.onChainId && burnedIds.has(c.onChainId)) Garage.remove(c);
        }
      }
      this.onChainPendingBurns = (this.onChainPendingBurns || []).filter((b) => !burnedIds.has(b.objectId));

      prev.garageMap = garageMap;
      prev.mintedOutfits = Array.from(new Set([...(prev.mintedOutfits || []), ...(plan.mintOutfits || []).map((o) => o.style), ...(plan.starterPack ? [plan.starterPack.outfitStyle] : [])]));
      prev.mintedWeapons = Array.from(new Set([...(prev.mintedWeapons || []), ...(plan.mintWeapons || []).map((w) => w.kind)]));
      prev.mintedBadges = Array.from(new Set([...(prev.mintedBadges || []), ...(plan.mintBadges || []).map((m) => m.missionId)]));
      prev.lastDigest = (result && result.digest) || prev.lastDigest;
      prev.lastSyncedAt = Date.now();
      this.onChain = prev;
      this.save();
    },

    async syncOnChain(opts = {}) {
      if (this._syncingChain) return { synced: false, busy: true };
      if (!window.loadFrostVault || !window.loadFrostAssets) return { synced: false };
      this._syncingChain = true;
      try {
        const [vaultMod, assetsMod] = await Promise.all([window.loadFrostVault(), window.loadFrostAssets()]);
        const vault = vaultMod && vaultMod.default;
        if (!vault || !assetsMod || !assetsMod.isConfigured()) return { synced: false };
        if (!vault.door) await vault.resume();
        if (!vault.door) return { synced: false };
        if (opts.silent && vault.door.kind === 'passkey') return { synced: false, needsGesture: true };
        if (typeof Garage !== 'undefined' && Garage.captureParkedHijack) {
          const claimed = Garage.captureParkedHijack(this);
          if (claimed && typeof SideGigs !== 'undefined') SideGigs.complete('garage_mint', this);
        }
        const plan = assetsMod.planSaveSync(this.buildOnChainSnapshot(), this.onChain);
        if (!plan || plan.totalActions === 0) return { synced: false, upToDate: true };
        const res = await assetsMod.executeSaveSync(vault, plan);
        this.commitOnChainSync(plan, res);
        if (typeof PhoneWallet !== 'undefined') {
          PhoneWallet.portfolio = res.portfolio;
          PhoneWallet.lastTxUrl = res.explorerUrl;
          if (PhoneWallet.draw) PhoneWallet.draw();
        }
        return { synced: true, actions: plan.totalActions, digest: res.digest };
      } catch (e) {
        if (!opts.silent) console.warn('On-chain save sync skipped:', e && e.message ? e.message : e);
        return { synced: false, error: e };
      } finally {
        this._syncingChain = false;
      }
    },

    // VIP $LOFI Frost Supercar parked outside Lofi's House for verified Mainnet $LOFI holders.
    placeVipCar(remove) {
      if (this.vipCar) {
        const slot = this.cars.indexOf(this.vipCar);
        if (slot >= 0) this.cars.splice(slot, 1);
        this.vipCar.dispose();
        this.vipCar = null;
      }
      if (remove || !this.lofiVip || !this.lofiVip.verified) return null;
      const home = Safehouse.pos();
      const vip = new Vehicle(this.scene, home.x - 14.5, home.z + 11.8, Math.PI / 2, 0x67e8f9, 'sport');
      vip.ai = null;
      vip.parked = true;
      vip.mission = true;
      vip.owned = true;
      vip.fuel = 1;
      vip.nitro = 1;
      vip.name = '$LOFI Frost Supercar';
      vip.spec = { ...vip.spec, maxSpeed: vip.spec.maxSpeed * 1.24, accel: vip.spec.accel * 1.35, grip: vip.spec.grip * 1.12 };
      vip.maxSpeed = vip.spec.maxSpeed;
      if (vip.paint) {
        vip.paint.metalness = 0.85;
        vip.paint.roughness = 0.14;
        vip.paint.clearcoat = 1.0;
      }
      this.cars.push(vip);
      this.vipCar = vip;
      return vip;
    },

    unlockLofiVip(info) {
      this.lofiVip = {
        verified: true,
        address: info.address,
        amount: info.amount,
        verifiedAt: Date.now()
      };
      const car = this.placeVipCar();
      this.save();
      if (this.hud) {
        this.hud.banner('$LOFI VIP UNLOCKED', 'Frost Supercar parked outside Lofi\'s House', 'pass', 4.0);
        this.hud.notify('Mainnet $LOFI verified! Your icy chrome Frost Supercar is waiting outside Lofi\'s House.');
      }
      if (typeof Sound !== 'undefined' && Sound.sting) Sound.sting('pass');
      return car;
    },

    // Lofi's own Glacier GT, in the last bay of his garage. Called again for a new game, so a wreck is replaced.
    placeHeroCar() {
      const home = Safehouse.pos();
      const old = this.heroCar;
      this.heroCar = new Vehicle(this.scene, home.x - 20.1, home.z - 4.7, 0, 0x0ea5e9, 'sport');
      this.heroCar.ai = null;
      this.heroCar.mission = true;
      this.heroCar.name = 'Glacier GT';
      if (!old) return;
      const slot = this.cars.indexOf(old);
      if (slot >= 0) this.cars.splice(slot, 1, this.heroCar);
      else this.cars.push(this.heroCar);
      old.dispose();
    },

    // Viktor's SUV, won in the last mission, waits outside the house from then on.
    placeTrophyCar(remove) {
      if (this.trophyCar) {
        const slot = this.cars.indexOf(this.trophyCar);
        if (slot >= 0) this.cars.splice(slot, 1);
        this.trophyCar.dispose();
        this.trophyCar = null;
      }
      if (remove || Missions.index < Missions.list.length) return;
      const home = Safehouse.pos();
      const suv = new Vehicle(this.scene, home.x - 9.6, home.z + 17.5, Math.PI / 2, 0x11161f, 'suv');
      suv.ai = null;
      suv.parked = true;
      suv.mission = true;
      suv.name = "Black Ice's SUV";
      this.cars.push(suv);
      this.trophyCar = suv;
    },

    // After the ending Lofi is back at his front door.
    goHome() {
      const home = Safehouse.pos();
      const hero = this.player;
      hero.pos.set(home.x + 0.4, World.groundAt(home.x + 0.4, home.z + 9.2), home.z + 9.2);
      hero.yaw = -0.5;
      hero.vel.set(0, 0, 0);
      this.camYaw = hero.yaw;
      this.hp = 100;
    },

    resetProgress() {
      this.cash = 0;
      this.prologueDone = false;
      this._phoneRingT = 0;
      this.played = false;
      if (Missions.active) Missions.abandon();
      Missions.index = 0;
      Missions.completed = 0;
      Story.reset();
      this.stats = { time: 0, stolen: 0, wasted: 0, busted: 0 };
      this.placeTrophyCar(true);
      this.placeVipCar(true);
      this.heroCarColor = 0x0ea5e9;
      this.onChain = null;
      this.onChainPendingBurns = [];
      this.completedMissionLog = [];
      this.gameRunId = Date.now().toString(36);
      this.lofiVip = null;
      Garage.clear();
      CabRide.reset();
      DriftNight.stop();
      DriftNight.restore(null);
      if (typeof SideGigs !== 'undefined') SideGigs.reset();
      if (Penalty.active) Penalty.end();
      StreetLife.reset();
      if (Lesson.active) { Lesson.then = null; Lesson.finish(false); }
      Police.clear(true);
      if (this.driving) this.toggleCarForce();

      const hero = this.player;
      const fresh = this.newGamePlayer;
      Object.assign(hero.owned, fresh.owned);
      Object.assign(hero.ammo, fresh.ammo);
      Object.assign(hero.clip, fresh.clip);
      hero.armor = fresh.armor;
      hero.dead = false;
      hero.rig.dead = 0;
      hero.stamina = 1;
      hero.setLook(fresh.look);
      hero.selectWeapon('fist');
      hero.vel.set(0, 0, 0);
      hero.pos.copy(this.spawnPoint);
      hero.pos.y = World.groundAt(hero.pos.x, hero.pos.z);
      hero.yaw = 0;
      this.hp = 100;
      this.timeScale = 1;
      PostFX.params.desaturate = 0;
      PostFX.params.fade = 0;
      Env.hours = this.newGameHour;
      Env.envTimer = 0;
      this.placeHeroCar();
      try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem('gya_wardrobe');
      } catch (_) {}
      if (typeof Shops !== 'undefined' && Shops.setPrologueActive) Shops.setPrologueActive(false);
    },

    // ---- Viewport & Pause State ----

    onResize() {
      const vv = window.visualViewport;
      const vw = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
      const vh = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
      const cam = this.camera;
      cam.aspect = vw / vh;
      cam.updateProjectionMatrix();
      const gl = this.renderer;
      gl.setSize(vw, vh);
      const bufferSize = gl.getDrawingBufferSize(new THREE.Vector2());
      PostFX.setSize(bufferSize.x, bufferSize.y);
    },

    setPaused(shouldPause) {
      this.paused = shouldPause;
      if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('is-paused', !!shouldPause);
      this.keys = {};
      const pausePanel = U.el('fc-pause');
      if (pausePanel) pausePanel.hidden = !shouldPause;
      if (shouldPause) {
        if (this.hud && this.hud.bigOpen) this.hud.toggleMap(false); // never leave the map open under the menu
        if (typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch (_) {}
        }
        const summary = U.el('fc-pause-stat');
        if (summary && this.player) {
          const district = World.zoneName(this.player.pos.x, this.player.pos.z);
          summary.textContent = `$${Math.round(this.cash).toLocaleString()} · ${district} · ${U.fmtTime(Env.hours)}`;
        }
        syncPauseWorldActive();
        if (typeof Tips !== 'undefined') Tips.show('fc-pause-tip');
      }
      if (typeof TouchControls !== 'undefined') TouchControls.update(this);
      if (shouldPause && Sound.ctx) Sound.ctx.suspend();
      else Sound.resume();
    },

    // ---- AI Contexts ----

    aiCtx() {
      return {
        vehicles: this.cars.concat(Police.cars),
        peds: this.peds,
        driving: this.driving,
        playerPos: this.player.pos,
        onHonk: (veh) => {
          if (veh.pos.distanceTo(this.focusPos()) < 40) Sound.horn();
        }
      };
    },

    pedCtx() {
      if (!this._pedCtx) {
        this._pedCtx = {
          carNear: (pos, radius) => this.cars.some(
            (veh) => Math.abs(veh.speed) > 2 && U.dist2(veh.pos.x, veh.pos.z, pos.x, pos.z) < radius * radius
          ),
          onCopShoot: (officer, hits) => this.copShoot(officer, hits),
          onPedPunch: (citizen, dmg, heavy) => {
            if (this.driving || this.player.dead) return;
            const playerBlocking = this.player.weapon === 'fist' && (this.mouse.right || (this.player.guardHold || 0) > 0.9);
            if (citizen.missionEnemy) dmg *= 0.75;
            const finalDmg = playerBlocking ? Math.max(2, Math.round(dmg * 0.35)) : dmg;
            Sound.punch(!!heavy && !playerBlocking);
            this.hurt(finalDmg, citizen.pos);
            Effects.shake = Math.max(Effects.shake, playerBlocking ? 0.10 : (heavy ? 0.34 : 0.22));
          }
        };
      }
      const ctxObj = this._pedCtx;
      Object.assign(ctxObj, {
        playerPos: this.player.pos,
        playerDriving: this.driving,
        wanted: 0
      });
      return ctxObj;
    },

    // ---- World & Boot Sequence ----

    startSnowOverlay() {
      const canvas = U.el('fc-snowfx');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const syncSize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      syncSize();
      window.addEventListener('resize', syncSize);

      const particles = Array.from({ length: 85 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.1 + Math.random() * 2.6,
        vy: 0.45 + Math.random() * 1.15,
        vx: -0.35 + Math.random() * 0.7,
        alpha: 0.25 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2
      }));

      const renderFlakes = () => {
        if (this.running) { return; }
        requestAnimationFrame(renderFlakes);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const flake of particles) {
          flake.phase += 0.015;
          flake.x += flake.vx + Math.sin(flake.phase) * 0.35;
          flake.y += flake.vy;
          if (flake.y > canvas.height + 6) {
            flake.y = -6;
            flake.x = Math.random() * canvas.width;
          }
          if (flake.x < -6) flake.x = canvas.width + 6;
          if (flake.x > canvas.width + 6) flake.x = -6;
          ctx.fillStyle = `rgba(224, 242, 254, ${flake.alpha})`;
          ctx.beginPath();
          ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      renderFlakes();
    },

    spawnParked() {
      const rand = U.seeded(7);
      for (const zCoord of CURB_PARKED_Z) {
        const curbCar = new Vehicle(this.scene, -297.32, zCoord, Math.PI);
        curbCar.ai = null;
        curbCar.parked = true;
        this.cars.push(curbCar);
      }
      for (let idx = 0; idx < 14; idx++) {
        const spot = World.randomRoadPoint(rand);
        const curbOffset = 6.9;
        if (spot.axis === 'z') spot.x = World.lines[spot.line] - spot.sgn * curbOffset;
        else spot.z = World.lines[spot.line] + spot.sgn * curbOffset;
        const parkedCar = new Vehicle(this.scene, spot.x, spot.z, spot.dir);
        parkedCar.ai = null;
        parkedCar.parked = true;
        this.cars.push(parkedCar);
      }
    },

    _renderFrame(timeSec) {
      if (typeof ViewBudget !== 'undefined') ViewBudget.update(1 / 60, this.camera, this.peds, this.cars, this.currentCar);
      PostFX.render(this.scene, this.camera, timeSec);
    },

    async buildWorld(tier, savedData, reportProgress = async () => {}) {
      const worldScene = new THREE.Scene();
      const mainCam = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 2400);
      Object.assign(this, { scene: worldScene, camera: mainCam });

      await reportProgress(15, 'Sky & lighting');
      Env.init(worldScene, this.renderer, this.quality);
      this.newGameHour = Env.hours;
      if (savedData && savedData.hours !== undefined) Env.hours = savedData.hours;

      await reportProgress(30, 'Generating city blocks, roads & buildings');
      World.build(worldScene, this.quality);
      Weather.init(worldScene, this.quality);

      await reportProgress(55, 'Planting snowpines & warming lanterns');
      Effects.init(worldScene);

      await reportProgress(65, 'Spawning hero & vehicles');
      const hero = new Character(worldScene);
      this.player = hero;
      const safehouse = Safehouse.pos();
      this.spawnPoint = new THREE.Vector3(safehouse.x, 0, safehouse.z + 1.2);
      hero.pos.copy(this.spawnPoint);
      hero.pos.y = World.groundAt(hero.pos.x, hero.pos.z) + 0.16;
      hero.yaw = 0;
      hero.onLand = (impactVel) => {
        if (impactVel > 20) this.hurt((impactVel - 20) * 4, null);
      };

      this.placeHeroCar();
      this.newGamePlayer = snapshotPlayer(hero);

      const gameRef = this;
      Traffic.init(gameRef, tier.traffic);
      const initialFleet = [this.heroCar];
      this.cars = initialFleet;
      Traffic.cars = initialFleet;
      this.spawnParked();

      await reportProgress(78, 'Traffic & pedestrians');
      for (let i = 0; i < tier.traffic; i++) {
        const presetZ = START_TRAFFIC_Z[i];
        const roadPt = presetZ === undefined
          ? World.randomRoadPoint()
          : { x: -World.half + 2.1, z: presetZ, dir: Math.PI, axis: 'z', line: 0, sgn: -1, lane: 2.1 };
        const clearOfHero = Math.hypot(roadPt.x - hero.pos.x, roadPt.z - hero.pos.z) > 25;
        const clearOfCars = this.cars.every((veh) => U.dist2(veh.pos.x, veh.pos.z, roadPt.x, roadPt.z) > 64);
        const ambientType = (i === 1 || i === 5) ? 'police' : undefined;
        if (clearOfHero && clearOfCars) this.cars.push(Traffic.spawnAt(roadPt, ambientType));
      }

      this.peds = [];
      for (let i = 0; i < tier.peds; i++) {
        const citizen = new Ped(worldScene, 'civ');
        if (i < 16) {
          const blk = World.blocks[2 + (i % 3)];
          citizen.place({ block: blk, side: 3, x: blk.cx - 27.8, z: blk.cz - 24 + Math.floor(i / 3) * 9.4 });
        } else {
          citizen.place(World.randomSidewalkPoint(Math.random, hero.pos));
        }
        this.peds.push(citizen);
      }

      Police.init(gameRef);
      const patrolFleet = Police.cars;
      this.police = patrolFleet;

      await reportProgress(88, 'Missions & HUD');
      Missions.init(gameRef);
      if (typeof Shops !== 'undefined') {
        Shops.init(worldScene);
        hero.pos.y = World.groundAt(hero.pos.x, hero.pos.z);
      }
      if (typeof FrostProps !== 'undefined') FrostProps.init(worldScene);

      HUD.init(gameRef);
      this.hud = HUD;
      if (typeof ViewBudget !== 'undefined') ViewBudget.init(typeof Shops !== 'undefined' ? Shops.group : null, this.quality);
      if (typeof YetiPhone !== 'undefined') YetiPhone.init(gameRef);

      const spotBeam = new THREE.SpotLight(0xfff0d8, 0, 60, 0.5, 0.45, 1.4);
      this.headlight = spotBeam;
      worldScene.add(spotBeam, spotBeam.target);

      if (savedData) this.applySave(savedData);
      this.placeTrophyCar();
      Lighting.init(worldScene);
      this.running = false;
      this.elapsed = 0;
      this.hp = 100;
    },

    async init() {
      const savedData = this.loadSave();
      let storedGfx = null;
      try { storedGfx = localStorage.getItem(GRAPHICS_KEY); } catch (_) {}
      const rawQuality = (storedGfx && QUALITY[storedGfx])
        ? storedGfx
        : ((savedData && savedData.quality && QUALITY[savedData.quality]) ? savedData.quality : (typeof TouchControls !== 'undefined' && TouchControls.isPhone() ? 'low' : 'medium'));
      this.quality = rawQuality;
      const qualitySelect = U.el('fc-quality');
      if (qualitySelect) qualitySelect.value = this.quality;
      const tier = QUALITY[this.quality];

      this.startSnowOverlay();

      let hintCursor = 0;
      const reportProgress = async (pct, statusText) => {
        const bar = U.el('fc-loadbar');
        const label = U.el('fc-loadlabel');
        const pctNode = U.el('fc-loadpct');
        const tipNode = U.el('fc-loadtip');
        if (bar) bar.style.width = pct + '%';
        if (label) label.textContent = statusText;
        if (pctNode) pctNode.textContent = Math.round(pct) + '%';
        if (tipNode && pct > 10) tipNode.textContent = LOADING_HINTS[hintCursor++ % LOADING_HINTS.length];
        await new Promise((resolve) => setTimeout(resolve, 16));
      };

      await reportProgress(5, 'Starting renderer');
      const gl = new THREE.WebGLRenderer({
        // Low graphics draws straight to the screen, so it needs the screen's own edge smoothing.
        // The other levels smooth inside the effects pipeline.
        // Phones always get it, because it cannot be added later when someone switches to Low.
        antialias: this.quality === 'low' || (typeof TouchControls !== 'undefined' && TouchControls.isPhone()),
        powerPreference: 'high-performance',
        stencil: false
      });
      this.renderer = gl;
      FrameRate.apply(this.quality);
      gl.setPixelRatio(Sharpness.start(this.quality));
      gl.setSize(window.innerWidth, window.innerHeight);
      gl.shadowMap.enabled = tier.shadow;
      gl.shadowMap.type = this.quality === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      gl.physicallyCorrectLights = false;
      document.body.insertBefore(gl.domElement, document.getElementById('fc-hud'));
      Tex.maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
      PostFX.init(gl, this.quality);

      await this.buildWorld(tier, savedData, reportProgress);
      await reportProgress(95, 'Warming up shaders');
      const simClock = new THREE.Clock();
      this.clock = simClock;
      this.bindInput();
      if (typeof TouchControls !== 'undefined') TouchControls.init(this);
      TouchLayout.init();
      Speech.init();
      Pads.init(this);
      Controls.mount(U.el('fc-keys-home'));
      Controls.mount(U.el('fc-keys-pause'));
      this.introT = 0;

      const heroPos = this.player.pos;
      Env.update(0, heroPos, true);
      if (this.quality === 'ultra' || this.quality === 'high') {
        Env.streetProbe(new THREE.Vector3(Safehouse.pos().x - 1.5, 0, Safehouse.pos().z + 17.5), this.scene, this.cars);
      }
      this.updateIntroCamera();
      if (typeof gl.compile === 'function') gl.compile(this.scene, this.camera);
      this._renderFrame(0);

      await reportProgress(100, 'Ready');
      document.body.classList.add('is-loaded');

      this.refreshContinueTile();

      const scheduleResize = () => { this.onResize(); };
      window.addEventListener('resize', scheduleResize);
      window.addEventListener('orientationchange', () => {
        setTimeout(scheduleResize, 120);
        setTimeout(scheduleResize, 320);
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', scheduleResize);
      }
      if (typeof MixamoAnim !== 'undefined') MixamoAnim.init();
      this.menuLoop();
      bindHomeScreenWidgets(this, savedData, qualitySelect);
    },

    start() {
      const startOverlay = document.getElementById('fc-start');
      if (startOverlay) startOverlay.classList.add('is-dismissed');
      document.body.classList.add('is-playing');
      Sound.init();
      Sound.resume();
      requestLockSafe(this.renderer.domElement);
      this.running = true;
      this.played = true;
      this._autosaveT = AUTOSAVE_SECONDS;
      this.menu = false;
      this.camYaw = this.player.yaw;
      this.camPitch = 0.07;
      if (!this.prologueDone) {
        this._phoneRingT = 0.6;
        if (typeof Shops !== 'undefined' && Shops.setPrologueActive) Shops.setPrologueActive(true);
        this.hud.help('Walk into the pink marker beside the TV to answer the phone', 8);
      } else {
        if (typeof Shops !== 'undefined' && Shops.setPrologueActive) Shops.setPrologueActive(false);
        this.hud.help(U.tip(
          `<b>${['forward', 'left', 'back', 'right'].map((a) => Controls.hint(a)).join(' ')}</b> Move · <b>${Controls.hint('enter')}</b> Enter Car · Mouse Look<br><b>${Controls.hint('phone')}</b> Phone · <b>${Controls.hint('map')}</b> Map · <b>Esc</b> Menu and Controls`,
          'Left thumb to move, right thumb to look around<br>Tap the radar for the map, tap your weapon to switch'
        ), 7);
      }
      const heroPos = this.player.pos;
      this.hud.zone(World.zoneName(heroPos.x, heroPos.z));
      const clk = this.clock;
      clk.getDelta();
      this.loop();
    },

    // ---- Title Screen Live Diorama ----

    updateIntroCamera(_dt) {
      const anchor = this.player ? this.player.pos : new THREE.Vector3(-309.55, 0, -56.75);
      const sway = this.introT * 0.22;
      this.camera.position.set(
        anchor.x - 1.15 + Math.sin(sway) * 0.16,
        anchor.y + 1.38 + Math.sin(sway * 0.7) * 0.04,
        anchor.z + 3.25
      );
      this.camera.lookAt(anchor.x - 0.85, anchor.y + 1.08, anchor.z);
    },

    menuLoop() {
      if (this.running) { return; }
      const nextMenuFrame = () => this.menuLoop();
      requestAnimationFrame(nextMenuFrame);
      if (FrameRate.skip()) return;
      const stepDt = Math.min(this.clock.getDelta(), 0.05);
      this.introT += stepDt;

      const heroPos = this.player.pos;
      Env.update(0, heroPos);
      Env.uniforms.time.value += stepDt;
      Lighting.update();
      World.update(stepDt, this.introT);
      Water.update(stepDt, this.scene);
      Traffic.update(stepDt, this.aiCtx());
      Signals.update(stepDt);
      const pCtx = this.pedCtx();
      for (const citizen of this.peds) citizen.update(stepDt, pCtx);

      if (this.player && this.player.rig) {
        this.player.yaw = -0.35 + Math.sin(this.introT * 0.45) * 0.12;
        this.player.mesh.position.copy(heroPos);
        this.player.mesh.rotation.y = this.player.yaw;
        this.player.rig.animate(stepDt, { isPlayer: true, speed: 0, t: this.introT });
      }

      Effects.update(stepDt, this.camera);
      this.updateIntroCamera(stepDt);
      Object.assign(PostFX.params, {
        dof: 1,
        dofFocus: this.camera.position.distanceTo(heroPos),
        dofRange: 36
      });
      this._renderFrame(this.introT);
    },

    // ---- Input & Pointer Lock ----

    // A key, mouse button or gamepad button went down: do what Controls says it does here
    pressInput(code, repeat = false, shift = false) {
      const key = Controls.token(code, this.driving);
      if (!key || this.paused) { return; }
      this.keys[key] = true;
      if (key === 'lmb') this.mouse.left = true;
      if (key === 'rmb') this.mouse.right = true;
      if (repeat) return;

      if (key === 'y') {
        Weather.change();
        this.hud.notify(Weather.names[Weather.mode]);
      } else if (key === 't') {
        Env.hours = (Env.hours + (shift ? 23 : 1)) % 24;
        Env.envTimer = 0;
      } else if (key === 'f') {
        this.toggleCar();
      } else if (key === 'p' && typeof YetiPhone !== 'undefined') {
        YetiPhone.toggle();
      } else if (key === 'g' && typeof Shops !== 'undefined') {
        if (CabRide.riding) CabRide.skip(); else if (!Shops.interact(this)) StreetLife.use();
      } else if (key === ' ' && !this.driving && !CabRide.riding && !Penalty.playing) {
        this.player.jump();
      } else if (key === 'm') {
        this.hud.toggleMap(!this.hud.bigOpen);
        if (!this.hud.bigOpen) requestLockSafe(this.renderer.domElement); // back to looking around
      } else if (key === 'n') {
        Sound.setMuted(!Sound.muted);
        this.hud.notify(Sound.muted ? 'Sound OFF' : 'Sound ON');
      } else if (key === 'r') {
        if (this.driving) this.hud.radio(Radio.next(1));
        else if (this.player.weapon !== 'fist') reloadEquippedWeapon(this);
      } else if (key === 'h' && this.driving) {
        Sound.horn();
        this.scarePeds(this.currentCar.pos, 14, 4);
      } else if (key === 'v') {
        this.camFar = !this.camFar;
      } else if (SLOT_WEAPONS[key]) {
        this.player.selectWeapon(SLOT_WEAPONS[key]);
      } else if (key === 'q') {
        this.player.cycleWeapon(-1);
      } else if (key === 'e') {
        this.player.cycleWeapon(1);
      }
    },

    // Let go in both places: the player may have stepped into a car while holding it
    releaseInput(code) {
      for (const key of Controls.tokens(code)) {
        this.keys[key] = false;
        if (key === 'lmb') this.mouse.left = false;
        if (key === 'rmb') this.mouse.right = false;
      }
    },

    bindInput() {
      window.addEventListener('keydown', (evt) => {
        if (!this.running) { return; }
        if (typeof Cutscene !== 'undefined' && Cutscene.active) { return; }

        // Forward keyboard directly to active shop menus without pausing the simulation
        if (typeof Shops !== 'undefined' && Shops.menuOpen) {
          if (!evt.repeat) Shops.handleKey(evt, this);
          evt.preventDefault();
          return;
        }

        const code = Controls.code(evt);
        const token = Controls.token(code, this.driving);
        if (token && !evt.ctrlKey && !evt.metaKey) evt.preventDefault();
        Controls.device = 'keys';
        if (token === 'escape') {
          if (!evt.repeat && typeof YetiPhone !== 'undefined' && YetiPhone.open) {
            YetiPhone.toggle(false);
            return;
          }
          if (!evt.repeat && this.hud.bigOpen) {
            this.hud.toggleMap(false);
            return;
          }
          if (!evt.repeat && !this.locked) this.setPaused(!this.paused);
          return;
        }
        this.pressInput(code, evt.repeat, evt.shiftKey);
      });

      window.addEventListener('keyup', (evt) => this.releaseInput(Controls.code(evt)));

      window.addEventListener('blur', () => {
        this.keys = {};
        this.mouse.left = false;
        this.mouse.right = false;
        if (this.running && this.locked) this.setPaused(true);
      });

      // Leaving the tab: keep the progress and stop the city's noise
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) return;
        this.autosave();
        if (this.running && !this.paused && !(typeof Cutscene !== 'undefined' && Cutscene.active)) this.setPaused(true);
      });
      window.addEventListener('pagehide', () => this.autosave());

      const glCanvas = this.renderer.domElement;
      glCanvas.addEventListener('click', () => {
        if (this.running) {
          if (typeof Cutscene !== 'undefined' && Cutscene.active) return;
          if (typeof YetiPhone !== 'undefined' && YetiPhone.open) {
            YetiPhone.toggle(false);
            return;
          }
          if (this.hud && this.hud.bigOpen) this.hud.toggleMap(false);
          this.setPaused(false);
          requestLockSafe(glCanvas);
        }
      });
      glCanvas.addEventListener('contextmenu', (evt) => evt.preventDefault());
      glCanvas.addEventListener('mousedown', (evt) => {
        // A tap also arrives as a mouse click, which would throw a punch
        if (typeof TouchControls !== 'undefined' && TouchControls.enabled) return;
        if (evt.button) evt.preventDefault();
        Controls.device = 'keys';
        if (this.running && !(typeof Cutscene !== 'undefined' && Cutscene.active)) this.pressInput('Mouse' + evt.button);
        if (!this.locked) this.dragLook = true;
      });
      window.addEventListener('mouseup', (evt) => {
        this.releaseInput('Mouse' + evt.button);
        this.dragLook = false;
      });
      glCanvas.addEventListener('wheel', (evt) => {
        if (!this.running) return;
        const code = evt.deltaY > 0 ? 'WheelDown' : 'WheelUp';
        this.pressInput(code);
        this.releaseInput(code);
      }, { passive: true });

      const onLockChange = () => {
        const previouslyLocked = this.locked;
        this.locked = document.pointerLockElement === glCanvas;
        const modalOpen = (typeof YetiPhone !== 'undefined' && YetiPhone.open) ||
          (typeof Shops !== 'undefined' && Shops.menuOpen) ||
          (this.hud && this.hud.bigOpen) || // the map frees the mouse for dragging
          (typeof Cutscene !== 'undefined' && Cutscene.active);
        if (previouslyLocked && !this.locked && !modalOpen && performance.now() - (this.lockedAt || 0) > 400) {
          this.setPaused(true);
        }
        if (this.locked) {
          this.lockedAt = performance.now();
          this.setPaused(false);
        } else {
          this.keys = {};
          this.mouse.left = false;
          this.mouse.right = false;
        }
      };
      document.addEventListener('pointerlockchange', onLockChange);

      document.addEventListener('mousemove', (evt) => {
        if (this.paused || (!this.locked && !this.dragLook)) { return; }
        const sensitivity = this.aiming ? 0.0012 : 0.0022;
        this.camYaw -= evt.movementX * sensitivity;
        this.camPitch = U.clamp(this.camPitch + evt.movementY * sensitivity, -0.55, 1.15);
        const nowSec = this.elapsed;
        this.lastMouse = nowSec;
      });

      syncPauseMenuControls(this);
    },

    // ---- Vehicle Boarding & Ejection ----

    toggleCarForce() {
      const veh = this.currentCar;
      if (!veh) return;
      this.boarding = null;
      if (veh.openDoor) veh.openDoor(0.65);
      veh.occupied = false;
      this.driving = false;
      this.currentCar = null;
      this.exitingCar = veh;
      this.exitHoldDist = Math.max(this.camDist || 8.0, 8.0);
      const hero = this.player;
      const doorSpot = veh.driverDoorPos ? veh.driverDoorPos(1.05) : new THREE.Vector3(veh.pos.x + 2, 0, veh.pos.z);
      const exitPos = World.collide(doorSpot.x, doorSpot.z, hero.radius);
      hero.pos.set(exitPos.x, World.groundAt(exitPos.x, exitPos.z), exitPos.z);
      hero.setVisible(true);
    },

    toggleCar() {
      if (this.running && !this.driving && !this.player.dead && CabRide.enter()) return;
      if (Penalty.playing) { Penalty.end('You put the ball back'); return; }
      if (this.player.climb) return;
      if (StreetLife.sitting) StreetLife.stand();
      const hero = this.player;
      if (!this.running || hero.dead) { return; }
      if (this.driving) {
        const veh = this.currentCar;
        if (Math.abs(veh.speed) > 8) {
          this.hud.notify('Too fast — slow down first');
          return;
        }
        this.boarding = null;
        if (veh.openDoor) veh.openDoor(0.45);
        const doorSpot = veh.driverDoorPos(0.95);
        const exitPos = World.collide(doorSpot.x, doorSpot.z, hero.radius);
        hero.pos.set(exitPos.x, World.groundAt(exitPos.x, exitPos.z), exitPos.z);
        hero.yaw = veh.yaw;
        hero.vel.set(0, 0, 0);
        hero.setVisible(true);
        veh.occupied = false;
        veh.ai = null;
        this.driving = false;
        this.currentCar = null;
        this.exitingCar = veh;
        this.exitHoldDist = Math.max(this.camDist || 8.0, 8.0);
        this.camYaw = veh.yaw;
        if (typeof Sound !== 'undefined' && Sound.carDoor) Sound.carDoor();
        if (typeof Garage !== 'undefined' && typeof SideGigs !== 'undefined') {
          const gHome = Garage.home && Garage.home();
          if (gHome && !veh.owned && veh !== this.heroCar && veh !== this.trophyCar && veh !== this.vipCar && !veh.isPolice) {
            if (Math.hypot(veh.pos.x - gHome.x, veh.pos.z - gHome.z) < 13.5) {
              SideGigs.complete('garage_mint', this);
            }
          }
        }
        return;
      }

      let candidate = null;
      let bestDistSq = 36;
      for (const veh of [...this.cars, ...Police.cars]) {
        if (veh.sunk) continue;
        const distSq = U.dist2(veh.pos.x, veh.pos.z, hero.pos.x, hero.pos.z);
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          candidate = veh;
        }
      }
      if (!candidate) return;
      if (candidate.destroyed && candidate.burnt) {
        if (typeof Sound !== 'undefined' && Sound.engineFail) Sound.engineFail();
        this.hud.notify('This vehicle is wrecked');
        return;
      }

      const wasTraffic = !!candidate.hasDriver;
      const wasPolice = candidate.ai === 'police';
      const isCarjack = wasTraffic || wasPolice;

      this.driving = true;
      this.currentCar = candidate;
      candidate.occupied = true;
      if (candidate.openDoor) candidate.openDoor(0.95);
      if (typeof Sound !== 'undefined' && Sound.carDoor) Sound.carDoor();

      if (isCarjack) {
        const doorSpot = candidate.driverDoorPos(0.95);
        let pulledPed = null;
        if (wasPolice) {
          pulledPed = Police.spawnCop(doorSpot.x, doorSpot.z);
        } else {
          pulledPed = Traffic.pullDriver(candidate);
        }
        if (pulledPed) {
          const sinY = Math.sin(candidate.yaw);
          const cosY = Math.cos(candidate.yaw);
          const throwVec = new THREE.Vector3(-cosY * 4.6, 2.6, sinY * 4.6);
          if (typeof Sound !== 'undefined' && Sound.punch) Sound.punch(false);
          pulledPed.hit(8, hero.pos, throwVec);
          if (!pulledPed.dead) {
            pulledPed.state = 'knocked';
            pulledPed.timer = 1.15;
          }
        }
        this.hud.notify('CAR STOLEN!');
        Speech.lofi('steal', { chance: 0.75, every: 12 });
        this.stats.stolen++;
        if (Police.wanted < 2 || wasPolice) Police.add(1);
        if (wasPolice) candidate.sirenOn = false;
      }

      const doorWorld = candidate.driverDoorPos(1.0);
      this.boarding = {
        car: candidate,
        t: 0,
        dur: 0.55,
        carjack: isCarjack,
        startPos: hero.pos.clone(),
        doorPos: doorWorld.clone()
      };
      hero.setVisible(true);

      candidate.ai = null;
      candidate.hasDriver = false;
      candidate.turn = null;
      candidate.mission = candidate === this.heroCar || Garage.owns(candidate) || Missions.owns(candidate);
      this.camYaw = candidate.yaw;
      this.hud.vehicle(Garage.owns(candidate) ? candidate.name : VEHICLE_TYPES[candidate.type].name);
      if (candidate.type === 'taxi' && typeof SideGigs !== 'undefined') {
        SideGigs.complete('cab_shift', this);
      }
      if (Sound.ctx) {
        this.hud.radio(Radio.station);
      }
    },

    updateBoarding(dt, hasThrottle) {
      const b = this.boarding;
      if (!b) return;
      const veh = b.car;
      const hero = this.player;
      b.t += dt * (hasThrottle ? 1.55 : 1.0);

      const sinY = Math.sin(veh.yaw);
      const cosY = Math.cos(veh.yaw);
      const doorNow = veh.driverDoorPos(0.95);
      const seatPos = new THREE.Vector3(
        veh.pos.x - cosY * 0.36 + sinY * (veh.spec.cowl - 0.55),
        veh.pos.y + veh.spec.c + 0.22,
        veh.pos.z + sinY * 0.36 + cosY * (veh.spec.cowl - 0.55)
      );

      const p = U.clamp(b.t / b.dur, 0, 1);
      if (p < 0.35) {
        const k = p / 0.35;
        hero.pos.lerpVectors(b.startPos, doorNow, k);
        hero.yaw = Math.atan2(seatPos.x - hero.pos.x, seatPos.z - hero.pos.z);
      } else {
        const k = (p - 0.35) / 0.65;
        hero.pos.lerpVectors(doorNow, seatPos, k);
        hero.pos.y -= Math.sin(k * Math.PI) * 0.14;
        const intoYaw = Math.atan2(seatPos.x - doorNow.x, seatPos.z - doorNow.z);
        hero.yaw = intoYaw + U.wrap(veh.yaw - intoYaw) * k;
      }

      if (hero.mesh) {
        hero.mesh.position.copy(hero.pos);
        hero.mesh.rotation.y = hero.yaw;
      }
      if (hero.rig) {
        hero.rig.animate(dt, { isPlayer: true, speed: p < 0.68 ? 2.6 : 0.4, sit: p > 0.58, t: this.elapsed });
      }

      if (b.t >= b.dur) {
        hero.setVisible(false);
        veh.doorTarget = 0;
        veh.doorTimer = 0;
        if (typeof Sound !== 'undefined') {
          if (veh.health < 25 && Sound.engineFail) Sound.engineFail();
          else if (Sound.engineStart) Sound.engineStart();
        }
        this.boarding = null;
      }
    },

    // ---- Locomotion & Vehicle Effects ----

    updateOnFoot(dt) {
      const hero = this.player;
      const forward = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
      const strafeLeft = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const wishDir = new THREE.Vector3();
      if (!hero.dead) {
        if (this.keys.w) wishDir.add(forward);
        if (this.keys.s) wishDir.sub(forward);
        if (this.keys.a) wishDir.add(strafeLeft);
        if (this.keys.d) wishDir.sub(strafeLeft);
        if (Pads.y) wishDir.addScaledVector(forward, Pads.y);
        if (Pads.x) wishDir.addScaledVector(strafeLeft, -Pads.x);
        if (typeof TouchControls !== 'undefined' && TouchControls.enabled) {
          if (TouchControls.moveY) wishDir.addScaledVector(forward, TouchControls.moveY);
          if (TouchControls.moveX) wishDir.addScaledVector(strafeLeft, -TouchControls.moveX);
        }
      }

      const prevSwim = this.player.swimming;
      const touchSprint = typeof TouchControls !== 'undefined' && TouchControls.enabled && !!TouchControls.sprint;
      const isSprinting = (this.autoSprint ? !this.keys.shift : !!this.keys.shift) || touchSprint;
      this.player.update(dt, wishDir, isSprinting, {
        aim: this.aiming,
        aimYaw: this.camYaw,
        aimPitch: -(this.camPitch - 0.12),
        cars: this.cars.concat(Police.cars),
        peds: [...this.peds, ...Police.cops]
      });

      if (this.player.swimming && !prevSwim) {
        Effects.splash(this.player.pos.clone().setY(-0.3), 16);
        Sound.splash();
      }

      // Fast passing traffic whoosh when walking near speeding cars
      if (typeof Sound !== 'undefined' && Sound.carPass) {
        for (const veh of this.cars) {
          if (Math.abs(veh.speed) < 11) continue;
          const dist = veh.pos.distanceTo(this.player.pos);
          if (dist < 11) {
            const bearing = Math.atan2(veh.pos.x - this.camera.position.x, veh.pos.z - this.camera.position.z) - this.camYaw;
            Sound.carPass(dist, -Math.sin(bearing));
            break;
          }
        }
      }
    },

    updateDriving(dt) {
      const tcOn = typeof TouchControls !== 'undefined' && TouchControls.enabled;
      const gasPressed = !!this.keys.w || (tcOn && !!TouchControls.gas);
      const brakePressed = !!this.keys.s || (tcOn && !!TouchControls.brake);
      const rawThrottle = gasPressed ? 1 : (brakePressed ? -1 : 0);
      if (this.boarding) {
        this.updateBoarding(dt, rawThrottle !== 0);
      }
      const lockDrive = !!(this.boarding && this.boarding.t < 0.15) || DriftNight.holds(this.currentCar);
      const kbSteer = this.keys.a ? -1 : (this.keys.d ? 1 : 0);
      const rawSteer = kbSteer !== 0 ? kbSteer : (Pads.x || (tcOn ? TouchControls.steer : 0));
      const controls = {
        throttle: lockDrive ? 0 : rawThrottle,
        steer: lockDrive ? 0 : rawSteer,
        handbrake: lockDrive || !!this.keys[' '] || (tcOn && !!TouchControls.drift),
        nitro: !lockDrive && (!!this.keys.shift || (typeof TouchControls !== 'undefined' && TouchControls.enabled && TouchControls.nitro))
      };
      const veh = this.currentCar;
      Fuel.drive(veh, controls, dt, this);
      const prevAirborne = veh.airborne;
      veh.drive(dt, controls);

      // Cyan twin-exhaust nitro plume
      if (veh.boosting && !veh.airborne) {
        if (typeof Sound !== 'undefined' && Sound.engineRev) Sound.engineRev();
        const sinY = Math.sin(veh.yaw);
        const cosY = Math.cos(veh.yaw);
        const rearLen = veh.spec.L * 0.52;
        for (const pipeOffset of [-0.55, 0.55]) {
          Effects.glow.emit(
            veh.pos.x - sinY * rearLen + cosY * pipeOffset,
            veh.pos.y + 0.34,
            veh.pos.z - cosY * rearLen - sinY * pipeOffset,
            -sinY * 8 + (Math.random() - 0.5),
            0.3,
            -cosY * 8 + (Math.random() - 0.5),
            0.16, 0.32, 0.08, 0.25, 0.85, 1.0, 0.95, 2
          );
        }
        PostFX.params.speedBlur = Math.max(PostFX.params.speedBlur, 0.48);
      }

      // Ramp launch slow-motion & airtime stunt bonus
      const targetScale = (veh.airborne && veh.vy > 3.5) ? 0.52 : 1.0;
      const scaleRate = (veh.airborne && veh.vy > 3.5) ? 8 : 10;
      this.timeScale += (targetScale - this.timeScale) * U.damp(scaleRate, dt);

      if (veh.airborne && !prevAirborne) this.airStart = this.elapsed;
      if (!veh.airborne && prevAirborne && this.airStart !== undefined) {
        const hangTime = this.elapsed - this.airStart;
        if (hangTime > 1.0) {
          const reward = Math.round(hangTime * 140) * 5;
          this.cash += reward;
          this.hud.banner('STUNT JUMP', `FROST STUNT BONUS · +$${reward}`, 'stunt', 2.8);
          Sound.sting('cash');
          if (typeof SideGigs !== 'undefined') SideGigs.complete('stunt_ramp', this);
        }
      }

      if (!this.boarding) this.player.pos.copy(veh.pos);
      if (veh.sunk && veh.pos.y < -1.2) {
        this.toggleCarForce();
        this.player.pos.x = veh.pos.x;
        this.hud.notify('Vehicle sunk!');
      }
    },

    updateCarEffects(deltaSec) {
      const anchorPos = this.focusPos();
      const rangeSq = 140 * 140;
      for (const veh of this.cars.concat(Police.cars)) {
        if (
          veh !== this.currentCar &&
          !veh.ai &&
          (veh.doorAngle > 0 || veh.doorTarget > 0 || veh.doorTimer > 0 ||
            veh.doorAngleR > 0 || veh.doorTargetR > 0 || veh.doorTimerR > 0)
        ) {
          veh.stepDoor(deltaSec);
        }
        if (U.dist2(veh.pos.x, veh.pos.z, anchorPos.x, anchorPos.z) > rangeSq) continue;
        const sinY = Math.sin(veh.yaw);
        const cosY = Math.cos(veh.yaw);
        const drifting = veh.slip > 0.16 && !veh.airborne && Math.abs(veh.speed) > 4;

        for (const wheelSide of [-1, 1]) {
          const ribbonKey = veh.mesh.id * 10 + wheelSide;
          const halfTrack = veh.halfW - 0.2;
          const rearAxle = veh.spec.wb * 0.5;
          const wx = veh.pos.x + cosY * wheelSide * halfTrack - sinY * rearAxle;
          const wz = veh.pos.z - sinY * wheelSide * halfTrack - cosY * rearAxle;
          if (drifting) {
            Effects.skid(ribbonKey, wx, wz, veh.yaw, 0.13, veh.slip * 2);
            if (Math.random() < veh.slip * 1.2) {
              Effects.tireSmoke(new THREE.Vector3(wx, veh.pos.y, wz), veh.slip);
            }
          } else {
            Effects.endSkid(ribbonKey);
          }
        }

        if (veh.health < 65 && !veh.sunk) {
          const hoodPos = new THREE.Vector3(
            veh.pos.x + sinY * (veh.halfL - 0.8),
            veh.pos.y + veh.spec.H + 0.1,
            veh.pos.z + cosY * (veh.halfL - 0.8)
          );
          const darkSmoke = veh.health < 38;
          const smokeChance = darkSmoke ? 0.48 : 0.28;
          if (Math.random() < smokeChance) Effects.engineSmoke(hoodPos, darkSmoke);
          if (veh.health < 18 && !veh.destroyed) {
            Effects.fire(hoodPos, 0.65);
            if (Effects.glow && Math.random() < 0.35) {
              Effects.glow.emit(
                hoodPos.x + (Math.random() - 0.5) * 0.5,
                hoodPos.y + 0.15,
                hoodPos.z + (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 3.5, 2.0 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5,
                0.35, 0.12, 0.03, 1.0, 0.58, 0.15, 0.95, 6
              );
            }
            veh.burnTimer = (veh.burnTimer || 0) + deltaSec;
            if (veh.burnTimer > 6) veh.damage(100);
          }
        }

        if (veh.burnt && Math.random() < 0.15) {
          Effects.engineSmoke(new THREE.Vector3(veh.pos.x, veh.pos.y + 1.2, veh.pos.z), true);
        }
        if (veh.sunk && Math.random() < 0.1) {
          Effects.splash(new THREE.Vector3(veh.pos.x, -0.3, veh.pos.z), 2);
        }
      }
    },

    updateHeadlight() {
      const veh = this.currentCar;
      const beamsLit = veh && Env.lights > 0.25 && !veh.destroyed;
      this.headlight.intensity = beamsLit ? 2.6 : 0;
      if (beamsLit) {
        const fwd = veh.forward;
        this.headlight.position.set(veh.pos.x + fwd.x * veh.halfL, veh.pos.y + 0.9, veh.pos.z + fwd.z * veh.halfL);
        this.headlight.target.position.set(veh.pos.x + fwd.x * 30, veh.pos.y - 1, veh.pos.z + fwd.z * 30);
      }
      if (VehicleKit.mats) {
        VehicleKit.mats.cone.opacity = Env.lights * (0.32 + Weather.rain * 0.43);
      }
    },

    streamPeds(deltaSec) {
      this._pedT = (this._pedT || 0) - deltaSec;
      if (this._pedT > 0) return;
      this._pedT = 0.4;
      const anchorPos = this.focusPos();
      for (const citizen of this.peds) {
        const dist = citizen.pos.distanceTo(anchorPos);
        if (dist > 150 || (citizen.dead && citizen.deadTime > 25 && dist > 40)) {
          for (let attempt = 0; attempt < 6; attempt++) {
            const spot = World.randomSidewalkPoint(Math.random, anchorPos);
            const span = Math.hypot(spot.x - anchorPos.x, spot.z - anchorPos.z);
            if (span > 45 && span < 130) {
              citizen.place(spot);
              break;
            }
          }
        }
      }
    },

    // ---- Camera Controller ----

    updateCamera(deltaSec) {
      const hero = this.player;
      const cam = this.camera;
      if (PhoneApps.snap) { PhoneApps.aim(cam, hero); return; }
      if (Garage.look) { Garage.aim(cam); return; }
      if (Penalty.playing) { Penalty.view(cam); return; }
      let pivot;
      let targetDist;
      let targetFov = 60;
      let shoulderOffset = 0;

      let holdingExitDoor = false;
      const cab = CabRide.riding || CabRide.state === 'paying' ? CabRide.cab : null;
      if (this.driving || cab) {
        this.exitingCar = null;
        const veh = cab || this.currentCar;
        const absSpeed = Math.abs(veh.speed);
        if ((this.elapsed - (this.lastMouse || -9)) > 0.9 && absSpeed > 2) {
          const chaseYaw = veh.speed >= -1 ? veh.yaw + veh.vlat * 0.02 : veh.yaw + Math.PI;
          this.camYaw += U.wrap(chaseYaw - this.camYaw) * U.damp(Math.min(5.5, absSpeed * 0.34), deltaSec);
          this.camPitch += (0.2 - this.camPitch) * U.damp(1.8, deltaSec);
        }
        pivot = new THREE.Vector3(veh.pos.x, veh.pos.y + veh.spec.roofY * 0.85, veh.pos.z);
        pivot.addScaledVector(veh.velocity(), 0.04);
        targetDist = (veh.spec.L * 1.25 + 1.8 + Math.min(absSpeed * 0.05, 2.6)) * (this.camFar ? 1.5 : 1);
        targetFov = 60 + Math.min(absSpeed * 0.28, 15);
      } else {
        const exitVeh = this.exitingCar;
        const doorStillOpen = !!(exitVeh && (
          exitVeh.doorAngle > 0.015 ||
          exitVeh.doorTarget > 0 ||
          (exitVeh.doorTimer || 0) > 0 ||
          (exitVeh.doorPivotL && exitVeh.doorPivotL.visible)
        ));
        if (doorStillOpen && !this.aiming) {
          holdingExitDoor = true;
          pivot = new THREE.Vector3(
            exitVeh.pos.x * 0.65 + hero.pos.x * 0.35,
            exitVeh.pos.y + exitVeh.spec.roofY * 0.85,
            exitVeh.pos.z * 0.65 + hero.pos.z * 0.35
          );
          targetDist = Math.max(this.exitHoldDist || 8.0, 8.0);
          shoulderOffset = 0;
          targetFov = 60;
        } else {
          if (exitVeh && !doorStillOpen) this.exitingCar = null;
          pivot = new THREE.Vector3(hero.pos.x, hero.pos.y + (hero.swimming ? 0.3 : 1.55), hero.pos.z);
          targetDist = this.aiming ? 1.9 : (this.camFar ? 6.5 : 4.2);
          shoulderOffset = this.aiming ? 0.62 : 0.35;
          targetFov = this.aiming ? 48 : 60 + (Math.hypot(hero.vel.x, hero.vel.z) > 6 ? 4 : 0);
        }
      }

      if (holdingExitDoor) {
        this.camDist = Math.max(this.camDist, targetDist);
      } else {
        const distRate = this.aiming ? 14 : 4;
        this.camDist += (targetDist - this.camDist) * U.damp(distRate, deltaSec);
      }
      cam.fov += (targetFov - cam.fov) * U.damp(5, deltaSec);
      cam.updateProjectionMatrix();

      const effPitch = this.camPitch - (this.camRecoil || 0);
      this.camRecoil = Math.max(0, (this.camRecoil || 0) - deltaSec * 0.3);

      const lookBack = !!(this.driving && this.keys.c);
      const viewYaw = lookBack ? (this.currentCar.yaw + Math.PI) : this.camYaw;
      const cosP = Math.cos(effPitch);
      const orbitVec = new THREE.Vector3(-Math.sin(viewYaw) * cosP, Math.sin(effPitch), -Math.cos(viewYaw) * cosP);
      const rightAxis = new THREE.Vector3(-Math.cos(viewYaw), 0, Math.sin(viewYaw));
      pivot.addScaledVector(rightAxis, shoulderOffset);

      let desiredPos = pivot.clone().addScaledVector(orbitVec, this.camDist);
      const wallFrac = World.segmentHit(pivot.x, pivot.y, pivot.z, desiredPos.x, desiredPos.y, desiredPos.z);
      if (wallFrac < 1) desiredPos = pivot.clone().lerp(desiredPos, Math.max(0.08, wallFrac - Math.max(0.06, 0.36 / this.camDist)));
      desiredPos.y = Math.max(desiredPos.y, World.groundAt(desiredPos.x, desiredPos.z) + 0.35, -0.1);
      cam.position.copy(desiredPos);

      const shakeAmt = Effects.shake;
      if (shakeAmt > 0) {
        cam.position.add(new THREE.Vector3(
          (Math.random() - 0.5) * shakeAmt * 0.5,
          (Math.random() - 0.5) * shakeAmt * 0.5,
          (Math.random() - 0.5) * shakeAmt * 0.5
        ));
      }

      const lookTarget = pivot.clone().addScaledVector(orbitVec, -12);

      // Cinematic low-angle side tracking shot during slow-mo stunt jumps
      const unscaledDt = deltaSec / Math.max(this.timeScale || 1, 0.05);
      const inStuntCam = !!(this.driving && this.currentCar && this.currentCar.airborne && this.timeScale < 0.78);
      if (inStuntCam && (this.stuntCamBlend || 0) < 0.05) {
        this.stuntCamSide = (this.currentCar.vlat || 0) >= 0 ? 1 : -1;
      }
      this.stuntCamBlend = (this.stuntCamBlend || 0) + ((inStuntCam ? 1 : 0) - (this.stuntCamBlend || 0)) * U.damp(inStuntCam ? 5.5 : 4.2, unscaledDt);
      if (this.driving && this.currentCar && this.stuntCamBlend > 0.005) {
        const veh = this.currentCar;
        const side = this.stuntCamSide || 1;
        const sinV = Math.sin(veh.yaw);
        const cosV = Math.cos(veh.yaw);
        const sx = veh.pos.x + cosV * side * 8.2 + sinV * 2.4;
        const sz = veh.pos.z - sinV * side * 8.2 + cosV * 2.4;
        const groundY = World.groundAt(sx, sz);
        const sy = Math.max(groundY + 0.85, veh.pos.y - 1.35);
        let stuntPos = new THREE.Vector3(sx, sy, sz);
        const stuntWall = World.segmentHit(pivot.x, pivot.y, pivot.z, stuntPos.x, stuntPos.y, stuntPos.z);
        if (stuntWall < 1) stuntPos = pivot.clone().lerp(stuntPos, Math.max(0.2, stuntWall - 0.06));
        stuntPos.y = Math.max(stuntPos.y, World.groundAt(stuntPos.x, stuntPos.z) + 0.45, -0.1);
        const stuntLook = new THREE.Vector3(veh.pos.x, veh.pos.y + veh.spec.roofY * 0.75, veh.pos.z);
        const s = this.stuntCamBlend;
        const smooth = s * s * (3 - 2 * s);
        cam.position.lerp(stuntPos, smooth);
        lookTarget.lerp(stuntLook, smooth);
      }

      if (hero.dead) {
        cam.position.y += this.deathT * 1.2;
        lookTarget.copy(hero.pos);
      }
      cam.lookAt(lookTarget);
    },

    // ---- Main Simulation Tick ----

    loop() {
      if (!this.running) { return; }
      const nextTick = () => this.loop();
      requestAnimationFrame(nextTick);
      if (FrameRate.skip()) return;
      const rawDt = this.clock.getDelta();
      const pausePanel = document.getElementById('fc-pause');
      if (this.paused) {
        if (pausePanel) pausePanel.hidden = false;
        return;
      }
      if (pausePanel) pausePanel.hidden = true;
      const stepDt = Math.min(rawDt, 0.05) * this.timeScale;
      Sharpness.watch(rawDt, this);
      this.update(stepDt);
      Env.streetProbe(this.focusPos(), this.scene, this.cars);
      this._renderFrame(this.elapsed);
    },

    update(deltaSec) {
      this.elapsed += deltaSec;
      const hero = this.player;
      const fx = PostFX.params;
      if (!this.paused) this.stats.time += deltaSec;
      if (typeof TouchControls !== 'undefined') TouchControls.update(this);

      // Letterbox cutscene: animate 3D cabin + camera & skip normal player/HUD tick
      if (typeof Cutscene !== 'undefined' && Cutscene.active) {
        Cutscene.update(deltaSec, this);
        const anchorPos = (Story.active && Story.active.focus) || this.focusPos();
        Weather.update(deltaSec);
        const viewVec = this._vd || (this._vd = new THREE.Vector3());
        Env.viewDir = this.camera.getWorldDirection(viewVec).setY(0).normalize();
        Env.update(deltaSec, anchorPos);
        Lighting.update();
        World.update(deltaSec, this.elapsed);
        Water.update(deltaSec, this.scene);
        Effects.update(deltaSec, this.camera);
        if (typeof Shops !== 'undefined') Shops.update(deltaSec, this);
        return;
      }

      if (hero.dead) {
        const unscaledScale = Math.max(this.timeScale, 0.01);
        this.deathT += deltaSec / unscaledScale;
        const slowMo = U.lerp(this.timeScale, 0.35, 0.05);
        this.timeScale = slowMo;
        fx.desaturate = Math.min(1, this.deathT * 0.6);
        fx.fade = U.clamp((this.deathT - 3.6) * 1.5, 0, 1);
        if (this.deathT > 4.4) { this.respawn(); }
      }

      CabRide.update(deltaSec);
      Speech.update(deltaSec);
      if (this.driving) this.updateDriving(deltaSec);
      else if (!Penalty.playing && !StreetLife.sitting && (!CabRide.cab || CabRide.state === 'coming' || CabRide.state === 'waiting')) this.updateOnFoot(deltaSec);
      if (!CabRide.riding && !Penalty.playing && !StreetLife.sitting) this.updateCombat(deltaSec);
      else this.aiming = false;

      // Lofi's House Prologue trigger: periodic soft phone ring + walk-in pink marker auto-start
      if (!this.prologueDone && typeof Shops !== 'undefined' && Shops.prologuePos && !this.driving && !hero.dead) {
        const pDist = Math.hypot(hero.pos.x - Shops.prologuePos.x, hero.pos.z - Shops.prologuePos.z);
        if (pDist < 9) {
          this._phoneRingT = (this._phoneRingT || 0) - deltaSec;
          if (this._phoneRingT <= 0) {
            this._phoneRingT = 3.8;
            if (typeof Cutscene !== 'undefined' && Cutscene.playSoftRing) Cutscene.playSoftRing();
          }
        }
        if (pDist < 1.45 && typeof Cutscene !== 'undefined' && Cutscene.playPrologue) {
          Cutscene.playPrologue(this);
          return;
        }
      }

      const trafficCtx = this.aiCtx();
      Traffic.update(deltaSec, trafficCtx);
      Signals.update(deltaSec);

      // Pairwise vehicle impacts within active bubble
      const fleet = this.cars.concat(Police.cars);
      const anchorPos = this.focusPos();
      const nearbyCars = fleet.filter((veh) => !veh.sunk && U.dist2(veh.pos.x, veh.pos.z, anchorPos.x, anchorPos.z) < 120 * 120);
      for (let i = 0; i < nearbyCars.length; i++) {
        for (let j = i + 1; j < nearbyCars.length; j++) {
          const carA = nearbyCars[i];
          const carB = nearbyCars[j];
          if (U.dist2(carA.pos.x, carA.pos.z, carB.pos.x, carB.pos.z) > 49) continue;
          if (carA.ai === 'traffic' && carB.ai === 'traffic') continue;
          const impactSpeed = collideCars(carA, carB);
          if (impactSpeed > 3) {
            for (const veh of [carA, carB]) {
              if (veh === this.currentCar || (veh === carA ? carB : carA) === this.currentCar) veh.lastHitByPlayer = true;
              Traffic.alarm(veh, (veh === carA ? carB : carA).pos, 'crash');
              veh.damage(impactSpeed * 1.2);
            }
            const rammedPatrol = (carA === this.currentCar && carB.isPolice) || (carB === this.currentCar && carA.isPolice);
            if (rammedPatrol && Police.wanted === 0) Police.add(1);
            this.onCrash(carA === this.currentCar ? carA : carB, impactSpeed);
          }
        }
      }

      // Run-over detection before pedestrian locomotion so fast cars hit before push-out
      const runOverFn = this.checkRunOver;
      runOverFn.call(this);
      const pCtx = this.pedCtx();
      for (const citizen of this.peds) citizen.update(deltaSec, pCtx);
      Penalty.update(deltaSec);
      StreetLife.update(deltaSec);
      RoadRage.update(deltaSec);
      Lesson.update(deltaSec);
      DriftNight.update(deltaSec);
      this.streamPeds(deltaSec);

      // Frost Patrol dispatch & pursuit
      const actorVel = this.driving ? this.currentCar.velocity() : hero.vel;
      Police.update(deltaSec, {
        focus: anchorPos,
        playerDriving: this.driving,
        playerDead: hero.dead,
        currentCar: this.currentCar,
        playerHostile: (this.elapsed - (this.lastShotAt || -99)) < 6,
        targetVel: actorVel,
        playerSpeed: Math.hypot(hero.vel.x, hero.vel.z),
        carSpeed: this.driving ? Math.abs(this.currentCar.speed) : 0,
        onHeliShoot: (origin, hits) => this.heliShoot(origin, hits),
        copCtx: {
          playerPos: anchorPos,
          wanted: Police.wanted,
          playerDriving: this.driving,
          playerSpeed: Math.hypot(actorVel.x, actorVel.z),
          onCopShoot: (officer, hits) => this.copShoot(officer, hits),
          carNear: () => false
        }
      });

      const protectedCars = new Set([this.heroCar, this.currentCar, this.trophyCar].filter(Boolean));
      Traffic.stream(deltaSec, anchorPos, protectedCars);
      Missions.update(deltaSec);
      if (typeof SideGigs !== 'undefined' && SideGigs.update) SideGigs.update(deltaSec, this);
      this._autosaveT -= deltaSec;
      if (this._autosaveT <= 0 && !hero.dead) this.autosave();
      this.updateCarEffects(deltaSec);

      Houses.update(deltaSec, this.camera.position);
      Garage.update(deltaSec);
      // Atmosphere, water, effects, camera & post-processing
      Weather.update(deltaSec);
      const viewVec = this._vd || (this._vd = new THREE.Vector3());
      Env.viewDir = this.camera.getWorldDirection(viewVec).setY(0).normalize();
      Env.update(deltaSec, anchorPos);
      Lighting.update();
      World.update(deltaSec, this.elapsed);
      Water.update(deltaSec, this.scene);
      Effects.update(deltaSec, this.camera);
      this.updateCamera(deltaSec);
      const beamUpdate = this.updateHeadlight;
      beamUpdate.call(this);

      const aimFocus = this.aiming && this.lastAim ? U.clamp(this.lastAim.t, 3, 120) : 0;
      fx.dof += ((aimFocus ? 0.85 : 0.5) - fx.dof) * U.damp(5, deltaSec);
      fx.dofFocus += ((aimFocus || 9) - fx.dofFocus) * U.damp(6, deltaSec);
      fx.dofRange += ((aimFocus ? 70 : 320) - fx.dofRange) * U.damp(5, deltaSec);
      fx.flash = Math.max(0, fx.flash - deltaSec * 1.2);
      const vehSpeed = this.driving ? Math.abs(this.currentCar.speed) : 0;
      fx.speedBlur = this.driving ? U.clamp((vehSpeed - 25) / 40, 0, 0.6) : 0;

      if (!hero.dead) {
        const lowHealthDesat = this.hp < 25 ? 0.55 : 0;
        fx.desaturate = U.lerp(fx.desaturate, lowHealthDesat, U.damp(2, deltaSec));
        if (this.hp < 100 && Police.wanted === 0) {
          this.hp = Math.min(100, this.hp + deltaSec * 0.6);
        }
      }

      // Dynamic audio & spatialized siren panning
      let closestSiren = 999;
      let sirenPan = 0;
      for (const cruiser of Police.cars) {
        if (!cruiser.sirenOn || cruiser.destroyed) continue;
        const dist = cruiser.pos.distanceTo(anchorPos);
        if (dist < closestSiren) {
          closestSiren = dist;
          const bearing = Math.atan2(cruiser.pos.x - this.camera.position.x, cruiser.pos.z - this.camera.position.z) - this.camYaw;
          sirenPan = -Math.sin(bearing);
        }
      }
      const veh = this.currentCar;
      Sound.update({
        driving: this.driving,
        isPoliceCar: !!(veh && veh.isPolice),
        dead: hero.dead,
        rpm: veh ? veh.rpm : 0,
        gear: veh ? veh.gear : 0,
        throttle: veh ? ((this.keys.w || (typeof TouchControls !== 'undefined' && TouchControls.enabled && TouchControls.gas)) ? 1 : 0) : 0,
        slip: veh ? veh.slip : 0,
        speed: veh ? Math.abs(veh.speed) : 0,
        shoreDist: Math.abs(anchorPos.x - World.shoreX),
        sirenDist: closestSiren,
        sirenPan,
        radioDuck: Police.wanted > 0 ? 0.3 : 0
      });

      // Shops, props, smartphone, HUD & context prompt
      if (typeof Shops !== 'undefined') Shops.update(deltaSec, this);
      if (typeof FrostProps !== 'undefined') FrostProps.update(deltaSec, this);
      if (typeof YetiPhone !== 'undefined') YetiPhone.update(deltaSec);

      const ui = this.hud;
      ui.zone(World.zoneName(anchorPos.x, anchorPos.z));
      ui.update(deltaSec);

      const promptNode = U.el('fc-interact');
      if (promptNode) {
        let promptHtml = '';
        let act = '';
        const nearbyShop = typeof Shops !== 'undefined' ? Shops.nearest(this) : null;
        if (typeof Shops !== 'undefined' && Shops.menuOpen) {
          promptHtml = '';
        } else if (CabRide.riding || CabRide.near()) {
          promptHtml = CabRide.prompt();
          act = 'enter';
        } else if (nearbyShop) {
          promptHtml = Shops.promptText(nearbyShop);
          act = 'interact';
        } else if (!this.driving && hero.canClimb && !hero.climb && !hero.dead) {
          promptHtml = U.key('jump', 'jump') + ' Climb Up';
          act = 'jump';
        } else if (!this.driving && !hero.dead) {
          const canBoard = fleet.some(
            (c) => !c.sunk && !c.burnt && U.dist2(c.pos.x, c.pos.z, hero.pos.x, hero.pos.z) < 36
          );
          const social = StreetLife.prompt();
          promptHtml = social;
          act = 'interact';
          if (canBoard && !StreetLife.sitting) {
            promptHtml = (social ? social + ' &nbsp; ' : '') + U.key('enter', 'enter') + ' Enter Car';
            if (!social) act = 'enter';
          }
        }
        if (promptNode._m !== promptHtml) {
          promptNode.innerHTML = promptHtml;
          promptNode._m = promptHtml;
          promptNode.dataset.act = act;
          promptNode.classList.toggle('is-visible', !!promptHtml);
        }
      }
    }
  };

  return engine;
})();

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('DOMContentLoaded', () => {
    if (typeof THREE === 'undefined') {
      const errNode = document.getElementById('fc-loaderr');
      if (errNode) errNode.textContent = 'Failed to load Three.js: check vendor/three.min.js.';
      return;
    }
    Game.init().catch((err) => {
      console.error(err);
      const errNode = document.getElementById('fc-loaderr');
      if (errNode) errNode.textContent = 'Launch failed: ' + err.message;
    });
  });
}
