// Frost City procedural world generator: terrain, street grid, zoning, harbor shore, mountains & instanced props.
const World = (() => {
  const FLAT_BATCH_KEYS = new Set([
    'road', 'isect', 'ground', 'sand', 'grass',
    'beaconIce', 'beaconSky', 'beaconViolet', 'beaconFrost', 'sidewalk', 'homeFine'
  ]);

  const LODGE_PALETTE = [0xcbe4f5, 0xdcebf7, 0xb8d4e8, 0xe2eef8, 0xa8c8e2, 0xd2dce8, 0xc4ddf0];
  const WATCH_CABIN_HUES = [0x334155, 0x1e3a5f, 0x475569, 0x2c4257];

  // Reserved Frost City landmark blocks leave one quadrant open for enterable interiors built in shops.js.
  const RESERVED_QUADRANTS = {
    '4,2': ['bungalow', 'storey', 'garage', null],
    '5,2': ['bungalow', 'bungalow', 'shop', 'showroom'],
    '5,4': ['bungalow', 'storey', 'shop', 'pitch'],
    '6,4': ['bungalow', 'storey', 'bungalow', null],
    '3,2': ['bungalow', 'storey', null, 'bungalow'],
    '2,4': ['storeyShop', 'storey', 'shop', null],
    '5,3': ['storey', 'bungalow', null, 'storeyShop'],
    '4,5': ['storeyShop', 'storey', null, 'bungalow'],
    '2,2': ['bungalow', 'shop', 'storey', null],
    '3,5': ['bungalow', 'storey', 'shop', null]
  };

  const HOMES = {
    bungalow: (...at) => Houses.cottage(...at),
    storey: (...at) => Houses.house(...at),
    storeyShop: (...at) => Houses.flats(...at),
    shop: (...at) => Buildings.shop(...at),
    garage: (...at) => Houses.garageRow(...at),
    showroom: (...at) => Houses.showroom(...at),
    pitch: (...at) => Houses.pitch(...at)
  };

  function populateResidentialBlock(world, cx, cz, gx, gz, innerSpan, batch) {
    const qOff = 13.5;
    const lotDim = 21.5;
    const preset = RESERVED_QUADRANTS[`${gx},${gz}`];

    if (preset) {
      const slots = [
        [cx - qOff, cz - qOff],
        [cx + qOff, cz - qOff],
        [cx - qOff, cz + qOff],
        [cx + qOff, cz + qOff]
      ];
      for (let i = 0; i < 4; i++) {
        const kind = preset[i];
        if (kind) HOMES[kind](slots[i][0], slots[i][1], lotDim, lotDim, batch);
      }
      return;
    }

    const pattern = (gx * 3 + gz * 5) % 5;
    if (pattern === 0) {
      Houses.cottage(cx - qOff, cz - qOff, lotDim, lotDim, batch);
      Houses.cottage(cx + qOff, cz - qOff, lotDim, lotDim, batch);
      Buildings.shop(cx - qOff, cz + qOff, lotDim, lotDim, batch);
      Buildings.fencedField(cx + qOff, cz + qOff, lotDim, lotDim, batch);
    } else if (pattern === 1) {
      Houses.flats(cx, cz - 13.0, innerSpan - 8, 21.0, batch);
      Houses.house(cx, cz + 13.0, innerSpan - 10, 21.0, batch);
      world.pines.push({ x: cx - 18, z: cz, s: 1.0 + world.rnd() * 0.3 });
      world.pines.push({ x: cx + 18, z: cz, s: 0.9 + world.rnd() * 0.3 });
    } else if (pattern === 2) {
      Houses.house(cx - qOff, cz - qOff, lotDim, lotDim, batch);
      Houses.cottage(cx + qOff, cz - qOff, lotDim, lotDim, batch);
      Buildings.shop(cx - qOff, cz + qOff, lotDim, lotDim, batch);
      Buildings.icyGarden(cx + qOff, world.CURB, cz + qOff, 11, 11, batch, true);
      world.pines.push({ x: cx + qOff - 5, z: cz + qOff - 5, s: 1.05 + world.rnd() * 0.3 });
      world.pines.push({ x: cx + qOff + 5, z: cz + qOff + 4, s: 0.9 + world.rnd() * 0.25 });
    } else if (pattern === 3) {
      Houses.flats(cx, cz - 13.0, innerSpan - 8, 21.0, batch);
      Buildings.fencedField(cx - qOff, cz + qOff, lotDim, lotDim, batch);
      Houses.cottage(cx + qOff, cz + qOff, lotDim, lotDim, batch);
    } else {
      Houses.cottage(cx - qOff, cz - qOff, lotDim, lotDim, batch);
      Houses.house(cx + qOff, cz - qOff, lotDim, lotDim, batch);
      Houses.house(cx - qOff, cz + qOff, lotDim, lotDim, batch);
      Houses.cottage(cx + qOff, cz + qOff, lotDim, lotDim, batch);
    }
  }

  function buildPineFoliageGeometry() {
    const foliageColor = U.C(0x1b4338);
    const frostColor = U.C(0xedf6fc);
    const canopyLayers = [
      { elev: 3.1, rad: 2.35, height: 2.6 },
      { elev: 4.8, rad: 1.90, height: 2.3 },
      { elev: 6.3, rad: 1.42, height: 2.0 },
      { elev: 7.6, rad: 0.90, height: 1.7 }
    ];

    const cones = [];
    const appendCone = (elev, rad, height, tint) => {
      const cone = new THREE.ConeGeometry(rad, height, 8, 1);
      cone.translate(0, elev, 0);
      const flat = cone.index ? cone.toNonIndexed() : cone;
      const vertCount = flat.attributes.position.count;
      const colArr = new Float32Array(vertCount * 3);
      for (let v = 0; v < vertCount; v++) {
        colArr[v * 3] = tint.r;
        colArr[v * 3 + 1] = tint.g;
        colArr[v * 3 + 2] = tint.b;
      }
      flat.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
      cones.push(flat);
    };

    for (const layer of canopyLayers) {
      appendCone(layer.elev, layer.rad, layer.height, foliageColor);
      appendCone(layer.elev + layer.height * 0.24, layer.rad * 0.62, layer.height * 0.56, frostColor);
    }

    const positions = [];
    const normals = [];
    const colors = [];
    for (const meshGeo of cones) {
      const pAttr = meshGeo.attributes.position;
      const nAttr = meshGeo.attributes.normal;
      const cAttr = meshGeo.attributes.color;
      for (let i = 0; i < pAttr.count; i++) {
        positions.push(pAttr.getX(i), pAttr.getY(i), pAttr.getZ(i));
        normals.push(nAttr.getX(i), nAttr.getY(i), nAttr.getZ(i));
        colors.push(cAttr.getX(i), cAttr.getY(i), cAttr.getZ(i));
      }
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return merged;
  }

  // Multi-tier sculpted evergreen holly/pine garden shrub geometry with snow caps (no cubes)
  function buildGardenShrubGeometry() {
    const deepPine = U.C(0x1b4d3a);
    const midPine = U.C(0x246048);
    const snowCol = U.C(0xf0f8fd);
    const tiers = [
      { y: 0.24, r: 0.44, h: 0.48, c: deepPine },
      { y: 0.50, r: 0.34, h: 0.42, c: midPine },
      { y: 0.72, r: 0.22, h: 0.34, c: deepPine }
    ];
    const parts = [];
    const pushCone = (y, r, h, tint, segs = 7) => {
      const geo = new THREE.ConeGeometry(r, h, segs, 1);
      geo.translate(0, y, 0);
      const flat = geo.index ? geo.toNonIndexed() : geo;
      const count = flat.attributes.position.count;
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = tint.r;
        cols[i * 3 + 1] = tint.g;
        cols[i * 3 + 2] = tint.b;
      }
      flat.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      parts.push(flat);
    };
    for (const t of tiers) {
      pushCone(t.y, t.r, t.h, t.c);
      pushCone(t.y + t.h * 0.22, t.r * 0.66, t.h * 0.52, snowCol);
    }
    const pos = [], norm = [], col = [];
    for (const g of parts) {
      const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        norm.push(n.getX(i), n.getY(i), n.getZ(i));
        col.push(c.getX(i), c.getY(i), c.getZ(i));
      }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
  }

  // Procedural diagonal hazard stripe canvas texture for road construction sawhorses (DOM-safe)
  function makeHazardStripeTexture(hexA, hexB) {
    if (!U.hasDOM()) return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = hexA;
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = hexB;
    for (let x = -64; x < 320; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 22, 64);
      ctx.lineTo(x + 54, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Procedural "ROAD CLOSED" sign texture for border road construction barricades (DOM-safe)
  function makeRoadClosedTexture() {
    if (!U.hasDOM()) return null;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    // High-visibility white backing with orange/black border
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 490, 234);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 28, 456, 200);
    // Top orange warning header strip
    ctx.fillStyle = '#f97316';
    ctx.fillRect(32, 32, 448, 52);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONSTRUCTION AHEAD', 256, 58);
    // Bold main ROAD CLOSED lettering
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 72px sans-serif';
    ctx.fillText('ROAD', 256, 134);
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 68px sans-serif';
    ctx.fillText('CLOSED', 256, 198);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  return {
    group: null,
    colliders: [],
    ramps: [],
    blocks: [],
    lots: [],
    half: 0,
    BLOCK: 60,
    ROAD: 16,
    GRID: 8,
    SIDEWALK: 5,
    CURB: 0.2,
    // Metres past the last street where the mountain backdrop may begin (the border forest ends at ~92).
    BACKDROP_START: 125,
    get CELL() {
      return this.BLOCK + this.ROAD;
    },

    // ---------------- zoning & registration helpers ----------------
    snap(value, step = 3.5) {
      return Math.max(step, Math.round(value / step) * step);
    },

    tint(hex, spread = 0.04) {
      const base = U.C(hex);
      const scale = 1 - spread + this.rnd() * spread * 2;
      return base.multiplyScalar(scale);
    },

    addCollider(cx, cz, width, depth, height) {
      this.colliders.push({
        minX: cx - width * 0.5,
        maxX: cx + width * 0.5,
        minZ: cz - depth * 0.5,
        maxZ: cz + depth * 0.5,
        h: height
      });
    },

    addFloor(cx, cz, width, depth, elev) {
      this.floors.push({
        minX: cx - width * 0.5,
        maxX: cx + width * 0.5,
        minZ: cz - depth * 0.5,
        maxZ: cz + depth * 0.5,
        y: elev
      });
    },

    addGableRoof(cx, elev, cz, width, depth, ridgeH, batch) {
      Buildings.gableRoof(cx, elev, cz, width, depth, ridgeH, batch, true);
    },

    // Frost City district map: central 2x2 Glacier Plaza, NW Frost Downtown, SW Aurora Lodges, Snowpine Parks & Alpine Village.
    district(gx, gz) {
      if ((gx === 3 || gx === 4) && (gz === 3 || gz === 4)) return 'iceplaza';
      if (gx <= 2 && gz >= 5) return 'downtown';
      if (gx === 0 && gz <= 4) return 'deco';
      if (gx >= 6 && (gz === 1 || gz === 5)) return 'park';
      if (gx === 2 && gz === 1) return 'park';
      if (gx === 5 && gz === 6) return 'park';
      return (gx >= 0 ? 'residential' : 'residential');
    },

    zoneName(x, z) {
      if (x < -this.half - 8) return x < this.shoreX + 2 ? 'GLACIER SEA' : 'FROST HARBOR';
      if (Math.abs(x) > this.half + 10 || Math.abs(z) > this.half + 10) return 'ALPINE PEAKS';
      const gx = U.clamp(Math.floor((x + this.half) / this.CELL), 0, this.GRID - 1);
      const gz = U.clamp(Math.floor((z + this.half) / this.CELL), 0, this.GRID - 1);
      const kind = this.district(gx, gz);
      if (kind === 'iceplaza') return 'GLACIER PLAZA';
      if (kind === 'downtown') return 'FROST DOWNTOWN';
      if (kind === 'deco') return 'AURORA LODGES';
      if (kind === 'park') return 'SNOWPINE PARK';
      return gx >= 5 ? 'SNOWPINE HEIGHTS' : 'ALPINE VILLAGE';
    },

    // ---------------- landmarks & terrain ----------------
    buildMountains() {
      const prng = U.seeded(909);
      const summits = [];
      for (let i = 0; i < 28; i++) {
        const azimuth = -Math.PI * 0.62 + (i / 27) * (Math.PI * 1.24);
        const radius = 480 + prng() * 190;
        summits.push({
          x: Math.cos(azimuth) * radius + 40,
          z: Math.sin(azimuth) * radius,
          baseR: 85 + prng() * 95,
          peakH: 95 + prng() * 135
        });
      }

      // The range is backdrop only: slide any mountain that would reach the town, the harbour or the
      // border forest straight outwards until its whole footprint is clear, and grow it to match so
      // the skyline looks the same from the streets.
      const edge = this.half + this.BACKDROP_START;
      const seaEdge = this.shoreX - 180;
      for (const peak of summits) {
        const startDist = Math.hypot(peak.x, peak.z);
        const dirX = peak.x / startDist;
        const dirZ = peak.z / startDist;
        let dist = startDist;
        const gapToMap = () => Math.hypot(
          Math.max(peak.x - edge, seaEdge - peak.x, 0),
          Math.max(Math.abs(peak.z) - edge, 0)
        ) - peak.baseR;
        while (gapToMap() < 0) {
          dist += 4;
          peak.x = dirX * dist;
          peak.z = dirZ * dist;
        }
        peak.peakH *= dist / startDist;
      }
      this.mountains = summits;

      const positions = [];
      const normals = [];
      const colors = [];
      const slateRock = U.C(0x283a4d);
      const summitSnow = U.C(0xedf5fc);

      for (const peak of summits) {
        const cone = new THREE.ConeGeometry(peak.baseR, peak.peakH, 7, 3);
        cone.translate(peak.x, peak.peakH * 0.5 - 4, peak.z);
        const flat = cone.index ? cone.toNonIndexed() : cone;
        const pAttr = flat.attributes.position;
        const nAttr = flat.attributes.normal;

        for (let v = 0; v < pAttr.count; v++) {
          const vy = pAttr.getY(v);
          const snowBlend = U.clamp((vy - peak.peakH * 0.32) / (peak.peakH * 0.38), 0, 1);
          positions.push(pAttr.getX(v), vy, pAttr.getZ(v));
          normals.push(nAttr.getX(v), nAttr.getY(v), nAttr.getZ(v));
          colors.push(
            U.lerp(slateRock.r, summitSnow.r, snowBlend),
            U.lerp(slateRock.g, summitSnow.g, snowBlend),
            U.lerp(slateRock.b, summitSnow.b, snowBlend)
          );
        }
      }

      const rangeGeo = new THREE.BufferGeometry();
      rangeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      rangeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      rangeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const rangeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
      this.group.add(new THREE.Mesh(rangeGeo, rangeMat));
    },

    buildIcePlaza(block, batch) {
      const rinkSize = this.BLOCK - 6;
      const rinkMat = new THREE.MeshStandardMaterial({
        color: U.C(0xbce3f7),
        roughness: 0.12,
        metalness: 0.28,
        envMapIntensity: 1.4
      });
      const rinkMesh = new THREE.Mesh(new THREE.BoxGeometry(rinkSize, 0.08, rinkSize), rinkMat);
      rinkMesh.position.set(block.cx, this.CURB + 0.04, block.cz);
      rinkMesh.receiveShadow = true;
      this.group.add(rinkMesh);

      if (block.gx === 3 && block.gz === 3) return; // the drift rink stays clear
      for (const offX of [-22, 22]) {
        for (const offZ of [-22, 22]) {
          this.pines.push({ x: block.cx + offX, z: block.cz + offZ, s: 1.05 + this.rnd() * 0.35 });
        }
      }
      if (block.gx === 4 && block.gz === 4) {
        this.ramp(block.cx, block.cz - 14, 0, 10, 5, 2.4);
      }
    },

    buildPark(blk, getBatch) {
      const lawnSize = this.BLOCK - 6;
      getBatch('grass').box(blk.cx, this.CURB, blk.cz, lawnSize, 0.06, lawnSize, {
        uv: 6,
        sides: false,
        color: new THREE.Color(1, 1, 1)
      });

      const walkBatch = getBatch('sidewalk');
      walkBatch.box(blk.cx, this.CURB + 0.02, blk.cz, 4, 0.08, lawnSize, { uv: 4, sides: false });
      walkBatch.box(blk.cx, this.CURB + 0.02, blk.cz, lawnSize, 0.08, 4, { uv: 4, sides: false });
      walkBatch.box(blk.cx, this.CURB, blk.cz, 9, 0.8, 9, { uv: 4 });
      getBatch('metal').box(blk.cx, this.CURB + 0.8, blk.cz, 1.2, 2.4, 1.2, {});
      this.addCollider(blk.cx, blk.cz, 9, 9, 1);

      for (let treeIdx = 0; treeIdx < 10; treeIdx++) {
        const theta = (treeIdx / 10) * Math.PI * 2;
        const dist = 15 + this.rnd() * 9;
        this.pines.push({
          x: blk.cx + Math.cos(theta) * dist,
          z: blk.cz + Math.sin(theta) * dist,
          s: 0.8 + this.rnd() * 0.5
        });
      }
    },

    alpineLodge(cx, cz, width, depth, batch, facingHarbor, idx) {
      const swatch = LODGE_PALETTE[idx % 7];
      const storyCount = 3 + Math.floor(this.rnd() * 4);
      const totalH = storyCount * 3.5 + 4.5;
      const snappedW = this.snap(width, 1.75);
      const snappedD = this.snap(depth, 1.75);
      const wallTint = this.tint(swatch, 0.03);

      Coast.hotel(cx, cz, snappedW, snappedD, storyCount, wallTint, idx, batch, facingHarbor);
      const eaveY = storyCount * 3.5 + 4.7 + this.CURB;
      this.addGableRoof(cx, eaveY, cz, snappedW, snappedD, 4.4 + this.rnd() * 2.2, batch);
      this.addCollider(cx, cz, snappedW + 1.6, snappedD, totalH + 6);
      this.lots.push({ cx, cz, w: snappedW, d: snappedD, h: totalH, style: 'lodge' });
    },

    ramp(x, z, yaw, len, wid, height) {
      const baseElev = this.groundAt(x, z);
      this.ramps.push({ x, z, yaw, len, wid, h: height, base: baseElev });

      const halfW = wid * 0.5;
      const halfL = len * 0.5;
      const verts = [
        [-halfW, 0, -halfL],
        [halfW, 0, -halfL],
        [halfW, height, halfL],
        [-halfW, height, halfL],
        [-halfW, 0, halfL],
        [halfW, 0, halfL]
      ];
      const faceIdx = [0, 2, 1, 0, 3, 2, 1, 2, 5, 0, 4, 3, 3, 4, 5, 3, 5, 2];
      const coords = [];
      for (const idx of faceIdx) coords.push(verts[idx][0], verts[idx][1], verts[idx][2]);

      const wedgeGeo = new THREE.BufferGeometry();
      wedgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
      wedgeGeo.computeVertexNormals();
      const wedgeMat = new THREE.MeshStandardMaterial({
        color: U.C(0xd8b040),
        roughness: 0.6,
        metalness: 0.3,
        side: THREE.DoubleSide
      });
      const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
      wedgeMesh.position.set(x, baseElev, z);
      wedgeMesh.rotation.y = yaw;
      wedgeMesh.castShadow = true;
      wedgeMesh.receiveShadow = true;
      this.group.add(wedgeMesh);
    },

    buildStuntRamps() {
      // Place extra stunt ramps along the open beachfront snow shelf (never blocking city roads)
      const beachX = -this.half - this.ROAD * 0.5 - 14;
      // 1. North beachfront launch (northbound along the open snow shore)
      this.ramp(beachX, 95, 0, 12, 5.6, 2.8);
      // 2. South beachfront launch (southbound along the open snow shore)
      this.ramp(beachX, -205, Math.PI, 12, 5.6, 2.8);
    },

    buildShore(batch) {
      const snowBatch = batch('sand');
      const roadWestEdge = -this.half - this.ROAD * 0.5;
      const waterEdge = this.shoreX - 10;
      const coastLen = this.span + 1200;
      const white = new THREE.Color(1, 1, 1);

      // Sloped winter beach & upper snow shelf
      snowBatch.quad([waterEdge, -0.3, coastLen * 0.5], [roadWestEdge - waterEdge - 6, 0.3, 0], [0, 0, -coastLen], [0, 1, 0], [0, 0], (roadWestEdge - waterEdge - 6) / 10, coastLen / 10, white);
      snowBatch.quad([roadWestEdge - 6, 0.0, coastLen * 0.5], [6, 0, 0], [0, 0, -coastLen], [0, 1, 0], [0, 0], 0.6, coastLen / 10, white);

      // Harbor promenade deck and jumpable low seawall
      batch('sidewalk').box(roadWestEdge - 3.5, 0, 0, 7, this.CURB, this.span + 40, { uv: 4 });
      batch('trim').box(roadWestEdge - 7.2, 0, 0, 0.5, 0.9, this.span + 40, { color: this.tint(0xf6efe6) });
      this.addCollider(roadWestEdge - 7.2, 0, 0.65, this.span + 40, 0.92);

      for (let z = -this.half + 8; z < this.half; z += 19) {
        this.pines.push({ x: roadWestEdge - 3.5, z, s: 1 + this.rnd() * 0.3 });
      }
      for (let z = -this.half + 20; z < this.half; z += 47) {
        this.pines.push({
          x: roadWestEdge - 24 - this.rnd() * 10,
          z: z + this.rnd() * 10,
          s: 1.1 + this.rnd() * 0.4
        });
      }

      // Elevated Arctic shore watch stations
      for (let idx = 0; idx < 5; idx++) {
        const cabinZ = -this.half + 50 + idx * (this.span / 5);
        const cabinX = this.shoreX + 26;
        const bodyHue = this.tint(WATCH_CABIN_HUES[idx % 4]);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            batch('wood').box(cabinX + sx * 1.3, -0.2, cabinZ + sz * 1.3, 0.25, 3.2, 0.25, {});
          }
        }
        batch('trim').box(cabinX, 3, cabinZ, 3.6, 0.3, 3.6, { color: this.tint(0xeaf4fc) });
        batch('trim').box(cabinX, 3.3, cabinZ, 3, 2.4, 3, { color: bodyHue });
        batch('roof').box(cabinX, 5.7, cabinZ, 4.0, 0.55, 4.0, { color: this.tint(0xf4faff) });
        batch('roof').box(cabinX, 6.25, cabinZ, 2.5, 0.7, 2.5, { color: this.tint(0xeaf4fc) });
        batch('wood').quad([cabinX + 1.8, 0, cabinZ - 0.6], [0, 0, 1.2], [1.8, 3.1, 0], [1, 0.5, 0], [0, 0], 1, 1);
        this.addCollider(cabinX, cabinZ, 3.2, 3.2, 6);
      }

      // Shoreline bench coordinates (instanced during street furniture pass)
      this.shoreBenches = [];
      for (let i = 0; i < 36; i++) {
        this.shoreBenches.push({
          x: this.shoreX + 35 + this.rnd() * 45,
          z: -this.half + this.rnd() * this.span,
          c: 0x38bdf8
        });
      }

      // Frost Harbor timber pier & Glacier Lighthouse island
      const pierZ = 40;
      const pierStartX = this.shoreX + 30;
      const pierLen = 140;
      const pierTipX = pierStartX - pierLen;
      const pierMidX = pierStartX - pierLen * 0.5;

      batch('wood').box(pierMidX, 1.6, pierZ, pierLen, 0.4, 7.6, { color: this.tint(0x64748b) });
      for (let px = pierTipX; px < pierStartX; px += 8) {
        for (const zOff of [-3.2, 3.2]) {
          batch('wood').box(px, -3, pierZ + zOff, 0.45, 4.7, 0.45, {});
        }
      }
      batch('trim').box(pierMidX, 2.0, pierZ - 3.6, pierLen, 0.85, 0.18, { color: this.tint(0xe2eef8) });
      batch('trim').box(pierMidX, 2.0, pierZ + 3.6, pierLen, 0.85, 0.18, { color: this.tint(0xe2eef8) });
      this.addCollider(pierMidX, pierZ - 3.6, pierLen, 0.35, 2.85);
      this.addCollider(pierMidX, pierZ + 3.6, pierLen, 0.35, 2.85);

      // Pier-head snow plaza & lighthouse tower
      const towerX = pierTipX - 10;
      batch('roof').box(towerX, 1.5, pierZ, 22, 0.6, 22, { color: this.tint(0xedf6fc) });
      batch('trim').box(towerX, 2.1, pierZ, 5.5, 16, 5.5, { color: this.tint(0xe2eef8) });
      batch('beaconSky').box(towerX, 18.2, pierZ, 4.2, 2.4, 4.2, {});
      batch('roof').box(towerX, 20.6, pierZ, 6.2, 1.4, 6.2, { color: this.tint(0x1e3a5f) });
      this.addCollider(towerX, pierZ, 5.8, 5.8, 22);

      this.pier = {
        y: 2.1,
        decks: [
          { minX: pierTipX, maxX: pierStartX, minZ: pierZ - 3.8, maxZ: pierZ + 3.8 },
          { minX: towerX - 11, maxX: towerX + 11, minZ: pierZ - 11, maxZ: pierZ + 11 }
        ]
      };
      this.ramp(pierStartX + 6, pierZ, -Math.PI / 2, 12, 7.0, 2 - this.shoreHeight(pierStartX + 6));
      Dressing.harbor(this, batch);
      const jumpX = this.shoreX + 55;
      this.ramp(jumpX, -120, -Math.PI / 2, 12, 6, 3.2);
    },

    buildGround(getBatch) {
      const groundBatch = getBatch('ground');
      const margin = 1400;
      const westStart = -this.half - this.ROAD * 0.5;
      const totalW = margin * 2 + this.half - westStart;
      const totalD = margin * 2 + this.span;
      groundBatch.quad(
        [westStart, -0.02, this.half + margin],
        [totalW, 0, 0],
        [0, 0, -totalD],
        [0, 1, 0],
        [0, 0],
        totalW / 12,
        totalD / 12,
        new THREE.Color(1, 1, 1)
      );
    },

    buildRoads(batch) {
      const roadBatch = batch('road');
      const crossBatch = batch('isect');
      const halfRoad = this.ROAD * 0.5;
      const gridLines = this.lines;
      const elev = 0.01;
      const roadShade = () => new THREE.Color().setScalar(0.92 + this.rnd() * 0.12);

      // Interior avenue segments along Z and X
      for (const axisPos of gridLines) {
        for (let seg = 0; seg < gridLines.length - 1; seg++) {
          const zStart = gridLines[seg] + halfRoad;
          const zEnd = gridLines[seg + 1] - halfRoad;
          const zSpan = zEnd - zStart;
          roadBatch.quad([axisPos - halfRoad, elev, zEnd], [this.ROAD, 0, 0], [0, 0, -zSpan], [0, 1, 0], [0, 0], 1, zSpan / this.ROAD, roadShade());

          const xStart = gridLines[seg] + halfRoad;
          const xEnd = gridLines[seg + 1] - halfRoad;
          const xSpan = xEnd - xStart;
          roadBatch.quad([xEnd, elev, axisPos + halfRoad], [0, 0, -this.ROAD], [-xSpan, 0, 0], [0, 1, 0], [0, 0], 1, xSpan / this.ROAD, roadShade());
        }
      }

      // Outer snow-country highway extensions (north, south, east)
      for (const axisPos of gridLines) {
        const nsExtents = [[this.half + halfRoad, this.half + 600], [-this.half - 600, -this.half - halfRoad]];
        for (const [zStart, zEnd] of nsExtents) {
          const zSpan = zEnd - zStart;
          roadBatch.quad([axisPos - halfRoad, elev, zEnd], [this.ROAD, 0, 0], [0, 0, -zSpan], [0, 1, 0], [0, 0], 1, zSpan / this.ROAD, roadShade());
        }
      }
      for (const axisPos of gridLines) {
        const xStart = this.half + halfRoad;
        const xEnd = this.half + 600;
        const xSpan = xEnd - xStart;
        roadBatch.quad([xEnd, elev, axisPos + halfRoad], [0, 0, -this.ROAD], [-xSpan, 0, 0], [0, 1, 0], [0, 0], 1, xSpan / this.ROAD, roadShade());
      }

      // Intersection squares
      for (const lineX of gridLines) {
        for (const lineZ of gridLines) {
          crossBatch.quad([lineX - halfRoad, elev + 0.002, lineZ + halfRoad], [this.ROAD, 0, 0], [0, 0, -this.ROAD], [0, 1, 0], [0, 0], 1, 1, roadShade());
        }
      }
    },

    buildBlock(colX, rowZ, getBatch) {
      const halfRoad = this.ROAD * 0.5;
      const x0 = -this.half + colX * this.CELL + halfRoad;
      const z0 = -this.half + rowZ * this.CELL + halfRoad;
      const cx = x0 + this.BLOCK * 0.5;
      const cz = z0 + this.BLOCK * 0.5;
      const districtKind = this.district(colX, rowZ);
      const blk = { gx: colX, gz: rowZ, cx, cz, type: districtKind, x0, z0 };
      this.blocks.push(blk);

      getBatch('sidewalk').box(cx, 0, cz, this.BLOCK, this.CURB, this.BLOCK, { uv: 4, color: new THREE.Color(1, 1, 1) });
      if (districtKind === 'iceplaza') {
        this.buildIcePlaza(blk, getBatch);
        return;
      }
      if (districtKind === 'park') {
        this.buildPark(blk, getBatch);
        return;
      }

      const innerSpan = this.BLOCK - this.SIDEWALK * 2;
      const iz0 = cz - innerSpan * 0.5;

      if (districtKind === 'downtown') {
        if ((colX + rowZ) % 3 === 0) {
          Buildings.highrise(cx - 11.5, cz, 23, 38, getBatch);
          Buildings.fencedField(cx + 13.5, cz, 20, 36, getBatch);
        } else {
          Buildings.highrise(cx - 13.5, cz, 21, 38, getBatch);
          Buildings.highrise(cx + 13.5, cz, 21, 38, getBatch);
        }
      } else if (districtKind === 'deco') {
        const waterfront = colX === 0;
        const shiftX = waterfront ? -2 : 0;
        for (let slot = 0; slot < 2; slot++) {
          const lotDepth = innerSpan * 0.5 - 5.5;
          const lotZ = iz0 + slot * (innerSpan * 0.5) + lotDepth * 0.5 + 2.75;
          if (slot === 0 && rowZ % 2 === 0) {
            Houses.flats(cx + shiftX, lotZ, innerSpan - 10, lotDepth, getBatch);
          } else {
            this.alpineLodge(cx + shiftX, lotZ, innerSpan - 10, lotDepth, getBatch, waterfront, rowZ * 2 + slot);
          }
        }
      } else {
        populateResidentialBlock(this, cx, cz, colX, rowZ, innerSpan, getBatch);
      }
    },

    // ---------------- instanced foliage & street furniture ----------------
    // Nothing may stand in the run-up or landing of a jump
    onRunUp(x, z) {
      return this.ramps.some((r) => {
        if (r.len < 10) return false;
        const dx = x - r.x, dz = z - r.z, s = Math.sin(r.yaw), c = Math.cos(r.yaw);
        return Math.abs(dx * s + dz * c) < r.len / 2 + 60 && Math.abs(dx * c - dz * s) < r.wid / 2 + 2.2;
      });
    },

    buildPines() {
      this.pines = this.pines.filter((t) => t.y || !this.onRunUp(t.x, t.z));
      const trees = this.pines;
      if (!trees.length) return;

      for (const tree of trees) {
        this.addCollider(tree.x, tree.z, 0.95, 0.95, 7.5);
      }

      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 2.8, 7);
      trunkGeo.translate(0, 1.4, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: U.C(0x4a3525), roughness: 0.95 });
      const canopyGeo = buildPineFoliageGeometry();
      const canopyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

      const windParam = (this.windUniform = { value: 0 });
      canopyMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWind = windParam;
        shader.vertexShader =
          'uniform float uWind;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float swayAmp = max(transformed.y - 2.0, 0.0) * 0.04;
            #if defined(USE_INSTANCING)
              float treePhase = instanceMatrix[3].x * 0.11 + instanceMatrix[3].z * 0.09;
            #else
              float treePhase = 0.0;
            #endif
            transformed.x += sin(uWind * 1.1 + treePhase) * swayAmp;
            transformed.z += cos(uWind * 1.4 + treePhase) * swayAmp * 0.7;`
          );
      };

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
      const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, trees.length);
      const xf = new THREE.Matrix4();
      const rotQ = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const posV = new THREE.Vector3();
      const sclV = new THREE.Vector3();

      for (let i = 0; i < trees.length; i++) {
        const tree = trees[i];
        rotQ.setFromEuler(euler.set(0, this.rnd() * Math.PI * 2, 0));
        xf.compose(posV.set(tree.x, tree.y || this.groundAt(tree.x, tree.z), tree.z), rotQ, sclV.setScalar(tree.s * 1.05));
        trunkInst.setMatrixAt(i, xf);
        canopyInst.setMatrixAt(i, xf);
      }
      trunkInst.castShadow = true;
      canopyInst.castShadow = true;
      this.group.add(trunkInst, canopyInst);
    },

    // Instanced sculpted front-garden snowdrifts, multi-tier evergreen shrubs, bollard lanterns & wheeled trash bins
    buildGardenProps() {
      const placedPart = (geo, tx, ty, tz) => ({
        geo,
        matrix: new THREE.Matrix4().makeTranslation(tx, ty, tz)
      });
      const xf = new THREE.Matrix4();
      const rotQ = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const posV = new THREE.Vector3();
      const sclV = new THREE.Vector3();
      const unitScale = new THREE.Vector3(1, 1, 1);

      // 1. Soft organic garden snowdrift mounds
      const mounds = this.gardenMounds || [];
      if (mounds.length) {
        const moundGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.54);
        const moundInst = new THREE.InstancedMesh(
          moundGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xf0f7fd), roughness: 0.94 }),
          mounds.length
        );
        for (let i = 0; i < mounds.length; i++) {
          const m = mounds[i];
          rotQ.setFromEuler(euler.set(0, m.yaw, 0));
          xf.compose(posV.set(m.x, m.y, m.z), rotQ, sclV.set(m.rx, m.ry, m.rz));
          moundInst.setMatrixAt(i, xf);
        }
        moundInst.receiveShadow = true;
        this.group.add(moundInst);
      }

      // 2. Clustered multi-tier evergreen holly/pine shrubs with snow caps & optional red berries
      const shrubs = this.gardenShrubs || [];
      if (shrubs.length) {
        const shrubGeo = buildGardenShrubGeometry();
        const shrubInst = new THREE.InstancedMesh(
          shrubGeo,
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
          shrubs.length
        );
        const hollySpots = [];
        for (let i = 0; i < shrubs.length; i++) {
          const s = shrubs[i];
          rotQ.setFromEuler(euler.set(0, s.yaw, 0));
          xf.compose(posV.set(s.x, s.y, s.z), rotQ, sclV.setScalar(s.s));
          shrubInst.setMatrixAt(i, xf);
          if (s.holly) hollySpots.push(s);
        }
        shrubInst.castShadow = true;
        shrubInst.receiveShadow = true;
        this.group.add(shrubInst);

        if (hollySpots.length) {
          const berryClusterGeo = mergeGeometries([
            placedPart(new THREE.SphereGeometry(0.042, 5, 4), 0.22, 0.34, 0.16),
            placedPart(new THREE.SphereGeometry(0.038, 5, 4), -0.20, 0.44, 0.14),
            placedPart(new THREE.SphereGeometry(0.038, 5, 4), 0.08, 0.56, -0.18),
            placedPart(new THREE.SphereGeometry(0.040, 5, 4), -0.14, 0.30, -0.22)
          ]);
          const berryInst = new THREE.InstancedMesh(
            berryClusterGeo,
            new THREE.MeshStandardMaterial({ color: U.C(0xc81e1e), roughness: 0.45 }),
            hollySpots.length
          );
          for (let i = 0; i < hollySpots.length; i++) {
            const s = hollySpots[i];
            rotQ.setFromEuler(euler.set(0, s.yaw, 0));
            xf.compose(posV.set(s.x, s.y, s.z), rotQ, sclV.setScalar(s.s));
            berryInst.setMatrixAt(i, xf);
          }
          this.group.add(berryInst);
        }
      }

      // 3. Warm low garden bollard lanterns on nicer houses
      const lanterns = this.gardenLanterns || [];
      if (lanterns.length) {
        const postGeo = mergeGeometries([
          placedPart(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 8), 0, 0.04, 0),
          placedPart(new THREE.CylinderGeometry(0.055, 0.065, 0.58, 8), 0, 0.35, 0),
          placedPart(new THREE.CylinderGeometry(0.13, 0.10, 0.08, 8), 0, 0.86, 0)
        ]);
        const postInst = new THREE.InstancedMesh(
          postGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0x1f2937), roughness: 0.45, metalness: 0.65 }),
          lanterns.length
        );
        const lanternGlowMat = new THREE.MeshStandardMaterial({
          color: U.C(0xfff3d1),
          emissive: U.C(0xffb84d),
          emissiveIntensity: 1.6,
          roughness: 0.25
        });
        if (typeof Env !== 'undefined' && Env.night) Env.night(lanternGlowMat, 3.8, 0.6);
        const lensInst = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.072, 0.072, 0.19, 8),
          lanternGlowMat,
          lanterns.length
        );
        const capGeo = new THREE.SphereGeometry(0.11, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
        capGeo.scale(1.05, 0.45, 1.05);
        const capInst = new THREE.InstancedMesh(
          capGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.92 }),
          lanterns.length
        );
        for (let i = 0; i < lanterns.length; i++) {
          const l = lanterns[i];
          xf.makeTranslation(l.x, l.y, l.z);
          postInst.setMatrixAt(i, xf);
          xf.makeTranslation(l.x, l.y + 0.72, l.z);
          lensInst.setMatrixAt(i, xf);
          xf.makeTranslation(l.x, l.y + 0.90, l.z);
          capInst.setMatrixAt(i, xf);
        }
        postInst.castShadow = true;
        this.group.add(postInst, lensInst, capInst);
      }

      // 4. Realistic wheeled residential trash bins (tapered body, angled hinged lid, snow cap, rear wheels & handle)
      const bins = this.houseBins || [];
      if (bins.length) {
        const taperedBody = new THREE.CylinderGeometry(0.32, 0.23, 0.84, 4);
        taperedBody.rotateY(Math.PI / 4);
        taperedBody.scale(1.06, 1, 0.96);

        const lidGeo = new THREE.BoxGeometry(0.50, 0.07, 0.48);
        lidGeo.rotateX(0.11);

        const binBodyGeo = mergeGeometries([
          placedPart(taperedBody, 0, 0.47, 0),
          placedPart(new THREE.BoxGeometry(0.52, 0.06, 0.48), 0, 0.87, 0),
          placedPart(lidGeo, 0, 0.93, 0.01)
        ]);
        const binBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.12 });
        const binBodyInst = new THREE.InstancedMesh(binBodyGeo, binBodyMat, bins.length);

        // Rear wheels, axle & top handle bar
        const wheelL = new THREE.CylinderGeometry(0.095, 0.095, 0.055, 8);
        wheelL.rotateZ(Math.PI / 2);
        const wheelR = new THREE.CylinderGeometry(0.095, 0.095, 0.055, 8);
        wheelR.rotateZ(Math.PI / 2);
        const handleBar = new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6);
        handleBar.rotateZ(Math.PI / 2);
        const hwGeo = mergeGeometries([
          placedPart(wheelL, -0.23, 0.095, -0.21),
          placedPart(wheelR, 0.23, 0.095, -0.21),
          placedPart(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 6).rotateZ(Math.PI / 2), 0, 0.095, -0.21),
          placedPart(handleBar, 0, 0.92, -0.28),
          placedPart(new THREE.BoxGeometry(0.04, 0.05, 0.10), -0.19, 0.91, -0.24),
          placedPart(new THREE.BoxGeometry(0.04, 0.05, 0.10), 0.19, 0.91, -0.24)
        ]);
        const hwInst = new THREE.InstancedMesh(
          hwGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0x181e26), roughness: 0.78, metalness: 0.25 }),
          bins.length
        );

        // White snow cap resting on the angled lid
        const lidSnowGeo = new THREE.BoxGeometry(0.45, 0.055, 0.41);
        lidSnowGeo.rotateX(0.11);
        const lidSnowInst = new THREE.InstancedMesh(
          lidSnowGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xf0f7fd), roughness: 0.92 }),
          bins.length
        );

        const greenBinCol = U.C(0x1f4e37);
        const charcoalBinCol = U.C(0x2d3540);

        for (let i = 0; i < bins.length; i++) {
          const b = bins[i];
          rotQ.setFromEuler(euler.set(0, b.yaw, 0));
          xf.compose(posV.set(b.x, b.y, b.z), rotQ, unitScale);
          binBodyInst.setMatrixAt(i, xf);
          binBodyInst.setColorAt(i, b.darkGreen ? greenBinCol : charcoalBinCol);
          hwInst.setMatrixAt(i, xf);
          xf.compose(posV.set(b.x, b.y + 0.985, b.z), rotQ, unitScale);
          lidSnowInst.setMatrixAt(i, xf);
        }
        binBodyInst.castShadow = true;
        binBodyInst.receiveShadow = true;
        this.group.add(binBodyInst, hwInst, lidSnowInst);
      }
    },

    // Dense multi-row off-map alpine pine forest wall along North, South & East borders
    buildBorderForest() {
      const prng = U.seeded(4242);
      const borderTrees = [];
      const roadLines = this.lines;
      const halfSpan = this.half;
      const westLimit = this.shoreX + 26;

      const nearAnyRoad = (coord, margin) => {
        for (let i = 0; i < roadLines.length; i++) {
          if (Math.abs(coord - roadLines[i]) < margin) return true;
        }
        return false;
      };

      // Populate staggered multi-row alpine pine bands with a clean, flush front treeline
      const fillStrip = (alongMin, alongMax, depthStart, depthDir, rowCount, stepAlong, stepDepth, isEast) => {
        for (let row = 0; row < rowCount; row++) {
          const d = depthStart + depthDir * (row * stepDepth);
          const isFront = row === 0;
          const roadClearance = isFront ? 10.6 : 9.4;
          const depthJitterSpan = isFront ? 1.8 : stepDepth * 0.65;
          for (let a = alongMin; a <= alongMax; a += stepAlong) {
            const jitterA = (prng() - 0.5) * stepAlong * 0.78;
            const jitterD = (prng() - 0.5) * depthJitterSpan;
            const posA = a + jitterA;
            const posD = d + jitterD;
            if (Math.abs(posA) <= halfSpan + 12 && nearAnyRoad(posA, roadClearance)) continue;
            const x = isEast ? posD : posA;
            const z = isEast ? posA : posD;
            const scale = 1.25 + prng() * 1.15;
            borderTrees.push({ x, z, s: scale, yaw: prng() * Math.PI * 2 });
          }
        }
      };

      // East border forest wall (+X, full N-S span including NE & SE corners)
      fillStrip(-(halfSpan + 86), halfSpan + 86, halfSpan + 22.5, 1, 6, 8.2, 11.5, true);
      // North border forest wall (-Z, from beach pine edge to East border)
      fillStrip(westLimit, halfSpan + 18, -(halfSpan + 22.5), -1, 6, 8.2, 11.5, false);
      // South border forest wall (+Z, from beach pine edge to East border)
      fillStrip(westLimit, halfSpan + 18, halfSpan + 22.5, 1, 6, 8.2, 11.5, false);

      // Solid perimeter forest-edge colliders aligned flush with the front treeline (halfSpan + 20)
      // and overlapping every road construction barricade collider with zero gaps
      const addForestEdgeColliders = (isEast, wallCenter) => {
        const halfRoadPad = this.ROAD * 0.5 + 0.5;
        const wallThickness = 8.0;
        const segments = [];
        const startBound = isEast ? -(halfSpan + 28) : westLimit;
        segments.push([startBound, roadLines[0] - halfRoadPad]);
        for (let i = 0; i < roadLines.length - 1; i++) {
          segments.push([roadLines[i] + halfRoadPad, roadLines[i + 1] - halfRoadPad]);
        }
        segments.push([roadLines[roadLines.length - 1] + halfRoadPad, halfSpan + 28]);

        for (const [a0, a1] of segments) {
          const span = a1 - a0;
          if (span < 1.5) continue;
          const mid = (a0 + a1) * 0.5;
          if (isEast) {
            this.addCollider(wallCenter, mid, wallThickness, span, 12.0);
          } else {
            this.addCollider(mid, wallCenter, span, wallThickness, 12.0);
          }
        }
      };

      addForestEdgeColliders(true, halfSpan + 24);
      addForestEdgeColliders(false, -(halfSpan + 24));
      addForestEdgeColliders(false, halfSpan + 24);

      const xf = new THREE.Matrix4();
      const rotQ = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const posV = new THREE.Vector3();
      const sclV = new THREE.Vector3();

      // Render instanced border alpine pines (sharing wind sway uniform)
      if (borderTrees.length) {
        const trunkGeo = new THREE.CylinderGeometry(0.16, 0.32, 2.9, 6);
        trunkGeo.translate(0, 1.45, 0);
        const trunkMat = new THREE.MeshStandardMaterial({ color: U.C(0x433022), roughness: 0.95 });
        const canopyGeo = buildPineFoliageGeometry();
        const canopyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
        if (this.windUniform) {
          const windParam = this.windUniform;
          canopyMat.onBeforeCompile = (shader) => {
            shader.uniforms.uWind = windParam;
            shader.vertexShader =
              'uniform float uWind;\n' +
              shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                float swayAmp = max(transformed.y - 2.2, 0.0) * 0.032;
                #if defined(USE_INSTANCING)
                  float treePhase = instanceMatrix[3].x * 0.09 + instanceMatrix[3].z * 0.07;
                #else
                  float treePhase = 0.0;
                #endif
                transformed.x += sin(uWind * 1.0 + treePhase) * swayAmp;`
              );
          };
        }
        const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, borderTrees.length);
        const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, borderTrees.length);
        for (let i = 0; i < borderTrees.length; i++) {
          const t = borderTrees[i];
          rotQ.setFromEuler(euler.set(0, t.yaw, 0));
          xf.compose(posV.set(t.x, -0.05, t.z), rotQ, sclV.setScalar(t.s));
          trunkInst.setMatrixAt(i, xf);
          canopyInst.setMatrixAt(i, xf);
        }
        canopyInst.receiveShadow = true;
        this.group.add(trunkInst, canopyInst);
      }
    },

    // Realistic Road Construction Barricades at every North, South & East road end
    buildBorderBarricades() {
      const placedPart = (geo, tx, ty, tz) => ({
        geo,
        matrix: new THREE.Matrix4().makeTranslation(tx, ty, tz)
      });
      const borderDist = this.half + 22;
      const closures = [];

      // Collect all 27 road closures (9 North, 9 South, 9 East) facing inward toward Frost City
      for (const lineCoord of this.lines) {
        closures.push({ x: lineCoord, z: -borderDist, yaw: 0, axis: 'z' });
        closures.push({ x: lineCoord, z: borderDist, yaw: Math.PI, axis: 'z' });
        closures.push({ x: borderDist, z: lineCoord, yaw: -Math.PI / 2, axis: 'x' });
      }

      // Register solid colliders flush with the visible barricades & overlapping the forest-edge wall
      for (const c of closures) {
        const outSign = c.axis === 'z' ? Math.sign(c.z) : Math.sign(c.x);
        if (c.axis === 'z') {
          this.addCollider(c.x, c.z + outSign * 0.4, this.ROAD + 3.0, 4.0, 4.0);
        } else {
          this.addCollider(c.x + outSign * 0.4, c.z, 4.0, this.ROAD + 3.0, 4.0);
        }
      }

      const toWorld = (c, lx, ly, lz, extraYaw = 0) => {
        const cosY = Math.cos(c.yaw);
        const sinY = Math.sin(c.yaw);
        const wx = c.x + lx * cosY + lz * sinY;
        const wz = c.z - lx * sinY + lz * cosY;
        return { x: wx, y: ly, z: wz, yaw: c.yaw + extraYaw };
      };

      const xf = new THREE.Matrix4();
      const rotQ = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const posV = new THREE.Vector3();
      const unitScale = new THREE.Vector3(1, 1, 1);

      // 1. Concrete Jersey barrier segments (5 across each 16m road) + snow cap
      const jerseyOffsets = [-6.3, -3.15, 0, 3.15, 6.3];
      const jerseyGeo = mergeGeometries([
        placedPart(new THREE.BoxGeometry(2.96, 0.28, 0.78), 0, 0.14, 0),
        placedPart(new THREE.BoxGeometry(2.94, 0.42, 0.54), 0, 0.49, 0),
        placedPart(new THREE.BoxGeometry(2.92, 0.36, 0.30), 0, 0.88, 0)
      ]);
      const jerseyInst = new THREE.InstancedMesh(
        jerseyGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0x94a3b8), roughness: 0.88 }),
        closures.length * jerseyOffsets.length
      );
      const jerseySnowInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.86, 0.08, 0.28),
        new THREE.MeshStandardMaterial({ color: U.C(0xf0f7fd), roughness: 0.94 }),
        closures.length * jerseyOffsets.length
      );
      let jIdx = 0;
      for (const c of closures) {
        for (const ox of jerseyOffsets) {
          const p = toWorld(c, ox, 0, -0.25);
          rotQ.setFromEuler(euler.set(0, p.yaw, 0));
          xf.compose(posV.set(p.x, 0, p.z), rotQ, unitScale);
          jerseyInst.setMatrixAt(jIdx, xf);
          xf.compose(posV.set(p.x, 1.09, p.z), rotQ, unitScale);
          jerseySnowInst.setMatrixAt(jIdx, xf);
          jIdx++;
        }
      }
      jerseyInst.castShadow = true;
      jerseyInst.receiveShadow = true;
      this.group.add(jerseyInst, jerseySnowInst);

      // 2. Angled yellow/black & orange/white striped sawhorse barricades (4 per road)
      const sawhorseLayout = [
        { ox: -5.6, oz: 1.15, ang: 0.16, orange: true },
        { ox: -2.0, oz: 1.25, ang: -0.10, orange: false },
        { ox: 2.0, oz: 1.25, ang: 0.10, orange: false },
        { ox: 5.6, oz: 1.15, ang: -0.16, orange: true }
      ];
      const legGeo = mergeGeometries([
        placedPart(new THREE.BoxGeometry(0.09, 1.16, 0.09).rotateX(0.24), -1.05, 0.56, 0.14),
        placedPart(new THREE.BoxGeometry(0.09, 1.16, 0.09).rotateX(-0.24), -1.05, 0.56, -0.14),
        placedPart(new THREE.BoxGeometry(0.09, 1.16, 0.09).rotateX(0.24), 1.05, 0.56, 0.14),
        placedPart(new THREE.BoxGeometry(0.09, 1.16, 0.09).rotateX(-0.24), 1.05, 0.56, -0.14)
      ]);
      const plankGeo = mergeGeometries([
        placedPart(new THREE.BoxGeometry(2.55, 0.28, 0.08), 0, 0.96, 0),
        placedPart(new THREE.BoxGeometry(2.45, 0.22, 0.08), 0, 0.52, 0)
      ]);
      const totalSawhorses = closures.length * sawhorseLayout.length;
      const halfSawhorses = totalSawhorses / 2;
      const legInst = new THREE.InstancedMesh(
        legGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0x334155), roughness: 0.55, metalness: 0.5 }),
        totalSawhorses
      );
      const orangeTex = makeHazardStripeTexture('#f97316', '#f8fafc');
      const yellowTex = makeHazardStripeTexture('#facc15', '#111827');
      const orangePlankInst = new THREE.InstancedMesh(
        plankGeo,
        new THREE.MeshStandardMaterial({ map: orangeTex, color: orangeTex ? 0xffffff : U.C(0xf97316), roughness: 0.55 }),
        halfSawhorses
      );
      const yellowPlankInst = new THREE.InstancedMesh(
        plankGeo,
        new THREE.MeshStandardMaterial({ map: yellowTex, color: yellowTex ? 0xffffff : U.C(0xfacc15), roughness: 0.55 }),
        halfSawhorses
      );
      let sIdx = 0, oIdx = 0, yIdx = 0;
      for (const c of closures) {
        for (const sh of sawhorseLayout) {
          const p = toWorld(c, sh.ox, 0, sh.oz, sh.ang);
          rotQ.setFromEuler(euler.set(0, p.yaw, 0));
          xf.compose(posV.set(p.x, 0, p.z), rotQ, unitScale);
          legInst.setMatrixAt(sIdx++, xf);
          if (sh.orange) orangePlankInst.setMatrixAt(oIdx++, xf);
          else yellowPlankInst.setMatrixAt(yIdx++, xf);
        }
      }
      legInst.castShadow = true;
      orangePlankInst.castShadow = true;
      yellowPlankInst.castShadow = true;
      this.group.add(legInst, orangePlankInst, yellowPlankInst);

      // 3. Scattered bright orange traffic cones with white reflective collars in front of barricades
      const coneLayout = [
        [-6.6, 2.55], [-4.1, 3.25], [-1.3, 2.75], [1.4, 3.35], [4.2, 2.65], [6.5, 3.15]
      ];
      const totalCones = closures.length * coneLayout.length;
      const coneBaseInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.46),
        new THREE.MeshStandardMaterial({ color: U.C(0x1e293b), roughness: 0.8 }),
        totalCones
      );
      const coneBodyGeo = new THREE.ConeGeometry(0.18, 0.72, 8);
      coneBodyGeo.translate(0, 0.39, 0);
      const coneBodyInst = new THREE.InstancedMesh(
        coneBodyGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0xf97316), roughness: 0.42 }),
        totalCones
      );
      const coneStripeGeo = new THREE.CylinderGeometry(0.085, 0.118, 0.14, 8);
      coneStripeGeo.translate(0, 0.46, 0);
      const coneStripeInst = new THREE.InstancedMesh(
        coneStripeGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0xf8fafc), emissive: U.C(0x666666), roughness: 0.3 }),
        totalCones
      );
      let cIdx = 0;
      for (const c of closures) {
        for (const [ox, oz] of coneLayout) {
          const p = toWorld(c, ox, 0, oz);
          xf.makeTranslation(p.x, 0.03, p.z);
          coneBaseInst.setMatrixAt(cIdx, xf);
          xf.makeTranslation(p.x, 0, p.z);
          coneBodyInst.setMatrixAt(cIdx, xf);
          coneStripeInst.setMatrixAt(cIdx, xf);
          cIdx++;
        }
      }
      coneBodyInst.castShadow = true;
      this.group.add(coneBaseInst, coneBodyInst, coneStripeInst);

      // 4. Glowing amber warning beacon lamps mounted on top of barricades
      const beaconOffsets = [-5.6, 0, 5.6];
      const totalBeacons = closures.length * beaconOffsets.length;
      const beaconBaseInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.24, 0.16, 0.24),
        new THREE.MeshStandardMaterial({ color: U.C(0x1f2937), roughness: 0.5 }),
        totalBeacons
      );
      this.barricadeBeaconMat = new THREE.MeshStandardMaterial({
        color: U.C(0xffb703),
        emissive: U.C(0xff8c00),
        emissiveIntensity: 3.5,
        roughness: 0.2
      });
      const beaconLensInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.22, 8),
        this.barricadeBeaconMat,
        totalBeacons
      );
      let bIdx = 0;
      for (const c of closures) {
        for (const ox of beaconOffsets) {
          const oz = ox === 0 ? -0.25 : 1.15;
          const by = ox === 0 ? 1.18 : 1.18;
          const p = toWorld(c, ox, by, oz);
          xf.makeTranslation(p.x, p.y, p.z);
          beaconBaseInst.setMatrixAt(bIdx, xf);
          xf.makeTranslation(p.x, p.y + 0.18, p.z);
          beaconLensInst.setMatrixAt(bIdx, xf);
          bIdx++;
        }
      }
      this.group.add(beaconBaseInst, beaconLensInst);

      // 5. Prominent "ROAD CLOSED" sign panel mounted on the center barrier of every closed road
      const signPostGeo = mergeGeometries([
        placedPart(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 6), -1.15, 1.175, 0),
        placedPart(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 6), 1.15, 1.175, 0),
        placedPart(new THREE.BoxGeometry(3.12, 1.56, 0.09), 0, 2.02, -0.02)
      ]);
      const signPostInst = new THREE.InstancedMesh(
        signPostGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0x334155), roughness: 0.5, metalness: 0.6 }),
        closures.length
      );
      const signTex = makeRoadClosedTexture();
      const signFaceInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(3.0, 1.44),
        new THREE.MeshStandardMaterial({
          map: signTex,
          color: signTex ? 0xffffff : U.C(0xf97316),
          emissive: U.C(0x222222),
          roughness: 0.45
        }),
        closures.length
      );
      for (let i = 0; i < closures.length; i++) {
        const c = closures[i];
        const p = toWorld(c, 0, 0, -0.25);
        rotQ.setFromEuler(euler.set(0, p.yaw, 0));
        xf.compose(posV.set(p.x, 0, p.z), rotQ, unitScale);
        signPostInst.setMatrixAt(i, xf);
        const pf = toWorld(c, 0, 2.02, -0.20);
        xf.compose(posV.set(pf.x, pf.y, pf.z), rotQ, unitScale);
        signFaceInst.setMatrixAt(i, xf);
      }
      signPostInst.castShadow = true;
      this.group.add(signPostInst, signFaceInst);
    },

    buildStreetFurniture: function () {
      const placedPart = (geo, tx, ty, tz) => ({
        geo,
        matrix: new THREE.Matrix4().makeTranslation(tx, ty, tz)
      });
      const halfRoad = this.ROAD * 0.5;
      const gridLines = this.lines;
      const lampPlacements = [];

      for (let li = 0; li < gridLines.length; li++) {
        const axisPos = gridLines[li];
        for (let seg = 0; seg < gridLines.length - 1; seg++) {
          for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
            const along = gridLines[seg] + halfRoad + 14 + sideIdx * 30;
            if (li !== 0) {
              lampPlacements.push({
                x: axisPos + (sideIdx ? halfRoad + 1 : -halfRoad - 1),
                z: along,
                yaw: sideIdx ? -Math.PI / 2 : Math.PI / 2
              });
            }
            lampPlacements.push({
              x: along,
              z: axisPos + (sideIdx ? halfRoad + 1 : -halfRoad - 1),
              yaw: sideIdx ? Math.PI : 0
            });
          }
        }
      }

      const totalLamps = lampPlacements.length;
      const mastGeo = mergeGeometries([
        placedPart(new THREE.CylinderGeometry(0.09, 0.14, 7.5, 6), 0, 3.75, 0),
        placedPart(new THREE.BoxGeometry(0.12, 0.12, 2.4), 0, 7.4, 1.1),
        placedPart(new THREE.BoxGeometry(0.5, 0.18, 0.9), 0, 7.35, 2.2)
      ]);
      const mastInst = new THREE.InstancedMesh(
        mastGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0x3a3d44), roughness: 0.5, metalness: 0.7 }),
        totalLamps
      );

      const emitterMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc98a });
      if (typeof Env !== 'undefined' && Env.night) Env.night(emitterMat, 8, 0.1);
      const emitterInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.06, 0.75), emitterMat, totalLamps);

      const glowTex = Tex.radial('pool', 'rgba(255,190,120,1)', 'rgba(255,170,90,0)');
      this.poolMat = new THREE.MeshBasicMaterial({
        map: glowTex,
        color: 0xffffff,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0
      });
      const decalInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.poolMat, totalLamps);

      const xf = new THREE.Matrix4();
      const rotQ = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const unitScale = new THREE.Vector3(1, 1, 1);
      const decalScale = new THREE.Vector3(13, 1, 13);
      const posV = new THREE.Vector3();

      this.lampCoronaMat = null;
      this.lampCoronaGroup = null;
      if (U.hasDOM()) {
        const lampCoronaTex = Tex.radial('lampCorona', 'rgba(255,212,145,0.95)', 'rgba(255,175,90,0)');
        this.lampCoronaMat = new THREE.SpriteMaterial({
          map: lampCoronaTex,
          color: 0xffffff,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0
        });
        this.lampCoronaGroup = new THREE.Group();
        this.lampCoronaGroup.visible = false;
      }

      for (let i = 0; i < totalLamps; i++) {
        const spot = lampPlacements[i];
        rotQ.setFromEuler(euler.set(0, spot.yaw, 0));
        xf.compose(posV.set(spot.x, this.CURB, spot.z), rotQ, unitScale);
        mastInst.setMatrixAt(i, xf);
        this.addCollider(spot.x, spot.z, 0.42, 0.42, 7.5);

        const headX = spot.x + Math.sin(spot.yaw) * 2.2;
        const headZ = spot.z + Math.cos(spot.yaw) * 2.2;
        xf.compose(posV.set(headX, 7.22 + this.CURB, headZ), rotQ, unitScale);
        emitterInst.setMatrixAt(i, xf);

        if (this.lampCoronaGroup) {
          const halo = new THREE.Sprite(this.lampCoronaMat);
          halo.position.set(headX, 7.16 + this.CURB, headZ);
          halo.scale.set(2.9, 2.9, 1);
          halo.renderOrder = 4;
          this.lampCoronaGroup.add(halo);
        }

        xf.compose(posV.set(headX, 0.06, headZ), rotQ, decalScale);
        decalInst.setMatrixAt(i, xf);
        this.lamps.push({ x: headX, z: headZ });
      }
      mastInst.castShadow = true;
      decalInst.renderOrder = 2;
      this.group.add(mastInst, emitterInst, decalInst);
      if (this.lampCoronaGroup) this.group.add(this.lampCoronaGroup);

      // Intersection traffic signals
      const signalEntries = [];
      for (const px of gridLines) {
        for (const pz of gridLines) {
          signalEntries.push(
            { x: px - halfRoad - 0.8, z: pz - halfRoad - 0.8, axis: 'z', yaw: 0 },
            { x: px + halfRoad + 0.8, z: pz + halfRoad + 0.8, axis: 'z', yaw: Math.PI },
            { x: px + halfRoad + 0.8, z: pz - halfRoad - 0.8, axis: 'x', yaw: -Math.PI / 2 },
            { x: px - halfRoad - 0.8, z: pz + halfRoad + 0.8, axis: 'x', yaw: Math.PI / 2 }
          );
        }
      }
      const gantryGeo = mergeGeometries([
        placedPart(new THREE.CylinderGeometry(0.1, 0.12, 5, 6), 0, 2.5, 0),
        placedPart(new THREE.BoxGeometry(0.1, 0.1, 4), 0, 5, 2),
        placedPart(new THREE.BoxGeometry(0.45, 1.3, 0.4), 0, 4.4, 3.6)
      ]);
      const gantryInst = new THREE.InstancedMesh(
        gantryGeo,
        new THREE.MeshStandardMaterial({ color: U.C(0x2b2e33), roughness: 0.5, metalness: 0.6 }),
        signalEntries.length
      );
      const lensInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.3, 0.3, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        signalEntries.length
      );
      const initGreen = new THREE.Color(0, 1, 0);

      this.signalCoronaMat = null;
      this.signalCoronaGroup = null;
      if (U.hasDOM()) {
        const sigCoronaTex = Tex.radial('sigCorona', 'rgba(255,244,218,0.82)', 'rgba(255,205,140,0)');
        this.signalCoronaMat = new THREE.SpriteMaterial({
          map: sigCoronaTex,
          color: 0xffffff,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0.25
        });
        this.signalCoronaGroup = new THREE.Group();
      }

      for (let i = 0; i < signalEntries.length; i++) {
        const entry = signalEntries[i];
        rotQ.setFromEuler(euler.set(0, entry.yaw, 0));
        xf.compose(posV.set(entry.x, this.CURB, entry.z), rotQ, unitScale);
        gantryInst.setMatrixAt(i, xf);
        this.addCollider(entry.x, entry.z, 0.42, 0.42, 5.2);

        const sinY = Math.sin(entry.yaw);
        const cosY = Math.cos(entry.yaw);
        const lx = entry.x + sinY * 3.38;
        const ly = 4.4 + this.CURB;
        const lz = entry.z + cosY * 3.38;
        xf.compose(posV.set(lx, ly, lz), rotQ, unitScale);
        lensInst.setMatrixAt(i, xf);
        lensInst.setColorAt(i, initGreen);

        if (this.signalCoronaGroup) {
          const halo = new THREE.Sprite(this.signalCoronaMat);
          halo.position.set(lx, ly, lz);
          halo.scale.set(1.25, 1.25, 1);
          halo.renderOrder = 4;
          this.signalCoronaGroup.add(halo);
        }
      }
      gantryInst.castShadow = true;
      this.signalHeads = lensInst;
      this.signalList = signalEntries;
      this.group.add(gantryInst, lensInst);
      if (this.signalCoronaGroup) this.group.add(this.signalCoronaGroup);

      // Rooftop advertising billboards
      for (const boardInfo of (this.billboards || [])) {
        const faceTex = Tex.billboard(boardInfo.i);
        const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, emissiveMap: faceTex, emissive: 0xffffff, roughness: 0.6 });
        if (Env.night) Env.night(faceMat, 0.9, 0);
        const frameGroup = new THREE.Group();
        const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), faceMat);
        panelMesh.position.y = 5.5;
        const backingMat = new THREE.MeshStandardMaterial({ color: 0x33363c, metalness: 0.6, roughness: 0.5 });
        const backing = new THREE.Mesh(new THREE.BoxGeometry(12.4, 6.4, 0.3), backingMat);
        backing.position.set(0, 5.5, -0.2);
        const leftStrut = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), backingMat);
        leftStrut.position.set(-4, 1.5, -0.2);
        const rightStrut = leftStrut.clone();
        rightStrut.position.x = 4;
        frameGroup.add(panelMesh, backing, leftStrut, rightStrut);
        frameGroup.position.set(boardInfo.x, boardInfo.y, boardInfo.z);
        frameGroup.rotation.y = boardInfo.yaw;
        frameGroup.traverse((node) => { node.castShadow = true; });
        this.group.add(frameGroup);
      }

      // Street-art murals on fenced snow lots
      const muralMaterials = [0, 1, 2, 3].map(
        (id) => new THREE.MeshStandardMaterial({ map: Tex.fenceMural(id), roughness: 0.86, side: THREE.DoubleSide })
      );
      for (const mural of (this.murals || [])) {
        const muralMesh = new THREE.Mesh(new THREE.PlaneGeometry(mural.w, mural.h), muralMaterials[Math.abs(mural.i) % 4]);
        muralMesh.position.set(mural.x, mural.y, mural.z);
        muralMesh.rotation.y = mural.yaw;
        this.group.add(muralMesh);
      }

      // Flashing rooftop aviation beacons
      const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.2) });
      this.beacons = [];
      for (const item of this.anim) {
        if (item.type !== 'beacon') continue;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), beaconMat);
        bulb.position.set(item.x, item.y, item.z);
        this.group.add(bulb);
        this.beacons.push(bulb);
      }

      // Snow-topped timber benches along Frost Harbor beach
      const coastalBenches = this.shoreBenches || [];
      for (let i = coastalBenches.length - 1; i >= 0; i--) if (this.onRunUp(coastalBenches[i].x, coastalBenches[i].z)) coastalBenches.splice(i, 1);
      if (coastalBenches.length) {
        const plankInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1.9, 0.12, 0.58),
          new THREE.MeshStandardMaterial({ color: U.C(0x523b2c), roughness: 0.9 }),
          coastalBenches.length
        );
        const capInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1.86, 0.06, 0.52),
          new THREE.MeshStandardMaterial({ color: U.C(0xedf6fc), roughness: 0.92 }),
          coastalBenches.length
        );
        const baseInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1.6, 0.45, 0.45),
          new THREE.MeshStandardMaterial({ color: U.C(0x28323d), roughness: 0.6, metalness: 0.5 }),
          coastalBenches.length
        );

        for (let i = 0; i < coastalBenches.length; i++) {
          const spot = coastalBenches[i];
          const elev = this.groundAt(spot.x, spot.z);
          xf.makeTranslation(spot.x, elev + 0.48, spot.z);
          plankInst.setMatrixAt(i, xf);
          xf.makeTranslation(spot.x, elev + 0.56, spot.z);
          capInst.setMatrixAt(i, xf);
          xf.makeTranslation(spot.x, elev + 0.22, spot.z);
          baseInst.setMatrixAt(i, xf);
          this.addCollider(spot.x, spot.z, 2.0, 0.72, 0.82);
          this.benches.push({ x: spot.x, z: spot.z + 0.15, yaw: 0, occupied: false });
        }
        plankInst.castShadow = true;
        this.group.add(plankInst, capInst, baseInst);
      }

      // Instanced sidewalk clutter: fire hydrants, metal trash bins & sheltered bus stops
      const hydrants = [];
      const trashBins = [];
      const busStops = [];
      const halfBlock = this.BLOCK * 0.5;
      const curbInset = halfBlock - 0.92;
      const shelterInset = halfBlock - 1.95;

      for (const blk of this.blocks) {
        const isReservedShop = !!RESERVED_QUADRANTS[`${blk.gx},${blk.gz}`];
        const isOpenPlaza = blk.type === 'iceplaza' || blk.type === 'park';

        // Classic red fire hydrants near opposite sidewalk corners (away from traffic signals & shop fronts)
        hydrants.push({ x: blk.cx - curbInset, z: blk.cz - 22, yaw: Math.PI / 2 });
        if (!isReservedShop) {
          hydrants.push({ x: blk.cx + 22, z: blk.cz + curbInset, yaw: 0 });
        } else {
          hydrants.push({ x: blk.cx + curbInset, z: blk.cz - 22, yaw: -Math.PI / 2 });
        }

        // Metal trash bins along mid-block curb edges (well clear of lamps at ±15)
        trashBins.push({ x: blk.cx - 6.5, z: blk.cz - curbInset, yaw: Math.PI });
        if (!isReservedShop) {
          trashBins.push({ x: blk.cx + curbInset, z: blk.cz + 6.5, yaw: -Math.PI / 2 });
        } else {
          trashBins.push({ x: blk.cx - curbInset, z: blk.cz + 6.5, yaw: Math.PI / 2 });
        }

        // Sheltered bus stops on non-reserved, non-plaza blocks along city avenues
        if (!isReservedShop && !isOpenPlaza && (blk.gx + blk.gz) % 3 === 0) {
          if ((blk.gx + blk.gz) % 2 === 0) {
            busStops.push({ x: blk.cx, z: blk.cz - shelterInset, yaw: Math.PI });
          } else {
            busStops.push({ x: blk.cx - shelterInset, z: blk.cz, yaw: -Math.PI / 2 });
          }
        }
      }

      if (hydrants.length) {
        const hydrantBodyGeo = mergeGeometries([
          placedPart(new THREE.CylinderGeometry(0.20, 0.22, 0.10, 8), 0, 0.05, 0),
          placedPart(new THREE.CylinderGeometry(0.15, 0.17, 0.62, 8), 0, 0.40, 0),
          placedPart(new THREE.SphereGeometry(0.15, 8, 6), 0, 0.72, 0),
          placedPart(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6).rotateZ(Math.PI / 2), 0, 0.54, 0),
          placedPart(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6).rotateX(Math.PI / 2), 0, 0.52, 0.15)
        ]);
        const hydrantInst = new THREE.InstancedMesh(
          hydrantBodyGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xc82333), roughness: 0.45, metalness: 0.25 }),
          hydrants.length
        );
        const snowCapGeo = new THREE.SphereGeometry(0.16, 8, 5);
        snowCapGeo.scale(1.06, 0.46, 1.06);
        const hydrantSnowInst = new THREE.InstancedMesh(
          snowCapGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xedf6fc), roughness: 0.92 }),
          hydrants.length
        );
        for (let i = 0; i < hydrants.length; i++) {
          const h = hydrants[i];
          rotQ.setFromEuler(euler.set(0, h.yaw, 0));
          xf.compose(posV.set(h.x, this.CURB, h.z), rotQ, unitScale);
          hydrantInst.setMatrixAt(i, xf);
          xf.compose(posV.set(h.x, this.CURB + 0.80, h.z), rotQ, unitScale);
          hydrantSnowInst.setMatrixAt(i, xf);
          this.addCollider(h.x, h.z, 0.44, 0.44, 0.9);
        }
        hydrantInst.castShadow = true;
        this.group.add(hydrantInst, hydrantSnowInst);
      }

      if (trashBins.length) {
        const binBodyGeo = mergeGeometries([
          placedPart(new THREE.CylinderGeometry(0.25, 0.21, 0.84, 8), 0, 0.42, 0),
          placedPart(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 8), 0, 0.84, 0),
          placedPart(new THREE.BoxGeometry(0.46, 0.22, 0.36), 0, 0.96, -0.04)
        ]);
        const binInst = new THREE.InstancedMesh(
          binBodyGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0x334155), roughness: 0.48, metalness: 0.62 }),
          trashBins.length
        );
        const binSnowInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(0.44, 0.06, 0.34),
          new THREE.MeshStandardMaterial({ color: U.C(0xeaf4fc), roughness: 0.92 }),
          trashBins.length
        );
        for (let i = 0; i < trashBins.length; i++) {
          const b = trashBins[i];
          rotQ.setFromEuler(euler.set(0, b.yaw, 0));
          xf.compose(posV.set(b.x, this.CURB, b.z), rotQ, unitScale);
          binInst.setMatrixAt(i, xf);
          xf.compose(posV.set(b.x, this.CURB + 1.09, b.z), rotQ, unitScale);
          binSnowInst.setMatrixAt(i, xf);
          this.addCollider(b.x, b.z, 0.54, 0.54, 1.1);
        }
        binInst.castShadow = true;
        this.group.add(binInst, binSnowInst);
      }

      if (busStops.length) {
        const frameGeo = mergeGeometries([
          placedPart(new THREE.BoxGeometry(0.11, 2.52, 0.11), -1.72, 1.26, -0.66),
          placedPart(new THREE.BoxGeometry(0.11, 2.52, 0.11), 1.72, 1.26, -0.66),
          placedPart(new THREE.BoxGeometry(0.11, 2.52, 0.11), -1.72, 1.26, 0.66),
          placedPart(new THREE.BoxGeometry(0.11, 2.52, 0.11), 1.72, 1.26, 0.66),
          placedPart(new THREE.BoxGeometry(3.66, 0.14, 1.56), 0, 2.54, 0),
          placedPart(new THREE.BoxGeometry(3.44, 0.08, 0.08), 0, 0.24, -0.66),
          placedPart(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), 2.15, 1.4, 0.45),
          placedPart(new THREE.BoxGeometry(0.46, 0.56, 0.06), 2.15, 2.55, 0.45)
        ]);
        const glassGeo = mergeGeometries([
          placedPart(new THREE.BoxGeometry(3.32, 2.15, 0.05), 0, 1.36, -0.66),
          placedPart(new THREE.BoxGeometry(0.05, 2.15, 1.20), -1.72, 1.36, 0),
          placedPart(new THREE.BoxGeometry(0.05, 2.15, 1.20), 1.72, 1.36, 0)
        ]);
        const roofSnowGeo = new THREE.BoxGeometry(3.74, 0.14, 1.64);
        const benchSeatGeo = new THREE.BoxGeometry(2.35, 0.10, 0.44);

        const shelterFrameInst = new THREE.InstancedMesh(
          frameGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0x26303c), roughness: 0.44, metalness: 0.65 }),
          busStops.length
        );
        const shelterGlassInst = new THREE.InstancedMesh(
          glassGeo,
          new THREE.MeshStandardMaterial({
            color: U.C(0xb8dcf2),
            roughness: 0.16,
            metalness: 0.25,
            transparent: true,
            opacity: 0.42
          }),
          busStops.length
        );
        const shelterSnowInst = new THREE.InstancedMesh(
          roofSnowGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0xedf6fc), roughness: 0.92 }),
          busStops.length
        );
        const shelterBenchInst = new THREE.InstancedMesh(
          benchSeatGeo,
          new THREE.MeshStandardMaterial({ color: U.C(0x6b4c35), roughness: 0.85 }),
          busStops.length
        );

        for (let i = 0; i < busStops.length; i++) {
          const st = busStops[i];
          rotQ.setFromEuler(euler.set(0, st.yaw, 0));
          xf.compose(posV.set(st.x, this.CURB, st.z), rotQ, unitScale);
          shelterFrameInst.setMatrixAt(i, xf);
          shelterGlassInst.setMatrixAt(i, xf);

          xf.compose(posV.set(st.x, this.CURB + 2.66, st.z), rotQ, unitScale);
          shelterSnowInst.setMatrixAt(i, xf);

          const bx = st.x - Math.sin(st.yaw) * 0.34;
          const bz = st.z - Math.cos(st.yaw) * 0.34;
          xf.compose(posV.set(bx, this.CURB + 0.50, bz), rotQ, unitScale);
          shelterBenchInst.setMatrixAt(i, xf);

          const isRotatedZ = Math.abs(Math.sin(st.yaw)) > 0.7;
          this.addCollider(st.x, st.z, isRotatedZ ? 1.55 : 3.65, isRotatedZ ? 3.65 : 1.55, 2.75);
        }
        shelterFrameInst.castShadow = true;
        shelterSnowInst.castShadow = true;
        this.group.add(shelterFrameInst, shelterGlassInst, shelterSnowInst, shelterBenchInst);
      }
    },

    // ---------------- materials & shaders ----------------
    paneGlass(material) {
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            #ifdef USE_UV
              vec2 tileCoord = floor(vUv * 8.0);
              vec2 tileFrac = fract(vUv * 8.0);
              vec3 tileHash = fract(sin(vec3(
                dot(tileCoord, vec2(127.1, 311.7)),
                dot(tileCoord, vec2(269.5, 183.3)),
                dot(tileCoord, vec2(419.2, 371.9))
              )) * 43758.5453);
              float glassArea = step(0.06, tileFrac.x) * step(tileFrac.x, 0.94)
                * step(0.05, tileFrac.y) * step(tileFrac.y, 0.95);
              roughnessFactor = mix(0.42, clamp(roughnessFactor + tileHash.z * tileHash.z * 0.22, 0.03, 1.0), glassArea);
              diffuseColor.rgb *= mix(1.0, 0.7 + 0.5 * tileHash.x, glassArea);
            #endif`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
            #ifdef USE_UV
              vec3 worldGlassN = inverseTransformDirection(normal, viewMatrix);
              vec3 worldGlassT = normalize(cross(vec3(0.0, 1.0, 0.0), worldGlassN) + vec3(1e-4, 0.0, 0.0));
              worldGlassN = normalize(worldGlassN + (worldGlassT * (tileHash.x - 0.5) + vec3(0.0, 1.0, 0.0) * (tileHash.y - 0.5)) * 0.14 * glassArea);
              normal = normalize((viewMatrix * vec4(worldGlassN, 0.0)).xyz);
            #endif`
          );
      };
      return material;
    },

    makeMaterials() {
      const makeStd = (opts) => new THREE.MeshStandardMaterial(opts);
      const optTex = (t) => t || null;
      const hasNightHook = typeof Env !== 'undefined' && Env.night;

      const makeFacade = (kind, overrides) => {
        const maps = Tex.facade(kind) || {};
        const mat = makeStd(Object.assign({
          map: optTex(maps.map),
          normalMap: optTex(maps.normal),
          emissiveMap: optTex(maps.emissive),
          emissive: new THREE.Color(0.65, 0.56, 0.44),
          vertexColors: true,
          roughness: 0.78,
          metalness: 0.0
        }, overrides));
        if (mat.normalMap) mat.normalScale.set(0.8, 0.8);
        return hasNightHook ? Env.night(mat, kind === 'shop' ? 1.3 : 1.0, 0.0) : mat;
      };

      const makeBeacon = (hex) => {
        const mat = makeStd({ color: 0x111111, emissive: U.C(hex), roughness: 0.4 });
        return hasNightHook ? Env.night(mat, 6, 1.2) : mat;
      };

      const roadTex = Tex.road();
      const crossTex = Tex.intersection();
      const walkTex = Tex.sidewalk();
      const shoreTex = Tex.sand();

      this.mats = {
        ground: makeStd({ map: optTex(Tex.grass()), color: U.C(0xc2d3e3), roughness: 0.95, vertexColors: true }),
        grass: makeStd({ map: optTex(Tex.grass()), color: U.C(0xbccfe0), roughness: 0.96, vertexColors: true }),
        road: makeStd({ map: optTex(roadTex), normalMap: roadTex ? roadTex.userData.normal : null, roughness: 0.72, metalness: 0.08, vertexColors: true }),
        isect: makeStd({ map: optTex(crossTex), normalMap: crossTex ? crossTex.userData.normal : null, roughness: 0.72, metalness: 0.08, vertexColors: true }),
        sidewalk: makeStd({ map: optTex(walkTex), normalMap: walkTex ? walkTex.userData.normal : null, color: U.C(0xdce8f4), roughness: 0.88, vertexColors: true }),
        sand: makeStd({ map: optTex(shoreTex), normalMap: shoreTex ? shoreTex.userData.normal : null, color: U.C(0xc4d6e6), roughness: 0.95, vertexColors: true }),
        roof: makeStd({ map: optTex(Tex.roof()), color: U.C(0xeaf4fc), roughness: 0.94, vertexColors: true }),
        glass: this.paneGlass(makeFacade('glass', { roughness: 0.08, metalness: 0.9, envMapIntensity: 1.4 })),
        apartment: makeFacade('apartment', { roughness: 0.85 }),
        shop: makeFacade('shop', { roughness: 0.6 }),
        trim: makeStd({ color: U.C(0xe8f3fc), roughness: 0.6, vertexColors: true }),
        metal: makeStd({ color: U.C(0x6d7d8c), roughness: 0.35, metalness: 0.8, vertexColors: true }),
        wood: makeStd({ color: U.C(0x6d7f90), roughness: 0.9, vertexColors: true }),
        front: Dressing.material(true),
        home: Houses.material(),
        beaconIce: makeBeacon(0x38bdf8),
        beaconSky: makeBeacon(0x7dd3fc),
        beaconViolet: makeBeacon(0x818cf8),
        beaconFrost: makeBeacon(0xe0f2fe)
      };

      this.mats.homeFine = this.mats.home;

      const roadMat = this.mats.road;
      if (roadMat.normalMap) roadMat.normalScale.set(0.35, 0.35);
    },

    // ---------------- master city build ----------------
    build(targetScene, preset = 'high') {
      const rootGroup = new THREE.Group();
      this.group = rootGroup;
      this.colliders = [];
      this.floors = [];
      this.benches = [];
      this.ramps = [];
      this.blocks = [];
      this.lots = [];
      this.pines = [];
      this.lamps = [];
      this.signals = [];
      this.billboards = [];
      this.murals = [];
      this.gardenShrubs = [];
      this.chimneys = [];
      this.gardenMounds = [];
      this.gardenLanterns = [];
      this.houseBins = [];
      this.barricadeBeaconMat = null;
      this.pier = null;
      this.anim = [];

      this.rnd = U.seeded(2026);
      const totalSpan = this.GRID * this.CELL;
      this.half = totalSpan * 0.5;
      this.span = totalSpan;
      this.shoreX = -(this.half + 92);
      this.quality = preset;

      this.lines = [];
      for (let i = 0; i <= this.GRID; i++) {
        this.lines.push(-this.half + i * this.CELL);
      }

      const city = this;
      city.makeMaterials();
      Coast.materials(city.mats);

      const batchMap = (this.batches = {});
      const getBatch = (key) => batchMap[key] || (batchMap[key] = new GeoBatch());

      this.buildGround(getBatch);
      this.buildRoads(getBatch);
      for (let gx = 0; gx < this.GRID; gx++) {
        for (let gz = 0; gz < this.GRID; gz++) {
          this.buildBlock(gx, gz, getBatch);
        }
      }
      this.buildShore(getBatch);
      this.buildStuntRamps();
      this.buildMountains();

      for (const key in batchMap) {
        if (!batchMap[key].count) continue;
        const batchMesh = new THREE.Mesh(batchMap[key].build(), this.mats[key]);
        batchMesh.receiveShadow = true;
        batchMesh.castShadow = !FLAT_BATCH_KEYS.has(key);
        batchMesh.name = 'batch_' + key;
        rootGroup.add(batchMesh);
      }

      Coast.dress(rootGroup);
      city.buildStreetFurniture();
      Coast.promenade(rootGroup);
      this.buildPines();
      this.buildGardenProps();
      this.buildBorderForest();
      this.buildBorderBarricades();

      if (typeof Water !== 'undefined' && typeof Env !== 'undefined' && Env.uniforms) {
        Water.build(rootGroup, this.shoreX, totalSpan);
      }
      if (typeof ViewBudget !== 'undefined') ViewBudget.splitCity(rootGroup, new Set([this.signalHeads]));
      targetScene.add(rootGroup);
      return rootGroup;
    }
  };
})();
