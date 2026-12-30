// The first lesson
// After the opening call Lofi gets to know the controls on the way to his car: walking, map, phone, fists,
// gun, driving. Every step ends by doing it. It can be skipped at any time.

const Lesson = (() => {
  const key = (id) => `<b>${Controls.hint(id)}</b>`;
  const isTouch = () => (typeof TouchControls !== 'undefined' && !!TouchControls.enabled) || (typeof document !== 'undefined' && document.body && document.body.classList.contains('is-mobile'));
  const SKIP = 0.9; // seconds the gamepad button is held

  const STEPS = [
    {
      id: 'walk',
      text: () => U.tip(`Walk with <b>${['forward', 'left', 'back', 'right'].map((a) => Controls.hint(a)).join(' ')}</b> and look around with the mouse. ${key('sprint')} runs. Go out through the front door.`,
        'Drag the left side to walk and the right side to look around. Step out the front door.'),
      at: () => { const h = Safehouse.pos(); return { x: h.x, z: h.z + 11 }; },
      done: (g) => { const h = Safehouse.pos(); return g.player.pos.z > h.z + 8.2 || Math.abs(g.player.pos.x - h.x) > 12; }
    },
    {
      id: 'map',
      text: () => U.tip(`Open the map with ${key('map')} (or click the radar). Jobs are pink. Close it when done.`, 'Tap the circled Map button. Jobs are pink — tap again to close.'),
      guide: () => (isTouch() ? { sel: '[data-tc="map"]', label: 'TAP MAP' } : { sel: '#fc-radar-frame', label: 'CLICK MAP' }),
      done: (g, s) => { if (g.hud.bigOpen) s.seen = true; return s.seen && !g.hud.bigOpen; }
    },
    {
      id: 'phone',
      text: () => U.tip(`Press ${key('phone')} to open your phone (missions, music, cab & wallet), then close it.`, 'Tap the circled Phone button to check missions, cab & wallet, then close it.'),
      guide: () => (isTouch() ? { sel: '[data-tc="phone"]', label: 'TAP PHONE' } : null),
      done: (g, s) => { if (YetiPhone.open) s.seen = true; return s.seen && !YetiPhone.open; }
    },
    {
      id: 'fists',
      text: () => U.tip(`Throw 2 quick punches with ${key('fire')}.`, 'Tap the circled Attack button twice to throw a combo.'),
      guide: () => (isTouch() ? { sel: '[data-tc="fire"]', label: 'TAP TO PUNCH' } : null),
      start: (g) => g.player.selectWeapon('fist'),
      done: (g, s) => (s.punches || 0) >= 2
    },
    {
      id: 'shoot',
      text: (s) => {
        const hasGun = typeof Game !== 'undefined' && Game.player && Game.player.weapon === 'pistol';
        return U.tip(
          hasGun
            ? `Shoot the glowing targets by the garage with ${key('fire')}: <b>${s.hit || 0} of 2</b>`
            : `Switch to your pistol with ${key('pistol')} (or click the weapon icon), then hit 2 glowing targets: <b>${s.hit || 0} of 2</b>`,
          hasGun
            ? `Face the glowing targets and tap the circled Fire button: <b>${s.hit || 0} of 2</b>`
            : `First tap the circled Weapon icon to pull out your pistol: <b>${s.hit || 0} of 2</b>`
        );
      },
      guide: (g) => {
        const hasGun = g && g.player && g.player.weapon === 'pistol';
        if (!hasGun) return { sel: '#fc-weapon', label: isTouch() ? 'TAP FOR PISTOL' : 'CLICK PISTOL' };
        return isTouch() ? { sel: '[data-tc="fire"]', label: 'TAP TO SHOOT' } : null;
      },
      start: (g) => { g.player.ammo.pistol = Math.max(g.player.ammo.pistol || 0, 36); api.setBottles(true); },
      at: () => { const b = api.bottles.find((x) => x.alive) || api.bottles[0]; return b && { x: b.x + 5, z: b.z }; },
      done: (g, s) => (s.hit || 0) >= 2,
      end: () => api.setBottles(false)
    },
    {
      id: 'car',
      text: () => U.tip(`Walk up to your Glacier GT in the garage and press ${key('enter')}.`, 'Walk to your Glacier GT in the garage, then tap the circled Car button.'),
      guide: () => (isTouch() ? { sel: '[data-tc="enter"]:not(.fc-tc-hidden)', label: 'TAP TO ENTER' } : null),
      at: (g) => ({ x: g.heroCar.pos.x, z: g.heroCar.pos.z }),
      done: (g) => g.driving
    },
    {
      id: 'drive',
      text: () => U.tip(`${key('forward')} gas, ${key('back')} brake, ${key('left')} ${key('right')} steer. Drive out onto the road.`,
        'Hold the circled Gas pedal and steer left/right out onto the road.'),
      guide: () => (isTouch() ? { sel: '[data-tc="gas"]', label: 'HOLD GAS' } : null),
      at: () => { const h = Safehouse.pos(); return { x: h.x - 20, z: h.z + 24 }; },
      done: (g) => { const h = Safehouse.pos(); return g.driving && (g.currentCar.pos.z > h.z + 17 || g.currentCar.pos.distanceTo(new THREE.Vector3(h.x - 20, 0, h.z)) > 26); }
    }
  ];

  const api = {
    STEPS,
    active: false,
    step: 0,
    bottles: [],

    begin(then) {
      if (this.active) return;
      this.active = true;
      this.then = then;
      this.held = 0;
      if (!this.keyed && typeof window !== 'undefined' && window.addEventListener) {
        this.keyed = true;
        window.addEventListener('keydown', (e) => { if (this.active && e.code === 'Backspace' && !Shops.menuOpen && !Game.paused) { e.preventDefault(); this.skip(); } });
      }
      this.go(0);
    },

    go(i) {
      this.step = i;
      this.state = {};
      const s = STEPS[i];
      if (s.start) s.start(Game, this.state);
      this.draw();
    },

    // Called by every punch he throws
    punched() { if (this.active) this.state.punches = (this.state.punches || 0) + 1; },

    // Called by a bullet
    shatter(bottle) {
      if (!bottle || !bottle.alive) return;
      bottle.alive = false;
      bottle.mesh.visible = false;
      Effects.impact(new THREE.Vector3(bottle.x, bottle.y + 0.35, bottle.z), new THREE.Vector3(1, 0.5, 0), 'metal');
      if (Effects.glow) {
        for (let k = 0; k < 14; k++) {
          Effects.glow.emit(
            bottle.x + (Math.random() - 0.5) * 0.25,
            bottle.y + 0.25 + Math.random() * 0.55,
            bottle.z + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 5.2, 1.8 + Math.random() * 3.4, (Math.random() - 0.5) * 5.2,
            0.35, 0.22, 0.08, 0.25, 0.85, 1.0, 1.0, 2.2
          );
        }
      }
      if (typeof Sound !== 'undefined') {
        if (Sound.ui) Sound.ui();
        if (Sound.impact) Sound.impact(0.7);
      }
      this.state.hit = this.bottles.filter((b) => !b.alive).length;
      if (Game.hud && Game.hud.notify) Game.hud.notify(`Target smashed! (${this.state.hit} of 2)`);
      this.draw();
    },

    // Three large glowing beginner targets on a solid crate by the garage driveway
    setBottles(on) {
      if (this.stand) { Game.scene.remove(this.stand); this.stand = null; }
      if (typeof World !== 'undefined' && Array.isArray(World.colliders)) {
        for (let i = World.colliders.length - 1; i >= 0; i--) {
          if (World.colliders[i] && World.colliders[i]._lessonCrate) World.colliders.splice(i, 1);
        }
      }
      this.bottles = [];
      if (!on) return;
      const h = Safehouse.pos(), x = h.x - 26.5, z = h.z + 6.4, y = World.groundAt(x, z), g = new THREE.Group();
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 2.7), new THREE.MeshStandardMaterial({ color: U.C(0x5a4636), roughness: 0.85 }));
      crate.position.set(x, y + 0.475, z);
      crate.castShadow = true;
      g.add(crate);
      // Solid collider so the player & cars cannot phase through the table or targets
      if (typeof World !== 'undefined' && Array.isArray(World.colliders)) {
        World.colliders.push({
          minX: x - 0.52, maxX: x + 0.52,
          minZ: z - 1.42, maxZ: z + 1.42,
          h: y + 2.1,
          _lessonCrate: true
        });
      }
      const glass = new THREE.MeshStandardMaterial({ color: U.C(0x38bdf8), roughness: 0.15, metalness: 0.15, emissive: U.C(0x0ea5e9), emissiveIntensity: 0.95 });
      const stripe = new THREE.MeshStandardMaterial({ color: U.C(0xfef08a), roughness: 0.2, emissive: U.C(0xfacc15), emissiveIntensity: 0.85 });
      for (const k of [-0.9, 0, 0.9]) {
        const b = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.72, 12), glass);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.14, 12), stripe);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.32, 10), glass);
        body.position.y = 0.36; band.position.y = 0.42; neck.position.y = 0.86;
        b.add(body, band, neck);
        b.position.set(x, y + 0.95, z + k);
        g.add(b);
        this.bottles.push({ x, y: y + 0.95, z: z + k, alive: true, mesh: b });
      }
      this.stand = g;
      Game.scene.add(g);
    },

    updateGuide(g) {
      if (!U.hasDOM()) return;
      let ring = U.el('fc-guide-ring');
      if (!this.active || (g && (g.paused || (typeof Cutscene !== 'undefined' && Cutscene.active) || (typeof YetiPhone !== 'undefined' && YetiPhone.open)))) {
        if (ring) ring.classList.remove('is-on');
        return;
      }
      const s = STEPS[this.step];
      const spec = s && s.guide ? s.guide(g, this.state) : null;
      const target = spec && spec.sel ? document.querySelector(spec.sel) : null;
      if (!target) {
        if (ring) ring.classList.remove('is-on');
        return;
      }
      const rect = target.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) {
        if (ring) ring.classList.remove('is-on');
        return;
      }
      if (!ring) {
        ring = document.createElement('div');
        ring.id = 'fc-guide-ring';
        ring.innerHTML = '<span></span>';
        document.body.appendChild(ring);
      }
      const vw = window.innerWidth || 0;
      const vh = window.innerHeight || 0;
      const pad = 10;
      const left = Math.max(4, rect.left - pad);
      const top = Math.max(4, rect.top - pad);
      const right = vw ? Math.min(vw - 4, rect.right + pad) : rect.right + pad;
      const bottom = vh ? Math.min(vh - 4, rect.bottom + pad) : rect.bottom + pad;
      ring.style.left = `${left}px`;
      ring.style.top = `${top}px`;
      ring.style.width = `${Math.max(24, right - left)}px`;
      ring.style.height = `${Math.max(24, bottom - top)}px`;
      ring.classList.toggle('is-below', top < 54);
      const centerX = (left + right) * 0.5;
      ring.classList.toggle('is-right', vw > 0 && centerX > vw - 110);
      ring.classList.toggle('is-left', vw > 0 && centerX < 110);
      ring.firstElementChild.textContent = spec.label || 'TAP HERE';
      ring.classList.add('is-on');
    },

    skip() { if (this.active) this.finish(false); },

    finish(learned) {
      const s = STEPS[this.step];
      if (s && s.end) s.end();
      this.active = false;
      this.setBottles(false);
      Missions.target = null;
      this.draw();
      if (learned) { Game.hud.banner('READY', 'You know the ropes', 'pass', 2.6); if (Sound.sting) Sound.sting('pickup'); }
      const then = this.then;
      this.then = null;
      if (then) then();
    },

    update(dt) {
      if (!this.active) { this.updateGuide(Game); return; }
      const g = Game;
      if (Missions.active) { this.then = null; return this.finish(false); } // he started a job from his phone
      if (g.player.dead || (typeof Cutscene !== 'undefined' && Cutscene.active)) { this.updateGuide(g); return; }
      this.held = Controls.device === 'pad' && g.keys.g ? this.held + dt : 0;
      if (this.held > SKIP) return this.skip();
      if (this.bar) this.bar.style.width = Math.min(1, this.held / SKIP) * 100 + '%';
      // Whoever is in the car already does not need the way to it
      if (g.driving && this.step < STEPS.length - 1) { const s = STEPS[this.step]; if (s.end) s.end(); return this.go(STEPS.length - 1); }
      const s = STEPS[this.step], at = s.at && s.at(g);
      Missions.target = at ? { ...at, color: 'giver' } : null;
      // Refresh shoot prompt immediately when the player equips the pistol
      if (s.id === 'shoot') {
        const hasGun = g.player && g.player.weapon === 'pistol';
        if (this.state._hasGun !== hasGun) { this.state._hasGun = hasGun; this.draw(); }
      }
      this.updateGuide(g);
      if (!s.done(g, this.state)) return;
      if (s.end) s.end();
      if (Sound.ui) Sound.ui();
      if (this.step + 1 < STEPS.length) this.go(this.step + 1); else this.finish(true);
    },

    draw() {
      if (!U.hasDOM()) return;
      let box = U.el('fc-lesson');
      if (!box) {
        box = document.createElement('div');
        box.id = 'fc-lesson';
        box.innerHTML = '<i></i><p></p><button type="button"><u></u><span></span></button>';
        document.body.appendChild(box);
        const press = (e) => { e.preventDefault(); e.stopPropagation(); this.skip(); };
        box.lastElementChild.addEventListener('touchstart', press, { passive: false });
        box.lastElementChild.addEventListener('click', press);
        this.bar = box.querySelector('u');
      }
      box.classList.toggle('is-in', this.active);
      if (!this.active) { this.updateGuide(typeof Game !== 'undefined' ? Game : null); return; }
      box.firstElementChild.innerHTML = STEPS.map((_, i) => `<s class="${i < this.step ? 'is-done' : i === this.step ? 'is-now' : ''}"></s>`).join('');
      box.querySelector('p').innerHTML = STEPS[this.step].text(this.state);
      box.querySelector('span').textContent = U.tip(Controls.device === 'pad' ? `Hold ${Controls.hint('interact')} to skip the lesson` : 'Backspace: skip the lesson', 'Skip lesson');
    }
  };
  return api;
})();
