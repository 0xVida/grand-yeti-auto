// Frost City Letterbox Cutscene Player
// Drives the Lofi's House prologue sequence: Beat 1 (live 3D cabin phone call),
// Beat 2 (white flash-dissolve into intro.mp4 flashback), Beat 3 (cabin call wrap-up),
// and seamless handoff into Mission 1.

const Cutscene = (() => {
  // Exact millisecond timestamps measured directly from prologue_pre.mp3 & prologue_post.mp3
  const PRE_SUBS = [
    { start: 0.00,  end: 2.95,  speaker: 'les',  text: "Les-Yeti: Lofi! You're finally back home, man." },
    { start: 3.05,  end: 9.35,  speaker: 'les',  text: "Les-Yeti: Look, I'm sorry I never came to visit you in jail. Heat in Frost City got crazy." },
    { start: 9.80,  end: 13.98, speaker: 'lofi', text: "Lofi: Yeah, I heard. Kaine (Black Ice) still running the harbor?" },
    { start: 14.28, end: 18.60, speaker: 'les',  text: "Les-Yeti: Worse. He owns half of Frost Patrol now." },
    { start: 19.75, end: 24.48, speaker: 'les',  text: "Les-Yeti: Wait, how did he even set you up that night on the pier?" }
  ];

  // Exact speech windows when Lofi's own voice is actively speaking (excludes his 0.78s mid-line breath!)
  const PRE_LOFI_WINDOWS = [
    [9.84, 11.12],
    [11.88, 13.93]
  ];
  const POST_LOFI_WINDOWS = [
    [13.84, 14.78]
  ];

  const FLASHBACK_SUBS = [
    { start: 0.40,  end: 4.15,  speaker: 'lofi',   text: "Lofi: Thought you said you paid them off, why are they still on our heels?!" },
    { start: 4.25,  end: 7.45,  speaker: 'viktor', text: "Viktor Kaine (Black Ice): Yeah, yeah, it's just protocol. We gotta get out now." },
    { start: 16.20, end: 23.60, speaker: 'viktor', text: "Viktor Kaine (Black Ice): Nothing personal, Lofi. Frost City belongs to Black Ice now." }
  ];

  const POST_SUBS = [
    { start: 0.00,  end: 7.50,  speaker: 'les',  text: "Les-Yeti: Cold-blooded. Look, Marco's Slice & Steam is getting squeezed by Kaine's (Black Ice) crew right now." },
    { start: 7.75,  end: 11.75, speaker: 'les',  text: "Les-Yeti: Head downtown and meet him before things go south." },
    { start: 13.80, end: 14.81, speaker: 'lofi', text: "Lofi: On my way." }
  ];

  function _makeHandPhone() {
    if (typeof THREE === 'undefined') return null;
    const grp = new THREE.Group();
    // Brushed titanium smartphone body
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18212c, metalness: 0.65, roughness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.80, roughness: 0.22 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.168, 0.016), bodyMat);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.172, 0.012), trimMat);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.148, 0.004), screenMat);
    screen.position.z = 0.008;
    const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.006), bodyMat);
    camBump.position.set(-0.02, 0.055, -0.009);
    grp.add(bezel, body, screen, camBump);
    // Seat phone inside right palm facing inward toward Lofi's ear
    grp.position.set(0.048, -0.095, 0.025);
    grp.rotation.set(0.15, Math.PI * 0.48, 0.12);
    grp.userData.screenMat = screenMat;
    return grp;
  }

  const PRE_FALLBACK_SEC = 24.6;
  const POST_FALLBACK_SEC = 14.9;

  function _getAudioCtx() {
    if (typeof Sound !== 'undefined' && Sound.ctx) {
      Sound.resume();
      return Sound.ctx;
    }
    return null;
  }

  // Voices and film sound play through the game's own audio context. The Play tap unlocks it once for good,
  // while phones block a plain <audio> or <video> that starts a moment after the tap.
  const FILM_SOUND = 'assets/cutscenes/intro_audio.mp3';
  const PROLOGUE_SOUND = ['assets/cutscenes/prologue_pre.mp3', FILM_SOUND, 'assets/cutscenes/prologue_post.mp3'];
  const _tracks = {};

  function _loadTrack(src) {
    if (_tracks[src]) return _tracks[src];
    const ac = _getAudioCtx();
    if (!ac || typeof fetch === 'undefined') return Promise.resolve(null);
    _tracks[src] = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Promise((ok, no) => ac.decodeAudioData(data, ok, no)))
      .catch(() => { delete _tracks[src]; return null; });
    return _tracks[src];
  }

  // Starts a decoded track and returns it with the few <audio> controls the player uses.
  function _startTrack(buffer, offset = 0) {
    const ac = _getAudioCtx();
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    const vol = controller._savedMasterVol === null ? Sound.volume : controller._savedMasterVol;
    src.buffer = buffer;
    gain.gain.value = Sound.muted ? 0 : Math.min(1, 0.25 + vol);
    src.connect(gain).connect(ac.destination);
    const startedAt = ac.currentTime - offset;
    src.start(0, offset);
    const track = {
      paused: false,
      onended: null,
      get currentTime() { return ac.currentTime - startedAt; },
      pause() {
        if (track.paused) return;
        track.paused = true;
        try { src.stop(); } catch (_) {}
      }
    };
    src.onended = () => {
      const natural = !track.paused;
      track.paused = true;
      if (natural && track.onended) track.onended();
    };
    return track;
  }

  function _playRingBurst(ac, startAt, dur, gainPeak) {
    const oscA = ac.createOscillator();
    const oscB = ac.createOscillator();
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    const out = ac.createGain();

    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(440, startAt);
    oscB.frequency.setValueAtTime(480, startAt);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(20, startAt);
    lfoGain.gain.setValueAtTime(gainPeak * 0.45, startAt);

    out.gain.setValueAtTime(0.0001, startAt);
    out.gain.linearRampToValueAtTime(gainPeak, startAt + 0.02);
    out.gain.setValueAtTime(gainPeak, Math.max(startAt + 0.03, startAt + dur - 0.03));
    out.gain.linearRampToValueAtTime(0.0001, startAt + dur);

    lfo.connect(lfoGain).connect(out.gain);
    oscA.connect(out);
    oscB.connect(out);
    out.connect(ac.destination);

    oscA.start(startAt);
    oscB.start(startAt);
    lfo.start(startAt);
    oscA.stop(startAt + dur + 0.03);
    oscB.stop(startAt + dur + 0.03);
    lfo.stop(startAt + dur + 0.03);
  }

  function _playClickTone(ac, startAt, freqHz, dur, gainPeak) {
    const osc = ac.createOscillator();
    const out = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqHz, startAt);
    osc.frequency.exponentialRampToValueAtTime(freqHz * 0.45, startAt + dur);

    out.gain.setValueAtTime(0.0001, startAt);
    out.gain.linearRampToValueAtTime(gainPeak, startAt + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    osc.connect(out).connect(ac.destination);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.02);
  }

  const controller = {
    active: false,
    _game: null,
    _beat: 0,
    _beatTime: 0,
    _totalTime: 0,
    _timers: [],
    _audio: null,
    _filmBuffer: null,
    _filmSound: null,
    _subList: null,
    _subElapsed: 0,
    _subFallbackDur: 0,
    _savedMasterVol: null,
    _savedMusicVol: null,
    _keyHandler: null,
    _skipHandler: null,
    _skipPointerHandler: null,
    _rootTapHandler: null,
    _skipRevealTimer: null,
    _videoEndedHandler: null,
    _videoErrorHandler: null,

    playSoftRing() {
      const ac = _getAudioCtx();
      if (!ac || (typeof Sound !== 'undefined' && Sound.muted)) return;
      const now = ac.currentTime;
      const vol = typeof Sound !== 'undefined' ? (Sound.volume || 0.8) : 0.8;
      const peak = 0.055 * vol;
      _playRingBurst(ac, now + 0.02, 0.36, peak);
      _playRingBurst(ac, now + 0.54, 0.36, peak);
    },

    _playRingAndPickup() {
      const ac = _getAudioCtx();
      if (!ac || (typeof Sound !== 'undefined' && Sound.muted)) return;
      const now = ac.currentTime;
      const vol = typeof Sound !== 'undefined' ? (Sound.volume || 0.8) : 0.8;
      _playRingBurst(ac, now + 0.02, 0.52, 0.11 * vol);
      _playClickTone(ac, now + 0.68, 920, 0.065, 0.16 * vol);
      _playClickTone(ac, now + 0.76, 520, 0.05, 0.12 * vol);
    },

    _playHangupClick() {
      const ac = _getAudioCtx();
      if (!ac || (typeof Sound !== 'undefined' && Sound.muted)) return;
      const now = ac.currentTime;
      const vol = typeof Sound !== 'undefined' ? (Sound.volume || 0.8) : 0.8;
      _playClickTone(ac, now + 0.01, 440, 0.07, 0.16 * vol);
      _playClickTone(ac, now + 0.10, 260, 0.09, 0.14 * vol);
    },

    _after(ms, fn) {
      const id = setTimeout(() => {
        const idx = this._timers.indexOf(id);
        if (idx >= 0) this._timers.splice(idx, 1);
        if (this.active) fn();
      }, ms);
      this._timers.push(id);
      return id;
    },

    _clearTimers() {
      for (const id of this._timers) clearTimeout(id);
      this._timers = [];
    },

    _setSubtitle(text) {
      if (typeof document === 'undefined') return;
      const subEl = document.getElementById('fc-cs-sub');
      if (subEl) subEl.textContent = text || '';
    },

    _triggerFlash(onPeak) {
      if (typeof document === 'undefined') {
        if (onPeak) onPeak();
        return;
      }
      const flashEl = document.getElementById('fc-cs-flash');
      if (!flashEl) {
        if (onPeak) onPeak();
        return;
      }
      flashEl.classList.add('is-flash');
      this._after(130, () => {
        if (onPeak) onPeak();
        this._after(70, () => {
          flashEl.classList.remove('is-flash');
        });
      });
    },

    _stopAudio() {
      if (this._audio) {
        try {
          this._audio.onended = null;
          this._audio.onerror = null;
          this._audio.pause();
          this._audio.src = '';
        } catch (_) {}
        this._audio = null;
      }
    },

    _stopFilmSound() {
      if (this._filmSound) this._filmSound.pause();
      this._filmSound = null;
    },

    _stopVideo() {
      this._stopFilmSound();
      if (typeof document === 'undefined') return;
      const videoEl = document.getElementById('fc-cs-video');
      if (!videoEl) return;
      if (this._videoEndedHandler) {
        videoEl.removeEventListener('ended', this._videoEndedHandler);
        this._videoEndedHandler = null;
      }
      if (this._videoErrorHandler) {
        videoEl.removeEventListener('error', this._videoErrorHandler);
        this._videoErrorHandler = null;
      }
      videoEl.onplaying = videoEl.onwaiting = null;
      videoEl.classList.remove('is-visible');
      try {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      } catch (_) {}
    },

    _duckSound() {
      if (typeof Sound === 'undefined') return;
      this._savedMasterVol = Sound.volume;
      this._savedMusicVol = Sound.musicVolume;
      Sound.musicVolume = 0;
      if (Sound.master && Sound.ctx && !Sound.muted) {
        Sound.master.gain.setTargetAtTime(Math.max(0.05, Sound.volume * 0.15), Sound.ctx.currentTime, 0.08);
      }
    },

    _restoreSound() {
      if (typeof Sound === 'undefined') return;
      if (this._savedMusicVol !== null) {
        Sound.musicVolume = this._savedMusicVol;
        this._savedMusicVol = null;
      }
      if (this._savedMasterVol !== null) {
        const target = Sound.muted ? 0 : this._savedMasterVol;
        if (Sound.master && Sound.ctx) {
          Sound.master.gain.setTargetAtTime(target, Sound.ctx.currentTime, 0.12);
        }
        this._savedMasterVol = null;
      }
    },

    _playDialogueClip(src, subs, fallbackSec, onComplete) {
      this._stopAudio();
      this._subList = subs;
      this._subElapsed = 0;
      this._subFallbackDur = fallbackSec;
      this._setSubtitle(subs[0] ? subs[0].text : '');

      let finished = false;
      const done = () => {
        if (finished || !this.active) return;
        finished = true;
        this._subList = null;
        this._stopAudio();
        onComplete();
      };

      _loadTrack(src).then((buffer) => {
        if (finished || !this.active || this._subList !== subs) return;
        if (!buffer) { this._playPlainAudio(src, fallbackSec, done); return; }
        this._subElapsed = 0;
        this._audio = _startTrack(buffer);
        const fallbackTimer = this._after(Math.round((fallbackSec + 2.0) * 1000), done);
        this._audio.onended = () => { clearTimeout(fallbackTimer); done(); };
      });
    },

    // Only if the track could not be decoded.
    _playPlainAudio(src, fallbackSec, done) {
      if (typeof Audio === 'undefined') {
        this._after(Math.round(fallbackSec * 1000), done);
        return;
      }

      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = (typeof Sound !== 'undefined' && Sound.muted) ? 0 : 1.0;
      this._audio = audio;

      let fallbackTimer = this._after(Math.round((fallbackSec + 2.0) * 1000), done);

      audio.onended = () => {
        clearTimeout(fallbackTimer);
        done();
      };
      audio.onerror = () => {
        clearTimeout(fallbackTimer);
        this._audio = null;
        this._after(Math.round(fallbackSec * 1000), done);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          clearTimeout(fallbackTimer);
          this._audio = null;
          this._after(Math.round(fallbackSec * 1000), done);
        });
      }
    },

    _startBeat1() {
      this._beat = 1;
      this._beatTime = 0;
      this._setSubtitle('');
      this._playRingAndPickup();

      this._after(900, () => {
        this._playDialogueClip(
          'assets/cutscenes/prologue_pre.mp3',
          PRE_SUBS,
          PRE_FALLBACK_SEC,
          () => this._startBeat2()
        );
      });
    },

    _startBeat2() {
      if (!this.active) return;
      this._beat = 2;
      this._beatTime = 0;
      this._subList = null;

      this._triggerFlash(() => {
        this._setSubtitle('');
        if (typeof document === 'undefined') {
          this._startBeat3();
          return;
        }
        const videoEl = document.getElementById('fc-cs-video');
        if (!videoEl) {
          this._startBeat3();
          return;
        }

        let moved = false;
        const nextBeat = () => {
          if (moved || !this.active) return;
          moved = true;
          this._startBeat3();
        };

        this._videoEndedHandler = () => nextBeat();
        this._videoErrorHandler = () => nextBeat();
        videoEl.addEventListener('ended', this._videoEndedHandler);
        videoEl.addEventListener('error', this._videoErrorHandler);

        videoEl.src = 'assets/cutscenes/intro.mp4';
        videoEl.currentTime = 0;
        videoEl.volume = 1.0;
        videoEl.muted = typeof Sound !== 'undefined' ? !!Sound.muted : false;
        const film = this._filmBuffer;
        if (film) {
          // Picture from the video, sound from the game. Every time the picture (re)starts, the sound joins it there.
          videoEl.muted = true;
          videoEl.onplaying = () => {
            this._stopFilmSound();
            if (this.active && this._beat === 2) this._filmSound = _startTrack(film, Math.min(videoEl.currentTime, film.duration));
          };
          videoEl.onwaiting = () => this._stopFilmSound();
        }
        videoEl.classList.add('is-visible');

        const playPromise = videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Retry muted if browser autoplay policy blocks unmuted playback
            videoEl.muted = true;
            const retry = videoEl.play();
            if (retry && typeof retry.catch === 'function') {
              retry.catch(() => nextBeat());
            }
          });
        }
      });
    },

    _startBeat3() {
      if (!this.active) return;
      this._beat = 3;
      this._beatTime = 0;

      this._triggerFlash(() => {
        this._stopVideo();
        this._playDialogueClip(
          'assets/cutscenes/prologue_post.mp3',
          POST_SUBS,
          POST_FALLBACK_SEC,
          () => {
            this._setSubtitle('');
            this._playHangupClick();
            this._after(450, () => this.finish());
          }
        );
      });
    },

    playPrologue(game) {
      if (this.active || !game) return;
      this.active = true;
      this._game = game;
      this._beat = 1;
      this._beatTime = 0;
      this._totalTime = 0;
      this._clearTimers();

      // Clear player inputs & exit pointer lock cleanly without triggering Pause
      game.keys = {};
      if (game.mouse) {
        game.mouse.left = false;
        game.mouse.right = false;
      }
      game.aiming = false;

      if (typeof document !== 'undefined') {
        if (document.body && document.body.classList) {
          document.body.classList.add('is-cutscene');
        }
        if (document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch (_) {}
        }
        const rootEl = document.getElementById('fc-cutscene');
        if (rootEl) rootEl.hidden = false;
      }

      this._duckSound();
      PROLOGUE_SOUND.forEach(_loadTrack);
      _loadTrack(FILM_SOUND).then((buffer) => { this._filmBuffer = buffer; });

      if (typeof Shops !== 'undefined') {
        if (Shops.setPrologueActive) Shops.setPrologueActive(false);
        if (Shops.housePhone && Shops.housePhone.userData && Shops.housePhone.userData.handset) {
          Shops.housePhone.userData.handset.visible = false;
        }
      }

      // Position Lofi cleanly beside the coffee table facing toward the open cabin interior so front-view camera has full framing!
      const hero = game.player;
      if (hero) {
        if (typeof Shops !== 'undefined' && Shops.prologuePos) {
          hero.pos.set(Shops.prologuePos.x, Shops.prologuePos.y, Shops.prologuePos.z);
        }
        hero.vel.set(0, 0, 0);
        hero.yaw = -Math.PI * 0.62;
        if (hero.selectWeapon) hero.selectWeapon('fist');
        if (hero.mesh) {
          hero.mesh.position.copy(hero.pos);
          hero.mesh.rotation.y = hero.yaw;
        }
        // Mount a real 3D smartphone prop in Lofi's right hand during the call
        if (hero.rig && hero.rig.b && hero.rig.b.wristR) {
          this._handPhone = _makeHandPhone();
          if (this._handPhone) hero.rig.b.wristR.add(this._handPhone);
        }
      }

      // Bind skip controls (Space / Enter / Escape or Skip button click)
      if (typeof window !== 'undefined' && window.addEventListener) {
        this._keyHandler = (evt) => {
          if (!this.active || evt.repeat) return;
          if (evt.code === 'Space' || evt.code === 'Enter' || evt.code === 'Escape') {
            evt.preventDefault();
            evt.stopImmediatePropagation();
            this.finish();
          }
        };
        window.addEventListener('keydown', this._keyHandler, true);
      }

      if (typeof document !== 'undefined') {
        const isTouch = typeof TouchControls !== 'undefined' && !!TouchControls.enabled;
        const skipBtn = document.getElementById('fc-cs-skip');
        const rootEl = document.getElementById('fc-cutscene');
        if (skipBtn) {
          skipBtn.style.touchAction = 'manipulation';
          skipBtn.style.pointerEvents = 'auto';
          if (isTouch) {
            skipBtn.style.opacity = '0.96';
            skipBtn.style.transform = 'scale(1.06)';
          }
          const triggerSkip = (evt) => {
            if (!this.active) return;
            if (evt && evt.preventDefault) evt.preventDefault();
            if (evt && evt.stopPropagation) evt.stopPropagation();
            this.finish();
          };
          this._skipHandler = triggerSkip;
          this._skipPointerHandler = (evt) => {
            if (evt && evt.pointerType === 'mouse') return;
            triggerSkip(evt);
          };
          skipBtn.addEventListener('click', this._skipHandler);
          skipBtn.addEventListener('pointerup', this._skipPointerHandler);
        }
        if (rootEl) {
          let skipHighlighted = false;
          this._rootTapHandler = (evt) => {
            if (!this.active || !isTouch) return;
            if (skipBtn && evt && (evt.target === skipBtn || skipBtn.contains(evt.target))) return;
            if (skipBtn && !skipHighlighted) {
              skipHighlighted = true;
              skipBtn.style.opacity = '1';
              skipBtn.style.boxShadow = '0 0 0 2px rgba(56,189,248,0.85), 0 8px 24px rgba(0,0,0,0.45)';
              skipBtn.style.transform = 'scale(1.1)';
              if (this._skipRevealTimer) clearTimeout(this._skipRevealTimer);
              this._skipRevealTimer = setTimeout(() => {
                skipHighlighted = false;
                if (skipBtn) {
                  skipBtn.style.boxShadow = '';
                  skipBtn.style.transform = isTouch ? 'scale(1.06)' : '';
                }
                this._skipRevealTimer = null;
              }, 3000);
            } else if (skipHighlighted) {
              if (evt && evt.preventDefault) evt.preventDefault();
              this.finish();
            }
          };
          rootEl.addEventListener('click', this._rootTapHandler);
        }
      }

      this._startBeat1();
    },

    update(dt, game) {
      if (!this.active || !game) return;
      if (Story.active) { Story.update(dt, game); return; }
      this._beatTime += dt;
      this._totalTime += dt;

      // Sync timed subtitles to audio (Beats 1 & 3) or flashback video (Beat 2)
      const activeCues = this._beat === 2 ? FLASHBACK_SUBS : this._subList;
      if (activeCues && activeCues.length) {
        let curSec = this._subElapsed;
        if (this._beat === 2) {
          const videoEl = typeof document !== 'undefined' ? document.getElementById('fc-cs-video') : null;
          curSec = (videoEl && !videoEl.paused && isFinite(videoEl.currentTime)) ? videoEl.currentTime : this._beatTime;
        } else {
          this._subElapsed += dt;
          const audio = this._audio;
          if (audio && isFinite(audio.currentTime) && !audio.paused) {
            curSec = audio.currentTime;
          } else {
            curSec = this._subElapsed;
          }
        }
        let chosen = '';
        let activeSpeaker = '';
        for (const cue of activeCues) {
          if (curSec >= cue.start && curSec <= cue.end) {
            chosen = cue.text;
            activeSpeaker = cue.speaker || '';
            break;
          }
        }
        // Check exact speech-window timestamps so Lofi's mouth & hand stop on the exact millisecond he finishes
        let lofiActivelySpeaking = false;
        if (this._beat === 1 || this._beat === 3) {
          const wins = this._beat === 1 ? PRE_LOFI_WINDOWS : POST_LOFI_WINDOWS;
          for (const [s0, s1] of wins) {
            if (curSec >= s0 && curSec <= s1) { lofiActivelySpeaking = true; break; }
          }
        }
        this._activeSpeaker = activeSpeaker;
        this._lofiSpeakingNow = lofiActivelySpeaking;
        this._setSubtitle(chosen);
      } else {
        this._activeSpeaker = '';
        this._lofiSpeakingNow = false;
      }

      // Live 3D front-view cabin camera & Lofi phone-holding rig pose during Beats 1 & 3
      if (this._beat === 1 || this._beat === 3) {
        const hero = game.player;
        const lofiTalking = !!this._lofiSpeakingNow;
        if (hero) {
          if (hero.mesh) {
            hero.mesh.position.copy(hero.pos);
            hero.mesh.rotation.y = hero.yaw;
          }
          if (this._handPhone && this._handPhone.userData.screenMat) {
            // Subtle cyan pulse when Les-Yeti is speaking through the phone
            const pulse = this._activeSpeaker === 'les' ? (0.65 + Math.sin(this._totalTime * 10) * 0.35) : 0.45;
            this._handPhone.userData.screenMat.color.setRGB(0.22 * pulse, 0.74 * pulse, 0.98 * pulse);
          }
          const mouthAmt = lofiTalking
            ? Math.abs(Math.sin(this._totalTime * 14.0) * 0.62 + Math.sin(this._totalTime * 23.0) * 0.38)
            : 0;
          if (hero.rig) {
            hero.rig.animate(dt, { isPlayer: true, speed: 0, t: this._totalTime, talkAmt: mouthAmt });
            const b = hero.rig.b;
            if (b) {
              const talkNod = lofiTalking
                ? Math.sin(this._totalTime * 6.5) * 0.065
                : Math.sin(this._totalTime * 2.1) * 0.025;
              const armSway = Math.sin(this._totalTime * 1.4) * 0.02;
              if (b.shoulderR) {
                b.shoulderR.rotation.set(-1.76 + armSway, 0.32, -0.44);
              }
              if (b.elbowR) {
                b.elbowR.rotation.set(-1.96, 0, 0);
              }
              if (b.wristR) {
                b.wristR.rotation.set(0.16, -0.22, 0.18);
              }
              if (b.shoulderL) {
                // Expressive left-hand gesture while Lofi is talking, relaxed while listening
                const gest = lofiTalking ? Math.sin(this._totalTime * 4.2) * 0.18 : 0;
                b.shoulderL.rotation.set(lofiTalking ? -0.62 + gest : -0.18, 0.14, 0.16);
              }
              if (b.elbowL) {
                const gestEl = lofiTalking ? Math.sin(this._totalTime * 4.2 + 0.6) * 0.22 : 0;
                b.elbowL.rotation.set(lofiTalking ? -0.95 + gestEl : -0.34, 0, 0);
              }
              if (b.head) {
                b.head.rotation.set(
                  -0.02 + talkNod,
                  (lofiTalking ? 0.06 : -0.06) + Math.sin(this._totalTime * 0.8) * 0.05,
                  -0.08
                );
              }
            }
          }

          // Front-view 3/4 portrait camera directly in FRONT of Lofi so his face & phone are crystal-clear!
          const cam = game.camera;
          if (cam) {
            const fwdX = Math.sin(hero.yaw);
            const fwdZ = Math.cos(hero.yaw);
            const rightX = fwdZ;
            const rightZ = -fwdX;
            const sway = Math.sin(this._totalTime * 0.26) * 0.22;
            const dist = lofiTalking ? 1.82 : 2.02;
            const targetX = hero.pos.x + fwdX * dist + rightX * (0.28 + sway);
            const targetY = hero.pos.y + 1.56 + Math.sin(this._totalTime * 0.45) * 0.025;
            const targetZ = hero.pos.z + fwdZ * dist + rightZ * (0.28 + sway);

            const k = U.damp(3.4, dt);
            if (this._totalTime < 0.08) {
              cam.position.set(targetX, targetY, targetZ);
            } else {
              cam.position.x += (targetX - cam.position.x) * k;
              cam.position.y += (targetY - cam.position.y) * k;
              cam.position.z += (targetZ - cam.position.z) * k;
            }
            if (cam.fov !== 44) {
              cam.fov += (44 - cam.fov) * U.damp(4, dt);
              cam.updateProjectionMatrix();
            }
            cam.lookAt(hero.pos.x, hero.pos.y + 1.46, hero.pos.z);
          }
        }
      }
    },

    finish() {
      if (!this.active) return;
      const game = this._game;
      this.active = false;
      this._beat = 0;
      this._subList = null;

      this._clearTimers();
      this._stopAudio();
      this._stopVideo();
      if (this._handPhone && this._handPhone.parent) {
        this._handPhone.parent.remove(this._handPhone);
      }
      this._handPhone = null;
      this._activeSpeaker = '';
      this._lofiSpeakingNow = false;

      if (typeof window !== 'undefined' && this._keyHandler) {
        window.removeEventListener('keydown', this._keyHandler, true);
        this._keyHandler = null;
      }

      if (this._skipRevealTimer) {
        clearTimeout(this._skipRevealTimer);
        this._skipRevealTimer = null;
      }

      if (typeof document !== 'undefined') {
        const skipBtn = document.getElementById('fc-cs-skip');
        if (skipBtn) {
          if (this._skipHandler) {
            skipBtn.removeEventListener('click', this._skipHandler);
            this._skipHandler = null;
          }
          if (this._skipPointerHandler) {
            skipBtn.removeEventListener('pointerup', this._skipPointerHandler);
            this._skipPointerHandler = null;
          }
          skipBtn.style.boxShadow = '';
          skipBtn.style.transform = '';
          skipBtn.style.opacity = '';
        }
        const rootEl = document.getElementById('fc-cutscene');
        if (rootEl) {
          if (this._rootTapHandler) {
            rootEl.removeEventListener('click', this._rootTapHandler);
            this._rootTapHandler = null;
          }
          rootEl.hidden = true;
        }
        const flashEl = document.getElementById('fc-cs-flash');
        if (flashEl) flashEl.classList.remove('is-flash');
        this._setSubtitle('');
        if (document.body && document.body.classList) {
          document.body.classList.remove('is-cutscene');
        }
      }

      this._restoreSound();

      if (typeof Shops !== 'undefined') {
        if (Shops.setPrologueActive) Shops.setPrologueActive(false);
        if (Shops.housePhone && Shops.housePhone.userData && Shops.housePhone.userData.handset) {
          Shops.housePhone.userData.handset.visible = true;
        }
      }

      if (game) {
        game.prologueDone = true;
        if (game.save) game.save(true);
        const isTouch = typeof TouchControls !== 'undefined' && !!TouchControls.enabled;
        if (!isTouch && game.renderer && game.renderer.domElement && typeof game.renderer.domElement.requestPointerLock === 'function') {
          try {
            const p = game.renderer.domElement.requestPointerLock();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
        if (typeof Missions !== 'undefined' && !Missions.active && Missions.start) {
          const firstQuest = Missions.next || (Missions.list && Missions.list[0]);
          if (firstQuest) Lesson.begin(() => Missions.start(firstQuest));
        }
      }

      this._game = null;
    }
  };

  return controller;
})();
