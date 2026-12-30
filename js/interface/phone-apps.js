// Yeti phone: maps, missions, music, camera, settings
// More apps for the phone in js/interface/phone.js. Each one adds its own screen and home tile, so the
// markup in index.html stays small. Everything here works with a thumb and with a mouse.

const PhoneApps = (() => {
  // Solid cut-out pictures on a 32 grid. `ink` marks the holes, which show the tile behind.
  const pic = (inner) => `<svg viewBox="0 0 32 32" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    // An old handset, laid across
    calls: pic('<path d="M3 11.5C3 7 9 5 16 5s13 2 13 6.5V15l-7 1.6-1.4-4.8c-3-.7-6.200-.7-9.200 0L10 16.600 3 15z"/><path d="M9 27v-5.500L12.500 17h7l3.500 4.500V27z"/><circle class="ink" cx="16" cy="22" r="2.600"/>'),
    // A speech bubble with yeti horns
    messages: pic('<path d="M7 8 4.500 2.500 11 6.500h10l6.500-4L25 8h3v16H15l-7 6v-6H4V8z"/><path class="ink" d="M9 12.500h14V15H9zM9 17.500h9V20H9z"/>'),
    // Folded paper map with a pin
    maps: pic('<path d="M3 8.500 11 5l10 3.500L29 5v18.500L21 27l-10-3.500L3 27z"/><path class="ink" d="M10.300 6.500h1.400V23h-1.400zM20.300 9h1.400v16.500h-1.400z"/><path class="ink" d="M16 9.500a4 4 0 0 1 4 4c0 3-4 7-4 7s-4-4-4-7a4 4 0 0 1 4-4z"/><circle cx="16" cy="13.500" r="1.500"/>'),
    // Case file
    jobs: pic('<path d="M3 6h10l2.500 3.500H29V27H3z"/><path class="ink" d="M8 14h16v2H8zM8 18.500h11v2H8z"/><path d="M20 2h6v8l-3-2-3 2z"/>'),
    // Cassette
    music: pic('<path d="M3 7h26v18H3z"/><path class="ink" d="M7 10.500h18v2H7z"/><circle class="ink" cx="10.500" cy="17.500" r="3.200"/><circle class="ink" cx="21.500" cy="17.500" r="3.200"/><circle cx="10.500" cy="17.500" r="1.200"/><circle cx="21.500" cy="17.500" r="1.200"/><path class="ink" d="M10 25l1.500-2.800h9L22 25z"/>'),
    // Boxy camera with a flash
    camera: pic('<path d="M3 10h6l2-4h7l2 4h9v16H3z"/><circle class="ink" cx="14.500" cy="18" r="5.200"/><circle cx="14.500" cy="18" r="2.600"/><path class="ink" d="M22.500 12.500H26V15h-3.500z"/>'),
    // Car from the front
    rides: pic('<path d="M8.500 6h15l3 8 2.500 2v8h-3v3h-5v-3H11v3H6v-3H3v-8l2.500-2z"/><path class="ink" d="M10.500 8.500h11l1.800 5.500H8.700zM6 17.500h5V20H6zM21 17.500h5V20h-5zM13 18h6v1.500h-6z"/>'),
    // Crate under a parachute
    supply: pic('<path d="M3 13C3 6 9 2.500 16 2.500S29 6 29 13l-6.500-2.200L16 13l-6.500-2.200z"/><path d="M4.500 13.500 12 21.500h8l7.500-8-1.300-.4-6.700 6.900H12.500L5.800 13z"/><path d="M10.500 20.500h11V30h-11z"/><path class="ink" d="M15 22.500h2V28h-2z"/>'),
    // Roof sign
    cab: pic('<path d="M4 9h24l2 14H2z"/><path d="M8 25h16v3H8zM13 5h6v2.500h-6z"/><path class="ink" d="M7 12.500h4.500V16H7zM16 12.500h4.500V16H16zM11.500 16H16v3.500h-4.500zM20.500 16H25v3.500h-4.500z"/>'),
    // Patrol star
    stats: pic('<path d="M16 2l4 7.200 8.200-.2-4.200 7 4.200 7-8.200-.2L16 30l-4-7.200-8.200.2 4.200-7-4.200-7 8.200.2z"/><path class="ink" d="M11.500 20v-4H14v4zM14.800 20v-8h2.500v8zM18 20v-5.500h2.500V20z"/>'),
    // Billfold with a clasp
    wallet: pic('<path d="M3 8.500 23 4v4h6v19H3z"/><path class="ink" d="M6 10.500h20v1.500H6z"/><path class="ink" d="M19 15h10v6H19a3 3 0 0 1 0-6z"/><circle cx="20.500" cy="18" r="1.500"/>'),
    // Spanner
    settings: pic('<path d="M27.800 9.500a7.500 7.500 0 0 1-10 7.600L9 26a3.600 3.600 0 0 1-5-5l8.900-8.800a7.500 7.500 0 0 1 9.400-9.700l-4.200 4.300.7 4 4 .7z"/><circle class="ink" cx="6.600" cy="23.400" r="1.300"/>')
  };
  const APPS = [
    { id: 'maps', name: 'Maps' },
    { id: 'jobs', name: 'Missions' },
    { id: 'music', name: 'Music' },
    { id: 'camera', name: 'Camera' },
    { id: 'settings', name: 'Settings' },
    { id: 'wallet', name: 'Wallet' }
  ];
  // Home screen order; the first two are double width
  const ORDER = ['jobs', 'messages', 'maps', 'calls', 'camera', 'music', 'cab', 'rides', 'supply', 'stats', 'settings', 'wallet'];
  const LABEL = { calls: 'Calls', messages: 'Messages', rides: 'YetiRide', supply: 'CryoDrop', cab: 'Ice Cab', stats: 'Stats' };
  const FACES = { les: 1, marco: 1, armory: 1, patrol: 1, icecab: 1, cryomed: 1, valet: 1 };

  const html = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild; };
  const dollars = (n) => '$' + Math.round(n).toLocaleString('en-US');

  // Texts that arrive as the story moves on: [mission index, thread, text]
  const STORY_TEXTS = [
    [1, 'marco', 'You really did that for my shop? Come by any time. The big slice is yours.'],
    [1, 'les', 'Heard about Marco\'s. Now Kaine knows you\'re out. Meet me downtown.'],
    [2, 'les', 'Clean plates, clean start. Cold Steel is holding something for you.'],
    [3, 'armory', 'That SMG looks good on you. Come back when you need more ammo.'],
    [3, 'les', 'Kaine is moving his ledger tonight. High heat. Be ready.'],
    [4, 'les', 'We have the book. He\'s cornered now, and cornered yetis bite.'],
    [5, 'marco', 'Viktor in cuffs! The whole street is eating free tonight.'],
    [5, 'les', 'Left you his SUV outside your place. Call it interest on two years.']
  ];

  const api = {
    waypoint: null,
    photos: [],
    snap: null,

    // Where the GPS line leads: a cab fare or a running mission first, then the pin from Maps, then the next mission.
    target() {
      if (Missions.active || YetiPhone.fare) return Missions.target;
      return this.waypoint || Missions.target;
    },

    places() {
      const NAMES = { food: 'Slice & Steam', home: 'Lofi\'s House', guns: 'Cold Steel', clothes: 'Drip Lab', spa: 'Alpine Spa', fuel: 'Gas Station', spray: 'Spray n Drive', atm: 'FrostBank ATM', cars: 'Snowline Motors', drift: 'Drift Night', pitch: 'Snow Pitch', garage: 'Your Garage', water: 'Lofi Water' };
      const WHAT = { food: 'Pizza, full health', home: 'Rest, save, wardrobe', guns: 'Guns, ammo, armor', clothes: 'Outfits', spa: 'Fur, face, body', fuel: 'Fuel, nitro, tune-up', spray: 'Repair, new paint, lose heat', atm: 'Quick cash, brings heat', cars: 'Buy and sell cars', drift: 'Drift contest on the ice', pitch: 'Penalties for cash', garage: 'The cars you own', water: 'Give clean water, for real' };
      const DOT = { food: '#f97316', home: '#4ade80', guns: '#ef4444', clothes: '#a855f7', spa: '#ec4899', fuel: '#f59e0b', spray: '#38bdf8', atm: '#94a3b8', cars: '#7dd3fc', drift: '#ff5fae', pitch: '#e6f1f9', garage: '#7dd3fc', water: '#2f8fe6' };
      const here = YetiPhone.game.focusPos();
      const list = Shops.list.map((s) => ({ id: s.id, name: NAMES[s.kind] || s.name, what: WHAT[s.kind] || '', color: DOT[s.kind] || '#38bdf8', x: s.x, z: s.z, out: s.z + 8.5 }));
      const next = !Missions.active && Missions.next;
      if (next) { const p = next.giverPos(); list.push({ id: 'mission', name: 'Next mission', what: next.title.replace(/^\d+ · /, ''), color: '#ff3d9a', x: p.x, z: p.z, out: p.z + 3 }); }
      list.push({ id: 'pier', name: 'Harbor Pier', what: 'Boats and the lighthouse', color: '#38bdf8', x: World.shoreX + 34, z: 40, out: 40 });
      if (this.spot) list.push({ ...this.spot });
      for (const p of list) p.dist = Math.hypot(p.x - here.x, p.z - here.z);
      return list.sort((a, b) => (b.id === 'mission') - (a.id === 'mission') || a.dist - b.dist);
    },

    setPin(place) {
      const g = YetiPhone.game;
      if (this.waypoint && this.waypoint.id === place.id) {
        this.waypoint = null;
      } else {
        this.waypoint = { id: place.id, x: place.x, z: place.z, name: place.name, color: 'pin' };
        g.hud.notify(`GPS set: ${place.name}`);
      }
      g.hud.routeT = 0;
      this.drawMaps();
    },

    // An Ice Cab comes to pick Lofi up (js/gameplay/cabride.js)
    ride(place) {
      if (CabRide.state === 'coming' || CabRide.state === 'waiting') { CabRide.cancel('Cab cancelled'); this.drawMaps(); return; }
      if (CabRide.order(place)) YetiPhone.toggle(false);
    },

    // ------------------------------------------------------------ screens
    build() {
      const phone = U.el('fc-phone');
      const viewport = phone && phone.querySelector('.fc-phone-viewport');
      const grid = phone && phone.querySelector('.fc-app-grid');
      if (!viewport || !grid) return;
      for (const app of APPS) {
        const view = html(`<section class="fc-phone-view" data-screen="${app.id}" aria-label="${app.name}"><header class="fc-app-nav"><button type="button" class="fc-app-back">&lsaquo; Home</button><span class="fc-app-title">${app.name}</span><span class="fc-app-spacer"></span></header><div class="fc-phone-scroll fc-app-pad" id="fc-app-${app.id}"></div></section>`);
        view.querySelector('.fc-app-back').addEventListener('click', (e) => { e.stopPropagation(); YetiPhone.navigate('home'); });
        viewport.appendChild(view);
      }
      grid.innerHTML = '';
      for (const id of ORDER) {
        const app = APPS.find((x) => x.id === id);
        const tile = html(`<button type="button" class="fc-app-tile" data-app="${id}"><span class="fc-app-icon">${ICON[id]}</span><span class="fc-app-name">${app ? app.name : LABEL[id]}</span><span class="fc-app-live"></span></button>`);
        tile.addEventListener('click', (e) => { e.stopPropagation(); if (app) this.open(id); else { this.drawOwnCars(); YetiPhone.navigate(id); if (Sound.ui) Sound.ui(); } });
        grid.appendChild(tile);
      }
      this.grid = grid;
      // The car he already owns, brought to the kerb
      const rides = phone.querySelector('[data-screen="rides"] .fc-card-list');
      if (rides) {
        const mine = html('<div class="fc-card-list fc-own-cars"></div>');
        mine.addEventListener('click', (e) => {
          const row = e.target.closest('[data-own]');
          if (!row) return;
          e.stopPropagation();
          YetiPhone.run('car:' + row.dataset.own);
        });
        this.ownCars = mine;
        this.drawOwnCars();
        rides.insertBefore(mine, rides.firstChild);
        const lift = html('<button type="button" class="fc-action-card"><div class="fc-card-info"><b>Cab with a driver</b><span>Pick a place on the map, he drops you there</span></div><em class="fc-price-chip fc-pill-blue">Map</em></button>');
        lift.addEventListener('click', (e) => { e.stopPropagation(); this.open('maps'); });
        rides.insertBefore(lift, rides.firstChild);
      }
      // A close button that is always in reach, and a tap beside the phone puts it away
      const closePhone = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        YetiPhone.toggle(false);
      };
      const close = html('<button type="button" class="fc-phone-x" aria-label="Close phone">&times;</button>');
      close.addEventListener('click', closePhone);
      close.addEventListener('touchend', closePhone, { passive: false });
      phone.appendChild(close);
      this.shade = html('<div id="fc-phone-shade" role="button" aria-label="Close phone" hidden></div>');
      this.shade.addEventListener('click', closePhone);
      this.shade.addEventListener('touchend', closePhone, { passive: false });
      phone.parentNode.insertBefore(this.shade, phone);
      this.buildCamera();
    },

    // Every car he owns, for the valet
    drawOwnCars() {
      if (this.ownCars) this.ownCars.innerHTML = Garage.phoneList(Garage.game);
    },

    open(id) {
      YetiPhone.navigate(id);
      if (Sound.ui) Sound.ui();
      this.draw(id);
    },

    draw(id) {
      const make = { maps: 'drawMaps', jobs: 'drawJobs', music: 'drawMusic', camera: 'drawCamera', settings: 'drawSettings' }[id];
      if (id === 'wallet') PhoneWallet.start();
      if (make) this[make]();
    },

    // Tiles show what is going on, so most of the time the phone needs no second tap.
    live() {
      if (!this.grid) return;
      const g = YetiPhone.game;
      const unread = YetiPhone.threads.filter((t) => t.unread);
      const next = Missions.next;
      const say = {
        jobs: Missions.active ? Missions.active.title.replace(/^\d+ · /, '') : next ? 'Next: ' + next.title.replace(/^\d+ · /, '') : 'All done',
        messages: unread.length ? `${unread.length} new · ${unread[0].sender}` : 'Nothing new',
        maps: CabRide.state === 'coming' ? 'Cab on its way' : this.waypoint ? 'To ' + this.waypoint.name : '',
        music: this.playing() ? Radio.station.name.split(' · ')[0] : '',
        cab: YetiPhone.fare ? 'On a fare' : '',
        stats: Police.wanted ? Police.wanted + (Police.wanted > 1 ? ' stars' : ' star') : '',
        camera: this.photos.length ? this.photos.length + (this.photos.length > 1 ? ' photos' : ' photo') : ''
      };
      for (const tile of this.grid.children) {
        const id = tile.dataset.app, words = say[id] || '';
        const line = tile.lastElementChild;
        if (line.textContent !== words) line.textContent = words;
        tile.classList.toggle('is-hot', (id === 'messages' && unread.length > 0) || (id === 'stats' && Police.wanted > 0) || (id === 'cab' && !!YetiPhone.fare));
        if (id === 'camera') tile.style.backgroundImage = this.photos[0] ? `linear-gradient(rgba(12,18,24,.35), rgba(12,18,24,.75)), url(${this.photos[0]})` : '';
      }
      const paper = this.photos[0];
      const home = document.querySelector('.fc-phone-view[data-screen="home"]');
      if (home && paper) home.style.setProperty('--wall', `url(${paper})`);
      void g;
    },

    face(id, initials) {
      return FACES[id] ? `<img class="fc-face" src="assets/ui/phone/${id}.jpg" alt="">` : `<span class="fc-face">${initials}</span>`;
    },

    fill(id, rows) {
      const box = U.el('fc-app-' + id);
      if (!box) return null;
      const keep = box.scrollTop;
      box.innerHTML = rows;
      box.scrollTop = keep;
      return box;
    },

    drawMaps() {
      const list = this.places();
      if (!this.pick || !list.some((p) => p.id === this.pick)) this.pick = list[0].id;
      const box = this.fill('maps', '<canvas class="fc-city" width="560" height="560" aria-label="City map"></canvas><div class="fc-place-list">' + list.map((p, i) => {
        const on = this.waypoint && this.waypoint.id === p.id, open = p.id === this.pick;
        return `<div class="fc-place${open ? ' is-open' : ''}" data-place="${i}"><div class="fc-card-info"><b>${p.name}</b><span>${p.what}</span></div><em>${Math.round(p.dist)} m</em>`
          + (open ? `<div class="fc-place-do"><button type="button" class="fc-mini-btn${on ? ' is-on' : ''}" data-gps="${i}">${on ? 'Clear GPS' : 'Set GPS'}</button><button type="button" class="fc-mini-btn is-cab" data-ride="${i}">${CabRide.state === 'coming' || CabRide.state === 'waiting' ? 'Cancel cab' : 'Cab there ' + dollars(CabRide.fare(p))}</button></div>` : '') + '</div>';
      }).join('') + '</div>');
      if (!box) return;
      const canvas = box.querySelector('canvas');
      this.paintCity(canvas, list);
      canvas.addEventListener('click', (e) => {
        e.stopPropagation();
        const r = canvas.getBoundingClientRect();
        // The square map is cropped to fill its box, so undo that first
        const scale = Math.max(r.width, r.height) / 560;
        const mx = 280 + (e.clientX - r.left - r.width / 2) / scale, my = 280 + (e.clientY - r.top - r.height / 2) / scale;
        const hit = list.map((p) => [Math.hypot(p.mx - mx, p.my - my), p]).sort((x, y) => x[0] - y[0])[0];
        if (hit[0] < 24) this.pick = hit[1].id;
        else { // anywhere else on the map becomes a place of its own
          const x = canvas.city.x(mx), z = canvas.city.z(my), edge = World.half + 6;
          if (Math.abs(x) > edge || Math.abs(z) > edge) return;
          this.spot = { id: 'spot', name: 'Marked spot', what: World.zoneName(x, z).toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()), color: '#e6f1f9', x, z, out: z };
          this.pick = 'spot';
        }
        this.drawMaps();
        this.showPick();
      });
      box.querySelectorAll('[data-place]').forEach((row) => row.addEventListener('click', (e) => { e.stopPropagation(); this.pick = list[row.dataset.place].id; this.drawMaps(); }));
      box.querySelectorAll('[data-gps]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.setPin(list[b.dataset.gps]); }));
      box.querySelectorAll('[data-ride]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.ride(list[b.dataset.ride]); }));
    },
    showPick() {
      const row = document.querySelector('#fc-app-maps .is-open');
      if (row) row.scrollIntoView({ block: 'nearest' });
    },

    // The same city drawing the radar uses, printed in the phone's own inks
    paintCity(canvas, list) {
      const hud = YetiPhone.game.hud, img = hud.mapImg, ext = hud.bounds;
      if (!img || !ext) return;
      const x = canvas.getContext('2d');
      const side = World.half * 2 + 190, cx = -45, cz = 0; // the streets and the pier
      const px = (wx) => (cx + side / 2 - wx) / side * 560, pz = (wz) => (cz + side / 2 - wz) / side * 560;
      canvas.city = { x: (m) => cx + side / 2 - m / 560 * side, z: (m) => cz + side / 2 - m / 560 * side };
      const k = img.width / (ext.x1 - ext.x0);
      x.filter = 'grayscale(1) sepia(.35) brightness(1.25) contrast(1.15)';
      x.drawImage(img, (ext.x1 - (cx + side / 2)) * k, (ext.z1 - (cz + side / 2)) * k, side * k, side * k, 0, 0, 560, 560);
      x.filter = 'none';
      const route = hud.route || [];
      if (route.length > 1) {
        x.strokeStyle = '#7dd3fc'; x.lineWidth = 9; x.lineJoin = 'round';
        x.beginPath(); route.forEach((p, i) => (i ? x.lineTo(px(p.x), pz(p.z)) : x.moveTo(px(p.x), pz(p.z)))); x.stroke();
      }
      for (const p of list) {
        p.mx = px(p.x); p.my = pz(p.z);
        const open = p.id === this.pick;
        x.fillStyle = open ? '#7dd3fc' : p.id === 'mission' ? '#e2574c' : '#e6f1f9';
        x.strokeStyle = '#0a1220'; x.lineWidth = 5;
        x.beginPath(); x.arc(p.mx, p.my, open ? 17 : 11, 0, Math.PI * 2); x.stroke(); x.fill();
      }
      const me = YetiPhone.game.focusPos();
      x.save(); x.translate(px(me.x), pz(me.z)); x.rotate(-(YetiPhone.game.driving ? YetiPhone.game.currentCar.yaw : YetiPhone.game.player.yaw));
      x.fillStyle = '#ffffff'; x.strokeStyle = '#0a1220'; x.lineWidth = 5;
      x.beginPath(); x.moveTo(0, -20); x.lineTo(14, 15); x.lineTo(0, 7); x.lineTo(-14, 15); x.closePath(); x.stroke(); x.fill(); x.restore();
    },

    drawJobs() {
      const done = Missions.index;
      const now = Missions.active;
      const storyTotal = Missions.list.length;
      const storyRows = Missions.list.map((m, i) => {
        const state = i < done ? 'is-done' : i === done ? 'is-now' : 'is-later';
        const text = i < done ? 'Done' : i === done ? (now ? 'In progress' : dollars(m.reward)) : 'Locked';
        const name = i > done ? 'Mission ' + (i + 1) : m.title.replace(/^\d+ · /, '');
        return `<div class="fc-job ${state}"><b>${i + 1}</b><div class="fc-card-info"><b>${name}</b><span>${i > done ? 'Finish the one before it' : m.subtitle}</span></div><em>${text}</em></div>`;
      }).join('');

      const gigs = typeof SideGigs !== 'undefined' ? SideGigs.list : [];
      const gigsDone = typeof SideGigs !== 'undefined' ? SideGigs.countDone() : 0;
      const rankedGigs = gigs.map((g, idx) => ({
        g,
        idx,
        unlocked: SideGigs.isUnlocked(g, done),
        done: SideGigs.isDone(g.id)
      })).sort((a, b) => {
        const rank = (x) => (x.unlocked && !x.done ? 0 : x.done ? 1 : 2);
        return rank(a) - rank(b) || a.idx - b.idx;
      });

      const gigRows = rankedGigs.map(({ g, unlocked, done: isDone }) => {
        const cls = isDone ? 'is-done' : unlocked ? 'is-open' : 'is-locked';
        let actHtml = '';
        if (isDone) {
          actHtml = '<span class="fc-gig-check" aria-label="Completed">&#10003;</span>';
        } else if (!unlocked) {
          actHtml = `<span class="fc-gig-lock">Ch. 0${g.unlockAt}</span>`;
        } else {
          const btn = g.placeKind
            ? `<button type="button" class="fc-gig-btn" data-gig-gps="${g.id}">GPS</button>`
            : g.phoneApp
              ? `<button type="button" class="fc-gig-btn is-app" data-gig-app="${g.phoneApp}">Open</button>`
              : '';
          actHtml = `<span class="fc-gig-pay">+${dollars(g.reward)}</span>${btn}`;
        }
        return `<div class="fc-gig ${cls}"><div class="fc-card-info"><b>${g.title}</b><span>${g.desc}</span></div><div class="fc-gig-act">${actHtml}</div></div>`;
      }).join('');

      const next = Missions.next;
      const tip = !next ? 'Frost City is yours. Knock out the remaining Side Gigs around town.' : now ? 'Follow the line on your radar.' : next.hint;
      const box = this.fill(
        'jobs',
        `<div class="fc-job-tip">${tip}</div>`
        + (next && !now ? '<button type="button" class="fc-primary-cta" data-go>Set GPS to next mission</button>' : '')
        + `<div class="fc-jobs-wrap">`
        + `<div class="fc-jobs-head is-story"><span>MAIN STORY</span><em>${Math.min(done, storyTotal)} / ${storyTotal}</em></div>`
        + `<div class="fc-card-list fc-jobs">${storyRows}</div>`
        + `<div class="fc-jobs-head is-gigs"><span>SIDE GIGS</span><em>${gigsDone} / ${gigs.length}</em></div>`
        + `<div class="fc-card-list fc-gigs">${gigRows}</div>`
        + `</div>`
      );
      if (!box) return;
      const go = box.querySelector('[data-go]');
      if (go) {
        go.addEventListener('click', (e) => {
          e.stopPropagation();
          this.waypoint = null;
          YetiPhone.game.hud.routeT = 0;
          YetiPhone.game.hud.notify('GPS set: next mission');
          YetiPhone.toggle(false);
        });
      }
      box.querySelectorAll('[data-gig-gps]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const gig = typeof SideGigs !== 'undefined' && SideGigs.get(btn.dataset.gigGps);
          if (!gig || !gig.placeKind) return;
          const here = YetiPhone.game.focusPos();
          const matches = Shops.list
            .filter((s) => s.kind === gig.placeKind)
            .sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z));
          const spot = matches[0];
          if (!spot) return;
          this.waypoint = { id: spot.id, x: spot.x, z: spot.z, name: gig.title, color: 'pin' };
          YetiPhone.game.hud.routeT = 0;
          YetiPhone.game.hud.notify(`GPS set: ${gig.title}`);
          if (Sound.ui) Sound.ui();
          YetiPhone.toggle(false);
        });
      });
      box.querySelectorAll('[data-gig-app]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const appId = btn.dataset.gigApp;
          if (!appId) return;
          if (APPS.some((a) => a.id === appId)) {
            this.open(appId);
          } else {
            this.drawOwnCars();
            YetiPhone.navigate(appId);
            if (appId === 'calls') YetiPhone.setCallsTab('contacts');
            if (Sound.ui) Sound.ui();
          }
        });
      });
    },

    drawMusic() {
      const driving = YetiPhone.game.driving;
      const box = this.fill('music', FROST_RADIO_DIAL.map((st, i) => {
        const on = st.off ? !this.playing() : this.playing() && Radio.index === i;
        const [name, kind] = st.name.split(' · ');
        return `<button type="button" class="fc-station${on ? ' is-on' : ''}" data-st="${i}">${st.off ? '<span class="fc-tape is-off"></span>' : `<span class="fc-tape">${ICON.music}</span>`}<div class="fc-card-info"><b>${st.off ? 'Music off' : name}</b><span>${st.off ? 'Just the city' : kind || st.genre || 'Radio'}</span></div>${on && !st.off ? '<span class="fc-eq">On air</span>' : ''}</button>`;
      }).join('') + `<div class="fc-ios-footnote">${driving ? 'Plays on the car radio.' : 'Plays in your headphones while you walk.'}</div>`);
      if (!box) return;
      box.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.st), st = FROST_RADIO_DIAL[i];
        this.onFoot = !st.off;
        Radio.next(i - Radio.index);
        if (typeof SideGigs !== 'undefined') SideGigs.complete('radio_dial', YetiPhone.game);
        this.drawMusic();
      }));
    },
    playing() { return !Radio.station.off && (YetiPhone.game.driving || !!this.onFoot); },

    drawSettings() {
      const g = YetiPhone.game;
      const seg = (label, attr, options, current) => `<div class="fc-set-row"><span>${label}</span><div class="fc-set-seg">${options.map(([v, t]) => `<button type="button" data-set="${attr}" data-v="${v}" class="${String(v) === String(current) ? 'is-on' : ''}">${t}</button>`).join('')}</div></div>`;
      const phone = typeof TouchControls !== 'undefined' && TouchControls.isPhone();
      const press = (sel) => { const twin = document.querySelector(sel); if (twin) twin.click(); };
      const box = this.fill('settings', '<div class="fc-stat-card">'
        + seg('Graphics', 'gfx', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], g.quality)
        + (phone ? seg('Frame rate', 'fps', [[30, '30 cooler'], [60, '60 smoother']], FrameRate.cap) : '')
        + seg('Sound', 'snd', [[1, 'On'], [0, 'Off']], Sound.muted ? 0 : 1)
        + seg('Always sprint', 'run', [[1, 'On'], [0, 'Off']], g.autoSprint ? 1 : 0)
        + '</div><button type="button" class="fc-primary-cta" data-keys>Controls</button><button type="button" class="fc-primary-cta" data-save>Save game</button>');
      if (!box) return;
      box.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const v = b.dataset.v;
        if (b.dataset.set === 'gfx') press(`.fc-gfx-btn[data-fc-gfx="${v}"]`);
        else if (b.dataset.set === 'fps') press(`.fc-gfx-btn[data-fc-fps="${v}"]`);
        else if (b.dataset.set === 'snd') Sound.setMuted(v === '0');
        else if (!!g.autoSprint !== (v === '1')) press('#fc-autosprint');
        this.drawSettings();
      }));
      box.querySelector('[data-keys]').addEventListener('click', (e) => {
        e.stopPropagation();
        YetiPhone.toggle(false);
        g.setPaused(true);
        press('[data-fc-tab="controls"]');
      });
      box.querySelector('[data-save]').addEventListener('click', async (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        g.save();
        btn.disabled = true;
        btn.textContent = 'Syncing to Sui…';
        const sync = g.syncOnChain ? await g.syncOnChain() : null;
        btn.disabled = false;
        btn.textContent = 'Save game';
        g.hud.notify(sync && sync.synced ? `Saved & synced ${sync.actions} change${sync.actions === 1 ? '' : 's'} to Sui` : 'Game saved');
      });
    },

    // ------------------------------------------------------------ camera
    drawCamera() {
      const box = this.fill('camera', '<div class="fc-cam-row"><button type="button" class="fc-primary-cta" data-cam="self">Selfie</button><button type="button" class="fc-primary-cta" data-cam="view">Take a photo</button></div>'
        + (this.photos.length ? '<div class="fc-shots">' + this.photos.map((p, i) => `<button type="button" data-shot="${i}"><img src="${p}" alt="Photo ${i + 1}"></button>`).join('') + '</div>' : '<div class="fc-ios-footnote">Your photos show up here. Open one to save it to your device.</div>'));
      if (!box) return;
      box.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.startCamera(b.dataset.cam === 'self'); }));
      box.querySelectorAll('[data-shot]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.sharePhoto(this.photos[b.dataset.shot]); }));
    },

    buildCamera() {
      this.finder = html('<div id="fc-finder" hidden><div class="fc-finder-frame"><i></i><i></i><i></i><i></i></div>'
        + '<div class="fc-finder-bar"><button type="button" data-f="close">Done</button><button type="button" data-f="shoot" aria-label="Take photo"></button><button type="button" data-f="flip">Flip</button></div></div>');
      document.body.appendChild(this.finder);
      this.finder.addEventListener('click', (e) => {
        const what = e.target.dataset.f;
        if (!what) return;
        e.stopPropagation();
        if (what === 'close') this.stopCamera(true);
        else if (what === 'flip') this.startCamera(!this.snap.selfie);
        else this.shoot();
      });
      // Drag to aim
      let last = null;
      this.finder.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; });
      this.finder.addEventListener('pointermove', (e) => {
        if (!last || !this.snap) return;
        const g = YetiPhone.game;
        this.snap.yaw -= (e.clientX - last[0]) * 0.005 * (this.snap.selfie ? -1 : 1);
        this.snap.pitch = U.clamp(this.snap.pitch + (e.clientY - last[1]) * 0.004, -0.6, 0.6);
        last = [e.clientX, e.clientY];
        g.keys = {};
      });
      for (const end of ['pointerup', 'pointercancel']) this.finder.addEventListener(end, () => { last = null; });
      window.addEventListener('keydown', (e) => {
        if (!this.snap) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === 'Escape' || Controls.is('phone', e.code)) this.stopCamera(true);
        else if (e.code === 'Space' || e.code === 'Enter') this.shoot();
        else if (e.code === 'KeyF') this.startCamera(!this.snap.selfie);
      }, true);
    },

    startCamera(selfie) {
      const g = YetiPhone.game;
      if (g.driving) return void g.hud.notify('Get out of the car to take photos');
      if (YetiPhone.open) YetiPhone.toggle(false, true);
      this.snap = { selfie, yaw: selfie ? 0 : g.camYaw, pitch: 0, t: 0 };
      g.keys = {};
      this.finder.hidden = false;
      document.body.classList.add('is-snapping');
    },

    stopCamera(back) {
      this.snap = null;
      this.finder.hidden = true;
      document.body.classList.remove('is-snapping');
      YetiPhone.game.player.setVisible(true);
      if (back) { YetiPhone.toggle(true); this.open('camera'); }
    },

    // Called by Game.updateCamera while the camera app is up
    aim(cam, hero) {
      const s = this.snap;
      const y = hero.pos.y;
      if (s.selfie) {
        const a = hero.yaw + 0.22 + s.yaw;
        cam.position.set(hero.pos.x + Math.sin(a) * 1.25, y + 1.72 + s.pitch * 0.8, hero.pos.z + Math.cos(a) * 1.25);
        cam.lookAt(hero.pos.x, y + 1.62, hero.pos.z);
      } else {
        cam.position.set(hero.pos.x, y + 1.72, hero.pos.z);
        cam.lookAt(hero.pos.x + Math.sin(s.yaw), y + 1.72 - s.pitch, hero.pos.z + Math.cos(s.yaw));
      }
      if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); }
    },

    shoot() {
      const g = YetiPhone.game;
      const wide = g.renderer.domElement;
      g._renderFrame(g.elapsed); // the picture is only readable right after it is drawn
      const w = Math.min(1280, wide.width), h = Math.round(w * wide.height / wide.width);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(wide, 0, 0, w, h);
      this.photos.unshift(c.toDataURL('image/jpeg', 0.88));
      this.photos.length = Math.min(this.photos.length, 8);
      if (Sound.ui) Sound.ui();
      this.finder.classList.remove('is-flash');
      void this.finder.offsetWidth;
      this.finder.classList.add('is-flash');
      if (typeof SideGigs !== 'undefined') SideGigs.complete('camera_snap', g);
    },

    async sharePhoto(url) {
      const name = 'frost-city.jpg';
      try {
        const file = new File([await (await fetch(url)).blob()], name, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
      const a = document.createElement('a');
      a.href = url; a.download = name;
      a.click();
    },

    // ------------------------------------------------------------ news
    text(threadId, words) {
      const t = YetiPhone.threads.find((x) => x.id === threadId);
      if (!t) return;
      t.time = YetiPhone._nowStamp();
      t.messages.push({ from: 'in', text: words, time: t.time });
      t.unread = true;
      YetiPhone.threads = [t, ...YetiPhone.threads.filter((x) => x !== t)];
      YetiPhone.renderMessages();
      YetiPhone.updateUnreadBadge();
      if (YetiPhone.game.hud) YetiPhone.game.hud.notify(`New message from ${t.sender}`);
    },

    update(dt) {
      const g = YetiPhone.game;
      // Selfie: arm out towards the camera
      if (this.snap) {
        this.snap.t += dt;
        const hero = g.player;
        if (this.snap.selfie) Story.kit.GESTURES.selfie(hero.rig.b, Math.min(1, this.snap.t * 4), g.elapsed);
        hero.setVisible(this.snap.selfie);
        if (g.player.dead || Cutscene.active || Police.busting > 0) this.stopCamera(false);
      }
      if (this.waypoint) {
        const at = g.focusPos();
        if (Math.hypot(at.x - this.waypoint.x, at.z - this.waypoint.z) < 11) {
          g.hud.notify(`You have arrived: ${this.waypoint.name}`);
          this.waypoint = null;
          g.hud.routeT = 0;
        }
      }
      if (this.seenIndex === undefined || Missions.index < this.seenIndex) this.seenIndex = Missions.index;
      if (Missions.index > this.seenIndex && !Missions.active && !Cutscene.active) {
        this.seenIndex++;
        this.queue = (this.queue || []).concat(STORY_TEXTS.filter(([i]) => i === this.seenIndex));
        this.queueT = 7;
      }
      if (typeof SideGigs !== 'undefined' && SideGigs.checkTexts) {
        SideGigs.checkTexts(g);
      }
      if (this.queue && this.queue.length) {
        this.queueT -= dt;
        if (this.queueT <= 0) { const [, who, words] = this.queue.shift(); this.text(who, words); this.queueT = 6; }
      }
    }
  };

  Story.kit.GESTURES.selfie = (b, w) => {
    const { turn } = Story.kit;
    turn(b.shoulderR, -1.42, 0.05, -0.12, w); turn(b.elbowR, -0.10, 0, 0, w); turn(b.wristR, -0.35, 0, 0, w);
    turn(b.shoulderL, -0.35, 0, 0.55, w); turn(b.elbowL, -1.9, 0, 0, w);
    turn(b.head, -0.04, 0.18, 0.10, w);
  };

  return api;
})();
