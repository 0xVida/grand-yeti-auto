// Controls
// What every key, mouse button and gamepad button does, on foot and in a car, and the table where players change it.
// The game itself only knows short action tokens ('w' is forward, 'lmb' is fire...); this file turns inputs into them.

const Controls = (() => {
  const SAVE_KEY = 'gya_controls';

  // id, name, token, keys on foot, keys in a car, pad on foot, pad in a car. null: does nothing there.
  const ACTIONS = [
    ['fire', 'Attack / fire', 'lmb', ['Mouse0'], null, 'Pad7', null],
    ['aim', 'Aim / guard', 'rmb', ['Mouse2'], null, 'Pad6', null],
    ['next', 'Next weapon', 'e', ['KeyE', 'WheelDown'], null, 'Pad5', null],
    ['prev', 'Previous weapon', 'q', ['KeyQ', 'WheelUp'], null, 'Pad4', null],
    ['reload', 'Reload', 'r', ['KeyR'], null, 'Pad14', null],
    ['forward', 'Forward / accelerate', 'w', ['KeyW', 'ArrowUp'], ['KeyW', 'ArrowUp'], 'stick', 'Pad7'],
    ['back', 'Backward / brake', 's', ['KeyS', 'ArrowDown'], ['KeyS', 'ArrowDown'], 'stick', 'Pad6'],
    ['left', 'Left', 'a', ['KeyA', 'ArrowLeft'], ['KeyA', 'ArrowLeft'], 'stick', 'stick'],
    ['right', 'Right', 'd', ['KeyD', 'ArrowRight'], ['KeyD', 'ArrowRight'], 'stick', 'stick'],
    ['sprint', 'Sprint / nitro', 'shift', ['ShiftLeft', 'ShiftRight'], ['ShiftLeft', 'ShiftRight'], 'Pad0', 'Pad2'],
    ['jump', 'Jump / handbrake', ' ', ['Space'], ['Space'], 'Pad2', 'Pad0'],
    ['enter', 'Enter / leave car', 'f', ['KeyF'], ['KeyF'], 'Pad3', 'Pad3'],
    ['interact', 'Use / say hi / sit', 'g', ['KeyG'], ['KeyG'], 'Pad1', 'Pad1'],
    ['phone', 'Phone', 'p', ['KeyP'], ['KeyP'], 'Pad12', 'Pad12'],
    ['map', 'Map', 'm', ['KeyM', 'Tab'], ['KeyM', 'Tab'], 'Pad8', 'Pad8'],
    ['radio', 'Next radio station', 'r', null, ['KeyR'], null, 'Pad14'],
    ['horn', 'Horn', 'h', null, ['KeyH'], null, 'Pad10'],
    ['behind', 'Look behind', 'c', null, ['KeyC', 'Mouse1'], null, 'Pad11'],
    ['camera', 'Change camera', 'v', ['KeyV'], ['KeyV'], 'Pad13', 'Pad13'],
    ['fists', 'Fists', '1', ['Digit1'], null, '', null],
    ['pistol', 'Pistol', '2', ['Digit2'], null, '', null],
    ['smg', 'SMG', '3', ['Digit3'], null, '', null],
    ['shotgun', 'Shotgun', '4', ['Digit4'], null, '', null],
    ['rifle', 'Rifle', '5', ['Digit5'], null, '', null],
    ['sound', 'Sound on / off', 'n', ['KeyN'], ['KeyN'], '', ''],
    ['weather', 'Change weather', 'y', ['KeyY'], ['KeyY'], '', ''],
    ['time', 'Skip an hour', 't', ['KeyT'], ['KeyT'], '', '']
  ].map(([id, name, token, foot, car, padFoot, padCar]) => ({ id, name, token, keys: { foot, car }, pad: { foot: padFoot, car: padCar } }));
  const BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

  const KEY_NAMES = {
    Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click',
    Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', WheelUp: 'Wheel up', WheelDown: 'Wheel down', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=',
    BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/', Enter: 'Enter'
  };
  const PAD_NAMES = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L stick', 'R stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'],
    sony: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right']
  };
  const PAD_PAUSE = 'Pad9';

  const blank = () => ({
    keys: { foot: Object.fromEntries(ACTIONS.map((a) => [a.id, (a.keys.foot || []).slice()])), car: Object.fromEntries(ACTIONS.map((a) => [a.id, (a.keys.car || []).slice()])) },
    pad: { foot: Object.fromEntries(ACTIONS.map((a) => [a.id, /^Pad/.test(a.pad.foot || '') ? [a.pad.foot] : []])), car: Object.fromEntries(ACTIONS.map((a) => [a.id, /^Pad/.test(a.pad.car || '') ? [a.pad.car] : []])) }
  });

  let binds = blank();
  const lookup = { foot: new Map(), car: new Map() };
  const boxes = [];      // every place the table is shown
  let waiting = null;    // the box waiting for a key

  function index() {
    for (const place of ['foot', 'car']) {
      lookup[place].clear();
      for (const set of ['keys', 'pad']) for (const a of ACTIONS) for (const code of binds[set][place][a.id]) if (code) lookup[place].set(code, a.token);
    }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (saved) for (const set of ['keys', 'pad']) for (const place of ['foot', 'car']) for (const a of ACTIONS) {
        const row = saved[set] && saved[set][place] && saved[set][place][a.id];
        if (Array.isArray(row)) binds[set][place][a.id] = row.map((c) => (typeof c === 'string' ? c : '')).slice(0, 2);
      }
    } catch (_) {}
    index();
  }

  function save() {
    index();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(binds)); } catch (_) {}
  }

  const touch = () => typeof TouchControls !== 'undefined' && TouchControls.enabled;

  const api = {
    device: 'keys', // what the player last used, so prompts name the right button
    padStyle: 'xbox',
    get waiting() { return !!waiting; },

    // A letter typed without a usable key position still counts
    code(evt) {
      if (evt.code && evt.code !== 'Unidentified') return evt.code;
      const key = evt.key || '';
      return /^[a-z]$/i.test(key) ? 'Key' + key.toUpperCase() : /^\d$/.test(key) ? 'Digit' + key : key === ' ' ? 'Space' : key;
    },
    token(code, driving) { return code === 'Escape' ? 'escape' : lookup[driving ? 'car' : 'foot'].get(code) || ''; },
    tokens(code) { return [lookup.foot.get(code), lookup.car.get(code)].filter(Boolean); },
    is(id, code) { const t = BY_ID[id].token; return lookup.foot.get(code) === t || lookup.car.get(code) === t; },

    name(code) {
      if (!code) return '';
      if (code.startsWith('Pad')) return PAD_NAMES[this.padStyle][Number(code.slice(3))] || code;
      return KEY_NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
    },
    // Name of the button for an action, for prompts such as "F Enter Car"
    hint(id, driving) {
      const set = this.device === 'pad' ? 'pad' : 'keys', place = driving ? 'car' : 'foot';
      return this.name(binds[set][place][id].find(Boolean)) || '?';
    },

    bind(set, place, id, slot, code) {
      const other = code && ACTIONS.find((a) => a.id !== id && binds[set][place][a.id].includes(code));
      if (other) binds[set][place][other.id] = binds[set][place][other.id].map((c) => (c === code ? '' : c));
      const row = binds[set][place][id];
      while (row.length <= slot) row.push('');
      for (let i = 0; i < row.length; i++) if (row[i] === code) row[i] = '';
      row[slot] = code;
      save();
      return other ? other.name : '';
    },
    reset(set) { binds[set] = blank()[set]; save(); },

    // ---------------------------------------------------- the screen
    mount(box) {
      if (!box) return;
      const view = { box, set: touch() ? 'touch' : 'keys' };
      boxes.push(view);
      box.classList.add('fc-ctl');
      box.addEventListener('click', (evt) => {
        const at = evt.target.closest('[data-ctl]');
        if (!at || waiting) return;
        const [what, ...rest] = at.dataset.ctl.split(':');
        if (what === 'set') { view.set = rest[0]; this.draw(); }
        else if (what === 'reset') { this.reset(view.set); view.note = 'Back to the standard controls.'; this.draw(); }
        else if (what === 'move') TouchLayout.open();
        else if (what === 'key') this.listen(view, { set: view.set, place: rest[0], id: rest[1], slot: Number(rest[2]) });
      });
      this.drawOne(view);
    },
    draw() { boxes.forEach((v) => this.drawOne(v)); },

    drawOne(view) {
      const { box, set } = view;
      const tab = (key, name) => `<button type="button" data-ctl="set:${key}" class="${set === key ? 'is-on' : ''}">${name}</button>`;
      const old = box.querySelector('.fc-ctl-table'), keep = old ? old.scrollTop : 0;
      const top = `<div class="fc-ctl-tabs">${touch() ? tab('touch', 'Touch') : tab('keys', 'Keyboard + mouse')}${tab('pad', 'Controller')}${set === 'touch' ? '' : '<button type="button" class="fc-ctl-reset" data-ctl="reset">Reset</button>'}</div>`;
      if (set === 'touch') {
        const rows = [['Walk', 'Left thumb'], ['Sprint', 'Push the stick far'], ['Look around', 'Right thumb'], ['Map', 'Map button, or tap the radar'], ['Change weapon', 'Tap your weapon'], ['Change station', 'Tap the station name']];
        box.innerHTML = `${top}<button type="button" class="fc-ctl-move" data-ctl="move">Move the buttons</button><div class="fc-ctl-note">Drag every button to where your thumbs want it, make it bigger or smaller, then save.</div><div class="fc-ctl-touch">${rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
        return;
      }
      const cell = (a, place) => {
        const std = a[set][place];
        if (std === null) return '<td class="is-off" colspan="' + (set === 'keys' ? 2 : 1) + '">Not used</td>';
        if (std === 'stick') return '<td class="is-off">Left stick</td>';
        return Array.from({ length: set === 'keys' ? 2 : 1 }, (_, slot) => {
          const on = waiting && waiting.view === view && waiting.place === place && waiting.id === a.id && waiting.slot === slot;
          const code = binds[set][place][a.id][slot];
          return `<td><button type="button" data-ctl="key:${place}:${a.id}:${slot}" class="${on ? 'is-waiting' : ''}${code ? '' : ' is-empty'}">${on ? (set === 'pad' ? 'Press a button' : 'Press a key') : this.name(code) || '&ndash;'}</button></td>`;
        }).join('');
      };
      const wide = set === 'keys' ? 2 : 1;
      const pads = typeof Pads !== 'undefined' && Pads.connected;
      const idle = set === 'pad' ? (pads ? 'Click a box, then press a button on the controller. Right stick looks around, Menu pauses.' : 'Plug in or pair a controller and press any button on it.') : 'Click a box, then press the new key. Backspace empties it, Esc cancels. Esc always pauses.';
      box.innerHTML = `${top}<div class="fc-ctl-table"><table><thead><tr><th></th><th colspan="${wide}">On foot</th><th colspan="${wide}">In car</th></tr></thead><tbody>${ACTIONS.map((a) => `<tr><th>${a.name}</th>${cell(a, 'foot')}${cell(a, 'car')}</tr>`).join('')}</tbody></table></div><div class="fc-ctl-note">${view.note || idle}</div>`;
      view.note = '';
      box.querySelector('.fc-ctl-table').scrollTop = keep;
    },

    listen(view, slot) {
      waiting = { view, ...slot };
      this.draw();
      const stop = (evt) => { evt.preventDefault(); evt.stopImmediatePropagation(); };
      const onKey = (evt) => {
        stop(evt);
        if (evt.repeat) return;
        const code = this.code(evt);
        if (code === 'Escape') this.finish(null);
        else if (code === 'Backspace' || code === 'Delete') this.finish('');
        else if (waiting.set === 'keys') this.finish(code);
      };
      const onMouse = (evt) => { stop(evt); if (waiting.set === 'keys') this.finish('Mouse' + evt.button); else this.finish(null); };
      const onWheel = (evt) => { if (waiting.set !== 'keys') return; stop(evt); this.finish(evt.deltaY > 0 ? 'WheelDown' : 'WheelUp'); };
      const events = [['keydown', onKey], ['keyup', stop], ['mousedown', onMouse], ['wheel', onWheel], ['contextmenu', stop]];
      const opts = { capture: true, passive: false };
      events.forEach(([n, f]) => window.addEventListener(n, f, opts));
      waiting.off = () => {
        events.forEach(([n, f]) => window.removeEventListener(n, f, opts));
        // The release and click that belong to this press must not set anything off
        for (const n of ['click', 'contextmenu', 'keyup']) {
          window.addEventListener(n, stop, opts);
          setTimeout(() => window.removeEventListener(n, stop, opts), 220);
        }
      };
    },

    // code: the new button, '' to leave the box empty, null to change nothing
    finish(code) {
      if (!waiting) return;
      const w = waiting;
      waiting = null;
      w.off();
      if (code === PAD_PAUSE) w.view.note = 'That button always opens the pause menu. Pick another one.';
      else if (code !== null) {
        const taken = this.bind(w.set, w.place, w.id, w.slot, code);
        if (code) w.view.note = `${BY_ID[w.id].name} is now ${this.name(code)}.` + (taken ? ` It used to be ${taken.toLowerCase()}.` : '');
      }
      this.draw();
    }
  };

  load();
  return api;
})();

// Gamepads
// Reads the first controller, plays with it, and walks the menus with the D-pad.
const Pads = (() => {
  const DEAD = 0.18;
  const MENU_KEYS = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Escape' };
  const curve = (v) => (Math.abs(v) < DEAD ? 0 : Math.sign(v) * ((Math.abs(v) - DEAD) / (1 - DEAD)));
  const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
  const byId = (id) => document.getElementById(id);

  return {
    connected: false,
    x: 0,
    y: 0,
    _down: [],
    _step: 0,
    _at: 0,

    init(game) {
      if (typeof window === 'undefined' || typeof navigator === 'undefined' || !navigator.getGamepads) return;
      this.game = game;
      window.addEventListener('gamepadconnected', (evt) => {
        Controls.padStyle = /sony|dualshock|dualsense|054c|playstation/i.test(evt.gamepad.id) ? 'sony' : 'xbox';
        if (!this.connected) { this.connected = true; this._at = performance.now(); requestAnimationFrame(() => this._loop()); }
        if (game.running) game.hud.notify('Controller connected');
        Controls.draw();
      });
      window.addEventListener('gamepaddisconnected', () => {
        if (this._pad()) return;
        this.connected = false;
        this.x = this.y = 0;
        this._down.forEach((on, i) => { if (on) game.releaseInput('Pad' + i); });
        this._down = [];
        Controls.device = 'keys';
        Controls.draw();
        if (game.running && !game.paused) game.setPaused(true);
      });
    },

    _pad() { return Array.from(navigator.getGamepads()).find((p) => p && p.connected); },

    _loop() {
      if (!this.connected) return;
      requestAnimationFrame(() => this._loop());
      const now = performance.now(), dt = Math.min(0.05, (now - this._at) / 1000);
      this._at = now;
      const pad = this._pad();
      if (pad) this.read(pad, dt);
    },

    read(pad, dt) {
      const g = this.game, ax = pad.axes, menu = this._menu();
      const lx = curve(ax[0] || 0), ly = curve(ax[1] || 0), rx = curve(ax[2] || 0), ry = curve(ax[3] || 0);
      if (lx || ly || rx || ry) Controls.device = 'pad';
      this.x = menu ? 0 : lx;
      this.y = menu ? 0 : -ly;

      pad.buttons.forEach((b, i) => {
        const on = b.pressed || b.value > 0.4;
        if (on === !!this._down[i]) return;
        this._down[i] = on;
        if (!on) return void g.releaseInput('Pad' + i);
        Controls.device = 'pad';
        if (Controls.waiting) return void Controls.finish('Pad' + i);
        if (i === 9 && g.running && !(typeof Cutscene !== 'undefined' && Cutscene.active)) return void g.setPaused(!g.paused);
        if (menu) this._act(menu, i); else g.pressInput('Pad' + i);
      });
      if (Controls.waiting) return;

      if (menu) { // the stick steps through menus like the D-pad, repeating while it is held
        this._step -= dt;
        const dir = Math.abs(ly) > 0.5 ? (ly < 0 ? 12 : 13) : Math.abs(lx) > 0.5 ? (lx < 0 ? 14 : 15) : -1;
        if (dir < 0) this._step = 0;
        else if (this._step <= 0) { this._step = 0.24; this._act(menu, dir); }
        return;
      }
      const slow = g.aiming ? 0.45 : 1;
      if (rx || ry) {
        g.camYaw -= rx * Math.abs(rx) * 3.1 * slow * dt;
        g.camPitch = U.clamp(g.camPitch + ry * Math.abs(ry) * 1.9 * slow * dt, -0.55, 1.15);
        g.lastMouse = g.elapsed;
      }
    },

    // Which menu is on top, or null while playing
    _menu() {
      const g = this.game;
      if (typeof Cutscene !== 'undefined' && Cutscene.active) return 'keys';
      if (typeof Story !== 'undefined' && Story.active) return 'keys';
      if (g.running && typeof Shops !== 'undefined' && Shops.menuOpen) return 'keys';
      for (const id of ['fc-home-controls', 'fc-settings-modal', 'fc-newgame']) if (shown(byId(id))) return byId(id);
      if (!g.running) return byId('fc-start');
      if (g.paused) return byId('fc-pause');
      if (g.hud && g.hud.bigOpen) return 'map';
      if (typeof YetiPhone !== 'undefined' && YetiPhone.open) return byId('fc-phone');
      return null;
    },

    _act(menu, i) {
      const g = this.game, code = MENU_KEYS[i];
      if (menu === 'map') { if (i === 1 || i === 8) g.hud.toggleMap(false); return; }
      if (menu.id === 'fc-phone' && Controls.is('phone', 'Pad' + i) && i !== 12) return void YetiPhone.toggle(false);
      if (!code) return;
      if (menu === 'keys') return void window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
      if (i === 1) return void this._back(menu);
      const at = document.activeElement;
      const here = menu.contains(at) && shown(at) ? at : null;
      if (i === 0) { if (here) here.click(); else this._focus(menu, null, 13); return; }
      if (here && here.type === 'range' && (i === 14 || i === 15)) {
        here.value = Number(here.value) + (i === 15 ? 5 : -5);
        here.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      this._focus(menu, here, i);
    },

    // Moves to the nearest button in the pressed direction
    _focus(menu, from, i) {
      const list = Array.from(menu.querySelectorAll('button, input, [role="button"]')).filter((el) => el !== from && !el.disabled && shown(el));
      if (!list.length) return;
      if (!from) return void this._mark(menu.querySelector('.is-selected, .fc-tab-btn[data-active="true"]') || list[0]);
      const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      const side = i > 13, sign = i === 13 || i === 15 ? 1 : -1;
      let best = null, bestCost = Infinity;
      for (const el of list) {
        const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
        const along = (side ? dx : dy) * sign, off = Math.abs(side ? dy : dx);
        if (along < 4) continue;
        const cost = along + off * (side ? 3 : 1.2);
        if (cost < bestCost) { bestCost = cost; best = el; }
      }
      if (best) this._mark(best);
    },
    _mark(el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      el.dispatchEvent(new MouseEvent('mouseenter'));
      document.body.classList.add('is-pad');
    },

    _back(menu) {
      const g = this.game;
      if (menu.id === 'fc-phone') {
        const back = Array.from(menu.querySelectorAll('.fc-app-back')).find(shown);
        if (back) back.click(); else YetiPhone.toggle(false);
      } else if (menu.id === 'fc-pause') g.setPaused(false);
      else {
        const close = menu.querySelector('#fc-hc-close, #fc-settings-close, #fc-newgame-back');
        if (close) close.click();
      }
    }
  };
})();
