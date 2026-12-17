// Voices of frost city
// Plays recorded lines when they fit: Lofi, people on the street, officers, Black Ice, and the shopkeepers.
// Everybody works through all their lines for a situation before repeating one.

const Speech = (() => {
  const FOLDER = 'assets/audio/voices/';
  const NAMES = { lofi: 'Lofi', dealer: 'Dealer', marco: 'Marco', cabbie: 'Cab driver', viktor: 'Viktor' }; // these get captions
  const PEOPLE = { tasha: 'Young lady', denise: 'Lady', nana: 'Old lady', kev: 'Young man', mike: 'Big man', gramps: 'Old man' };
  const WOMEN = ['tasha', 'denise', 'nana'], MEN = ['kev', 'mike', 'gramps'];
  const HEAR = 26;        // metres at which street voices fade out
  const KEEP = 70;        // recordings held in memory
  const VOLUME_KEY = 'gya_voicevol';

  const clips = new Map(); // file -> Promise of a buffer, oldest first
  const bags = {};         // lines not used yet, per speaker and situation
  const playing = [];      // { who, actor, until }
  const now = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);

  function load(file) {
    if (clips.has(file)) { const c = clips.get(file); clips.delete(file); clips.set(file, c); return c; }
    const c = fetch(FOLDER + file + '.mp3')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((buf) => new Promise((ok, no) => { const p = Sound.ctx.decodeAudioData(buf, ok, no); if (p && p.catch) p.catch(() => {}); }))
      .catch(() => null);
    clips.set(file, c);
    if (clips.size > KEEP) clips.delete(clips.keys().next().value);
    return c;
  }

  function draw(who, what, line) {
    const lines = SPEECH_LINES[who] && SPEECH_LINES[who][what];
    if (!lines) return null;
    const key = who + '_' + what;
    if (line !== undefined) return { text: lines[line], file: `${key}_${line + 1}` };
    if (!bags[key] || !bags[key].length) bags[key] = lines.map((_, i) => i).sort(() => Math.random() - 0.5);
    const i = bags[key].pop();
    return { text: lines[i], file: `${key}_${i + 1}` };
  }

  let captionTimer = null;
  function caption(name, text, seconds) {
    if (!U.hasDOM()) return;
    let box = U.el('fc-caption');
    if (!box) { box = document.createElement('div'); box.id = 'fc-caption'; document.body.appendChild(box); }
    box.innerHTML = `<b>${name}:</b> ${text}`;
    box.classList.toggle('is-up', !!Game.driving); // clear of the speedometer
    box.classList.add('is-in');
    clearTimeout(captionTimer);
    captionTimer = setTimeout(() => box.classList.remove('is-in'), seconds * 1000);
  }

  const api = {
    volume: 1,
    PEOPLE,
    time: now,
    last: null,       // what was said last, for tests
    _next: {},        // earliest time a speaker may talk again
    _was: { wanted: 0 },
    fitT: 0,

    // Forgets who is talking and who has just talked
    reset() { playing.length = 0; this._next = {}; },

    init() {
      try { const v = localStorage.getItem(VOLUME_KEY); if (v !== null) this.volume = U.clamp(Number(v), 0, 1); } catch (_) {}
      const slider = U.el('fc-voicevol');
      if (!slider) return;
      slider.value = Math.round(this.volume * 100);
      slider.addEventListener('input', () => {
        this.volume = slider.value / 100;
        try { localStorage.setItem(VOLUME_KEY, String(this.volume)); } catch (_) {}
      });
    },

    // Gives a new citizen a voice that suits him, and grey fur to go with the old ones
    cast(look, role, rand) {
      if (role === 'cop') return 'cop';
      const voice = (look.female ? WOMEN : MEN)[Math.floor(rand() * 3)];
      if (voice === 'nana' || voice === 'gramps') Object.assign(look, { fur: 0xc6c9ce, halo: false, ninjaBand: false, headband: false, chain: false, cap: false, fat: 0 });
      return voice;
    },
    voiceOf(ped) { return ped.cabbie ? 'cabbie' : ped.missionEnemy ? (ped.look.boss ? '' : 'thug') : ped.voice; },

    // Someone on the street. Quiet when far off, when two are talking already, or when he has just spoken.
    ped(ped, what, chance = 1) {
      const who = this.voiceOf(ped);
      if (!who || (ped.dead && what !== 'down') || Math.random() > chance) return false;
      const t = now(), dist = ped.pos.distanceTo(Game.focusPos());
      if (dist > HEAR || (ped.quietUntil || 0) > t) return false;
      const others = playing.filter((p) => p.until > t && p.who !== 'lofi');
      if (others.length >= 2 || others.some((p) => p.who === who)) return false;
      if (!this.say(who, what, { actor: ped, dist })) return false;
      ped.quietUntil = t + 4;
      return true;
    },

    lofi(what, { chance = 1, every = 20, urgent = false } = {}) {
      const t = now();
      if (Math.random() > chance || Game.player.dead) return false;
      if ((this._next['lofi_' + what] || 0) > t || (!urgent && (this._next.lofi || 0) > t)) return false;
      if (!this.say('lofi', what, { actor: Game.player })) return false;
      this._next['lofi_' + what] = t + every;
      this._next.lofi = t + 5;
      return true;
    },

    // One recorded line. Returns false when there is nothing to say or nobody could hear it.
    say(who, what, { actor = null, dist = 0, line: index, name } = {}) {
      const line = draw(who, what, index);
      if (!line) return false;
      this.last = { who, what, text: line.text };
      const guess = 0.7 + line.text.length * 0.062, entry = { who, actor, until: now() + guess };
      playing.push(entry);
      while (playing.length > 6) playing.shift();
      if (NAMES[who] || name) caption(NAMES[who] || name, line.text, guess + 0.9);
      if (!Sound.ctx || Sound.muted || !this.volume || typeof fetch === 'undefined') return true;
      const asked = now();
      load(line.file).then((clip) => {
        if (!clip && !NAMES[who] && !name && PEOPLE[who]) caption(PEOPLE[who], line.text, guess + 0.9); // not recorded: show the words
        if (!clip || now() - asked > 1.6) return; // arrived too late to make sense
        entry.until = now() + clip.duration;
        entry.from = now();
        const ac = Sound.ctx, src = ac.createBufferSource(), gain = ac.createGain();
        src.buffer = clip;
        if (actor && actor.voiceRate) src.playbackRate.value = actor.voiceRate;
        const scene = Cutscene.active;
        const master = scene ? (Cutscene._savedMasterVol === null || Cutscene._savedMasterVol === undefined ? Sound.volume : Cutscene._savedMasterVol) : 1;
        gain.gain.value = this.volume * master * (who === 'lofi' ? 1.15 : 1.25) / (1 + (dist / 9) ** 2);
        let out = gain;
        if (dist > 1 && actor && ac.createStereoPanner) {
          const cam = Game.camera.position, pan = ac.createStereoPanner();
          pan.pan.value = U.clamp(-Math.sin(Math.atan2(actor.pos.x - cam.x, actor.pos.z - cam.z) - Game.camYaw) * 0.7, -1, 1);
          gain.connect(pan);
          out = pan;
        }
        src.connect(gain);
        out.connect(scene ? ac.destination : Sound.sfx); // a scene turns the game's own sound down
        src.start();
      });
      return true;
    },

    // People only talk to somebody on foot. In a car he hears what concerns the car.
    inCar() { return Game.driving || CabRide.inside; },

    // How far the mouth of this person is open right now
    mouth(actor) {
      const t = now();
      const p = playing.find((x) => x.actor === actor && x.until > t);
      return p ? 0.35 + 0.65 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3 + 1)) : 0;
    },

    // ---------------------------------------------------- shops and scenes
    scene(id, data) {
      const later = (s, f) => setTimeout(f, s * 1000);
      if (!U.hasDOM()) return;
      const lofi = (what, s) => later(s, () => this.lofi(what, { every: 0, urgent: true }));
      if (id === 'eat') {
        this.say('marco', (Game.player.look.fat || 0) > 0.3 ? 'fat' : 'serve');
        lofi('eat', 4.3);
        this.ate = true;
      } else if (id === 'fuel') lofi('fill', 2.6);
      else if (id === 'spa') lofi('spa', 4.4);
      else if (id === 'spray') lofi('spray', 4.4);
      else if (id === 'clothes') { this.fitT = 120; lofi('clothes', 3); }
      else if (id === 'sleep') lofi('sleep', 3);
      else if (id === 'guns' && !data.armor) lofi('gun', 2.2);
      else if (id === 'car') { this.say('dealer', 'sold'); lofi('newcar', 4.2); }
    },

    // ---------------------------------------------------- watching the game
    update(dt) {
      this.fitT = Math.max(0, this.fitT - dt);
      this._t = (this._t || 0) - dt;
      if (this._t > 0) return;
      this._t = 0.2;
      const g = Game, hero = g.player, was = this._was, t = now();
      if ((typeof Cutscene !== 'undefined' && Cutscene.active) || hero.dead || !g.running) { was.wanted = Police.wanted; return; }
      const at = g.focusPos(), car = g.driving ? g.currentCar : null;

      // Police
      if (Police.wanted !== was.wanted) {
        if (was.wanted === 0) { if (!this.cop('spot', 45)) this.lofi('star1', { chance: 0.7, every: 60 }); }
        else if (Police.wanted >= 3 && was.wanted < 3) this.lofi('star3', { every: 60 });
        else if (Police.wanted === 0 && !this.cop('lost', 40)) this.lofi('lost', { every: 30 });
        was.wanted = Police.wanted;
        this._cop = t + 5;
      } else if (Police.wanted > 0 && t > (this._cop || 0)) {
        this._cop = t + 6 + Math.random() * 5;
        this.cop(car ? 'car' : t - (Police.shotAt || -99) < 3 ? 'shoot' : 'chase', 24);
      } else if (!Police.wanted && t > (this._idle || 20)) {
        this._idle = t + 25 + Math.random() * 25;
        const cop = g.peds.find((p) => p.kind === 'cop' && !p.dead && p.pos.distanceTo(at) < 5 && !this.inCar());
        if (cop) this.ped(cop, 'idle');
      }

      if (car) { this.lastCar = car; this.gotOut = t; }

      // Lofi himself
      if (hero.swimming && !was.swim) this.lofi('swim', { every: 45 });
      if (was.swim && !hero.swimming) this.lofi('climb', { chance: 0.6, every: 45 });
      was.swim = hero.swimming;
      was.air = car && car.airborne ? (was.air || 0) + 0.2 : 0;
      if (was.air > 0.75) this.lofi('jump', { every: 12 });
      const moving = car ? Math.abs(car.speed) > 1 : Math.hypot(hero.vel.x, hero.vel.z) > 0.4;
      was.still = moving || CabRide.riding ? 0 : (was.still || 0) + 0.2;
      if (was.still > 28) { was.still = -60; this.lofi('cold', { every: 90 }); }
      const fare = YetiPhone.fare ? YetiPhone.fare.stage : '';
      if (fare === 'dropoff' && was.fare !== 'dropoff') this.lofi('cab', { every: 0 });
      if (fare === 'exiting' && was.fare !== 'exiting') this.lofi('cabend', { every: 0 });
      was.fare = fare;

      // People he passes
      for (const p of g.peds) {
        if (p.dead || p.inCar || p.kind === 'cop' || p.missionEnemy) continue;
        const dx = p.pos.x - at.x, dz = p.pos.z - at.z, gap = dx * dx + dz * dz;
        if (gap > 14) continue;
        if (car) { // only somebody he is about to run over
          const s = Math.sin(car.yaw), c = Math.cos(car.yaw), way = Math.sign(car.speed) || 1;
          if (Math.abs(car.speed) > 7 && (dx * s + dz * c) * way > 0 && Math.abs(dx * c - dz * s) < car.halfW + 0.5) this.ped(p, 'near', 0.8);
          continue;
        }
        if (!car && moving && gap < 0.75 && t > (this._bump || 0) && !CabRide.riding && (p.state === 'walk' || p.state === 'hangout')) {
          this._bump = t + 9;
          if (Math.random() < 0.5) this.lofi('bump', { every: 14 }); else this.ped(p, 'bump');
        }
      }

      // Black Ice: the last man standing gets nervous
      const crew = Missions.active && Missions.data && (Missions.data.rivals || Missions.data.crew);
      const left = Array.isArray(crew) ? crew.filter((p) => p && !p.dead) : [];
      if (left.length > 1 && t > (this._crew || 0)) { this._crew = t + 9 + Math.random() * 6; this.ped(U.pick(left), Math.random() < 0.5 ? 'fight' : 'near'); }
      if (left.length === 1 && was.crew > 1) this.ped(left[0], 'last');
      if (Array.isArray(crew) && !left.length && was.crew === 1) this.lofi('win', { every: 0 });
      was.crew = left.length;

      // Marco sees him come in and leave
      const diner = Shops.list.find((s) => s.kind === 'food');
      if (diner && !car) {
        const d = Math.hypot(diner.x - at.x, diner.z - at.z);
        if (d < 6.5 && !was.diner) { was.diner = true; if (t > (this._marco || 0)) { this._marco = t + 60; this.say('marco', 'hello'); } }
        if (d > 10 && was.diner) { was.diner = false; if (this.ate) { this.ate = false; this.say('marco', 'bye', { dist: 6 }); } }
      }
    },

    cop(what, reach) {
      const at = Game.focusPos();
      const near = [...Police.cops, ...Game.peds.filter((p) => p.kind === 'cop')].filter((c) => !c.dead && c.pos.distanceTo(at) < Math.min(reach, HEAR)).sort((a, b) => a.pos.distanceTo(at) - b.pos.distanceTo(at))[0];
      return near ? this.ped(near, what) : false;
    },

    // What a passer-by says when nothing is wrong
    chat(ped) {
      const g = Game, near = g.cars.find((v) => v === this.lastCar && v.pos.distanceTo(g.player.pos) < 9);
      const car = near && now() - (this.gotOut || -99) < 25 ? near : null; // the car he just stepped out of
      const night = Env.hours > 20.5 || Env.hours < 5.5;
      const fine = car && (car === g.heroCar || car.owned || car.type === 'sport') && Math.abs(car.speed) < 1;
      const what = Police.wanted > 0 ? 'cops' : fine ? 'nicecar' : this.fitT > 0 && !car ? 'fit'
        : ped.manner === 'rude' && !car && Math.random() < 0.6 ? 'sneer'
        : U.pick(['greet', 'greet', 'phone', 'phone', night ? 'night' : 'greet', Weather.rain > 0.25 ? 'snow' : 'phone']);
      if (this.ped(ped, what) && what === 'fit') this.fitT = 0;
    },
    caption
  };
  return api;
})();
