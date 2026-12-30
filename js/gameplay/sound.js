// Frost City Audio Engine & Live Radio
// Uses real sampled audio for vehicle engines, drift/braking, doors, horns, pass-bys,
// crashes, explosions, police sirens, firearms, reloads, punches, and surface-aware
// footsteps (snow, wood, concrete). Keeps ocean surf ambience and Frost City FM radio.

function _midiToHz(midiNote) {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

const SHARED_RADIO_ADS = [
  'assets/audio/radio/voices/ad_spray.mp3',
  'assets/audio/radio/voices/ad_pizza.mp3',
  'assets/audio/radio/voices/ad_drip.mp3',
  'assets/audio/radio/voices/ad_guns.mp3'
];

const FROST_RADIO_DIAL = [
  {
    name: 'ICE BLOCK 99 · HIP-HOP',
    genre: 'FROST HIP-HOP',
    bpm: 92,
    root: 50,
    prog: [[0, 3, 7], [0, 3, 7], [-2, 2, 5], [-4, 0, 3]],
    scale: [0, 3, 5, 6, 7, 10],
    style: 'hiphop',
    tracks: [
      'assets/audio/radio/music/hiphop_1.mp3',
      'assets/audio/radio/music/hiphop_2.mp3',
      'assets/audio/radio/music/hiphop_3.mp3'
    ],
    voices: [
      'assets/audio/radio/voices/hiphop_id_1.mp3',
      'assets/audio/radio/voices/banter_hiphop_1.mp3',
      'assets/audio/radio/voices/hiphop_promo.mp3'
    ]
  },
  {
    name: 'GLACIER FM 86.6',
    genre: 'ARCTIC SYNTHWAVE',
    bpm: 100,
    root: 57,
    prog: [[0, 3, 7], [-4, 0, 3], [-9, -5, -2], [-2, 2, 5]],
    scale: [0, 3, 5, 7, 10],
    style: 'synth',
    tracks: [
      'assets/audio/radio/music/glacier_1.mp3',
      'assets/audio/radio/music/glacier_2.mp3',
      'assets/audio/radio/music/glacier_3.mp3',
      'assets/audio/radio/music/glacier_4.mp3',
      'assets/audio/radio/music/glacier_5.mp3'
    ],
    voices: [
      'assets/audio/radio/voices/glacier_id_1.mp3',
      'assets/audio/radio/voices/banter_glacier_1.mp3',
      'assets/audio/radio/voices/glacier_news.mp3'
    ]
  },
  {
    name: 'LOFI 104 · FROST CHILL',
    genre: 'YETI LO-FI',
    bpm: 82,
    root: 62,
    prog: [[0, 3, 7, 10], [5, 9, 12, 15], [-2, 2, 5, 9], [-3, 0, 3, 7]],
    scale: [0, 2, 3, 7, 9],
    style: 'lofi',
    tracks: [
      'assets/audio/radio/music/lofi_1.mp3',
      'assets/audio/radio/music/lofi_2.mp3',
      'assets/audio/radio/music/lofi_3.mp3',
      'assets/audio/radio/music/lofi_4.mp3',
      'assets/audio/radio/music/lofi_5.mp3',
      'assets/audio/radio/music/lofi_6.mp3',
      'assets/audio/radio/music/lofi_7.mp3',
      'assets/audio/radio/music/lofi_8.mp3',
      'assets/audio/radio/music/lofi_9.mp3'
    ],
    voices: [
      'assets/audio/radio/voices/lofi_id_1.mp3',
      'assets/audio/radio/voices/lofi_chatter.mp3'
    ]
  },
  {
    name: 'AURORA 92 · CLUB',
    genre: 'AFROBEATS & CLUB',
    bpm: 120,
    root: 53,
    prog: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]],
    scale: [0, 2, 3, 5, 7, 10],
    style: 'disco',
    tracks: [
      'assets/audio/radio/music/aurora_1.mp3',
      'assets/audio/radio/music/aurora_2.mp3',
      'assets/audio/radio/music/aurora_3.mp3',
      'assets/audio/radio/music/aurora_4.mp3',
      'assets/audio/radio/music/aurora_5.mp3',
      'assets/audio/radio/music/aurora_6.mp3',
      'assets/audio/radio/music/aurora_7.mp3'
    ],
    voices: [
      'assets/audio/radio/voices/aurora_id_1.mp3',
      'assets/audio/radio/voices/banter_aurora_1.mp3',
      'assets/audio/radio/voices/aurora_football.mp3'
    ]
  },
  { name: 'RADIO OFF', off: true }
];

const FROST_STINGERS = {
  pass: [
    [523, 0],
    [659, 0.12],
    [784, 0.24],
    [1047, 0.36],
    [784, 0.6],
    [1047, 0.72]
  ],
  fail: [
    [392, 0],
    [349, 0.2],
    [311, 0.4],
    [262, 0.7]
  ],
  cash: [
    [1319, 0],
    [1760, 0.07]
  ],
  wasted: [
    [110, 0],
    [104, 0.5],
    [98, 1.0]
  ],
  start: [
    [392, 0],
    [523, 0.15],
    [659, 0.3]
  ],
  pickup: [
    [880, 0],
    [1175, 0.06],
    [1568, 0.12]
  ]
};

const Radio = {
  index: 0,
  active: false,
  policeMode: false,
  step: 0,
  nextTime: 0,
  _cache: new Map(),
  _trackSrc: null,
  _voiceSrc: null,
  _trackIdx: 0,
  _voiceIdx: 0,
  _adIdx: 0,
  _talking: false,
  _nextBreakAt: 0,
  _nextScannerAt: 0,
  _scannerIdx: 0,

  get station() {
    if (this.policeMode) return { name: 'FROST PATROL SCANNER', genre: 'DISPATCH', police: true };
    return FROST_RADIO_DIAL[this.index];
  },

  init(audioEngine) {
    this.A = audioEngine;
    this.c = audioEngine.ctx;

    this.musicBed = this.c.createGain();
    this.musicBed.gain.value = 1.0;

    this.bus = this.c.createGain();
    this.bus.gain.value = 0.9;

    this.filter = this.c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 18000;
    this.bus.connect(this.filter).connect(this.musicBed).connect(audioEngine.music);

    this.trackGain = this.c.createGain();
    this.trackGain.gain.value = 0.85;
    this.trackGain.connect(this.musicBed);

    this.voiceGain = this.c.createGain();
    this.voiceGain.gain.value = 1.15;
    this.voiceGain.connect(audioEngine.music);

    this.send = this.c.createGain();
    this.send.gain.value = 0.5;
    this.bus.connect(this.send).connect(audioEngine.reverb);

    const seed = 42;
    this.rng = U.seeded(seed);
    this.timer = setInterval(() => { this.schedule(); }, 25);
  },

  async _loadClip(url) {
    if (!this.c || typeof fetch === 'undefined') return null;
    if (this._cache.has(url)) return this._cache.get(url);
    const job = (async () => {
      try {
        const resp = await fetch(url);
        if (!resp.ok) {
          this._cache.delete(url);
          return null;
        }
        return await this.c.decodeAudioData(await resp.arrayBuffer());
      } catch (_) {
        this._cache.delete(url);
        return null;
      }
    })();
    this._cache.set(url, job);
    return job;
  },

  _tuneStatic() {
    if (!this.c || !this.A) return;
    const now = this.c.currentTime;
    const src = this.A.noise(false);
    const bpf = this.c.createBiquadFilter();
    const g = this.c.createGain();
    bpf.type = 'bandpass';
    bpf.frequency.value = 2600;
    bpf.Q.value = 1.4;
    src.connect(bpf).connect(g).connect(this.A.sfx);
    this.A.env(g, now, 0.01, 0.14, 0.16);
    src.onended = () => {
      src.onended = null;
      try { src.disconnect(); bpf.disconnect(); g.disconnect(); } catch (_) {}
    };
    src.start(now);
    src.stop(now + 0.22);
  },

  _stopAudioNodes() {
    if (this._trackSrc) {
      try { this._trackSrc.onended = null; this._trackSrc.stop(); } catch (_) {}
      this._trackSrc = null;
    }
    if (this._voiceSrc) {
      try { this._voiceSrc.onended = null; this._voiceSrc.stop(); } catch (_) {}
      this._voiceSrc = null;
    }
    this._talking = false;
    if (this.c && this.musicBed) {
      this.musicBed.gain.setTargetAtTime(1.0, this.c.currentTime, 0.12);
    }
  },

  async _startStationTrack(st) {
    if (!this.c || !this.active || this.policeMode || !st.tracks || !st.tracks.length) return;
    const url = st.tracks[this._trackIdx % st.tracks.length];
    this._trackIdx++;
    const buf = await this._loadClip(url);
    if (!buf || !this.active || this.policeMode || this.station !== st) return;

    if (this._trackSrc) {
      try { this._trackSrc.onended = null; this._trackSrc.stop(); } catch (_) {}
    }
    const src = this.c.createBufferSource();
    src.buffer = buf;
    src.connect(this.trackGain);
    this._trackSrc = src;

    // Start cleanly near the intro (or a fresh section) and let DJ cut in before end
    const startOffset = buf.duration > 20 ? Math.random() * 6 : 0;
    src.onended = () => {
      if (this._trackSrc === src) {
        this._trackSrc = null;
        if (this.active && !this.policeMode && this.station === st) {
          this._playDjSegment(st, true);
        }
      }
    };
    src.start(this.c.currentTime, startOffset);
    this._nextBreakAt = this.c.currentTime + 20 + Math.random() * 10;
  },

  async _playDjSegment(st, swapTrackAfter = false) {
    if (!this.c || !this.active || this.policeMode || this._talking) return;
    const pool = st.voices || [];
    if (!pool.length && !SHARED_RADIO_ADS.length) return;

    // 70% station DJ / co-host banter, 30% Frost City local commercial
    let url;
    if (pool.length && (Math.random() < 0.72 || !SHARED_RADIO_ADS.length)) {
      url = pool[this._voiceIdx % pool.length];
      this._voiceIdx++;
    } else {
      url = SHARED_RADIO_ADS[this._adIdx % SHARED_RADIO_ADS.length];
      this._adIdx++;
    }

    this._talking = true;
    const buf = await this._loadClip(url);
    if (!buf || !this.active || this.policeMode || this.station !== st) {
      this._talking = false;
      return;
    }

    const now = this.c.currentTime;
    // Duck music bed smoothly under presenter / co-host banter
    this.musicBed.gain.setTargetAtTime(0.22, now, 0.25);

    const src = this.c.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceGain);
    this._voiceSrc = src;
    src.onended = () => {
      if (this._voiceSrc === src) this._voiceSrc = null;
      this._talking = false;
      if (this.c) {
        this.musicBed.gain.setTargetAtTime(1.0, this.c.currentTime, 0.3);
        this._nextBreakAt = this.c.currentTime + 18 + Math.random() * 10;
      }
      if (swapTrackAfter && this.active && !this.policeMode && this.station === st && st.tracks && st.tracks.length) {
        this._startStationTrack(st);
      }
    };
    src.start(now);
  },

  _tickPoliceScanner() {
    if (!this.c || !this.active || !this.policeMode || this._talking) return;
    const now = this.c.currentTime;
    if (now < this._nextScannerAt) return;
    const clips = [
      this.A.samples && this.A.samples.policeDispatch,
      this.A.samples && this.A.samples.policeRadio1,
      this.A.samples && this.A.samples.policeRadio2
    ].filter(Boolean);
    if (!clips.length) return;

    const clip = clips[this._scannerIdx % clips.length];
    this._scannerIdx++;
    this._talking = true;
    const src = this.c.createBufferSource();
    src.buffer = clip;
    src.connect(this.voiceGain);
    this._voiceSrc = src;
    src.onended = () => {
      if (this._voiceSrc === src) this._voiceSrc = null;
      this._talking = false;
      if (this.c) this._nextScannerAt = this.c.currentTime + 3.5 + Math.random() * 4.5;
    };
    src.start(now);
  },

  next(offset = 1) {
    if (this.policeMode) return this.station;
    const count = FROST_RADIO_DIAL.length;
    this.index = (this.index + offset + count) % count;
    this.step = 0;
    this.rng = U.seeded(42 + this.index * 7);
    this.nextTime = this.c ? this.c.currentTime + 0.1 : 0;
    this._stopAudioNodes();
    this._tuneStatic();
    const st = this.station;
    if (this.active && !st.off) {
      if (st.tracks && st.tracks.length) this._startStationTrack(st);
      this._playDjSegment(st, false);
    }
    return st;
  },

  setActive(enabled, duckAmount, isPoliceCar = false) {
    if (!this.c) { return; }
    const prevActive = this.active;
    const prevPolice = this.policeMode;
    this.policeMode = !!isPoliceCar;

    const st = this.station;
    const shouldSound = enabled && (!st.off || this.policeMode);
    const targetGain = shouldSound ? this.A.musicVolume * (1 - duckAmount * 0.55) : 0;
    this.A._setParam(this.A.music.gain, targetGain, this.c.currentTime, enabled ? 0.25 : 0.15);

    if (!enabled && prevActive) {
      this._stopAudioNodes();
    } else if (enabled && (!prevActive || prevPolice !== this.policeMode)) {
      this._stopAudioNodes();
      this.nextTime = this.c.currentTime + 0.05;
      if (this.policeMode) {
        this._nextScannerAt = this.c.currentTime + 0.6;
      } else if (!st.off) {
        if (st.tracks && st.tracks.length) this._startStationTrack(st);
        this._nextBreakAt = this.c.currentTime + 3.5;
      }
    }
    this.active = enabled;
  },

  schedule() {
    if (!this.c || !this.active) return;
    if (this.policeMode) {
      this._tickPoliceScanner();
      return;
    }
    const preset = this.station;
    if (preset.off) return;

    const now = this.c.currentTime;
    // Trigger mid-song DJ talk break / co-host banter / local ad (songs cut early cleanly!)
    if (!this._talking && this._nextBreakAt > 0 && now >= this._nextBreakAt) {
      const hasTracks = preset.tracks && preset.tracks.length > 0;
      this._playDjSegment(preset, hasTracks);
    }

    // Only run synth music bed on stations that don't have real MP3 tracks yet
    if (preset.tracks && preset.tracks.length) return;
    const stepDur = 60 / preset.bpm / 4;
    while (this.nextTime < now + 0.12) {
      this.play16(preset, this.step, this.nextTime, stepDur);
      this.step++;
      this.nextTime += stepDur;
    }
  },

  voice(wave, freqHz, when, dur, peakGain, cutoffHz = 3000, detuneCents = 0, outBus = this.bus) {
    const ac = this.c;
    const osc = ac.createOscillator();
    const envGain = ac.createGain();
    const lpf = ac.createBiquadFilter();

    osc.type = wave;
    osc.frequency.value = freqHz;
    osc.detune.value = detuneCents;

    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(cutoffHz, when);
    lpf.Q.value = 2;

    osc.connect(lpf).connect(envGain).connect(outBus);
    envGain.gain.setValueAtTime(0.0001, when);
    envGain.gain.exponentialRampToValueAtTime(peakGain, when + 0.008);
    envGain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.start(when);
    osc.stop(when + dur + 0.05);
    return lpf;
  },

  kick(when, level = 0.9) {
    const ac = this.c;
    const osc = ac.createOscillator();
    const envGain = ac.createGain();
    osc.frequency.setValueAtTime(150, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.12);
    osc.connect(envGain).connect(this.bus);
    envGain.gain.setValueAtTime(level, when);
    envGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.35);
    osc.start(when);
    osc.stop(when + 0.4);
  },

  snare(when, level = 0.4, centerHz = 1800) {
    const ac = this.c;
    const noiseSrc = this.A.noise(false);
    const bpf = ac.createBiquadFilter();
    const envGain = ac.createGain();

    bpf.type = 'bandpass';
    bpf.frequency.value = centerHz;
    bpf.Q.value = 0.7;

    noiseSrc.connect(bpf).connect(envGain).connect(this.bus);
    envGain.gain.setValueAtTime(level, when);
    envGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
    noiseSrc.start(when);
    noiseSrc.stop(when + 0.3);

    const wetSend = ac.createGain();
    wetSend.gain.value = 0.6;
    envGain.connect(wetSend).connect(this.send);
  },

  hat(when, level = 0.08, openHat = false) {
    const ac = this.c;
    const noiseSrc = this.A.noise(false);
    const hpf = ac.createBiquadFilter();
    const envGain = ac.createGain();

    hpf.type = 'highpass';
    hpf.frequency.value = 7000;
    noiseSrc.connect(hpf).connect(envGain).connect(this.bus);

    envGain.gain.setValueAtTime(level, when);
    envGain.gain.exponentialRampToValueAtTime(0.0001, when + (openHat ? 0.18 : 0.04));
    noiseSrc.start(when);
    noiseSrc.stop(when + 0.25);
  },

  play16(preset, stepIdx, when, stepDur) {
    const barNum = Math.floor(stepIdx / 16);
    const sub = stepIdx % 16;
    const chord = preset.prog[barNum % preset.prog.length];
    const part = Math.floor(barNum / 8) % 4;
    const rootNote = preset.root;
    const rand = this.rng;

    if (preset.style === 'synth') {
      if (part !== 3 && sub % 4 === 0) this.kick(when, 0.8);
      if (part !== 0 && (sub === 4 || sub === 12)) this.snare(when, 0.32, 1500);
      if (sub % 2 === 0) this.hat(when, sub % 4 === 2 ? 0.07 : 0.035);

      const bassPitch = rootNote - 24 + chord[0] + (sub % 4 === 2 ? 12 : 0);
      this.voice('sawtooth', _midiToHz(bassPitch), when, stepDur * 0.9, 0.13, 500 + Math.sin(stepIdx * 0.05) * 250);

      if (sub === 0) {
        for (const deg of chord) {
          for (const spread of [-9, 9]) {
            this.voice('sawtooth', _midiToHz(rootNote + deg), when, stepDur * 15, 0.028, 1400, spread);
          }
        }
      }
      if (part >= 1 && sub % 2 === 0) {
        const arpNote = chord[(sub / 2) % chord.length] + 12;
        this.voice('square', _midiToHz(rootNote + arpNote), when, stepDur * 1.2, 0.03, 2600);
      }
      if (part === 2 && (sub === 0 || sub === 6 || sub === 10 || (sub === 14 && rand() < 0.5))) {
        const leadDeg = preset.scale[Math.floor(rand() * preset.scale.length)] + 12;
        this.voice('sawtooth', _midiToHz(rootNote + leadDeg), when, stepDur * 3, 0.05, 3200, 7);
      }
    } else if (preset.style === 'lofi') {
      const swingShift = sub % 2 === 1 ? stepDur * 0.18 : 0;
      if (sub === 0 || sub === 10 || (sub === 7 && rand() < 0.4)) this.kick(when, 0.55);
      if (sub === 4 || sub === 12) this.snare(when, 0.16, 1100);
      if (sub % 2 === 0) this.hat(when + swingShift, 0.025);

      if (sub === 0 || (sub === 8 && rand() < 0.6)) {
        for (const deg of chord) {
          this.voice('triangle', _midiToHz(rootNote + deg), when + deg * 0.003, stepDur * 14, 0.05, 1800);
          this.voice('sine', _midiToHz(rootNote + deg + 12), when, stepDur * 10, 0.015, 3000);
        }
      }
      if (sub % 4 === 0 || (sub % 4 === 3 && rand() < 0.3)) {
        const bassDeg = chord[sub % 8 === 4 ? 2 : 0];
        this.voice('sine', _midiToHz(rootNote - 24 + bassDeg), when, stepDur * 3.5, 0.22, 400);
      }
      if (part >= 1 && rand() < 0.18) {
        const melodyDeg = preset.scale[Math.floor(rand() * preset.scale.length)];
        this.voice('sine', _midiToHz(rootNote + 12 + melodyDeg), when + swingShift, stepDur * 2.5, 0.05, 2500);
      }
    } else if (preset.style === 'disco') {
      if (sub % 4 === 0) this.kick(when, 0.85);
      if (sub === 4 || sub === 12) this.snare(when, 0.3, 2200);
      this.hat(when, sub % 4 === 2 ? 0.09 : 0.03, sub % 4 === 2);

      const octaveJump = sub % 2 ? 12 : 0;
      this.voice('sawtooth', _midiToHz(rootNote - 24 + chord[0] + octaveJump), when, stepDur * 0.85, 0.12, 700);

      if (sub % 4 === 2) {
        for (const deg of chord) {
          this.voice('square', _midiToHz(rootNote + deg + 12), when, stepDur * 1.5, 0.018, 2200);
        }
      }
      if (part >= 1) {
        const sparkleDeg = chord[sub % chord.length] + 24;
        this.voice('triangle', _midiToHz(rootNote + sparkleDeg), when, stepDur * 0.8, 0.025, 4000);
      }
      if (part === 2 && sub % 8 === 0) {
        const hookDeg = preset.scale[Math.floor(rand() * preset.scale.length)] + 12;
        this.voice('sawtooth', _midiToHz(rootNote + hookDeg), when, stepDur * 6, 0.04, 2800, 5);
      }
    } else if (preset.style === 'hiphop') {
      const swing = sub % 2 === 1 ? stepDur * 0.14 : 0;
      if (sub === 0 || sub === 7 || sub === 10 || (sub === 14 && rand() < 0.45)) {
        this.kick(when, 0.95);
      }
      if (sub === 4 || sub === 12) this.snare(when, 0.42, 1650);
      if (sub % 2 === 0 || (sub === 15 && rand() < 0.5)) {
        this.hat(when + swing, sub % 4 === 2 ? 0.065 : 0.032, sub === 14 && rand() < 0.35);
      }
      if (sub === 0 || sub === 7 || sub === 10) {
        const bassNote = rootNote - 24 + chord[sub === 10 ? 1 : 0];
        this.voice('sine', _midiToHz(bassNote), when, stepDur * 3.8, 0.3, 320);
      }
      if (sub === 0 || sub === 6) {
        for (const deg of chord) {
          this.voice('triangle', _midiToHz(rootNote + deg), when, stepDur * 2.2, 0.04, 1500);
        }
      }
      if (part >= 1 && (sub === 2 || sub === 8 || sub === 13) && rand() < 0.55) {
        const stab = preset.scale[Math.floor(rand() * preset.scale.length)] + 12;
        this.voice('sawtooth', _midiToHz(rootNote + stab), when + swing, stepDur * 1.4, 0.038, 1900, 6);
      }
    }
  }
};

const SFX_MANIFEST = {
  shotHeavy: 'assets/audio/sfx/shot_heavy.mp3',
  shotAuto: 'assets/audio/sfx/shot_auto.mp3',
  shotSniper: 'assets/audio/sfx/shot_sniper.mp3',
  reload: 'assets/audio/sfx/reload_full.mp3',
  engineStart: 'assets/audio/sfx/engine_start.mp3',
  engineIdle: 'assets/audio/sfx/engine_idle.mp3',
  engineAccel: 'assets/audio/sfx/engine_accel.mp3',
  engineRev: 'assets/audio/sfx/engine_rev.mp3',
  engineFail: 'assets/audio/sfx/engine_fail.mp3',
  carDoor: 'assets/audio/sfx/car_door.mp3',
  carHorn: 'assets/audio/sfx/car_horn.mp3',
  carHornDouble: 'assets/audio/sfx/car_horn_double.mp3',
  carDrift: 'assets/audio/sfx/car_drift.mp3',
  carPass: 'assets/audio/sfx/car_pass.mp3',
  carCrash: 'assets/audio/sfx/car_crash.mp3',
  policeSiren: 'assets/audio/sfx/police_siren.mp3',
  policeRadio1: 'assets/audio/sfx/police_radio_1.mp3',
  policeRadio2: 'assets/audio/sfx/police_radio_2.mp3',
  policeDispatch: 'assets/audio/sfx/police_dispatch.mp3',
  explosion: 'assets/audio/sfx/explosion.mp3',
  punchLight: 'assets/audio/sfx/punch_light.mp3',
  punchHeavy: 'assets/audio/sfx/punch_heavy.mp3'
};

const Sound = {
  ctx: null,
  muted: false,
  volume: 0.8,
  musicVolume: 0.55,
  station: 0,
  _lastRevAt: 0,
  _lastPassAt: 0,
  _lastFailAt: 0,

  init() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;

      // Play like a game or film does, even with an iPhone's ring switch on silent.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
      const ac = (this.ctx = new AudioCtor());
      // Phones pause sound when the page is left; the next tap or return brings it back.
      const wake = () => { if (typeof Game === 'undefined' || !Game.paused) this.resume(); };
      window.addEventListener('touchend', wake, { passive: true, capture: true });
      window.addEventListener('pointerup', wake, true);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
      this.master = ac.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(ac.destination);

      this.comp = ac.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.ratio.value = 4;
      this.comp.connect(this.master);

      this.sfx = ac.createGain();
      this.sfx.gain.value = 0.9;
      this.sfx.connect(this.comp);

      this.music = ac.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.comp);

      this.noiseBuf = this.makeNoise(2.0);
      this.reverb = ac.createConvolver();
      this.reverb.buffer = this.makeImpulse(2.2, 2.6);
      this.reverbGain = ac.createGain();
      this.reverbGain.gain.value = 0.32;
      this.reverb.connect(this.reverbGain).connect(this.music);

      this.loops = {
        idle: null,
        accel: null,
        drift: null,
        siren: null
      };
      this.buildAmbience();

      this.samples = {
        stepsHard: [],
        stepsSnow: [],
        stepsWood: []
      };
      this.loadSamples();
      Radio.init(this);
    } catch (_) {
      this.ctx = null;
    }
  },

  resume() {
    // iPhones also report 'interrupted' after a call, a lock or another app's sound.
    if (!this.ctx || this.ctx.state === 'running' || this.ctx.state === 'closed') return;
    const tried = this.ctx.resume();
    if (tried && tried.catch) tried.catch(() => {});
  },

  setMuted(flag) {
    this.muted = flag;
    if (this.master) {
      this.master.gain.setTargetAtTime(flag ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  },

  setVolume(level) {
    this.volume = level;
    if (this.master && !this.muted) {
      this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.05);
    }
  },

  makeNoise(seconds) {
    const ac = this.ctx;
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const channel = buf.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
    return buf;
  },

  makeImpulse(seconds, falloff) {
    const ac = this.ctx;
    const frameCount = ac.sampleRate * seconds;
    const buf = ac.createBuffer(2, frameCount, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const samples = buf.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frameCount, falloff);
      }
    }
    return buf;
  },

  noise(shouldLoop = true) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = shouldLoop;
    return src;
  },

  env(gainNode, startTime, attack, peak, decay) {
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(peak, startTime + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);
  },

  buildAmbience() {
    const ac = this.ctx;

    // Ocean surf ambience (kept intentionally)
    const ocean = (this.surf = {
      src: this.noise(),
      f: ac.createBiquadFilter(),
      g: ac.createGain(),
      lfo: ac.createOscillator(),
      lg: ac.createGain()
    });
    ocean.f.type = 'lowpass';
    ocean.f.frequency.value = 600;
    ocean.g.gain.value = 0;
    ocean.lfo.frequency.value = 0.11;
    ocean.lg.gain.value = 300;
    ocean.lfo.connect(ocean.lg).connect(ocean.f.frequency);
    ocean.lfo.start();
    ocean.src.connect(ocean.f).connect(ocean.g).connect(this.sfx);
    ocean.src.start();

    // High-speed driving wind rush
    const rush = (this.wind = {
      src: this.noise(),
      f: ac.createBiquadFilter(),
      g: ac.createGain()
    });
    rush.f.type = 'lowpass';
    rush.f.frequency.value = 700;
    rush.g.gain.value = 0;
    rush.src.connect(rush.f).connect(rush.g).connect(this.sfx);
    rush.src.start();

    // Weather: a low, soft wind that comes in slow gusts. Kept well under 1 kHz so it never hisses.
    const precip = (this.rain = {
      src: this.noise(),
      f: ac.createBiquadFilter(),
      g: ac.createGain(),
      lfo: ac.createOscillator(),
      lg: ac.createGain()
    });
    precip.f.type = 'lowpass';
    precip.f.frequency.value = 380;
    precip.lfo.frequency.value = 0.13;
    precip.lg.gain.value = 140;
    precip.lfo.connect(precip.lg).connect(precip.f.frequency);
    precip.lfo.start();
    precip.g.gain.value = 0;
    precip.src.connect(precip.f).connect(precip.g).connect(this.sfx);
    precip.src.start();

    // Distant Frost City ambient hum
    const hum = (this.city = {
      src: this.noise(),
      f: ac.createBiquadFilter(),
      g: ac.createGain()
    });
    hum.f.type = 'lowpass';
    hum.f.frequency.value = 260;
    hum.g.gain.value = 0.04;
    hum.src.connect(hum.f).connect(hum.g).connect(this.sfx);
    hum.src.start();
  },

  _startSampleLoop(buffer, opts = {}) {
    if (!this.ctx || !buffer) return null;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    if (opts.loopStart !== undefined) src.loopStart = opts.loopStart;
    if (opts.loopEnd !== undefined) src.loopEnd = opts.loopEnd;

    let head = src;
    let filter = null;
    if (opts.filterHz) {
      filter = ac.createBiquadFilter();
      filter.type = opts.filterType || 'lowpass';
      filter.frequency.value = opts.filterHz;
      head = head.connect(filter);
    }

    const gain = ac.createGain();
    gain.gain.value = 0;
    head = head.connect(gain);

    let pan = null;
    if (opts.panned && ac.createStereoPanner) {
      pan = ac.createStereoPanner();
      head.connect(pan).connect(this.sfx);
    } else {
      head.connect(this.sfx);
    }

    src.start(0);
    return { src, gain, filter, pan };
  },

  _setParam(param, target, now, timeConstant) {
    if (param._lastTarget !== undefined && Math.abs(param._lastTarget - target) < 1e-4) return;
    param._lastTarget = target;
    param.setTargetAtTime(target, now, timeConstant);
  },

  _playClip(buffer, { gain = 0.6, rate = 1.0, pan = 0, offset = 0, duration } = {}) {
    if (!this.ctx || !buffer) return;
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const out = ac.createGain();
    out.gain.value = gain;

    let panner = null;
    if (pan && ac.createStereoPanner) {
      panner = ac.createStereoPanner();
      panner.pan.value = U.clamp(pan, -1, 1);
      src.connect(out).connect(panner).connect(this.sfx);
    } else {
      src.connect(out).connect(this.sfx);
    }

    src.onended = () => {
      src.onended = null;
      try {
        src.disconnect();
        out.disconnect();
        if (panner) panner.disconnect();
      } catch (_) {}
    };

    if (duration !== undefined) src.start(ac.currentTime, offset, duration);
    else src.start(ac.currentTime, offset);
  },

  _maybeStartLoop(key) {
    if (!this.ctx || !this.loops || !this.samples) return;
    if (key === 'engineIdle' && !this.loops.idle && this.samples.engineIdle) {
      this.loops.idle = this._startSampleLoop(this.samples.engineIdle, { filterHz: 950 });
    } else if (key === 'engineAccel' && !this.loops.accel && this.samples.engineAccel) {
      this.loops.accel = this._startSampleLoop(this.samples.engineAccel, { filterHz: 1800 });
    } else if (key === 'carDrift' && !this.loops.drift && this.samples.carDrift) {
      this.loops.drift = this._startSampleLoop(this.samples.carDrift, { loopStart: 0.25, loopEnd: 4.4 });
    } else if (key === 'policeSiren' && !this.loops.siren && this.samples.policeSiren) {
      this.loops.siren = this._startSampleLoop(this.samples.policeSiren, { panned: true });
    }
  },

  async loadSamples() {
    if (typeof fetch === 'undefined' || this._samplesLoading) return;
    this._samplesLoading = true;
    const fetchClip = async (path) => {
      try {
        const resp = await fetch(path);
        if (!resp.ok) return null;
        return await this.ctx.decodeAudioData(await resp.arrayBuffer());
      } catch (_) {
        return null;
      }
    };

    // Prioritize core footsteps, combat, and immediate vehicle SFX so first actions never stall,
    // then decode remaining ambience/radio/impact clips in bounded background batches.
    const priorityKeys = new Set([
      'punchLight', 'punchHeavy', 'shotHeavy', 'shotAuto', 'shotSniper', 'reload',
      'carDoor', 'engineStart', 'engineIdle', 'engineAccel'
    ]);

    const queue = [];
    for (let i = 1; i <= 5; i++) {
      queue.push(async () => {
        const c = await fetchClip(`assets/audio/steps/step_hard_${i}.ogg`);
        if (c) this.samples.stepsHard.push(c);
      });
      queue.push(async () => {
        const c = await fetchClip(`assets/audio/steps/step_wood_${i}.ogg`);
        if (c) this.samples.stepsWood.push(c);
      });
    }
    for (let i = 1; i <= 6; i++) {
      queue.push(async () => {
        const c = await fetchClip(`assets/audio/steps/step_snow_${i}.ogg`);
        if (c) this.samples.stepsSnow.push(c);
      });
    }

    const secondaryEntries = [];
    for (const [key, url] of Object.entries(SFX_MANIFEST)) {
      if (priorityKeys.has(key)) {
        queue.push(async () => {
          this.samples[key] = await fetchClip(url);
          this._maybeStartLoop(key);
        });
      } else {
        secondaryEntries.push([key, url]);
      }
    }
    for (const [key, url] of secondaryEntries) {
      queue.push(async () => {
        this.samples[key] = await fetchClip(url);
        this._maybeStartLoop(key);
      });
    }

    let cursor = 0;
    const concurrency = 4;
    const workers = [];
    for (let w = 0; w < concurrency; w++) {
      workers.push((async () => {
        while (cursor < queue.length) {
          const job = queue[cursor++];
          await job();
        }
      })());
    }
    await Promise.all(workers);
  },

  update(frame) {
    if (!this.ctx) { return; }
    const now = this.ctx.currentTime;
    const idleLoop = this.loops && this.loops.idle;
    const accelLoop = this.loops && this.loops.accel;
    const driftLoop = this.loops && this.loops.drift;
    const sirenLoop = this.loops && this.loops.siren;

    if (frame.driving) {
      const rpm = U.clamp(frame.rpm || 0, 0, 1.3);
      const thr = frame.throttle ? 1 : 0;
      const spdNorm = U.clamp((frame.speed || 0) / 45, 0, 1);

      if (idleLoop) {
        const idleRate = 0.85 + rpm * 0.65 + (frame.gear || 1) * 0.03;
        this._setParam(idleLoop.src.playbackRate, idleRate, now, 0.06);
        this._setParam(idleLoop.filter.frequency, 950 + rpm * 1800 + thr * 700, now, 0.08);
        this._setParam(idleLoop.gain.gain, 0.55 * (1 - thr * 0.2) + spdNorm * 0.22, now, 0.08);
      }
      if (accelLoop) {
        const accelRate = 0.8 + rpm * 0.75 + spdNorm * 0.28;
        this._setParam(accelLoop.src.playbackRate, accelRate, now, 0.06);
        this._setParam(accelLoop.filter.frequency, 1400 + rpm * 3400 + thr * 1400, now, 0.08);
        const accelGain = 0.26 + thr * 0.56 + rpm * 0.34 + spdNorm * 0.28;
        this._setParam(accelLoop.gain.gain, accelGain, now, 0.07);
      }
      if (driftLoop) {
        const slipVol = U.clamp(((frame.slip || 0) - 0.12) * 1.25, 0, 0.52);
        this._setParam(driftLoop.gain.gain, slipVol, now, 0.06);
        this._setParam(driftLoop.src.playbackRate, 0.92 + Math.min(0.28, (frame.slip || 0) * 0.4), now, 0.08);
      }
      this._setParam(this.wind.g.gain, U.clamp((frame.speed || 0) / 50, 0, 1) * 0.14, now, 0.2);
    } else {
      if (idleLoop) this._setParam(idleLoop.gain.gain, 0, now, 0.14);
      if (accelLoop) this._setParam(accelLoop.gain.gain, 0, now, 0.14);
      if (driftLoop) this._setParam(driftLoop.gain.gain, 0, now, 0.06);
      this._setParam(this.wind.g.gain, 0, now, 0.2);
    }

    this._setParam(this.surf.g.gain, U.clamp(1 - frame.shoreDist / 90, 0, 1) * 0.16, now, 0.3);
    this._setParam(this.rain.g.gain, Weather.rain * Weather.rain * (frame.driving ? 0.03 : 0.07), now, 0.2);
    this._setParam(this.city.g.gain, frame.shoreDist > 60 ? 0.045 : 0.02, now, 0.5);

    if (sirenLoop) {
      const sirenDist = frame.sirenDist;
      const sirenVol = sirenDist < 200 ? U.clamp(1 - sirenDist / 200, 0, 1) * 0.28 : 0;
      this._setParam(sirenLoop.gain.gain, sirenVol, now, 0.1);
      if (sirenLoop.pan) {
        this._setParam(sirenLoop.pan.pan, U.clamp(frame.sirenPan || 0, -1, 1) * 0.85, now, 0.1);
      }
    }

    Radio.setActive((frame.driving || PhoneApps.onFoot) && !frame.dead, frame.radioDuck || 0, !!frame.isPoliceCar);
  },

  policeDispatch() {
    if (!this.ctx || !this.samples) return;
    const clip = this.samples.policeDispatch || this.samples.policeRadio1;
    if (clip) this._playClip(clip, { gain: 0.42, rate: 1.0 });
  },

  footstep(gainLevel = 0.28, surface = 'hard') {
    if (!this.ctx || !this.samples) return;
    let pool = this.samples.stepsHard;
    if (surface === 'snow' && this.samples.stepsSnow.length) pool = this.samples.stepsSnow;
    else if (surface === 'indoor' && this.samples.stepsWood.length) pool = this.samples.stepsWood;
    if (!pool || !pool.length) return;

    const clip = pool[Math.floor(Math.random() * pool.length)];
    this._playClip(clip, {
      gain: gainLevel * (surface === 'snow' ? 1.15 : 1.0),
      rate: 0.92 + Math.random() * 0.18
    });
  },

  shot(weaponKind = 'pistol', dist = 0) {
    if (!this.ctx || !this.samples) return;
    const atten = U.clamp(1 - dist / 170, 0.05, 1);
    const jitter = (Math.random() - 0.5) * 0.08;

    let clip = this.samples.shotHeavy;
    let rate = 1.24 + jitter;
    let vol = 0.55;

    if (weaponKind === 'smg') {
      clip = this.samples.shotAuto || this.samples.shotHeavy;
      rate = 1.14 + jitter;
      vol = 0.5;
    } else if (weaponKind === 'rifle') {
      clip = this.samples.shotAuto || this.samples.shotHeavy;
      rate = 0.92 + jitter;
      vol = 0.62;
    } else if (weaponKind === 'shotgun') {
      clip = this.samples.shotSniper || this.samples.shotHeavy;
      rate = 0.78 + jitter;
      vol = 0.72;
    } else if (weaponKind === 'sniper') {
      clip = this.samples.shotSniper || this.samples.shotHeavy;
      rate = 1.0 + jitter * 0.5;
      vol = 0.76;
    }

    this._playClip(clip, { gain: vol * atten, rate });
  },

  reload() {
    if (!this.ctx || !this.samples || !this.samples.reload) return;
    this._playClip(this.samples.reload, { gain: 0.5, rate: 1.05 });
  },

  carDoor() {
    if (!this.ctx || !this.samples || !this.samples.carDoor) return;
    this._playClip(this.samples.carDoor, {
      gain: 0.48,
      rate: 0.96 + Math.random() * 0.08,
      duration: 1.4
    });
  },

  engineStart() {
    if (!this.ctx || !this.samples || !this.samples.engineStart) return;
    this._playClip(this.samples.engineStart, { gain: 0.45, rate: 0.98 + Math.random() * 0.05 });
  },

  engineRev() {
    if (!this.ctx || !this.samples || !this.samples.engineRev) return;
    const now = this.ctx.currentTime;
    if (now - this._lastRevAt < 2.2) return;
    this._lastRevAt = now;
    this._playClip(this.samples.engineRev, { gain: 0.34, rate: 1.05, duration: 2.0 });
  },

  engineFail() {
    if (!this.ctx || !this.samples || !this.samples.engineFail) return;
    const now = this.ctx.currentTime;
    if (now - this._lastFailAt < 2.4) return;
    this._lastFailAt = now;
    this._playClip(this.samples.engineFail, { gain: 0.52, rate: 1.0 });
  },

  carPass(dist = 6, pan = 0) {
    if (!this.ctx || !this.samples || !this.samples.carPass) return;
    const now = this.ctx.currentTime;
    if (now - this._lastPassAt < 3.2) return;
    this._lastPassAt = now;
    const atten = U.clamp(1 - dist / 24, 0.15, 1);
    this._playClip(this.samples.carPass, {
      gain: 0.36 * atten,
      rate: 0.95 + Math.random() * 0.14,
      pan,
      duration: 2.6
    });
  },

  crash(severity = 1) {
    if (!this.ctx || !this.samples || !this.samples.carCrash) return;
    const amp = U.clamp(severity, 0.15, 1);
    this._playClip(this.samples.carCrash, {
      gain: 0.72 * amp,
      rate: 0.92 + Math.random() * 0.16
    });
  },

  explosion(distance = 0) {
    if (!this.ctx || !this.samples || !this.samples.explosion) return;
    const atten = U.clamp(1 - distance / 250, 0.1, 1);
    this._playClip(this.samples.explosion, {
      gain: 0.88 * atten,
      rate: 0.94 + Math.random() * 0.12
    });
  },

  horn(doubleHonk = false) {
    if (!this.ctx || !this.samples) return;
    const useDouble = doubleHonk || Math.random() < 0.35;
    const clip = useDouble
      ? (this.samples.carHornDouble || this.samples.carHorn)
      : (this.samples.carHorn || this.samples.carHornDouble);
    this._playClip(clip, { gain: 0.44, rate: 0.96 + Math.random() * 0.08 });
  },

  punch(heavy = false) {
    if (!this.ctx || !this.samples) return;
    const clip = heavy
      ? (this.samples.punchHeavy || this.samples.punchLight)
      : (this.samples.punchLight || this.samples.punchHeavy);
    this._playClip(clip, {
      gain: heavy ? 0.65 : 0.5,
      rate: 0.94 + Math.random() * 0.14
    });
  },

  splash() {
    if (!this.ctx) { return; }
    const ac = this.ctx;
    const now = ac.currentTime;
    const spray = this.noise(false);
    const bpf = ac.createBiquadFilter();
    const out = ac.createGain();
    bpf.type = 'bandpass';
    bpf.frequency.value = 900;
    spray.connect(bpf).connect(out).connect(this.sfx);
    this.env(out, now, 0.01, 0.5, 0.6);
    spray.onended = () => {
      spray.onended = null;
      try { spray.disconnect(); bpf.disconnect(); out.disconnect(); } catch (_) {}
    };
    spray.start(now);
    spray.stop(now + 0.8);
  },

  thunder() {
    if (!this.sfx || !this.ctx) return;
    const ac = this.ctx;
    const now = ac.currentTime;
    const rumble = this.noise();
    const lpf = ac.createBiquadFilter();
    const out = ac.createGain();

    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(320, now);
    lpf.frequency.exponentialRampToValueAtTime(65, now + 3);

    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(1.5, now + 0.09);
    out.gain.exponentialRampToValueAtTime(0.002, now + 3.6);

    rumble.connect(lpf).connect(out).connect(this.sfx);
    rumble.onended = () => {
      rumble.onended = null;
      try { rumble.disconnect(); lpf.disconnect(); out.disconnect(); } catch (_) {}
    };
    rumble.start();
    rumble.stop(now + 3.7);
  },

  sting(stingerId) {
    if (!this.ctx) { return; }
    const ac = this.ctx;
    const now = ac.currentTime;
    const notes = FROST_STINGERS[stingerId] || [];
    const isWasted = stingerId === 'wasted';

    for (const [freqHz, delay] of notes) {
      const osc = ac.createOscillator();
      const out = ac.createGain();
      const lpf = ac.createBiquadFilter();
      osc.type = isWasted ? 'sawtooth' : 'triangle';
      osc.frequency.value = freqHz;
      lpf.type = 'lowpass';
      lpf.frequency.value = isWasted ? 600 : 4000;
      osc.connect(lpf).connect(out).connect(this.sfx);
      this.env(out, now + delay, 0.01, isWasted ? 0.25 : 0.18, isWasted ? 1.2 : 0.35);
      osc.onended = () => {
        osc.onended = null;
        try { osc.disconnect(); lpf.disconnect(); out.disconnect(); } catch (_) {}
      };
      osc.start(now + delay);
      osc.stop(now + delay + 1.5);
    }
  }
};
