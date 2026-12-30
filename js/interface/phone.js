// Frost City Yeti OS Smartphone & Ice Cab Dispatch
// Press [P] during gameplay to open: Calls & Contacts, Frost City SMS,
// YetiRide vehicle delivery, CryoDrop supplies, Ice Cab fares, and Frost Stats.

const YetiPhone = {
  open: false,
  fare: null,
  screen: 'home',
  callsTab: 'recents',
  activeThreadId: null,
  _dialTimer: null,
  _bannerTimer: null,
  _syncAccum: 0,

  contacts: [
    { id: 'les', name: 'Les-Yeti', initials: 'LY', color: '#22c55e', role: 'Wipe Frost Patrol Heat', price: '$350', action: 'fixer' },
    { id: 'armory', name: 'Armory Drop', initials: 'AD', color: '#f59e0b', role: 'Full Ammo Crate', price: '$100', action: 'ammo' },
    { id: 'cryomed', name: 'Cryo Med', initials: 'CM', color: '#38bdf8', role: 'Cryo Armor (+100%)', price: '$250', action: 'armor' },
    { id: 'icecab', name: 'Ice Cab Dispatch', initials: 'IC', color: '#eab308', role: 'Start Ice Cab Fare', price: 'JOB', action: 'taxi' },
    { id: 'valet', name: 'Valet Garage', initials: 'VG', color: '#06b6d4', role: 'Deliver Glacier GT', price: '$400', action: 'car:sport' }
  ],

  recents: [
    { name: 'Les-Yeti (Fixer)', sub: 'Incoming · Heat Scrub Line', dir: 'in', time: '17:42', contactId: 'les' },
    { name: "Marco's Slice", sub: 'Missed · Hot Pies Ready', dir: 'missed', time: '16:50', contactId: null },
    { name: 'Frost Customs', sub: 'Outgoing · Spray n Drive', dir: 'out', time: '15:18', contactId: 'valet' },
    { name: 'Ice Cab Dispatch', sub: 'Incoming · Night Fare Bonus', dir: 'in', time: '14:05', contactId: 'icecab' }
  ],

  threads: [
    {
      id: 'les',
      sender: 'Les-Yeti',
      initials: 'LY',
      color: '#22c55e',
      time: '17:45',
      unread: true,
      messages: [
        { from: 'in', text: 'Yo Lofi, Frost Patrol upgraded their plate scanners near Glacier Plaza.', time: '17:43' },
        { from: 'in', text: 'Ring me from Contacts anytime you draw heat. $350 and you vanish off radar.', time: '17:45' }
      ]
    },
    {
      id: 'marco',
      sender: 'Marco',
      initials: 'MS',
      color: '#f97316',
      time: '16:52',
      unread: true,
      messages: [
        { from: 'in', text: 'Fresh wood-fired slices just came out of the oven at Slice & Steam!', time: '16:50' },
        { from: 'out', text: 'Save me a double pepperoni, cruising through in a minute.', time: '16:51' },
        { from: 'in', text: 'Got a warm box behind the counter. Patches you right up after a brawl.', time: '16:52' }
      ]
    },
    {
      id: 'armory',
      sender: 'Cold Steel Armory',
      initials: 'CS',
      color: '#ef4444',
      time: '15:30',
      unread: true,
      messages: [
        { from: 'in', text: 'CryoDrop drones are online citywide. Order Kevlar or Ammo Crates straight from your Yeti Phone.', time: '15:30' }
      ]
    },
    {
      id: 'patrol',
      sender: 'Frost Patrol Alert',
      initials: 'FP',
      color: '#3b82f6',
      time: '12:00',
      unread: false,
      messages: [
        { from: 'in', text: 'MUNICIPAL ADVISORY: Heavy snow drift reported along Harbor Blvd. Drive with caution.', time: '12:00' }
      ]
    }
  ],

  init(game) {
    this.game = game;
    const panel = U.el('fc-phone');
    if (!panel) return;

    panel.style.touchAction = 'manipulation';
    panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    panel.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    panel.addEventListener('click', (e) => e.stopPropagation());

    panel.querySelectorAll('[data-fc-app]').forEach((btn) => {
      btn.style.touchAction = 'manipulation';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.run(btn.dataset.fcApp);
      });
    });

    panel.querySelectorAll('[data-fc-nav]').forEach((btn) => {
      btn.style.touchAction = 'manipulation';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn.id === 'fc-msg-back' && this.activeThreadId) {
          this.closeThread();
          return;
        }
        this.navigate(btn.dataset.fcNav);
      });
    });

    panel.querySelectorAll('[data-calls-tab]').forEach((btn) => {
      btn.style.touchAction = 'manipulation';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setCallsTab(btn.dataset.callsTab);
      });
    });

    const closeBtn = U.el('fc-phone-close');
    if (closeBtn) {
      closeBtn.style.touchAction = 'manipulation';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggle(false);
      });
    }

    const homeBar = U.el('fc-phone-homebar');
    if (homeBar) {
      homeBar.style.touchAction = 'manipulation';
      homeBar.addEventListener('click', (e) => {
        e.stopPropagation();
        this.navigate('home');
      });
    }

    PhoneApps.build();
    this.renderRecents();
    this.renderContacts();
    this.renderMessages();
    this.updateUnreadBadge();
    this.syncLiveUI();
  },

  _nowStamp() {
    if (typeof Env !== 'undefined' && typeof U !== 'undefined' && U.fmtTime) {
      return U.fmtTime(Env.hours);
    }
    return '18:00';
  },

  _weatherName() {
    if (typeof Weather !== 'undefined' && Weather.names) {
      return Weather.names[Weather.mode] || 'Snowfall';
    }
    return 'Snowfall';
  },

  _districtName() {
    const g = this.game;
    if (g && typeof World !== 'undefined' && World.zoneName && g.focusPos) {
      const p = g.focusPos();
      return World.zoneName(p.x, p.z) || 'Frost City';
    }
    return 'Frost City';
  },

  refreshBalance() {
    const cash = this.game ? '$' + Math.round(this.game.cash).toLocaleString() : '$0';
    const balanceEl = U.el('fc-phone-cash');
    if (balanceEl) balanceEl.textContent = cash;
    const statCash = U.el('fc-stat-cash');
    if (statCash) statCash.textContent = cash;
  },

  navigate(screenName) {
    const panel = U.el('fc-phone');
    if (!panel) return;
    this.screen = screenName || 'home';
    if (this.screen !== 'messages') this.activeThreadId = null;
    panel.querySelectorAll('.fc-phone-view').forEach((view) => {
      view.dataset.active = String(view.dataset.screen === this.screen);
    });
    if (this.screen === 'messages') this.closeThread();
    this.syncLiveUI();
  },

  setCallsTab(tab) {
    const panel = U.el('fc-phone');
    if (!panel) return;
    this.callsTab = tab === 'contacts' ? 'contacts' : 'recents';
    panel.querySelectorAll('[data-calls-tab]').forEach((btn) => {
      btn.dataset.active = String(btn.dataset.callsTab === this.callsTab);
    });
    const recentsPane = U.el('fc-call-recents');
    const contactsPane = U.el('fc-call-contacts');
    if (recentsPane) recentsPane.dataset.active = String(this.callsTab === 'recents');
    if (contactsPane) contactsPane.dataset.active = String(this.callsTab === 'contacts');
  },

  renderRecents() {
    const container = U.el('fc-call-recents');
    if (!container) return;
    container.innerHTML = '';
    for (const entry of this.recents) {
      const row = document.createElement('div');
      row.className = 'fc-call-row';

      const dirEl = document.createElement('span');
      dirEl.className = 'fc-call-dir ' + (entry.dir === 'out' ? 'is-out' : entry.dir === 'missed' ? 'is-missed' : 'is-in');
      dirEl.textContent = entry.dir === 'out' ? 'Out' : entry.dir === 'missed' ? 'Missed' : 'In';

      const meta = document.createElement('div');
      meta.className = 'fc-call-meta';
      const nameEl = document.createElement('div');
      nameEl.className = 'fc-call-name' + (entry.dir === 'missed' ? ' is-missed' : '');
      nameEl.textContent = entry.name;
      const subEl = document.createElement('div');
      subEl.className = 'fc-call-sub';
      subEl.textContent = entry.sub;
      meta.appendChild(nameEl);
      meta.appendChild(subEl);

      const timeEl = document.createElement('span');
      timeEl.className = 'fc-call-time';
      timeEl.textContent = entry.time;

      row.appendChild(dirEl);
      row.appendChild(meta);
      row.appendChild(timeEl);

      if (entry.contactId) {
        row.style.cursor = 'pointer';
        row.title = 'Tap to redial ' + entry.name;
        row.addEventListener('click', () => this.dialContact(entry.contactId));
      }
      container.appendChild(row);
    }
  },

  renderContacts() {
    const container = U.el('fc-call-contacts');
    if (!container) return;
    container.innerHTML = '';
    for (const contact of this.contacts) {
      const row = document.createElement('div');
      row.className = 'fc-call-row';

      const avatar = document.createElement('span');
      avatar.innerHTML = PhoneApps.face(contact.id, contact.initials);

      const meta = document.createElement('div');
      meta.className = 'fc-call-meta';
      const nameEl = document.createElement('div');
      nameEl.className = 'fc-call-name';
      nameEl.textContent = contact.name;
      const subEl = document.createElement('div');
      subEl.className = 'fc-call-sub';
      subEl.textContent = `${contact.role} · ${contact.price}`;
      meta.appendChild(nameEl);
      meta.appendChild(subEl);

      const callBtn = document.createElement('button');
      callBtn.type = 'button';
      callBtn.className = 'fc-call-btn';
      callBtn.textContent = 'Call';
      callBtn.addEventListener('click', () => this.dialContact(contact.id));

      row.appendChild(avatar);
      row.appendChild(meta);
      row.appendChild(callBtn);
      container.appendChild(row);
    }
  },

  showDialerBanner(text, durationMs) {
    const banner = U.el('fc-phone-dialer');
    const label = U.el('fc-phone-dialer-text');
    if (!banner || !label) return;
    if (this._bannerTimer) clearTimeout(this._bannerTimer);
    label.textContent = text;
    banner.hidden = false;
    if (durationMs > 0) {
      this._bannerTimer = setTimeout(() => {
        banner.hidden = true;
        this._bannerTimer = null;
      }, durationMs);
    }
  },

  dialContact(contactId) {
    const contact = this.contacts.find((c) => c.id === contactId);
    if (!contact) return;

    if (this._dialTimer) {
      clearTimeout(this._dialTimer);
      this._dialTimer = null;
    }

    this.recents.unshift({
      name: contact.name,
      sub: `Outgoing · ${contact.role}`,
      dir: 'out',
      time: this._nowStamp(),
      contactId: contact.id
    });
    if (this.recents.length > 20) this.recents.pop();
    this.renderRecents();

    this.showDialerBanner(`Dialing ${contact.name}...`, 0);
    if (typeof Sound !== 'undefined' && Sound.sting) Sound.sting('pickup');

    this._dialTimer = setTimeout(() => {
      this._dialTimer = null;
      this.showDialerBanner(`Connected · ${contact.name}`, 1600);
      this.run(contact.action);
    }, 520);
  },

  updateUnreadBadge() {
    const unreadCount = this.threads.reduce((sum, t) => sum + (t.unread ? 1 : 0), 0);
    for (const id of ['fc-msg-badge', 'fc-dock-msg-badge']) {
      const el = U.el(id);
      if (!el) continue;
      el.hidden = unreadCount === 0;
      el.textContent = String(unreadCount);
    }
  },

  renderMessages() {
    const inbox = U.el('fc-msg-inbox');
    if (!inbox) return;
    inbox.innerHTML = '';
    for (const thread of this.threads) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fc-msg-item';

      const dot = document.createElement('span');
      dot.className = 'fc-msg-dot' + (thread.unread ? '' : ' is-read');

      const avatar = document.createElement('span');
      avatar.innerHTML = PhoneApps.face(thread.id, thread.initials);

      const body = document.createElement('div');
      body.className = 'fc-msg-body';

      const top = document.createElement('div');
      top.className = 'fc-msg-top';
      const sender = document.createElement('span');
      sender.className = 'fc-msg-sender';
      sender.textContent = thread.sender;
      const time = document.createElement('span');
      time.className = 'fc-call-time';
      time.textContent = thread.time;
      top.appendChild(sender);
      top.appendChild(time);

      const preview = document.createElement('div');
      preview.className = 'fc-msg-preview';
      const last = thread.messages[thread.messages.length - 1];
      preview.textContent = last ? last.text : '';

      body.appendChild(top);
      body.appendChild(preview);

      btn.appendChild(dot);
      btn.appendChild(avatar);
      btn.appendChild(body);
      btn.addEventListener('click', () => this.openThread(thread.id));
      inbox.appendChild(btn);
    }
  },

  openThread(threadId) {
    const thread = this.threads.find((t) => t.id === threadId);
    const inbox = U.el('fc-msg-inbox');
    const view = U.el('fc-msg-thread');
    const title = U.el('fc-msg-title');
    const backBtn = U.el('fc-msg-back');
    if (!thread || !inbox || !view) return;

    this.activeThreadId = thread.id;
    if (thread.unread) {
      thread.unread = false;
      this.updateUnreadBadge();
      this.renderMessages();
    }

    if (title) title.textContent = thread.sender;
    if (backBtn) backBtn.textContent = '‹ Messages';

    view.innerHTML = '';
    for (const msg of thread.messages) {
      const bubble = document.createElement('div');
      bubble.className = 'fc-bubble ' + (msg.from === 'out' ? 'is-out' : 'is-in');
      bubble.textContent = msg.text;
      const stamp = document.createElement('span');
      stamp.className = 'fc-bubble-time';
      stamp.textContent = msg.time;
      bubble.appendChild(stamp);
      view.appendChild(bubble);
    }

    inbox.hidden = true;
    view.hidden = false;
    view.scrollTop = view.scrollHeight;
  },

  closeThread() {
    const inbox = U.el('fc-msg-inbox');
    const view = U.el('fc-msg-thread');
    const title = U.el('fc-msg-title');
    const backBtn = U.el('fc-msg-back');
    this.activeThreadId = null;
    if (inbox) inbox.hidden = false;
    if (view) view.hidden = true;
    if (title) title.textContent = 'Messages';
    if (backBtn) backBtn.textContent = '‹ Home';
  },

  syncLiveUI() {
    const nowStr = this._nowStamp();
    const statusClock = U.el('fc-phone-time');
    if (statusClock) statusClock.textContent = nowStr;
    const homeClock = U.el('fc-phone-home-time');
    if (homeClock) homeClock.textContent = nowStr;

    const district = this._districtName();
    const weather = this._weatherName();
    const homeMeta = U.el('fc-phone-home-meta');
    if (homeMeta) homeMeta.textContent = `${district.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}, ${weather.toLowerCase()}`;

    this.refreshBalance();
    PhoneApps.live();

    if (this.screen === 'stats' && this.game) {
      const hero = this.game.player;
      const hp = hero ? Math.max(0, Math.min(100, Math.round(this.game.hp))) : 100;
      const armor = hero ? Math.max(0, Math.min(100, Math.round(hero.armor || 0))) : 0;
      const wanted = typeof Police !== 'undefined' ? (Police.wanted || 0) : 0;

      const dEl = U.el('fc-stat-district');
      const wEl = U.el('fc-stat-weather');
      const hpEl = U.el('fc-stat-hp');
      const hpBar = U.el('fc-stat-hp-bar');
      const arEl = U.el('fc-stat-armor');
      const arBar = U.el('fc-stat-armor-bar');
      const wtEl = U.el('fc-stat-wanted');
      const starsEl = U.el('fc-stat-stars');

      if (dEl) dEl.textContent = district;
      if (wEl) wEl.textContent = weather;
      if (hpEl) hpEl.textContent = `${hp}%`;
      if (hpBar) hpBar.style.width = `${hp}%`;
      if (arEl) arEl.textContent = `${armor}%`;
      if (arBar) arBar.style.width = `${armor}%`;
      if (wtEl) wtEl.textContent = `${wanted} / 5`;
      if (starsEl) {
        let html = '';
        for (let i = 1; i <= 5; i++) {
          html += `<span class="${i <= wanted ? 'is-lit' : ''}">★</span>`;
        }
        starsEl.innerHTML = html;
      }
    }

    if (this.screen === 'cab') {
      const statusBox = U.el('fc-cab-status');
      const launchBtn = U.el('fc-cab-launch');
      const cancelBtn = U.el('fc-cab-cancel');
      if (launchBtn) launchBtn.hidden = !!this.fare;
      if (cancelBtn) cancelBtn.hidden = !this.fare;
      if (statusBox) {
        if (this.fare) {
          const isPickup = this.fare.stage === 'pickup';
          const target = isPickup ? this.fare.pickup : this.fare.dropoff;
          const actor = this.game && this.game.focusPos ? this.game.focusPos() : null;
          const dist = actor ? Math.round(Math.hypot(actor.x - target.x, actor.z - target.z)) : 0;
          statusBox.innerHTML =
            `<div class="fc-stat-row"><span>Stage</span><b class="fc-txt-amber">${isPickup ? 'Pick Up Passenger' : 'Drop Off Fare'}</b></div>` +
            `<div class="fc-stat-row"><span>${isPickup ? 'Pickup' : 'Dropoff'}</span><b>${target.zone} (${dist}m)</b></div>` +
            (isPickup
              ? `<div class="fc-stat-row"><span>Destination</span><b>${this.fare.dropoff.zone}</b></div>`
              : `<div class="fc-stat-row"><span>Time Left</span><b>${Math.max(0, Math.ceil(this.fare.time))}s</b></div>`) +
            `<div class="fc-stat-row"><span>Base Fare</span><b class="fc-txt-green">+$${this.fare.reward}</b></div>`;
        } else {
          statusBox.innerHTML =
            '<div class="fc-stat-row"><span>Status</span><b>Standby</b></div>' +
            '<div class="fc-stat-row"><span>Next Fare</span><b>Ready to dispatch</b></div>';
        }
      }
    }
  },

  toggle(force, quiet = false) {
    const { game: g } = this;
    if (!g || !g.running) return;
    if (g.paused && !this.open) return;
    const isTouch = typeof TouchControls !== 'undefined' && !!TouchControls.enabled;
    this.open = force !== undefined ? force : !this.open;
    const panel = U.el('fc-phone');
    if (panel) panel.hidden = !this.open;
    if (PhoneApps.shade) PhoneApps.shade.hidden = !(this.open && isTouch);
    if (document.body) document.body.classList.toggle('is-phoning', this.open);
    if (this.open) this.navigate('home');
    if (this.open) {
      if (!isTouch && typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
      this.syncLiveUI();
    } else {
      if (this._dialTimer) {
        clearTimeout(this._dialTimer);
        this._dialTimer = null;
      }
      const dialer = U.el('fc-phone-dialer');
      if (dialer) dialer.hidden = true;
      if (!isTouch && !quiet && g.renderer && g.renderer.domElement && typeof g.renderer.domElement.requestPointerLock === 'function') {
        try {
          const p = g.renderer.domElement.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
    }
  },

  run(action) {
    const { game: g } = this;
    if (!g) return;
    const hero = g.player;
    const charge = (price) => {
      if (g.cash < price) {
        g.hud.notify(`Need $${price}`);
        return false;
      }
      g.cash -= price;
      this.refreshBalance();
      return true;
    };

    if (action === 'armor') {
      if (!charge(250)) return;
      hero.armor = 100;
      Sound.sting && Sound.sting('pickup');
      g.hud.notify('Cryo Armor delivered (+100%)');
      this.syncLiveUI();
    } else if (action === 'ammo') {
      if (!charge(100)) return;
      for (const slot of ['pistol', 'smg', 'shotgun', 'rifle']) {
        hero.ammo[slot] = (hero.ammo[slot] || 0) + WEAPONS[slot].clip * 2;
      }
      Sound.sting && Sound.sting('pickup');
      g.hud.notify('Full Ammo Crate delivered!');
      this.syncLiveUI();
    } else if (action === 'fuelcan') {
      if (g.cash < Fuel.CAN.price) { charge(Fuel.CAN.price); return; }
      const problem = Fuel.can(g);
      if (problem) { g.hud.notify(problem); return; }
      charge(Fuel.CAN.price);
      Sound.sting && Sound.sting('pickup');
      g.hud.notify('Fuel can dropped off and poured in');
      this.syncLiveUI();
    } else if (action === 'fixer') {
      if (Police.wanted === 0) {
        g.hud.notify('No Frost Patrol heat right now');
        return;
      }
      if (!charge(350)) return;
      Police.clear(false);
      Sound.sting && Sound.sting('pass');
      g.hud.notify('LES-YETI: "Relax, I wiped your plates off Frost Patrol radar."');
      if (typeof SideGigs !== 'undefined') SideGigs.complete('call_les', g);
      this.syncLiveUI();
    } else if (action.startsWith('car:')) {
      const modelKey = action.split(':')[1];
      const own = /^own\d+$/.test(modelKey) ? Garage.cars[Number(modelKey.slice(3))] : null;
      if (own && own.veh && own.veh === g.currentCar) { g.hud.notify('You are sitting in it'); return; }
      const fee = own ? 75 : { mine: 75, sport: 400, muscle: 450, suv: 500, taxi: 200 }[modelKey] || 350;
      if (!charge(fee)) return;
      // Parked at the nearest kerb, never inside a building
      const kerb = this._pickRoadCurb(g.focusPos(), 6, 45);
      const alongX = Math.abs(Math.sin(kerb.faceYaw)) < 0.5;
      const yaw = alongX ? Math.PI / 2 : 0;
      let summoned;
      if (modelKey === 'mine') {
        if (g.driving && g.currentCar === g.heroCar) { g.cash += fee; g.hud.notify('You are sitting in it'); return; }
        g.placeHeroCar();
        summoned = g.heroCar;
        summoned.pos.set(kerb.x, World.groundAt(kerb.x, kerb.z), kerb.z);
        summoned.yaw = yaw;
        summoned.updateTransform();
      } else if (own) {
        summoned = Garage.deliver(own, kerb, yaw);
      } else {
        summoned = new Vehicle(g.scene, kerb.x, kerb.z, yaw, undefined, modelKey);
        summoned.ai = null;
        summoned.parked = true;
        g.cars.push(summoned);
      }
      PhoneApps.waypoint = { id: 'car', x: kerb.x, z: kerb.z, name: summoned.name || summoned.spec.name, color: 'pin' };
      Sound.sting && Sound.sting('pickup');
      g.hud.notify(`${summoned.name || summoned.spec.name} is waiting at the curb, ${Math.round(Math.hypot(kerb.x - hero.pos.x, kerb.z - hero.pos.z))} m away. Follow the GPS.`);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('yetiride', g);
      this.toggle(false);
    } else if (action === 'taxi:cancel') {
      if (!this.fare) return;
      this._cleanupFare(false);
      this.streak = 0;
      this._nextFareIn = 0;
      g.hud.notify('Off duty. No more fares.');
      this.syncLiveUI();
    } else if (action === 'taxi') {
      if (Missions.active) {
        g.hud.notify('Finish current mission before starting Ice Cab fare');
        return;
      }
      if (this.fare) {
        g.hud.notify('An Ice Cab fare is already active!');
        return;
      }
      const origin = g.focusPos();
      const pickup = this._pickRoadCurb(origin, 45, 175);
      const dropoff = this._pickRoadCurb(pickup, 95, 270);
      const tripDist = Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z);
      const reward = Math.round(220 + tripDist * 1.45);
      const timeLimit = Math.max(38, Math.round(tripDist / 6.5));
      const passenger = this._spawnPassenger(g.scene, pickup);
      this._createBeacon(g.scene, pickup.x, pickup.z);

      this.fare = {
        stage: 'pickup',
        pickup,
        dropoff,
        dest: pickup,
        passenger,
        reward,
        time: timeLimit,
        maxTime: timeLimit,
        t: 0
      };
      Missions.target = { x: pickup.x, z: pickup.z, color: 'taxi' };
      Sound.sting && Sound.sting('pickup');
      g.hud.notify(`ICE CAB: Pick up passenger in ${pickup.zone}!`);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('cab_shift', g);
      this.syncLiveUI();
      this.toggle(false);
    }
  },

  _pickRoadCurb(refPos, minDist, maxDist) {
    const lines = (typeof World !== 'undefined' && World.lines) ? World.lines : [-152, -76, 0, 76, 152];
    const half = (typeof World !== 'undefined' && World.half) ? World.half : 228;
    const shoreMinX = (typeof World !== 'undefined' && World.shoreX !== undefined) ? (World.shoreX + 22) : -half;
    let best = null;
    let bestScore = Infinity;

    for (let attempt = 0; attempt < 48; attempt++) {
      const rp = (typeof World !== 'undefined' && World.randomRoadPoint)
        ? World.randomRoadPoint()
        : { x: 0, z: 0, axis: 'z', line: 0, sgn: 1 };
      const axisCoord = lines[rp.line] !== undefined ? lines[rp.line] : 0;
      const sgn = rp.sgn || 1;
      let along = rp.axis === 'z' ? rp.z : rp.x;
      along = U.clamp(along, -half + 20, half - 20);

      // Push clear of intersections (stay at least 13m away from any perpendicular road line)
      let nearCross = false;
      for (let i = 0; i < lines.length; i++) {
        if (Math.abs(along - lines[i]) < 13) {
          nearCross = true;
          break;
        }
      }
      if (nearCross) continue;

      let x, z, curbX, curbZ, faceYaw;
      if (rp.axis === 'z') {
        x = axisCoord - sgn * 5.2;
        z = along;
        curbX = axisCoord - sgn * 7.8;
        curbZ = along;
        faceYaw = sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      } else {
        x = along;
        z = axisCoord + sgn * 5.2;
        curbX = along;
        curbZ = axisCoord + sgn * 7.8;
        faceYaw = sgn > 0 ? Math.PI : 0;
      }

      if (x < shoreMinX || x > half - 14 || z < -half + 14 || z > half - 14) continue;

      const dist = refPos ? Math.hypot(x - refPos.x, z - refPos.z) : minDist;
      const candidate = {
        x,
        z,
        curbX,
        curbZ,
        faceYaw,
        zone: (typeof World !== 'undefined' && World.zoneName) ? (World.zoneName(x, z) || 'Frost City') : 'Frost City'
      };
      if (dist >= minDist && dist <= maxDist) return candidate;

      const penalty = dist < minDist ? (minDist - dist) * 2 : (dist - maxDist);
      if (penalty < bestScore) {
        bestScore = penalty;
        best = candidate;
      }
    }

    if (best) return best;
    const fx = lines[Math.floor(lines.length / 2)] - 5.2;
    const fz = 38;
    return {
      x: fx,
      z: fz,
      curbX: fx - 2.6,
      curbZ: fz,
      faceYaw: Math.PI * 0.5,
      zone: (typeof World !== 'undefined' && World.zoneName) ? (World.zoneName(fx, fz) || 'Frost City') : 'Frost City'
    };
  },

  _spawnPassenger(scene, spot) {
    if (typeof Ped === 'undefined' || !scene) return null;
    const ped = new Ped(scene, 'civ');
    if (ped.releaseBench) ped.releaseBench();
    const gy = (typeof World !== 'undefined' && World.groundAt) ? World.groundAt(spot.curbX, spot.curbZ) : 0;
    ped.pos.set(spot.curbX, gy, spot.curbZ);
    ped.yaw = spot.faceYaw;
    ped.state = 'wait';
    ped.dead = false;
    ped.inCar = null;
    if (ped.mesh) {
      ped.mesh.position.copy(ped.pos);
      ped.mesh.rotation.set(0, ped.yaw, 0);
      ped.mesh.visible = true;
    }
    return ped;
  },

  _createBeacon(scene, x, z) {
    this._removeBeacon();
    if (typeof THREE === 'undefined' || !scene) return;

    const grp = new THREE.Group();
    const gy = (typeof World !== 'undefined' && World.groundAt) ? World.groundAt(x, z) : 0;
    grp.position.set(x, gy, z);

    const beamGeo = new THREE.CylinderGeometry(1.25, 1.75, 18, 24, 1, true);
    beamGeo.translate(0, 9, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.renderOrder = 4;
    grp.add(beam);

    const coreGeo = new THREE.CylinderGeometry(0.4, 0.65, 14, 16, 1, true);
    coreGeo.translate(0, 7, 0);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.renderOrder = 4;
    grp.add(core);

    const ringGroup = new THREE.Group();
    ringGroup.position.y = 0.08;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.75, 32), ringMat);
    outerRing.rotation.x = -Math.PI * 0.5;
    ringGroup.add(outerRing);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.4, 24), ringMat);
    innerRing.rotation.x = -Math.PI * 0.5;
    ringGroup.add(innerRing);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.95), ringMat);
      tick.rotation.x = -Math.PI * 0.5;
      tick.rotation.z = ang;
      tick.position.set(Math.sin(ang) * 2.45, 0.01, Math.cos(ang) * 2.45);
      ringGroup.add(tick);
    }
    grp.add(ringGroup);

    scene.add(grp);
    this._beacon = { grp, beamMat, coreMat, ringMat, ringGroup };
  },

  _moveBeacon(x, z) {
    if (!this._beacon || !this._beacon.grp) return;
    const gy = (typeof World !== 'undefined' && World.groundAt) ? World.groundAt(x, z) : 0;
    this._beacon.grp.position.set(x, gy, z);
  },

  _removeBeacon() {
    if (!this._beacon) return;
    if (this._beacon.grp && this._beacon.grp.parent) {
      this._beacon.grp.parent.remove(this._beacon.grp);
    }
    this._beacon = null;
  },

  _detachPassenger(ped, exitSpot) {
    if (!ped) return;
    const veh = ped.inCar;
    if (veh && veh.passengers) {
      const idx = veh.passengers.indexOf(ped);
      if (idx !== -1) veh.passengers.splice(idx, 1);
      if (veh.openDoor) veh.openDoor(1.0, 1.05, 'right');
    }
    ped.inCar = null;
    ped.seatSlot = -1;
    if (exitSpot) {
      const gy = (typeof World !== 'undefined' && World.groundAt) ? World.groundAt(exitSpot.curbX, exitSpot.curbZ) : 0;
      ped.pos.set(exitSpot.curbX, gy, exitSpot.curbZ);
      ped.yaw = exitSpot.faceYaw;
      if (ped.mesh) {
        ped.mesh.position.copy(ped.pos);
        ped.mesh.rotation.set(0, ped.yaw, 0);
        ped.mesh.visible = true;
      }
    }
  },

  _cleanupFare(keepPassengerBriefly) {
    const { game: g } = this;
    this._removeBeacon();
    if (this._lingeringPed) {
      if (this._lingeringPed.dispose) this._lingeringPed.dispose();
      this._lingeringPed = null;
      this._lingerTimer = 0;
    }
    if (this.fare && this.fare.passenger) {
      const ped = this.fare.passenger;
      if (keepPassengerBriefly && this.fare.dropoff) {
        this._detachPassenger(ped, this.fare.dropoff);
        this._lingeringPed = ped;
        this._lingerTimer = 8.0;
      } else {
        this._detachPassenger(ped, null);
        if (ped.dispose) ped.dispose();
      }
    }
    this.fare = null;
    if (!Missions.active) Missions.target = null;
    if (g && g.hud) g.hud.objective('');
  },

  update(dt) {
    PhoneApps.update(dt);
    if (this.open) {
      this._syncAccum += dt || 0;
      if (this._syncAccum >= 0.25) {
        this._syncAccum = 0;
        this.syncLiveUI();
        const gigCount = typeof SideGigs !== 'undefined' ? SideGigs.countDone() : 0;
        if (this.screen === 'jobs' && (this._jobs !== Missions.index || this._gigCount !== gigCount)) {
          this._jobs = Missions.index;
          this._gigCount = gigCount;
          PhoneApps.drawJobs();
        }
      }
    }

    // Cleanly dispose dropped-off passenger after a brief curb pause
    if (this._lingeringPed) {
      this._lingerTimer -= dt;
      if (this._lingeringPed.rig && this._lingeringPed.rig.animate) {
        this._lingeringPed.rig.animate(dt, { speed: 0, t: (this.game && this.game.elapsed) || 0 });
      }
      if (this._lingerTimer <= 0) {
        if (this._lingeringPed.dispose) this._lingeringPed.dispose();
        this._lingeringPed = null;
      }
    }

    if (!this.fare && this._nextFareIn > 0) {
      const g = this.game;
      if (!g.driving || g.player.dead || Missions.active) {
        this._nextFareIn = 0;
        this.streak = 0;
      } else {
        this._nextFareIn -= dt;
        if (this._nextFareIn <= 0) this.run('taxi');
      }
    }
    if (!this.fare) return;
    const { game: g } = this;
    const fare = this.fare;
    // A mission, a wrecked or sunk car, or being wasted ends the ride
    const lost = fare.passenger && fare.passenger.inCar && (fare.passenger.inCar.destroyed || fare.passenger.inCar.sunk);
    if (Missions.active || g.player.dead || lost) {
      this._cleanupFare(false);
      this.streak = 0;
      this._nextFareIn = 0;
      if (!Missions.active) g.hud.notify(lost ? 'Your cab is wrecked. Fare lost.' : 'Ice Cab fare lost.');
      return;
    }
    fare.t = (fare.t || 0) + dt;

    // Animate glowing yellow 3D beacon + spinning floor ring
    if (this._beacon) {
      const pulse = 0.78 + Math.sin(fare.t * 4.5) * 0.22;
      this._beacon.beamMat.opacity = 0.24 * pulse;
      this._beacon.coreMat.opacity = 0.30 * pulse;
      this._beacon.ringMat.opacity = 0.85 * pulse;
      this._beacon.ringGroup.rotation.y += dt * 1.9;
    }

    const actor = g.focusPos();
    const veh = g.driving ? g.currentCar : null;
    const vehSpeed = veh ? Math.hypot(veh.speed || 0, veh.vlat || 0) : 99;

    if (fare.stage === 'pickup') {
      const target = fare.pickup;
      const dist = Math.hypot(actor.x - target.x, actor.z - target.z);
      Missions.target = { x: target.x, z: target.z, color: 'taxi' };
      g.hud.objective(
        `ICE CAB · Pick up passenger in ${target.zone} (${Math.round(dist)}m)`
      );

      // Animate waiting passenger standing & waving at the pickup curb
      const ped = fare.passenger;
      if (ped && ped.rig) {
        const faceAng = dist < 24 ? Math.atan2(actor.x - ped.pos.x, actor.z - ped.pos.z) : target.faceYaw;
        ped.yaw = faceAng;
        if (ped.mesh) {
          ped.mesh.position.copy(ped.pos);
          ped.mesh.rotation.set(0, ped.yaw, 0);
        }
        if (ped.rig.animate) ped.rig.animate(dt, { speed: 0, t: fare.t });
        if (ped.rig.b && ped.rig.b.shoulderR) {
          ped.rig.b.shoulderR.rotation.x = -2.65 + Math.sin(fare.t * 8.5) * 0.28;
          ped.rig.b.shoulderR.rotation.z = -0.35 + Math.sin(fare.t * 8.5) * 0.22;
          if (ped.rig.b.elbowR) ped.rig.b.elbowR.rotation.x = -0.35;
        }
      }

      if (veh && dist < 8.5 && vehSpeed < 6.5) {
        fare.stage = 'boarding';
        fare.boardVeh = veh;
        fare.boardPhase = 'walk';
        fare.boardT = 0;
        g.hud.notify('Hold still — passenger is getting in...');
        return;
      }
      return;
    }

    // Stage 1b: Passenger walks to right-hand passenger door, opens it, and climbs in
    if (fare.stage === 'boarding') {
      const bVeh = fare.boardVeh || veh;
      const ped = fare.passenger;
      if (!bVeh || !g.driving || g.currentCar !== bVeh || vehSpeed > 7.5 || !ped) {
        fare.stage = 'pickup';
        return;
      }
      const sy = Math.sin(bVeh.yaw);
      const cy = Math.cos(bVeh.yaw);
      const sideOff = bVeh.halfW + 0.92;
      const zOff = (bVeh.spec ? bVeh.spec.cowl : 0.6) - 0.58;
      const doorX = bVeh.pos.x + cy * sideOff + sy * zOff;
      const doorZ = bVeh.pos.z - sy * sideOff + cy * zOff;

      if (fare.boardPhase === 'walk') {
        const dx = doorX - ped.pos.x;
        const dz = doorZ - ped.pos.z;
        const dDoor = Math.hypot(dx, dz);
        if (dDoor > 0.45 && fare.boardT < 3.2) {
          fare.boardT += dt;
          const step = Math.min(dDoor, 3.6 * dt);
          ped.pos.x += (dx / dDoor) * step;
          ped.pos.z += (dz / dDoor) * step;
          ped.pos.y = World.groundAt ? World.groundAt(ped.pos.x, ped.pos.z) : bVeh.pos.y;
          ped.yaw = Math.atan2(dx, dz);
          if (ped.mesh) {
            ped.mesh.position.copy(ped.pos);
            ped.mesh.rotation.set(0, ped.yaw, 0);
            ped.mesh.visible = true;
          }
          if (ped.rig && ped.rig.animate) ped.rig.animate(dt, { speed: 3.6, t: fare.t });
          return;
        }
        // Reached passenger door - swing right door open and climb in!
        fare.boardPhase = 'enter';
        fare.boardT = 0;
        if (bVeh.openDoor) bVeh.openDoor(0.85, 1.05, 'right');
        if (typeof Sound !== 'undefined') {
          if (Sound.carDoor) Sound.carDoor();
          else if (Sound.door) Sound.door();
        }
        return;
      }

      // Phase 'enter': step smoothly into cabin while right door is open
      fare.boardT += dt;
      const frac = U.clamp(fare.boardT / 0.42, 0, 1);
      const seatX = bVeh.pos.x + cy * (bVeh.halfW * 0.45) + sy * zOff;
      const seatZ = bVeh.pos.z - sy * (bVeh.halfW * 0.45) + cy * zOff;
      ped.pos.x = U.lerp(doorX, seatX, frac);
      ped.pos.z = U.lerp(doorZ, seatZ, frac);
      ped.pos.y = World.groundAt ? World.groundAt(ped.pos.x, ped.pos.z) : bVeh.pos.y;
      ped.yaw = Math.atan2(seatX - doorX, seatZ - doorZ);
      if (ped.mesh) {
        ped.mesh.position.copy(ped.pos);
        ped.mesh.rotation.set(0, ped.yaw, 0);
        ped.mesh.visible = frac < 0.85;
      }
      if (ped.rig && ped.rig.animate) ped.rig.animate(dt, { speed: 2.0, t: fare.t });
      if (frac < 1) return;

      // Seated inside cabin cleanly (hidden inside roof, zero head clipping)
      const boarded = bVeh.boardPassenger ? bVeh.boardPassenger(ped) : false;
      if (!boarded) {
        ped.inCar = bVeh;
      }
      if (ped.mesh) ped.mesh.visible = false;
      if (typeof Sound !== 'undefined' && Sound.sting) Sound.sting('pickup');
      fare.stage = 'dropoff';
      fare.dest = fare.dropoff;
      this._moveBeacon(fare.dropoff.x, fare.dropoff.z);
      Missions.target = { x: fare.dropoff.x, z: fare.dropoff.z, color: 'taxi' };
      g.hud.notify(`Passenger: "Take me to ${fare.dropoff.zone}, make it quick!"`);
      if (this.open) this.syncLiveUI();
      return;
    }

    // Stage 2b: Passenger opens right door, steps out onto the curb, and walks off
    if (fare.stage === 'exiting') {
      fare.exitT = (fare.exitT || 0) + dt;
      const ped = fare.passenger;
      if (ped && fare.exitTarget) {
        const dx = fare.exitTarget.x - ped.pos.x;
        const dz = fare.exitTarget.z - ped.pos.z;
        const dOut = Math.hypot(dx, dz);
        if (dOut > 0.25) {
          const step = Math.min(dOut, 2.8 * dt);
          ped.pos.x += (dx / dOut) * step;
          ped.pos.z += (dz / dOut) * step;
          ped.pos.y = World.groundAt ? World.groundAt(ped.pos.x, ped.pos.z) : ped.pos.y;
          ped.yaw = Math.atan2(dx, dz);
          if (ped.mesh) {
            ped.mesh.position.copy(ped.pos);
            ped.mesh.rotation.set(0, ped.yaw, 0);
            ped.mesh.visible = true;
          }
          if (ped.rig && ped.rig.animate) ped.rig.animate(dt, { speed: 2.8, t: fare.t });
        }
      }
      if (fare.exitT >= 0.75) {
        this._cleanupFare(true);
        this._nextFareIn = 4; // stay in the car and the next call comes in
        if (this.open) this.syncLiveUI();
      }
      return;
    }

    // Stage 2: Dropoff
    fare.time -= dt;
    const drop = fare.dropoff;
    Missions.target = { x: drop.x, z: drop.z, color: 'taxi' };
    g.hud.objective(
      `ICE CAB · Drop off at ${drop.zone} · ${Math.max(0, Math.ceil(fare.time))}s · +$${fare.reward}`
    );

    if (fare.time <= 0) {
      this._cleanupFare(false);
      this.streak = 0;
      g.hud.notify('Too slow! The passenger got out without paying.');
      if (this.open) this.syncLiveUI();
      return;
    }

    const dropDist = Math.hypot(actor.x - drop.x, actor.z - drop.z);
    if (veh && dropDist < 7.5 && vehSpeed < 6.5) {
      const tip = Math.round(U.clamp(fare.time / Math.max(1, fare.maxTime), 0, 1) * 120);
      this.streak = (this.streak || 0) + 1;
      const streakBonus = Math.min(250, (this.streak - 1) * 50);
      const total = fare.reward + tip + streakBonus;
      this.rides = (this.rides || 0) + 1;
      g.cash += total;
      this.refreshBalance();
      if (veh.openDoor) veh.openDoor(0.95, 1.05, 'right');
      if (typeof Sound !== 'undefined') {
        if (Sound.carDoor) Sound.carDoor();
        else if (Sound.door) Sound.door();
        if (Sound.sting) Sound.sting('cash');
      }
      // Step passenger out of the right-hand door toward the curb before completing
      const ped = fare.passenger;
      if (ped) {
        if (veh.passengers) {
          const idx = veh.passengers.indexOf(ped);
          if (idx !== -1) veh.passengers.splice(idx, 1);
        }
        ped.inCar = null;
        ped.seatSlot = -1;
        const sy = Math.sin(veh.yaw);
        const cy = Math.cos(veh.yaw);
        const zOff = (veh.spec ? veh.spec.cowl : 0.6) - 0.58;
        const startX = veh.pos.x + cy * (veh.halfW + 0.75) + sy * zOff;
        const startZ = veh.pos.z - sy * (veh.halfW + 0.75) + cy * zOff;
        const endX = veh.pos.x + cy * (veh.halfW + 2.4) + sy * zOff;
        const endZ = veh.pos.z - sy * (veh.halfW + 2.4) + cy * zOff;
        ped.pos.set(startX, World.groundAt ? World.groundAt(startX, startZ) : veh.pos.y, startZ);
        ped.yaw = Math.atan2(endX - startX, endZ - startZ);
        if (ped.mesh) {
          ped.mesh.position.copy(ped.pos);
          ped.mesh.rotation.set(0, ped.yaw, 0);
          ped.mesh.visible = true;
        }
        fare.exitTarget = { x: endX, z: endZ };
      }
      if (this._beacon) this._beacon.grp.visible = false;
      Missions.target = null;
      g.hud.objective('');
      g.hud.banner(
        'FARE COMPLETE',
        `+$${total}${tip > 0 ? ` · $${tip} SPEED TIP` : ''}${streakBonus ? ` · $${streakBonus} STREAK` : ''}`,
        'pass',
        2.6
      );
      fare.stage = 'exiting';
      fare.exitT = 0;
    }
  }
};
