// Frost City Multi-Touch Mobile Control Engine
// DOM-safe global `TouchControls` with floating virtual joystick, open-area touch
// camera look, translucent SVG action buttons, contextual Enter/Interact/Reload
// controls, and per-touch-ID multi-touch tracking.

const TouchControls = (() => {
  const JOY_RADIUS = 56;
  const JOY_DEADZONE = 0.08;
  const SPRINT_THRESHOLD = 0.82;
  const LOOK_SENS = 0.0042;
  const LOOK_SENS_AIM = 0.0024;
  const PITCH_MIN = -0.55;
  const PITCH_MAX = 1.15;
  const ENTER_DIST_SQ = 36; // 6m radius
  const JOY_ZONE = { width: 0.42, top: 0.36 }; // the stick only wakes in the lower left, clear of the prompt and the radar

  const ICONS = {
    fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    jump: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 14 12 8 18 14"/><line x1="12" y1="8" x2="12" y2="20"/><line x1="6" y1="4" x2="18" y2="4"/></svg>',
    aim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 5-3.2 8.8-7 10-3.8-1.2-7-5-7-10V6l7-3z"/><circle cx="12" cy="11" r="2.2"/></svg>',
    reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 9.2A8.8 8.8 0 1 0 20.6 14.6"/><polyline points="21.4 4.6 20.4 9.4 15.6 8.6"/><path d="M10 16.2v-4.6c0-1.7 1-2.9 2-3.9 1 1 2 2.2 2 3.9v4.6z" fill="currentColor" stroke-width="1.2"/></svg>',
    enter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16.5v-3.4c0-.9.6-1.6 1.4-1.8l1.9-.5 2.2-3.4c.4-.6 1-.9 1.7-.9h4.3c.6 0 1.2.3 1.6.8l2.6 3.4 1.4.4c.9.2 1.4 1 1.4 1.8v3.6h-1.6"/><path d="M9.6 16.5h5"/><path d="M4.4 16.5H3"/><circle cx="7" cy="16.8" r="2.1"/><circle cx="17.2" cy="16.8" r="2.1"/><path d="M12.2 6.8v4H7"/></svg>',
    interact: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8l-1.4-1.4a2 2 0 0 0-2.8 2.8L7 21h9a4 4 0 0 0 4-4v-6a2 2 0 0 0-4 0"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 5 8 12 15 19"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 5 16 12 9 19"/></svg>',
    gas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="8 3 16 3 18 21 6 21"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="8.5" y1="13.5" x2="15.5" y2="13.5"/><line x1="8" y1="18" x2="16" y2="18"/></svg>',
    brake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="10" rx="2"/><line x1="9" y1="10" x2="9" y2="14"/><line x1="12" y1="10" x2="12" y2="14"/><line x1="15" y1="10" x2="15" y2="14"/></svg>',
    drift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M4 20c2-1 4-1 6 0"/></svg>',
    exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    nitro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 5 13.5h6L10 22l9-12.5h-6.5L13 2z"/></svg>',
    horn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9 9 0 0 1 0 13.6"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="8" y1="5" x2="8" y2="19"/><line x1="16" y1="5" x2="16" y2="19"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5 9 4l6 2.500 6-2.500v13.500L15 20l-6-2.500L3 20z"/><path d="M9 4v13.500M15 6.500V20"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><line x1="10.6" y1="5.4" x2="13.4" y2="5.4"/><circle cx="12" cy="18.2" r="0.9" fill="currentColor" stroke="none"/></svg>'
  };

  function detectMobile() {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location ? window.location.search : '');
      if (params.get('mobile') === '1') return true;
      if (params.get('mobile') === '0') return false;
    } catch (_) {}
    try {
      const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
      if (/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua)) return true;
    } catch (_) {}
    try {
      // Primary pointer must be coarse with NO hover (excludes desktops, Mac trackpads & touchscreen laptops)
      if (window.matchMedia &&
          window.matchMedia('(pointer: coarse)').matches &&
          !window.matchMedia('(hover: hover)').matches) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function tryLockLandscape() {
    try {
      const orient = typeof screen !== 'undefined' ? screen.orientation : null;
      if (orient && typeof orient.lock === 'function') {
        const p = orient.lock('landscape');
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {
      // Silently ignore unsupported orientation lock
    }
  }

  function buildButton(id, label, extraClass) {
    const cls = extraClass ? `fc-tc-btn ${extraClass}` : 'fc-tc-btn';
    return `<button type="button" class="${cls}" data-tc="${id}" aria-label="${label}">${ICONS[id] || ''}</button>`;
  }

  function buildMarkup() {
    return `
      <div class="fc-tc-top">
        ${buildButton('pause', 'Pause', 'fc-tc-mini')}
        ${buildButton('phone', 'Phone', 'fc-tc-mini')}
        ${buildButton('map', 'Map', 'fc-tc-mini')}
      </div>
      <div class="fc-tc-joy" id="fc-tc-joy" aria-hidden="true">
        <div class="fc-tc-joy-ring"></div>
        <div class="fc-tc-joy-knob" id="fc-tc-joy-knob"></div>
      </div>
      <div class="fc-tc-onfoot">
        <div class="fc-tc-ctx">
          ${buildButton('enter', 'Enter Vehicle', 'fc-tc-sm fc-tc-hidden')}
          ${buildButton('interact', 'Interact', 'fc-tc-sm fc-tc-hidden')}
          ${buildButton('reload', 'Reload', 'fc-tc-sm fc-tc-hidden')}
        </div>
        <div class="fc-tc-cluster-right">
          ${buildButton('aim', 'Aim / Guard', 'fc-tc-md fc-tc-aim')}
          ${buildButton('jump', 'Jump', 'fc-tc-md fc-tc-jump')}
          ${buildButton('fire', 'Attack / Fire', 'fc-tc-lg fc-tc-fire')}
        </div>
      </div>
      <div class="fc-tc-driving">
        <div class="fc-tc-cluster-left">
          ${buildButton('left', 'Steer Left', 'fc-tc-lg fc-tc-steer')}
          ${buildButton('right', 'Steer Right', 'fc-tc-lg fc-tc-steer')}
        </div>
        <div class="fc-tc-cluster-right fc-tc-drive-right">
          <div class="fc-tc-drive-util">
            ${buildButton('cam', 'Camera View', 'fc-tc-sm')}
            ${buildButton('horn', 'Horn', 'fc-tc-sm')}
            ${buildButton('exit', 'Exit Vehicle', 'fc-tc-sm')}
          </div>
          <div class="fc-tc-drive-pedals">
            ${buildButton('nitro', 'Nitro', 'fc-tc-md fc-tc-nitro')}
            ${buildButton('drift', 'Drift / Handbrake', 'fc-tc-md fc-tc-drift')}
            ${buildButton('brake', 'Brake / Reverse', 'fc-tc-md fc-tc-brake')}
            ${buildButton('gas', 'Gas', 'fc-tc-lg fc-tc-gas')}
          </div>
        </div>
      </div>
    `;
  }

  function hasNearbyVehicle(game) {
    if (!game || !game.player || game.driving || game.player.dead) return false;
    const hx = game.player.pos.x;
    const hz = game.player.pos.z;
    const cars = game.cars || [];
    for (let i = 0; i < cars.length; i++) {
      const v = cars[i];
      if (!v || v.sunk || (v.destroyed && v.burnt)) continue;
      const dx = v.pos.x - hx;
      const dz = v.pos.z - hz;
      if (dx * dx + dz * dz < ENTER_DIST_SQ) return true;
    }
    if (typeof Police !== 'undefined' && Array.isArray(Police.cars)) {
      for (let i = 0; i < Police.cars.length; i++) {
        const v = Police.cars[i];
        if (!v || v.sunk || (v.destroyed && v.burnt)) continue;
        const dx = v.pos.x - hx;
        const dz = v.pos.z - hz;
        if (dx * dx + dz * dz < ENTER_DIST_SQ) return true;
      }
    }
    return false;
  }

  function hasNearbyShop(game) {
    if (typeof Shops === 'undefined') return false;
    if (Shops.near) return true;
    if (typeof Shops.nearest === 'function' && game) return !!Shops.nearest(game);
    return false;
  }

  function isOverlayBlocking(game) {
    if (!game || !game.running || game.paused) return true;
    if (typeof Cutscene !== 'undefined' && Cutscene.active) return true;
    if (typeof YetiPhone !== 'undefined' && (YetiPhone.open || PhoneApps.snap)) return true;
    if (typeof Shops !== 'undefined' && Shops.menuOpen) return true;
    if (typeof HUD !== 'undefined' && HUD.bigOpen) return true;
    return false;
  }

  const tc = {
    enabled: false,
    initialized: false,
    game: null,
    root: null,
    joyEl: null,
    knobEl: null,
    buttons: {},

    // True before init() too: graphics defaults are picked while the city is still loading
    isPhone: detectMobile,

    icon(id) {
      return ICONS[id] || '';
    },

    // Analog & digital outputs read by Game.updateOnFoot / Game.updateDriving
    moveX: 0,
    moveY: 0,
    sprint: false,
    steer: 0,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,

    // Active touch/pointer tracking (zero stuck keys across simultaneous fingers)
    _btnTouches: {},
    _joyId: null,
    _joyOriginX: 0,
    _joyOriginY: 0,
    _lookId: null,
    _lookX: 0,
    _lookY: 0,
    _lockedOnce: false,

    _syncButtonState(id) {
      const set = this._btnTouches[id];
      const active = !!(set && set.size > 0);
      const el = this.buttons[id];
      if (el) el.classList.toggle('is-active', active);
      return active;
    },

    _refreshHeldOutputs() {
      const leftOn = this._syncButtonState('left');
      const rightOn = this._syncButtonState('right');
      this.steer = (rightOn ? 1 : 0) - (leftOn ? 1 : 0);
      this.gas = this._syncButtonState('gas');
      this.brake = this._syncButtonState('brake');
      this.drift = this._syncButtonState('drift');
      this.nitro = this._syncButtonState('nitro');

      const g = this.game;
      if (g && g.mouse) {
        const fireOn = this._syncButtonState('fire');
        const aimOn = this._syncButtonState('aim');
        if (this._prevFire !== fireOn) {
          g.mouse.left = fireOn;
          this._prevFire = fireOn;
        }
        if (this._prevAim !== aimOn) {
          g.mouse.right = aimOn;
          this._prevAim = aimOn;
        }
      }
    },

    // Thumb lifted: stop walking and send the stick back to its corner
    _restJoystick() {
      this._joyId = null;
      this.moveX = 0;
      this.moveY = 0;
      this.sprint = false;
      if (this.joyEl) {
        this.joyEl.classList.remove('is-active');
        this.joyEl.style.left = this.joyEl.style.top = this.joyEl.style.bottom = '';
        TouchLayout.restStick();
      }
      if (this.knobEl) this.knobEl.style.transform = 'translate(0px, 0px)';
    },

    _clearAllInputs() {
      this._restJoystick();
      this._lookId = null;

      for (const id of Object.keys(this._btnTouches)) {
        this._btnTouches[id].clear();
      }
      this._refreshHeldOutputs();
    },

    _triggerInstant(id) {
      const g = this.game;
      if (!g) return;
      if (id === 'pause') {
        if (typeof g.setPaused === 'function') g.setPaused(!g.paused);
      } else if (id === 'phone') {
        if (typeof YetiPhone !== 'undefined' && typeof YetiPhone.toggle === 'function') {
          YetiPhone.toggle();
        }
      } else if (id === 'map') {
        if (g.hud) g.hud.toggleMap(true);
      } else if (id === 'jump') {
        if (g.player && !g.driving && !CabRide.riding && typeof g.player.jump === 'function') g.player.jump();
      } else if (id === 'reload') {
        if (typeof g.reload === 'function') g.reload();
      } else if (id === 'enter' || id === 'exit') {
        if (typeof g.toggleCar === 'function') g.toggleCar();
      } else if (id === 'interact') {
        if (CabRide.riding) CabRide.skip();
        else if (typeof Shops !== 'undefined' && typeof Shops.interact === 'function') {
          if (!Shops.interact(g)) StreetLife.use();
        }
      } else if (id === 'horn') {
        if (g.driving && g.currentCar) {
          if (typeof Sound !== 'undefined' && Sound.horn) Sound.horn();
          if (typeof g.scarePeds === 'function') g.scarePeds(g.currentCar.pos, 14, 4);
        }
      } else if (id === 'cam') {
        g.camFar = !g.camFar;
      }
    },

    _pressButton(id, touchKey) {
      if (!this._lockedOnce) {
        this._lockedOnce = true;
        tryLockLandscape();
      }
      let set = this._btnTouches[id];
      if (!set) {
        set = new Set();
        this._btnTouches[id] = set;
      }
      const wasEmpty = set.size === 0;
      set.add(touchKey);
      this._refreshHeldOutputs();
      if (wasEmpty) {
        if (id === 'pause' || id === 'phone' || id === 'map' || id === 'jump' || id === 'reload' ||
            id === 'enter' || id === 'exit' || id === 'interact' || id === 'horn' || id === 'cam') {
          this._triggerInstant(id);
        }
      }
    },

    _releaseButton(id, touchKey) {
      const set = this._btnTouches[id];
      if (!set) return;
      set.delete(touchKey);
      this._refreshHeldOutputs();
    },

    _releaseTouchKeyFromAllButtons(touchKey) {
      let changed = false;
      for (const id of Object.keys(this._btnTouches)) {
        if (this._btnTouches[id].delete(touchKey)) changed = true;
      }
      if (changed) this._refreshHeldOutputs();
    },

    _updateJoystick(clientX, clientY) {
      const rawDx = clientX - this._joyOriginX;
      const rawDy = clientY - this._joyOriginY;
      const dist = Math.hypot(rawDx, rawDy);
      const clamped = Math.min(dist, JOY_RADIUS);
      const angle = dist > 0 ? Math.atan2(rawDy, rawDx) : 0;
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;

      if (this.knobEl) {
        this.knobEl.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
      }

      const norm = clamped / JOY_RADIUS;
      if (norm < JOY_DEADZONE) {
        this.moveX = 0;
        this.moveY = 0;
        this.sprint = false;
      } else {
        this.moveX = kx / JOY_RADIUS;
        this.moveY = -ky / JOY_RADIUS;
        this.sprint = norm >= SPRINT_THRESHOLD;
      }
    },

    _bindSurfaceListeners() {
      const isInteractiveTarget = (node) => {
        if (!node || typeof node.closest !== 'function') return false;
        return !!node.closest('.fc-tc-btn, #fc-interact, #fc-radar-frame, #fc-weapon, #fc-radio, #fc-phone, #fc-phone-shade, #fc-pause, #fc-start, #shop-menu, .fc-modal, #fc-mapwrap, #fc-lesson');
      };

      const onTouchStart = (evt) => {
        if (!this.enabled || !this.game) return;
        if (!this._lockedOnce) {
          this._lockedOnce = true;
          tryLockLandscape();
        }
        if (isOverlayBlocking(this.game)) return;

        for (let i = 0; i < evt.changedTouches.length; i++) {
          const t = evt.changedTouches[i];
          if (isInteractiveTarget(t.target)) continue;

          if (!this.game.driving && !CabRide.riding && TouchLayout.inStickZone(t.clientX, t.clientY, JOY_ZONE) && this._joyId === null) {
            this._joyId = t.identifier;
            this._joyOriginX = t.clientX;
            this._joyOriginY = t.clientY;
            if (this.joyEl) {
              this.joyEl.style.left = `${t.clientX}px`;
              this.joyEl.style.top = `${t.clientY}px`;
              this.joyEl.style.bottom = 'auto';
              this.joyEl.classList.add('is-active');
            }
            if (this.knobEl) this.knobEl.style.transform = 'translate(0px, 0px)';
            this.moveX = 0;
            this.moveY = 0;
            this.sprint = false;
          } else if (this._lookId === null) {
            this._lookId = t.identifier;
            this._lookX = t.clientX;
            this._lookY = t.clientY;
          }
        }
      };

      const onTouchMove = (evt) => {
        if (!this.enabled || !this.game) return;
        let used = false;
        for (let i = 0; i < evt.changedTouches.length; i++) {
          const t = evt.changedTouches[i];
          if (t.identifier === this._joyId) {
            this._updateJoystick(t.clientX, t.clientY);
            used = true;
          } else if (t.identifier === this._lookId) {
            const dx = t.clientX - this._lookX;
            const dy = t.clientY - this._lookY;
            this._lookX = t.clientX;
            this._lookY = t.clientY;
            const sens = this.game.aiming ? LOOK_SENS_AIM : LOOK_SENS;
            this.game.camYaw -= dx * sens;
            const nextPitch = this.game.camPitch + dy * sens;
            this.game.camPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, nextPitch));
            this.game.lastMouse = this.game.elapsed;
            used = true;
          }
        }
        if (used && evt.cancelable) evt.preventDefault();
      };

      const onTouchEnd = (evt) => {
        if (!this.enabled) return;
        for (let i = 0; i < evt.changedTouches.length; i++) {
          const t = evt.changedTouches[i];
          if (t.identifier === this._joyId) {
            this._restJoystick();
          }
          if (t.identifier === this._lookId) {
            this._lookId = null;
          }
          this._releaseTouchKeyFromAllButtons(`t:${t.identifier}`);
        }
      };

      document.addEventListener('touchstart', onTouchStart, { passive: true });
      document.addEventListener('touchmove', onTouchMove, { passive: false });
      document.addEventListener('touchend', onTouchEnd, { passive: true });
      document.addEventListener('touchcancel', onTouchEnd, { passive: true });
      window.addEventListener('blur', () => this._clearAllInputs());
    },

    _bindButtonListeners() {
      const btnNodes = this.root.querySelectorAll('[data-tc]');
      btnNodes.forEach((btn) => {
        const id = btn.dataset.tc;
        this.buttons[id] = btn;
        this._btnTouches[id] = new Set();

        btn.addEventListener('touchstart', (evt) => {
          evt.preventDefault();
          evt.stopPropagation();
          for (let i = 0; i < evt.changedTouches.length; i++) {
            this._pressButton(id, `t:${evt.changedTouches[i].identifier}`);
          }
        }, { passive: false });

        btn.addEventListener('touchend', (evt) => {
          evt.preventDefault();
          evt.stopPropagation();
          for (let i = 0; i < evt.changedTouches.length; i++) {
            this._releaseButton(id, `t:${evt.changedTouches[i].identifier}`);
          }
        }, { passive: false });

        btn.addEventListener('touchcancel', (evt) => {
          for (let i = 0; i < evt.changedTouches.length; i++) {
            this._releaseButton(id, `t:${evt.changedTouches[i].identifier}`);
          }
        }, { passive: true });

        // Pointer/mouse fallback so desktop ?mobile=1 testing works with mouse clicks too
        btn.addEventListener('pointerdown', (evt) => {
          if (evt.pointerType === 'touch') return;
          evt.preventDefault();
          evt.stopPropagation();
          this._pressButton(id, `p:${evt.pointerId}`);
        });
        btn.addEventListener('pointerup', (evt) => {
          if (evt.pointerType === 'touch') return;
          this._releaseButton(id, `p:${evt.pointerId}`);
        });
        btn.addEventListener('pointercancel', (evt) => {
          if (evt.pointerType === 'touch') return;
          this._releaseButton(id, `p:${evt.pointerId}`);
        });
        btn.addEventListener('pointerleave', (evt) => {
          if (evt.pointerType === 'touch') return;
          this._releaseButton(id, `p:${evt.pointerId}`);
        });
      });
    },

    // The prompt in the middle ("Enter Car", "Cold Steel: ...") is a button too.
    _bindPrompt() {
      const prompt = document.getElementById('fc-interact');
      if (!prompt) return;
      const press = (evt) => {
        if (!prompt.dataset.act || isOverlayBlocking(this.game)) return;
        evt.preventDefault();
        evt.stopPropagation();
        this._triggerInstant(prompt.dataset.act);
      };
      prompt.addEventListener('touchstart', press, { passive: false });
      prompt.addEventListener('pointerdown', (evt) => { if (evt.pointerType !== 'touch') press(evt); });
    },

    init(game) {
      this.game = game || this.game;
      if (typeof document === 'undefined' || !document.body) return;
      if (this.initialized) return;

      this.enabled = detectMobile();
      if (!this.enabled) {
        this.initialized = true;
        return;
      }

      document.body.classList.add('is-mobile');
      document.querySelectorAll('[data-fc-touch]').forEach((node) => { node.innerHTML = node.dataset.fcTouch; });
      let root = document.getElementById('fc-touch');
      if (!root) {
        root = document.createElement('div');
        root.id = 'fc-touch';
        root.innerHTML = buildMarkup();
        document.body.appendChild(root);
      }

      this.root = root;
      this.joyEl = document.getElementById('fc-tc-joy');
      this.knobEl = document.getElementById('fc-tc-joy-knob');
      this._bindButtonListeners();
      this._bindSurfaceListeners();
      this._bindPrompt();
      this.initialized = true;
      this.update(this.game);
    },

    update(game) {
      const g = game || this.game;
      if (!this.enabled || !this.root || !g || TouchLayout.editing) return;

      const blocked = isOverlayBlocking(g);
      this.root.classList.toggle('is-hidden', blocked);
      if (blocked) {
        if (this._joyId !== null || this._lookId !== null || this.gas || this.brake || this.drift || this.nitro || this.steer !== 0 || this._prevFire || this._prevAim) {
          this._clearAllInputs();
        }
        return;
      }

      const driving = !!g.driving;
      this.root.classList.toggle('is-driving', driving);
      this.root.classList.toggle('is-onfoot', !driving);

      if (driving && this._joyId !== null) {
        this._restJoystick();
      }

      this.root.classList.toggle('is-rider', CabRide.riding);
      if (!driving) {
        const showEnter = CabRide.riding || CabRide.near() || hasNearbyVehicle(g);
        const showInteract = CabRide.riding || hasNearbyShop(g) || !!StreetLife.prompt();
        const showReload = !!(g.player && g.player.weapon && g.player.weapon !== 'fist');
        if (this.buttons.enter) this.buttons.enter.classList.toggle('fc-tc-hidden', !showEnter);
        if (this.buttons.interact) this.buttons.interact.classList.toggle('fc-tc-hidden', !showInteract);
        if (this.buttons.reload) this.buttons.reload.classList.toggle('fc-tc-hidden', !showReload);
      }
    }
  };

  return tc;
})();
