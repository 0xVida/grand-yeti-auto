// Set dressing: street-level shopfronts, the working harbour, and Lofi's own things at home.
// All flat artwork lives in one texture, and small static parts are merged, so detail stays cheap on phones.

const Dressing = (() => {
  const W = 2048, H = 1024;
  const cells = {};
  const FRONTS = ['hotel', 'records', 'coffee', 'ski', 'flowers', 'gym', 'bank', 'noodles'];
  const WINDOWS = ['winPizza', 'winGuns', 'winClothes', 'winSpa'];
  const POSTERS = ['photo', 'band', 'rules', 'map', 'neon', 'tins', 'tape', 'lamp'];

  FRONTS.forEach((k, i) => { cells[k] = [(i % 4) * 512, Math.floor(i / 4) * 400, 512, 400]; });
  WINDOWS.forEach((k, i) => { cells[k] = [i * 256, 800, 256, 128]; });
  POSTERS.forEach((k, i) => { cells[k] = [1024 + i * 128, 800, 128, 128]; });
  for (let i = 0; i < 4; i++) cells['cargo' + i] = [i * 256, 928, 256, 96];
  cells.banner = [1024, 928, 768, 96];
  cells.plate = [1792, 928, 256, 96];

  // [u, v, width, height] with a half-pixel inset so neighbours never bleed in.
  const uv = (key) => {
    const [x, y, w, h] = cells[key];
    return [(x + 1) / W, 1 - (y + h - 1) / H, (w - 2) / W, (h - 2) / H];
  };

  // ------------------------------------------------------------ artwork
  let sheet = null;

  const paint = () => {
    const c = Tex.canvas(W, H), glow = Tex.canvas(W, H);
    if (!c || !glow) return null;
    const x = c.getContext('2d'), g = glow.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    x.fillStyle = '#39434f'; x.fillRect(0, 0, W, H);
    const lit = (px, py, pw, ph, a = 1) => { g.globalAlpha = a; g.drawImage(c, px, py, pw, ph, px, py, pw, ph); g.globalAlpha = 1; };
    const rect = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const disc = (col, a, b, r) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    const text = (str, a, b, font, col, max) => { x.font = font; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, a, b, max); };
    const grad = (a, b, w, h, top, bottom) => { const q = x.createLinearGradient(0, b, 0, b + h); q.addColorStop(0, top); q.addColorStop(1, bottom); x.fillStyle = q; x.fillRect(a, b, w, h); };
    const rnd = U.seeded(77);

    // --- shopfronts: sign band, two display windows and a door
    const inside = {
      hotel(a, b, w, h) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { rect('#5a3a22', a + 16 + i * 26, b + 18 + j * 24, 20, 18); disc('#e7c06a', a + 26 + i * 26, b + 30 + j * 24, 3); } rect('#4a2c1a', a, b + h - 56, w, 56); rect('#c79a55', a, b + h - 60, w, 5); disc('#ffe3a3', a + w - 26, b + h - 74, 13); },
      records(a, b, w, h) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const cx = a + 22 + i * (w - 30) / 4.4, cy = b + 30 + j * 52; rect(['#d9573f', '#2f8f9d', '#e8b04a', '#6b4aa0', '#e9e2d2'][(i + j * 2) % 5], cx - 17, cy - 19, 36, 38); disc('#14161a', cx + 8, cy, 15); disc('#e8b04a', cx + 8, cy, 5); } },
      coffee(a, b, w, h) { for (let i = 0; i < 3; i++) { rect('#2a1c14', a + 30 + i * 52, b, 2, 26); disc('#ffdf9e', a + 31 + i * 52, b + 32, 10); } rect('#3b2417', a, b + h - 62, w, 62); rect('#8b5a35', a, b + h - 66, w, 6); rect('#b9c2cb', a + 18, b + h - 96, 46, 30); for (let i = 0; i < 4; i++) rect('#f3ead9', a + 84 + i * 20, b + h - 80, 13, 14); },
      ski(a, b, w, h) { const col = ['#e4572e', '#2e86ab', '#f3a712', '#a23b72', '#4aa96c']; for (let i = 0; i < 7; i++) { rect(col[i % 5], a + 14 + i * 21, b + 16 + (i % 2) * 10, 8, h - 40); rect('#f4f4f4', a + 14 + i * 21, b + 44, 8, 8); } rect('#7a4c2a', a + 8, b + h - 30, w - 16, 12); rect('#c0392b', a + 20, b + h - 40, 56, 9); },
      flowers(a, b, w, h) { for (let i = 0; i < 6; i++) { const cx = a + 20 + i * 27, cy = b + h - 40 - (i % 2) * 34; rect('#8a5a3b', cx - 9, cy, 19, 22); disc('#3f7d4f', cx, cy - 8, 14); for (let k = 0; k < 6; k++) disc(['#f27a9b', '#ffd166', '#f4f1ea', '#c77dff'][(i + k) % 4], cx + Math.cos(k) * 11, cy - 14 + Math.sin(k * 2) * 9, 5); } for (let i = 0; i < 4; i++) disc('#4f9a63', a + 24 + i * 46, b + 20, 17); },
      gym(a, b, w, h) { rect('#20262e', a, b + h - 46, w, 46); for (let i = 0; i < 4; i++) { const cy = b + 34 + i * 27; rect('#aeb7c0', a + 24, cy, w - 48, 4); disc('#151a20', a + 28, cy + 2, 11); disc('#151a20', a + w - 28, cy + 2, 11); disc('#c8402f', a + 28, cy + 2, 4); disc('#c8402f', a + w - 28, cy + 2, 4); } rect('#c8402f', a + w / 2 - 14, b + h - 92, 28, 62); },
      bank(a, b, w, h) { for (let i = 0; i < 4; i++) rect('#d8cfbc', a + 12 + i * 46, b + 12, 15, h - 60); rect('#6d5637', a, b + h - 52, w, 52); rect('#d4a359', a, b + h - 56, w, 5); disc('#d4a359', a + w / 2, b + 42, 21); disc('#f1e3bd', a + w / 2, b + 42, 15); },
      noodles(a, b, w, h) { for (let i = 0; i < 3; i++) { disc('#d6362b', a + 32 + i * 56, b + 34, 19); rect('#8f1d18', a + 22 + i * 56, b + 52, 20, 5); } rect('#33201a', a, b + h - 58, w, 58); rect('#b5552e', a, b + h - 62, w, 6); for (let i = 0; i < 4; i++) { x.fillStyle = '#f2ece0'; x.beginPath(); x.arc(a + 28 + i * 40, b + h - 74, 13, 0, Math.PI); x.fill(); rect('#e2b04a', a + 18 + i * 40, b + h - 77, 20, 4); } }
    };
    const look = {
      hotel:   ['NORTH STAR HOTEL', '#20324a', '#f3d9a0', 'Georgia, serif', '#6a4b34', '#ffd89a', '#b9793f'],
      records: ['POLAR RECORDS', '#5b2a6e', '#ffd166', 'Arial Black, Arial, sans-serif', '#2b2433', '#f6c6ff', '#7b4b90'],
      coffee:  ['BLUE BEAN COFFEE', '#1c5570', '#f7efe0', 'Georgia, serif', '#40302a', '#ffdca6', '#a5673a'],
      ski:     ['SLED & SKI', '#b23a2c', '#ffffff', 'Arial Black, Arial, sans-serif', '#37424d', '#f0f6fb', '#8fb3cc'],
      flowers: ['SNOWDROP FLOWERS', '#2f5d46', '#fbeee6', 'Georgia, serif', '#3b4a42', '#eaffef', '#79a98a'],
      gym:     ['ICE HOUSE GYM', '#1d2228', '#ff6b4a', 'Arial Black, Arial, sans-serif', '#2a3036', '#dfe9f2', '#6f8296'],
      bank:    ['FROST SAVINGS', '#3a3427', '#e8c987', 'Georgia, serif', '#8d8472', '#fff0cc', '#c2a066'],
      noodles: ['MIDNIGHT NOODLES', '#7c1d1a', '#ffe08a', 'Arial Black, Arial, sans-serif', '#2d2220', '#ffc98a', '#a8542c']
    };
    for (const key of FRONTS) {
      const [px, py, pw, ph] = cells[key];
      const [name, bg, fg, font, stone, hi, lo] = look[key];
      rect(stone, px, py, pw, ph);
      for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(px, py + 40 + i * 44, pw, 2); }
      rect(bg, px + 10, py + 14, pw - 20, 74);
      rect('rgba(255,255,255,.16)', px + 10, py + 14, pw - 20, 3);
      text(name, px + pw / 2, py + 53, `bold 42px ${font}`, fg, pw - 56);
      lit(px + 10, py + 14, pw - 20, 74, 0.8);
      const wy = py + 112, wh = 214;
      for (const wx of [px + 20, px + pw - 20 - 184]) {
        grad(wx, wy, 184, wh, hi, lo);
        x.save(); x.beginPath(); x.rect(wx, wy, 184, wh); x.clip(); inside[key](wx, wy, 184, wh); x.restore();
        // soft reflection across the pane
        x.fillStyle = 'rgba(255,255,255,.13)'; x.beginPath(); x.moveTo(wx + 26, wy); x.lineTo(wx + 74, wy); x.lineTo(wx + 22, wy + wh); x.lineTo(wx - 26 + 26, wy + wh); x.lineTo(wx, wy + 90); x.fill();
        lit(wx, wy, 184, wh, 0.9);
        x.strokeStyle = '#15191e'; x.lineWidth = 8; x.strokeRect(wx, wy, 184, wh);
      }
      const dx = px + pw / 2 - 43;
      grad(dx, wy, 86, ph - 122, hi, lo); lit(dx, wy, 86, ph - 122, 0.6);
      x.strokeStyle = bg; x.lineWidth = 12; x.strokeRect(dx, wy, 86, ph - 116);
      rect('#e8d9b0', dx + 62, wy + 118, 6, 44);
      rect('#1a1e24', px, py + ph - 16, dx - px - 6, 16); rect('#1a1e24', dx + 92, py + ph - 16, px + pw - dx - 92, 16);
      rect('#eef5fb', px + 14, wy + wh + 5, 196, 8); rect('#eef5fb', px + pw - 210, wy + wh + 5, 196, 8);
    }

    // --- display windows for the shops you can walk into
    const win = (key, hi, lo, draw) => { const [px, py, pw, ph] = cells[key]; grad(px, py, pw, ph, hi, lo); x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip(); draw(px, py, pw, ph); x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.moveTo(px + 34, py); x.lineTo(px + 78, py); x.lineTo(px + 34, py + ph); x.lineTo(px - 10, py + ph); x.fill(); x.restore(); lit(px, py, pw, ph, 0.85); };
    const pie = (a, b, r) => { disc('#b7742f', a, b, r); disc('#f0b440', a, b, r * 0.84); for (let k = 0; k < 6; k++) disc('#a92b1e', a + Math.cos(k * 1.05) * r * 0.5, b + Math.sin(k * 1.05) * r * 0.5, r * 0.15); };
    win('winPizza', '#ffd694', '#a65a2c', (a, b, w, h) => { rect('#5a2b18', a, b + h - 26, w, 26); pie(a + 44, b + 66, 30); pie(a + 118, b + 58, 34); pie(a + 196, b + 66, 30); rect('#c0392b', a + 82, b + 6, 92, 20); text('HOT SLICES', a + 128, b + 17, 'bold 15px Arial, sans-serif', '#fff3d6'); });
    win('winGuns', '#c9d6e2', '#4d5b69', (a, b, w, h) => { rect('#2a2f36', a, b + h - 22, w, 22); x.fillStyle = '#1b1f25'; for (const [q, r] of [[30, 34], [140, 60]]) { x.fillRect(a + q, b + r, 86, 9); x.fillRect(a + q + 54, b + r - 4, 32, 17); x.fillRect(a + q + 60, b + r + 9, 9, 20); x.fillRect(a + q + 34, b + r + 8, 8, 13); } rect('#8c2323', a + 28, b + 82, 72, 18); text('ARMOR', a + 64, b + 92, 'bold 13px Arial, sans-serif', '#ffe9d6'); rect('#4b5d3b', a + 160, b + 86, 60, 20); });
    win('winClothes', '#f2e8ff', '#8d7bb0', (a, b, w, h) => { rect('#3c3350', a, b + h - 14, w, 14); [['#0ea5e9', 40], ['#e4572e', 100], ['#f2c14e', 160], ['#2f9e77', 218]].forEach(([c2, q]) => { disc('#e9dcc9', a + q, b + 24, 10); rect(c2, a + q - 17, b + 36, 34, 42); rect(c2, a + q - 25, b + 38, 9, 32); rect(c2, a + q + 16, b + 38, 9, 32); rect('#2b3340', a + q - 13, b + 78, 11, 36); rect('#2b3340', a + q + 2, b + 78, 11, 36); }); });
    win('winSpa', '#ffe6f0', '#c98aa6', (a, b, w, h) => { for (let r = 0; r < 2; r++) { rect('#ffffff', a + 12, b + 50 + r * 46, w - 24, 5); for (let i = 0; i < 9; i++) { rect(['#7fd1c8', '#f7b267', '#b28dff', '#f4845f'][(i + r) % 4], a + 20 + i * 25, b + 26 + r * 46, 14, 24); rect('#ffffff', a + 24 + i * 25, b + 20 + r * 46, 6, 7); } } });

    // --- small wall art
    const p = (key) => cells[key];
    { const [a, b] = p('photo'); rect('#efe6d4', a, b, 128, 128); rect('#6fa6cf', a + 10, b + 10, 108, 84); rect('#e8f2fa', a + 10, b + 70, 108, 24); [['#5f9fe6', '#55662f', 34], ['#f6f9fc', '#12a0d8', 64], ['#f6f9fc', '#c21f2b', 94]].forEach(([f, s, q]) => { disc(f, a + q, b + 50, 12); rect(s, a + q - 12, b + 60, 24, 32); }); disc('#fff', a + 94, b + 37, 11); text('pier, before', a + 64, b + 111, 'italic 15px Georgia, serif', '#3b3228'); }
    { const [a, b] = p('band'); rect('#1c1430', a, b, 128, 128); disc('#ff8a3d', a + 64, b + 54, 34); x.fillStyle = '#1c1430'; for (let i = 0; i < 5; i++) x.fillRect(a + 24, b + 52 + i * 8, 80, 3); text('LOFI 104', a + 64, b + 106, 'bold 22px Arial, sans-serif', '#ffd9a8'); }
    { const [a, b] = p('rules'); rect('#f4efe0', a, b, 128, 128); text('RELEASED', a + 64, b + 22, 'bold 19px Arial, sans-serif', '#a3261c'); for (let i = 0; i < 6; i++) rect('#8b857a', a + 14, b + 42 + i * 12, 100 - (i % 3) * 18, 3); disc('#a3261c', a + 98, b + 106, 13); disc('#f4efe0', a + 98, b + 106, 9); }
    { const [a, b] = p('map'); rect('#d9e6ee', a, b, 128, 128); rect('#7fb4d1', a, b, 26, 128); for (let i = 0; i < 5; i++) { rect('#5f6b78', a + 34 + i * 20, b, 4, 128); rect('#5f6b78', a + 26, b + 12 + i * 25, 102, 4); } x.strokeStyle = '#d6362b'; x.lineWidth = 5; x.beginPath(); x.moveTo(a + 96, b + 40); x.lineTo(a + 56, b + 40); x.lineTo(a + 56, b + 90); x.lineTo(a + 14, b + 90); x.stroke(); text('X', a + 14, b + 90, 'bold 24px Arial, sans-serif', '#d6362b'); }
    { const [a, b] = p('neon'); rect('#2a1712', a, b, 128, 128); x.shadowColor = '#ff5a36'; x.shadowBlur = 14; x.strokeStyle = '#ff8a5c'; x.lineWidth = 6; x.beginPath(); x.moveTo(a + 22, b + 34); x.lineTo(a + 106, b + 34); x.lineTo(a + 64, b + 106); x.closePath(); x.stroke(); x.shadowBlur = 0; for (const [q, r] of [[46, 50], [78, 50], [64, 72]]) disc('#ffd0a0', a + q, b + r, 6); lit(a, b, 128, 128, 1); }
    { const [a, b] = p('tins'); rect('#4a2c1a', a, b, 128, 128); for (let r = 0; r < 3; r++) { rect('#8a5b38', a, b + 38 + r * 42, 128, 5); for (let i = 0; i < 5; i++) { rect(['#c0392b', '#e8d9b0', '#3f7d4f', '#d98e32'][(i * 3 + r) % 4], a + 7 + i * 24, b + 10 + r * 42, 18, 28); rect('#f6efe0', a + 7 + i * 24, b + 19 + r * 42, 18, 9); } } }
    { const [a, b] = p('tape'); rect('#c89b5a', a, b, 128, 128); x.fillStyle = '#b8894a'; for (let i = 0; i < 16; i++) x.fillRect(a, b + i * 8, 128, 1); rect('#d9b98a', a + 52, b, 22, 128); text('01', a + 26, b + 98, 'bold 30px Arial, sans-serif', '#7a5a2c'); }
    { const [a, b] = p('lamp'); rect('#ffe2ad', a, b, 128, 128); lit(a, b, 128, 128, 1); }

    // --- container sides, tinted later
    for (let i = 0; i < 4; i++) {
      const [a, b, w, h] = cells['cargo' + i];
      rect('#9c9c9c', a, b, w, h);
      for (let k = 0; k < 32; k++) { rect('#7c7c7c', a + k * 8, b, 3, h); rect('#b4b4b4', a + k * 8 + 3, b, 1, h); }
      rect('#8a8a8a', a, b, w, 5); rect('#707070', a, b + h - 6, w, 6);
      const word = ['BLACK ICE', 'GLACIER LINE', 'FROST CARGO', 'NORTH SEA'][i];
      text(word, a + w / 2, b + 44, 'bold 34px Arial, sans-serif', i === 0 ? '#8fe6ff' : '#ffffff', 210);
      text('FC ' + (40417 + i * 1393), a + w / 2, b + 76, '15px Arial, sans-serif', '#f0f0f0');
      for (let k = 0; k < 14; k++) { x.fillStyle = 'rgba(120,70,40,.28)'; x.fillRect(a + rnd() * w, b + h - 10 - rnd() * 26, 2 + rnd() * 3, 10 + rnd() * 14); }
    }
    { const [a, b, w, h] = cells.banner; rect('#f3ead8', a, b, w, h); x.save(); x.translate(a + w / 2, b + h / 2); x.rotate(-0.012); x.font = 'bold 62px "Comic Sans MS", "Segoe Print", cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c0392b'; x.fillText('WELCOME HOME LOFI', 0, 4, w - 60); x.restore(); disc('#0ea5e9', a + 24, b + 24, 9); disc('#e8b04a', a + w - 26, b + 70, 10); }
    { const [a, b, w, h] = cells.plate; rect('#f5f9fc', a, b, w, h); rect('#0b1e36', a, b, w, 20); text('FROST CITY', a + w / 2, b + 11, 'bold 14px Arial, sans-serif', '#fff'); text('ICE 404', a + w / 2, b + 60, 'bold 52px Consolas, monospace', '#0b1e36'); }

    const map = Tex.make(c, { repeat: false }), night = Tex.make(glow, { repeat: false });
    return { map, night };
  };

  const getSheet = () => (sheet === null ? (sheet = paint() || false) : sheet);

  // Lit by day like any wall; its windows, signs and lamps glow after dark.
  const material = (vertexColors) => {
    const art = getSheet();
    const mat = new THREE.MeshStandardMaterial({
      map: art ? art.map : null, emissiveMap: art ? art.night : null, emissive: new THREE.Color(art ? 0xffffff : 0x000000),
      roughness: 0.62, metalness: 0.02, vertexColors
    });
    return Env.night ? Env.night(mat, 0.95, 0.16) : mat;
  };
  let wallMat = null;
  const wall = () => wallMat || (wallMat = material(false));

  // Flat picture from the sheet, facing +Z.
  const picture = (key, w, h) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const [u0, v0, du, dv] = uv(key);
    const at = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setXY(i, u0 + at.getX(i) * du, v0 + at.getY(i) * dv);
    return new THREE.Mesh(geo, wall());
  };

  const plain = {};
  const paintMat = (hex, rough = 0.8, metal = 0) => plain[hex + '|' + rough + '|' + metal] || (plain[hex + '|' + rough + '|' + metal] = new THREE.MeshStandardMaterial({ color: U.C(hex), roughness: rough, metalness: metal }));

  // ------------------------------------------------------------ streets
  // Shopfronts between the pillars of a tower's podium.
  const podium = (cx, cz, pw, pd, baseY, batch, seed) => {
    const front = batch('front'), trim = batch('trim'), snow = batch('roof');
    const white = new THREE.Color(1, 1, 1);
    const cloth = [0xb23a2c, 0x1c5570, 0x2f5d46, 0x5b2a6e, 0xc98a2b];
    let n = seed;
    const faces = [[0, 1, pw, pd], [0, -1, pw, pd], [1, 0, pd, pw], [-1, 0, pd, pw]];
    for (const [nx, nz, span, deep] of faces) {
      const out = deep * 0.5 - 0.4 + 0.05;
      const posts = [-0.48, -0.1632, 0.1632, 0.48].map((k) => k * span);
      for (let bay = 0; bay < 3; bay++) {
        if (nz === 1 && bay === 1) continue; // the tower's own entrance
        const a = posts[bay] + 0.46, b = posts[bay + 1] - 0.46;
        const count = Math.max(1, Math.round((b - a) / 6.2));
        const w = (b - a) / count;
        for (let i = 0; i < count; i++) {
          const mid = a + (i + 0.5) * w;
          const key = FRONTS[n++ % FRONTS.length];
          const [u0, v0, du, dv] = uv(key);
          // Along-wall axis runs so that text reads left to right from outside.
          const ax = nz, az = -nx;
          const ox = cx + nx * out + ax * (mid - w * 0.5) , oz = cz + nz * out + az * (mid - w * 0.5);
          front.quad([ox, baseY + 0.02, oz], [ax * w, 0, az * w], [0, 5.0, 0], [nx, 0, nz], [u0, v0], du, dv, white);
          if ((n * 7) % 5 < 3) {
            const px = cx + nx * (out + 0.4) + ax * mid, pz = cz + nz * (out + 0.4) + az * mid;
            const sx = nz ? w * 0.92 : 0.8, sz = nz ? 0.8 : w * 0.92;
            trim.box(px, baseY + 3.42, pz, sx, 0.14, sz, { color: U.C(cloth[n % cloth.length]), bottom: true });
            snow.box(px, baseY + 3.56, pz, sx + 0.04, 0.09, sz + 0.04, { color: white });
          }
        }
      }
    }
  };

  // ------------------------------------------------------------ harbour
  const HARBOR = { x0: -388, x1: -346, z0: 54, z1: 104 };

  const cargo = (batch, x, y, z, alongX, tone, kind) => {
    const L = 7.2, B = 2.6, T = 2.6;
    const sx = alongX ? L : B, sz = alongX ? B : L;
    const col = U.C(tone), side = col.clone().lerp(new THREE.Color(1, 1, 1), 0.12).multiplyScalar(2.6);
    const front = batch('front'), body = batch('hardware');
    const [u0, v0, du, dv] = uv('cargo' + kind);
    const hx = sx * 0.5, hz = sz * 0.5;
    if (alongX) {
      front.quad([x - hx, y, z + hz], [sx, 0, 0], [0, T, 0], [0, 0, 1], [u0, v0], du, dv, side);
      front.quad([x + hx, y, z - hz], [-sx, 0, 0], [0, T, 0], [0, 0, -1], [u0, v0], du, dv, side);
      body.quad([x + hx, y, z + hz], [0, 0, -sz], [0, T, 0], [1, 0, 0], [0, 0], 1, 1, col);
      body.quad([x - hx, y, z - hz], [0, 0, sz], [0, T, 0], [-1, 0, 0], [0, 0], 1, 1, col);
    } else {
      front.quad([x + hx, y, z + hz], [0, 0, -sz], [0, T, 0], [1, 0, 0], [u0, v0], du, dv, side);
      front.quad([x - hx, y, z - hz], [0, 0, sz], [0, T, 0], [-1, 0, 0], [u0, v0], du, dv, side);
      body.quad([x - hx, y, z + hz], [sx, 0, 0], [0, T, 0], [0, 0, 1], [0, 0], 1, 1, col);
      body.quad([x + hx, y, z - hz], [-sx, 0, 0], [0, T, 0], [0, 0, -1], [0, 0], 1, 1, col);
    }
    batch('roof').quad([x - hx, y + T, z + hz], [sx, 0, 0], [0, 0, -sz], [0, 1, 0], [0, 0], 1, 1, new THREE.Color(1, 1, 1));
    // door bars on one end
    const ex = alongX ? hx + 0.03 : 0, ez = alongX ? 0 : hz + 0.03;
    for (const k of [-0.45, 0.45]) batch('metal').box(x + ex + (alongX ? 0 : k), y + 0.2, z + ez + (alongX ? k : 0), 0.06, T - 0.4, 0.06, {});
  };

  // Fishing boat lying along X. dir 1 points the bow to +X.
  const boat = (batch, x, z, dir, hullHex, cabinHex) => {
    const hull = batch('hardware'), trim = batch('trim'), metal = batch('metal');
    const c = U.C(hullHex), low = U.C(0x7c1f1a), deck = U.C(0x8a6a4a);
    const rail = [[-6, 1.75], [-5.2, 2.05], [1.6, 2.1], [4.6, 1.45], [6.6, 0.0]];
    const ring = (y, grow) => { const top = rail.map(([a, b]) => [x + dir * a * grow, y + (a > 3 ? (a - 3) * 0.22 : 0), z + b * grow]); const bot = rail.slice(0, -1).reverse().map(([a, b]) => [x + dir * a * grow, y + (a > 3 ? (a - 3) * 0.22 : 0), z - b * grow]); return top.concat(bot); };
    const up = ring(1.35, 1), mid = ring(0.15, 0.93), down = ring(-1.0, 0.80);
    const skin = (A, B, col) => {
      for (let i = 0; i < A.length; i++) {
        const j = (i + 1) % A.length;
        const nx = (A[j][2] - A[i][2]), nz = -(A[j][0] - A[i][0]);
        const s = Math.hypot(nx, nz) || 1;
        const cxm = (A[i][0] + A[j][0]) * 0.5 - x, czm = (A[i][2] + A[j][2]) * 0.5 - z;
        const flip = nx * cxm + nz * czm < 0 ? -1 : 1;
        const n = [nx / s * flip, 0.12, nz / s * flip];
        // both windings: the hull is seen from the pier and from the water
        hull.tri(B[i], B[j], A[j], n, col); hull.tri(B[i], A[j], B[j], n, col);
        hull.tri(B[i], A[j], A[i], n, col); hull.tri(B[i], A[i], A[j], n, col);
      }
    };
    skin(up, mid, c); skin(mid, down, low);
    const dk = ring(1.05, 0.97);
    for (let i = 1; i < dk.length - 1; i++) { hull.tri(dk[0], dk[i], dk[i + 1], [0, 1, 0], deck); hull.tri(dk[0], dk[i + 1], dk[i], [0, 1, 0], deck); }
    const cab = U.C(cabinHex);
    trim.box(x - dir * 2.4, 1.05, z, 3.2, 2.3, 2.5, { color: cab });
    batch('lobby').box(x - dir * 0.78, 2.1, z, 0.06, 0.85, 2.0, { color: U.C(0x9fd0ea) });
    for (const s of [-1, 1]) batch('lobby').box(x - dir * 2.4, 2.1, z + s * 1.27, 2.2, 0.75, 0.05, { color: U.C(0x9fd0ea) });
    batch('roof').box(x - dir * 2.4, 3.35, z, 3.6, 0.2, 2.9, {});
    metal.box(x + dir * 0.4, 1.05, z, 0.16, 6.2, 0.16, {});
    metal.box(x + dir * 2.0, 5.2, z, 3.2, 0.1, 0.1, {});
    metal.box(x - dir * 2.4, 3.55, z, 0.09, 1.7, 0.09, {});
    for (const s of [-1, 1]) for (const a of [-3.6, -1, 1.4]) hull.box(x + dir * a, 0.35, z + s * 2.16, 0.55, 0.55, 0.2, { color: U.C(0x14181d) });
    hull.box(x + dir * 2.6, 1.05, z + 0.5, 1.1, 0.5, 0.9, { color: U.C(0x2f8f9d) });
    hull.box(x + dir * 2.9, 1.05, z - 0.7, 0.8, 0.7, 0.7, { color: U.C(0xd98e32) });
    const lamp = uv('lamp');
    for (const s of [-1, 1]) batch('front').quad([x + dir * 0.4 - 0.12, 6.9, z + s * 0.1], [0.24 * s, 0, 0], [0, 0.24, 0], [0, 0, s], [lamp[0], lamp[1]], lamp[2], lamp[3], new THREE.Color(1, 1, 1));
  };

  const lampPost = (batch, x, y, z, reachZ) => {
    const lamp = uv('lamp'), white = new THREE.Color(1, 1, 1);
    batch('metal').box(x, y, z, 0.13, 3.5, 0.13, { color: U.C(0x4b5764) });
    batch('metal').box(x, y + 3.4, z + reachZ * 0.4, 0.1, 0.1, 0.9, { color: U.C(0x4b5764) });
    const lz = z + reachZ * 0.8;
    batch('roof').box(x, y + 3.38, lz, 0.5, 0.12, 0.5, {});
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      batch('front').quad([x + nx * 0.16 - nz * 0.16, y + 3.02, lz + nz * 0.16 + nx * 0.16], [nz * 0.32, 0, -nx * 0.32], [0, 0.36, 0], [nx, 0, nz], [lamp[0], lamp[1]], lamp[2], lamp[3], white);
    }
  };

  const harbor = (world, batch) => {
    const shelf = (x) => world.shoreHeight(x);
    world.shoreBenches = world.shoreBenches.filter((b) => !(b.x > HARBOR.x0 - 2 && b.x < HARBOR.x1 + 3 && b.z > HARBOR.z0 - 3 && b.z < HARBOR.z1 + 3));
    world.pines = world.pines.filter((p) => !(p.x > HARBOR.x0 - 2 && p.x < HARBOR.x1 + 2 && p.z > HARBOR.z0 - 2 && p.z < HARBOR.z1 + 2));

    // Concrete yard with painted lanes
    const mx = (HARBOR.x0 + HARBOR.x1) / 2, mz = (HARBOR.z0 + HARBOR.z1) / 2, lx = HARBOR.x1 - HARBOR.x0, lz = HARBOR.z1 - HARBOR.z0;
    batch('sidewalk').box(mx, -0.5, mz, lx, 0.58, lz, { uv: 4, color: new THREE.Color(0.80, 0.83, 0.88) });
    world.addFloor(mx, mz, lx, lz, 0.08);
    for (const z of [66, 79, 92]) batch('trim').box(mx, 0.081, z, lx - 4, 0.012, 0.16, { color: U.C(0xd9a441) });

    // Container stacks, with a gap wide enough to drive through
    const tones = [0x1f3b57, 0xa8432f, 0x2f6b5a, 0x8f959c, 0xc9862e];
    const plan = [
      [-352.5, 60.2, true, 2], [-361.5, 60.2, true, 3], [-371.5, 60.2, true, 1],
      [-352.5, 72.6, true, 1], [-361.8, 72.6, true, 2],
      [-352.5, 85.4, true, 3], [-361.8, 85.4, true, 1], [-370.8, 85.4, true, 2],
      [-353.2, 98.6, true, 2], [-363.0, 98.6, true, 2]
    ];
    let k = 0;
    for (const [x, z, alongX, tall] of plan) {
      for (let i = 0; i < tall; i++, k++) cargo(batch, x + (i ? ((k * 13) % 5) * 0.12 - 0.24 : 0), 0.08 + i * 2.62, z, alongX, tones[(k * 3) % tones.length], k % 4);
      world.addCollider(x, z, 7.4, 2.8, tall * 2.62);
    }

    // Gantry crane over the water's edge, a Black Ice container on its hook
    const steel = U.C(0xd4722a), crane = batch('hardware');
    const cxr = -381, czr = 76;
    for (const sx of [-4, 4]) for (const sz of [-5, 5]) {
      crane.box(cxr + sx, 0.05, czr + sz, 0.7, 15, 0.7, { color: steel });
      crane.box(cxr + sx, 0.05, czr + sz, 1.5, 0.7, 1.5, { color: U.C(0x2a3038) });
      world.addCollider(cxr + sx, czr + sz, 1.5, 1.5, 15);
    }
    for (const sz of [-5, 5]) { crane.box(cxr, 14.6, czr + sz, 9.2, 0.7, 0.7, { color: steel, bottom: true }); crane.box(cxr, 7.2, czr + sz, 8, 0.35, 0.35, { color: steel, bottom: true }); }
    for (const sx of [-4, 4]) crane.box(cxr + sx, 14.6, czr, 0.7, 0.7, 10, { color: steel, bottom: true });
    crane.box(cxr - 6, 15.3, czr - 1, 34, 0.55, 0.55, { color: steel, bottom: true });
    crane.box(cxr - 6, 15.3, czr + 1, 34, 0.55, 0.55, { color: steel, bottom: true });
    batch('roof').box(cxr - 6, 15.86, czr, 34.2, 0.16, 2.9, {});
    crane.box(cxr + 1.5, 12.4, czr + 2.6, 2.4, 2.2, 2.2, { color: U.C(0xf0f3f6), bottom: true });
    batch('lobby').box(cxr + 0.27, 12.8, czr + 2.6, 0.05, 1.2, 1.9, { color: U.C(0x9fd0ea) });
    crane.box(cxr - 14, 14.6, czr, 1.6, 0.7, 2.8, { color: U.C(0x2a3038), bottom: true });
    for (const s of [-1.6, 1.6]) batch('metal').box(cxr - 14 + s, 8.7, czr, 0.06, 6.0, 0.06, {});
    cargo(batch, cxr - 14, 6.0, czr, true, 0x14202e, 0);

    // Boats: two at the pier, one under the crane
    for (const [x, z, dir, hullHex, cabinHex] of [
      [-418, 47.0, -1, 0x1f5d7a, 0xf1ede2],
      [-436, 33.2, 1, 0x7a2f24, 0xe9eef2],
      [-408, 86, 1, 0x2f5d46, 0xf4e7c8]
    ]) {
      boat(batch, x, z, dir, hullHex, cabinHex);
      // Solid hull, a deck to stand on, and the cabin
      const deckY = 1.05;
      for (const [ahead, length, beam] of [[-1.2, 9.6, 4.0], [4.6, 2.2, 1.7]]) {
        world.addCollider(x + dir * ahead, z, length, beam, deckY);
        world.addFloor(x + dir * ahead, z, length, beam, deckY);
      }
      world.addCollider(x - dir * 2.4, z, 3.2, 2.5, 3.35);
    }

    // Lamps, bollards, crates and rope along the pier; the middle stays clear for cars
    const deck = 2.0;
    for (let i = 0; i < 9; i++) {
      const x = -376 - i * 12, s = i % 2 ? 1 : -1;
      lampPost(batch, x, deck, 40 + s * 3.35, -s);
    }
    const wood = batch('wood'), rope = batch('hardware');
    for (const [x, s, h] of [[-384, 1, 0.9], [-385.1, 1, 0.6], [-399, -1, 0.9], [-399.2, -1, 1.5], [-422, 1, 0.8], [-447, -1, 0.9], [-448.1, -1, 0.6]]) wood.box(x, deck, 40 + s * 2.85, 0.95, h, 0.95, { color: U.C(0xb98d5c) });
    for (const [x, s] of [[-390, -1], [-411, 1], [-426, 1], [-431, -1], [-440, -1]]) {
      rope.box(x, deck, 40 + s * 3.2, 0.34, 0.62, 0.34, { color: U.C(0x20262d) });
      rope.box(x, deck + 0.5, 40 + s * 3.2, 0.5, 0.16, 0.5, { color: U.C(0x20262d) });
    }
    for (const z of [58, 70, 83, 95]) lampPost(batch, HARBOR.x1 + 0.4, 0.08, z, 0.001);
    // Drums and pallets around the yard
    for (const [x, z, c] of [[-376, 66.5, 0x2f6b8f], [-376.8, 67.4, 0xa8432f], [-375.4, 67.6, 0x2f6b8f], [-347.8, 66.2, 0xc9862e], [-348.6, 66.9, 0xc9862e]]) rope.box(x, 0.08, z, 0.62, 0.92, 0.62, { color: U.C(c) });
    for (let i = 0; i < 4; i++) wood.box(-376.5, 0.08 + i * 0.17, 93.2, 1.25, 0.13, 1.05, { color: U.C(0xb98d5c) });
  };

  // ------------------------------------------------------------ Lofi's house
  const house = (g, w, d, h, t) => {
    const back = -d / 2 + t + 0.06;
    const put = (mesh, x, y, z, ry = 0) => { mesh.position.set(x, y, z); mesh.rotation.y = ry; g.add(mesh); return mesh; };
    const box = (x, y, z, a, b, c, mat, ry = 0) => { const m = put(new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mat), x, y, z, ry); m.receiveShadow = true; return m; };

    // Bedsheet banner from Les-Yeti and Marco, sagging between two nails
    const cloth = new THREE.PlaneGeometry(3.7, 0.52, 14, 1);
    const [u0, v0, du, dv] = uv('banner');
    for (let i = 0; i < cloth.attributes.position.count; i++) {
      const x = cloth.attributes.position.getX(i) / 1.85;
      cloth.attributes.position.setY(i, cloth.attributes.position.getY(i) - (1 - x * x) * 0.13);
      cloth.attributes.position.setZ(i, Math.sin(x * 7) * 0.02 + 0.03);
      cloth.attributes.uv.setXY(i, u0 + cloth.attributes.uv.getX(i) * du, v0 + cloth.attributes.uv.getY(i) * dv);
    }
    cloth.computeVertexNormals();
    put(new THREE.Mesh(cloth, wall()), 0, 3.60, back);

    // String lights under it
    const warm = [0xffd27a, 0xff9a5c, 0x8fe0ff, 0xffd27a].map((c) => new THREE.MeshBasicMaterial({ color: c }));
    for (let i = 0; i < 17; i++) {
      const k = i / 8 - 1;
      put(new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 1), warm[i % 4]), k * 2.7, 3.92 - (1 - k * k) * 0.10 - (i % 2) * 0.02, back + 0.06);
    }

    // Pinned things: release paper, old photo, the plan, a gig poster
    put(picture('rules', 0.34, 0.34), -1.62, 2.20, back + 0.01).rotation.z = 0.05;
    put(picture('photo', 0.36, 0.36), -1.60, 2.66, back + 0.012).rotation.z = -0.07;
    put(picture('map', 0.62, 0.62), 1.72, 2.48, back + 0.01).rotation.z = 0.02;
    put(picture('band', 0.74, 0.74), -4.2, 3.10, back + 0.01);

    // Prison bag, dropped at the foot of the bed
    const canvas = paintMat(0x59633f, 0.95), strap = paintMat(0x2c3020, 0.95);
    const bag = put(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.86, 10).rotateZ(Math.PI / 2), canvas), -2.35, 0.40, -1.35, 0.5);
    bag.castShadow = true;
    box(-2.35, 0.41, -1.35, 0.06, 0.52, 0.53, strap, 0.5);
    box(-2.13, 0.41, -1.47, 0.05, 0.52, 0.53, strap, 0.5);
    box(-2.35, 0.68, -1.35, 0.34, 0.05, 0.05, strap, 0.5);

    // Records, a turntable and a basketball under the shelf
    const pine = paintMat(0x9a6b3f, 0.85), ink = paintMat(0x181b20, 0.5), silver = paintMat(0xb9c2cb, 0.35, 0.5);
    box(-0.42, 0.42, back + 0.30, 0.86, 0.50, 0.46, pine);
    const sleeves = [0xd9573f, 0x2f8f9d, 0xe8b04a, 0x6b4aa0, 0xe9e2d2, 0x1c5570, 0xc21f2b];
    for (let i = 0; i < 14; i++) box(-0.76 + i * 0.052, 0.48, back + 0.31, 0.022, 0.44, 0.40, paintMat(sleeves[(i * 3) % 7], 0.7));
    box(0.42, 0.42, back + 0.30, 0.78, 0.50, 0.46, pine);
    box(0.42, 0.71, back + 0.30, 0.56, 0.08, 0.42, ink);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.02, 20), ink), 0.37, 0.765, back + 0.30);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.024, 12), paintMat(0xe8b04a, 0.6)), 0.37, 0.768, back + 0.30);
    box(0.61, 0.78, back + 0.30, 0.025, 0.02, 0.26, silver, 0.25);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), paintMat(0xd4722a, 0.85)), 1.28, 0.32, back + 0.42).castShadow = true;

    // On the porch: spare wheel, toolbox, sled and shovel for the Glacier GT
    const px = w * 0.36, pz = d / 2 + 0.55, rubber = paintMat(0x15181c, 0.9);
    for (let i = 0; i < 2; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.115, 8, 18).rotateX(Math.PI / 2), rubber), px, 0.36 + i * 0.22, pz);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), silver), px, 0.58, pz);
    box(px - 0.95, 0.40, pz - 0.02, 0.62, 0.30, 0.30, paintMat(0xb5342a, 0.45, 0.3));
    box(px - 0.95, 0.58, pz - 0.02, 0.26, 0.05, 0.05, ink);
    const sled = box(-px, 0.86, d / 2 + 0.12, 0.46, 1.20, 0.05, paintMat(0xc0392b, 0.6)); sled.rotation.x = -0.10;
    for (const s of [-0.17, 0.17]) { const r = box(-px + s, 0.86, d / 2 + 0.19, 0.04, 1.30, 0.05, pine); r.rotation.x = -0.10; }

    // Souvenirs appear on the shelf as missions are finished
    const shelfY = 1.525, shelfZ = back + 0.15;
    const souvenir = (index, build) => { const o = new THREE.Group(); build(o); o.userData.live = true; o.visible = false; g.add(o); return { index, o }; };
    const add = (o, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); o.add(m); return m; };
    return [
      souvenir(1, (o) => { add(o, new THREE.BoxGeometry(0.22, 0.045, 0.22), paintMat(0xf0e3cb, 0.9), 0, 0.022, 0); add(o, new THREE.BoxGeometry(0.12, 0.004, 0.12), paintMat(0xc21f2b, 0.8), 0, 0.047, 0); o.position.set(-0.24, shelfY, shelfZ); }),
      souvenir(2, (o) => { const p = picture('plate', 0.34, 0.128); p.rotation.x = -0.18; p.position.y = 0.07; o.add(p); o.position.set(0.04, shelfY, shelfZ - 0.03); }),
      souvenir(3, (o) => { add(o, new THREE.BoxGeometry(0.13, 0.13, 0.13), paintMat(0x1b2027, 0.4, 0.4), 0, 0.065, 0); add(o, new THREE.BoxGeometry(0.135, 0.022, 0.135), new THREE.MeshBasicMaterial({ color: 0x5fe3ff }), 0, 0.075, 0); o.position.set(0.31, shelfY, shelfZ); }),
      souvenir(4, (o) => { add(o, new THREE.BoxGeometry(0.04, 0.23, 0.17), paintMat(0x1c2f4a, 0.6), 0, 0.115, 0); add(o, new THREE.BoxGeometry(0.043, 0.02, 0.173), paintMat(0xe0b04a, 0.35, 0.5), 0, 0.17, 0); o.position.set(0.46, shelfY, shelfZ); }),
      souvenir(5, (o) => {
        const gold = paintMat(0xe0b04a, 0.3, 0.7);
        for (const s of [-1, 1]) { add(o, new THREE.BoxGeometry(0.105, 0.066, 0.012), gold, s * 0.062, 0.05, 0.03); add(o, new THREE.BoxGeometry(0.09, 0.05, 0.016), ink, s * 0.062, 0.05, 0.032); add(o, new THREE.BoxGeometry(0.008, 0.012, 0.13), gold, s * 0.113, 0.06, -0.035); }
        o.position.set(0.80, shelfY, shelfZ);
      })
    ];
  };

  // ------------------------------------------------------------ enterable shops
  const shopWindow = (g, key, x, y, z, w, h) => { const m = picture(key, w, h); m.position.set(x, y, z); g.add(m); return m; };

  // Marco's walls: neon slice, shelves of tins, photos and a gig poster.
  const pizzeria = (g, w, d, t) => {
    const lx = -w / 2 + t + 0.03, rx = w / 2 - t - 0.03, wood = paintMat(0x3a2518, 0.82);
    const hang = (key, x, y, z, a, b, ry) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(a + 0.10, b + 0.10, 0.05), wood); f.position.set(x, y, z); f.rotation.y = ry; g.add(f);
      const p = picture(key, a, b); p.position.set(x + Math.sin(ry) * 0.032, y, z + Math.cos(ry) * 0.032); p.rotation.y = ry; g.add(p);
    };
    hang('neon', rx, 2.75, 1.65, 1.15, 1.15, -Math.PI / 2);
    hang('photo', lx, 2.35, 2.55, 0.62, 0.62, Math.PI / 2);
    hang('band', lx, 2.55, 1.55, 0.80, 0.80, Math.PI / 2);
    hang('map', lx, 2.30, 0.62, 0.56, 0.56, Math.PI / 2);
    hang('tins', rx, 2.45, -0.75, 1.35, 1.35, -Math.PI / 2);
    // Wainscot so the walls are not one flat white sheet
    for (const [x, s] of [[lx, 1], [rx, -1]]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.02, d - t * 2), paintMat(0x7c382c, 0.86)); panel.position.set(x, 0.68, 0); g.add(panel);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, d - t * 2), wood); rail.position.set(x + s * 0.01, 1.22, 0); g.add(rail);
    }
  };

  // ------------------------------------------------------------ merging
  // Joins a shop's still parts into a handful of meshes. Anything the game moves, lights or hides stays separate.
  const SMALL = 0.62; // radius in metres: small parts are only drawn from nearby

  const mergeShops = (shops) => {
    const live = new Set();
    const scan = (v, depth) => {
      if (!v || typeof v !== 'object' || depth > 4) return;
      if (v.isObject3D) { if (v !== shops.group && v.parent !== shops.group) live.add(v); return; }
      if (v.isMaterial) { live.add(v); return; }
      if (v instanceof Map || v instanceof Set || ArrayBuffer.isView(v)) return;
      if (typeof Node !== 'undefined' && v instanceof Node) return;
      for (const k of Object.keys(v)) if (k !== 'game' && k !== '_menuGame') scan(v[k], depth + 1);
    };
    for (const k of Object.keys(shops)) if (k !== 'group' && !k.startsWith('_') && Object.getOwnPropertyDescriptor(shops, k).get === undefined) scan(shops[k], 0);
    const lit = new Set((Env.nightMats || []).map((n) => n.mat));

    let before = 0, after = 0;
    for (const shop of shops.group.children) {
      if (live.has(shop) || !shop.children.length) continue;
      shop.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(shop.matrixWorld).invert();
      const bins = new Map(), used = [];
      const visit = (node) => {
        if (node !== shop && (live.has(node) || node.userData.live || !node.visible || node.isLight)) return;
        if (node.isSkinnedMesh || node.isInstancedMesh || node.isBone || node.isSprite) return;
        const m = node.material;
        if (node.isMesh && !Array.isArray(m) && !live.has(m) && !m.transparent && m.blending === THREE.NormalBlending && (m.isMeshStandardMaterial || m.isMeshBasicMaterial)) {
          if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
          const s = node.getWorldScale(new THREE.Vector3());
          const small = !node.userData.outdoor && node.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < SMALL;
          const glows = m.isMeshStandardMaterial && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0;
          const flat = m.isMeshStandardMaterial && !m.map && !m.normalMap && !glows && !lit.has(m) && m.side === THREE.FrontSide;
          const key = flat ? `flat|${m.metalness > 0.4 ? 'm' : ''}${m.roughness < 0.5 ? 's' : ''}`
            : m.isMeshBasicMaterial && !m.map ? 'basic' : m.uuid;
          const id = key + '|' + small + '|' + node.castShadow;
          let bin = bins.get(id);
          if (!bin) bins.set(id, bin = { entries: [], small, cast: node.castShadow, flat, basic: key === 'basic', mat: m, rough: 0, metal: 0 });
          const place = new THREE.Matrix4().multiplyMatrices(inv, node.matrixWorld), size = node.geometry.type === 'BoxGeometry' && node.geometry.parameters;
          if (size) { const more = 2 * hair(); place.scale(new THREE.Vector3(1 + more / (size.width * s.x), 1 + more / (size.height * s.y), 1 + more / (size.depth * s.z))); }
          bin.entries.push({ geo: node.geometry, matrix: place, color: flat || bin.basic ? m.color : null });
          bin.rough += m.roughness || 0; bin.metal += m.metalness || 0;
          used.push(node);
        }
        for (const child of node.children) visit(child);
      };
      visit(shop);
      before += used.length;
      for (const node of used) if (!node.children.length && node.parent) node.parent.remove(node); else { node.geometry = new THREE.BufferGeometry(); node.visible = true; }
      for (const bin of bins.values()) {
        const n = bin.entries.length;
        const mat = bin.flat ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: bin.rough / n, metalness: bin.metal / n })
          : bin.basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : bin.mat;
        const mesh = new THREE.Mesh(mergeGeometries(bin.entries), mat);
        mesh.castShadow = bin.cast;
        mesh.receiveShadow = !bin.basic;
        mesh.userData.nearOnly = bin.small;
        shop.add(mesh);
        after++;
      }
    }
    return { before, after };
  };

  return { cells, material, picture, podium, harbor, house, pizzeria, shopWindow, mergeShops, HARBOR };
})();
