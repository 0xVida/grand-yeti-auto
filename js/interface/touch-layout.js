// Touch layout
// Lets players on a phone drag the on-screen buttons where they want them, resize them, and keep that layout.
// Positions are stored as fractions of the screen, so they survive a different phone or a turned screen.

const TouchLayout = (() => {
  const SAVE_KEY = 'gya_touch_layout';
  const SIZES = [0.7, 1.7];
  const STICK = 'stick';
  const NAMES = {
    stick: 'Walk', enter: 'Get in', interact: 'Use', reload: 'Reload', aim: 'Aim', jump: 'Jump', fire: 'Attack', left: 'Left', right: 'Right', cam: 'Camera',
    horn: 'Horn', exit: 'Get out', nitro: 'Nitro', drift: 'Drift', brake: 'Brake', gas: 'Gas', pause: 'Pause', phone: 'Phone', map: 'Map'
  };

  const read = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (_) { return null; } };
  const nodeOf = (id) => (id === STICK ? TouchControls.joyEl : TouchControls.buttons[id]);
  const ids = () => [STICK, ...Object.keys(TouchControls.buttons)];

  let spots = null;  // { id: { x, y, s } }, or null for the standard layout
  let draft = null;
  let picked = '';
  let bar = null;
  const base = {};   // standard button sizes in pixels

  function place(id, spot) {
    const el = nodeOf(id);
    if (!el) return;
    if (!spot) { el.style.cssText = ''; return; }
    const size = (id === STICK ? 116 : base[id] || 56) * spot.s, half = size / 2 + 4;
    const x = Math.max(half, Math.min(innerWidth - half, spot.x * innerWidth)), y = Math.max(half, Math.min(innerHeight - half, spot.y * innerHeight));
    if (id === STICK) Object.assign(el.style, { left: x + 'px', top: y + 'px', bottom: 'auto' });
    else Object.assign(el.style, { position: 'fixed', left: x - size / 2 + 'px', top: y - size / 2 + 'px', right: 'auto', bottom: 'auto', width: size + 'px', height: size + 'px', margin: '0' });
  }

  const apply = (from) => ids().forEach((id) => place(id, from && from[id]));

  // Where everything stands now, so moving one button never shifts its neighbours
  function measure() {
    const root = TouchControls.root, out = {};
    const was = root.className;
    for (const mode of ['is-onfoot', 'is-driving']) {
      root.className = 'is-editing ' + mode;
      for (const id of ids()) {
        const el = nodeOf(id), r = (id === STICK ? el.firstElementChild : el).getBoundingClientRect();
        if (!r.width || out[id]) continue;
        const scale = spots && spots[id] ? spots[id].s : 1;
        if (id !== STICK) base[id] = r.width / scale;
        out[id] = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, s: scale };
      }
    }
    root.className = was;
    return out;
  }

  function mode(name) {
    TouchControls.root.classList.toggle('is-driving', name === 'car');
    TouchControls.root.classList.toggle('is-onfoot', name !== 'car');
    bar.querySelectorAll('[data-lay^="mode"]').forEach((b) => b.classList.toggle('is-on', b.dataset.lay === 'mode:' + name));
    pick('');
  }

  function pick(id) {
    picked = id;
    ids().forEach((k) => nodeOf(k).classList.toggle('is-picked', k === id));
    bar.querySelector('.fc-lay-name').textContent = id ? NAMES[id] || id : 'Drag a button';
    bar.querySelectorAll('[data-lay^="size"]').forEach((b) => { b.disabled = !id || id === STICK; });
  }

  function onDown(evt) {
    if (!draft) return;
    const btn = evt.target.closest('[data-tc], .fc-tc-joy');
    if (!btn) return;
    evt.preventDefault();
    evt.stopPropagation();
    if (evt.type !== 'pointerdown') return; // touchstart only has to be kept away from the game
    const id = btn.dataset.tc || STICK, spot = draft[id];
    pick(id);
    const dx = spot.x * innerWidth - evt.clientX, dy = spot.y * innerHeight - evt.clientY;
    const move = (e) => {
      if (e.pointerId !== evt.pointerId) return;
      spot.x = Math.max(0.02, Math.min(0.98, (e.clientX + dx) / innerWidth));
      spot.y = Math.max(0.03, Math.min(0.97, (e.clientY + dy) / innerHeight));
      place(id, spot);
    };
    const up = (e) => {
      if (e.pointerId !== evt.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function build() {
    bar = document.createElement('div');
    bar.id = 'fc-layout-bar';
    bar.innerHTML = '<div class="fc-lay-row"><button type="button" data-lay="mode:foot">On foot</button><button type="button" data-lay="mode:car">In car</button>'
      + '<i></i><button type="button" data-lay="size:-1" aria-label="Smaller">&minus;</button><span class="fc-lay-name"></span><button type="button" data-lay="size:1" aria-label="Bigger">+</button></div>'
      + '<div class="fc-lay-row"><button type="button" data-lay="reset">Reset</button><button type="button" data-lay="cancel">Cancel</button><button type="button" class="fc-lay-save" data-lay="save">Save</button></div>';
    document.body.appendChild(bar);
    bar.addEventListener('click', (evt) => {
      const at = evt.target.closest('[data-lay]');
      if (!at || !draft) return;
      evt.stopPropagation();
      const [what, arg] = at.dataset.lay.split(':');
      if (what === 'mode') mode(arg);
      else if (what === 'size' && picked) { draft[picked].s = Math.max(SIZES[0], Math.min(SIZES[1], draft[picked].s + Number(arg) * 0.1)); place(picked, draft[picked]); }
      else if (what === 'reset') { const keep = spots; spots = null; apply(null); draft = measure(); draft.standard = true; spots = keep; pick(''); }
      else if (what === 'cancel') api.close(false);
      else if (what === 'save') api.close(true);
    });
    for (const type of ['pointerdown', 'touchstart', 'mousedown', 'click']) TouchControls.root.addEventListener(type, onDown, { capture: true, passive: false });
    window.addEventListener('resize', () => apply(draft || spots));
  }

  const api = {
    get editing() { return !!draft; },

    init() {
      if (!TouchControls.enabled) return;
      build();
      const saved = read();
      if (!saved) return;
      measure(); // learns the standard sizes
      spots = saved;
      apply(spots);
    },

    open() {
      if (!TouchControls.enabled || draft) return;
      draft = measure();
      TouchControls.root.classList.remove('is-hidden');
      TouchControls.root.classList.add('is-editing');
      document.body.classList.add('is-layout');
      apply(draft);
      mode(TouchControls.game && TouchControls.game.running && TouchControls.game.driving ? 'car' : 'foot');
    },

    close(keep) {
      if (keep) {
        const untouched = draft.standard && JSON.stringify(draft) === JSON.stringify({ ...measureStandard(), standard: true });
        delete draft.standard;
        spots = untouched ? null : draft;
        try { if (spots) localStorage.setItem(SAVE_KEY, JSON.stringify(spots)); else localStorage.removeItem(SAVE_KEY); } catch (_) {}
      }
      draft = null;
      pick('');
      apply(spots);
      TouchControls.root.classList.remove('is-editing');
      document.body.classList.remove('is-layout');
      TouchControls.update();
    },

    restStick() { if (spots || draft) place(STICK, (draft || spots)[STICK]); },

    // The stick wakes around where it was put; by default that is the lower left of the screen
    inStickZone(x, y, zone) {
      const at = spots && spots[STICK];
      if (!at) return x < innerWidth * zone.width && y > innerHeight * zone.top;
      return Math.abs(x / innerWidth - at.x) < 0.23 && Math.abs(y / innerHeight - at.y) < 0.38;
    }
  };

  function measureStandard() {
    const keep = spots;
    spots = null;
    apply(null);
    const out = measure();
    spots = keep;
    return out;
  }

  return api;
})();
