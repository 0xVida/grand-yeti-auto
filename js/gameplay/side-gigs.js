// Frost City Side Gigs
// Twenty optional GTA-style city and YetiPhone activities that pay street cash
// and unlock naturally as Lofi progresses through the 5-chapter story.

const SideGigs = (() => {
  const GIGS = [
    {
      id: 'street_talk',
      title: 'Street Talk',
      desc: 'Walk up to a Frost City local and strike up a chat.',
      reward: 200,
      group: 'city',
      unlockAt: 0
    },
    {
      id: 'water_drive',
      title: 'Glacier Plaza Water Drive',
      desc: 'Visit the Water Tower and read how clean water donations work on Sui Mainnet.',
      reward: 500,
      group: 'city',
      placeKind: 'water',
      unlockAt: 0
    },
    {
      id: 'slice_steam',
      title: 'Slice & Steam',
      desc: "Order food at Marco's diner to restore health.",
      reward: 200,
      group: 'city',
      placeKind: 'food',
      unlockAt: 0
    },
    {
      id: 'fuel_stop',
      title: 'Pit Stop & Fuel',
      desc: 'Pull up to a Gas Station to refuel and tune up.',
      reward: 250,
      group: 'city',
      placeKind: 'fuel',
      unlockAt: 0
    },
    {
      id: 'penalty',
      title: 'Glacier Pitch Shootout',
      desc: 'Take on the 5-kick penalty shootout against the Yeti keeper.',
      reward: 350,
      group: 'sport',
      placeKind: 'pitch',
      unlockAt: 1
    },
    {
      id: 'drift_night',
      title: 'Frost Drift Arena',
      desc: 'Run a timed drift contest on the ice.',
      reward: 400,
      group: 'sport',
      placeKind: 'drift',
      unlockAt: 1
    },
    {
      id: 'cab_hail',
      title: 'Hail an Ice Cab',
      desc: 'Open Maps on YetiPhone and summon a cab to drive you.',
      reward: 200,
      group: 'phone',
      phoneApp: 'maps',
      unlockAt: 1
    },
    {
      id: 'cab_shift',
      title: 'Ice Cab Shift',
      desc: 'Hop in an Ice Cab or start a fare shift for cash.',
      reward: 350,
      group: 'phone',
      phoneApp: 'cab',
      unlockAt: 1
    },
    {
      id: 'drip_lab',
      title: 'Drip Lab Fit',
      desc: 'Pick up a fresh outfit at Drip Lab (mints on save).',
      reward: 300,
      group: 'style',
      placeKind: 'clothes',
      unlockAt: 1
    },
    {
      id: 'alpine_spa',
      title: 'Alpine Spa',
      desc: "Customize Lofi's fur, horns or look at Alpine Spa.",
      reward: 250,
      group: 'style',
      placeKind: 'spa',
      unlockAt: 1
    },
    {
      id: 'stunt_ramp',
      title: 'Harbor Stunt Ramp',
      desc: "Launch off one of Frost City's 4 stunt ramps for airtime.",
      reward: 300,
      group: 'sport',
      unlockAt: 1
    },
    {
      id: 'collectibles',
      title: 'Frost City Hunt',
      desc: 'Smash a rare Snowman or grab a hidden Unwanted Badge.',
      reward: 300,
      group: 'city',
      unlockAt: 1
    },
    {
      id: 'dealership',
      title: 'Snowline Motors',
      desc: 'Browse or buy exotic rides at Snowline Motors.',
      reward: 300,
      group: 'rides',
      placeKind: 'cars',
      unlockAt: 2
    },
    {
      id: 'garage_mint',
      title: 'Garage Claim',
      desc: "Park a street ride inside Lofi's Garage to keep and mint on save.",
      reward: 350,
      group: 'rides',
      placeKind: 'garage',
      unlockAt: 2
    },
    {
      id: 'atm_run',
      title: 'FrostBank ATM',
      desc: 'Use a street FrostBank ATM.',
      reward: 200,
      group: 'city',
      placeKind: 'atm',
      unlockAt: 2
    },
    {
      id: 'call_les',
      title: 'Call Les-Yeti',
      desc: 'Ring Les-Yeti in Contacts to wipe Wanted Stars.',
      reward: 250,
      group: 'phone',
      phoneApp: 'calls',
      unlockAt: 2
    },
    {
      id: 'yetiride',
      title: 'YetiRide Delivery',
      desc: 'Order a car delivered to your curb from YetiRide.',
      reward: 200,
      group: 'phone',
      phoneApp: 'rides',
      unlockAt: 1
    },
    {
      id: 'camera_snap',
      title: 'Frost City Snap',
      desc: 'Take a selfie or city photo with YetiPhone Camera.',
      reward: 150,
      group: 'phone',
      phoneApp: 'camera',
      unlockAt: 0
    },
    {
      id: 'radio_dial',
      title: 'Switch the Dial',
      desc: 'Switch Frost City radio stations in Music.',
      reward: 150,
      group: 'phone',
      phoneApp: 'music',
      unlockAt: 0
    },
    {
      id: 'yetipay_vault',
      title: 'YetiPay Vault',
      desc: 'Open YetiPay to check your $YETI vault or $LOFI VIP perk.',
      reward: 250,
      group: 'phone',
      phoneApp: 'wallet',
      unlockAt: 0
    }
  ];

  // Staggered incoming YetiPhone tips keyed by story mission index.
  const GIG_TEXTS = {
    0: [
      ['marco', 'Walk up to folks on the block and say hi. People in Frost City love to talk, and word travels fast.'],
      ['les', 'Stop by the Water Tower at Glacier Plaza when you get a minute. Lofi Foundation runs a real clean water drive there.']
    ],
    1: [
      ['marco', 'Crowd is gathering at the Snow Pitch for penalties, and Drift Night is lit on Glacier Plaza. Easy street cash.'],
      ['les', 'Need fresh threads or a ride? Hit Drip Lab, hail an Ice Cab from Maps or call YetiRide. Check Missions on your phone for Side Gigs.']
    ],
    2: [
      ['les', 'Snowline Motors just got fresh stock. You can also stash any street car in your garage to keep and mint on save.']
    ]
  };

  const BY_ID = Object.create(null);
  for (const gig of GIGS) BY_ID[gig.id] = gig;

  const api = {
    list: GIGS,
    done: new Set(),
    _sentStages: new Set(),
    _pending: [],

    get(id) {
      return BY_ID[id] || null;
    },

    isDone(id) {
      return this.done.has(id);
    },

    isUnlocked(gig, missionIndex) {
      const idx = missionIndex !== undefined
        ? missionIndex
        : (typeof Missions !== 'undefined' ? Missions.index : 0);
      return idx >= (gig.unlockAt || 0);
    },

    countDone() {
      return this.done.size;
    },

    complete(id, game) {
      const gig = BY_ID[id];
      if (!gig || this.done.has(id)) return false;
      this.done.add(id);

      const g = game || (typeof Game !== 'undefined' ? Game : null);
      if (g) {
        this._pending.push({ gig, game: g, wait: 0.6 });
        if (typeof YetiPhone !== 'undefined' && YetiPhone.open && YetiPhone.screen === 'jobs' && typeof PhoneApps !== 'undefined' && PhoneApps.drawJobs) {
          PhoneApps.drawJobs();
        }
      }
      return true;
    },

    update(dt, game) {
      if (!this._pending.length) return;
      for (let i = this._pending.length - 1; i >= 0; i--) {
        const item = this._pending[i];
        item.wait -= dt;
        if (item.wait > 0) continue;
        this._pending.splice(i, 1);
        const g = item.game || game || (typeof Game !== 'undefined' ? Game : null);
        if (!g) continue;
        g.cash += item.gig.reward;
        if (typeof Sound !== 'undefined' && Sound.sting) Sound.sting('pickup');
        if (g.hud && g.hud.notify) {
          g.hud.notify('SIDE GIG: ' + item.gig.title + ' (+$' + item.gig.reward + ')');
        }
        if (typeof YetiPhone !== 'undefined') {
          if (YetiPhone.refreshBalance) YetiPhone.refreshBalance();
          if (YetiPhone.open && YetiPhone.screen === 'jobs' && typeof PhoneApps !== 'undefined' && PhoneApps.drawJobs) {
            PhoneApps.drawJobs();
          }
        }
        if (typeof g.autosave === 'function') g.autosave();
      }
    },

    serialize() {
      return Array.from(this.done);
    },

    restore(arr) {
      this.done.clear();
      if (!Array.isArray(arr)) return;
      for (const id of arr) {
        if (BY_ID[id]) this.done.add(id);
      }
    },

    reset() {
      this.done.clear();
      this._sentStages.clear();
      this._pending = [];
    },

    onStoryProgress(missionIndex) {
      const msgs = GIG_TEXTS[missionIndex];
      if (!msgs || this._sentStages.has(missionIndex)) return;
      this._sentStages.add(missionIndex);
      if (typeof PhoneApps === 'undefined') return;
      PhoneApps.queue = (PhoneApps.queue || []).concat(msgs.map(([who, words]) => [missionIndex, who, words]));
      if (!(PhoneApps.queueT > 0)) PhoneApps.queueT = 10;
    },

    checkTexts(game) {
      if (!game || game.prologueDone === false) return;
      if (typeof Missions !== 'undefined' && Missions.active) return;
      if (typeof Cutscene !== 'undefined' && Cutscene.active) return;
      const idx = typeof Missions !== 'undefined' ? Missions.index : 0;
      if (!this._sentStages.has(0)) this.onStoryProgress(0);
      if (idx >= 1 && !this._sentStages.has(1)) this.onStoryProgress(1);
      if (idx >= 2 && !this._sentStages.has(2)) this.onStoryProgress(2);
    }
  };

  return api;
})();
