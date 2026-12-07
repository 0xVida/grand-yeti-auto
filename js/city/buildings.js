// Grand yeti auto - 5 base architectural building archetypes + lots
// High-variety, detailed Frost City buildings with zero Z-fighting, icy gardens, perimeter fences,
// street-art murals, exterior side stairways, rooftop water towers & open fenced snow fields so
// almost no two buildings look alike and every lot has generous breathing room!

const Buildings = {
  // Rich Frost City color palettes - 12 exterior tones, 6 timbers, 8 awnings, 5 stones
  PAL_WALL: [
    0xd8e6f2, 0xc8dae8, 0xe4eef6, 0xb8cede, 0xd4c7b8, 0xbfd4d8,
    0xc9d6c5, 0xd9c2b8, 0xc4ccd9, 0xe6dfd3, 0xb5c9d6, 0xd2c8d8
  ],
  PAL_TIMBER: [0x3b2c22, 0x4a372a, 0x2f2520, 0x3a4654, 0x523a28, 0x2a343f],
  PAL_AWNING: [0x0284c7, 0xb91c1c, 0x15803d, 0x1e3a5f, 0x7c3aed, 0xb45309, 0x0f766e, 0x9f1239],
  PAL_STONE:  [0x5c6d7e, 0x64748b, 0x4b5a69, 0x718096, 0x52606d],

  // Reusable 3D framed window with recessed glass, mullions, lintel, projecting sill + snow & optional shutters
  window3D(x, y, z, w, h, batch, timber, snow, axis = 'z', sign = 1, shutters = false) {
    const glass = World.tint(0x4a6b88, 0.05);
    const shutterCol = World.tint(U.pick([0x2d4356, 0x3b5249, 0x5c2e2e, 0x334155]), 0.04);
    if (axis === 'z') {
      const fz = z + sign * 0.05;
      batch('lobby').box(x, y, fz, w, h, 0.06, { color: glass });
      batch('wood').box(x, y, fz + sign * 0.05, 0.09, h, 0.06, { color: timber });
      batch('wood').box(x, y + h * 0.48, fz + sign * 0.05, w, 0.09, 0.06, { color: timber });
      batch('wood').box(x, y + h, fz + sign * 0.07, w + 0.34, 0.18, 0.20, { color: timber });
      batch('wood').box(x, y - 0.14, fz + sign * 0.09, w + 0.38, 0.15, 0.26, { color: timber });
      batch('roof').box(x, y + 0.01, fz + sign * 0.13, w + 0.32, 0.07, 0.16, { color: snow });
      for (const sx of [-1, 1]) {
        batch('wood').box(x + sx * (w * 0.5 + 0.07), y, fz + sign * 0.05, 0.14, h, 0.14, { color: timber });
        if (shutters) {
          batch('trim').box(x + sx * (w * 0.5 + 0.34), y + 0.04, fz + sign * 0.04, 0.38, h - 0.08, 0.08, { color: shutterCol });
        }
      }
    } else {
      const fx = x + sign * 0.05;
      batch('lobby').box(fx, y, z, 0.06, h, w, { color: glass });
      batch('wood').box(fx + sign * 0.05, y, z, 0.06, h, 0.09, { color: timber });
      batch('wood').box(fx + sign * 0.05, y + h * 0.48, z, 0.06, 0.09, w, { color: timber });
      batch('wood').box(fx + sign * 0.07, y + h, z, 0.20, 0.18, w + 0.34, { color: timber });
      batch('wood').box(fx + sign * 0.09, y - 0.14, z, 0.26, 0.15, w + 0.38, { color: timber });
      batch('roof').box(fx + sign * 0.13, y + 0.01, z, 0.16, 0.07, w + 0.32, { color: snow });
      for (const sz of [-1, 1]) {
        batch('wood').box(fx + sign * 0.05, y, z + sz * (w * 0.5 + 0.07), 0.14, h, 0.14, { color: timber });
      }
    }
  },

  // Shared 3D sloped triangular-prism snow roof + eave cornice + attic vent + optional dormer & chimney
  gableRoof(cx, y, cz, w, d, roofH, batch, alongZ = true, withDormer = false) {
    const ov = 0.74;
    const hw0 = w * 0.5, hd0 = d * 0.5;
    const hw = hw0 + ov, hd = hd0 + ov;
    const snow = World.tint(0xf2f8fd, 0.02);
    const gable = World.tint(U.pick([0x3b4958, 0x47382e, 0x2f3e4c, 0x424e5a]), 0.04);
    const fascia = World.tint(0x2a3542, 0.04);
    const rb = batch('roof'), wb = batch('wood');

    wb.box(cx, y - 0.22, cz, w + 0.52, 0.24, d + 0.52, { color: fascia });

    if (alongZ) {
      const eaveDrop = roofH * (ov / hw0);
      const yE = y - eaveDrop, rH = roofH + eaveDrop;
      const len = Math.hypot(hw, rH), nx = rH / len, ny = hw / len;
      rb.quad([cx - hw, yE, cz + hd], [hw, rH, 0], [0, 0, -hd * 2], [-nx, ny, 0], [0, 0], 2, 2, snow);
      rb.quad([cx + hw, yE, cz - hd], [-hw, rH, 0], [0, 0, hd * 2], [nx, ny, 0], [0, 0], 2, 2, snow);
      wb.tri([cx - hw0, y, cz + hd0], [cx + hw0, y, cz + hd0], [cx, y + roofH, cz + hd0], [0, 0, 1], gable);
      wb.tri([cx + hw0, y, cz - hd0], [cx - hw0, y, cz - hd0], [cx, y + roofH, cz - hd0], [0, 0, -1], gable);
      rb.box(cx, y + roofH - 0.12, cz, 0.40, 0.26, hd * 2 + 0.08, { color: snow });
      for (const sz of [-1, 1]) {
        wb.box(cx, y + roofH * 0.42, cz + sz * (hd0 + 0.06), 1.30, 0.82, 0.14, { color: fascia });
        batch('lobby').box(cx, y + roofH * 0.48, cz + sz * (hd0 + 0.11), 1.00, 0.62, 0.06, { color: World.tint(0x1e293b) });
      }
      // Optional side roof dormer window!
      if (withDormer && w >= 9) {
        const dx = cx - hw0 * 0.48;
        batch('plaster').box(dx, y + roofH * 0.26, cz, 2.2, 1.65, 2.3, { color: World.tint(0xe2ecf5) });
        batch('lobby').box(dx - 1.12, y + roofH * 0.34, cz, 0.08, 1.05, 1.4, { color: World.tint(0x4a6b88) });
        rb.box(dx - 0.15, y + roofH * 0.26 + 1.65, cz, 2.6, 0.34, 2.7, { color: snow });
      }
    } else {
      const eaveDrop = roofH * (ov / hd0);
      const yE = y - eaveDrop, rH = roofH + eaveDrop;
      const len = Math.hypot(hd, rH), nz = rH / len, ny = hd / len;
      rb.quad([cx - hw, yE, cz + hd], [hw * 2, 0, 0], [0, rH, -hd], [0, ny, nz], [0, 0], 2, 2, snow);
      rb.quad([cx + hw, yE, cz - hd], [-hw * 2, 0, 0], [0, rH, hd], [0, ny, -nz], [0, 0], 2, 2, snow);
      wb.tri([cx - hw0, y, cz - hd0], [cx - hw0, y, cz + hd0], [cx - hw0, y + roofH, cz], [-1, 0, 0], gable);
      wb.tri([cx + hw0, y, cz + hd0], [cx + hw0, y, cz - hd0], [cx + hw0, y + roofH, cz], [1, 0, 0], gable);
      rb.box(cx, y + roofH - 0.12, cz, hw * 2 + 0.08, 0.26, 0.40, { color: snow });
      // Front roof dormer facing +Z!
      if (withDormer && d >= 9) {
        const dz = cz + hd0 * 0.44;
        batch('plaster').box(cx, y + roofH * 0.26, dz, 2.4, 1.65, 2.2, { color: World.tint(0xe2ecf5) });
        batch('lobby').box(cx, y + roofH * 0.34, dz + 1.12, 1.5, 1.05, 0.08, { color: World.tint(0x4a6b88) });
        rb.box(cx, y + roofH * 0.26 + 1.65, dz + 0.15, 2.8, 0.34, 2.6, { color: snow });
      }
    }
    const chX = cx + hw0 * 0.42, chZ = cz - hd0 * 0.25;
    batch('metal').box(chX, y + roofH * 0.35, chZ, 1.16, roofH * 0.85 + 1.35, 1.16, { color: World.tint(0x475569) });
    batch('trim').box(chX, y + roofH * 1.2 + 1.18, chZ, 1.44, 0.22, 1.44, { color: World.tint(0x334155) });
    rb.box(chX, y + roofH * 1.2 + 1.4, chZ, 1.50, 0.24, 1.50, { color: snow });
  },

  // Classic Wooden Rooftop Water Tower on steel stilts!
  waterTower(x, y, z, batch) {
    const steel = World.tint(0x334155), cedar = World.tint(0x6b4b33), snow = World.tint(0xf2f8fd, 0.02);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      batch('metal').box(x + sx * 0.95, y, z + sz * 0.95, 0.18, 2.2, 0.18, { color: steel });
    }
    batch('wood').box(x, y + 2.2, z, 2.5, 0.20, 2.5, { color: steel });
    batch('wood').box(x, y + 2.4, z, 2.15, 2.5, 2.15, { color: cedar });
    batch('metal').box(x, y + 3.0, z, 2.24, 0.12, 2.24, { color: steel });
    batch('metal').box(x, y + 4.1, z, 2.24, 0.12, 2.24, { color: steel });
    batch('roof').box(x, y + 4.9, z, 2.45, 0.42, 2.45, { color: snow });
    batch('roof').box(x, y + 5.32, z, 1.35, 0.48, 1.35, { color: snow });
  },

  // Real 3D Exterior Side Stairway leading up to a 2nd-floor landing & exterior door!
  outsideStairs(cx, baseY, cz, w, d, targetH, batch, side = 1, timber) {
    const steel = World.tint(0x334155);
    const treadCol = timber || World.tint(0x4a372a);
    const snow = World.tint(0xf2f8fd, 0.02);
    const stairW = 1.45;
    const sx = cx + side * (w * 0.5 + stairW * 0.5 + 0.08);
    const landZ = cz - d * 0.18;
    const runLen = Math.min(d * 0.58, 5.4);
    const steps = 10;

    // Upper 2nd-floor landing deck + exterior door into building + handrails
    batch('wood').box(sx, baseY + targetH - 0.18, landZ, stairW + 0.18, 0.20, 1.85, { color: treadCol });
    batch('roof').box(sx, baseY + targetH + 0.02, landZ, stairW + 0.14, 0.06, 1.78, { color: snow });
    // Support posts under landing
    batch('metal').box(sx + side * (stairW * 0.44), baseY, landZ - 0.78, 0.14, targetH, 0.14, { color: steel });
    batch('metal').box(sx + side * (stairW * 0.44), baseY, landZ + 0.78, 0.14, targetH, 0.14, { color: steel });
    // Landing handrail
    batch('metal').box(sx + side * (stairW * 0.46), baseY + targetH + 0.92, landZ, 0.08, 0.09, 1.85, { color: steel });
    batch('metal').box(sx, baseY + targetH + 0.92, landZ - 0.88, stairW, 0.09, 0.08, { color: steel });
    // 2nd-floor side door opening onto the landing!
    batch('wood').box(cx + side * (w * 0.5 + 0.05), baseY + targetH, landZ, 0.12, 2.35, 1.15, { color: treadCol });
    batch('lobby').box(cx + side * (w * 0.5 + 0.10), baseY + targetH + 1.25, landZ, 0.06, 0.78, 0.72, { color: World.tint(0x6c93b5) });

    // Individual stepped stair treads + outer handrail posts descending toward +Z
    const zStart = landZ + 0.92;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const sy = baseY + targetH * (1 - t);
      const sz = zStart + t * runLen;
      batch('wood').box(sx, sy - 0.14, sz, stairW, 0.15, runLen / steps + 0.12, { color: treadCol });
      batch('roof').box(sx, sy + 0.01, sz, stairW - 0.10, 0.05, runLen / steps * 0.72, { color: snow });
      if (i % 2 === 0 || i === steps - 1) {
        batch('metal').box(sx + side * (stairW * 0.46), sy, sz, 0.08, 0.98, 0.08, { color: steel });
      }
    }
    // Sloped outer handrail bar along stairs
    const railX = sx + side * (stairW * 0.46);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      batch('metal').box(railX, baseY + targetH * (1 - t) + 0.94, zStart + t * runLen, 0.08, 0.10, runLen / steps + 0.14, { color: steel });
    }
    // Register walkable stair ramp + 2nd-floor landing so Yeti can actually walk up & stand on the stairs!
    if (World.ramps) {
      World.ramps.push({ x: sx, z: zStart + runLen * 0.5, yaw: Math.PI, len: runLen + 0.35, wid: stairW + 0.35, h: targetH, base: baseY });
    }
    if (World.addFloor) {
      World.addFloor(sx, landZ, stairW + 0.40, 2.05, baseY + targetH);
    }
  },

  // Sculpted Snow-Dusted Front Garden: thin stone/timber edging, dark mulch soil, smooth snowdrifts,
  // clustered multi-tier evergreen holly/pine shrubs, flagstone stepping-stone path & warm bollard lanterns.
  icyGarden(cx, baseY, cz, w, d, batch, sideOnly = false) {
    const rnd = World.rnd;
    const useTimberCurb = rnd() < 0.42;
    const curbCol = World.tint(useTimberCurb ? 0x523e2e : 0x64748b, 0.05);
    const cornerCol = World.tint(useTimberCurb ? 0x3f2f22 : 0x4b5a69, 0.04);
    const mulchCol = World.tint(0x36281e, 0.06);
    const mulchDark = World.tint(0x281d16, 0.05);
    const snow = World.tint(0xeef6fc, 0.02);
    const flagCols = [0x6c7a89, 0x5c6b7a, 0x778594, 0x556270];

    const addGardenBed = (bx, bz, bw, bd) => {
      const curbH = 0.16;
      const curbT = 0.16;
      const hw = bw * 0.5;
      const hd = bd * 0.5;

      // Low thin stone/timber border curb (4 perimeter edging strips - NOT a tall solid box)
      batch(useTimberCurb ? 'wood' : 'trim').box(bx, baseY, bz - hd + curbT * 0.5, bw, curbH, curbT, { color: curbCol });
      batch(useTimberCurb ? 'wood' : 'trim').box(bx, baseY, bz + hd - curbT * 0.5, bw, curbH, curbT, { color: curbCol });
      batch(useTimberCurb ? 'wood' : 'trim').box(bx - hw + curbT * 0.5, baseY, bz, curbT, curbH, bd - curbT * 2, { color: curbCol });
      batch(useTimberCurb ? 'wood' : 'trim').box(bx + hw - curbT * 0.5, baseY, bz, curbT, curbH, bd - curbT * 2, { color: curbCol });

      // Small rounded corner curb stones/posts with light snow dust
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = bx + sx * (hw - curbT * 0.5);
          const pz = bz + sz * (hd - curbT * 0.5);
          batch(useTimberCurb ? 'wood' : 'trim').box(px, baseY, pz, 0.24, curbH + 0.06, 0.24, { color: cornerCol });
          batch('roof').box(px, baseY + curbH + 0.06, pz, 0.20, 0.04, 0.20, { color: snow });
        }
      }

      // Recessed dark winter mulch soil base + irregular dark soil patch
      const innerW = Math.max(0.6, bw - curbT * 2.1);
      const innerD = Math.max(0.6, bd - curbT * 2.1);
      batch('wood').box(bx, baseY + 0.01, bz, innerW, 0.05, innerD, { color: mulchCol });
      batch('wood').box(
        bx + (rnd() - 0.5) * innerW * 0.28,
        baseY + 0.055,
        bz + (rnd() - 0.5) * innerD * 0.24,
        innerW * 0.52,
        0.025,
        innerD * 0.48,
        { color: mulchDark }
      );

      // Soft organic garden snowdrift mounds (instanced smooth ellipsoids in city-gen.js)
      if (World.gardenMounds) {
        const moundCount = Math.max(2, Math.min(5, Math.floor((bw * bd) / 2.2)));
        for (let m = 0; m < moundCount; m++) {
          const mx = bx + (rnd() - 0.5) * Math.max(0.2, innerW - 0.75);
          const mz = bz + (rnd() - 0.5) * Math.max(0.2, innerD - 0.65);
          World.gardenMounds.push({
            x: mx,
            y: baseY + 0.04,
            z: mz,
            rx: 0.48 + rnd() * 0.46,
            ry: 0.14 + rnd() * 0.14,
            rz: 0.42 + rnd() * 0.38,
            yaw: rnd() * Math.PI
          });
        }
      }

      // Clustered multi-tier evergreen holly/pine shrubs with snow caps (instanced cones in city-gen.js)
      if (World.gardenShrubs) {
        const clusters = Math.max(2, Math.min(6, Math.floor((bw + bd) / 1.85)));
        for (let idx = 0; idx < clusters; idx++) {
          const frac = clusters > 1 ? idx / (clusters - 1) - 0.5 : 0;
          const sx = bx + frac * Math.max(0.3, innerW - 0.85) + (rnd() - 0.5) * 0.35;
          const sz = bz + (rnd() - 0.5) * Math.max(0.25, innerD - 0.75);
          const baseScale = 0.72 + rnd() * 0.46;
          World.gardenShrubs.push({
            x: sx,
            y: baseY + 0.05,
            z: sz,
            s: baseScale,
            yaw: rnd() * Math.PI * 2,
            holly: rnd() < 0.45
          });
          // Secondary smaller companion tuft for organic shrub clusters
          if (rnd() < 0.65 && innerW > 1.5) {
            const ang = rnd() * Math.PI * 2;
            const dist = 0.28 + rnd() * 0.22;
            const cx2 = U.clamp(sx + Math.cos(ang) * dist, bx - innerW * 0.42, bx + innerW * 0.42);
            const cz2 = U.clamp(sz + Math.sin(ang) * dist, bz - innerD * 0.42, bz + innerD * 0.42);
            World.gardenShrubs.push({
              x: cx2,
              y: baseY + 0.05,
              z: cz2,
              s: baseScale * (0.58 + rnd() * 0.22),
              yaw: rnd() * Math.PI * 2,
              holly: rnd() < 0.35
            });
          }
        }
      }

      // Low solid collider on planted bed so characters walk around or hop over it
      World.addCollider(bx, bz, bw + 0.08, bd + 0.08, 0.58);
    };

    if (!sideOnly) {
      const bedW = Math.max(2.3, w * 0.29);
      const bedD = 1.85;
      const bedZ = cz + d * 0.5 + 1.35;
      for (const sx of [-1, 1]) {
        addGardenBed(cx + sx * (w * 0.32), bedZ, bedW, bedD);
      }

      // Neat staggered flagstone stepping-stone path leading to the front door
      const stoneCount = 4;
      for (let k = 0; k < stoneCount; k++) {
        const stX = cx + (k % 2 === 0 ? -0.14 : 0.14) + (rnd() - 0.5) * 0.12;
        const stZ = cz + d * 0.5 + 0.72 + k * 0.76;
        const stW = 0.88 + rnd() * 0.30;
        const stD = 0.46 + rnd() * 0.16;
        const stCol = World.tint(flagCols[k % flagCols.length], 0.04);
        batch('trim').box(stX, baseY + 0.015, stZ, stW, 0.05, stD, { color: stCol });
        // Delicate frost rim on alternating stepping stones
        if (k % 2 === 1) {
          batch('roof').box(stX + (k === 1 ? -stW * 0.34 : stW * 0.34), baseY + 0.065, stZ, stW * 0.28, 0.025, stD * 0.62, { color: snow });
        }
      }

      // Optional warm low garden bollard lantern(s) flanking the front path on nicer houses
      if (World.gardenLanterns && rnd() < 0.58) {
        const bothSides = rnd() < 0.65;
        const lanternZ = bedZ + bedD * 0.5 + 0.22;
        const lanternOffX = Math.max(1.25, w * 0.32 - bedW * 0.5 - 0.12);
        if (bothSides) {
          World.gardenLanterns.push({ x: cx - lanternOffX, y: baseY, z: lanternZ });
          World.gardenLanterns.push({ x: cx + lanternOffX, y: baseY, z: lanternZ });
        } else {
          const side = rnd() < 0.5 ? -1 : 1;
          World.gardenLanterns.push({ x: cx + side * lanternOffX, y: baseY, z: lanternZ });
        }
      }
    } else {
      addGardenBed(cx, cz, w, d);
    }
  },

  // Wheeled residential trash bins (~45% of houses) tucked neatly near the front curb / side of the yard
  residentialTrashBins(cx, baseY, cz, w, d, lotW, lotD, excludeSide = 0) {
    const rnd = World.rnd;
    if (!World.houseBins || rnd() >= 0.45) return;

    const side = excludeSide !== 0 ? -excludeSide : (rnd() < 0.5 ? 1 : -1);
    const count = rnd() < 0.55 ? 2 : 1;
    // Place near the front-side corner of the yard - clear of front door, flagstone path, stairs & road
    const maxOffX = Math.max(2.4, lotW * 0.5 - 1.45);
    const baseX = cx + side * Math.min(w * 0.5 + 0.35, maxOffX);
    const baseZ = cz + Math.min(lotD * 0.5 - 1.25, d * 0.5 + 2.4);

    for (let i = 0; i < count; i++) {
      const bx = baseX - side * (i * 0.76);
      const bz = baseZ + (rnd() - 0.5) * 0.16;
      const yaw = (rnd() - 0.5) * 0.26;
      const darkGreen = i === 0 ? rnd() < 0.55 : rnd() < 0.4;
      World.houseBins.push({ x: bx, y: baseY, z: bz, yaw, darkGreen });
      World.addCollider(bx, bz, 0.56, 0.56, 1.05);
    }
  },

  // Perimeter Wooden Picket or Privacy Board Fence with open front gate + optional Street-Art Graffiti Mural!
  fence(cx, baseY, cz, w, d, batch, opts = {}) {
    const tall = !!opts.tall; // tall privacy board fence vs cozy residential picket fence
    const h = tall ? 2.15 : 1.18;
    const woodCol = World.tint(opts.color || (tall ? 0x524034 : 0x6b5848), 0.05);
    const postCol = World.tint(opts.post || 0x3b2c22, 0.04);
    const snow = World.tint(0xf2f8fd, 0.02);
    const hw = w * 0.5, hd = d * 0.5;
    const gateW = opts.gateW || 3.4;

    const addRun = (x0, z0, x1, z1, alongX) => {
      const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      if (len < 0.8) return;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const bw = alongX ? len : 0.14, bd = alongX ? 0.14 : len;
      // Fence boards or rails
      if (tall) {
        batch('wood').box(mx, baseY + 0.05, mz, bw, h - 0.10, bd, { color: woodCol });
      } else {
        batch('wood').box(mx, baseY + 0.36, mz, bw, 0.10, bd, { color: woodCol });
        batch('wood').box(mx, baseY + h - 0.24, mz, bw, 0.10, bd, { color: woodCol });
        const pickets = Math.max(2, Math.floor(len / 0.58));
        for (let i = 0; i <= pickets; i++) {
          const t = i / pickets;
          const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
          batch('wood').box(px, baseY + 0.06, pz, alongX ? 0.14 : 0.12, h - 0.08, alongX ? 0.12 : 0.14, { color: woodCol });
        }
      }
      // Snow cap resting along top of fence
      batch('roof').box(mx, baseY + h - 0.04, mz, alongX ? len + 0.08 : 0.22, 0.12, alongX ? 0.22 : len + 0.08, { color: snow });
      // Vertical posts every ~3m
      const posts = Math.max(2, Math.round(len / 3.0));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        batch('wood').box(x0 + (x1 - x0) * t, baseY, z0 + (z1 - z0) * t, 0.22, h + 0.10, 0.22, { color: postCol });
      }
    };

    // Back (-Z), Left (-X), Right (+X), and Front (+Z) split cleanly around open gate!
    addRun(cx - hw, cz - hd, cx + hw, cz - hd, true);
    addRun(cx - hw, cz - hd, cx - hw, cz + hd, false);
    addRun(cx + hw, cz - hd, cx + hw, cz + hd, false);
    addRun(cx - hw, cz + hd, cx - gateW * 0.5, cz + hd, true);
    addRun(cx + gateW * 0.5, cz + hd, cx + hw, cz + hd, true);

    // Optional Street-Art Graffiti Mural painted on exterior of tall fence!
    if (tall && opts.mural && World.murals) {
      const mIdx = Math.floor(World.rnd() * 4);
      const mW = Math.min(w - 2.2, 6.2);
      const side = opts.muralSide || 'frontLeft';
      if (side === 'right') {
        World.murals.push({ x: cx + hw + 0.12, y: baseY + h * 0.52, z: cz, w: Math.min(d - 2.2, 6.4), h: h - 0.28, yaw: Math.PI / 2, i: mIdx });
      } else if (side === 'left') {
        World.murals.push({ x: cx - hw - 0.12, y: baseY + h * 0.52, z: cz, w: Math.min(d - 2.2, 6.4), h: h - 0.28, yaw: -Math.PI / 2, i: mIdx });
      } else {
        const leftLen = hw - gateW * 0.5;
        if (leftLen > 3.2) {
          World.murals.push({ x: cx - gateW * 0.5 - leftLen * 0.5, y: baseY + h * 0.52, z: cz + hd + 0.12, w: Math.min(leftLen - 0.6, 5.8), h: h - 0.28, yaw: 0, i: mIdx });
        } else {
          World.murals.push({ x: cx, y: baseY + h * 0.52, z: cz - hd - 0.12, w: mW, h: h - 0.28, yaw: Math.PI, i: mIdx });
        }
      }
    }

    // Solid perimeter fence colliders (leaving the front gate open so Yetis can walk inside!)
    if (opts.collide !== false) {
      World.addCollider(cx, cz - hd, w, 0.45, h);
      World.addCollider(cx - hw, cz, 0.45, d, h);
      World.addCollider(cx + hw, cz, 0.45, d, h);
      const segW = hw - gateW * 0.5;
      if (segW > 0.6) {
        World.addCollider(cx - gateW * 0.5 - segW * 0.5, cz + hd, segW, 0.45, h);
        World.addCollider(cx + gateW * 0.5 + segW * 0.5, cz + hd, segW, 0.45, h);
      }
    }
  },

  // 6. FENCED PLAIN SNOW FIELD - Open breathing lot with frozen ice patches, frosted shrubs & Street-Art Murals!
  fencedField(cx, cz, w, d, batch) {
    const rnd = World.rnd;
    const baseY = World.CURB;
    const snow = World.tint(0xe8f2fa, 0.02);
    const ice = World.tint(0x9bd3f2, 0.04);
    const pine = World.tint(0x284b3e, 0.06);
    const wood = World.tint(0x5c4636);

    // Open snow field floor + glazed frozen puddles
    batch('roof').box(cx, baseY, cz, w - 0.6, 0.10, d - 0.6, { color: snow });
    batch('lobby').box(cx - w * 0.16, baseY + 0.10, cz + d * 0.12, w * 0.34, 0.04, d * 0.28, { color: ice });
    batch('lobby').box(cx + w * 0.18, baseY + 0.10, cz - d * 0.16, w * 0.24, 0.04, d * 0.22, { color: ice });

    // Frosted snow mounds & winter bushes scattered naturally across the open field
    for (let i = 0; i < 6; i++) {
      const sx = cx + (rnd() - 0.5) * (w - 4.5);
      const sz = cz + (rnd() - 0.5) * (d - 4.5);
      const r = 0.6 + rnd() * 0.7;
      if (i < 3) {
        batch('roof').box(sx, baseY + 0.08, sz, r * 2.2, r * 0.55, r * 1.9, { color: snow });
      } else {
        batch('wood').box(sx, baseY + 0.08, sz, r * 1.2, r * 0.9, r * 1.2, { color: pine });
        batch('roof').box(sx, baseY + 0.08 + r * 0.85, sz, r * 1.0, r * 0.28, r * 1.0, { color: snow });
        World.addCollider(sx, sz, r * 1.25, r * 1.25, r * 1.15);
      }
    }
    // Snow-dusted wooden crates in one corner (with solid colliders so Yetis never phase through!)
    const bx = cx - w * 0.28, bz = cz - d * 0.26;
    batch('wood').box(bx, baseY + 0.10, bz, 1.3, 1.05, 1.3, { color: wood });
    batch('roof').box(bx, baseY + 1.15, bz, 1.34, 0.14, 1.34, { color: snow });
    World.addCollider(bx, bz, 1.4, 1.4, 1.3);
    batch('wood').box(bx + 1.45, baseY + 0.10, bz + 0.2, 0.95, 0.85, 0.95, { color: World.tint(0x6b4c35) });
    World.addCollider(bx + 1.45, bz + 0.2, 1.05, 1.05, 1.0);
    if (World.pines) {
      World.pines.push({ x: cx + w * 0.28, z: cz - d * 0.26, s: 0.95 + rnd() * 0.35 });
    }

    // Tall wooden board perimeter fence with open front entrance + vibrant Street-Art Graffiti Murals!
    this.fence(cx, baseY, cz, w - 0.8, d - 0.8, batch, { tall: true, gateW: 4.4, mural: true, muralSide: 'frontLeft' });
    // Second street-art mural on side fence for 360° street character!
    if (World.murals) {
      World.murals.push({
        x: cx + (w - 0.8) * 0.5 + 0.12,
        y: baseY + 1.12,
        z: cz,
        w: Math.min(d - 3.6, 6.4),
        h: 1.85,
        yaw: Math.PI / 2,
        i: Math.floor(rnd() * 4)
      });
    }
    World.lots.push({ cx, cz, w, d, h: 2.4, style: 'field' });
  },

  // 1. BUNGALOW - 1-Story Alpine Cottage with porch, icy garden, optional picket fence & dormer!
  bungalow(cx, cz, lotW, lotD, batch) {
    const rnd = World.rnd;
    const baseY = World.CURB;
    const hasFence = rnd() < 0.72;
    const hasGarden = rnd() < 0.82;
    const hasDormer = rnd() < 0.55;
    // Keep building strictly inside its lot with generous yard breathing room!
    const w = World.snap(Math.min(lotW - 4.8, 10.5 + rnd() * 3.8), 1.75);
    const d = World.snap(Math.min(lotD - 6.8, 8.75 + rnd() * 3.2), 1.75);
    const h = 4.1 + rnd() * 0.5;
    const wallCol = World.tint(U.pick(this.PAL_WALL));
    const timber = World.tint(U.pick(this.PAL_TIMBER));
    const stone = World.tint(U.pick(this.PAL_STONE));
    const snow = World.tint(0xf2f8fd, 0.02);
    const bcz = cz - 1.4; // pull house slightly back so front porch + icy garden fit comfortably inside lot!
    const frontZ = bcz + d * 0.5;

    batch('trim').box(cx, baseY, bcz, w + 0.36, 0.65, d + 0.36, { color: stone });
    batch('plaster').box(cx, baseY + 0.65, bcz, w, h - 0.65, d, { color: wallCol });

    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      batch('wood').box(cx + sx * (w * 0.5 + 0.04), baseY + 0.62, bcz + sz * (d * 0.5 + 0.04), 0.34, h - 0.62, 0.34, { color: timber });
    }

    // Covered Front Porch (+Z) with steps, railings & snow roof
    const porchW = w * 0.78, porchD = 2.4, pz = frontZ + porchD * 0.5;
    const porchFrontZ = frontZ + porchD;
    batch('wood').box(cx, baseY, pz, porchW, 0.55, porchD, { color: timber });
    batch('wood').box(cx, baseY, porchFrontZ + 0.30, 2.3, 0.34, 0.60, { color: timber });
    batch('trim').box(cx, baseY, porchFrontZ + 0.72, 2.5, 0.18, 0.38, { color: stone });
    for (const px of [-0.46, -0.16, 0.16, 0.46]) {
      batch('wood').box(cx + porchW * px, baseY + 0.55, porchFrontZ - 0.18, 0.22, 2.95, 0.22, { color: timber });
    }
    [-1, 1].forEach((side) => {
      const rx = cx + side * (porchW * 0.31), rw = porchW * 0.28;
      batch('wood').box(rx, baseY + 1.40, porchFrontZ - 0.18, rw, 0.10, 0.12, { color: timber });
      batch('roof').box(rx, baseY + 1.50, porchFrontZ - 0.18, rw, 0.06, 0.12, { color: snow });
      for (let b = -2; b <= 2; b++) {
        batch('wood').box(rx + b * (rw * 0.2), baseY + 0.55, porchFrontZ - 0.18, 0.07, 0.85, 0.07, { color: timber });
      }
      batch('wood').box(cx + side * (porchW * 0.46), baseY + 1.40, pz, 0.12, 0.10, porchD - 0.3, { color: timber });
    });
    batch('wood').box(cx, baseY + 3.5, pz, porchW + 0.42, 0.24, porchD + 0.34, { color: timber });
    batch('roof').box(cx, baseY + 3.74, pz, porchW + 0.52, 0.28, porchD + 0.42, { color: snow });

    // Framed Oak Front Door + warm lanterns
    batch('wood').box(cx, baseY + 0.55, frontZ + 0.06, 1.52, 2.62, 0.14, { color: timber });
    batch('wood').box(cx, baseY + 0.62, frontZ + 0.11, 1.28, 2.46, 0.08, { color: World.tint(0x6b4423) });
    batch('lobby').box(cx, baseY + 1.98, frontZ + 0.15, 0.82, 0.78, 0.04, { color: World.tint(0x6c93b5) });
    batch('metal').box(cx + 0.46, baseY + 1.52, frontZ + 0.17, 0.07, 0.22, 0.06, { color: World.tint(0xd4a359) });
    for (const sx of [-1, 1]) {
      batch('metal').box(cx + sx * 1.04, baseY + 2.50, frontZ + 0.12, 0.18, 0.32, 0.18, { color: World.tint(0x1e293b) });
      batch('plaster').box(cx + sx * 1.04, baseY + 2.55, frontZ + 0.16, 0.12, 0.20, 0.12, { color: World.tint(0xfde68a) });
    }

    // Shuttered 3D windows
    for (const sx of [-1, 1]) {
      this.window3D(cx + sx * (w * 0.32), baseY + 1.50, frontZ, 1.70, 1.40, batch, timber, snow, 'z', 1, true);
      this.window3D(cx + sx * (w * 0.5), baseY + 1.50, bcz, 1.90, 1.40, batch, timber, snow, 'x', sx, false);
    }

    this.gableRoof(cx, baseY + h, bcz, w, d, 3.3 + rnd() * 1.2, batch, rnd() < 0.7, hasDormer);

    // Sculpted snow-dusted front yard garden, optional wheeled trash bins & perimeter picket fence
    if (hasGarden) this.icyGarden(cx, baseY, bcz + porchD * 0.85, w, d, batch, false);
    this.residentialTrashBins(cx, baseY, cz, w, d + porchD, lotW, lotD, 0);
    if (hasFence) {
      this.fence(cx, baseY, cz, Math.min(lotW - 1.2, w + 4.4), Math.min(lotD - 1.2, d + 6.0), batch, {
        tall: rnd() < 0.28,
        gateW: 3.4,
        mural: rnd() < 0.35
      });
    }

    World.addCollider(cx, bcz + 0.7, w + 0.6, d + porchD + 0.3, h + 4);
    World.lots.push({ cx, cz, w, d: d + porchD, h: h + 4, style: 'bungalow' });
  },

  // 2. STOREY BUILDING - 2-3 Story Nordic Townhouse with outside side stairs, icy garden & fence!
  storey(cx, cz, lotW, lotD, batch) {
    const rnd = World.rnd;
    const baseY = World.CURB;
    const hasStairs = rnd() < 0.62;
    const hasFence = rnd() < 0.58;
    const hasGarden = rnd() < 0.75;
    const hasDormer = rnd() < 0.45;
    const stairSide = rnd() < 0.5 ? 1 : -1;
    const w = World.snap(Math.min(lotW - (hasStairs ? 5.8 : 4.2), 12.25 + rnd() * 3.8), 1.75);
    const d = World.snap(Math.min(lotD - 5.4, 10.5 + rnd() * 3.2), 1.75);
    const floors = 2 + Math.floor(rnd() * 2); // 2 or 3 stories
    const groundH = 3.9;
    const upperH = (floors - 1) * 3.5;
    const totalH = groundH + upperH;
    const wallCol = World.tint(U.pick(this.PAL_WALL));
    const timber = World.tint(U.pick(this.PAL_TIMBER));
    const stone = World.tint(U.pick(this.PAL_STONE));
    const darkStone = World.tint(0x475569, 0.04);
    const snow = World.tint(0xf2f8fd, 0.02);
    const bcx = hasStairs ? cx - stairSide * 0.85 : cx;
    const bcz = cz - 0.9;
    const frontZ = bcz + d * 0.5;

    batch('trim').box(bcx, baseY, bcz, w + 0.24, groundH, d + 0.24, { color: stone });
    batch('trim').box(bcx, baseY, bcz, w + 0.42, 0.52, d + 0.42, { color: darkStone });
    batch('apartment').box(bcx, baseY + groundH, bcz, w, upperH, d, { uv: 14, top: false, color: wallCol });

    // Street-level Townhouse Entrance + ground-floor 3D windows
    const gFrontZ = frontZ + 0.12;
    batch('trim').box(bcx, baseY, gFrontZ + 0.42, 2.7, 0.26, 0.84, { color: darkStone });
    batch('trim').box(bcx, baseY + 0.26, gFrontZ + 0.08, 2.30, 3.0, 0.18, { color: darkStone });
    batch('wood').box(bcx, baseY + 0.26, gFrontZ + 0.15, 1.68, 2.60, 0.10, { color: timber });
    batch('lobby').box(bcx, baseY + 2.92, gFrontZ + 0.16, 1.68, 0.28, 0.08, { color: World.tint(0xfde68a) });
    batch('metal').box(bcx + 0.52, baseY + 1.42, gFrontZ + 0.21, 0.07, 0.34, 0.06, { color: World.tint(0xd4a359) });
    for (const sx of [-1, 1]) {
      this.window3D(bcx + sx * (w * 0.31), baseY + 1.22, gFrontZ, 2.0, 1.60, batch, timber, snow, 'z', 1, false);
      if (!hasStairs || sx !== stairSide) {
        this.window3D(bcx + sx * (w * 0.5 + 0.12), baseY + 1.22, bcz, 2.2, 1.60, batch, timber, snow, 'x', sx, false);
      }
    }

    batch('wood').box(bcx, baseY + groundH - 0.16, bcz, w + 0.78, 0.30, d + 0.78, { color: timber });
    batch('roof').box(bcx, baseY + groundH + 0.14, bcz, w + 0.84, 0.16, d + 0.84, { color: snow });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      batch('wood').box(bcx + sx * (w * 0.5 + 0.08), baseY, bcz + sz * (d * 0.5 + 0.08), 0.42, totalH, 0.42, { color: timber });
    }

    // 2nd-floor balcony
    const bw = w * 0.56, bd = 1.55, by = baseY + groundH + 0.14, bz = frontZ + bd * 0.5;
    batch('wood').box(bcx, by, bz, bw, 0.22, bd, { color: timber });
    batch('wood').box(bcx, by + 1.02, frontZ + bd - 0.08, bw, 0.10, 0.12, { color: timber });
    batch('roof').box(bcx, by + 1.12, frontZ + bd - 0.08, bw + 0.06, 0.08, 0.14, { color: snow });
    for (const sx of [-1, 1]) {
      batch('wood').box(bcx + sx * (bw * 0.48), by + 1.02, bz, 0.12, 0.10, bd, { color: timber });
      batch('wood').box(bcx + sx * (bw * 0.40), by - 0.36, frontZ + 0.40, 0.22, 0.38, 0.80, { color: timber });
    }
    for (let i = -4; i <= 4; i++) {
      batch('wood').box(bcx + (i / 4) * (bw * 0.46), by + 0.22, frontZ + bd - 0.08, 0.08, 0.80, 0.08, { color: timber });
    }

    // Exterior side staircase leading up to the 2nd floor!
    if (hasStairs) this.outsideStairs(bcx, baseY, bcz, w, d, groundH + 0.14, batch, stairSide, timber);

    this.gableRoof(bcx, baseY + totalH, bcz, w, d, 3.6 + rnd() * 1.5, batch, rnd() < 0.65, hasDormer);

    if (hasGarden) this.icyGarden(bcx, baseY, bcz + 0.2, w, d, batch, false);
    this.residentialTrashBins(bcx, baseY, cz, w, d, lotW, lotD, hasStairs ? stairSide : 0);
    if (hasFence) {
      this.fence(cx, baseY, cz, Math.min(lotW - 1.2, w + (hasStairs ? 4.8 : 3.8)), Math.min(lotD - 1.2, d + 4.8), batch, {
        tall: rnd() < 0.38,
        gateW: 3.6,
        mural: rnd() < 0.45
      });
    }

    // Keep collider strictly on building walls so the outside staircase stays 100% open & walkable!
    World.addCollider(bcx, bcz, w + 0.45, d + 0.85, totalH + 4);
    World.lots.push({ cx: bcx, cz: bcz, w, d, h: totalH + 4, style: 'storey' });
  },

  // Shared 3D Frost City Storefront - ZERO Z-fighting! Clean stepped depths & angled striped awning!
  shopfront(cx, baseY, cz, w, h, d, batch, awnCol, timber, snow, wallCol, stripes = 7) {
    const stone = World.tint(U.pick(this.PAL_STONE), 0.04);
    const glassCol = World.tint(0x6e9bc0, 0.05);
    const warmBacking = World.tint(0xebd8b7, 0.04);
    const brass = World.tint(0xd4a359, 0.03);
    const frontZ = cz + d * 0.5;
    const doorW = 2.5, doorH = 2.85;

    batch('plaster').box(cx, baseY, cz, w, h, d, { color: wallCol, top: false });
    batch('trim').box(cx, baseY, cz - d * 0.5 - 0.05, w + 0.24, 0.88, 0.12, { color: stone });
    for (const sx of [-1, 1]) {
      batch('trim').box(cx + sx * (w * 0.5 + 0.05), baseY, cz, 0.12, 0.88, d + 0.10, { color: stone });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      batch('wood').box(cx + sx * (w * 0.5 + 0.08), baseY, cz + sz * (d * 0.5 + 0.08), 0.52, h, 0.52, { color: timber });
    }
    for (const sx of [-1, 1]) {
      batch('wood').box(cx + sx * (doorW * 0.5 + 0.15), baseY, frontZ + 0.12, 0.30, h - 0.45, 0.28, { color: timber });
    }

    batch('trim').box(cx, baseY, frontZ + 0.46, doorW + 0.72, 0.20, 0.92, { color: stone });
    batch('wood').box(cx, baseY + 0.20, frontZ + 0.07, doorW, doorH, 0.14, { color: timber });
    for (const sx of [-0.54, 0.54]) {
      batch('lobby').box(cx + sx, baseY + 0.92, frontZ + 0.15, 0.88, 1.85, 0.04, { color: glassCol });
      batch('metal').box(cx + sx * 0.22, baseY + 1.38, frontZ + 0.20, 0.07, 0.52, 0.06, { color: brass });
    }
    batch('wood').box(cx, baseY + 0.20 + doorH, frontZ + 0.11, doorW + 0.36, 0.16, 0.24, { color: timber });
    batch('plaster').box(cx, baseY + 0.36 + doorH, frontZ + 0.08, doorW - 0.12, 0.58, 0.08, { color: warmBacking });

    const sideSpan = Math.max(1.8, (w - doorW - 1.9) * 0.5);
    const winOffX = doorW * 0.5 + 0.32 + sideSpan * 0.5;
    for (const sx of [-1, 1]) {
      const wx = cx + sx * winOffX;
      batch('trim').box(wx, baseY, frontZ + 0.08, sideSpan, 0.92, 0.16, { color: stone });
      batch('wood').box(wx, baseY + 0.92, frontZ + 0.16, sideSpan + 0.22, 0.14, 0.32, { color: timber });
      batch('roof').box(wx, baseY + 1.06, frontZ + 0.22, sideSpan + 0.18, 0.08, 0.18, { color: snow });
      batch('lobby').box(wx, baseY + 1.06, frontZ + 0.06, sideSpan - 0.16, 2.38, 0.06, { color: glassCol });
      batch('wood').box(wx, baseY + 1.06, frontZ + 0.12, 0.13, 2.38, 0.10, { color: timber });
      batch('wood').box(wx, baseY + 2.86, frontZ + 0.12, sideSpan - 0.12, 0.11, 0.10, { color: timber });
      batch('wood').box(wx, baseY + 3.44, frontZ + 0.12, sideSpan + 0.18, 0.16, 0.24, { color: timber });
    }

    const sideWinW = Math.min(d * 0.52, 4.8);
    for (const sx of [-1, 1]) {
      this.window3D(cx + sx * (w * 0.5), baseY + 1.06, cz, sideWinW, 2.20, batch, timber, snow, 'x', sx, false);
    }

    const awnD = 1.90, awnTopY = baseY + h - 0.52, awnLowY = baseY + h - 1.18, awnW = w - 0.36;
    const sw = awnW / stripes;
    const tb = batch('trim'), rb = batch('roof');
    const alen = Math.hypot(awnD, awnTopY - awnLowY);
    const any = awnD / alen, anz = (awnTopY - awnLowY) / alen;
    for (let i = 0; i < stripes; i++) {
      const x0 = cx - awnW * 0.5 + i * sw;
      const col = awnCol;
      tb.quad([x0, awnLowY, frontZ + awnD], [sw, 0, 0], [0, awnTopY - awnLowY, -awnD], [0, any, anz], [0, 0], 1, 1, col);
      tb.box(x0 + sw * 0.5, awnLowY - 0.28, frontZ + awnD - 0.05, sw - 0.01, 0.28, 0.10, { color: col });
    }
    rb.quad([cx - awnW * 0.5, awnLowY + 0.05, frontZ + awnD * 0.88], [awnW, 0, 0], [0, (awnTopY - awnLowY) * 0.88, -awnD * 0.88], [0, any, anz], [0, 0], 1, 1, snow);
    for (const sx of [-1, 1]) {
      batch('metal').box(cx + sx * (awnW * 0.46), awnLowY - 0.04, frontZ + awnD * 0.5, 0.10, 0.10, awnD, { color: World.tint(0x1e293b) });
    }
    batch('wood').box(cx, baseY + h - 0.46, frontZ + 0.12, w * 0.56, 0.54, 0.22, { color: timber });
    batch('trim').box(cx, baseY + h - 0.40, frontZ + 0.23, w * 0.52, 0.42, 0.06, { color: awnCol });
  },

  // 3. STOREY WITH SHOPS AT LOWER FRONT - Mixed-use 3-5 story building with outside stairs / water tower / roof variants!
  storeyShop(cx, cz, lotW, lotD, batch) {
    const rnd = World.rnd;
    const hasStairs = rnd() < 0.48;
    const flatRoof = rnd() < 0.45;
    const hasWaterTower = flatRoof && rnd() < 0.65;
    const stairSide = rnd() < 0.5 ? 1 : -1;
    const w = World.snap(Math.min(lotW - (hasStairs ? 5.2 : 3.2), 14 + rnd() * 6), 1.75);
    const d = World.snap(Math.min(lotD - 4.2, 12.25 + rnd() * 4), 1.75);
    const floors = 3 + Math.floor(rnd() * 3); // 3 to 5 stories total
    const baseY = World.CURB;
    const shopH = 4.8;
    const upperH = (floors - 1) * 3.5;
    const totalH = shopH + upperH;
    const wallCol = World.tint(U.pick(this.PAL_WALL));
    const awnCol = World.tint(U.pick(this.PAL_AWNING));
    const timber = World.tint(U.pick(this.PAL_TIMBER));
    const snow = World.tint(0xf2f8fd, 0.02);
    const bcx = hasStairs ? cx - stairSide * 0.75 : cx;

    this.shopfront(bcx, baseY, cz, w, shopH, d, batch, awnCol, timber, snow, World.tint(0xe6eff6), rnd() < 0.5 ? 7 : 9);

    batch('trim').box(bcx, baseY + shopH - 0.02, cz, w + 0.68, 0.26, d + 0.68, { color: World.tint(0x475569) });
    batch('roof').box(bcx, baseY + shopH + 0.24, cz, w + 0.72, 0.12, d + 0.72, { color: snow });

    batch('apartment').box(bcx, baseY + shopH + 0.26, cz, w, upperH, d, { uv: 14, top: false, color: wallCol });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      batch('wood').box(bcx + sx * (w * 0.5 + 0.07), baseY + shopH + 0.24, cz + sz * (d * 0.5 + 0.07), 0.46, upperH, 0.46, { color: timber });
    }

    if (hasStairs) this.outsideStairs(bcx, baseY, cz, w, d, shopH + 0.24, batch, stairSide, timber);

    const roofY = baseY + totalH + 0.26;
    if (flatRoof) {
      batch('trim').box(bcx, roofY, cz, w + 0.62, 0.92, d + 0.62, { color: World.tint(0x475569) });
      batch('roof').box(bcx, roofY + 0.92, cz, w + 0.70, 0.30, d + 0.70, { color: snow });
      if (hasWaterTower) this.waterTower(bcx - w * 0.24, roofY + 1.22, cz - d * 0.18, batch);
      else batch('metal').box(bcx + w * 0.20, roofY + 1.22, cz - d * 0.14, 2.8, 1.3, 2.2, { color: World.tint(0x64748b) });
    } else {
      this.gableRoof(bcx, roofY, cz, w, d, 3.8 + rnd() * 1.8, batch, true, rnd() < 0.4);
    }

    // Keep collider strictly on building walls so the outside staircase stays 100% open & walkable!
    World.addCollider(bcx, cz, w + 0.55, d + 1.1, totalH + 4);
    World.lots.push({ cx: bcx, cz, w, d, h: totalH + 4, style: 'storeyShop' });
  },

  // 4. HIGHRISE - Stepped Arctic Glass & Steel Skyscraper with granite portal lobby, cornice ledges & spire/water tower!
  highrise(cx, cz, lotW, lotD, batch) {
    const rnd = World.rnd;
    const w = World.snap(Math.min(lotW - 4.0, lotW * 0.84), 1.75);
    const d = World.snap(Math.min(lotD - 4.0, lotD * 0.84), 1.75);
    const floors = 11 + Math.floor(rnd() * 17), h = floors * 3.5;
    const baseY = World.CURB;
    const lobbyH = 6.6;
    const col = World.tint(U.pick([0xb8d4e8, 0xc8dce8, 0xa8c8dc, 0xd4e2ec, 0xbfd6d2]));
    const granite = World.tint(U.pick([0x3b4858, 0x2f3b49, 0x485666]));
    const lightStone = World.tint(0x64748b);
    const snow = World.tint(0xf2f8fd, 0.02);

    const pw = w + 2.2, pd = d + 2.2, pfz = cz + pd * 0.5;
    batch('lobby').box(cx, baseY, cz, pw - 0.8, lobbyH, pd - 0.8, { color: World.tint(0x6c99bc) });
    for (const sx of [-1, -0.34, 0.34, 1]) for (const sz of [-1, 1]) {
      batch('trim').box(cx + sx * (pw * 0.48), baseY, cz + sz * (pd * 0.48), 0.92, lobbyH, 0.92, { color: granite });
    }
    for (const sx of [-1, 1]) for (const sz of [-0.34, 0.34]) {
      batch('trim').box(cx + sx * (pw * 0.48), baseY, cz + sz * (pd * 0.48), 0.92, lobbyH, 0.92, { color: granite });
    }
    batch('trim').box(cx, baseY, pfz + 0.55, 6.2, 0.24, 1.3, { color: lightStone });
    batch('plaster').box(cx, baseY + 0.24, pfz - 0.26, 4.4, 3.6, 0.14, { color: World.tint(0xfde68a) });
    batch('metal').box(cx, baseY + 0.24, pfz - 0.08, 0.16, 3.5, 0.16, { color: World.tint(0xd4a359) });
    batch('trim').box(cx, baseY + 4.1, pfz + 1.45, 7.2, 0.36, 2.9, { color: granite, bottom: true });
    batch('roof').box(cx, baseY + 4.46, pfz + 1.45, 7.3, 0.24, 3.0, { color: snow });
    Dressing.podium(cx, cz, pw, pd, baseY, batch, Math.abs(Math.round(cx + cz * 3)));
    batch('trim').box(cx, baseY + lobbyH, cz, pw + 0.65, 0.56, pd + 0.65, { color: granite });
    batch('roof').box(cx, baseY + lobbyH + 0.56, cz, pw + 0.72, 0.28, pd + 0.72, { color: snow });

    let y = baseY + lobbyH + 0.84, cw = w, cd = d, left = h;
    const tiers = h > 60 ? 3 : 2;
    for (let tierIdx = 0; tierIdx < tiers; tierIdx++) {
      const th = tierIdx === tiers - 1 ? left : left * (0.55 + rnd() * 0.14);
      Coast.skyline(cx, cz, cw, cd, y, th, batch, true);
      batch('glass').box(cx, y, cz, cw, th, cd, { uv: 14, top: false, vOffset: -y / 14, color: col });
      batch('trim').box(cx, y + th, cz, cw + 0.75, 0.65, cd + 0.75, { color: granite });
      batch('roof').box(cx, y + th + 0.65, cz, cw + 0.82, 0.34, cd + 0.82, { color: snow });
      y += th + 0.99; left -= th;
      cw = World.snap(cw * 0.78, 1.75); cd = World.snap(cd * 0.78, 1.75);
    }
    batch('metal').box(cx + cw * 0.14, y, cz - cd * 0.1, cw * 0.38, 2.5, cd * 0.34, { color: granite });
    batch('roof').box(cx + cw * 0.14, y + 2.5, cz - cd * 0.1, cw * 0.40, 0.25, cd * 0.36, { color: snow });
    if (rnd() < 0.45) {
      this.waterTower(cx - cw * 0.22, y, cz + cd * 0.14, batch);
    }
    batch('metal').box(cx, y, cz, 0.45, 13.5, 0.45, { color: World.tint(0x94a3b8) });
    World.anim.push({ type: 'beacon', x: cx, y: y + 13.9, z: cz });

    World.addCollider(cx, cz, pw, pd, y);
    World.lots.push({ cx, cz, w: pw, d: pd, h: y, style: 'highrise' });
  },

  // 5. STANDALONE SHOP - 1-Story Corner Store with slanted striped awning, icy side garden or fenced yard w/ mural!
  shop(cx, cz, lotW, lotD, batch) {
    const rnd = World.rnd;
    const baseY = World.CURB;
    const pitched = rnd() < 0.38;
    const hasSideGarden = rnd() < 0.55;
    const w = World.snap(Math.min(lotW - 4.6, 10.5 + rnd() * 3.5), 1.75);
    const d = World.snap(Math.min(lotD - 5.0, 8.75 + rnd() * 3.2), 1.75);
    const h = 4.6;
    const awnCol = World.tint(U.pick(this.PAL_AWNING));
    const timber = World.tint(U.pick(this.PAL_TIMBER));
    const snow = World.tint(0xf2f8fd, 0.02);
    const bcz = cz - 0.8;

    this.shopfront(cx, baseY, bcz, w, h, d, batch, awnCol, timber, snow, World.tint(U.pick(this.PAL_WALL)), rnd() < 0.5 ? 7 : 5);

    if (pitched) {
      this.gableRoof(cx, baseY + h, bcz, w, d, 3.0 + rnd() * 0.9, batch, true, false);
    } else {
      batch('wood').box(cx, baseY + h, bcz, w + 0.56, 0.28, d + 0.56, { color: timber });
      batch('trim').box(cx, baseY + h + 0.28, bcz, w + 0.34, 0.92, d + 0.34, { color: awnCol });
      batch('trim').box(cx, baseY + h + 1.20, bcz + d * 0.5 - 0.12, w * 0.48, 0.52, 0.56, { color: awnCol });
      batch('roof').box(cx, baseY + h + 1.72, bcz + d * 0.5 - 0.12, w * 0.52, 0.20, 0.64, { color: snow });
      batch('roof').box(cx, baseY + h + 1.20, bcz, w + 0.58, 0.34, d + 0.58, { color: snow });
      batch('metal').box(cx - w * 0.18, baseY + h + 1.54, bcz - d * 0.12, 2.4, 1.1, 1.8, { color: World.tint(0x64748b) });
      batch('roof').box(cx - w * 0.18, baseY + h + 2.64, bcz - d * 0.12, 2.5, 0.18, 1.9, { color: snow });
      batch('metal').box(cx + w * 0.24, baseY + h + 1.54, bcz - d * 0.20, 0.65, 1.35, 0.65, { color: World.tint(0x475569) });
    }

    // Sculpted side planter bed (off to one side so the shop door stays clear) or fenced back yard w/ mural
    if (hasSideGarden) {
      const sideSign = rnd() < 0.5 ? 1 : -1;
      this.icyGarden(cx + sideSign * (w * 0.28), baseY, bcz + d * 0.5 + 1.95, Math.min(w * 0.36, 3.4), 1.45, batch, true);
    } else if (rnd() < 0.6) {
      this.fence(cx, baseY, cz, Math.min(lotW - 1.2, w + 4.0), Math.min(lotD - 1.2, d + 4.2), batch, {
        tall: true, gateW: w * 0.85, mural: true, muralSide: 'right'
      });
    }

    World.addCollider(cx, bcz + 0.4, w + 0.8, d + 1.4, h + 2);
    World.lots.push({ cx, cz: bcz, w, d, h: h + 2, style: 'shop' });
  }
};
