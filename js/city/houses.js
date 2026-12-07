// Frost city homes
// Suburban homes with garages, town houses and brick apartment blocks over neon-lit shops. Every wall, window, door, sign and light bulb
// shares one painted texture and one material, so a whole neighbourhood is a single extra draw per map cell.

const Houses = (() => {
  const SIZE = 1024;
  const BAND = 3.2; // metres of wall covered by one strip of the texture
  const SNOW = 0xe2ebf3;
  const TRIM = 0xd9dfe5;
  const PINE = 0x6b6259;

  const SIDING = [0x8fa0b0, 0x6d7a88, 0xc8bba6, 0x8a5f58, 0xa89a92, 0xd2cdc4, 0x5d6266, 0x9a8674];
  const BRICK = [0x7d4a42, 0x5f5552, 0x93796a, 0x6a6f78, 0x84574c, 0x4f5660];
  const DOORS = ['doorDark', 'doorPale'];
  const LIT = ['lit', 'tv'];
  const SIGNS = ['NOODLES', 'PAWN', '24H MART', 'TATTOO', 'BARBER', 'LIQUOR', 'VIDEO', 'POOL HALL'];
  const AWNINGS = [0x2a3340, 0x3a2d3c, 0x24383f, 0x3b3f48];

  // Texture regions in pixels: x, y (from the top), width, height
  const AREA = {
    lit: [0, 512, 256, 256], tv: [256, 512, 256, 256], dark: [512, 512, 256, 256], shop: [768, 512, 256, 256],
    doorDark: [0, 768, 128, 256], doorPale: [128, 768, 128, 256],
    plain: [264, 776, 112, 112], planks: [384, 768, 128, 256],
    bulb0: [264, 904, 24, 24], neon: [296, 904, 24, 24], lamp: [296, 936, 24, 24]
  };
  SIGNS.forEach((name, i) => { AREA['sign' + i] = [512 + (i % 2) * 256, 768 + (i >> 1) * 64, 256, 64]; });

  // ---------------- the painted texture ----------------
  function paint() {
    const alb = Tex.canvas(SIZE, SIZE), emi = Tex.canvas(SIZE, SIZE);
    if (!alb) return {};
    const a = alb.getContext('2d', { willReadFrequently: true }), e = emi.getContext('2d');
    const rnd = U.seeded(811);
    const fill = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    fill(a, '#ffffff', 0, 0, SIZE, SIZE);
    fill(e, '#000000', 0, 0, SIZE, SIZE);

    // Overlapping boards, each with a shadow under its lip
    for (let y = 0; y < 256; y += 16) {
      const tone = 243 + rnd() * 6;
      fill(a, `rgb(${tone},${tone},${tone})`, 0, y, SIZE, 16);
      fill(a, 'rgba(255,255,255,.55)', 0, y, SIZE, 1);
      fill(a, 'rgba(20,26,36,.10)', 0, y + 12, SIZE, 2);
      fill(a, 'rgba(16,22,32,.34)', 0, y + 14, SIZE, 2);
    }

    // Brick courses in running bond
    fill(a, '#cfc7bd', 0, 256, SIZE, 256);
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 32; col++) {
        const x = col * 32 + (row % 2) * 16, t = 196 + rnd() * 58;
        fill(a, `rgb(${t},${t - 4},${t - 8})`, x + 1, 257 + row * 16, 30, 14);
        fill(a, 'rgba(255,255,255,.18)', x + 1, 257 + row * 16, 30, 2);
        fill(a, 'rgba(40,20,20,.22)', x + 1, 269 + row * 16, 30, 2);
      }
    }

    const pane = (key, sky, glow, inside) => {
      const [x, y] = AREA[key];
      const g = a.createLinearGradient(x, y, x + 120, y + 256);
      sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
      a.fillStyle = g; a.fillRect(x, y, 256, 256);
      if (glow) {
        const w = e.createRadialGradient(x + 128, y + 90, 10, x + 128, y + 128, 190);
        glow.forEach((c, i) => w.addColorStop(i / (glow.length - 1), c));
        e.fillStyle = w; e.fillRect(x, y, 256, 256);
      }
      if (inside) inside(x, y);
      // One soft streak of sky across the glass
      a.save(); a.beginPath(); a.rect(x, y, 256, 256); a.clip();
      a.fillStyle = 'rgba(215,235,250,.16)';
      a.beginPath(); a.moveTo(x + 30, y + 256); a.lineTo(x + 170, y); a.lineTo(x + 226, y); a.lineTo(x + 86, y + 256); a.fill();
      a.restore();
    };
    const frame = (key, cols, rows, edge) => {
      const [x, y] = AREA[key];
      const bar = (bx, by, w, h) => { fill(a, '#d5dbe1', bx, by, w, h); fill(a, 'rgba(60,40,30,.28)', bx, by + h - 2, w, 2); fill(e, '#000', bx, by, w, h); };
      for (let c = 1; c < cols; c++) bar(x + c * 256 / cols - 5, y, 10, 256);
      for (let r = 1; r < rows; r++) bar(x, y + r * 256 / rows - 5, 256, 10);
      bar(x, y, 256, edge); bar(x, y + 256 - edge, 256, edge); bar(x, y, edge, 256); bar(x + 256 - edge, y, edge, 256);
    };
    const blinds = (drop, slat, lit) => (x, y) => {
      for (let k = 0; k < drop; k += 11) { fill(a, slat, x, y + k, 256, 8); fill(e, lit, x, y + k, 256, 8); }
      fill(a, '#aeb6be', x, y + drop, 256, 5); fill(e, '#000', x, y + drop, 256, 5);
    };
    pane('lit', ['#7d7466', '#a8977c', '#5b5750'], ['#ffe2b0', '#e9b16c', '#7a4a22'], blinds(120, '#c4c0b6', '#c98f52'));
    frame('lit', 2, 1, 12);
    pane('tv', ['#4a5c74', '#6b86a6', '#2c3a4c'], ['#b8dcff', '#5f9fe0', '#16304f'], (x, y) => { // somebody watching television in the dark
      for (const [c, set, seat] of [[a, '#cfe6fa', '#232c38'], [e, '#e2f3ff', '#04070c']]) {
        fill(c, set, x + 142, y + 104, 78, 48); fill(c, seat, x + 36, y + 170, 78, 86); c.fillStyle = seat; c.beginPath(); c.arc(x + 76, y + 156, 22, 0, 7); c.fill();
      }
    });
    frame('tv', 2, 1, 12);
    pane('dark', ['#6e8399', '#3d4f63', '#222e3c'], null, blinds(190, '#77828e', '#000'));
    frame('dark', 2, 1, 12);
    pane('shop', ['#5f6b78', '#8b9aa8', '#3b444f'], ['#e6f4ff', '#a9cbe6', '#3f5b78'], (x, y) => {
      const goods = ['#d8dde2', '#59636f', '#a34a5a', '#4a7fa8', '#8d8f98'];
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = y + 92 + shelf * 66;
        for (let gx = 18; gx < 236;) {
          const w = 14 + rnd() * 20, h = 18 + rnd() * 26, col = goods[Math.floor(rnd() * 5)];
          fill(a, col, x + gx, sy - h, w, h); e.globalAlpha = 0.55; fill(e, col, x + gx, sy - h, w, h); e.globalAlpha = 1;
          gx += w + 5 + rnd() * 8;
        }
        fill(a, '#2b323b', x, sy, 256, 7); fill(e, '#0a0d12', x, sy, 256, 7);
      }
    });
    frame('shop', 2, 1, 10);

    const door = (key, col, dark) => {
      const [x, y] = AREA[key];
      fill(a, '#c6cdd4', x, y, 128, 256); fill(a, col, x + 10, y + 10, 108, 246);
      for (const [px, py, w, h] of [[22, 150, 38, 88], [68, 150, 38, 88]]) { fill(a, dark, x + px, y + py, w, h); fill(a, col, x + px + 5, y + py + 5, w - 8, h - 8); }
      fill(a, dark, x + 22, y + 24, 84, 40); fill(a, '#d9b374', x + 26, y + 28, 76, 32); fill(e, '#ffbf66', x + 26, y + 28, 76, 32);
      for (const c of [a, e]) fill(c, c === a ? '#c6cdd4' : '#000', x + 62, y + 28, 4, 32);
      a.fillStyle = '#e0b45a'; a.beginPath(); a.arc(x + 106, y + 144, 6, 0, 7); a.fill();
    };
    door('doorDark', '#37424f', '#28313c');
    door('doorPale', '#8c97a2', '#6f7a86');

    for (let k = 0; k < 8; k++) {
      const t = 214 + rnd() * 36, x = 384 + k * 16;
      fill(a, `rgb(${t},${t},${t})`, x, 768, 16, 256);
      for (let j = 0; j < 5; j++) fill(a, 'rgba(50,30,20,.12)', x + 2 + rnd() * 11, 768, 1, 256);
      fill(a, 'rgba(30,20,14,.55)', x, 768, 2, 256);
    }

    [['bulb0', '#ff5fae'], ['lamp', '#ffe6c0'], ['neon', '#5fe0ff']].forEach(([key, col]) => {
      const [x, y, w, h] = AREA[key];
      for (const c of [a, e]) fill(c, col, x - 4, y - 4, w + 8, h + 8);
    });

    SIGNS.forEach((name, i) => {
      const [x, y, w, h] = AREA['sign' + i];
      const tube = ['#ff5fae', '#5fe0ff', '#ff7a5c', '#b58cff'][(i * 3 + 1) % 4];
      fill(a, '#141a22', x, y, w, h);
      for (const c of [a, e]) {
        c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
        c.font = "italic 700 42px 'Barlow Condensed', 'Arial Narrow', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.shadowColor = tube; c.shadowBlur = 14; c.strokeStyle = tube; c.lineWidth = 5; c.strokeText(name, x + w / 2, y + h / 2 + 2, w - 40);
        c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.fillText(name, x + w / 2, y + h / 2 + 2, w - 40);
        c.restore();
      }
    });
    return { map: Tex.make(alb), emissive: Tex.make(emi) };
  }

  function material() {
    const tex = Tex.once('houses', paint) || {};
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map || null, emissiveMap: tex.emissive || null, emissive: new THREE.Color(1, 0.86, 0.68), vertexColors: true, roughness: 0.86, metalness: 0
    });
    return typeof Env !== 'undefined' && Env.night ? Env.night(mat, 1.15, 0.13) : mat;
  }

  // ---------------- drawing tools ----------------
  const uvOf = (key) => { const [x, y, w, h] = AREA[key]; return [(x + 1) / SIZE, 1 - (y + h - 1) / SIZE, (w - 2) / SIZE, (h - 2) / SIZE]; };
  const paintOf = (hex) => (hex && hex.isColor ? hex : U.C(hex));

  class Kit {
    // `small` holds rails, sills, bulbs and icicles: they cast no shadow and are not drawn from far away
    constructor(g, small) { this.big = this.g = g; this.small = small; }

    fine(draw) {
      const was = this.g;
      this.g = this.small;
      draw();
      this.g = was;
    }

    face(o, u, v, n, key, col) {
      const t = uvOf(key);
      this.g.quad(o, u, v, n, [t[0], t[1]], t[2], t[3], paintOf(col));
    }

    // A box standing on y, coloured flat, or wearing one texture region on every side
    box(x, y, z, w, h, d, col, key = 'plain', under = false, hide = '', solid = false) {
      if (!solid && this.g === this.big && Math.min(Math.max(w, h), Math.max(h, d), Math.max(w, d)) < 0.27) return void this.fine(() => this.box(x, y, z, w, h, d, col, key, under, hide));
      const more = hair();
      w += more * 2; d += more * 2; h += more;
      const c = paintOf(col), X = x + w / 2, x0 = x - w / 2, Z = z + d / 2, z0 = z - d / 2;
      if (hide !== '+z') this.face([x0, y, Z], [w, 0, 0], [0, h, 0], [0, 0, 1], key, c);
      if (hide !== '-z') this.face([X, y, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], key, c);
      if (hide !== '+x') this.face([X, y, Z], [0, 0, -d], [0, h, 0], [1, 0, 0], key, c);
      if (hide !== '-x') this.face([x0, y, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], key, c);
      this.face([x0, y + h, Z], [w, 0, 0], [0, 0, -d], [0, 1, 0], key, c);
      if (under) this.face([x0, y, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], key, c);
    }

    // Four walls of boards or bricks; strips are cut where the texture band ends
    walls(x, y, z, w, h, d, col, kind = 'siding') {
      const c = paintOf(col), top = kind === 'siding' ? 0 : 256;
      for (let at = 0; at < h - 1e-3; at += BAND) {
        const run = Math.min(BAND, h - at), v = 1 - (top + 256 - 0.5) / SIZE, span = (run / BAND) * 255 / SIZE;
        const x0 = x - w / 2, X = x + w / 2, z0 = z - d / 2, Z = z + d / 2, Y = y + at, up = [0, run, 0];
        this.g.quad([x0, Y, Z], [w, 0, 0], up, [0, 0, 1], [0, v], w / 12.8, span, c);
        this.g.quad([X, Y, z0], [-w, 0, 0], up, [0, 0, -1], [0, v], w / 12.8, span, c);
        this.g.quad([X, Y, Z], [0, 0, -d], up, [1, 0, 0], [0, v], d / 12.8, span, c);
        this.g.quad([x0, Y, z0], [0, 0, d], up, [-1, 0, 0], [0, v], d / 12.8, span, c);
      }
    }

    // Triangle of boards under a roof, in rows so the boards stay level
    gable(x, y, z, half, h, axis, sign, col) {
      const c = paintOf(col), g = this.g, rows = Math.ceil(h / BAND);
      const n = axis === 'z' ? [0, 0, sign] : [sign, 0, 0];
      const at = (s, yy) => (axis === 'z' ? [x + s * sign, yy, z] : [x, yy, z - s * sign]);
      for (let r = 0; r < rows; r++) {
        const lo = r * BAND, hi = Math.min(h, lo + BAND), wl = half * (1 - lo / h), wh = half * (1 - hi / h);
        const pts = [[-wl, lo], [wl, lo], [wh, hi], [-wh, hi]], base = g.count, v0 = 1 - 255.5 / SIZE;
        for (const [s, yy] of pts) {
          g.pos.push(...at(s, y + yy)); g.nor.push(...n);
          g.uv.push(s / 12.8 + 0.5, v0 + ((yy - lo) / BAND) * 255 / SIZE); g.col.push(c.r, c.g, c.b);
        }
        g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }

    // A slab lying on a slope: `o` is the lower left corner, `u` runs along the eave, `v` climbs the roof
    slab(o, u, v, t, col, soffit = false) {
      const c = paintOf(col), cr = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize();
      const n = [cr.x, cr.y, cr.z], up = n.map((k) => k * t), add = (p, q) => p.map((k, i) => k + q[i]), neg = (p) => p.map((k) => -k);
      const un = new THREE.Vector3(...u).normalize().toArray(), vn = new THREE.Vector3(...v).normalize().toArray();
      this.face(add(o, up), u, v, n, 'plain', c);
      this.face(o, u, up, neg(vn), 'plain', c);
      this.face(add(add(o, u), v), neg(u), up, vn, 'plain', c);
      this.face(add(o, u), v, up, un, 'plain', c);
      this.face(add(o, v), neg(v), up, neg(un), 'plain', c);
      if (soffit) this.face(add(o, v), u, neg(v), neg(n), 'plain', c);
    }

    // Framed window: painted glass, a lintel, and a sill holding a line of snow
    window(x, y, z, w, h, axis, sign, key, trim = TRIM) {
      const c = paintOf(0xffffff), wall = (sign > 0 ? '-' : '+') + axis; // the side against the wall is never seen
      const put = (along, up, out, a, b, d, col) => (axis === 'z' ? this.box(x + along, y + up, z + sign * out, a, b, d, col, 'plain', false, wall) : this.box(x + sign * out, y + up, z + along, d, b, a, col, 'plain', false, wall));
      if (axis === 'z') this.face([x - sign * w / 2, y, z + sign * 0.05], [sign * w, 0, 0], [0, h, 0], [0, 0, sign], key, c);
      else this.face([x + sign * 0.05, y, z + sign * w / 2], [0, 0, -sign * w], [0, h, 0], [sign, 0, 0], key, c);
      put(0, h, 0.08, w + 0.36, 0.2, 0.16, trim);
      put(0, -0.16, 0.12, w + 0.3, 0.16, 0.24, trim);
      put(0, 0, 0.14, w + 0.2, 0.1, 0.2, SNOW);
    }

    icicles(from, to, rnd, gap = 0.55) {
      const c = paintOf(0xc9e4f5), len = Math.hypot(to[0] - from[0], to[2] - from[2]), g = this.small, t = uvOf('plain');
      const dx = (to[0] - from[0]) / len, dz = (to[2] - from[2]) / len;
      for (let s = 0.2 + rnd() * gap; s < len - 0.1; s += gap * (0.5 + rnd())) {
        const h = 0.16 + rnd() * rnd() * 0.62, r = 0.045 + h * 0.05, x = from[0] + dx * s, z = from[2] + dz * s, y = from[1] + (to[1] - from[1]) * (s / len);
        for (const [ax, az, nx, nz] of [[dx, dz, -dz, dx], [-dx, -dz, dz, -dx]]) {
          const b = g.count;
          g.pos.push(x - ax * r, y, z - az * r, x, y - h, z, x + ax * r, y, z + az * r);
          for (let k = 0; k < 3; k++) { g.nor.push(nx, 0.2, nz); g.uv.push(t[0] + 0.02, t[1] + 0.02); g.col.push(c.r, c.g, c.b); }
          g.idx.push(b, b + 1, b + 2, b, b + 2, b + 1);
        }
      }
    }

    lamp(x, y, z) {
      this.box(x, y, z, 0.2, 0.3, 0.2, 0xffffff, 'lamp', true);
      this.box(x, y + 0.3, z, 0.28, 0.07, 0.28, 0x2c3036);
    }

    // Stand-in batch, so older parts (stairs, fences) are drawn in this material
    get batch() {
      const kit = this;
      return () => ({ box: (x, y, z, w, h, d, o = {}) => kit.box(x, y, z, w, h, d, o.color || 0xffffff, 'plain', false, '', true) });
    }
  }

  // Pitched roof: dark shingles showing at the edges, a thick blanket of snow, icicles, optional lights
  function roof(k, x, y, z, w, d, h, alongZ, rnd, opt = {}) {
    const over = opt.over ?? 0.75, half = (alongZ ? w : d) / 2, len = (alongZ ? d : w) + over * 2;
    const drop = h * (over / half), reach = half + over, rise = h + drop, ye = y - drop;
    for (const s of [-1, 1]) {
      let o, u, v;
      if (alongZ) { o = [x + s * reach, ye, z + s * len / 2]; u = [0, 0, -s * len]; v = [-s * reach, rise, 0]; }
      else { o = [x - s * len / 2, ye, z + s * reach]; u = [s * len, 0, 0]; v = [0, rise, -s * reach]; }
      k.slab(o, u, v, 0.16, opt.shingle || 0x2e343c, true);
      const l = Math.hypot(reach, rise), nx = rise / l, ny = reach / l, inset = 0.09, up = 0.17;
      const un = u.map((c) => c / len), vn = v.map((c) => c / l), nrm = alongZ ? [s * nx, ny, 0] : [0, ny, s * nx];
      const so = o.map((c, i) => c + un[i] * inset + vn[i] * inset * 1.4 + nrm[i] * up);
      k.slab(so, un.map((c) => c * (len - inset * 2)), vn.map((c) => c * (l - inset * 1.2)), opt.snow ?? 0.18, SNOW);
      const e = o.map((c, i) => c + nrm[i] * 0.03);
      k.icicles(e, e.map((c, i) => c + u[i]), rnd, opt.gap);
    }
    if (opt.wall) for (const s of [-1, 1]) {
      if (alongZ) k.gable(x, y, z + s * d / 2, half, h, 'z', s, opt.wall); else k.gable(x + s * w / 2, y, z, half, h, 'x', s, opt.wall);
    }
  }

  function chimney(k, x, y, z, h, col) {
    k.walls(x, y, z, 1.05, h, 1.05, col, 'brick');
    k.box(x, y + h, z, 1.3, 0.2, 1.3, 0x8d8a86);
    k.box(x, y + h + 0.2, z, 1.16, 0.2, 1.16, SNOW);
    for (const s of [-1, 1]) k.box(x + s * 0.24, y + h + 0.36, z, 0.26, 0.36, 0.26, 0x4a4f57);
    World.chimneys.push({ x, y: y + h + 0.8, z });
  }

  // Snow lawn with a shovelled path, a mailbox and winter clutter
  function yard(k, cx, cz, w, d, doorZ, rnd, opt = {}) {
    const y = World.CURB, front = cz + d / 2;
    const mid = opt.lot ?? cx;
    k.box(mid, y, cz, w, 0.07, d, SNOW);
    for (let z = doorZ; z < front - 0.2; z += 0.82) k.box(cx + (rnd() - 0.5) * 0.14, y + 0.03, z + 0.36, 1.5 + rnd() * 0.24, 0.075, 0.7, U.pick([0x8f959a, 0x9ba0a3, 0x858a90]));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) World.gardenMounds.push({ x: cx + s * (1.35 + rnd() * 0.3), y: y + 0.03, z: doorZ + (front - doorZ) * ((i + 0.5) / 4), rx: 0.5, ry: 0.2 + rnd() * 0.1, rz: 0.75, yaw: 0 });
      for (let i = 0; i < 3; i++) World.gardenMounds.push({ x: mid + s * (w * 0.5 - 0.8), y: y + 0.03, z: cz + (i - 1) * d * 0.3, rx: 0.6 + rnd() * 0.4, ry: 0.22 + rnd() * 0.16, rz: 1.1 + rnd(), yaw: 0 });
    }
    const mail = opt.side || 1, mx = cx + mail * 1.9, mz = front + 0.1;
    k.box(mx, y, mz, 0.12, 1.0, 0.12, PINE); k.box(mx, y + 1.0, mz, 0.34, 0.32, 0.56, opt.door || 0x37424f); k.box(mx, y + 1.32, mz, 0.36, 0.09, 0.58, SNOW);
    k.box(mx + 0.2, y + 1.14, mz + 0.1, 0.04, 0.24, 0.1, 0xc0392f);
    const sx = cx - mail * (w * 0.33), sz = front - 1.3;
    if (!opt.drive) for (const s of [-0.4, 0.5]) World.gardenShrubs.push({ x: sx + s, y: y + 0.05, z: sz, s: 0.8 + rnd() * 0.4, yaw: rnd() * 6, holly: false });
  }

  function dish(k, x, y, z) {
    k.box(x, y, z, 0.08, 0.35, 0.08, 0x4a4f57); k.box(x, y + 0.3, z + 0.1, 0.72, 0.72, 0.1, 0xc4cad0); k.box(x, y + 0.6, z + 0.36, 0.06, 0.06, 0.5, 0x4a4f57);
  }

  // Garage on the side of the house, a cleared drive down to the street and a hoop over the door
  function garage(k, x, z, w, d, col, rnd, lotFront) {
    const y = World.CURB, front = z + d / 2, h = 3;
    k.walls(x, y, z, w, h, d, col);
    k.box(x, y + h, z, w + 0.5, 0.2, d + 0.5, 0x2e343c); k.box(x, y + h + 0.2, z, w + 0.36, 0.2, d + 0.36, SNOW);
    k.box(x, y + 0.02, front + 0.03, w - 0.7, 2.5, 0.1, 0xd9dfe5);
    for (let r = 0; r < 4; r++) k.box(x, y + 0.1 + r * 0.62, front + 0.1, w - 1, 0.52, 0.04, 0xaab3bc);
    k.lamp(x + (w / 2 - 0.2), y + 2.2, front + 0.12);
    k.box(x, y + 0.03, (front + lotFront) / 2, w - 0.6, 0.06, lotFront - front, 0x6d747c);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) World.gardenMounds.push({ x: x + s * (w / 2 - 0.1), y: y + 0.03, z: front + (lotFront - front) * ((i + 0.5) / 4), rx: 0.4, ry: 0.24, rz: 1, yaw: 0 });
    if (rnd() < 0.6) { k.box(x, y + 2.75, front + 0.35, 1.2, 0.85, 0.07, 0xe2ebf3); k.box(x, y + 2.9, front + 0.4, 0.5, 0.4, 0.03, 0xb5402f); k.box(x, y + 2.85, front + 0.62, 0.48, 0.05, 0.46, 0xc4552f); }
    World.addCollider(x, z, w, d, h);
  }

  const picket = (gateW) => { const color = U.pick([0xd9dfe5, 0x565d66]); return { color, post: color, gateW }; };
  const lit = (rnd) => (rnd() < 0.55 ? LIT[rnd() < 0.72 ? 0 : 1] : 'dark');

  // ---------------- the three homes ----------------
  function cottage(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), rnd = World.rnd, y = World.CURB;
    const w = 10.5, gw = 4.6, d = World.snap(Math.min(lotD - 8.6, 8.75 + rnd() * 2.4), 1.75), h = 3.5;
    const lot = cx, side = rnd() < 0.5 ? 1 : -1; // the garage stands on the other side from the chimney
    cx += side * (gw / 2 + 0.05);
    const col = U.pick(SIDING), brick = U.pick(BRICK), bz = cz - 2, front = bz + d / 2, base = y + 0.55, red = rnd() < 0.5;
    const alongZ = rnd() < 0.5, rh = alongZ ? w * 0.34 : d * 0.36;
    yard(k, cx, cz, lotW - 0.8, lotD - 0.8, front + 3.1, rnd, { side, drive: true, lot, door: 0x37424f });
    garage(k, cx - side * (w / 2 + gw / 2), bz + 0.6, gw, 6.6, col, rnd, cz + lotD / 2 - 0.4);

    k.walls(cx, y, bz, w + 0.24, 0.62, d + 0.24, 0x8c9096, 'brick');
    k.walls(cx, base, bz, w, h, d, col);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(cx + sx * w / 2, base, bz + sz * d / 2, 0.3, h, 0.3, TRIM);
    roof(k, cx, base + h, bz, w, d, rh, alongZ, rnd, { wall: col });
    k.box(cx, base + h - 0.24, bz, w + 0.14, 0.24, d + 0.14, TRIM);

    // Porch: deck, posts, rails and its own little roof
    const pw = w * 0.62, pd = 2.3, pf = front + pd;
    k.box(cx, y, front + pd / 2, pw, 0.55, pd, PINE); k.box(cx, y + 0.55, front + pd / 2, pw + 0.1, 0.05, pd + 0.1, 0x565d66);
    k.box(cx, y, pf + 0.28, 2, 0.36, 0.56, 0x565d66); k.box(cx, y, pf + 0.72, 2, 0.18, 0.4, 0x565d66);
    for (const s of [-1, 1]) {
      const px = cx + s * (pw / 2 - 0.16);
      k.box(px, y + 0.6, pf - 0.16, 0.24, 2.5, 0.24, TRIM); k.box(cx + s * 1.12, y + 0.6, pf - 0.16, 0.16, 0.95, 0.16, TRIM);
      const rl = pw / 2 - 1.2, rx = cx + s * (1.12 + rl / 2);
      k.box(rx, y + 1.45, pf - 0.16, rl, 0.1, 0.14, TRIM); k.box(rx, y + 1.55, pf - 0.16, rl, 0.09, 0.18, SNOW);
      for (let b = 0; b < 4; b++) k.box(cx + s * (1.12 + rl * ((b + 0.5) / 4)), y + 0.6, pf - 0.16, 0.08, 0.86, 0.08, TRIM);
      k.box(px, y + 1.45, front + pd / 2, 0.14, 0.1, pd - 0.3, TRIM);
      k.lamp(cx + s * 1.05, y + 2.3, front + 0.14);
    }
    const po = 0.35, low = y + 3.05, run = pd + po;
    k.slab([cx - pw / 2 - po, low, pf + po], [pw + po * 2, 0, 0], [0, 0.72, -run], 0.14, 0x2e343c, true);
    k.slab([cx - pw / 2 - po + 0.07, low + 0.17, pf + po - 0.08], [pw + po * 2 - 0.14, 0, 0], [0, 0.7, -run + 0.1], 0.26, SNOW);
    k.icicles([cx - pw / 2 - po, low + 0.02, pf + po], [cx + pw / 2 + po, low + 0.02, pf + po], rnd, 0.4);

    k.face([cx - 0.68, y + 0.6, front + 0.06], [1.36, 0, 0], [0, 2.45, 0], [0, 0, 1], red ? DOORS[0] : DOORS[1], 0xffffff);
    for (const s of [-1, 1]) {
      k.window(cx + s * w * 0.31, y + 1.35, front, 1.7, 1.6, 'z', 1, s === side ? 'lit' : lit(rnd));
      for (const zz of [-0.24, 0.24]) k.window(cx + s * w / 2, y + 1.35, bz + zz * d, 1.4, 1.6, 'x', s, lit(rnd));
      k.window(cx + s * w * 0.25, y + 1.35, bz - d / 2, 1.5, 1.6, 'z', -1, lit(rnd));
    }
    if (alongZ) for (const s of [-1, 1]) k.window(cx, base + h + 0.55, bz + s * d / 2, 1.4, 1.35, 'z', s, 'lit');
    else { // dormer looking at the street
      const dz = bz + d * 0.29, dy = base + h + rh * 0.24;
      k.walls(cx, dy, dz, 2.3, 1.7, 2.4, col); k.window(cx, dy + 0.35, dz + 1.2, 1.3, 1.15, 'z', 1, 'lit');
      roof(k, cx, dy + 1.7, dz, 2.3, 2.4, 0.95, true, rnd, { wall: col, over: 0.35, snow: 0.22, gap: 0.35 });
    }
    chimney(k, cx + side * w * 0.3, base + h, bz - d * 0.22, rh + 1.1, brick);
    dish(k, cx + side * w * 0.42, base + h + (alongZ ? 0.5 : 0.1), front + (alongZ ? -1.5 : 0.5));
    Buildings.residentialTrashBins(lot, y, cz, w, d + pd, lotW, lotD, -side);
    World.addCollider(cx, bz + 0.7, w + 0.5, d + pd, h + 4);
    World.lots.push({ cx, cz: bz + 1, w, d: d + pd, h: h + rh + 1, style: 'bungalow' });
  }

  function house(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), rnd = World.rnd, y = World.CURB;
    const stairs = rnd() < 0.5, side = rnd() < 0.5 ? 1 : -1, floors = 2 + (rnd() < 0.4 ? 1 : 0), fh = 3.3;
    const w = World.snap(Math.min(lotW - 6.4, 12.25 + rnd() * 2.5), 1.75), d = World.snap(Math.min(lotD - 7, 10.5 + rnd() * 2), 1.75);
    const col = U.pick(SIDING), brick = U.pick(BRICK), bx = stairs ? cx - side * 0.85 : cx, bz = cz - 1.4, front = bz + d / 2, base = y + 0.3, h = floors * fh;
    const alongZ = rnd() < 0.6, rh = (alongZ ? w : d) * 0.36;
    yard(k, cx, cz, lotW - 0.8, lotD - 0.8, front + 1.5, rnd, { side: -side, door: 0x8c97a2 });

    k.walls(bx, y, bz, w + 0.2, fh + 0.3, d + 0.2, brick, 'brick');
    k.walls(bx, base + fh, bz, w, h - fh, d, col);
    k.box(bx, base + fh - 0.12, bz, w + 0.5, 0.24, d + 0.5, TRIM); k.box(bx, base + fh + 0.12, bz, w + 0.44, 0.12, d + 0.44, SNOW);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(bx + sx * w / 2, base + fh, bz + sz * d / 2, 0.3, h - fh, 0.3, TRIM);
    roof(k, bx, base + h, bz, w, d, rh, alongZ, rnd, { wall: col });
    if (alongZ) for (const s of [-1, 1]) k.window(bx, base + h + 0.7, bz + s * d / 2, 1.6, 1.5, 'z', s, 'lit');

    // Front step, door under a small hood
    k.box(bx, y, front + 0.75, 2.6, 0.3, 1.3, 0x8c9096);
    k.face([bx - 0.72, y + 0.3, front + 0.16], [1.44, 0, 0], [0, 2.55, 0], [0, 0, 1], U.pick(DOORS), 0xffffff);
    for (const s of [-1, 1]) k.lamp(bx + s * 1.1, y + 1.9, front + 0.24);

    // Bay window climbing one side, balcony over the door
    const bay = -side * w * 0.3, bw = 2.9;
    k.walls(bx + bay, y, front + 0.5, bw, h + 0.1, 1.3, TRIM);
    for (let f = 0; f < floors; f++) {
      k.window(bx + bay, base + f * fh + 0.95, front + 1.15, 2.2, 1.75, 'z', 1, f === 0 ? 'tv' : lit(rnd), col);
      for (const s of [-1, 1]) k.window(bx + side * w * 0.31, base + f * fh + 0.95, s === 1 ? front + (f ? 0 : 0.1) : bz - d / 2 - (f ? 0 : 0.1), 1.7, 1.7, 'z', s, lit(rnd));
      k.window(bx - side * w * 0.25, base + f * fh + 0.95, bz - d / 2 - (f ? 0 : 0.1), 1.7, 1.7, 'z', -1, lit(rnd));
      for (const s of [-1, 1]) if (!(stairs && s === side)) for (const zz of [-0.27, 0.27]) k.window(bx + s * (w / 2 + (f ? 0 : 0.1)), base + f * fh + 0.95, bz + zz * d, 1.6, 1.7, 'x', s, lit(rnd));
    }
    k.box(bx + bay, base + h - 0.2, front + 0.5, bw + 0.36, 0.2, 1.66, 0x2e343c); k.box(bx + bay, base + h, front + 0.5, bw + 0.24, 0.26, 1.5, SNOW);
    const by = base + fh, gw = 3.2;
    k.box(bx, by - 0.05, front + 0.75, gw, 0.2, 1.5, PINE, 'plain', true); k.box(bx, by + 0.15, front + 0.75, gw - 0.2, 0.08, 1.3, SNOW);
    k.face([bx - 0.7, by + 0.18, front + 0.07], [1.4, 0, 0], [0, 2.35, 0], [0, 0, 1], 'doorPale', 0xffffff);
    for (const s of [-1, 1]) { k.box(bx + s * (gw / 2 - 0.08), by + 0.15, front + 1.42, 0.14, 1.05, 0.14, TRIM); k.box(bx + s * (gw / 2 - 0.08), by + 1.0, front + 0.75, 0.1, 0.1, 1.4, TRIM); }
    k.box(bx, by + 1.0, front + 1.42, gw, 0.1, 0.14, TRIM); k.box(bx, by + 1.1, front + 1.42, gw, 0.09, 0.18, SNOW);
    for (let i = -5; i <= 5; i++) k.box(bx + i * 0.26, by + 0.15, front + 1.42, 0.06, 0.86, 0.06, TRIM);

    if (stairs) Buildings.outsideStairs(bx, y, bz, w, d, fh + 0.4, k.batch, side, U.C(0x565d66));
    chimney(k, bx - side * w * 0.28, base + h, bz - d * 0.2, rh + 1, brick);
    if (!alongZ) {
      const dz = bz + d * 0.29, dy = base + h + rh * 0.2;
      k.walls(bx + side * w * 0.2, dy, dz, 2.3, 1.8, 2.6, col); k.window(bx + side * w * 0.2, dy + 0.4, dz + 1.3, 1.3, 1.2, 'z', 1, 'lit');
      roof(k, bx + side * w * 0.2, dy + 1.8, dz, 2.3, 2.6, 0.95, true, rnd, { wall: col, over: 0.35, snow: 0.22, gap: 0.35 });
    }
    Buildings.residentialTrashBins(bx, y, cz, w, d, lotW, lotD, stairs ? side : 0);
    if (rnd() < 0.65) Buildings.fence(cx, y, cz, lotW - 1, lotD - 1, k.batch, picket(3.6));
    World.addCollider(bx, bz, w + 0.4, d + 0.5, h + 4);
    World.addCollider(bx + bay, front + 0.5, bw, 1.3, h);
    World.lots.push({ cx: bx, cz: bz, w, d, h: h + rh, style: 'storey' });
  }

  function flats(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), rnd = World.rnd, y = World.CURB;
    const floors = 2 + Math.floor(rnd() * 3), fh = 3.3, sh = 4.3;
    const w = World.snap(Math.min(lotW - 3.4, 14 + rnd() * 6), 1.75), d = World.snap(Math.min(lotD - 5, 12.25 + rnd() * 3), 1.75);
    const col = U.pick(BRICK), awn = U.pick(AWNINGS), front = cz + d / 2, h = sh + floors * fh, stone = 0xb4bbc2, iron = 0x2f343a;

    // Two shops at street level with a shared front door between them
    k.walls(cx, y, cz, w, sh, d, 0x8a8f94, 'brick');
    k.box(cx, y, front + 0.06, w + 0.1, 0.6, 0.2, 0x5b6066);
    k.face([cx - 0.75, y + 0.05, front + 0.2], [1.5, 0, 0], [0, 2.8, 0], [0, 0, 1], U.pick(DOORS), 0xffffff);
    k.box(cx, y + 2.85, front + 0.4, 2.1, 0.16, 0.9, stone, 'plain', true); k.box(cx, y + 3.01, front + 0.4, 2.1, 0.14, 0.9, SNOW); k.lamp(cx, y + 3.3, front + 0.2);
    const sw = (w - 3.2) / 2, first = Math.floor(rnd() * SIGNS.length);
    [-1, 1].forEach((s, i) => {
      const x = cx + s * (1.45 + sw / 2), c = i ? U.pick(AWNINGS) : awn, half = sw / 2 - 0.1;
      k.box(x, y, front + 0.1, sw, 3.0, 0.16, stone);
      for (const q of [-1, 1]) k.face([x + q * half / 2 - half / 2 + 0.06, y + 0.62, front + 0.2], [half - 0.12, 0, 0], [0, 2.2, 0], [0, 0, 1], 'shop', 0xffffff);
      k.box(x, y + 3.5, front + 0.12, sw, 0.72, 0.24, c);
      k.face([x - 1.5, y + 3.51, front + 0.26], [3, 0, 0], [0, 0.7, 0], [0, 0, 1], 'sign' + ((first + i * 3) % SIGNS.length), 0xffffff);
      const n = Math.max(4, Math.round(sw / 0.8)), st = sw / n;
      for (let j = 0; j < n; j++) {
        const ac = c, x0 = x - sw / 2 + j * st;
        k.slab([x0, y + 2.75, front + 1.6], [st, 0, 0], [0, 0.75, -1.45], 0.05, ac, true); k.box(x0 + st / 2, y + 2.5, front + 1.57, st, 0.26, 0.05, ac);
      }
      k.slab([x - sw / 2 + 0.1, y + 3.0, front + 1.24], [sw - 0.2, 0, 0], [0, 0.55, -1.06], 0.14, SNOW);
    });

    k.walls(cx, y + sh, cz, w, floors * fh, d, col, 'brick');
    k.box(cx, y + sh - 0.1, cz, w + 0.5, 0.3, d + 0.5, stone); k.box(cx, y + sh + 0.2, cz, w + 0.44, 0.13, d + 0.44, SNOW);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(cx + sx * w / 2, y + sh, cz + sz * d / 2, 0.42, floors * fh, 0.42, stone);

    const cols = Math.max(4, Math.round(w / 3.4)), sc = Math.max(3, Math.round(d / 3.6));
    for (let f = 0; f < floors; f++) {
      const fy = y + sh + f * fh;
      if (f) k.box(cx, fy - 0.06, cz, w + 0.16, 0.14, d + 0.16, stone);
      for (let c = 0; c < cols; c++) {
        const x = cx + ((c + 0.5) / cols - 0.5) * (w - 0.8), bal = c === 1 || c === cols - 2;
        k.window(x, fy + (bal ? 0.35 : 0.85), front, bal ? 1.7 : 1.45, bal ? 2.35 : 1.75, 'z', 1, lit(rnd), stone);
        k.window(x, fy + 0.85, cz - d / 2, 1.45, 1.75, 'z', -1, lit(rnd), stone);
        if (!bal) continue;
        const bz = front + 0.7, bw = 2.5; // balcony with an iron rail, snow on the ledge and somebody's things
        k.box(x, fy + 0.02, bz, bw, 0.18, 1.4, stone, 'plain', true); k.box(x, fy + 0.2, bz, bw - 0.16, 0.08, 1.24, SNOW);
        k.box(x, fy + 1.2, front + 1.34, bw, 0.08, 0.1, iron); k.box(x, fy + 1.28, front + 1.34, bw, 0.08, 0.14, SNOW);
        for (const s of [-1, 1]) k.box(x + s * (bw / 2 - 0.05), fy + 1.2, bz, 0.08, 0.08, 1.35, iron);
        for (let b = 0; b <= 8; b++) k.box(x + (b / 8 - 0.5) * (bw - 0.1), fy + 0.2, front + 1.34, 0.05, 1.0, 0.05, iron);
        const pick = rnd();
        if (pick < 0.4) { k.box(x + 0.75, fy + 0.28, bz - 0.3, 0.8, 0.6, 0.45, 0xaeb6be); k.box(x + 0.75, fy + 0.4, bz - 0.06, 0.5, 0.36, 0.04, 0x39424d); } // air conditioner
        else if (pick < 0.7) dish(k, x - 0.8, fy + 1.3, front + 1.3);
        else k.box(x - 0.5, fy + 0.55, front + 1.42, 0.9, 0.66, 0.06, U.pick([0x8f97a0, 0x5b4a5e, 0x3f5468])); // a rug airing on the rail
      }
      for (const s of [-1, 1]) for (let c = 0; c < sc; c++) k.window(cx + s * w / 2, fy + 0.85, cz + ((c + 0.5) / sc - 0.5) * (d - 0.6), 1.45, 1.75, 'x', s, lit(rnd), stone);
    }

    const ry = y + h;
    k.box(cx, ry, cz, w + 0.9, 0.34, d + 0.9, stone, 'plain', true); k.box(cx, ry + 0.34, cz, w + 0.3, 0.7, d + 0.3, col); k.box(cx, ry + 1.04, cz, w + 0.5, 0.3, d + 0.5, SNOW);
    for (const s of [-1, 1]) { k.icicles([cx - w / 2 - 0.4, ry + 0.02, cz + s * (d / 2 + 0.44)], [cx + w / 2 + 0.4, ry + 0.02, cz + s * (d / 2 + 0.44)], rnd, 0.7); }
    const top = ry + 1.3;
    if (rnd() < 0.55) Buildings.waterTower(cx - w * 0.24, top, cz - d * 0.16, k.batch); else { k.box(cx - w * 0.2, top, cz - d * 0.14, 2.6, 1.2, 2, 0x8a9299); k.box(cx - w * 0.2, top + 1.2, cz - d * 0.14, 2.7, 0.2, 2.1, SNOW); }
    k.walls(cx + w * 0.26, top, cz + d * 0.05, 2.6, 2.3, 2.6, col, 'brick'); k.box(cx + w * 0.26, top + 2.3, cz + d * 0.05, 2.9, 0.3, 2.9, SNOW);
    chimney(k, cx + w * 0.3, top - 0.2, cz - d * 0.3, 2, col);

    World.addCollider(cx, cz, w + 0.4, d + 0.5, h + 2);
    World.lots.push({ cx, cz, w, d, h: h + 2, style: 'storeyShop' });
  }

  // A hall with an open front: back, sides, flat snowy roof. Returns the y of its floor.
  function hall(k, cx, z0, z1, w, h, wall, trimCol) {
    const y = World.CURB, d = z1 - z0, cz = (z0 + z1) / 2, t = 0.3;
    k.box(cx, y, cz, w, 0.12, d, 0x6d747c);
    k.box(cx, y, z0 + t / 2, w, h, t, wall);
    for (const s of [-1, 1]) k.box(cx + s * (w / 2 - t / 2), y, cz, t, h, d, wall);
    k.box(cx, y + h, cz, w + 0.6, 0.35, d + 0.6, trimCol, 'plain', true); k.box(cx, y + h + 0.35, cz, w + 0.3, 0.22, d + 0.3, SNOW);
    World.addCollider(cx, z0 + t / 2, w, 0.5, h);
    for (const s of [-1, 1]) World.addCollider(cx + s * (w / 2 - t / 2), cz, 0.4, d, h);
    return y + 0.12;
  }

  // Four bays next to Lofi's house; the doors themselves belong to Garage
  function garageRow(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), y = World.CURB, z0 = cz - 7.5, z1 = cz - 1;
    k.box(cx, y, cz + 4.6, lotW - 1.6, 0.05, 11.2, 0x5f666e);
    hall(k, cx, z0, z1, 18.8, 3.5, 0x7f8790, 0x2e343c);
    k.box(cx, y + 3.05, z1 - 0.1, 18.8, 0.5, 0.36, 0x2e343c);
    for (const x of [-9.1, -4.6, 0, 4.6, 9.1]) k.box(cx + x, y, z1 - 0.1, 0.5, 3.1, 0.4, 0x2e343c);
    for (const x of [-9.1, -4.6, 0, 4.6, 9.1]) World.addCollider(cx + x, z1 - 0.1, 0.52, 0.46, 3.2);
    for (const x of [-6.9, -2.3, 2.3, 6.9]) { k.box(cx + x, y + 3.36, cz - 4.3, 0.24, 0.1, 3.4, 0xffffff, 'neon', true); k.lamp(cx + x, y + 3.62, z1 + 0.18); }
    for (const [x, c] of [[-8.6, 0xb5402f], [8.5, 0x39424d]]) {
      k.box(cx + x, y + 0.12, z0 + 0.7, 0.7, 1.1, 0.6, c);
      for (let i = 0; i < 4; i++) k.box(cx + x, y + 0.28 + i * 0.24, z0 + 1.01, 0.6, 0.03, 0.03, 0xc4cad0);
      World.addCollider(cx + x, z0 + 0.72, 0.84, 0.74, y + 1.6);
    }
    for (let i = 0; i < 3; i++) k.box(cx, y + 0.12 + i * 0.24, z0 + 0.8, 0.7, 0.22, 0.7, 0x20262d);
    World.addCollider(cx, z0 + 0.8, 0.86, 0.86, y + 1.25);
    World.lots.push({ cx, cz: (z0 + z1) / 2, w: 18.8, d: z1 - z0, h: 3.8, style: 'garage' });
  }

  // A cleared pitch with lines, a low fence and a bench; the goal and the ball belong to Penalty
  function pitch(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), y = World.CURB, w = 19.6, d = 19.2;
    k.box(cx, y, cz, w, 0.07, d, 0xbfd0dc);
    const line = (x, z, a, b) => k.box(cx + x, y + 0.07, cz + z, a, 0.012, b, 0x4f7fae, 'plain', false, '', true);
    line(0, -6.6, 17.4, 0.12); line(0, 8.4, 17.4, 0.12); line(-8.7, 0.9, 0.12, 15); line(8.7, 0.9, 0.12, 15);
    line(0, -1.6, 10, 0.1); line(-5, -4.1, 0.1, 5); line(5, -4.1, 0.1, 5); line(0, 2, 0.36, 0.36);
    Buildings.fence(cx, y, cz, w, d, k.batch, { color: 0x565d66, post: 0x565d66, gateW: 4.6 });
    for (const s of [-1, 1]) { k.box(cx + s * 9.2, y, cz - 9, 0.22, 6.4, 0.22, 0x2e343c); k.box(cx + s * 8.9, y + 6.1, cz - 8.8, 1.5, 0.45, 0.4, 0x2e343c); k.box(cx + s * 8.9, y + 6.12, cz - 8.56, 1.3, 0.36, 0.05, 0xffffff, 'lamp'); }
    k.box(cx - 8.9, y + 0.45, cz + 4, 0.5, 0.08, 3, 0x6b6259); k.box(cx - 8.9, y + 0.07, cz + 2.8, 0.4, 0.4, 0.1, 0x2e343c); k.box(cx - 8.9, y + 0.07, cz + 5.2, 0.4, 0.4, 0.1, 0x2e343c);
    World.lots.push({ cx, cz, w, d, h: 2.4, style: 'field' });
  }

  // Snowline Motors: a bright hall open to the street with a turning platform in the middle
  function showroom(cx, cz, lotW, lotD, batch) {
    const k = new Kit(batch('home'), batch('homeFine')), y = World.CURB, z0 = cz - 9.6, z1 = cz + 2.4;
    k.box(cx, y, cz + 6.4, lotW - 1, 0.05, 8, 0x5f666e);
    const floor = hall(k, cx, z0, z1, 19.4, 5, 0x76828f, 0x1b222b);
    k.box(cx, floor, z0 + 0.32, 18.7, 0.9, 0.04, 0x1b222b);
    for (const x of [-6.4, 0, 6.4]) { k.box(cx + x, y + 1.6, z0 + 0.34, 4.6, 2.3, 0.08, 0x1b222b); k.box(cx + x, y + 1.72, z0 + 0.4, 4.36, 2.06, 0.05, x ? 0x3b4a5c : 0x7dd3fc); k.box(cx + x - 0.5, y + 2.1, z0 + 0.44, 2.6, 0.34, 0.05, 0xe2ebf3); k.box(cx + x - 0.8, y + 2.44, z0 + 0.44, 1.3, 0.3, 0.05, 0xe2ebf3); for (const w of [-1.3, 0.3]) k.box(cx + x + w, y + 1.92, z0 + 0.45, 0.4, 0.4, 0.05, 0x12171d); }
    k.box(cx, floor, (z0 + z1) / 2, 18.7, 0.03, z1 - z0 - 0.4, 0x3b4550);
    for (const x of [-9.4, -4.2, 4.2, 9.4]) { k.box(cx + x, y, z1 - 0.2, 0.36, 5, 0.36, 0x1b222b); World.addCollider(cx + x, z1 - 0.2, 0.4, 0.4, 5); }
    for (const s of [-1, 1]) { k.box(cx + s * 6.8, y, z1 - 0.2, 4.9, 0.5, 0.2, 0x1b222b); World.addCollider(cx + s * 6.8, z1 - 0.2, 4.9, 0.3, 0.6); }
    k.box(cx, y + 4.86, z1 + 0.32, 19.8, 0.1, 0.06, 0xffffff, 'neon', true);
    for (const x of [-6, 0, 6]) k.box(cx + x, y + 4.82, cz - 3.6, 0.3, 0.12, 8, 0xffffff, 'lamp', true);
    k.box(cx, y + 0.9, z0 + 0.34, 18.6, 0.12, 0.05, 0xffffff, 'neon');
    k.box(cx + 7.4, floor, cz - 7.2, 2.6, 1.0, 0.9, 0x1b222b); k.box(cx + 7.4, floor + 1, cz - 7.2, 2.8, 0.07, 1.1, 0xe2ebf3); k.box(cx + 7.1, floor + 1.07, cz - 7.25, 0.6, 0.4, 0.05, 0x12171d);
    World.addCollider(cx + 7.4, cz - 7.2, 2.6, 0.9, 1.1);
    World.lots.push({ cx, cz: (z0 + z1) / 2, w: 19.4, d: z1 - z0, h: 5.6, style: 'showroom' });
  }

  // ---------------- chimney smoke, only from the few nearest homes ----------------
  let wait = 0;
  function update(dt, eye) {
    if ((wait -= dt) > 0 || !World.chimneys || typeof Effects === 'undefined' || !Effects.smoke) return;
    wait = 0.34;
    const near = [];
    for (const c of World.chimneys) {
      const q = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2;
      if (q < 8100) near.push([q, c]);
    }
    near.sort((p, q) => p[0] - q[0]).slice(0, 4).forEach(([, c]) =>
      Effects.smoke.emit(c.x, c.y, c.z, 0.5 + Math.random() * 0.3, 1.1 + Math.random() * 0.4, 0.15, 4.2, 0.5, 2.9, 0.78, 0.82, 0.88, 0.3, 0.12, 0));
  }

  return { cottage, house, flats, garageRow, showroom, pitch, material, update };
})();
