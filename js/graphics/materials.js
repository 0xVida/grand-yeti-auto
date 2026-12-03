// Frost city procedural materials
// Offscreen canvas generators for arctic roadways, snow-dusted terrain,
// Nordic architecture facades, signage, street-art murals, and particle sprites.
// Returns null gracefully in headless Node runs where no DOM is present.

function _paintWindowEmissive(emCtx, x, y, width, height, rng) {
  if (rng() >= 0.24) return;
  const hue = 36 + rng() * 8;
  const sat = 28 + rng() * 14;
  const lit = 18 + rng() * 14;
  emCtx.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
  emCtx.fillRect(x, y, width, height);
  if (rng() < 0.55) {
    emCtx.fillStyle = 'rgba(0,0,0,.55)';
    emCtx.fillRect(x, y, width * (0.25 + rng() * 0.45), height);
  }
}

function _paintGlassCurtain(albCtx, emCtx, hgtCtx, dim, rng) {
  albCtx.fillStyle = '#1c2b3a';
  albCtx.fillRect(0, 0, dim, dim);
  hgtCtx.fillStyle = '#555';
  hgtCtx.fillRect(0, 0, dim, dim);

  const cell = dim / 8;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const px = col * cell;
      const py = row * cell;
      const shade = rng();
      albCtx.fillStyle = `rgb(${30 + shade * 25},${55 + shade * 30},${75 + shade * 35})`;
      albCtx.fillRect(px + 3, py + 3, cell - 6, cell - 6);
      if (rng() < 0.22) {
        emCtx.fillStyle = `hsl(${38 + rng() * 8},22%,${16 + rng() * 14}%)`;
        emCtx.fillRect(px + 3, py + 3, cell - 6, cell - 6);
      }
    }
  }

  albCtx.fillStyle = '#9aa6ad';
  hgtCtx.fillStyle = '#aaa';
  for (let grid = 0; grid <= 8; grid++) {
    const pos = grid * cell;
    albCtx.fillRect(pos - 3, 0, 6, dim);
    albCtx.fillRect(0, pos - 2, dim, 4);
    hgtCtx.fillRect(pos - 3, 0, 6, dim);
    hgtCtx.fillRect(0, pos - 2, dim, 4);
  }
}

function _paintNordicApartment(albCtx, emCtx, hgtCtx, dim, rng) {
  const baySpan = dim / 4;
  albCtx.fillStyle = '#cedce8';
  albCtx.fillRect(0, 0, dim, dim);
  Tex.grain(albCtx, dim, dim, 16, 1, 71);
  hgtCtx.fillStyle = '#888';
  hgtCtx.fillRect(0, 0, dim, dim);

  for (let floor = 0; floor < 4; floor++) {
    for (let bay = 0; bay < 4; bay++) {
      const bx = bay * baySpan;
      const by = floor * baySpan;
      const winW = baySpan - 36;
      const winH = baySpan - 46;

      albCtx.fillStyle = '#2c3e50';
      albCtx.fillRect(bx + 18, by + 16, winW, winH);
      albCtx.fillStyle = 'rgba(186,230,253,.28)';
      albCtx.fillRect(bx + 18, by + 16, winW * 0.5, winH);

      // Snow-capped balcony ledge and railing spindles
      albCtx.fillStyle = '#edf6fc';
      albCtx.fillRect(bx + 8, by + baySpan - 32, baySpan - 16, 8);
      albCtx.fillStyle = 'rgba(30,41,59,.65)';
      for (let bar = 0; bar < 9; bar++) {
        albCtx.fillRect(bx + 12 + bar * (baySpan - 24) / 8, by + baySpan - 26, 2, 16);
      }

      albCtx.fillStyle = rng() < 0.45 ? '#3b556e' : '#52708a';
      if (rng() < 0.5) {
        albCtx.fillRect(bx + 18, by + 16, 10, winH);
      }

      hgtCtx.fillStyle = '#333';
      hgtCtx.fillRect(bx + 18, by + 16, winW, winH);
      hgtCtx.fillStyle = '#ddd';
      hgtCtx.fillRect(bx + 8, by + baySpan - 32, baySpan - 16, 8);

      _paintWindowEmissive(emCtx, bx + 18, by + 16, winW, winH, rng);
    }
  }
}

function _paintBoutiqueFront(albCtx, emCtx, hgtCtx, dim) {
  albCtx.fillStyle = '#dde7f0';
  albCtx.fillRect(0, 0, dim, dim);
  Tex.grain(albCtx, dim, dim, 10, 1, 81);
  hgtCtx.fillStyle = '#999';
  hgtCtx.fillRect(0, 0, dim, dim);

  // Stone base plinth and dark timber fascia
  albCtx.fillStyle = '#64748b';
  albCtx.fillRect(0, 420, dim, 92);
  albCtx.fillStyle = '#3b2c22';
  albCtx.fillRect(0, 0, dim, 72);

  for (let bay = 0; bay < 2; bay++) {
    const ox = bay * 256;
    albCtx.fillStyle = '#47362b';
    albCtx.fillRect(ox + 14, 82, 228, 338);

    const glassGrad = albCtx.createLinearGradient(0, 96, 0, 408);
    glassGrad.addColorStop(0, '#7ea8c9');
    glassGrad.addColorStop(0.45, '#b6d3e8');
    glassGrad.addColorStop(1, '#5d7b96');
    albCtx.fillStyle = glassGrad;
    albCtx.fillRect(ox + 24, 94, 208, 314);

    // Crisp diagonal glass sheen
    albCtx.fillStyle = 'rgba(255,255,255,0.22)';
    albCtx.beginPath();
    albCtx.moveTo(ox + 24, 94);
    albCtx.lineTo(ox + 120, 94);
    albCtx.lineTo(ox + 24, 260);
    albCtx.closePath();
    albCtx.fill();

    // Door mullion and brass handle
    albCtx.fillStyle = '#3b2c22';
    albCtx.fillRect(ox + 158, 94, 8, 314);
    albCtx.fillStyle = '#d4a359';
    albCtx.fillRect(ox + 172, 245, 5, 36);

    emCtx.fillStyle = '#5a3d22';
    emCtx.fillRect(ox + 26, 110, 130, 290);
    emCtx.fillStyle = '#6e4d2d';
    emCtx.fillRect(ox + 168, 120, 62, 280);
    hgtCtx.fillStyle = '#444';
    hgtCtx.fillRect(ox + 24, 94, 208, 314);
  }
}

const Tex = {
  cache: {},
  maxAniso: 4,

  // --- Signage & Street Art ---
  fenceMural(variantIdx) {
    return this.once('fmural_' + (variantIdx % 4), () => {
      const surface = this.canvas(512, 192);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const slot = Math.abs(variantIdx) % 4;

      // Timber fence plank backing
      ctx.fillStyle = '#4b3b2f';
      ctx.fillRect(0, 0, 512, 192);
      for (let px = 0; px < 512; px += 24) {
        ctx.fillStyle = px % 48 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(px, 0, 22, 192);
        ctx.fillStyle = '#241b15';
        ctx.fillRect(px + 22, 0, 2, 192);
      }

      const muralThemes = [
        ['#0284c7', '#38bdf8', '#facc15', 'LOFI YETI', 'STAY CHILL · FROST CITY'],
        ['#dc2626', '#fb923c', '#fef08a', 'FROST CITY', 'NORTH SIDE CREW'],
        ['#7c3aed', '#38bdf8', '#f472b6', 'YETI CROWN', 'GRAND YETI AUTO'],
        ['#0d9488', '#34d399', '#e0f2fe', 'ICE DRIFT', 'GLACIER PLAZA 24/7']
      ];
      const [toneA, toneB, toneC, headline, tagline] = muralThemes[slot];

      const sprayGrad = ctx.createLinearGradient(20, 20, 490, 170);
      sprayGrad.addColorStop(0, toneA);
      sprayGrad.addColorStop(0.55, toneB);
      sprayGrad.addColorStop(1, toneC);

      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = sprayGrad;
      ctx.beginPath();
      ctx.ellipse(256, 98, 224, 68, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Silhouette glacial peaks on the right
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(350, 155);
      ctx.lineTo(395, 58);
      ctx.lineTo(428, 118);
      ctx.lineTo(458, 72);
      ctx.lineTo(492, 155);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(395, 58);
      ctx.lineTo(380, 90);
      ctx.lineTo(410, 90);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.font = '900 54px Impact, "Arial Black", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(headline, 28, 112);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(headline, 28, 112);

      ctx.font = 'bold 18px sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(tagline, 34, 146);

      ctx.fillStyle = toneB;
      const dripOffsets = [62, 138, 215, 294, 340];
      for (let d = 0; d < dripOffsets.length; d++) {
        const dx = dripOffsets[d];
        ctx.fillRect(dx, 116, 4, 24 + (dx % 28));
      }
      ctx.restore();

      // Snow ridge along the top rail
      ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
      ctx.fillRect(0, 0, 512, 12);
      return this.make(surface, { repeat: false });
    });
  },

  billboard(variantIdx) {
    return this.once('bb' + variantIdx, () => {
      const surface = this.canvas(512, 256);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const brands = [
        ['#0284c7', '#7dd3fc', '#081b2e', 'LOFI FROST COLA'],
        ['#38bdf8', '#818cf8', '#0a1428', 'GLACIER ENERGY'],
        ['#0ea5e9', '#e0f2fe', '#071829', 'FROST CITY RADIO'],
        ['#06b6d4', '#6ee7b7', '#08222e', 'YETI BANK'],
        ['#60a5fa', '#c4b5fd', '#0b162e', 'AURORA NIGHTS']
      ];
      const [gradStart, gradEnd, ink, label] = brands[variantIdx % brands.length];

      const bgGrad = ctx.createLinearGradient(0, 0, 512, 256);
      bgGrad.addColorStop(0, gradStart);
      bgGrad.addColorStop(1, gradEnd);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(400, 260, 150, 0, 7);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.arc(400, 140, 46, 0, 7);
      ctx.fill();

      ctx.fillStyle = ink;
      for (let bar = 0; bar < 6; bar++) {
        ctx.fillRect(330, 126 + bar * 9, 140, 3);
      }

      ctx.font = 'bold 40px sans-serif';
      ctx.fillText(label, 26, 76);
      ctx.font = '20px sans-serif';
      ctx.fillText('FROST CITY · GRAND YETI AUTO', 28, 112);
      return this.make(surface, { repeat: false });
    });
  },

  // --- Particle & Light Sprites ---
  smoke() {
    const build = () => {
      const dim = 128;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const pixels = ctx.createImageData(dim, dim);
      const buf = pixels.data;
      const half = dim * 0.5;

      for (let py = 0; py < dim; py++) {
        for (let px = 0; px < dim; px++) {
          const nx = (px - half) / half;
          const ny = (py - half) / half;
          const rad = Math.hypot(nx, ny);
          const puff = Noise.fbm(px / 14, py / 14, 4);
          const alpha = Math.max(0, 1 - rad) * (0.55 + puff * 0.8);
          const offset = (py * dim + px) * 4;
          buf[offset] = 255;
          buf[offset + 1] = 255;
          buf[offset + 2] = 255;
          buf[offset + 3] = Math.min(255, alpha * 255);
        }
      }
      ctx.putImageData(pixels, 0, 0);
      return this.make(surface, { repeat: false, srgb: false });
    };
    return this.once('smoke', build);
  },

  radial(tag, centerRgba = 'rgba(255,255,255,1)', edgeRgba = 'rgba(255,255,255,0)', dim = 128) {
    return this.once('radial_' + tag, () => {
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const mid = dim * 0.5;
      const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
      grad.addColorStop(0, centerRgba);
      grad.addColorStop(0.35, centerRgba.replace(/[\d.]+\)$/, '0.45)'));
      grad.addColorStop(1, edgeRgba);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, dim, dim);
      return this.make(surface, { repeat: false, srgb: false });
    });
  },

  // --- Architecture Facades ---
  facade(variant) {
    return this.once('facade_' + variant, () => {
      const dim = 512;
      const albCanvas = this.canvas(dim, dim);
      if (!albCanvas) return null;

      const emCanvas = this.canvas(dim, dim);
      const hgtCanvas = this.canvas(dim, dim);
      const albCtx = albCanvas.getContext('2d', { willReadFrequently: true });
      const emCtx = emCanvas.getContext('2d');
      const hgtCtx = hgtCanvas.getContext('2d');
      const rng = U.seeded(variant.length * 97 + 3);

      emCtx.fillStyle = '#000';
      emCtx.fillRect(0, 0, dim, dim);

      if (variant === 'glass') {
        _paintGlassCurtain(albCtx, emCtx, hgtCtx, dim, rng);
      } else if (variant === 'apartment') {
        _paintNordicApartment(albCtx, emCtx, hgtCtx, dim, rng);
      } else if (variant === 'shop') {
        _paintBoutiqueFront(albCtx, emCtx, hgtCtx, dim);
      }

      return {
        map: this.make(albCanvas),
        emissive: this.make(emCanvas),
        normal: this.normalFrom(hgtCanvas, 3.5)
      };
    });
  },

  // --- Arctic Ground, Roofs & Road Surfaces ---
  roof() {
    const build = () => {
      const dim = 256;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#e8f3fb';
      ctx.fillRect(0, 0, dim, dim);
      this.grain(ctx, dim, dim, 18, 1, 51);
      ctx.strokeStyle = 'rgba(130,165,195,.25)';
      for (let seam = 0; seam < dim; seam += 64) {
        ctx.beginPath();
        ctx.moveTo(seam, 0);
        ctx.lineTo(seam, dim);
        ctx.stroke();
      }
      return this.make(surface);
    };
    return this.once('roof', build);
  },

  grass() {
    const build = () => {
      const dim = 256;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#dcebf6';
      ctx.fillRect(0, 0, dim, dim);
      const rng = U.seeded(41);
      for (let flake = 0; flake < 3600; flake++) {
        ctx.fillStyle = rng() < 0.75
          ? `hsl(${200 + rng() * 14},${28 + rng() * 20}%,${86 + rng() * 12}%)`
          : 'rgba(148,184,212,0.45)';
        ctx.fillRect(rng() * dim, rng() * dim, 2, 2 + rng() * 2);
      }
      return this.make(surface);
    };
    return this.once('grass', build);
  },

  sand() {
    const build = () => {
      const dim = 512;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#e6f2fa';
      ctx.fillRect(0, 0, dim, dim);
      this.grain(ctx, dim, dim, 18, 1, 31);

      // Wind-swept snowdrift ripples along the arctic shoreline
      ctx.strokeStyle = 'rgba(150,185,215,.22)';
      ctx.lineWidth = 2.5;
      for (let row = 0; row < dim; row += 10) {
        ctx.beginPath();
        for (let col = 0; col <= dim; col += 8) {
          ctx.lineTo(col, row + Math.sin(col * 0.045 + row) * 3.5);
        }
        ctx.stroke();
      }

      const tex = this.make(surface);
      tex.userData = { normal: this.normalFrom(surface, 2.5) };
      return tex;
    };
    return this.once('sand', build);
  },

  sidewalk() {
    const build = () => {
      const dim = 256;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#a39e97';
      ctx.fillRect(0, 0, dim, dim);
      this.grain(ctx, dim, dim, 26, 1, 21);

      ctx.strokeStyle = 'rgba(70,62,64,.55)';
      ctx.lineWidth = 2;
      for (let joint = 0; joint <= 2; joint++) {
        const pos = joint * dim * 0.5;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, dim);
        ctx.moveTo(0, pos);
        ctx.lineTo(dim, pos);
        ctx.stroke();
      }

      const tex = this.make(surface);
      tex.userData = { normal: this.normalFrom(surface, 2.5) };
      return tex;
    };
    return this.once('sidewalk', build);
  },

  intersection() {
    const build = () => {
      const dim = 512;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const ppm = dim / 16;

      this.asphaltBase(ctx, dim, 5);
      ctx.fillStyle = '#C0BDB4';
      for (let stripe = 1.5; stripe < 14.5; stripe += 1.3) {
        ctx.fillRect(stripe * ppm, 0.2 * ppm, 0.7 * ppm, 2.6 * ppm);
        ctx.fillRect(stripe * ppm, 13.2 * ppm, 0.7 * ppm, 2.6 * ppm);
        ctx.fillRect(0.2 * ppm, stripe * ppm, 2.6 * ppm, 0.7 * ppm);
        ctx.fillRect(13.2 * ppm, stripe * ppm, 2.6 * ppm, 0.7 * ppm);
      }

      this.grain(ctx, dim, dim, 22, 2, 17);
      const tex = this.make(surface, { repeat: false });
      tex.userData = { normal: this.normalFrom(surface, 1.2) };
      return tex;
    };
    return this.once('isect', build);
  },

  road() {
    const build = () => {
      const dim = 512;
      const surface = this.canvas(dim, dim);
      if (!surface) return null;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      const ppm = dim / 16;

      this.asphaltBase(ctx, dim, 3);

      // Tire wear tracks along the four travel lanes
      ctx.fillStyle = 'rgba(28, 28, 32, 0.35)';
      const wheelTracks = [2.6, 5.4, 10.6, 13.4];
      for (let t = 0; t < wheelTracks.length; t++) {
        ctx.fillRect((wheelTracks[t] - 0.6) * ppm, 0, 1.2 * ppm, dim);
      }

      const drawStripe = (offsetM, widthM, hexCol, dashed) => {
        ctx.fillStyle = hexCol;
        if (!dashed) {
          ctx.fillRect(offsetM * ppm, 0, widthM * ppm, dim);
        } else {
          for (let seg = 0; seg < 16; seg += 8) {
            ctx.fillRect(offsetM * ppm, (seg + 1) * ppm, widthM * ppm, 4 * ppm);
          }
        }
      };

      drawStripe(0.55, 0.15, '#b8b8b0', false);
      drawStripe(15.3, 0.15, '#b8b8b0', false);
      drawStripe(7.78, 0.13, '#cfa547', false);
      drawStripe(8.09, 0.13, '#cfa547', false);
      drawStripe(3.95, 0.13, '#b8b8b0', true);
      drawStripe(11.92, 0.13, '#b8b8b0', true);

      const rng = U.seeded(121);
      for (let grit = 0; grit < 5600; grit++) {
        const gx = rng() * dim;
        const gy = rng() * dim;
        ctx.fillStyle = 'rgba(38,39,41,' + (0.18 + rng() * 0.49) + ')';
        ctx.fillRect(gx, gy, 1 + rng() * 2, rng() * 3);
      }

      // Curb gutters on both edges
      const gutterX = [0, dim - 11];
      for (let g = 0; g < gutterX.length; g++) {
        const gx = gutterX[g];
        ctx.fillStyle = '#575657';
        ctx.fillRect(gx, 0, 11, dim);
        ctx.fillStyle = '#303133';
        ctx.fillRect(gx, 0, 2, dim);
        for (let seam = 0; seam < dim; seam += 64) {
          ctx.fillRect(gx, seam, 11, 1);
        }
      }

      this.grain(ctx, dim, dim, 27, 1, 11);
      const tex = this.make(surface);
      tex.userData = { normal: this.normalFrom(surface, 1.4) };
      return tex;
    };
    return this.once('road', build);
  },

  asphaltBase(ctx, dim, seedVal) {
    ctx.fillStyle = '#3b3a40';
    ctx.fillRect(0, 0, dim, dim);
    this.grain(ctx, dim, dim, 34, 1, seedVal);

    const rng = U.seeded(seedVal + 7);
    for (let patch = 0; patch < 14; patch++) {
      ctx.fillStyle = `rgba(20,20,24,${0.08 + rng() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(rng() * dim, rng() * dim, 10 + rng() * 40, 6 + rng() * 20, rng() * 3, 0, 7);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(15,15,18,.5)';
    ctx.lineWidth = 1.5;
    for (let crack = 0; crack < 6; crack++) {
      ctx.beginPath();
      let cx = rng() * dim;
      let cy = rng() * dim;
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 8; seg++) {
        cx += (rng() - 0.5) * 40;
        cy += rng() * 30;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  },

  // --- Low-Level Canvas, Normal & Cache Helpers ---
  normalFrom(srcCanvas, scale = 2) {
    if (!srcCanvas) return null;
    const width = srcCanvas.width;
    const height = srcCanvas.height;
    const pixels = srcCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data;

    const dstCanvas = this.canvas(width, height);
    const dstCtx = dstCanvas.getContext('2d');
    const outImg = dstCtx.createImageData(width, height);
    const outData = outImg.data;

    const sampleLuma = (px, py) => {
      const wx = (px + width) % width;
      const wy = (py + height) % height;
      const idx = (wy * width + wx) * 4;
      return (pixels[idx] + pixels[idx + 1] + pixels[idx + 2]) / 765;
    };

    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        const slopeX = (sampleLuma(px + 1, py) - sampleLuma(px - 1, py)) * scale;
        const slopeY = (sampleLuma(px, py + 1) - sampleLuma(px, py - 1)) * scale;
        const mag = Math.hypot(slopeX, slopeY, 1);
        const idx = (py * width + px) * 4;
        outData[idx] = (-slopeX / mag * 0.5 + 0.5) * 255;
        outData[idx + 1] = (slopeY / mag * 0.5 + 0.5) * 255;
        outData[idx + 2] = (1 / mag * 0.5 + 0.5) * 255;
        outData[idx + 3] = 255;
      }
    }

    dstCtx.putImageData(outImg, 0, 0);
    return this.make(dstCanvas, { srgb: false });
  },

  grain(ctx, width, height, intensity, block = 1, seedVal = 1) {
    const rng = U.seeded(seedVal);
    const img = ctx.getImageData(0, 0, width, height);
    const buf = img.data;

    for (let py = 0; py < height; py += block) {
      for (let px = 0; px < width; px += block) {
        const delta = (rng() - 0.5) * intensity + (Noise.fbm(px / 60, py / 60, 3) - 0.5) * intensity * 1.2;
        for (let oy = 0; oy < block && py + oy < height; oy++) {
          for (let ox = 0; ox < block && px + ox < width; ox++) {
            const idx = ((py + oy) * width + px + ox) * 4;
            buf[idx] += delta;
            buf[idx + 1] += delta;
            buf[idx + 2] += delta;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0, 0, 0, width, height);
  },

  once(cacheKey, builder) {
    if (!(cacheKey in this.cache)) {
      this.cache[cacheKey] = builder();
    }
    return this.cache[cacheKey];
  },

  make(canvasEl, { repeat = true, srgb = true, aniso = true } = {}) {
    if (!canvasEl) return null;
    const texture = new THREE.CanvasTexture(canvasEl);
    if (repeat) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    if (srgb) texture.encoding = THREE.sRGBEncoding;
    if (aniso) texture.anisotropy = this.maxAniso;
    return texture;
  },

  canvas(width, height) {
    if (U.hasDOM() === false) return null;
    const el = document.createElement('canvas');
    if (!el || !el.getContext) return null;
    el.width = width;
    el.height = height;
    return el;
  }
};
