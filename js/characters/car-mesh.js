// Frost City vehicle specifications, procedural chassis geometry, and trim assembly.

const CAR_COLORS = [
  0x0ea5e9, 0xe2eef8, 0x1e3a5f, 0x38bdf8, 0xc8d8e6,
  0x0f172a, 0xdc2626, 0x14532d, 0x6366f1, 0x334155,
  0x0284c7, 0xf1f5f9, 0x0d9488
];

const VEHICLE_TYPES = { // Frost City vehicle catalog
  sport: {
    name: 'Glacier GT',
    L: 4.4, W: 1.9, c: 0.14, wr: 0.34, wb: 2.56,
    hf: 0.64, H: 0.8, hr: 0.84, cowl: 0.5,
    roofF: -0.3, roofR: -1.05, roofY: 1.18, deck: -1.9,
    maxSpeed: 68, accel: 14, grip: 1.3, mass: 1250, rwd: true
  },
  coupe: {
    name: 'Frostline R8',
    L: 4.5, W: 1.94, c: 0.13, wr: 0.34, wb: 2.62,
    hf: 0.62, H: 0.8, hr: 0.85, cowl: 0.56,
    roofF: -0.22, roofR: -1.12, roofY: 1.17, deck: -1.96,
    maxSpeed: 72, accel: 15.2, grip: 1.34, mass: 1280, rwd: true
  },
  rally: {
    name: 'Subzero Evo',
    L: 4.45, W: 1.95, c: 0.18, wr: 0.35, wb: 2.60,
    hf: 0.74, H: 0.92, hr: 0.94, cowl: 0.66,
    roofF: 0.08, roofR: -0.96, roofY: 1.36, deck: -1.68,
    maxSpeed: 70, accel: 16.0, grip: 1.48, mass: 1320, rwd: false
  },
  hyper: {
    name: 'Cryo V12',
    L: 4.65, W: 2.04, c: 0.11, wr: 0.35, wb: 2.70,
    hf: 0.52, H: 0.72, hr: 0.80, cowl: 0.74,
    roofF: -0.08, roofR: -0.92, roofY: 1.08, deck: -2.02,
    maxSpeed: 82, accel: 18.5, grip: 1.44, mass: 1180, rwd: true
  },
  apex: {
    name: 'Yeti Phantom GT',
    L: 4.72, W: 2.08, c: 0.10, wr: 0.35, wb: 2.74,
    hf: 0.50, H: 0.70, hr: 0.78, cowl: 0.78,
    roofF: -0.06, roofR: -0.94, roofY: 1.06, deck: -2.08,
    maxSpeed: 88, accel: 20.0, grip: 1.52, mass: 1140, rwd: true
  },
  sedan: {
    name: 'Tundra',
    L: 4.6, W: 1.82, c: 0.22, wr: 0.33, wb: 2.7,
    hf: 0.8, H: 0.96, hr: 0.94, cowl: 0.72,
    roofF: 0.2, roofR: -0.95, roofY: 1.42, deck: -1.55,
    maxSpeed: 52, accel: 9.5, grip: 1.12, mass: 1350
  },
  muscle: {
    name: 'Avalanche',
    L: 4.9, W: 1.88, c: 0.2, wr: 0.34, wb: 2.85,
    hf: 0.86, H: 0.94, hr: 0.92, cowl: 0.55,
    roofF: 0.05, roofR: -0.95, roofY: 1.33, deck: -1.5,
    maxSpeed: 60, accel: 12.5, grip: 1.05, mass: 1500, rwd: true
  },
  suv: {
    name: 'Blizzard 4x4',
    L: 4.8, W: 1.96, c: 0.36, wr: 0.4, wb: 2.85,
    hf: 1.08, H: 1.22, hr: 1.2, cowl: 0.95,
    roofF: 0.4, roofR: -2.05, roofY: 1.86, deck: -2.25,
    maxSpeed: 48, accel: 9, grip: 1.02, mass: 2100
  },
  van: {
    name: 'Snowcat',
    L: 5.0, W: 2.0, c: 0.3, wr: 0.36, wb: 3.0,
    hf: 1.0, H: 1.15, hr: 1.2, cowl: 1.55,
    roofF: 1.1, roofR: -2.42, roofY: 2.15, deck: -2.48,
    maxSpeed: 42, accel: 7.5, grip: 0.95, mass: 2300
  },
  police: {
    name: 'Frost Patrol',
    L: 4.7, W: 1.86, c: 0.2, wr: 0.34, wb: 2.75,
    hf: 0.82, H: 0.98, hr: 0.95, cowl: 0.72,
    roofF: 0.2, roofR: -0.95, roofY: 1.43, deck: -1.55,
    maxSpeed: 64, accel: 13, grip: 1.25, mass: 1500
  },
  taxi: {
    name: 'Ice Cab',
    L: 4.6, W: 1.82, c: 0.22, wr: 0.33, wb: 2.7,
    hf: 0.8, H: 0.96, hr: 0.94, cowl: 0.72,
    roofF: 0.2, roofR: -0.95, roofY: 1.42, deck: -1.55,
    maxSpeed: 50, accel: 9.5, grip: 1.1, mass: 1350
  }
};

const FROST_PLATES = ['YETI 01', 'FROST 9', 'SNOW 24', 'GYA 777', 'ALPINE 3', 'LOFI 88', 'ICE 404', 'PATROL'];
const STREET_PLATES = 5; // the last three belong to Lofi, Kaine and Frost Patrol
const LATERAL_SIDES = [-1, 1];

// Helper: build a translated box descriptor compatible with mergeGeometries.
function makeBoxPart(sx, sy, sz, px, py, pz) {
  return {
    geo: new THREE.BoxGeometry(sx, sy, sz),
    matrix: new THREE.Matrix4().makeTranslation(px, py, pz)
  };
}

// Helper: extrude a smooth tube along an array of [x, y, z] tuples.
function makeTubePart(coords, radius, tubularSegs = 18, radialSegs = 7) {
  const vecs = coords.map(pt => new THREE.Vector3(pt[0], pt[1], pt[2]));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vecs), tubularSegs, radius, radialSegs);
}

// Helper: instantiate a shadow-configured mesh and mount it on a parent node.
function mountMesh(geometry, material, parent, castShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const VehicleKit = { // Frost City procedural vehicle builder
  geoCache: {},
  mats: null,
  _plateCounter: 0,

  // Volumetric headlight beam cone with vertex-color falloff toward +Z.
  coneGeo() {
    if (this._cone != null) return this._cone;
    const beam = new THREE.ConeGeometry(2.6, 14, 18, 4, true);
    beam.translate(0, -7, 0);
    beam.rotateX(-Math.PI / 2);

    const posAttr = beam.attributes.position;
    const colors = [];
    for (let idx = 0; idx < posAttr.count; idx++) {
      const atten = Math.pow(1 - U.clamp(posAttr.getZ(idx) / 14, 0, 1), 3) * 0.075;
      colors.push(atten, atten * 0.95, atten * 0.85);
    }
    beam.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this._cone = beam;
    return beam;
  },

  // Shared PBR material palette for vehicle glass, trim, tires, rims, and lamps.
  shared() {
    if (this.mats != null) return this.mats;
    const palette = {
      glass: new THREE.MeshStandardMaterial({
        color: U.C(0x617786), metalness: 0.78, roughness: 0.1, envMapIntensity: 0.95
      }),
      trim: new THREE.MeshStandardMaterial({
        color: U.C(0x16171a), roughness: 0.55, metalness: 0.3
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: U.C(0xdfe3e8), roughness: 0.12, metalness: 1.0
      }),
      tire: new THREE.MeshStandardMaterial({
        color: U.C(0x1a1a1c), roughness: 0.92
      }),
      rim: new THREE.MeshStandardMaterial({
        color: U.C(0xc9ccd2), roughness: 0.22, metalness: 0.95
      }),
      head: new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: 0xfff1d6, roughness: 0.1
      }),
      cone: new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: 0, side: THREE.DoubleSide
      }),
      burnt: new THREE.MeshStandardMaterial({
        color: 0x141414, roughness: 0.95
      }),
      burntGlass: new THREE.MeshStandardMaterial({
        color: 0x0b0e12, roughness: 0.86, metalness: 0.14
      }),
      burntChrome: new THREE.MeshStandardMaterial({
        color: 0x1e2024, roughness: 0.78, metalness: 0.35
      }),
      engine: new THREE.MeshStandardMaterial({
        color: U.C(0x23272e), roughness: 0.48, metalness: 0.78
      })
    };
    if (typeof Env !== 'undefined' && Env.night) Env.night(palette.head, 8, 0.36);
    this.mats = palette;
    return palette;
  },

  // Stitch ordered cross-section rings along the chassis axis into a BufferGeometry.
  loft(rings, closed = true) {
    const verts = [];
    const indices = [];
    const ringLen = rings[0].length;

    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      for (let k = 0; k < ringLen; k++) {
        const pt = ring[k];
        verts.push(pt[0], pt[1], pt[2]);
        if (r > 0 && (closed || k < ringLen - 1)) {
          const curr = r * ringLen + k;
          const next = r * ringLen + ((k + 1) % ringLen);
          indices.push(curr - ringLen, curr, next, curr - ringLen, next, next - ringLen);
        }
      }
    }

    if (closed) {
      const endIndices = [0, rings.length - 1];
      for (let e = 0; e < endIndices.length; e++) {
        const capIdx = endIndices[e];
        const capRing = rings[capIdx];
        const baseVert = verts.length / 3;
        for (let k = 0; k < capRing.length; k++) {
          verts.push(capRing[k][0], capRing[k][1], capRing[k][2]);
        }
        for (let k = 1; k < ringLen - 1; k++) {
          if (capIdx) indices.push(baseVert, baseVert + k + 1, baseVert + k);
          else indices.push(baseVert, baseVert + k, baseVert + k + 1);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  },

  // Build and cache core sculpted meshes (body, greenhouse, roof, pillars, wheel, panel gaps).
  geos(typeKey) {
    if (this.geoCache[typeKey]) return this.geoCache[typeKey];

    const spec = VEHICLE_TYPES[typeKey];
    const halfW = spec.W * 0.5;
    const halfL = spec.L * 0.5;
    const archR = spec.wr + 0.047;

    // Sample Z-slices densely around wheel arches and nose/tail tapers.
    const zSamples = [];
    for (let i = 0; i <= 48; i++) zSamples.push(halfL * (i / 24 - 1));
    for (const endSign of [-1, 1]) {
      for (let i = 0; i <= 18; i++) {
        zSamples.push(endSign * spec.wb * 0.5 + archR * Math.cos((i * Math.PI) / 18));
      }
      zSamples.push(endSign * halfL * 0.99, endSign * halfL * 0.965);
    }
    const sortedZ = Array.from(new Set(zSamples)).sort((a, b) => a - b);

    const bodyRings = [];
    for (let i = 0; i < sortedZ.length; i++) {
      const zPos = sortedZ[i];
      const distAxle = Math.abs(Math.abs(zPos) - spec.wb * 0.5);
      const flare = Math.exp(-distAxle * distAxle * 5);
      const frontBlend = U.smooth(spec.cowl, halfL, zPos);
      const rearBlend = U.smooth(spec.deck, -halfL, zPos);
      const tipCurve = Math.pow(Math.abs(zPos / halfL), 16);

      const sectionW = halfW * (0.96 + 0.04 * flare - 0.11 * tipCurve - 0.032 * frontBlend);
      const beltY = spec.H + (spec.hf - spec.H) * frontBlend + (spec.hr - spec.H) * rearBlend - tipCurve * 0.045;
      const sillY = distAxle <= archR + 1e-6
        ? spec.wr + Math.sqrt(Math.max(0, archR * archR - distAxle * distAxle))
        : spec.c + 0.045 * tipCurve;
      const shoulderY = Math.max(sillY + 0.066, beltY + 0.078 * flare - 0.035);

      const profile = [
        [0.79, sillY],
        [0.94, sillY],
        [0.97, sillY + 0.018],
        [0.99, U.lerp(sillY, shoulderY, 0.26)],
        [0.975, U.lerp(sillY, shoulderY, 0.56)],
        [0.998, U.lerp(sillY, shoulderY, 0.83)],
        [1.0, shoulderY - 0.034],
        [0.989, shoulderY],
        [0.938, shoulderY + 0.032],
        [0.81, shoulderY + 0.042],
        [0.74, beltY + 0.026],
        [0.66, beltY + 0.023],
        [0.38, beltY + 0.045]
      ];
      const rightHalf = profile.map(pt => [pt[0] * sectionW, pt[1], zPos]);
      const leftHalf = rightHalf.slice().reverse().map(pt => [-pt[0], pt[1], pt[2]]);
      bodyRings.push([...rightHalf, [0, beltY + 0.053, zPos], ...leftHalf].reverse());
    }

    const bodyGeo = this.loft(bodyRings, true);

    // Panel seam grooves for hood edges and door shuts.
    const seamGeos = [];
    for (const side of LATERAL_SIDES) {
      const hoodPts = bodyRings
        .filter(ring => ring[0][2] > spec.cowl + 0.05)
        .map(ring => new THREE.Vector3(side * Math.abs(ring[11][0]), ring[11][1] + 0.002, ring[11][2]));
      seamGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoodPts), 32, 0.0045, 5));

      for (const doorSign of [-1, 1]) {
        const doorZ = doorSign * (spec.wb * 0.5 - spec.wr - 0.14);
        const nearest = bodyRings.reduce((best, ring) =>
          Math.abs(ring[0][2] - doorZ) < Math.abs(best[0][2] - doorZ) ? ring : best
        );
        const doorPts = nearest.slice(2, 9).map(pt => new THREE.Vector3(side * (Math.abs(pt[0]) + 0.002), pt[1], doorZ));
        seamGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(doorPts), 12, 0.005, 5));
      }
    }

    // Greenhouse cabin, roof cap, and A/B/C pillars.
    const cabinRings = [];
    const roofRings = [];
    const pillarGeos = [];
    const zBack = spec.deck;
    const zFront = spec.cowl;

    for (let i = 0; i <= 32; i++) {
      const zPos = U.lerp(zBack, zFront, i / 32);
      const crownBlend = Math.min(1, (zPos - zBack) / (spec.roofR - zBack), (zFront - zPos) / (zFront - spec.roofF));
      const topY = spec.H + 0.035 + (spec.roofY - spec.H - 0.035) * crownBlend;
      const baseW = halfW * (0.845 - 0.06 * Math.pow(i / 16 - 1, 2));
      const roofW = baseW * (1 - 0.18 * crownBlend);
      const baseY = spec.H - 0.025;

      const ring = [
        [-baseW, baseY, zPos],
        [-baseW * 0.995, baseY + 0.055, zPos],
        [-roofW - 0.027, topY - 0.058, zPos],
        [-roofW, topY - 0.026, zPos],
        [-roofW * 0.87, topY, zPos],
        [0, topY + 0.018, zPos],
        [roofW * 0.87, topY, zPos],
        [roofW, topY - 0.026, zPos],
        [roofW + 0.027, topY - 0.058, zPos],
        [baseW * 0.995, baseY + 0.055, zPos],
        [baseW, baseY, zPos]
      ];
      cabinRings.push(ring);
      if (crownBlend > 0.9) {
        roofRings.push(ring.slice(3, 8).map(pt => [pt[0] * 1.025, pt[1] + 0.012, pt[2]]));
      }
    }

    const isPillarless = typeKey === 'sport' || typeKey === 'coupe' || typeKey === 'hyper' || typeKey === 'apex';
    for (const side of LATERAL_SIDES) {
      const railPts = cabinRings
        .filter(ring => ring[5][1] >= spec.roofY - 0.035)
        .map(ring => new THREE.Vector3(side * Math.abs(ring[3][0]), ring[3][1], ring[3][2]));

      if (!isPillarless && railPts.length > 0) {
        const bTop = railPts[Math.floor(railPts.length * 0.61)];
        const bBot = new THREE.Vector3(side * halfW * 0.85, spec.H, bTop.z);
        pillarGeos.push(new THREE.TubeGeometry(new THREE.LineCurve3(bTop, bBot), 1, 0.04, 6));
      }
      railPts.unshift(new THREE.Vector3(side * halfW * 0.795, spec.H + 0.025, zBack));
      railPts.push(new THREE.Vector3(side * halfW * 0.79, spec.H + 0.025, zFront));
      pillarGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 28, 0.037, 8, false));
    }

    // Tire carcass + 10-spoke alloy wheel rim.
    const tireGeo = mergeGeometries([
      new THREE.CylinderGeometry(spec.wr, spec.wr, 0.228, 36).rotateZ(Math.PI / 2),
      ...[-1, 1].map(side =>
        new THREE.TorusGeometry(spec.wr - 0.048, 0.046, 8, 36).rotateY(Math.PI / 2).translate(side * 0.103, 0, 0)
      )
    ]);

    const rimParts = [
      new THREE.TorusGeometry(spec.wr * 0.735, 0.013, 6, 36).rotateY(Math.PI / 2).translate(0.149, 0, 0),
      new THREE.CylinderGeometry(0.051, 0.051, 0.056, 16).rotateZ(Math.PI / 2).translate(0.135, 0, 0)
    ];
    for (let spoke = 0; spoke < 10; spoke++) {
      const angle = (spoke / 5) * Math.PI;
      rimParts.push({
        geo: new THREE.BoxGeometry(0.026, spec.wr * 0.65, 0.026).translate(0, spec.wr * 0.4, 0).rotateX(angle),
        matrix: new THREE.Matrix4().makeTranslation(0.14, 0, 0)
      });
    }

    const bundle = {
      body: bodyGeo,
      glass: this.loft(cabinRings, true),
      roof: this.loft(roofRings, false),
      pillars: mergeGeometries(pillarGeos),
      tire: tireGeo,
      rim: mergeGeometries(rimParts),
      gaps: mergeGeometries(seamGeos)
    };
    this.geoCache[typeKey] = bundle;
    return bundle;
  },

  // Populate shared trim, chrome, headlamp, and taillamp geometries on a type's cache entry.
  _ensureExteriorGeos(typeKey, spec, geoSet) {
    if (geoSet.trim) return;
    const halfL = spec.L * 0.5;
    const halfW = spec.W * 0.5;
    const trimList = [geoSet.gaps];
    const chromeList = [];
    const headList = [];
    const tailList = [];
    const revList = [];

    for (const side of LATERAL_SIDES) {
      const sillZ = spec.wb * 0.5 - spec.wr - 0.075;
      if (typeKey === 'sport') {
        trimList.push(makeTubePart([[side * 0.93, 0.24, -0.72], [side * 0.928, 0.32, -0.54], [side * 0.922, 0.348, -0.38]], 0.021));
        for (let vent = 0; vent < 3; vent++) {
          trimList.push(makeBoxPart(0.012, 0.012, 0.16, side * 0.93, 0.39 + vent * 0.048, -0.59));
        }
      } else if (typeKey === 'coupe') {
        // Vertical R8-style sideblade intake behind the door
        trimList.push(makeBoxPart(0.024, 0.44, 0.34, side * (halfW * 0.97), spec.c + 0.36, -0.58));
        // Inner exhaust pair to form quad tips with the standard outer pair
        chromeList.push(new THREE.TorusGeometry(0.046, 0.011, 6, 16).translate(side * 0.43, spec.c + 0.098, -halfL - 0.042));
        trimList.push(new THREE.CylinderGeometry(0.044, 0.044, 0.12, 16).rotateX(Math.PI / 2).translate(side * 0.43, spec.c + 0.098, -halfL));
      } else if (typeKey === 'rally') {
        // Widebody fender arch overfenders and snow mudflaps
        for (const axleSign of [-1, 1]) {
          trimList.push(makeBoxPart(0.032, 0.22, 0.04, side * (halfW * 0.97), spec.c + 0.04, axleSign * spec.wb * 0.5 - spec.wr - 0.12));
        }
      } else if (typeKey === 'hyper') {
        // Deep mid-engine side air intake scoop and rocker aero blade
        trimList.push(makeBoxPart(0.055, 0.28, 0.46, side * (halfW * 0.97), spec.c + 0.28, -0.44));
        trimList.push(makeBoxPart(0.06, 0.035, 1.56, side * (halfW * 0.99), spec.c + 0.045, 0));
      } else if (typeKey === 'apex') {
        // Full-length carbon side skirt blade and front wheel-arch aero vents
        trimList.push(makeBoxPart(0.08, 0.032, 1.72, side * (halfW * 1.0), spec.c + 0.038, 0));
        trimList.push(makeBoxPart(0.045, 0.26, 0.54, side * (halfW * 0.98), spec.c + 0.27, -0.48));
        for (let louver = 0; louver < 3; louver++) {
          trimList.push(makeBoxPart(0.09, 0.014, 0.07, side * (halfW * 0.72), spec.hf + 0.035, spec.wb * 0.5 + 0.08 - louver * 0.11));
        }
      }

      // Rocker sill and wing mirror assembly.
      trimList.push(makeTubePart([
        [side * halfW * 0.96, spec.c + 0.06, -sillZ],
        [side * halfW * 0.95, spec.c + 0.035, 0],
        [side * halfW * 0.96, spec.c + 0.06, sillZ]
      ], 0.045));

      const mirrorCap = new THREE.SphereGeometry(1, 14, 9)
        .scale(0.116, 0.055, 0.078)
        .translate(side * (halfW + 0.025), spec.H + 0.102, spec.cowl - 0.255);
      const mirrorArm = makeTubePart([
        [side * halfW * 0.8, spec.H, spec.cowl - 0.2],
        [side * halfW * 0.92, spec.H + 0.09, spec.cowl - 0.25],
        [side * halfW, spec.H + 0.1, spec.cowl - 0.255]
      ], 0.025);
      trimList.push(mirrorCap, mirrorArm);

      // Door handle.
      chromeList.push(makeBoxPart(0.017, 0.024, 0.153, side * halfW * 0.965, spec.H - 0.115, -sillZ * 0.72));

      // Split recessed headlamps and taillamps following fascia contour.
      const lampArc = (endSign, yBase, zPush = 0) => [
        [side * 0.34, yBase, endSign * (halfL + 0.005 + zPush)],
        [side * halfW * 0.76, yBase + 0.014, endSign * (halfL + 0.003 + zPush)],
        [side * halfW * 0.84, yBase + 0.023, endSign * (halfL - 0.016 + zPush)],
        [side * halfW * 0.89, yBase + 0.052, endSign * (halfL - 0.10 + zPush)]
      ];
      for (const endSign of [-1, 1]) {
        const lampY = (endSign > 0 ? spec.hf : spec.hr) - 0.15;
        trimList.push(makeTubePart(lampArc(endSign, lampY, 0), 0.076));
        const targetBucket = endSign > 0 ? headList : tailList;
        for (const dy of [-0.025, 0.025]) {
          targetBucket.push(makeTubePart(lampArc(endSign, lampY + dy, 0.068), 0.012));
        }
      }

      // Wheel arch lip moldings.
      for (const axleSign of [-1, 1]) {
        const archPts = [];
        for (let step = 0; step <= 12; step++) {
          const theta = (Math.PI * step) / 12;
          archPts.push([
            side * halfW * 0.988,
            spec.wr + (spec.wr + 0.047) * Math.sin(theta),
            axleSign * spec.wb * 0.5 + (spec.wr + 0.047) * Math.cos(theta)
          ]);
        }
        trimList.push(makeTubePart(archPts, 0.014));
      }

      // Dual exhaust tips.
      chromeList.push(new THREE.TorusGeometry(0.051, 0.012, 6, 16).translate(side * 0.58, spec.c + 0.098, -halfL - 0.042));
      trimList.push(new THREE.CylinderGeometry(0.049, 0.049, 0.12, 16).rotateX(Math.PI / 2).translate(side * 0.58, spec.c + 0.098, -halfL));
    }

    // Front and rear lower bumpers with horizontal chrome slats.
    for (const endSign of [-1, 1]) {
      trimList.push(makeBoxPart(1.39, 0.14, 0.08, 0, spec.c + 0.115, endSign * (halfL - 0.018)));
      trimList.push(makeTubePart([
        [-halfW * 0.92, spec.c + 0.045, endSign * (halfL - 0.25)],
        [-halfW * 0.77, spec.c + 0.04, endSign * halfL],
        [0, spec.c + 0.035, endSign * (halfL + 0.04)],
        [halfW * 0.77, spec.c + 0.04, endSign * halfL],
        [halfW * 0.92, spec.c + 0.045, endSign * (halfL - 0.25)]
      ], 0.033));
      for (let bar = 0; bar < 3; bar++) {
        chromeList.push(makeBoxPart(0.77, 0.006, 0.02, 0, spec.c + 0.073 + bar * 0.038, endSign * (halfL + 0.021)));
      }
    }

    // Front intake grille, emblem, and rear diffuser/light bar.
    trimList.push(makeBoxPart(0.52, 0.095, 0.044, 0, spec.hf - 0.173, halfL));
    for (let slat = 0; slat < 5; slat++) {
      chromeList.push(makeBoxPart(0.438, 0.003, 0.012, 0, spec.hf - 0.206 + slat * 0.016, halfL + 0.021));
    }
    for (const side of LATERAL_SIDES) {
      chromeList.push(makeTubePart([
        [0, spec.hf - 0.079, halfL + 0.016],
        [side * 0.036, spec.hf - 0.061, halfL + 0.012],
        [side * 0.071, spec.hf - 0.045, halfL + 0.005]
      ], 0.009));
      for (let fin = 0; fin < 4; fin++) {
        trimList.push(makeBoxPart(0.011, 0.096, 0.037, side * (0.42 + 0.056 * fin), spec.c + 0.109, -halfL - 0.017));
      }
    }
    trimList.push(makeBoxPart(1.46, 0.13, 0.048, 0, spec.hr - 0.155, -halfL));
    tailList.push(makeBoxPart(0.76, 0.017, 0.024, 0, spec.hr - 0.125, -halfL - 0.026));
    chromeList.push(makeBoxPart(0.36, 0.105, 0.025, 0, spec.hr - 0.312, -halfL - 0.015));

    // White reverse-lamp lenses tucked inside the rear taillight cluster.
    for (const side of LATERAL_SIDES) {
      revList.push(makeBoxPart(0.18, 0.055, 0.026, side * (halfW * 0.52), spec.hr - 0.155, -halfL - 0.028));
    }

    if (typeKey === 'sport') {
      trimList.push(makeTubePart([
        [-0.84, 0.93, -1.96], [-0.65, 0.956, -2.05], [0, 0.943, -2.09], [0.65, 0.956, -2.05], [0.84, 0.93, -1.96]
      ], 0.033));
      for (const side of LATERAL_SIDES) {
        trimList.push(makeBoxPart(0.044, 0.12, 0.1, side * 0.53, 0.897, -2.036));
      }
    } else if (typeKey === 'coupe') {
      // Sculpted rear ducktail lip contour
      trimList.push(makeTubePart([
        [-halfW * 0.86, spec.hr + 0.03, -halfL + 0.22],
        [-halfW * 0.52, spec.hr + 0.065, -halfL + 0.11],
        [0, spec.hr + 0.075, -halfL + 0.08],
        [halfW * 0.52, spec.hr + 0.065, -halfL + 0.11],
        [halfW * 0.86, spec.hr + 0.03, -halfL + 0.22]
      ], 0.028));
    } else if (typeKey === 'hyper') {
      // Rear engine deck louvers and aggressive multi-fin rear diffuser
      for (let slat = 0; slat < 5; slat++) {
        const frac = slat / 4;
        const slatZ = U.lerp(spec.roofR - 0.12, spec.deck + 0.14, frac);
        const slatY = U.lerp(spec.roofY - 0.08, spec.hr + 0.02, frac);
        const slatW = U.lerp(spec.W * 0.44, spec.W * 0.56, frac);
        trimList.push(makeBoxPart(slatW, 0.022, 0.085, 0, slatY, slatZ));
      }
      trimList.push(makeBoxPart(spec.W * 0.86, 0.06, 0.18, 0, spec.c + 0.05, -halfL - 0.04));
      for (let fin = -3; fin <= 3; fin++) {
        trimList.push(makeBoxPart(0.018, 0.14, 0.22, fin * 0.21, spec.c + 0.08, -halfL - 0.03));
      }
    } else if (typeKey === 'apex') {
      // Full-width carbon rear diffuser and twin center-exit exhausts
      trimList.push(makeBoxPart(spec.W * 0.92, 0.065, 0.22, 0, spec.c + 0.045, -halfL - 0.05));
      for (let fin = -4; fin <= 4; fin++) {
        if (fin === 0) continue;
        trimList.push(makeBoxPart(0.018, 0.15, 0.24, fin * 0.19, spec.c + 0.075, -halfL - 0.04));
      }
      for (const side of LATERAL_SIDES) {
        chromeList.push(new THREE.TorusGeometry(0.056, 0.013, 6, 16).translate(side * 0.09, spec.c + 0.16, -halfL - 0.06));
        trimList.push(new THREE.CylinderGeometry(0.054, 0.054, 0.14, 16).rotateX(Math.PI / 2).translate(side * 0.09, spec.c + 0.16, -halfL - 0.01));
      }
    }

    geoSet.trim = mergeGeometries(trimList);
    geoSet.chrome = mergeGeometries(chromeList);
    geoSet.hl = mergeGeometries(headList);
    geoSet.tl = mergeGeometries(tailList);
    geoSet.rev = mergeGeometries(revList);
  },

  // Attach Frost City front and rear license plates when running in a browser DOM.
  _mountLicensePlates(vehicle, spec, geoSet, mats) {
    if (!U.hasDOM()) return;
    this._plateCounter = (this._plateCounter + 1) % STREET_PLATES;
    const plateIdx = vehicle.type === 'police' ? 7 : vehicle.color === 0x0ea5e9 && vehicle.type === 'sport' ? 5
      : vehicle.color === 0x11161f ? 6 : this._plateCounter;

    if (!mats.tags) mats.tags = {};
    if (!mats.tags[plateIdx]) {
      const canvas = Tex.canvas(256, 88);
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#eef7fd';
      ctx.fillRect(0, 0, 256, 88);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 256, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FROST CITY', 128, 16);
      ctx.fillStyle = '#0b1e36';
      ctx.font = 'bold 48px Consolas, monospace';
      ctx.fillText(FROST_PLATES[plateIdx], 128, 70);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 252, 84);
      mats.tags[plateIdx] = new THREE.MeshStandardMaterial({
        map: Tex.make(canvas, { repeat: false }), roughness: 0.4
      });
    }
    if (!geoSet.tagR) geoSet.tagR = new THREE.PlaneGeometry(0.42, 0.145).rotateY(Math.PI);
    if (!geoSet.tagF) geoSet.tagF = new THREE.PlaneGeometry(0.42, 0.145);

    mountMesh(geoSet.tagR, mats.tags[plateIdx], vehicle.body, false).position.set(0, spec.hr - 0.31, -spec.L * 0.5 - 0.032);
    mountMesh(geoSet.tagF, mats.tags[plateIdx], vehicle.body, false).position.set(0, spec.c + 0.12, spec.L * 0.5 + 0.032);
  },

  // Attach class-specific Frost City bodywork (GT wing, blower, ski rack, police ram, taxi sign).
  _mountClassHardware(vehicle, spec, mats) {
    const kind = vehicle.type;
    const body = vehicle.body;
    const halfL = spec.L * 0.5;
    const halfW = spec.W * 0.5;

    if (kind === 'sport') {
      const wing = mountMesh(new THREE.BoxGeometry(spec.W * 0.96, 0.055, 0.28), mats.trim, body);
      wing.position.set(0, spec.hr + 0.28, -halfL + 0.14);
      wing.rotation.x = 0.08;
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.03, 0.16, 0.34), vehicle.paint, body)
          .position.set(side * spec.W * 0.48, spec.hr + 0.26, -halfL + 0.14);
        mountMesh(new THREE.BoxGeometry(0.04, 0.28, 0.14), mats.trim, body)
          .position.set(side * 0.46, spec.hr + 0.13, -halfL + 0.16);
      }
      const splitterMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9, roughness: 0.2
      });
      mountMesh(new THREE.BoxGeometry(spec.W * 0.72, 0.03, 0.06), splitterMat, body, false)
        .position.set(0, spec.c + 0.05, halfL + 0.03);
      return;
    }

    if (kind === 'coupe') {
      // Body-colored integrated ducktail lip and carbon front chin splitter
      const ducktail = mountMesh(new THREE.BoxGeometry(spec.W * 0.84, 0.055, 0.22), vehicle.paint, body);
      ducktail.position.set(0, spec.hr + 0.065, -halfL + 0.13);
      ducktail.rotation.x = -0.24;
      mountMesh(new THREE.BoxGeometry(spec.W * 0.88, 0.035, 0.16), mats.trim, body)
        .position.set(0, spec.c + 0.04, halfL + 0.04);
      return;
    }

    if (kind === 'rally') {
      // Hood intercooler scoop
      mountMesh(new THREE.BoxGeometry(0.56, 0.11, 0.48), vehicle.paint, body)
        .position.set(0, spec.H - 0.01, spec.cowl + 0.62);
      mountMesh(new THREE.BoxGeometry(0.46, 0.065, 0.08), mats.trim, body)
        .position.set(0, spec.H, spec.cowl + 0.86);

      // Front 4-lamp rally light pod
      mountMesh(new THREE.BoxGeometry(1.16, 0.07, 0.14), mats.trim, body)
        .position.set(0, spec.hf - 0.12, halfL + 0.08);
      if (!mats.rallyLamp) {
        mats.rallyLamp = new THREE.MeshStandardMaterial({
          color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 1.4, roughness: 0.15
        });
        if (typeof Env !== 'undefined' && Env.night) Env.night(mats.rallyLamp, 6, 0.6);
      }
      for (const lx of [-0.42, -0.15, 0.15, 0.42]) {
        mountMesh(new THREE.CylinderGeometry(0.085, 0.095, 0.11, 14).rotateX(Math.PI / 2), mats.trim, body)
          .position.set(lx, spec.hf - 0.05, halfL + 0.10);
        mountMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 14).rotateX(Math.PI / 2), mats.rallyLamp, body, false)
          .position.set(lx, spec.hf - 0.05, halfL + 0.155);
      }

      // Tall boxy rally track wing
      mountMesh(new THREE.BoxGeometry(spec.W * 0.92, 0.05, 0.24), mats.trim, body)
        .position.set(0, spec.hr + 0.34, -halfL + 0.18);
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.045, 0.36, 0.28), vehicle.paint, body)
          .position.set(side * (spec.W * 0.46), spec.hr + 0.18, -halfL + 0.18);
      }
      return;
    }

    if (kind === 'hyper') {
      // Sculpted painted side intake cowls ahead of the rear fenders
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.08, 0.32, 0.56), vehicle.paint, body)
          .position.set(side * (halfW * 0.99), spec.c + 0.31, -0.48);
      }
      // Split active rear wing with dual elements
      for (const side of LATERAL_SIDES) {
        const blade = mountMesh(new THREE.BoxGeometry(spec.W * 0.42, 0.045, 0.30), vehicle.paint, body);
        blade.position.set(side * (spec.W * 0.26), spec.hr + 0.21, -halfL + 0.16);
        blade.rotation.x = 0.12;
        blade.rotation.z = side * -0.05;
        mountMesh(new THREE.BoxGeometry(0.04, 0.22, 0.14), mats.trim, body)
          .position.set(side * 0.38, spec.hr + 0.10, -halfL + 0.18);
      }
      // Low carbon front splitter
      mountMesh(new THREE.BoxGeometry(spec.W * 0.94, 0.032, 0.22), mats.trim, body)
        .position.set(0, spec.c + 0.03, halfL + 0.06);
      return;
    }

    if (kind === 'apex') {
      // Extended front carbon splitter and twin corner dive-plane canards
      mountMesh(new THREE.BoxGeometry(spec.W * 1.0, 0.032, 0.28), mats.trim, body)
        .position.set(0, spec.c + 0.028, halfL + 0.10);
      for (const side of LATERAL_SIDES) {
        const canard = mountMesh(new THREE.BoxGeometry(0.14, 0.024, 0.26), mats.trim, body);
        canard.position.set(side * (halfW * 0.96), spec.c + 0.17, halfL - 0.14);
        canard.rotation.z = side * 0.28;
        canard.rotation.y = side * -0.18;
      }

      // Roof air scoop and Le Mans dorsal shark fin
      mountMesh(new THREE.BoxGeometry(0.28, 0.13, 0.54), vehicle.paint, body)
        .position.set(0, spec.roofY + 0.06, spec.roofF - 0.30);
      mountMesh(new THREE.BoxGeometry(0.20, 0.08, 0.06), mats.trim, body)
        .position.set(0, spec.roofY + 0.065, spec.roofF - 0.02);
      const fin = mountMesh(new THREE.BoxGeometry(0.036, 0.24, 1.05), mats.trim, body);
      fin.position.set(0, spec.hr + 0.21, -halfL + 0.86);
      fin.rotation.x = 0.22;

      // Swan-neck GT rear wing
      const mainWing = mountMesh(new THREE.BoxGeometry(spec.W * 1.02, 0.048, 0.34), mats.trim, body);
      mainWing.position.set(0, spec.hr + 0.36, -halfL + 0.12);
      mainWing.rotation.x = 0.10;
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.035, 0.22, 0.42), vehicle.paint, body)
          .position.set(side * (spec.W * 0.51), spec.hr + 0.34, -halfL + 0.12);
        // Swan-neck pylon rising behind and curving over the top of the wing
        mountMesh(new THREE.BoxGeometry(0.038, 0.38, 0.12), mats.trim, body)
          .position.set(side * 0.36, spec.hr + 0.20, -halfL + 0.22);
        mountMesh(new THREE.BoxGeometry(0.042, 0.05, 0.22), mats.trim, body)
          .position.set(side * 0.36, spec.hr + 0.39, -halfL + 0.15);
      }

      // Central rear rain light
      if (!mats.rainLight) {
        mats.rainLight = new THREE.MeshStandardMaterial({
          color: 0x660000, emissive: 0xff1020, emissiveIntensity: 3.5, roughness: 0.2
        });
      }
      mountMesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), mats.rainLight, body, false)
        .position.set(0, spec.c + 0.11, -halfL - 0.06);
      return;
    }

    if (kind === 'muscle') {
      mountMesh(new THREE.BoxGeometry(0.46, 0.22, 0.56), mats.chrome, body)
        .position.set(0, spec.H + 0.06, spec.cowl + 0.55);
      mountMesh(new THREE.BoxGeometry(0.42, 0.10, 0.14), mats.trim, body)
        .position.set(0, spec.H + 0.13, spec.cowl + 0.86);
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8).rotateX(Math.PI / 2), mats.chrome, body)
          .position.set(side * (halfW + 0.02), spec.c + 0.08, -0.1);
      }
      return;
    }

    if (kind === 'van') {
      // Clean cargo van roof with subtle utility side drip rails (no lightbar-like roof items).
      const railY = spec.roofY + 0.02;
      const railZ = (spec.roofF + spec.roofR) * 0.5;
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.035, 0.025, Math.abs(spec.roofF - spec.roofR) * 0.88), mats.trim, body)
          .position.set(side * 0.62, railY, railZ);
      }
      // Subtle front bumper guard.
      mountMesh(new THREE.BoxGeometry(1.32, 0.06, 0.06), mats.trim, body).position.set(0, spec.c + 0.14, halfL + 0.08);
      return;
    }

    if (kind === 'suv') {
      const rackY = spec.roofY + 0.05;
      const rackZ = (spec.roofF + spec.roofR) * 0.5;
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.045, 0.05, Math.abs(spec.roofF - spec.roofR) * 0.82), mats.trim, body)
          .position.set(side * 0.56, rackY, rackZ);
      }
      // Sleek matte-charcoal rooftop cargo box (replaces the red/blue boards).
      const cargoMat = new THREE.MeshStandardMaterial({ color: 0x26313e, roughness: 0.45, metalness: 0.25 });
      mountMesh(new THREE.BoxGeometry(0.74, 0.16, 1.42), cargoMat, body).position.set(0, rackY + 0.1, rackZ - 0.06);

      // Steel winter bullbar.
      mountMesh(new THREE.BoxGeometry(1.38, 0.07, 0.07), mats.trim, body).position.set(0, spec.hf - 0.10, halfL + 0.12);
      mountMesh(new THREE.BoxGeometry(1.26, 0.06, 0.06), mats.trim, body).position.set(0, spec.c + 0.14, halfL + 0.12);
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.07, spec.hf - spec.c - 0.18, 0.07), mats.trim, body)
          .position.set(side * 0.52, (spec.hf + spec.c) * 0.5, halfL + 0.12);
      }
      return;
    }

    if (kind === 'police') {
      const doorWhite = new THREE.MeshPhysicalMaterial({ color: 0xeef7fd, metalness: 0.25, roughness: 0.3, clearcoat: 1 });
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.02, spec.H - spec.c - 0.28, spec.wb - spec.wr * 2 - 0.15), doorWhite, body)
          .position.set(side * (halfW + 0.005), (spec.H + spec.c) * 0.5 + 0.06, 0.05);
      }
      mountMesh(new THREE.BoxGeometry(1.18, 0.08, 0.08), mats.trim, body).position.set(0, spec.hf - 0.08, halfL + 0.14);
      for (const side of LATERAL_SIDES) {
        mountMesh(new THREE.BoxGeometry(0.08, 0.44, 0.10), mats.trim, body).position.set(side * 0.44, spec.hf - 0.22, halfL + 0.14);
      }
      mountMesh(new THREE.CylinderGeometry(0.01, 0.015, 0.85, 5), mats.trim, body)
        .position.set(-0.42, spec.roofY + 0.42, spec.roofR + 0.15);

      vehicle.barRed = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1030, emissiveIntensity: 0 });
      vehicle.barBlue = new THREE.MeshStandardMaterial({ color: 0x001a33, emissive: 0x38bdf8, emissiveIntensity: 0 });
      const redPod = mountMesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), vehicle.barRed, body);
      redPod.position.set(0.32, spec.roofY + 0.10, spec.roofF - 0.5);
      const bluePod = mountMesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), vehicle.barBlue, body);
      bluePod.position.set(-0.32, spec.roofY + 0.10, spec.roofF - 0.5);
      mountMesh(new THREE.BoxGeometry(1.30, 0.05, 0.32), mats.chrome, body)
        .position.set(0, spec.roofY + 0.03, spec.roofF - 0.5);

      vehicle.isPolice = true;
      vehicle.bar = redPod;
      return;
    }

    if (kind === 'taxi') {
      const signMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1 });
      if (typeof Env !== 'undefined' && Env.night) Env.night(signMat, 3, 0.3);
      mountMesh(new THREE.BoxGeometry(0.76, 0.22, 0.28), signMat, body)
        .position.set(0, spec.roofY + 0.13, (spec.roofF + spec.roofR) * 0.5);
      mountMesh(new THREE.BoxGeometry(spec.W + 0.015, 0.08, spec.L * 0.58), mats.trim, body)
        .position.set(0, spec.H - 0.12, -0.1);
    }
  },

  // Mount slim, flush-fitting hinged doors on both driver (-1) and passenger (+1) sides.
  _mountDoorPanel(vehicle, spec, mats, side) {
    const halfW = spec.W * 0.5;
    const pivot = new THREE.Group();
    pivot.position.set(side * halfW, 0, spec.cowl - 0.12);

    const doorLen = Math.min(1.05, spec.wb * 0.40);
    const doorBottomY = spec.c + 0.08;
    const doorBeltY = spec.H - 0.02;
    const panelH = Math.max(0.38, doorBeltY - doorBottomY);
    const panelMidY = (doorBottomY + doorBeltY) * 0.5;
    const windowH = Math.max(0.22, (spec.roofY - 0.06) - doorBeltY);
    const windowMidY = doorBeltY + windowH * 0.5;
    const tiltZ = side * 0.20;

    // Slim exterior painted door skin flush with the body beltline.
    mountMesh(new THREE.BoxGeometry(0.042, panelH, doorLen), vehicle.paint, pivot)
      .position.set(-side * 0.012, panelMidY, -doorLen * 0.5);

    // Police cruiser white door livery rides with the hinged door.
    if (vehicle.type === 'police') {
      const doorWhite = new THREE.MeshPhysicalMaterial({ color: 0xeef7fd, metalness: 0.25, roughness: 0.3, clearcoat: 1 });
      mountMesh(new THREE.BoxGeometry(0.012, panelH * 0.76, doorLen * 0.88), doorWhite, pivot, false)
        .position.set(side * 0.012, panelMidY + 0.015, -doorLen * 0.5);
    }

    // Interior dark trim door card.
    mountMesh(new THREE.BoxGeometry(0.018, panelH * 0.88, doorLen * 0.92), mats.trim, pivot, false)
      .position.set(-side * 0.034, panelMidY, -doorLen * 0.5);

    // Low-profile upper window frame & tinted glass pane tucked into the greenhouse tumblehome.
    const glassInX = -side * 0.064;
    const glassPane = mountMesh(new THREE.BoxGeometry(0.014, windowH * 0.84, doorLen * 0.78), mats.glass, pivot, false);
    glassPane.position.set(glassInX, windowMidY, -doorLen * 0.52);
    glassPane.rotation.z = tiltZ;

    const topRail = mountMesh(new THREE.BoxGeometry(0.026, 0.026, doorLen * 0.80), mats.trim, pivot, false);
    topRail.position.set(glassInX - side * (windowH * 0.11), doorBeltY + windowH - 0.014, -doorLen * 0.53);

    const rearFrame = mountMesh(new THREE.BoxGeometry(0.026, windowH, 0.030), mats.trim, pivot, false);
    rearFrame.position.set(glassInX, windowMidY, -doorLen + 0.025);
    rearFrame.rotation.z = tiltZ;

    const frontFrame = mountMesh(new THREE.BoxGeometry(0.026, windowH * 1.04, 0.030), mats.trim, pivot, false);
    frontFrame.position.set(glassInX, windowMidY, -0.095);
    frontFrame.rotation.z = tiltZ;
    frontFrame.rotation.x = -0.26;

    // Slim exterior chrome handle.
    mountMesh(new THREE.BoxGeometry(0.018, 0.022, 0.14), mats.chrome, pivot, false)
      .position.set(side * 0.014, doorBeltY - 0.09, -doorLen * 0.78);

    pivot.visible = false;
    vehicle.body.add(pivot);
    return pivot;
  },

  _mountDriverDoor(vehicle, spec, mats) {
    vehicle.doorPivotL = this._mountDoorPanel(vehicle, spec, mats, -1);
    vehicle.doorPivotR = this._mountDoorPanel(vehicle, spec, mats, 1);
  },

  // Cached procedural spiderweb crack texture for damaged windshields.
  _crackTexture() {
    if (this._crackTex !== undefined) return this._crackTex;
    const cv = Tex.canvas(256, 256);
    if (!cv) {
      this._crackTex = null;
      return null;
    }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 256, 256);

    const cx = 152;
    const cy = 136;
    const rng = U.seeded(417);

    // Impact core frost-white starburst
    const core = g.createRadialGradient(cx, cy, 1, cx, cy, 24);
    core.addColorStop(0, 'rgba(245, 252, 255, 0.92)');
    core.addColorStop(0.45, 'rgba(215, 236, 250, 0.45)');
    core.addColorStop(1, 'rgba(200, 225, 245, 0.0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(cx, cy, 24, 0, Math.PI * 2);
    g.fill();

    // Radial fracture spokes
    const spokeCount = 14;
    const spokeAngles = [];
    g.strokeStyle = 'rgba(235, 248, 255, 0.88)';
    for (let s = 0; s < spokeCount; s++) {
      const baseAng = (s / spokeCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      spokeAngles.push(baseAng);
      const maxR = 68 + rng() * 64;
      g.lineWidth = s % 3 === 0 ? 1.8 : 1.1;
      g.beginPath();
      g.moveTo(cx, cy);
      let curX = cx;
      let curY = cy;
      const steps = 6;
      for (let st = 1; st <= steps; st++) {
        const frac = st / steps;
        const jitter = (rng() - 0.5) * 10 * frac;
        curX = cx + Math.cos(baseAng) * maxR * frac + jitter;
        curY = cy + Math.sin(baseAng) * maxR * frac + jitter;
        g.lineTo(curX, curY);
      }
      g.stroke();
    }

    // Concentric spiderweb rings between spokes
    g.strokeStyle = 'rgba(225, 242, 255, 0.72)';
    g.lineWidth = 0.95;
    for (const ringR of [20, 38, 58, 82]) {
      g.beginPath();
      for (let s = 0; s <= spokeCount; s++) {
        const ang = spokeAngles[s % spokeCount];
        const r = ringR * (0.86 + rng() * 0.28);
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (s === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();
    }

    this._crackTex = Tex.make(cv, { repeat: false });
    return this._crackTex;
  },

  // Mount progressive damage visuals: cracked windshield overlay + pop-open hood & engine block.
  _mountDamageParts(vehicle, spec, mats) {
    const body = vehicle.body;
    const halfL = spec.L * 0.5;

    // 1. Cracked windshield overlay plane aligned to the front windshield slope
    const dz = spec.cowl - spec.roofF;
    const dy = spec.roofY - (spec.H + 0.03);
    const slopeLen = Math.hypot(dz, dy);
    const wsWidth = spec.W * 0.68;
    const wsHeight = slopeLen * 0.84;
    const crackTex = this._crackTexture();
    const crackMat = new THREE.MeshBasicMaterial({
      map: crackTex || null,
      color: crackTex ? 0xffffff : 0xdbeafe,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide
    });
    const crackMesh = new THREE.Mesh(new THREE.PlaneGeometry(wsWidth, wsHeight), crackMat);
    const nx = 0;
    const ny = dz / Math.max(slopeLen, 1e-4);
    const nz = dy / Math.max(slopeLen, 1e-4);
    crackMesh.position.set(
      nx,
      (spec.H + 0.03 + spec.roofY) * 0.5 + ny * 0.032,
      (spec.cowl + spec.roofF) * 0.5 + nz * 0.032
    );
    crackMesh.rotation.x = -Math.atan2(dz, dy);
    crackMesh.renderOrder = 4;
    crackMesh.visible = false;
    body.add(crackMesh);
    vehicle.crackOverlay = crackMesh;

    // 2. Hinged front hood panel & dark metallic engine block tucked underneath
    const pivotZ = spec.cowl + 0.04;
    const hoodLen = Math.max(0.55, halfL - 0.14 - pivotZ);
    const hoodW = spec.W * 0.64;
    const cowlY = spec.H + 0.045;
    const noseY = spec.hf + 0.025;
    const hoodSlope = Math.atan2(cowlY - noseY, hoodLen);

    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, cowlY, pivotZ);
    const hoodPanel = mountMesh(new THREE.BoxGeometry(hoodW, 0.045, hoodLen), vehicle.paint, hoodPivot);
    hoodPanel.position.set(0, -Math.sin(hoodSlope) * hoodLen * 0.5, hoodLen * 0.5);
    hoodPanel.rotation.x = hoodSlope;
    // Dark underside liner so the lifted hood looks solid from below
    const hoodUnder = mountMesh(new THREE.BoxGeometry(hoodW * 0.94, 0.02, hoodLen * 0.92), mats.trim, hoodPivot, false);
    hoodUnder.position.set(0, -Math.sin(hoodSlope) * hoodLen * 0.5 - 0.024, hoodLen * 0.5);
    hoodUnder.rotation.x = hoodSlope;
    hoodPivot.visible = false;
    body.add(hoodPivot);
    vehicle.hoodPivot = hoodPivot;

    const engineGroup = new THREE.Group();
    const engCenterZ = pivotZ + hoodLen * 0.46;
    const engTopY = (cowlY + noseY) * 0.5 - 0.03;
    const blockH = Math.max(0.24, Math.min(0.42, engTopY - spec.c - 0.12));
    mountMesh(new THREE.BoxGeometry(hoodW * 0.72, blockH, hoodLen * 0.68), mats.engine, engineGroup, false)
      .position.set(0, engTopY - blockH * 0.5, engCenterZ);
    // Subtle metallic intake manifold ribs
    for (let r = -1; r <= 1; r++) {
      mountMesh(new THREE.BoxGeometry(hoodW * 0.14, 0.055, hoodLen * 0.56), mats.chrome, engineGroup, false)
        .position.set(r * hoodW * 0.2, engTopY + 0.015, engCenterZ);
    }
    engineGroup.visible = false;
    body.add(engineGroup);
    vehicle.engineBlock = engineGroup;
  },

  // Shared cached radial-glow CanvasTexture for additive headlight/taillight/lightbar coronas.
  _coronaTexture() {
    if (this._coronaTex !== undefined) return this._coronaTex;
    if (!U.hasDOM()) {
      this._coronaTex = null;
      return null;
    }
    const cv = Tex.canvas(128, 128);
    if (!cv) {
      this._coronaTex = null;
      return null;
    }
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    const grad = g.createRadialGradient(64, 64, 1, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.06)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    this._coronaTex = Tex.make(cv, { repeat: false });
    return this._coronaTex;
  },

  // Attach additive light coronas (headlights, taillights, police lightbar) and night brake ground glow.
  _mountLightCoronas(vehicle, spec, geoSet, mats) {
    vehicle.headCoronas = [];
    vehicle.tailCoronas = [];
    vehicle.policeCoronas = null;
    vehicle.brakeGlow = null;

    if (!U.hasDOM()) return;
    const coronaTex = this._coronaTexture();
    if (!coronaTex) return;

    const halfL = spec.L * 0.5;
    const lampX = spec.W * 0.5 - 0.3;

    if (!mats.headCorona) {
      mats.headCorona = new THREE.SpriteMaterial({
        map: coronaTex,
        color: 0xeef6ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
    }

    vehicle.tailCoronaMat = new THREE.SpriteMaterial({
      map: coronaTex,
      color: 0xff1828,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });

    for (const side of LATERAL_SIDES) {
      const headSpr = new THREE.Sprite(mats.headCorona);
      headSpr.position.set(side * lampX, spec.hf - 0.14, halfL + 0.08);
      headSpr.scale.set(0.95, 0.95, 1);
      headSpr.renderOrder = 5;
      headSpr.visible = false;
      vehicle.body.add(headSpr);
      vehicle.headCoronas.push(headSpr);

      const tailSpr = new THREE.Sprite(vehicle.tailCoronaMat);
      tailSpr.position.set(side * lampX, spec.hr - 0.14, -halfL - 0.08);
      tailSpr.scale.set(0.62, 0.62, 1);
      tailSpr.renderOrder = 5;
      tailSpr.visible = false;
      vehicle.body.add(tailSpr);
      vehicle.tailCoronas.push(tailSpr);
    }

    if (vehicle.isPolice) {
      vehicle.barRedCoronaMat = new THREE.SpriteMaterial({
        map: coronaTex,
        color: 0xff1838,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });
      vehicle.barBlueCoronaMat = new THREE.SpriteMaterial({
        map: coronaTex,
        color: 0x38bdf8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      });

      const redSpr = new THREE.Sprite(vehicle.barRedCoronaMat);
      redSpr.position.set(0.32, spec.roofY + 0.14, spec.roofF - 0.5);
      redSpr.scale.set(1.25, 1.25, 1);
      redSpr.renderOrder = 6;
      redSpr.visible = false;
      vehicle.body.add(redSpr);

      const blueSpr = new THREE.Sprite(vehicle.barBlueCoronaMat);
      blueSpr.position.set(-0.32, spec.roofY + 0.14, spec.roofF - 0.5);
      blueSpr.scale.set(1.25, 1.25, 1);
      blueSpr.renderOrder = 6;
      blueSpr.visible = false;
      vehicle.body.add(blueSpr);

      vehicle.policeCoronas = { red: redSpr, blue: blueSpr };
    }

    if (!mats.brakeGlow) {
      mats.brakeGlow = new THREE.MeshBasicMaterial({
        map: coronaTex,
        color: 0xff1626,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      });
    }
    if (!geoSet.brakeGlow) {
      geoSet.brakeGlow = new THREE.PlaneGeometry(spec.W * 1.45, 2.8).rotateX(-Math.PI / 2);
    }
    const glowPlane = new THREE.Mesh(geoSet.brakeGlow, mats.brakeGlow);
    glowPlane.position.set(0, 0.045, -halfL - 1.15);
    glowPlane.renderOrder = 2;
    glowPlane.visible = false;
    vehicle.mesh.add(glowPlane);
    vehicle.brakeGlow = glowPlane;
  },

  // Assemble the full 3D hierarchy onto a Vehicle instance.
  assemble(vehicle, paintHex) {
    const spec = vehicle.spec;
    const geoSet = this.geos(vehicle.type);
    const mats = this.shared();
    this._ensureExteriorGeos(vehicle.type, spec, geoSet);

    vehicle.mesh = new THREE.Group();
    vehicle.body = new THREE.Group();
    vehicle.mesh.add(vehicle.body);

    vehicle.paint = new THREE.MeshPhysicalMaterial({
      color: U.C(paintHex),
      metalness: 0.54,
      roughness: 0.225,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.1
    });
    if (typeof Env !== 'undefined' && Env.localRT) vehicle.paint.envMap = Env.localRT.texture;

    vehicle.bodyMesh = mountMesh(geoSet.body, vehicle.paint, vehicle.body);
    mountMesh(geoSet.glass, mats.glass, vehicle.body);
    mountMesh(geoSet.roof, vehicle.paint, vehicle.body);
    mountMesh(geoSet.pillars, vehicle.paint, vehicle.body);
    mountMesh(geoSet.trim, mats.trim, vehicle.body);
    mountMesh(geoSet.chrome, mats.chrome, vehicle.body, false);

    if (U.hasDOM()) {
      if (!mats.contact) {
        mats.contact = new THREE.MeshBasicMaterial({
          map: Tex.radial('chassis', 'rgba(0,0,0,1)', 'rgba(0,0,0,0)'),
          transparent: true, opacity: 0.94, depthWrite: false
        });
      }
      if (!geoSet.contact) geoSet.contact = new THREE.PlaneGeometry(spec.W * 1.72, spec.L * 1.48).rotateX(-Math.PI / 2);
      vehicle.contact = mountMesh(geoSet.contact, mats.contact, vehicle.mesh, false);
      vehicle.contact.position.y = 0.033;
    }

    vehicle.headMesh = mountMesh(geoSet.hl, mats.head, vehicle.body, false);
    vehicle.tailMat = new THREE.MeshStandardMaterial({
      color: 0x400000, emissive: 0xff1a2a, emissiveIntensity: 0.6, roughness: 0.3
    });
    vehicle.tailMesh = mountMesh(geoSet.tl, vehicle.tailMat, vehicle.body, false);
    vehicle.revMat = new THREE.MeshStandardMaterial({
      color: 0xd8e2ec, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2
    });
    vehicle.revMesh = mountMesh(geoSet.rev, vehicle.revMat, vehicle.body, false);

    this._mountLicensePlates(vehicle, spec, geoSet, mats);
    this._mountClassHardware(vehicle, spec, mats);
    this._mountDriverDoor(vehicle, spec, mats);
    this._mountDamageParts(vehicle, spec, mats);
    this._mountLightCoronas(vehicle, spec, geoSet, mats);

    // Nighttime headlight beam cones.
    vehicle.cones = [];
    for (const side of LATERAL_SIDES) {
      const cone = new THREE.Mesh(this.coneGeo(), mats.cone);
      cone.position.set(side * (spec.W * 0.5 - 0.3), spec.hf - 0.1, spec.L * 0.5);
      cone.rotation.x = 0.06;
      cone.renderOrder = 3;
      cone.frustumCulled = false;
      vehicle.body.add(cone);
      vehicle.cones.push(cone);
    }

    // Four wheels: [RL, RR, FL, FR] so indices 2 and 3 carry steering pivots.
    vehicle.wheels = [];
    vehicle.wheelPivots = [];
    const trackX = spec.W * 0.5 - 0.16;
    const axleZ = spec.wb * 0.5;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (let i = 0; i < corners.length; i++) {
      const sx = corners[i][0];
      const sz = corners[i][1];
      const steerPivot = new THREE.Group();
      steerPivot.position.set(sx * trackX, spec.wr, sz * axleZ);

      const spinHub = new THREE.Group();
      steerPivot.add(spinHub);

      const tireMesh = new THREE.Mesh(geoSet.tire, mats.tire);
      tireMesh.castShadow = true;
      const rimMesh = new THREE.Mesh(geoSet.rim, mats.rim);
      rimMesh.scale.x = sx;
      spinHub.add(tireMesh, rimMesh);

      vehicle.mesh.add(steerPivot);
      vehicle.wheels.push(spinHub);
      vehicle.wheelPivots.push(steerPivot);
    }

    vehicle.mesh.traverse(node => { node.userData.vehicle = vehicle; });
  }
};
