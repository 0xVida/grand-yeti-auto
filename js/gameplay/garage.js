// Fuel and cars of his own
// Fuel: every tank empties while driving, faster with the pedal down and faster still on nitro.
// Garage: the Snowline Motors showroom, the cars Lofi buys there, and the four-bay garage next to his house.

const Fuel = (() => {
  const TANK = { sport: 420, coupe: 440, rally: 400, hyper: 350, apex: 320, muscle: 390, suv: 360, van: 420, sedan: 540, police: 540, taxi: 600 }; // seconds at full throttle
  const PRICE = 80;   // an empty tank to a full one
  const LOW = 0.15;
  const RESERVE = 0.04; // a mission never leaves him stranded

  return {
    LOW,
    CAN: { price: 60, amount: 0.35 },

    // What is in a tank. Cars off the street are found with whatever their driver left in it.
    of(veh) {
      if (veh.fuel === undefined) veh.fuel = veh.mission || veh.isPolice || veh.owned ? 1 : 0.35 + Math.random() * 0.6;
      return veh.fuel;
    },

    // Runs before the car is driven each step; may take the throttle away.
    drive(veh, controls, dt, game) {
      const had = this.of(veh);
      const pedal = Math.abs(controls.throttle);
      let left = had - (0.05 + pedal * (controls.nitro && veh.nitro > 0.05 ? 2.6 : 0.95)) / (TANK[veh.type] || 480) * dt;
      if (Missions.active) left = Math.max(left, Math.min(had, RESERVE));
      veh.fuel = Math.max(0, left);
      if (had >= LOW && veh.fuel < LOW) { this.warn(game); Speech.lofi('lowfuel', { every: 60 }); }
      if (veh.fuel > 0) return;
      controls.nitro = false;
      if (controls.throttle > 0 || Math.abs(veh.speed) < 0.5) {
        if (controls.throttle && Sound.engineFail) Sound.engineFail();
        controls.throttle = 0; // brakes still work while it rolls out
      }
      if (had > 0) Speech.lofi('dry', { every: 30, urgent: true });
      if (had > 0) game.hud.notify(`Out of fuel. Order a fuel can on your phone ($${this.CAN.price}) or take another car.`);
    },

    warn(game) {
      const at = game.focusPos();
      const pumps = Shops.list.filter((s) => s.kind === 'fuel').sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
      if (!pumps) return;
      if (Sound.sting) Sound.sting('fail');
      const free = !PhoneApps.target();
      if (free) PhoneApps.waypoint = { id: pumps.id, x: pumps.x, z: pumps.z, name: 'Gas Station', color: 'pin' };
      game.hud.notify(`Low fuel. Gas station ${Math.round(Math.hypot(pumps.x - at.x, pumps.z - at.z))} m away${free ? ', GPS set' : ''}.`);
    },

    // [price, tank level after paying], for as much as he can afford
    quote(veh, cash) {
      const missing = 1 - this.of(veh);
      if (missing < 0.02 && veh.health >= 99 && veh.nitro > 0.98) return [0, 1];
      const full = Math.max(5, Math.ceil(missing * PRICE));
      if (cash >= full) return [full, 1];
      const part = Math.floor(cash);
      return part < 5 ? [full, this.of(veh)] : [part, this.of(veh) + part / PRICE];
    },

    fill(veh, level) {
      veh.fuel = Math.min(1, level);
      if (PhoneApps.waypoint && /^fuel/.test(PhoneApps.waypoint.id)) PhoneApps.waypoint = null;
    },

    // The can from the phone goes in the car he is in, or the closest one
    can(game) {
      const at = game.focusPos();
      const veh = game.driving ? game.currentCar : game.cars.filter((c) => !c.destroyed && !c.sunk && c.pos.distanceTo(at) < 9).sort((a, b) => a.pos.distanceTo(at) - b.pos.distanceTo(at))[0];
      if (!veh) return 'Stand next to a car first';
      if (this.of(veh) > 0.9) return 'That tank is nearly full';
      veh.fuel = Math.min(1, veh.fuel + this.CAN.amount);
      return '';
    }
  };
})();

const Garage = (() => {
  const MODELS = [
    { id: 'van', type: 'van', price: 5500, about: 'Slow, tough, carries four' },
    { id: 'sedan', type: 'sedan', price: 7500, about: 'Sensible, easy on fuel' },
    { id: 'suv', type: 'suv', price: 12000, about: 'Heavy, wins every crash' },
    { id: 'muscle', type: 'muscle', price: 16000, about: 'Loud V8, loves to slide' },
    { id: 'coupe', type: 'coupe', price: 18500, about: 'Wide grand tourer with sharp balance' },
    { id: 'sport', type: 'sport', price: 22000, about: 'Quick and sticks to the road' },
    { id: 'rally', type: 'rally', price: 26000, about: 'AWD snow weapon with relentless grip' },
    { id: 'muscleX', type: 'muscle', name: 'Avalanche Midnight', price: 32000, about: 'Tuned engine, all bite', speed: 1.13, accel: 1.22, grip: 1.05 },
    { id: 'sportX', type: 'sport', name: 'Glacier GT-S', price: 38000, about: 'Track-tuned GT with extra punch', speed: 1.16, accel: 1.28, grip: 1.08 },
    { id: 'hyper', type: 'hyper', price: 48000, about: 'Mid-engine V12 built for raw speed' },
    { id: 'apex', type: 'apex', price: 75000, about: 'Track flagship, fastest car in Frost City' }
  ].map((m) => ({ name: VEHICLE_TYPES[m.type].name, speed: 1, accel: 1, grip: 1, ...m }));
  const COLORS = [
    ['Ice White', 0xe2eef8], ['Midnight Black', 0x0f1318], ['Gunmetal', 0x46505c], ['Patrol Blue', 0x1e3a8a],
    ['Glacier Blue', 0x0ea5e9], ['Brake Light Red', 0xc81e1e], ['Pine Green', 0x14532d], ['Neon Pink', 0xe0408f]
  ];
  const BAYS = [-6.9, -2.3, 2.3, 6.9]; // the last one belongs to the Glacier GT he starts with
  const DELIVERY = 75;
  const money = (n) => '$' + Math.round(n).toLocaleString();
  const model = (id) => MODELS.find((m) => m.id === id) || MODELS[0];
  const topSpeed = (m) => Math.round(VEHICLE_TYPES[m.type].maxSpeed * m.speed * 3.6);

  function tune(veh, m, name) {
    veh.name = name;
    if (m.speed === 1 && m.accel === 1) return veh;
    veh.spec = { ...veh.spec, maxSpeed: veh.spec.maxSpeed * m.speed, accel: veh.spec.accel * m.accel, grip: veh.spec.grip * m.grip };
    veh.maxSpeed = veh.spec.maxSpeed;
    return veh;
  }

  const api = {
    MODELS, COLORS, BAYS,
    cars: [],      // { model, color, bay, fuel, veh }
    look: null,    // showroom camera while choosing
    doors: [],

    owns(veh) { return this.cars.some((c) => c.veh === veh); },
    resale(entry) { return Math.round(model(entry.model).price / 2 / 50) * 50; },
    nameOf(entry) { return model(entry.model).name; },

    // ---------------------------------------------------- the cars
    home() { return Shops.list.find((s) => s.kind === 'garage'); },
    bayPos(bay) {
      const g = this.home();
      return bay === 3 ? { x: g.x + BAYS[1], z: g.z + 3.2 } : { x: g.x + BAYS[bay], z: g.z - 4.7 }; // the fourth car stands on the drive
    },

    build(entry, x, z, yaw) {
      const game = this.game, m = model(entry.model), old = entry.veh;
      if (old) {
        const slot = game.cars.indexOf(old);
        if (slot >= 0) game.cars.splice(slot, 1);
        old.dispose();
      }
      const veh = tune(new Vehicle(game.scene, x, z, yaw, entry.color, m.type), m, m.name);
      Object.assign(veh, { ai: null, parked: true, mission: true, owned: true, fuel: entry.fuel });
      entry.veh = veh;
      game.cars.push(veh);
      return veh;
    },

    // Puts a car back in its own bay, repaired. The one he is sitting in stays where it is.
    park(entry) {
      if (entry.veh && entry.veh === this.game.currentCar) return;
      if (entry.veh) entry.fuel = Fuel.of(entry.veh);
      const at = this.bayPos(entry.bay);
      this.build(entry, at.x, at.z, 0);
    },
    parkAll() { this.cars.forEach((c) => this.park(c)); },

    add(id, color, extra = {}) {
      const bay = BAYS.findIndex((_, i) => !this.cars.some((c) => c.bay === i));
      if (bay < 0) return null;
      const entry = {
        localId: extra.localId || `car_${bay}_${Date.now().toString(36)}`,
        model: id,
        color,
        bay,
        fuel: extra.fuel !== undefined ? extra.fuel : 1,
        plate: extra.plate || `${String(id || 'YETI').slice(0, 4).toUpperCase()}-${String(bay + 1).padStart(2, '0')}`,
        onChainId: extra.onChainId || null,
        hijacked: !!extra.hijacked,
        wrecked: false,
        veh: null
      };
      this.cars.push(entry);
      return entry;
    },

    // Claims a hijacked street car parked in Lofi's House garage/driveway on save.
    captureParkedHijack(game) {
      const g = this.home();
      if (!g || !game || this.cars.length >= BAYS.length) return null;
      const candidate = (game.cars || []).find((veh) => {
        if (!veh || veh.destroyed || veh.sunk || veh.owned || veh === game.heroCar || veh === game.trophyCar || veh === game.vipCar || veh.isPolice) return false;
        return Math.hypot(veh.pos.x - g.x, veh.pos.z - g.z) < 13.5;
      });
      if (!candidate) return null;
      const m = MODELS.find((x) => x.type === candidate.type) || MODELS[1];
      const colorHex = candidate.color !== undefined ? candidate.color : (candidate.paint && candidate.paint.color ? candidate.paint.color.getHex() : 0xe2eef8);
      const entry = this.add(m.id, colorHex, { hijacked: true, fuel: Fuel.of(candidate) });
      if (!entry) return null;
      const idx = game.cars.indexOf(candidate);
      if (idx >= 0) game.cars.splice(idx, 1);
      if (game.currentCar === candidate) game.toggleCarForce();
      candidate.dispose();
      this.park(entry);
      return entry;
    },

    remove(entry) {
      this.cars.splice(this.cars.indexOf(entry), 1);
      if (!entry.veh) return;
      if (entry.veh === this.game.currentCar) this.game.toggleCarForce();
      const slot = this.game.cars.indexOf(entry.veh);
      if (slot >= 0) this.game.cars.splice(slot, 1);
      entry.veh.dispose();
      entry.veh = null;
    },

    serialize() {
      const hero = this.game && this.game.heroCar;
      return {
        hero: hero ? Fuel.of(hero) : 1,
        heroColor: this.game && this.game.heroCarColor !== undefined ? this.game.heroCarColor : 0x0ea5e9,
        cars: this.cars.map((c) => ({
          localId: c.localId || `bay_${c.bay}`,
          model: c.model,
          color: c.color,
          bay: c.bay,
          fuel: c.veh ? Fuel.of(c.veh) : c.fuel,
          plate: c.plate || null,
          onChainId: c.onChainId || null,
          hijacked: !!c.hijacked,
          wrecked: !!(c.wrecked || (c.veh && (c.veh.destroyed || c.veh.sunk)))
        }))
      };
    },

    restore(saved) {
      this.clear();
      if (!saved) return;
      if (this.game.heroCar) {
        this.game.heroCar.fuel = U.clamp(Number(saved.hero) || 1, 0.1, 1);
        if (saved.heroColor !== undefined) {
          this.game.heroCarColor = Number(saved.heroColor);
          if (this.game.heroCar.paint) this.game.heroCar.paint.color.copy(U.C(this.game.heroCarColor));
          this.game.heroCar.color = this.game.heroCarColor;
        }
      }
      const taken = new Set();
      for (const c of saved.cars || []) {
        if (!MODELS.some((m) => m.id === c.model) || !(c.bay >= 0 && c.bay < BAYS.length) || taken.has(c.bay)) continue;
        taken.add(c.bay);
        this.cars.push({
          localId: c.localId || `bay_${c.bay}`,
          model: c.model,
          color: Number(c.color) || 0,
          bay: c.bay,
          fuel: U.clamp(Number(c.fuel) || 0, 0.1, 1),
          plate: c.plate || null,
          onChainId: c.onChainId || null,
          hijacked: !!c.hijacked,
          wrecked: !!c.wrecked,
          veh: null
        });
      }
      this.parkAll();
    },
    clear() { while (this.cars.length) this.remove(this.cars[0]); },

    // YetiRide: a man brings one of his cars to the kerb
    deliver(entry, kerb, yaw) {
      if (entry.veh) entry.fuel = Math.max(0.25, Fuel.of(entry.veh));
      return this.build(entry, kerb.x, kerb.z, yaw);
    },

    // ---------------------------------------------------- the buildings' moving parts
    get game() { return Game; },

    addDoors(root, x, z, y) {
      this.doors = BAYS.map((bx) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.0, 0.1).translate(0, -1.5, 0), new THREE.MeshStandardMaterial({ color: U.C(0x9aa6b2), roughness: 0.55, metalness: 0.3 }));
        const lines = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.05, 0.13), new THREE.MeshStandardMaterial({ color: U.C(0x4b5763), roughness: 0.7 }));
        for (let i = 1; i < 5; i++) { const l = lines.clone(); l.position.y = -i * 0.6; door.add(l); }
        door.position.set(x + bx, y + 3.05, z - 1.05);
        door.userData.live = true; // moves, so it must not be merged into the building
        root.add(door);
        return { mesh: door, x: x + bx, z: z - 1.05, open: 0 };
      });
    },

    update(dt) {
      const at = this.game.focusPos();
      for (const d of this.doors) {
        const wanted = Math.abs(at.x - d.x) < 3.4 && Math.abs(at.z - d.z) < 11 ? 1 : 0;
        if (d.open === wanted) continue;
        if (Math.abs(d.open - (1 - wanted)) < 0.001 && Sound.carDoor) Sound.carDoor();
        d.open = wanted ? Math.min(1, d.open + dt * 1.5) : Math.max(0, d.open - dt * 1.2);
        d.mesh.scale.y = Math.max(0.05, 1 - d.open);
      }
      const d = this.dealer();
      if (d && !this.display && Math.hypot(at.x - d.x, at.z - d.z) < 70) this.show(model('apex'), 0xc81e1e);
      this.turn(dt);
      if (this.look && !Shops.menuState && !Cutscene.active) this.closeShowroom();
      for (const c of this.cars) {
        if (!c.veh || c.lost || !(c.veh.destroyed || c.veh.sunk)) continue;
        c.lost = true;
        c.wrecked = true;
        if (c.onChainId && this.game && this.game.queueOnChainBurn) {
          this.game.queueOnChainBurn(c.localId || `bay_${c.bay}`, c.onChainId, this.nameOf(c));
        }
        this.game.hud.notify(`Your ${this.nameOf(c)} is wrecked. Save & Sync in YetiPay to burn it on-chain, or skip saving.`);
      }
      for (const c of this.cars) if (c.lost && c.veh && !c.veh.destroyed && !c.veh.sunk) c.lost = false;
    },

    // ---------------------------------------------------- the showroom
    dealer() { return Shops.list.find((s) => s.kind === 'cars'); },

    show(m, color) {
      const d = this.dealer();
      if (this.display && this.display.modelId === m.id) { this.display.paint.color.copy(U.C(color)); this.display.color = color; return; }
      const yaw = this.display ? this.display.mesh.rotation.y : 0.6;
      if (this.display) this.display.dispose();
      const car = tune(new Vehicle(this.game.scene, d.x, d.floorZ, yaw, color, m.type), m, m.name);
      car.modelId = m.id;
      this.display = car;
    },

    turn(dt) {
      const car = this.display, d = this.dealer();
      if (!car || !d) return;
      const near = this.look || this.game.focusPos().distanceTo(car.pos) < 60;
      car.mesh.visible = !!near;
      if (!near) return;
      if (!Cutscene.active) car.yaw += dt * (this.look ? 0.45 : 0.18);
      car.pos.set(d.x, d.floorY + 0.24, d.floorZ);
      car.mesh.position.copy(car.pos);
      car.mesh.rotation.set(0, car.yaw, 0);
    },

    aim(cam) {
      const d = this.dealer(), wide = cam.aspect < 1.2 ? 1.35 : 1;
      cam.position.set(d.x + 0.3, d.floorY + 1.9, d.floorZ + 7.4 * wide);
      cam.lookAt(d.x - 1.5, d.floorY + 0.75, d.floorZ);
      if (cam.fov !== 46) { cam.fov = 46; cam.updateProjectionMatrix(); }
    },

    closeShowroom() {
      this.look = null;
      this.game.player.setVisible(true);
      Speech.say('dealer', 'bye');
    },

    openShowroom(game) {
      this.look = {};
      Speech.say('dealer', 'hello');
      game.player.setVisible(false);
      const S = Shops;
      const lead = (tab = 0, idx = 0) => {
        const sell = this.cars.map((c) => ({ entry: c, hex: c.color, label: this.nameOf(c), right: money(this.resale(c)) }));
        S._menuGame = game;
        S.menuState = {
          title: 'SNOWLINE MOTORS', accent: '#7dd3fc', tab, idx, hint: 'Up/Down Look · Enter Choose · Left/Right Sell · Esc Leave',
          tabs: [
            { name: 'BUY', items: MODELS.map((m) => ({ m, label: `<b class="fc-car-row">${m.name}<small>${topSpeed(m)} km/h · ${m.about}</small></b>`, right: money(m.price) })) },
            { name: `SELL (${sell.length})`, items: sell.length ? sell : [{ label: 'You own no cars yet', right: '' }] }
          ],
          onShow: (it) => { if (it && it.m) this.show(it.m, this.display && this.display.modelId === it.m.id ? this.display.color : COLORS[MODELS.indexOf(it.m) % COLORS.length][1]); },
          onSelect: (it) => { if (it.m) { paint(it.m); Speech.say('dealer', 'look'); } else if (it.entry) sale(it.entry); }
        };
        S.renderMenu();
      };
      const paint = (m, idx = 0) => {
        const chosen = this.display ? this.display.color : COLORS[0][1];
        S.menuState = {
          title: m.name.toUpperCase(), accent: '#7dd3fc', tab: 0, idx, hint: 'Up/Down Colour · Enter Buy · Esc Leave',
          tabs: [{ name: '', items: [
            { buy: true, label: `<b class="fc-car-row">Buy it<small>${game.cash >= m.price ? 'You have ' + money(game.cash) : 'You are ' + money(m.price - game.cash) + ' short'}</small></b>`, right: money(m.price) },
            ...COLORS.map(([name, hex]) => ({ hex, label: name, right: hex === chosen ? 'ON' : '', rightOwned: true })),
            { back: true, label: 'Back to all cars' }
          ] }],
          onShow: (it) => { if (it && it.hex !== undefined) this.show(m, it.hex); },
          onSelect: (it) => {
            if (it.back) lead(0, MODELS.indexOf(m));
            else if (it.hex !== undefined) { this.show(m, it.hex); paint(m, 0); }
            else this.buy(game, m, this.display.color);
          }
        };
        this.show(m, chosen);
        S.renderMenu();
      };
      const sale = (entry) => {
        S.menuState = {
          title: 'SELL ' + this.nameOf(entry).toUpperCase() + '?', accent: '#7dd3fc', tab: 0, idx: 1, hint: 'Enter Choose · Esc Leave',
          tabs: [{ name: '', items: [{ yes: true, label: 'Sell it', right: money(this.resale(entry)) }, { label: 'Keep it' }] }],
          onSelect: (it) => {
            if (it.yes) {
              const price = this.resale(entry);
              game.cash += price;
              this.remove(entry);
              if (Sound.sting) Sound.sting('cash');
              Speech.say('dealer', 'sell');
              game.hud.notify(`${this.nameOf(entry)} sold for ${money(price)}`);
              game.autosave();
            }
            lead(1);
          }
        };
        S.renderMenu();
      };
      this.show(MODELS[0], this.display && this.display.modelId === MODELS[0].id ? this.display.color : COLORS[0][1]);
      lead();
    },

    buy(game, m, color) {
      if (game.cash < m.price) { Speech.say('dealer', 'poor'); game.hud.notify(`Need ${money(m.price - game.cash)} more for the ${m.name}`); return false; }
      if (this.cars.length >= BAYS.length) { game.hud.notify('Your garage is full. Sell a car first.'); return false; }
      Shops.closeMenu();
      this.look = null;
      game.player.setVisible(true);
      ShopScenes.play(game, 'car', { car: this.display, apply: () => {
        game.cash -= m.price;
        const entry = this.add(m.id, color), d = this.dealer();
        const veh = this.build(entry, d.x + 5.6, d.z + 7.3, Math.PI / 2);
        PhoneApps.waypoint = { id: 'garage', x: this.home().x, z: this.home().z, name: 'Your garage', color: 'pin' };
        if (Sound.sting) Sound.sting('pass');
        game.hud.banner('NEW CAR', `${veh.name} · ${money(m.price)}`, 'pass', 3.4);
        game.hud.notify('Your car is outside, tank full. Your garage is next to the house: GPS set.');
        game.autosave();
      } });
      return true;
    },

    // ---------------------------------------------------- YetiRide list
    phoneList(game) {
      const row = (id, name, sub) => `<button type="button" class="fc-action-card" data-own="${id}"><div class="fc-card-info"><b>${name}</b><span>${sub}</span></div><em class="fc-price-chip">${money(DELIVERY)}</em></button>`;
      return row('mine', 'Glacier GT', 'Your own, brought to the curb repaired')
        + this.cars.map((c, i) => row('own' + i, this.nameOf(c), c.lost ? 'Wrecked. We bring you a repaired one' : `Fuel ${Math.round((c.veh ? Fuel.of(c.veh) : c.fuel) * 100)}%`)).join('');
    }
  };
  return api;
})();
