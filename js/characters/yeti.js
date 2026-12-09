// Yeti town: high-detail sculpted 3d lofi yeti (v7 - frost city sculpted edition)
// Features:
// - 3 body builds: 'classic', 'slim' (athletic V-taper), 'female' (contoured waist, lashes, visor)
// - Dynamic fat/belly deformation across all builds & outfits
// - 7 detailed outfits: 'bare', 'jersey', 'hoodie', 'varsity', 'skirt', 'polo', 'cop'
// - Multi-material SkinnedMesh shading + baked vertex-color AO & fur-tip frost highlights
// - Rich layered fur silhouette, sculpted face/ears/anatomy, & 3rd-person back-view detailing
// - 18-bone body + 10 hand joints, Rig hierarchy compatible with Mixamo retargeting + procedural animation suite

const YETI_SKELETON_SPEC = [
  ['root', -1], ['hips', 0], ['spine', 1], ['chest', 2], ['neck', 3], ['head', 4],
  ['shoulderL', 3], ['elbowL', 6], ['wristL', 7],
  ['shoulderR', 3], ['elbowR', 9], ['wristR', 10],
  ['hipL', 1], ['kneeL', 12], ['ankleL', 13],
  ['hipR', 1], ['kneeR', 15], ['ankleR', 16],
  // Hands: three fingers curl together, the trigger finger and thumb move alone.
  ['fingersL', 8], ['knuckleL', 18], ['triggerL', 8], ['tipL', 20], ['thumbL', 8],
  ['fingersR', 11], ['knuckleR', 23], ['triggerR', 11], ['tipR', 25], ['thumbR', 11]
];
const BONES = YETI_SKELETON_SPEC.map((entry) => entry[0]);
const BONE_PARENT = YETI_SKELETON_SPEC.map((entry) => entry[1]);

// Material slot indices for multi-material SkinnedMesh groups
const MAT_FUR = 0;
const MAT_SKIN = 1;
const MAT_FABRIC = 2;
const MAT_GLOSSY = 3;
const MAT_METAL = 4;

// Authentic Lofi / Frost City fur palette
const YETI_FURS = [
  0xf6f9fc, 0xf6f9fc, 0xf2f6fb, 0xedf4fa, // Classic Frost White (most common)
  0x1d9b77, // Emerald / Teal Yeti
  0xd97b28, // Amber / Orange Yeti
  0x9368de, // Frost Purple Yeti
  0x3b82d6, // Arctic Blue Yeti
  0x25385c, // Midnight Navy Yeti
  0xe87aa8, // Bubblegum Pink Yeti
];

const YETI_SKINS = [
  { skin: 0x5c8dc4, pale: 0xc2d8ee, dark: 0x3b6494, horn: 0x4c7bb0, iris: 0x38bdf8 }, // Classic Lofi Blue
  { skin: 0x57a85d, pale: 0xc3e3c5, dark: 0x37783c, horn: 0x48914e, iris: 0x4ade80 }, // Green Yeti
  { skin: 0xe070a0, pale: 0xf9d2e2, dark: 0xb04876, horn: 0xc95889, iris: 0xf472b6 }, // Pink Yeti
  { skin: 0xe3a83b, pale: 0xf7e1b5, dark: 0xb37c1e, horn: 0xd4962a, iris: 0xfbbf24 }, // Gold Yeti
  { skin: 0x7e6dc7, pale: 0xd4cdf2, dark: 0x564699, horn: 0x6c5bb5, iris: 0xa78bfa }, // Frost Purple
];

const SHIRT_COLORS = [0x0ea5e9, 0xe11d48, 0x16a34a, 0xf59e0b, 0x8b5cf6, 0x1e293b, 0xf472b6, 0xf8fafc, 0x0d9488];
const SHORTS_COLORS = [0x1e3050, 0x1e293b, 0xc9b48c, 0x334155, 0x3b2f5c, 0x3f4e3c];

const Humanoid = {
  material: null,
  materialSet: null,
  inkMaterial: null,

  mat() {
    if (!this.material) {
      this.material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        skinning: true,
        roughness: 0.92,
        metalness: 0.01,
      });
    }
    return this.material;
  },

  materials() {
    if (!this.materialSet) {
      const furMat = this.mat();
      const skinMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        skinning: true,
        roughness: 0.58,
        metalness: 0.04,
      });
      const fabricMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        skinning: true,
        roughness: 0.82,
        metalness: 0.03,
      });
      const glossyMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        skinning: true,
        roughness: 0.16,
        metalness: 0.12,
      });
      const metalMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        skinning: true,
        roughness: 0.20,
        metalness: 0.70,
      });
      this.materialSet = [furMat, skinMat, fabricMat, glossyMat, metalMat];
    }
    return this.materialSet;
  },

  inkMat() {
    if (!this.inkMaterial) {
      this.inkMaterial = new THREE.MeshBasicMaterial({
        color: 0x101c2e,
        side: THREE.BackSide,
        skinning: true,
      });
      this.inkMaterial.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed += normal * 0.0088;`,
        );
      };
    }
    return this.inkMaterial;
  },

  randomLook(randFn = Math.random, role = 'civ') {
    const rng = randFn;
    const kind = role;
    const pick = (pool) => pool[Math.floor(rng() * pool.length)];
    const r = rng();
    const bodyType = r < 0.36 ? 'female' : (r < 0.72 ? 'slim' : 'classic');
    const isFem = bodyType === 'female';
    const isSlim = bodyType === 'slim';
    const fur = pick(YETI_FURS);
    const skinObj = isFem && rng() < 0.45 ? YETI_SKINS[2] : pick(YETI_SKINS);
    const outfit = isFem
      ? pick(['skirt', 'skirt', 'jersey', 'hoodie', 'bare'])
      : pick(['bare', 'bare', 'jersey', 'hoodie', 'varsity', 'polo']);
    const isBare = outfit === 'bare';
    const look = {
      bodyType,
      female: isFem,
      outfit,
      bareFeet: isBare,
      fur,
      skin: skinObj,
      shirt: isFem ? pick([0xf472b6, 0xec4899, 0x8b5cf6, 0x0ea5e9, 0xf8fafc, 0x10b981]) : pick(SHIRT_COLORS),
      pants: isFem ? pick([0xf8fafc, 0x1e293b, 0x3b2f5c]) : pick(SHORTS_COLORS),
      shoeColor: isFem ? 0xf472b6 : pick(SHIRT_COLORS),
      skirt: outfit === 'skirt',
      sleeveless: outfit === 'skirt' || outfit === 'jersey' || isBare,
      shorts: outfit === 'polo' || (outfit === 'jersey' && rng() < 0.7),
      halo: rng() < 0.16,
      fat: kind === 'civ' && rng() < 0.18 ? (0.55 + rng() * 0.45) : 0,
      ninjaBand: rng() < 0.18,
      ninjaColor: pick([0xe11d48, 0x0ea5e9, 0xf59e0b, 0x1e293b]),
      chain: (isBare || outfit === 'hoodie' || outfit === 'jersey') && rng() < 0.35,
      headband: !isFem && !isBare && rng() < 0.32,
      visor: outfit === 'skirt' && rng() < 0.72,
      cap: !isFem && !isBare && rng() < 0.22,
      capColor: pick(SHORTS_COLORS),
      shades: rng() < 0.26,
      blazer: false,
      badge: false,
      height: isFem ? (0.93 + rng() * 0.06) : (isSlim ? (0.98 + rng() * 0.07) : (0.99 + rng() * 0.08)),
      build: isFem ? 0.88 : (isSlim ? 0.85 : 1.02),
    };
    if (kind === 'cop') {
      Object.assign(look, {
        bodyType: 'classic',
        female: false,
        outfit: 'cop',
        bareFeet: false,
        fur: 0xf6f9fc,
        skin: YETI_SKINS[0],
        shirt: 0x1f3050,
        pants: 0xcab690,
        shoeColor: 0x162033,
        skirt: false,
        sleeveless: false,
        shorts: false,
        halo: false,
        ninjaBand: false,
        chain: false,
        headband: false,
        visor: false,
        cap: true,
        capColor: 0x1f3050,
        shades: true,
        blazer: true,
        badge: true,
        height: 1.03,
        build: 1.00,
      });
    }
    if (kind === 'player') {
      Object.assign(look, {
        bodyType: 'slim',
        female: false,
        outfit: 'jersey',
        bareFeet: false,
        fur: 0xf8fbff,
        skin: YETI_SKINS[0],
        shirt: 0x0ea5e9,
        pants: 0x1e3050,
        shoeColor: 0x0ea5e9,
        skirt: false,
        sleeveless: true,
        shorts: true,
        halo: false,
        ninjaBand: false,
        chain: true,
        headband: true,
        visor: false,
        cap: false,
        shades: false,
        blazer: false,
        height: 1.03,
        build: 0.88,
        protagonist: true,
      });
    }
    return look;
  },

  create(look) {
    const H = look.height || 1.0;
    const fat = U.clamp(look.fat || 0, 0, 1);
    const W = (look.build || 1.0) * (1 + fat * 0.14);
    const isFem = Boolean(look.female || look.bodyType === 'female');
    const isSlim = look.bodyType === 'slim';
    const outfit = look.outfit || (look.blazer ? 'cop' : look.skirt ? 'skirt' : 'polo');
    const isBare = outfit === 'bare';
    const isJersey = outfit === 'jersey';
    const isHoodie = outfit === 'hoodie';
    const isVarsity = outfit === 'varsity';
    const isCop = outfit === 'cop' || Boolean(look.blazer);
    const isPolo = outfit === 'polo' || (!isBare && !isJersey && !isHoodie && !isVarsity && !isCop && !look.skirt);

    const C = (hexVal) => new THREE.Color(hexVal).convertSRGBToLinear();

    // Palette
    const fur = C(look.fur || 0xf6f9fc);
    const furLight = fur.clone().lerp(C(0xffffff), 0.25);
    const furShadow = fur.clone().multiplyScalar(0.84);
    const furDeep = fur.clone().multiplyScalar(0.74);
    const skin = C(look.skin.skin);
    const pale = C(look.skin.pale);
    const skinDark = C(look.skin.dark);
    const hornCol = C(look.skin.horn);
    const hornTip = hornCol.clone().multiplyScalar(0.72);
    const irisCol = C(look.skin.iris || 0x38bdf8);
    const shirt = isBare ? fur : C(look.shirt);
    const shirtDark = shirt.clone().multiplyScalar(0.76);
    const shirtLight = shirt.clone().lerp(C(0xffffff), 0.28);
    const pants = isBare ? fur : C(look.pants);
    const pantsDark = pants.clone().multiplyScalar(0.74);
    const shoeCol = C(look.shoeColor || look.shirt);
    const shoeDark = shoeCol.clone().multiplyScalar(0.62);
    const white = C(0xf8fafc);
    const ivory = C(0xeef4fa);
    const clawCol = C(0xdce8f5);
    const dark = C(0x0f172a);
    const rubber = C(0x1e2530);
    const leather = C(0x271d18);
    const gold = C(0xfacc15);
    const silver = C(0xd6dee8);
    const iceCyan = C(0x7dd3fc);
    const aoCool = C(0xb8d4e8);
    const snowCrown = C(0xffffff);
    const noseHi = pale.clone().lerp(snowCrown, 0.45);

    // 18-bone skeleton joint coordinates
    const sw = (isFem ? 0.215 : isSlim ? 0.235 : 0.255) * W;
    const hw = (isFem ? 0.114 : isSlim ? 0.102 : 0.118) * W;
    const J = {
      root: [0, 0, 0],
      hips: [0, 0.87, 0],
      spine: [0, 0.99, 0],
      chest: [0, 1.25, 0],
      neck: [0, 1.46, 0],
      head: [0, 1.63, 0.015],
      shoulderL: [sw, 1.40, 0],
      elbowL: [sw + 0.044, 1.11, -0.01],
      wristL: [sw + 0.068, 0.83, 0.01],
      shoulderR: [-sw, 1.40, 0],
      elbowR: [-sw - 0.044, 1.11, -0.01],
      wristR: [-sw - 0.068, 0.83, 0.01],
      hipL: [hw, 0.85, 0],
      kneeL: [hw + 0.005, 0.48, 0.01],
      ankleL: [hw + 0.008, 0.11, 0],
      hipR: [-hw, 0.85, 0],
      kneeR: [-hw - 0.005, 0.48, 0.01],
      ankleR: [-hw - 0.008, 0.11, 0],
    };
    Object.keys(J).forEach((jointKey) => {
      const pt = J[jointKey];
      J[jointKey] = [pt[0], pt[1] * H, pt[2] * H];
    });

    // Hand joints sit at the knuckles, the middle of the fingers and the thumb root.
    const handScale = (isFem ? 0.86 : isSlim ? 0.92 : 1.0) * W;
    for (const [side, sgn] of [['L', 1], ['R', -1]]) {
      const hx = sgn * (sw + 0.068);
      J['fingers' + side] = [hx, 0.739 * H, 0.012];
      J['knuckle' + side] = [hx - sgn * 0.012 * handScale, 0.701 * H, 0.012];
      J['trigger' + side] = [hx, 0.739 * H, 0.012 + 0.038 * handScale];
      J['tip' + side] = [hx - sgn * 0.012 * handScale, 0.703 * H, 0.012 + 0.040 * handScale];
      J['thumb' + side] = [hx - sgn * 0.016 * handScale, 0.777 * H, 0.012 + 0.045 * handScale];
    }

    // Dynamic belly helpers so torso front & back accessories never clip when fat > 0
    const bellyFactor = (y) => (fat > 0.01 ? fat * Math.exp(-Math.pow((y / H - 1.02) / 0.24, 2)) : 0);
    const bellyFrontZ = (baseZ, y) => {
      const b = bellyFactor(y);
      return baseZ * (1 + b * 0.56) + b * 0.085 * W;
    };
    const torsoBackZ = (baseBackDist, y) => {
      const b = bellyFactor(y);
      return -(baseBackDist * (1 + b * 0.56) - b * 0.085 * W);
    };
    const bellyScaleX = (y) => 1 + bellyFactor(y) * 0.34;

    // Geometry collection helpers (tagged with material slot & optional shading metadata)
    const parts = [];
    const bi = (jointName) => BONES.indexOf(jointName);
    const v3 = (coords) => new THREE.Vector3(coords[0], coords[1], coords[2]);
    const push = (geo, matrix, color, bone, child = 0, transition = null, mat = MAT_FUR, meta = null) => {
      parts.push({ geo, matrix, color, bone, child, transition, mat, meta });
    };

    const sphere = (c, sx, sy, sz, color, bone, seg = 12, mat = MAT_FUR, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg >> 1));
      g.scale(sx, sy, sz);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(c[0], c[1], c[2]);
      push(g, m, color, bi(bone), 0, null, mat);
    };

    const box = (c, sx, sy, sz, color, bone, rx = 0, ry = 0, rz = 0, mat = MAT_FABRIC) => {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(c[0], c[1], c[2]);
      push(g, m, color, bi(bone), 0, null, mat);
    };

    const cone = (c, r, h, color, bone, rx = 0, ry = 0, rz = 0, seg = 6, mat = MAT_FUR) => {
      const g = new THREE.ConeGeometry(r, h, seg);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(c[0], c[1], c[2]);
      push(g, m, color, bi(bone), 0, null, mat);
    };

    const tube = (pts, r, color, bone, segs = 10, radSeg = 6, mat = MAT_SKIN) => {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), segs, r, radSeg, false);
      push(g, new THREE.Matrix4(), color, bi(bone), 0, null, mat);
    };

    // Sculpted tapered fur lock (tagged for root-to-tip baked AO & snow-tip shading)
    const furTuft = (c, radius, len, color, bone, rx = 0, ry = 0, rz = 0, seg = 5) => {
      const g = new THREE.ConeGeometry(radius, len, seg);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(c[0], c[1], c[2]);
      push(g, m, color, bi(bone), 0, null, MAT_FUR, { isTuft: true, tuftLen: len });
    };

    // Small round bead for finger joints: 32 triangles instead of a full sphere.
    const bead = (c, r, color, bone, sx = 1, sy = 1, sz = 1) => {
      const g = new THREE.OctahedronGeometry(1, 1);
      g.scale(r * sx, r * sy, r * sz);
      push(g, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]), color, bi(bone), 0, null, MAT_SKIN);
    };

    // Arm and leg fur: a broad, flat lock that lies along the limb, so the ink outline reads it as fur and not as a shard.
    const furLock = (c, radius, len, color, bone, rx, ry, rz) => {
      const tilt = rx - Math.PI;
      const g = new THREE.OctahedronGeometry(1, 1);
      g.scale(radius * 1.15, len * 0.66, radius * 0.55);
      const turn = Math.atan2(Math.sin(rz) || 1e-4, -Math.sin(tilt));
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt * 0.3, turn, rz * 0.3))
        .setPosition(c[0] - Math.sin(rz) * radius * 0.9, c[1], c[2] + Math.sin(tilt) * radius * 0.9);
      push(g, m, color, bi(bone), 0, null, MAT_FUR, { isTuft: true, tuftLen: len });
    };

    const seg = look.protagonist ? 22 : 16;
    const loftTube = (rawRows, color, joint, child = null, transition = null, n = seg, pleatAmp = 0, mat = MAT_FABRIC) => {
      const rows = rawRows[0][0] <= rawRows[rawRows.length - 1][0] ? rawRows : rawRows.slice().reverse();
      const xyz = [];
      const idx = [];
      for (let i = 0; i < rows.length; i++) {
        let [y, rx, rz, x = 0, z = 0] = rows[i];
        if (fat > 0.01 && (joint === 'hips' || joint === 'spine' || joint === 'chest')) {
          const belly = fat * Math.exp(-Math.pow((y / H - 1.02) / 0.24, 2));
          rx *= (1 + belly * 0.34);
          rz *= (1 + belly * 0.56);
          z += belly * 0.085 * W;
        }
        const frac = i / Math.max(1, rows.length - 1);
        const pleatScale = pleatAmp * (1 - frac * 0.7);
        for (let j = 0; j < n; j++) {
          const a = (j * 2 * Math.PI) / n;
          const wave = pleatScale ? 1 + pleatScale * Math.cos(j * 12 * (2 * Math.PI / n)) : 1;
          xyz.push(x + Math.sin(a) * rx * wave, y, z + Math.cos(a) * rz * wave);
          if (i) {
            const l = i * n + j;
            const r = i * n + ((j + 1) % n);
            idx.push(l - n, r - n, l, l, r - n, r);
          }
        }
      }
      const capRing = (rowIdx, flip) => {
        const [y, , , x = 0, z = 0] = rows[rowIdx];
        const ci = xyz.length / 3;
        xyz.push(x, y, z);
        for (let j = 0; j < n; j++) {
          const a = rowIdx * n + j;
          const b = rowIdx * n + ((j + 1) % n);
          if (flip) idx.push(ci, b, a);
          else idx.push(ci, a, b);
        }
      };
      capRing(0, true);
      capRing(rows.length - 1, false);

      const loftGeo = new THREE.BufferGeometry();
      loftGeo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      loftGeo.setIndex(idx);
      loftGeo.computeVertexNormals();
      push(loftGeo, new THREE.Matrix4(), color, bi(joint), child ? bi(child) : 0, transition, mat);
    };

    const torsoMat = isBare ? MAT_FUR : MAT_FABRIC;
    const pantsMat = isBare ? MAT_FUR : MAT_FABRIC;

    
    // 1. TORSO SILHOUETTE (Classic / Slim Athletic / Female)
    
    if (isFem) {
      loftTube([
        [0.74 * H, 0.214 * W, 0.156 * W, 0, -0.006 * W],
        [0.84 * H, 0.222 * W, 0.162 * W, 0, -0.006 * W],
        [0.95 * H, 0.180 * W, 0.130 * W, 0, 0.0],
      ], look.skirt ? white : pants, 'hips', null, null, seg, 0, pantsMat);

      loftTube([
        [0.93 * H, 0.178 * W, 0.128 * W, 0, 0.0],
        [1.04 * H, 0.172 * W, 0.124 * W, 0, 0.0],
        [1.16 * H, 0.204 * W, 0.156 * W, 0, 0.022 * W],
        [1.26 * H, 0.214 * W, 0.160 * W, 0, 0.020 * W],
        [1.36 * H, 0.218 * W, 0.140 * W, 0, 0.004 * W],
        [1.44 * H, 0.188 * W, 0.124 * W, 0, 0.0],
        [1.47 * H, 0.132 * W, 0.108 * W, 0, 0.0],
      ], shirt, 'spine', 'chest', [1.08 * H, 1.30 * H], seg, 0, torsoMat);

      if (!isBare) {
        // Fitted knit waistband / belt + metallic buckle
        loftTube([
          [0.905 * H, 0.202 * W, 0.148 * W, 0, -0.002 * W],
          [0.948 * H, 0.186 * W, 0.136 * W, 0, 0.0],
        ], look.skirt ? leather : shirtDark, 'hips', null, null, 18, 0, MAT_FABRIC);
        if (look.skirt) {
          const bkZ = bellyFrontZ(0.146 * W, 0.925 * H);
          box([0, 0.925 * H, bkZ], 0.050 * W, 0.036 * H, 0.016 * W, gold, 'hips', 0, 0, 0, MAT_METAL);
          box([0, 0.925 * H, bkZ + 0.004 * W], 0.024 * W, 0.018 * H, 0.012 * W, leather, 'hips', 0, 0, 0, MAT_FABRIC);
          // Knit neckline rib trim
          const femNeck = new THREE.TorusGeometry(0.126 * W, 0.013 * W, 7, 18);
          femNeck.rotateX(Math.PI / 2 + 0.14);
          push(femNeck, new THREE.Matrix4().makeTranslation(0, 1.45 * H, 0.012 * W), shirtLight, bi('chest'), 0, null, MAT_FABRIC);
        }
      }

      if (look.skirt) {
        // Pleated athletic/street skirt + double contrast hem stripe
        loftTube([
          [0.57 * H, 0.278 * W, 0.224 * W, 0, -0.004 * W],
          [0.72 * H, 0.244 * W, 0.190 * W, 0, -0.004 * W],
          [0.89 * H, 0.204 * W, 0.150 * W, 0, -0.002 * W],
        ], white, 'hips', null, null, 28, 0.062, MAT_FABRIC);
        loftTube([
          [0.562 * H, 0.283 * W, 0.229 * W, 0, -0.004 * W],
          [0.598 * H, 0.274 * W, 0.221 * W, 0, -0.004 * W],
        ], shirt, 'hips', null, null, 28, 0.062, MAT_FABRIC);
        loftTube([
          [0.618 * H, 0.268 * W, 0.214 * W, 0, -0.004 * W],
          [0.632 * H, 0.265 * W, 0.211 * W, 0, -0.004 * W],
        ], shirtDark, 'hips', null, null, 28, 0.056, MAT_FABRIC);
      }
    } else if (isSlim) {
      loftTube([
        [0.73 * H, 0.194 * W, 0.138 * W, 0, -0.004 * W],
        [0.85 * H, 0.200 * W, 0.140 * W, 0, -0.004 * W],
        [0.98 * H, 0.190 * W, 0.132 * W, 0, -0.002 * W],
      ], pants, 'hips', null, null, seg, 0, pantsMat);

      loftTube([
        [0.94 * H, 0.188 * W, 0.132 * W, 0, -0.002 * W],
        [1.06 * H, 0.192 * W, 0.132 * W, 0, 0.0],
        [1.18 * H, 0.214 * W, 0.148 * W, 0, 0.006 * W],
        [1.30 * H, 0.238 * W, 0.156 * W, 0, 0.010 * W],
        [1.39 * H, 0.244 * W, 0.146 * W, 0, 0.004 * W],
        [1.45 * H, 0.182 * W, 0.122 * W, 0, 0.0],
        [1.48 * H, 0.132 * W, 0.108 * W, 0, 0.0],
      ], shirt, 'spine', 'chest', [1.08 * H, 1.30 * H], seg, 0, torsoMat);
    } else {
      loftTube([
        [0.74 * H, 0.212 * W, 0.162 * W, 0, 0.01 * W],
        [0.84 * H, 0.230 * W, 0.180 * W, 0, 0.016 * W],
        [0.98 * H, 0.224 * W, 0.182 * W, 0, 0.026 * W],
      ], pants, 'hips', null, null, seg, 0, pantsMat);

      loftTube([
        [0.94 * H, 0.230 * W, 0.188 * W, 0, 0.026 * W],
        [1.05 * H, 0.240 * W, 0.198 * W, 0, 0.036 * W],
        [1.17 * H, 0.244 * W, 0.190 * W, 0, 0.024 * W],
        [1.29 * H, 0.256 * W, 0.180 * W, 0, 0.012 * W],
        [1.38 * H, 0.268 * W, 0.162 * W, 0, 0.004 * W],
        [1.44 * H, 0.230 * W, 0.138 * W, 0, 0.0],
        [1.48 * H, 0.148 * W, 0.120 * W, 0, 0.0],
      ], shirt, 'spine', 'chest', [1.08 * H, 1.30 * H], seg, 0, torsoMat);
    }

    
    // 1B. BASE YETI TORSO FUR SCULPTING (Neck Ruff, Pec/Rib Definition, Chest Tuft)
    
    const chestBaseZ = (isSlim ? 0.156 : isFem ? 0.164 : 0.180) * W;
    const chestBackDist = (isSlim ? 0.145 : isFem ? 0.138 : 0.166) * W;
    const chestFrontZ = bellyFrontZ(chestBaseZ, 1.26 * H);
    const waistBaseRX = (isFem ? 0.196 : isSlim ? 0.194 : 0.230) * W;
    const waistBaseRZ = (isFem ? 0.140 : isSlim ? 0.138 : 0.186) * W;

    // Shoulder & neck fur mane/ruff framing the collar & traps (scales cleanly with build)
    const ruffCount = isBare ? 12 : 8;
    const ruffRadX = (isFem ? 0.145 : isSlim ? 0.154 : 0.170) * W;
    const ruffRadZ = (isFem ? 0.118 : isSlim ? 0.124 : 0.136) * W;
    for (let i = 0; i < ruffCount; i++) {
      const a = (i / ruffCount) * Math.PI * 2;
      // Leave small clearance at very front when cop tie/blazer collar sits high
      if (isCop && Math.cos(a) > 0.72) continue;
      const rx = Math.sin(a) * ruffRadX;
      const rz = Math.cos(a) * ruffRadZ;
      const tiltOut = 0.48;
      furTuft(
        [rx, 1.465 * H, rz],
        (isBare ? 0.036 : 0.028) * W,
        (isBare ? 0.088 : 0.064) * H,
        i % 2 === 0 ? fur : furShadow,
        'chest',
        Math.cos(a) * tiltOut + Math.PI,
        0,
        -Math.sin(a) * tiltOut,
        5,
      );
    }

    // Back-of-neck cascading fur tufts (visible from 3rd-person camera even on clothed builds!)
    if (!isHoodie) {
      for (const s of [-1, 0, 1]) {
        furTuft(
          [s * 0.056 * W, 1.435 * H, torsoBackZ(chestBackDist * 0.76, 1.435 * H) - 0.008 * W],
          (s === 0 ? 0.034 : 0.026) * W,
          (s === 0 ? 0.084 : 0.068) * H,
          s === 0 ? furLight : fur,
          'chest',
          Math.PI + 0.34,
          0,
          -s * 0.18,
          5,
        );
      }
    }

    if (isBare) {
      // Sculpted pec & rib definition + layered central V-shaped chest fur tuft
      const pecZ = bellyFrontZ((isFem ? 0.145 : isSlim ? 0.142 : 0.162) * W, 1.28 * H);
      if (!isFem) {
        for (const s of [-1, 1]) {
          sphere([s * 0.088 * W * bellyScaleX(1.28 * H), 1.285 * H, pecZ], 0.082 * W, 0.062 * H, 0.044 * W, furLight, 'chest', 10, MAT_FUR);
          // Subtle under-pec rib contour
          sphere([s * 0.078 * W * bellyScaleX(1.16 * H), 1.155 * H, bellyFrontZ(chestBaseZ * 0.86, 1.155 * H)], 0.062 * W, 0.036 * H, 0.034 * W, furShadow, 'spine', 8, MAT_FUR);
        }
      }
      // Central layered chest fur tuft (3 staggered spikes pointing downward)
      const cfZ = bellyFrontZ(chestBaseZ * 0.98, 1.27 * H);
      furTuft([0, 1.255 * H, cfZ + 0.012 * W], 0.042 * W, 0.105 * H, furLight, 'chest', Math.PI - 0.22, 0, 0, 5);
      furTuft([-0.036 * W, 1.295 * H, cfZ + 0.004 * W], 0.032 * W, 0.085 * H, fur, 'chest', Math.PI - 0.18, 0, 0.24, 5);
      furTuft([0.036 * W, 1.295 * H, cfZ + 0.004 * W], 0.032 * W, 0.085 * H, fur, 'chest', Math.PI - 0.18, 0, -0.24, 5);
      // Lower belly fur tuft
      furTuft([0, 1.07 * H, bellyFrontZ(chestBaseZ * 0.92, 1.07 * H) + 0.008 * W], 0.036 * W, 0.075 * H, furShadow, 'spine', Math.PI - 0.16, 0, 0, 5);

      // ---- 3RD-PERSON BACK SCULPTING: Scapula Contours, Spine Fur Ridge & Shoulder-Blade Tufts ----
      for (const s of [-1, 1]) {
        const scY = 1.30 * H;
        const scZ = torsoBackZ(chestBackDist * 0.92, scY);
        // Sculpted shoulder-blade (scapula) muscle/fur contour
        sphere([s * 0.095 * W, scY, scZ + 0.014 * W], 0.072 * W, 0.076 * H, 0.036 * W, furLight, 'chest', 8, MAT_FUR);
        // Layered shoulder-blade fur tufts fanning outward
        furTuft([s * 0.105 * W, 1.335 * H, scZ - 0.008 * W], 0.030 * W, 0.086 * H, furLight, 'chest', Math.PI + 0.28, 0, -s * 0.34, 5);
        furTuft([s * 0.128 * W, 1.245 * H, torsoBackZ(chestBackDist * 0.90, 1.245 * H) - 0.006 * W], 0.026 * W, 0.076 * H, fur, 'chest', Math.PI + 0.22, 0, -s * 0.42, 5);
        // Lower-back flank tuft
        furTuft([s * 0.082 * W, 1.045 * H, torsoBackZ(chestBackDist * 0.88, 1.045 * H) - 0.004 * W], 0.024 * W, 0.068 * H, furShadow, 'spine', Math.PI + 0.18, 0, -s * 0.24, 5);
      }
      // Central spine fur ridge (5 staggered downward-sweeping dorsal locks)
      const spineLocks = [
        { y: 1.385, r: 0.036, h: 0.094, bone: 'chest', col: furLight },
        { y: 1.300, r: 0.034, h: 0.092, bone: 'chest', col: fur },
        { y: 1.210, r: 0.032, h: 0.086, bone: 'chest', col: furLight },
        { y: 1.115, r: 0.030, h: 0.080, bone: 'spine', col: fur },
        { y: 1.015, r: 0.028, h: 0.072, bone: 'spine', col: furShadow },
      ];
      for (const sl of spineLocks) {
        const sy = sl.y * H;
        furTuft([0, sy, torsoBackZ(chestBackDist * 0.96, sy) - 0.010 * W], sl.r * W, sl.h * H, sl.col, sl.bone, Math.PI + 0.28, 0, 0, 5);
      }
    } else if (isJersey || isPolo || isHoodie) {
      // Fluffy chest fur tuft peeking cleanly above open collar/V-neck
      const peekZ = bellyFrontZ((isSlim ? 0.118 : isFem ? 0.120 : 0.132) * W, 1.43 * H);
      furTuft([0, 1.425 * H, peekZ + 0.012 * W], 0.026 * W, 0.056 * H, furLight, 'chest', Math.PI - 0.28, 0, 0, 5);
      furTuft([-0.022 * W, 1.44 * H, peekZ + 0.008 * W], 0.020 * W, 0.045 * H, fur, 'chest', Math.PI - 0.24, 0, 0.22, 5);
      furTuft([0.022 * W, 1.44 * H, peekZ + 0.008 * W], 0.020 * W, 0.045 * H, fur, 'chest', Math.PI - 0.24, 0, -0.22, 5);
    }

    
    // 1C. OUTFIT TORSO DETAILING (Cop / Jersey / Hoodie / Varsity / Polo / Belt)
    
    if (isCop) {
      // Crisp Frost Patrol uniform: white undershirt, navy tie, brass badge, twin pockets, epaulets, utility belt!
      const tieZ = bellyFrontZ(0.168 * W, 1.32 * H);
      box([0, 1.35 * H, tieZ - 0.014 * W], 0.092 * W, 0.22 * H, 0.042 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // Folded shirt collar flaps
      for (const s of [-1, 1]) {
        box([s * 0.058 * W, 1.445 * H, tieZ - 0.004 * W], 0.068 * W, 0.046 * H, 0.022 * W, shirtLight, 'chest', 0.18, s * 0.25, -s * 0.34, MAT_FABRIC);
      }
      // Crisp navy tie + knot
      box([0, 1.425 * H, tieZ + 0.012 * W], 0.032 * W, 0.032 * H, 0.022 * W, C(0x111c33), 'chest', 0, 0, 0, MAT_FABRIC);
      box([0, 1.29 * H, tieZ + 0.014 * W], 0.034 * W, 0.24 * H, 0.016 * W, C(0x162440), 'chest', 0, 0, 0, MAT_FABRIC);
      // Brass tie bar
      box([0, 1.27 * H, tieZ + 0.024 * W], 0.036 * W, 0.008 * H, 0.008 * W, gold, 'chest', 0, 0, 0, MAT_METAL);

      // Twin breast pockets with buttoned flaps
      const pockZ = bellyFrontZ(0.172 * W, 1.23 * H);
      for (const s of [-1, 1]) {
        const px = s * 0.112 * W * bellyScaleX(1.23 * H);
        box([px, 1.225 * H, pockZ], 0.072 * W, 0.078 * H, 0.018 * W, shirtDark, 'chest', 0, s * 0.24, 0, MAT_FABRIC);
        box([px, 1.258 * H, pockZ + 0.006 * W], 0.076 * W, 0.024 * H, 0.016 * W, shirtLight, 'chest', 0, s * 0.24, 0, MAT_FABRIC);
        sphere([px, 1.250 * H, pockZ + 0.016 * W], 0.008 * W, 0.008 * H, 0.006 * W, gold, 'chest', 6, MAT_METAL);
      }
      // Brass Frost Patrol shield badge on left chest
      if (look.badge) {
        const bx = 0.112 * W * bellyScaleX(1.31 * H);
        const bz = bellyFrontZ(0.176 * W, 1.31 * H);
        sphere([bx, 1.315 * H, bz], 0.030 * W, 0.036 * H, 0.014 * W, gold, 'chest', 8, MAT_METAL);
        sphere([bx, 1.315 * H, bz + 0.010 * W], 0.015 * W, 0.018 * H, 0.008 * W, C(0x162440), 'chest', 6, MAT_GLOSSY);
      }
      // Shoulder epaulets with brass buttons
      for (const s of [-1, 1]) {
        box([s * 0.185 * W, 1.435 * H, 0.002 * W], 0.095 * W, 0.016 * H, 0.044 * W, shirtDark, 'chest', 0, 0, -s * 0.22, MAT_FABRIC);
        sphere([s * 0.148 * W, 1.448 * H, 0.002 * W], 0.009 * W, 0.009 * H, 0.009 * W, gold, 'chest', 6, MAT_METAL);
      }
      // Tactical utility belt with brass buckle, radio pouch + antenna, and side holster pouch
      loftTube([
        [0.915 * H, waistBaseRX * 1.04, waistBaseRZ * 1.05, 0, 0.022 * W],
        [0.975 * H, waistBaseRX * 1.04, waistBaseRZ * 1.05, 0, 0.022 * W],
      ], leather, 'hips', null, null, 20, 0, MAT_FABRIC);
      const beltFront = bellyFrontZ(waistBaseRZ * 1.06 + 0.022 * W, 0.945 * H);
      box([0, 0.945 * H, beltFront], 0.068 * W, 0.052 * H, 0.020 * W, gold, 'hips', 0, 0, 0, MAT_METAL);
      box([0, 0.945 * H, beltFront + 0.006 * W], 0.036 * W, 0.028 * H, 0.012 * W, leather, 'hips', 0, 0, 0, MAT_FABRIC);
      // Radio pouch + antenna on left hip
      const radX = (waistBaseRX * 1.06) * bellyScaleX(0.945 * H);
      box([radX, 0.945 * H, 0.04 * W], 0.036 * W, 0.072 * H, 0.052 * W, rubber, 'hips', 0, 0, 0, MAT_FABRIC);
      box([radX + 0.008 * W, 1.02 * H, 0.045 * W], 0.007 * W, 0.095 * H, 0.007 * W, dark, 'hips', 0, 0, -0.06, MAT_METAL);
      // Baton/holster pouch on right hip
      box([-radX, 0.94 * H, 0.03 * W], 0.034 * W, 0.082 * H, 0.046 * W, leather, 'hips', 0, 0, 0, MAT_FABRIC);
      box([-radX - 0.006 * W, 0.955 * H, 0.03 * W], 0.014 * W, 0.014 * H, 0.014 * W, gold, 'hips', 0, 0, 0, MAT_METAL);
      // Cop 3rd-person back detailing: shoulder yoke, center box-pleat seam, rear handcuff case, belt keepers & back pocket flaps
      const copBackZ = torsoBackZ(chestBackDist * 0.98, 1.32 * H);
      box([0, 1.365 * H, copBackZ], 0.34 * W, 0.022 * H, 0.014 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0, 1.20 * H, torsoBackZ(chestBackDist * 0.99, 1.20 * H)], 0.020 * W, 0.32 * H, 0.012 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      // Rear handcuff pouch + twin belt keepers on back of utility belt
      const copBeltBack = torsoBackZ(waistBaseRZ * 1.04 - 0.022 * W, 0.945 * H);
      box([0.058 * W, 0.945 * H, copBeltBack - 0.012 * W], 0.068 * W, 0.068 * H, 0.032 * W, leather, 'hips', 0, 0, 0, MAT_FABRIC);
      sphere([0.058 * W, 0.945 * H, copBeltBack - 0.028 * W], 0.009 * W, 0.009 * H, 0.007 * W, gold, 'hips', 6, MAT_METAL);
      box([-0.062 * W, 0.945 * H, copBeltBack - 0.008 * W], 0.052 * W, 0.062 * H, 0.024 * W, rubber, 'hips', 0, 0, 0, MAT_FABRIC);
      for (const s of [-1, 1]) {
        // Buttoned back trouser pocket flaps
        const bpZ = torsoBackZ((isFem ? 0.160 : isSlim ? 0.142 : 0.168) * W, 0.83 * H);
        box([s * 0.095 * W, 0.842 * H, bpZ], 0.088 * W, 0.026 * H, 0.014 * W, pantsDark, 'hips', 0, -s * 0.18, 0, MAT_FABRIC);
        sphere([s * 0.095 * W, 0.838 * H, bpZ - 0.008 * W], 0.007 * W, 0.007 * H, 0.006 * W, dark, 'hips', 5, MAT_GLOSSY);
      }
    } else if (isJersey) {
      // Basketball / LOFI Jersey: V-neck rib trim, contrast armhole piping, icy chest stripe + "01" number, ribbed hem
      const neckTrim = new THREE.TorusGeometry(0.128 * W, 0.015 * W, 8, 20);
      neckTrim.rotateX(Math.PI / 2 + 0.18);
      push(neckTrim, new THREE.Matrix4().makeTranslation(0, 1.456 * H, 0.018 * W), white, bi('chest'), 0, null, MAT_FABRIC);
      // V-neck front ribs
      const vZ = bellyFrontZ(chestBaseZ * 0.92, 1.39 * H);
      for (const s of [-1, 1]) {
        box([s * 0.042 * W, 1.395 * H, vZ], 0.018 * W, 0.115 * H, 0.016 * W, white, 'chest', 0.14, 0, s * 0.56, MAT_FABRIC);
      }
      // Contrast armhole piping around both shoulders
      for (const s of [-1, 1]) {
        const pipe = new THREE.TorusGeometry(0.098 * W, 0.012 * W, 6, 14);
        pipe.rotateY(Math.PI / 2);
        push(pipe, new THREE.Matrix4().makeTranslation(s * sw * 0.88, 1.365 * H, 0.002 * W), white, bi('chest'), 0, null, MAT_FABRIC);
      }
      // Icy horizontal accent stripe across chest
      const stripeZ = bellyFrontZ(chestBaseZ, 1.25 * H);
      box([0, 1.255 * H, stripeZ], 0.24 * W * bellyScaleX(1.25 * H), 0.036 * H, 0.020 * W, iceCyan, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0, 1.255 * H, stripeZ + 0.005 * W], 0.22 * W * bellyScaleX(1.25 * H), 0.018 * H, 0.016 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // Sculpted "01" jersey number below chest stripe
      const numZ = bellyFrontZ(chestBaseZ * 0.97, 1.145 * H);
      // "0" (left)
      box([-0.044 * W, 1.148 * H, numZ], 0.014 * W, 0.072 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([-0.012 * W, 1.148 * H, numZ], 0.014 * W, 0.072 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([-0.028 * W, 1.180 * H, numZ], 0.046 * W, 0.014 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([-0.028 * W, 1.116 * H, numZ], 0.046 * W, 0.014 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // "1" (right)
      box([0.032 * W, 1.148 * H, numZ], 0.015 * W, 0.076 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0.020 * W, 1.176 * H, numZ], 0.022 * W, 0.014 * H, 0.014 * W, white, 'chest', 0, 0, 0.35, MAT_FABRIC);
      box([0.032 * W, 1.114 * H, numZ], 0.036 * W, 0.013 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // Ribbed waist hem band
      loftTube([
        [0.93 * H, waistBaseRX * 1.01, waistBaseRZ * 1.01, 0, 0.002 * W],
        [0.962 * H, waistBaseRX * 1.02, waistBaseRZ * 1.02, 0, 0.002 * W],
      ], white, 'spine', null, null, 20, 0, MAT_FABRIC);
      // ---- 3RD-PERSON BACK JERSEY DETAIL: Horizontal Icy Stripe + Crisp "01" Back Number + Yoke Seam ----
      const jBackStripeZ = torsoBackZ(chestBackDist * 0.98, 1.29 * H);
      box([0, 1.305 * H, jBackStripeZ], 0.24 * W * bellyScaleX(1.305 * H), 0.034 * H, 0.018 * W, iceCyan, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0, 1.305 * H, jBackStripeZ - 0.005 * W], 0.22 * W * bellyScaleX(1.305 * H), 0.016 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // Back shoulder yoke seam
      box([0, 1.395 * H, torsoBackZ(chestBackDist * 0.92, 1.395 * H)], 0.28 * W, 0.014 * H, 0.012 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      // Large sculpted back jersey number "01" (oriented left-to-right when viewed from behind: +X is left, -X is right!)
      const bNumZ = torsoBackZ(chestBackDist * 0.98, 1.155 * H);
      // "0" (viewer's left = +X)
      box([0.056 * W, 1.155 * H, bNumZ], 0.016 * W, 0.112 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0.014 * W, 1.155 * H, bNumZ], 0.016 * W, 0.112 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0.035 * W, 1.204 * H, bNumZ], 0.058 * W, 0.016 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0.035 * W, 1.106 * H, bNumZ], 0.058 * W, 0.016 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // "1" (viewer's right = -X)
      box([-0.042 * W, 1.155 * H, bNumZ], 0.018 * W, 0.116 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([-0.026 * W, 1.198 * H, bNumZ], 0.026 * W, 0.016 * H, 0.014 * W, white, 'chest', 0, 0, -0.35, MAT_FABRIC);
      box([-0.042 * W, 1.104 * H, bNumZ], 0.048 * W, 0.015 * H, 0.014 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
    } else if (isHoodie) {
      // Streetwear Hoodie: sculpted folded hood + cavity, center hood seam, 2 hanging drawstring cords with metallic aglets, kangaroo pocket, ribbed hem
      sphere([0, 1.455 * H, -0.112 * W], 0.192 * W, 0.112 * H, 0.152 * W, shirt, 'chest', 14, MAT_FABRIC);
      // Layered folded hood drapery resting across upper shoulder blades (crisp 3rd-person silhouette!)
      sphere([0, 1.385 * H, -0.145 * W], 0.156 * W, 0.072 * H, 0.075 * W, shirt, 'chest', 12, MAT_FABRIC);
      // Center-back hood seam rib
      tube([
        [0, 1.545 * H, -0.115 * W],
        [0, 1.465 * H, -0.242 * W],
        [0, 1.355 * H, -0.206 * W],
      ], 0.010 * W, shirtDark, 'chest', 6, 5, MAT_FABRIC);
      // Inner hood fold shadow
      sphere([0, 1.465 * H, -0.078 * W], 0.148 * W, 0.080 * H, 0.106 * W, shirtDark, 'chest', 10, MAT_FABRIC);
      // Back yoke stitch seam across shoulder blades
      box([0, 1.285 * H, torsoBackZ(chestBackDist * 0.98, 1.285 * H)], 0.30 * W, 0.014 * H, 0.012 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      // Collar wrap
      loftTube([
        [1.415 * H, 0.175 * W, 0.148 * W, 0, -0.01 * W],
        [1.485 * H, 0.160 * W, 0.138 * W, 0, -0.01 * W],
      ], shirt, 'chest', null, null, 18, 0, MAT_FABRIC);
      // Two hanging drawstring cords with metallic eyelets & aglet tips
      const cordZ = bellyFrontZ(chestBaseZ * 0.96, 1.36 * H);
      for (const s of [-1, 1]) {
        sphere([s * 0.042 * W, 1.438 * H, cordZ - 0.004 * W], 0.009 * W, 0.009 * H, 0.007 * W, silver, 'chest', 6, MAT_METAL);
        tube([
          [s * 0.042 * W, 1.438 * H, cordZ - 0.002 * W],
          [s * 0.048 * W, 1.35 * H, cordZ + 0.010 * W],
          [s * 0.044 * W, 1.255 * H, cordZ + 0.014 * W],
        ], 0.0075 * W, white, 'chest', 6, 5, MAT_FABRIC);
        // Metallic aglet tips
        cone([s * 0.044 * W, 1.242 * H, cordZ + 0.014 * W], 0.0095 * W, 0.024 * H, silver, 'chest', Math.PI, 0, 0, 6, MAT_METAL);
      }
      // Sculpted front kangaroo pocket with angled side entries
      const kpZ = bellyFrontZ((isSlim ? 0.136 : isFem ? 0.130 : 0.188) * W, 1.055 * H);
      const kpW = 0.215 * W * bellyScaleX(1.055 * H);
      box([0, 1.055 * H, kpZ], kpW, 0.128 * H, 0.032 * W, shirtDark, 'spine', 0, 0, 0, MAT_FABRIC);
      for (const s of [-1, 1]) {
        box([s * (kpW * 0.48), 1.062 * H, kpZ + 0.008 * W], 0.016 * W, 0.112 * H, 0.020 * W, shirtLight, 'spine', 0, 0, -s * 0.20, MAT_FABRIC);
      }
      // Ribbed hoodie hem
      loftTube([
        [0.925 * H, waistBaseRX * 1.02, waistBaseRZ * 1.02, 0, 0.002 * W],
        [0.968 * H, waistBaseRX * 1.03, waistBaseRZ * 1.03, 0, 0.002 * W],
      ], shirtDark, 'spine', null, null, 20, 0, MAT_FABRIC);
    } else if (isVarsity) {
      // Varsity Jacket: snap-button placket, 5 metallic snaps, striped collar & hem ribbing, chest letterman patch
      const plZ = bellyFrontZ(chestBaseZ, 1.22 * H);
      box([0, 1.21 * H, plZ], 0.064 * W, 0.46 * H, 0.020 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      // 5 metallic snap buttons down center placket
      for (let biIdx = 0; biIdx < 5; biIdx++) {
        const by = (1.03 + biIdx * 0.088) * H;
        sphere([0, by, bellyFrontZ(chestBaseZ, by) + 0.013 * W], 0.010 * W, 0.010 * H, 0.008 * W, silver, biIdx < 2 ? 'spine' : 'chest', 6, MAT_METAL);
      }
      // Striped ribbed collar (shirt -> white -> shirt)
      loftTube([
        [1.435 * H, 0.168 * W, 0.140 * W, 0, 0.002 * W],
        [1.456 * H, 0.160 * W, 0.132 * W, 0, 0.002 * W],
      ], shirtDark, 'chest', null, null, 16, 0, MAT_FABRIC);
      loftTube([
        [1.456 * H, 0.160 * W, 0.132 * W, 0, 0.002 * W],
        [1.474 * H, 0.152 * W, 0.126 * W, 0, 0.002 * W],
      ], white, 'chest', null, null, 16, 0, MAT_FABRIC);
      loftTube([
        [1.474 * H, 0.152 * W, 0.126 * W, 0, 0.002 * W],
        [1.490 * H, 0.144 * W, 0.120 * W, 0, 0.002 * W],
      ], shirtDark, 'chest', null, null, 16, 0, MAT_FABRIC);
      // Striped ribbed hem at waist
      loftTube([
        [0.925 * H, waistBaseRX * 1.02, waistBaseRZ * 1.02, 0, 0.002 * W],
        [0.948 * H, waistBaseRX * 1.03, waistBaseRZ * 1.03, 0, 0.002 * W],
      ], white, 'spine', null, null, 20, 0, MAT_FABRIC);
      loftTube([
        [0.948 * H, waistBaseRX * 1.03, waistBaseRZ * 1.03, 0, 0.002 * W],
        [0.972 * H, waistBaseRX * 1.03, waistBaseRZ * 1.03, 0, 0.002 * W],
      ], shirtDark, 'spine', null, null, 20, 0, MAT_FABRIC);
      // Sculpted chest letterman "Y" patch on left chest
      const patX = 0.112 * W * bellyScaleX(1.30 * H);
      const patZ = bellyFrontZ(chestBaseZ * 0.96, 1.30 * H);
      sphere([patX, 1.30 * H, patZ], 0.038 * W, 0.040 * H, 0.012 * W, white, 'chest', 10, MAT_FABRIC);
      box([patX, 1.292 * H, patZ + 0.009 * W], 0.011 * W, 0.026 * H, 0.007 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      box([patX - 0.009 * W, 1.312 * H, patZ + 0.009 * W], 0.010 * W, 0.024 * H, 0.007 * W, shirtDark, 'chest', 0, 0, 0.48, MAT_FABRIC);
      box([patX + 0.009 * W, 1.312 * H, patZ + 0.009 * W], 0.010 * W, 0.024 * H, 0.007 * W, shirtDark, 'chest', 0, 0, -0.48, MAT_FABRIC);
      // ---- 3RD-PERSON BACK VARSITY DETAIL: Contrast Yoke, Large "Y" Crest Emblem & Double Back Stripes ----
      const vBackYokeZ = torsoBackZ(chestBackDist * 0.95, 1.37 * H);
      box([0, 1.375 * H, vBackYokeZ], 0.34 * W, 0.044 * H, 0.016 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      const vEmZ = torsoBackZ(chestBackDist * 0.99, 1.21 * H);
      // Circular varsity back crest + large "Y" emblem
      sphere([0, 1.215 * H, vEmZ], 0.088 * W, 0.092 * H, 0.014 * W, white, 'chest', 12, MAT_FABRIC);
      sphere([0, 1.215 * H, vEmZ - 0.006 * W], 0.072 * W, 0.076 * H, 0.012 * W, shirtDark, 'chest', 10, MAT_FABRIC);
      box([0, 1.196 * H, vEmZ - 0.014 * W], 0.020 * W, 0.054 * H, 0.008 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0.020 * W, 1.236 * H, vEmZ - 0.014 * W], 0.018 * W, 0.048 * H, 0.008 * W, white, 'chest', 0, 0, -0.48, MAT_FABRIC);
      box([-0.020 * W, 1.236 * H, vEmZ - 0.014 * W], 0.018 * W, 0.048 * H, 0.008 * W, white, 'chest', 0, 0, 0.48, MAT_FABRIC);
      // Double contrast back stripes below crest
      const vStZ = torsoBackZ(chestBackDist * 0.98, 1.07 * H);
      box([0, 1.085 * H, vStZ], 0.25 * W * bellyScaleX(1.085 * H), 0.018 * H, 0.014 * W, white, 'spine', 0, 0, 0, MAT_FABRIC);
      box([0, 1.055 * H, vStZ], 0.24 * W * bellyScaleX(1.055 * H), 0.014 * H, 0.014 * W, shirtLight, 'spine', 0, 0, 0, MAT_FABRIC);
    } else if (isPolo) {
      // Polo Shirt: folded shirt collar lapels, 2-button placket, back yoke seam
      loftTube([
        [1.44 * H, 0.162 * W, 0.136 * W, 0, 0.004 * W],
        [1.485 * H, 0.148 * W, 0.126 * W, 0, 0.004 * W],
        [1.505 * H, 0.126 * W, 0.108 * W, 0, 0.0],
      ], white, 'chest', null, null, 16, 0, MAT_FABRIC);
      const poloZ = bellyFrontZ(chestBaseZ * 0.96, 1.36 * H);
      // Folded collar lapels
      for (const s of [-1, 1]) {
        box([s * 0.056 * W, 1.445 * H, poloZ - 0.016 * W], 0.072 * W, 0.044 * H, 0.018 * W, white, 'chest', 0.22, s * 0.26, -s * 0.34, MAT_FABRIC);
      }
      // 2-button placket
      box([0, 1.345 * H, poloZ], 0.040 * W, 0.155 * H, 0.020 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
      sphere([0, 1.39 * H, poloZ + 0.012 * W], 0.008 * W, 0.008 * H, 0.006 * W, dark, 'chest', 6, MAT_GLOSSY);
      sphere([0, 1.335 * H, poloZ + 0.012 * W], 0.008 * W, 0.008 * H, 0.006 * W, dark, 'chest', 6, MAT_GLOSSY);
      // Back shoulder yoke seam + center locker loop
      const poloBackZ = torsoBackZ(chestBackDist * 0.96, 1.35 * H);
      box([0, 1.355 * H, poloBackZ], 0.30 * W, 0.014 * H, 0.012 * W, shirtDark, 'chest', 0, 0, 0, MAT_FABRIC);
      box([0, 1.380 * H, poloBackZ - 0.004 * W], 0.016 * W, 0.044 * H, 0.010 * W, white, 'chest', 0, 0, 0, MAT_FABRIC);
    }

    // Trousers/Shorts Belt & Metallic Buckle + Side Seam Pockets + Back Pocket Flaps (for clothed non-skirt, non-cop builds)
    if (!isBare && !look.skirt && !isCop) {
      loftTube([
        [0.910 * H, waistBaseRX * 1.015, waistBaseRZ * 1.02, 0, 0.002 * W],
        [0.946 * H, waistBaseRX * 1.015, waistBaseRZ * 1.02, 0, 0.002 * W],
      ], leather, 'hips', null, null, 20, 0, MAT_FABRIC);
      const bklZ = bellyFrontZ(waistBaseRZ * 1.035 + 0.002 * W, 0.928 * H);
      box([0, 0.928 * H, bklZ], 0.054 * W, 0.040 * H, 0.016 * W, silver, 'hips', 0, 0, 0, MAT_METAL);
      box([0, 0.928 * H, bklZ + 0.005 * W], 0.026 * W, 0.020 * H, 0.010 * W, leather, 'hips', 0, 0, 0, MAT_FABRIC);
      // Side seam pocket welts & twin rear pocket flaps on left & right hips
      const hipEdgeX = (isFem ? 0.218 : isSlim ? 0.200 : 0.228) * W * bellyScaleX(0.84 * H);
      const backPockZ = torsoBackZ((isFem ? 0.160 : isSlim ? 0.142 : 0.168) * W, 0.84 * H);
      for (const s of [-1, 1]) {
        box([s * hipEdgeX, 0.845 * H, 0.032 * W], 0.014 * W, 0.115 * H, 0.042 * W, pantsDark, 'hips', 0.18, 0, 0, MAT_FABRIC);
        box([s * 0.088 * W, 0.842 * H, backPockZ], 0.082 * W, 0.026 * H, 0.014 * W, pantsDark, 'hips', 0, -s * 0.18, 0, MAT_FABRIC);
      }
    }

    // Syndicate Boss Overcoat (Viktor "Black Ice" Kaine): lush silver-fox fur collar, double-breasted brass buttons & long coat tails
    if (look.boss) {
      const coatCol = C(0x0d121a);
      const furCollarCol = C(0xcbd5e1);
      const furCollarDark = C(0x94a3b8);
      // Thick sculpted silver-fox fur shawl collar wrapping shoulders & lapels
      const collarRing = new THREE.TorusGeometry(0.185 * W, 0.056 * W, 10, 22);
      collarRing.rotateX(Math.PI / 2 + 0.22);
      push(collarRing, new THREE.Matrix4().makeTranslation(0, 1.445 * H, 0.008 * W), furCollarCol, bi('chest'), 0, null, MAT_FUR);
      for (const s of [-1, 1]) {
        sphere([s * 0.145 * W, 1.43 * H, 0.075 * W], 0.068 * W, 0.064 * H, 0.068 * W, furCollarCol, 'chest', 8, MAT_FUR);
        sphere([s * 0.105 * W, 1.34 * H, bellyFrontZ(chestBaseZ, 1.34 * H) + 0.018 * W], 0.054 * W, 0.078 * H, 0.042 * W, furCollarDark, 'chest', 8, MAT_FUR);
        // Wide peaked leather lapels & double-breasted gold buttons
        box([s * 0.078 * W, 1.24 * H, bellyFrontZ(chestBaseZ, 1.24 * H) + 0.012 * W], 0.064 * W, 0.22 * H, 0.022 * W, coatCol, 'chest', 0, 0, s * 0.18, MAT_FABRIC);
        for (const by of [1.14, 1.04, 0.94]) {
          sphere([s * 0.055 * W, by * H, bellyFrontZ(chestBaseZ, by * H) + 0.020 * W], 0.014 * W, 0.014 * H, 0.010 * W, gold, 'spine', 6, MAT_METAL);
        }
      }
      // Sleek gold boss belt buckle at the waist (clean athletic trouser silhouette - no bulky coat skirt!)
      box([0, 0.93 * H, bellyFrontZ(0.165 * W, 0.93 * H) + 0.012 * W], 0.052 * W, 0.036 * H, 0.018 * W, gold, 'hips', 0, 0, 0, MAT_METAL);
    }

    // Iconic Lofi Gold Chain + Medallion
    if (look.chain) {
      const chainRing = new THREE.TorusGeometry(0.136 * W, 0.013 * W, 8, 22);
      chainRing.rotateX(Math.PI / 2 + 0.36);
      push(chainRing, new THREE.Matrix4().makeTranslation(0, 1.38 * H, bellyFrontZ(0.052 * W, 1.38 * H)), gold, bi('chest'), 0, null, MAT_METAL);
      sphere([0, 1.285 * H, bellyFrontZ(chestBaseZ, 1.285 * H) + 0.014 * W], 0.026 * W, 0.028 * H, 0.010 * W, gold, 'chest', 8, MAT_METAL);
    }

    
    // 2. ARMS + FOREARM/WRIST FUR TUFTS + DETAILED 5-FINGER HANDS WITH CLAWS
    
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R';
      const shX = s * sw;
      const elX = s * (sw + 0.044);
      const wrX = s * (sw + 0.068);
      const armW = isFem ? 0.86 : (isSlim ? 0.90 : 1.0);

      if (isBare || isJersey || look.sleeveless) {
        sphere([shX * 0.93, 1.37 * H, 0], 0.095 * W * armW, 0.105 * H, 0.095 * W * armW, fur, 'shoulder' + side, 12, MAT_FUR);
        loftTube([
          [0.84 * H, 0.066 * W * armW, 0.064 * W * armW, wrX, 0.01],
          [0.98 * H, 0.084 * W * armW, 0.082 * W * armW, elX + s * 0.008, 0.0],
          [1.12 * H, 0.078 * W * armW, 0.078 * W * armW, elX, -0.01],
          [1.26 * H, 0.088 * W * armW, 0.088 * W * armW, shX + s * 0.018, -0.005],
          [1.40 * H, 0.092 * W * armW, 0.092 * W * armW, shX, 0],
        ], fur, 'shoulder' + side, 'elbow' + side, [1.18 * H, 1.05 * H], 14, 0, MAT_FUR);

        // Sculpted layered shoulder-cap fur shingles (overlapping deltoid tufts) + triceps/forearm fur fringes
        furLock([shX + s * 0.080 * W * armW, 1.38 * H, -0.004 * W], 0.028 * W * armW, 0.072 * H, furLight, 'shoulder' + side, Math.PI, 0, s * 0.56, 5);
        furLock([shX + s * 0.076 * W * armW, 1.325 * H, -0.026 * W], 0.026 * W * armW, 0.070 * H, fur, 'shoulder' + side, Math.PI + 0.24, 0, s * 0.44, 5);
        furLock([shX + s * 0.072 * W * armW, 1.325 * H, 0.024 * W], 0.024 * W * armW, 0.064 * H, furShadow, 'shoulder' + side, Math.PI - 0.22, 0, s * 0.42, 5);
        // Triceps back-outer fur fringe (visible from behind!)
        furLock([shX + s * 0.062 * W * armW, 1.22 * H, -0.064 * W * armW], 0.024 * W * armW, 0.068 * H, furShadow, 'shoulder' + side, Math.PI + 0.34, 0, s * 0.30, 5);
        // Sculpted elbow & forearm ulna-ridge fur fringe (3 overlapping tufts)
        furLock([elX + s * 0.068 * W * armW, 1.095 * H, -0.032 * W], 0.025 * W * armW, 0.068 * H, furShadow, 'elbow' + side, Math.PI + 0.24, 0, s * 0.48, 5);
        furLock([elX + s * 0.066 * W * armW, 1.015 * H, -0.022 * W], 0.023 * W * armW, 0.060 * H, fur, 'elbow' + side, Math.PI + 0.16, 0, s * 0.40, 5);
        furLock([wrX + s * 0.056 * W * armW, 0.935 * H, -0.014 * W], 0.020 * W * armW, 0.052 * H, furLight, 'elbow' + side, Math.PI + 0.12, 0, s * 0.34, 5);

        if (!isBare) {
          // Sport wristband cuff
          loftTube([
            [0.835 * H, 0.066 * W * armW, 0.064 * W * armW, wrX, 0.01],
            [0.890 * H, 0.073 * W * armW, 0.071 * W * armW, wrX, 0.01],
          ], shirt, 'elbow' + side, null, null, 14, 0, MAT_FABRIC);
          loftTube([
            [0.858 * H, 0.070 * W * armW, 0.068 * W * armW, wrX, 0.01],
            [0.870 * H, 0.072 * W * armW, 0.070 * W * armW, wrX, 0.01],
          ], white, 'elbow' + side, null, null, 14, 0, MAT_FABRIC);
        } else {
          // Bare wrist fur cuff (3 staggered tufts ringing the wrist)
          for (let ti = 0; ti < 3; ti++) {
            const ta = (ti * 2 * Math.PI) / 3 + (s > 0 ? 0.3 : -0.3);
            furLock(
              [wrX + Math.sin(ta) * 0.056 * W * armW, 0.855 * H, 0.01 + Math.cos(ta) * 0.054 * W * armW],
              0.020 * W * armW,
              0.048 * H,
              ti === 0 ? furLight : furShadow,
              'elbow' + side,
              Math.PI + Math.cos(ta) * 0.32,
              0,
              -Math.sin(ta) * 0.32,
              5,
            );
          }
        }
      } else if (isCop || isHoodie || isVarsity) {
        const sleeveCol = isVarsity ? white : shirt;
        const cuffCol = isVarsity ? shirt : (isHoodie ? shirtDark : white);
        sphere([shX * 0.93, 1.37 * H, 0], 0.098 * W * armW, 0.108 * H, 0.098 * W * armW, sleeveCol, 'shoulder' + side, 12, MAT_FABRIC);
        loftTube([
          [0.86 * H, 0.068 * W * armW, 0.068 * W * armW, wrX, 0.01],
          [1.02 * H, 0.080 * W * armW, 0.080 * W * armW, elX + s * 0.006, 0],
          [1.12 * H, 0.082 * W * armW, 0.082 * W * armW, elX, -0.01],
          [1.26 * H, 0.088 * W * armW, 0.088 * W * armW, shX + s * 0.018, 0],
          [1.40 * H, 0.094 * W * armW, 0.094 * W * armW, shX, 0],
        ], sleeveCol, 'shoulder' + side, 'elbow' + side, [1.18 * H, 1.05 * H], 14, 0, MAT_FABRIC);
        // Ribbed wrist cuff
        loftTube([
          [0.825 * H, 0.064 * W * armW, 0.064 * W * armW, wrX, 0.01],
          [0.868 * H, 0.071 * W * armW, 0.071 * W * armW, wrX, 0.01],
        ], cuffCol, 'elbow' + side, null, null, 12, 0, MAT_FABRIC);
        if (isVarsity) {
          // Varsity sleeve stripe accent
          loftTube([
            [0.842 * H, 0.069 * W * armW, 0.069 * W * armW, wrX, 0.01],
            [0.854 * H, 0.071 * W * armW, 0.071 * W * armW, wrX, 0.01],
          ], white, 'elbow' + side, null, null, 12, 0, MAT_FABRIC);
        }
        if (isCop) {
          // Frost Patrol sleeve patch
          box([shX + s * 0.088 * W * armW, 1.29 * H, 0], 0.012 * W, 0.052 * H, 0.040 * W, gold, 'shoulder' + side, 0, 0, 0, MAT_METAL);
        }
      } else {
        // Polo short sleeve + contrast sleeve cuff + tapered furry forearm with tufts + wristband
        sphere([shX * 0.93, 1.37 * H, 0], 0.098 * W * armW, 0.108 * H, 0.098 * W * armW, shirt, 'shoulder' + side, 12, MAT_FABRIC);
        loftTube([
          [1.17 * H, 0.088 * W * armW, 0.088 * W * armW, shX + s * 0.025, -0.006],
          [1.28 * H, 0.094 * W * armW, 0.094 * W * armW, shX + s * 0.015, -0.003],
          [1.40 * H, 0.096 * W * armW, 0.096 * W * armW, shX, 0],
        ], shirt, 'shoulder' + side, null, null, 14, 0, MAT_FABRIC);
        // Contrast ribbed sleeve cuff
        loftTube([
          [1.148 * H, 0.088 * W * armW, 0.088 * W * armW, elX, -0.01],
          [1.182 * H, 0.093 * W * armW, 0.093 * W * armW, shX + s * 0.025, -0.006],
        ], white, 'shoulder' + side, null, null, 14, 0, MAT_FABRIC);
        // Furry forearm + tufts
        loftTube([
          [0.88 * H, 0.068 * W * armW, 0.066 * W * armW, wrX, 0.01],
          [0.98 * H, 0.084 * W * armW, 0.082 * W * armW, elX + s * 0.008, 0.002],
          [1.08 * H, 0.088 * W * armW, 0.086 * W * armW, elX + s * 0.002, -0.005],
          [1.16 * H, 0.080 * W * armW, 0.080 * W * armW, elX, -0.01],
        ], fur, 'elbow' + side, null, null, 14, 0, MAT_FUR);
        furLock([elX + s * 0.068 * W * armW, 1.075 * H, -0.024 * W], 0.023 * W * armW, 0.058 * H, furShadow, 'elbow' + side, Math.PI + 0.18, 0, s * 0.42, 5);
        furLock([elX + s * 0.062 * W * armW, 0.985 * H, -0.016 * W], 0.020 * W * armW, 0.052 * H, fur, 'elbow' + side, Math.PI + 0.14, 0, s * 0.36, 5);
        loftTube([
          [0.832 * H, 0.066 * W * armW, 0.064 * W * armW, wrX, 0.01],
          [0.888 * H, 0.072 * W * armW, 0.070 * W * armW, wrX, 0.01],
        ], shirt, 'elbow' + side, null, null, 14, 0, MAT_FABRIC);
      }

      // ---- SCULPTED 5-FINGER YETI HAND (Palm + Thumb Pad + Knuckles + Fingers + Claws!) ----
      const hs = (isFem ? 0.86 : isSlim ? 0.92 : 1.0) * W;
      const py = 0.775 * H;
      loftTube([
        [py - 0.042 * H, 0.032 * hs, 0.056 * hs, wrX, 0.012],
        [py - 0.010 * H, 0.034 * hs, 0.054 * hs, wrX, 0.012],
        [py + 0.042 * H, 0.036 * hs, 0.044 * hs, wrX, 0.010],
      ], skin, 'wrist' + side, null, null, 12, 0, MAT_SKIN);

      // Sculpted thumb pad (thenar eminence) on inner palm
      sphere([wrX - s * 0.022 * hs, py - 0.006 * H, 0.012 + 0.028 * hs], 0.022 * hs, 0.030 * H, 0.024 * hs, pale, 'wrist' + side, 8, MAT_SKIN);

      // 4 distinct gently-curved tapered fingers + knuckles + glossy claws
      const fingers = [
        { zOff: 0.038, len: 0.074, r: 0.0125 }, // Index
        { zOff: 0.013, len: 0.082, r: 0.0130 }, // Middle
        { zOff: -0.012, len: 0.075, r: 0.0125 }, // Ring
        { zOff: -0.035, len: 0.058, r: 0.0110 }, // Pinky
      ];
      for (const f of fingers) {
        const baseY = py - 0.038 * H;
        const fz = 0.012 + f.zOff * hs;
        // Sculpted knuckle ridge bump on outer back of hand
        bead([wrX + s * 0.024 * hs, baseY + 0.006 * H, fz], 0.013 * hs, skinDark, 'wrist' + side);
        const isIndex = f === fingers[0];
        const base = (isIndex ? 'trigger' : 'fingers') + side;
        const end = (isIndex ? 'tip' : 'knuckle') + side;
        const pts = [
          [wrX + s * 0.002, baseY + 0.006 * H, fz],
          [wrX - s * 0.012 * hs, baseY - f.len * 0.50 * H, fz + 0.002 * hs],
          [wrX - s * 0.022 * hs, baseY - f.len * 0.94 * H, fz + 0.004 * hs],
        ];
        const fat5 = f.r * 1.12 * hs;
        tube([pts[0], pts[1]], fat5, skin, base, 1, 5, MAT_SKIN);
        bead(pts[1], fat5 * 1.05, skin, end);
        tube([pts[1], pts[2]], f.r * 0.98 * hs, skin, end, 1, 5, MAT_SKIN);
        bead(pts[2], f.r * 1.03 * hs, skin, end);
        // Subtle sculpted claw/nail at fingertip
        cone(
          [pts[2][0] - s * 0.002 * hs, pts[2][1] - 0.012 * H, pts[2][2] + 0.002 * hs],
          f.r * 0.58 * hs,
          0.020 * H,
          clawCol,
          end,
          Math.PI,
          0,
          -s * 0.25,
          5,
          MAT_GLOSSY,
        );
      }

      // Opposable Thumb + Claw
      const thumbPts = [
        [wrX - s * 0.014 * hs, py + 0.004 * H, 0.045 * hs + 0.012],
        [wrX - s * 0.034 * hs, py - 0.026 * H, 0.068 * hs + 0.012],
        [wrX - s * 0.042 * hs, py - 0.052 * H, 0.074 * hs + 0.012],
      ];
      tube(thumbPts, 0.0155 * hs, skin, 'thumb' + side, 3, 5, MAT_SKIN);
      bead(thumbPts[2], 0.0140 * hs, skin, 'thumb' + side);
      cone(
        [thumbPts[2][0] - s * 0.004 * hs, thumbPts[2][1] - 0.013 * H, thumbPts[2][2] + 0.004 * hs],
        0.0085 * hs,
        0.022 * H,
        clawCol,
        'thumb' + side,
        Math.PI + 0.18,
        0,
        -s * 0.22,
        5,
        MAT_GLOSSY,
      );
    }

    
    // 3. LEGS + SHIN/ANKLE FUR TUFTS + BARE CLAWED PAWS OR WINTER BOOTS/SNEAKERS
    
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R';
      const hx = s * hw;
      const kx = s * (hw + 0.005);
      const ax = s * (hw + 0.008);
      const legW = isFem ? 0.90 : (isSlim ? 0.88 : 1.0);

      if (isBare) {
        loftTube([
          [0.10 * H, 0.074 * W * legW, 0.076 * W * legW, ax, 0.0],
          [0.24 * H, 0.082 * W * legW, 0.084 * W * legW, ax, 0.0],
          [0.38 * H, 0.094 * W * legW, 0.098 * W * legW, kx, 0.006],
          [0.52 * H, 0.092 * W * legW, 0.096 * W * legW, kx, 0.008],
          [0.72 * H, 0.104 * W * legW, 0.108 * W * legW, hx, 0.002],
          [0.84 * H, 0.094 * W * legW, 0.100 * W * legW, hx * 0.94, 0.0],
        ], fur, 'hip' + side, 'knee' + side, [0.56 * H, 0.42 * H], 14, 0, MAT_FUR);
        // Layered thigh, knee, back-of-calf & sculpted 5-tuft ankle fur cuff on bare legs
        furLock([hx + s * 0.094 * W * legW, 0.72 * H, -0.012 * W], 0.028 * W * legW, 0.076 * H, furLight, 'hip' + side, Math.PI + 0.10, 0, s * 0.38, 5);
        furLock([hx + s * 0.088 * W * legW, 0.62 * H, -0.026 * W], 0.026 * W * legW, 0.070 * H, fur, 'hip' + side, Math.PI + 0.16, 0, s * 0.34, 5);
        // Sculpted knee-cap front fur tuft
        furLock([kx, 0.495 * H, 0.086 * W * legW], 0.024 * W * legW, 0.062 * H, furLight, 'knee' + side, Math.PI - 0.22, 0, 0, 5);
        // Outer-shin & back-of-calf staggered fur tufts (strong 3rd-person silhouette!)
        furLock([kx + s * 0.078 * W * legW, 0.41 * H, -0.022 * W], 0.026 * W * legW, 0.072 * H, furShadow, 'knee' + side, Math.PI + 0.14, 0, s * 0.34, 5);
        furLock([kx, 0.375 * H, -0.086 * W * legW], 0.026 * W * legW, 0.074 * H, furShadow, 'knee' + side, Math.PI + 0.28, 0, 0, 5);
        for (let ti = 0; ti < 5; ti++) {
          const ta = (ti * 2 * Math.PI) / 5 + 0.35;
          furLock(
            [ax + Math.sin(ta) * 0.068 * W * legW, 0.128 * H, Math.cos(ta) * 0.068 * W * legW],
            0.024 * W * legW,
            0.062 * H,
            ti % 2 === 0 ? fur : furShadow,
            'knee' + side,
            Math.PI + Math.cos(ta) * 0.36,
            0,
            -Math.sin(ta) * 0.36,
            5,
          );
        }
      } else if (look.skirt) {
        loftTube([
          [0.24 * H, 0.078 * W * legW, 0.080 * W * legW, ax, 0.0],
          [0.37 * H, 0.094 * W * legW, 0.098 * W * legW, kx, 0.006],
          [0.49 * H, 0.086 * W * legW, 0.088 * W * legW, kx, 0.008],
          [0.64 * H, 0.105 * W * legW, 0.108 * W * legW, hx, 0.004],
        ], fur, 'hip' + side, 'knee' + side, [0.53 * H, 0.43 * H], 14, 0, MAT_FUR);
        // Cute outer & rear calf fur tufts
        furLock([kx + s * 0.075 * W * legW, 0.36 * H, -0.015 * W], 0.022 * W * legW, 0.056 * H, furShadow, 'knee' + side, Math.PI + 0.12, 0, s * 0.32, 5);
        furLock([kx, 0.35 * H, -0.082 * W * legW], 0.022 * W * legW, 0.058 * H, fur, 'knee' + side, Math.PI + 0.24, 0, 0, 5);
        // Ribbed athletic socks with top stripe
        loftTube([
          [0.11 * H, 0.060 * W * legW, 0.062 * W * legW, ax, 0.0],
          [0.245 * H, 0.068 * W * legW, 0.070 * W * legW, ax, 0.0],
        ], white, 'knee' + side, null, null, 12, 0, MAT_FABRIC);
        loftTube([
          [0.215 * H, 0.069 * W * legW, 0.071 * W * legW, ax, 0.0],
          [0.232 * H, 0.070 * W * legW, 0.072 * W * legW, ax, 0.0],
        ], shirt, 'knee' + side, null, null, 12, 0, MAT_FABRIC);
      } else if (look.shorts) {
        loftTube([
          [0.57 * H, 0.098 * W * legW, 0.102 * W * legW, kx, 0.004],
          [0.72 * H, 0.104 * W * legW, 0.108 * W * legW, hx, 0.002],
          [0.84 * H, 0.095 * W * legW, 0.100 * W * legW, hx * 0.94, 0],
        ], pants, 'hip' + side, null, null, 14, 0, MAT_FABRIC);
        // Shorts hem cuff band
        loftTube([
          [0.562 * H, 0.101 * W * legW, 0.105 * W * legW, kx, 0.004],
          [0.585 * H, 0.101 * W * legW, 0.105 * W * legW, kx, 0.004],
        ], pantsDark, 'hip' + side, null, null, 14, 0, MAT_FABRIC);
        // Tapered furry calf + shin fur tufts
        loftTube([
          [0.24 * H, 0.076 * W * legW, 0.078 * W * legW, ax, 0.0],
          [0.38 * H, 0.094 * W * legW, 0.098 * W * legW, kx, 0.006],
          [0.49 * H, 0.088 * W * legW, 0.090 * W * legW, kx, 0.008],
          [0.59 * H, 0.094 * W * legW, 0.096 * W * legW, kx, 0.006],
        ], fur, 'hip' + side, 'knee' + side, [0.53 * H, 0.43 * H], 14, 0, MAT_FUR);
        furLock([kx + s * 0.076 * W * legW, 0.37 * H, -0.02 * W], 0.022 * W * legW, 0.058 * H, furShadow, 'knee' + side, Math.PI + 0.14, 0, s * 0.34, 5);
        furLock([kx, 0.365 * H, -0.084 * W * legW], 0.023 * W * legW, 0.060 * H, fur, 'knee' + side, Math.PI + 0.26, 0, 0, 5);
        // Crew socks with double sport stripe
        loftTube([
          [0.11 * H, 0.062 * W * legW, 0.064 * W * legW, ax, 0.0],
          [0.245 * H, 0.068 * W * legW, 0.070 * W * legW, ax, 0.0],
        ], white, 'knee' + side, null, null, 12, 0, MAT_FABRIC);
        loftTube([
          [0.215 * H, 0.069 * W * legW, 0.071 * W * legW, ax, 0.0],
          [0.230 * H, 0.070 * W * legW, 0.072 * W * legW, ax, 0.0],
        ], shoeCol, 'knee' + side, null, null, 12, 0, MAT_FABRIC);
      } else {
        // Tailored trousers / joggers with cuffed ankles sitting cleanly over the winter boots
        loftTube([
          [0.135 * H, 0.077 * W * legW, 0.081 * W * legW, ax, 0.0],
          [0.36 * H, 0.088 * W * legW, 0.092 * W * legW, kx, 0.006],
          [0.52 * H, 0.094 * W * legW, 0.098 * W * legW, kx, 0.008],
          [0.72 * H, 0.104 * W * legW, 0.108 * W * legW, hx, 0.002],
          [0.84 * H, 0.095 * W * legW, 0.100 * W * legW, hx * 0.94, 0],
        ], pants, 'hip' + side, 'knee' + side, [0.56 * H, 0.42 * H], 14, 0, MAT_FABRIC);
        // Cuffed ankle band sitting cleanly above boot collar (zero clipping!)
        loftTube([
          [0.118 * H, 0.074 * W * legW, 0.078 * W * legW, ax, 0.004 * W],
          [0.152 * H, 0.082 * W * legW, 0.086 * W * legW, ax, 0.004 * W],
        ], pantsDark, 'knee' + side, null, null, 14, 0, MAT_FABRIC);
      }

      if (look.bareFeet || isBare) {
        // Sculpted Bare 4-Toe Yeti Paw with visible tapered claws & heel contour
        const fw = 0.074 * W * legW;
        sphere([ax, 0.044 * H, 0.036 * W], fw * 1.02, 0.044 * H, 0.118 * W, skin, 'ankle' + side, 12, MAT_SKIN);
        // Subtle heel pad & arch
        sphere([ax, 0.032 * H, -0.056 * W], fw * 0.78, 0.032 * H, 0.044 * W, skinDark, 'ankle' + side, 8, MAT_SKIN);
        const toeOffs = [-0.046, -0.015, 0.016, 0.045];
        for (let ti = 0; ti < 4; ti++) {
          const tx = ax + s * toeOffs[ti] * W * legW;
          const tz = (0.145 - Math.abs(toeOffs[ti]) * 0.35) * W;
          const tr = (ti === 0 ? 0.022 : 0.018) * W * legW;
          sphere([tx, 0.026 * H, tz], tr, 0.022 * H, tr * 1.35, skin, 'ankle' + side, 8, MAT_SKIN);
          // Visible glossy Yeti toe claw!
          cone(
            [tx, 0.020 * H, tz + tr * 1.55],
            tr * 0.56,
            0.030 * W,
            clawCol,
            'ankle' + side,
            Math.PI * 0.56,
            0,
            0,
            5,
            MAT_GLOSSY,
          );
        }
      } else {
        // Detailed Winter Boots / Street Sneakers:
        // Thick treaded rubber sole + midsole + sculpted upper + heel counter + toe cap + padded collar/tongue + crisscross laces + metallic hooks!
        const swShoe = 0.074 * W * legW;
        // Dark treaded rubber outsole
        loftTube([
          [0.002 * H, swShoe * 1.06, 0.142 * W, ax, 0.048 * W],
          [0.018 * H, swShoe * 1.08, 0.144 * W, ax, 0.048 * W],
        ], rubber, 'ankle' + side, null, null, 14, 0, MAT_FABRIC);
        // 4 chunky rubber tread lug bars on underside/edge
        for (const tzOff of [-0.062, 0.002, 0.068, 0.132]) {
          box([ax, 0.009 * H, tzOff * W], swShoe * 2.12, 0.015 * H, 0.024 * W, dark, 'ankle' + side, 0, 0, 0, MAT_FABRIC);
        }
        // Contrast cushioned midsole
        loftTube([
          [0.018 * H, swShoe * 1.05, 0.140 * W, ax, 0.048 * W],
          [0.040 * H, swShoe * 1.08, 0.142 * W, ax, 0.048 * W],
        ], isCop ? rubber : white, 'ankle' + side, null, null, 14, 0, MAT_FABRIC);
        // Main upper boot/sneaker body
        sphere([ax, 0.068 * H, 0.050 * W], swShoe * 1.02, 0.056 * H, 0.132 * W, shoeCol, 'ankle' + side, 12, MAT_FABRIC);
        // Sculpted reinforced heel counter wrap (crisp 3rd-person back boot silhouette!)
        sphere([ax, 0.068 * H, -0.044 * W], swShoe * 0.96, 0.046 * H, 0.052 * W, shoeDark, 'ankle' + side, 10, MAT_FABRIC);
        // Reinforced sculpted toe cap
        sphere([ax, 0.054 * H, 0.152 * W], swShoe * 0.90, 0.036 * H, 0.046 * W, isCop ? dark : white, 'ankle' + side, 10, isCop ? MAT_GLOSSY : MAT_FABRIC);
        // Padded ankle collar + plush top rim
        loftTube([
          [0.088 * H, swShoe * 0.92, 0.076 * W, ax, 0.014 * W],
          [0.124 * H, swShoe * 0.88, 0.072 * W, ax, 0.012 * W],
        ], isCop ? shoeDark : white, 'ankle' + side, null, null, 12, 0, MAT_FABRIC);
        const collarRim = new THREE.TorusGeometry(swShoe * 0.84, 0.014 * W, 6, 14);
        collarRim.rotateX(Math.PI / 2);
        push(collarRim, new THREE.Matrix4().makeTranslation(ax, 0.124 * H, 0.012 * W), isCop ? leather : white, bi('ankle' + side), 0, null, MAT_FABRIC);
        // Sculpted padded boot tongue rising behind laces
        box([ax, 0.106 * H, 0.078 * W], swShoe * 0.96, 0.068 * H, 0.022 * W, shoeDark, 'ankle' + side, -0.34, 0, 0, MAT_FABRIC);
        // Heel pull-tab loop
        box([ax, 0.124 * H, -0.058 * W], 0.020 * W, 0.032 * H, 0.014 * W, shoeDark, 'ankle' + side, -0.25, 0, 0, MAT_FABRIC);
        // 3 Crisscross lace straps + metallic lace hooks & eyelets along vamp
        const laceCol = isCop ? dark : white;
        for (let li = 0; li < 3; li++) {
          const ly = (0.078 + li * 0.015) * H;
          const lz = (0.122 - li * 0.026) * W;
          const lw = swShoe * (0.58 - li * 0.04);
          box([ax, ly, lz], lw * 1.85, 0.008 * H, 0.012 * W, laceCol, 'ankle' + side, 0.25, 0, 0.28, MAT_FABRIC);
          box([ax, ly, lz], lw * 1.85, 0.008 * H, 0.012 * W, laceCol, 'ankle' + side, 0.25, 0, -0.28, MAT_FABRIC);
          // Metallic lace eyelets / upper speed hooks on both sides
          const hookCol = isCop ? gold : silver;
          sphere([ax - lw, ly, lz], 0.006 * W, 0.006 * H, 0.006 * W, hookCol, 'ankle' + side, 5, MAT_METAL);
          sphere([ax + lw, ly, lz], 0.006 * W, 0.006 * H, 0.006 * W, hookCol, 'ankle' + side, 5, MAT_METAL);
          if (li === 2) {
            box([ax - lw - 0.004 * W, ly + 0.008 * H, lz - 0.004 * W], 0.008 * W, 0.012 * H, 0.010 * W, hookCol, 'ankle' + side, 0, 0, 0.25, MAT_METAL);
            box([ax + lw + 0.004 * W, ly + 0.008 * H, lz - 0.004 * W], 0.008 * W, 0.012 * H, 0.010 * W, hookCol, 'ankle' + side, 0, 0, -0.25, MAT_METAL);
          }
        }
        // Side athletic accent stripe
        if (!isCop) {
          tube([
            [ax + s * (swShoe * 0.98), 0.044 * H, 0.012 * W],
            [ax + s * (swShoe * 1.03), 0.074 * H, 0.064 * W],
          ], 0.010 * W, white, 'ankle' + side, 4, 5, MAT_FABRIC);
        }
      }
    }

    
    // 4. HIGH-DETAIL SCULPTED YETI HEAD, LAYERED MANE, EARS, HORNS & FACE
    
    const headS = isFem ? 0.94 : (isSlim ? 0.96 : 1.0);
    const HW = W * headS;
    const hy = 1.64 * H;
    const hz = 0.015 * HW;

    // Rounded cranium (fluffy matte fur)
    sphere([0, hy, hz], 0.200 * HW, 0.210 * H * headS, 0.190 * HW, fur, 'head', 18, MAT_FUR);

    // Base cheek/chin/nape fur volume
    const manePts = [
      [-0.185, -0.05, 0.05, 0.070, 0.090], [0.185, -0.05, 0.05, 0.070, 0.090],
      [-0.172, -0.115, 0.065, 0.068, 0.084], [0.172, -0.115, 0.065, 0.068, 0.084],
      [-0.115, -0.165, 0.085, 0.072, 0.078], [0.115, -0.165, 0.085, 0.072, 0.078],
      [0.0, -0.182, 0.095, 0.088, 0.076],
      [-0.165, -0.105, -0.04, 0.072, 0.088], [0.165, -0.105, -0.04, 0.072, 0.088],
      [-0.09, -0.125, -0.115, 0.082, 0.090], [0.09, -0.125, -0.115, 0.082, 0.090],
      [0.0, -0.135, -0.128, 0.090, 0.088],
    ];
    for (const [mx, my, mz, rx, ry] of manePts) {
      sphere([mx * HW, hy + my * H * headS, hz + mz * HW], rx * HW, ry * H * headS, rx * HW, my < -0.13 ? furShadow : fur, 'head', 10, MAT_FUR);
    }

    // 3 staggered spiky cheek-fur locks + textured sideburns on EACH side!
    for (const s of [-1, 1]) {
      const cheekLocks = [
        { x: 0.210, y: -0.020, z: 0.062, r: 0.032, h: 0.088, rz: -s * 1.18, rx: 0.12, col: furLight },
        { x: 0.204, y: -0.078, z: 0.072, r: 0.030, h: 0.094, rz: -s * 1.42, rx: 0.16, col: fur },
        { x: 0.172, y: -0.136, z: 0.078, r: 0.028, h: 0.086, rz: -s * 1.88, rx: 0.20, col: furShadow },
        // Textured temple-to-jaw fur sideburns framing the face
        { x: 0.194, y: 0.038, z: 0.082, r: 0.022, h: 0.068, rz: -s * 2.55, rx: 0.18, col: furLight },
        { x: 0.184, y: -0.042, z: 0.104, r: 0.022, h: 0.064, rz: -s * 2.75, rx: 0.24, col: fur },
      ];
      for (const lk of cheekLocks) {
        furTuft(
          [s * lk.x * HW, hy + lk.y * H * headS, hz + lk.z * HW],
          lk.r * HW,
          lk.h * H * headS,
          lk.col,
          'head',
          lk.rx,
          0,
          lk.rz,
          5,
        );
      }
    }

    // Layered back-of-head mane locks (2 staggered rows visible directly from 3rd-person camera!)
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.44;
      const mx = Math.sin(ang) * 0.188 * HW;
      const mz = hz - Math.cos(ang) * 0.174 * HW;
      // Upper occiput mane locks (tucked neatly below cap rim if wearing cap)
      if (!look.cap) {
        furTuft(
          [mx, hy + (0.045 - Math.abs(i) * 0.014) * H * headS, mz],
          0.036 * HW,
          0.098 * H * headS,
          i % 2 === 0 ? furLight : fur,
          'head',
          Math.PI + 0.36,
          0,
          -i * 0.18,
          5,
        );
      }
      // Lower nape mane locks cascading down toward collar
      furTuft(
        [mx * 0.94, hy - (0.072 + Math.abs(i) * 0.010) * H * headS, mz + 0.010 * HW],
        0.034 * HW,
        0.096 * H * headS,
        i % 2 === 0 ? fur : furShadow,
        'head',
        Math.PI + 0.28,
        0,
        -i * 0.16,
        5,
      );
    }

    // Layered chin beard / jaw fur tufts (outer ring + longer inner goatee locks)
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.34;
      const fx = Math.sin(ang) * 0.184 * HW;
      const fz = hz + Math.cos(ang) * 0.138 * HW;
      const isCenter = Math.abs(i) <= 1;
      furTuft(
        [fx, hy - (isCenter ? 0.205 : 0.192) * H * headS, fz],
        (isCenter ? 0.032 : 0.026) * HW,
        (isCenter ? 0.096 : 0.080) * H * headS,
        i % 2 === 0 ? fur : furShadow,
        'head',
        Math.PI + 0.12,
        0,
        i * 0.14,
        5,
      );
    }
    // Inner sculpted chin goatee tuft layer for stronger Yeti jawline silhouette
    furTuft([0, hy - 0.214 * H * headS, hz + 0.156 * HW], 0.034 * HW, 0.106 * H * headS, furLight, 'head', Math.PI - 0.06, 0, 0, 5);
    for (const s of [-1, 1]) {
      furTuft([s * 0.056 * HW, hy - 0.204 * H * headS, hz + 0.148 * HW], 0.026 * HW, 0.088 * H * headS, fur, 'head', Math.PI - 0.04, 0, -s * 0.16, 5);
    }

    // Crown hair crest (swept-back spiky fur locks - tucked neatly when wearing a cap)
    if (!look.cap) {
      const crestLocks = [
        { x: 0.0, y: 0.228, z: 0.052, r: 0.044, h: 0.115, rx: -0.35, rz: 0.0, col: furLight },
        { x: -0.052, y: 0.212, z: 0.038, r: 0.036, h: 0.092, rx: -0.30, rz: 0.28, col: fur },
        { x: 0.052, y: 0.212, z: 0.038, r: 0.036, h: 0.092, rx: -0.30, rz: -0.28, col: fur },
        { x: 0.0, y: 0.208, z: -0.028, r: 0.040, h: 0.096, rx: -0.68, rz: 0.0, col: furShadow },
      ];
      for (const cl of crestLocks) {
        furTuft(
          [cl.x * HW, hy + cl.y * H * headS, hz + cl.z * HW],
          cl.r * HW,
          cl.h * H * headS,
          cl.col,
          'head',
          cl.rx,
          0,
          cl.rz,
          5,
        );
      }
    }

    // Curved Yeti horns with subtle basal ridges + glossy tips
    const hornScale = isFem ? 0.78 : 1.0;
    for (const s of [-1, 1]) {
      const pts = [
        [s * 0.112 * HW, hy + 0.155 * H * headS, hz + 0.02 * HW],
        [s * 0.140 * HW, hy + (0.155 + 0.072 * hornScale) * H * headS, hz + 0.028 * HW],
        [s * 0.122 * HW, hy + (0.155 + 0.128 * hornScale) * H * headS, hz + 0.042 * HW],
      ];
      tube(pts, 0.023 * HW * hornScale, hornCol, 'head', 8, 7, MAT_SKIN);
      // Basal horn ring ridge
      const ring = new THREE.TorusGeometry(0.025 * HW * hornScale, 0.006 * HW * hornScale, 6, 10);
      ring.rotateX(Math.PI / 2);
      push(ring, new THREE.Matrix4().makeTranslation(s * 0.118 * HW, hy + 0.172 * H * headS, hz + 0.022 * HW), hornTip, bi('head'), 0, null, MAT_GLOSSY);
      // Tapered glossy horn tip
      cone(
        [pts[2][0] - s * 0.006 * HW * hornScale, pts[2][1] + 0.016 * H * headS * hornScale, pts[2][2] + 0.004 * HW],
        0.017 * HW * hornScale,
        0.042 * H * headS * hornScale,
        hornTip,
        'head',
        0.22,
        0,
        s * 0.34,
        6,
        MAT_GLOSSY,
      );
    }

    // Detailed 3D cupped ears: sharp outer helix rim, inner cartilage recess, tragus bump + side fur tufts!
    for (const s of [-1, 1]) {
      sphere([s * 0.214 * HW, hy + 0.020 * H * headS, hz], 0.046 * HW, 0.064 * H * headS, 0.040 * HW, skin, 'head', 10, MAT_SKIN);
      // Sharp sculpted outer ear helix rim
      tube([
        [s * 0.206 * HW, hy + 0.066 * H * headS, hz + 0.010 * HW],
        [s * 0.246 * HW, hy + 0.044 * H * headS, hz + 0.002 * HW],
        [s * 0.252 * HW, hy + 0.006 * H * headS, hz + 0.006 * HW],
        [s * 0.228 * HW, hy - 0.034 * H * headS, hz + 0.014 * HW],
      ], 0.011 * HW, pale, 'head', 8, 5, MAT_SKIN);
      // Inner cartilage recess
      sphere([s * 0.223 * HW, hy + 0.018 * H * headS, hz + 0.020 * HW], 0.024 * HW, 0.038 * H * headS, 0.015 * HW, skinDark, 'head', 8, MAT_SKIN);
      // Inner ear ridge / tragus
      sphere([s * 0.212 * HW, hy + 0.004 * H * headS, hz + 0.028 * HW], 0.012 * HW, 0.015 * H * headS, 0.012 * HW, pale, 'head', 6, MAT_SKIN);
      // Side fur tufts framing each ear
      furTuft([s * 0.205 * HW, hy + 0.062 * H * headS, hz - 0.008 * HW], 0.018 * HW, 0.052 * H * headS, fur, 'head', -0.15, 0, -s * 0.85, 5);
      furTuft([s * 0.218 * HW, hy - 0.024 * H * headS, hz - 0.014 * HW], 0.017 * HW, 0.046 * H * headS, furShadow, 'head', 0.15, 0, -s * 1.15, 5);
    }

    // ---- CLEAN, OPEN 3D SCULPTED YETI FACE ----
    // Smooth ice-blue muzzle & upper brow mask (generous breathing room, zero clutter)
    sphere([0, hy - 0.042 * H * headS, hz + 0.140 * HW], 0.146 * HW, 0.118 * H * headS, 0.088 * HW, pale, 'head', 14, MAT_SKIN);
    sphere([0, hy + 0.044 * H * headS, hz + 0.142 * HW], 0.144 * HW, 0.078 * H * headS, 0.078 * HW, skin, 'head', 14, MAT_SKIN);

    // Single smooth brow arch (high & clean above the eyes)
    tube([
      [-0.118 * HW, hy + 0.082 * H * headS, hz + 0.170 * HW],
      [-0.056 * HW, hy + 0.094 * H * headS, hz + 0.200 * HW],
      [0.0, hy + 0.088 * H * headS, hz + 0.204 * HW],
      [0.056 * HW, hy + 0.094 * H * headS, hz + 0.200 * HW],
      [0.118 * HW, hy + 0.082 * H * headS, hz + 0.170 * HW],
    ], 0.015 * HW, skin, 'head', 12, 6, MAT_SKIN);

    // Clean expressive fur eyebrows perched well above the eyes
    for (const s of [-1, 1]) {
      const browAng = isFem ? -s * 0.14 : s * 0.10;
      const browY = hy + (isFem ? 0.102 : 0.098) * H * headS;
      box(
        [s * 0.064 * HW, browY, hz + 0.202 * HW],
        0.068 * HW,
        (isFem ? 0.014 : 0.020) * H * headS,
        0.018 * HW,
        furLight,
        'head',
        0.08,
        -s * 0.20,
        browAng,
        MAT_FUR,
      );
    }

    // Neat sculpted Yeti nose + 2 clean nostrils
    sphere([0, hy - 0.016 * H * headS, hz + 0.202 * HW], 0.048 * HW, 0.032 * H * headS, 0.044 * HW, skin, 'head', 12, MAT_SKIN);
    for (const s of [-1, 1]) {
      sphere([s * 0.018 * HW, hy - 0.022 * H * headS, hz + 0.236 * HW], 0.009 * HW, 0.007 * H * headS, 0.007 * HW, dark, 'head', 6, MAT_GLOSSY);
    }

    // Crisp, well-spaced Glossy Eyes (sclera + iris + pupil + single clean catchlight + smooth upper lid)
    for (const s of [-1, 1]) {
      const ex = s * 0.064 * HW;
      const ey = hy + 0.038 * H * headS;
      const ez = hz + 0.186 * HW;
      sphere([ex, ey, ez], 0.044 * HW, 0.037 * H * headS, 0.032 * HW, white, 'head', 14, MAT_GLOSSY);
      sphere([ex, ey - 0.001 * H * headS, ez + 0.022 * HW], 0.024 * HW, 0.025 * H * headS, 0.014 * HW, irisCol, 'head', 10, MAT_GLOSSY);
      sphere([ex, ey - 0.001 * H * headS, ez + 0.028 * HW], 0.014 * HW, 0.015 * H * headS, 0.010 * HW, dark, 'head', 8, MAT_GLOSSY);
      sphere([ex + 0.009 * HW, ey + 0.008 * H * headS, ez + 0.036 * HW], 0.007 * HW, 0.007 * H * headS, 0.005 * HW, white, 'head', 6, MAT_GLOSSY);
      const lid = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * (isFem ? 0.34 : 0.40));
      lid.scale(0.047 * HW, 0.039 * H * headS, 0.036 * HW);
      push(lid, new THREE.Matrix4().makeTranslation(ex, ey + 0.007 * H * headS, ez + 0.002 * HW), skin, bi('head'), 0, null, MAT_SKIN);
      tube([
        [ex - 0.041 * HW, ey + 0.009 * H * headS, ez + 0.021 * HW],
        [ex, ey + 0.015 * H * headS, ez + 0.035 * HW],
        [ex + 0.041 * HW, ey + 0.009 * H * headS, ez + 0.021 * HW],
      ], 0.0045 * HW, dark, 'head', 8, 5, MAT_GLOSSY);

      if (isFem) {
        tube([
          [ex + s * 0.040 * HW, ey + 0.011 * H * headS, ez + 0.022 * HW],
          [ex + s * 0.064 * HW, ey + 0.022 * H * headS, ez + 0.024 * HW],
        ], 0.0045 * HW, dark, 'head', 4, 4, MAT_GLOSSY);
      }
    }

    // Clean, charming Yeti smirk - upper lip crease baked in, lower lip + interior animated on head bone!
    const lipY = hy - 0.072 * H * headS;
    const lipZ = hz + 0.200 * HW;
    const lipCol = isFem ? skinDark : skin;
    tube([
      [-0.082 * HW, lipY + 0.004 * H * headS, lipZ - 0.020 * HW],
      [0.0, lipY - 0.008 * H * headS, lipZ + 0.028 * HW],
      [0.086 * HW, lipY + 0.012 * H * headS, lipZ - 0.018 * HW],
    ], 0.0055 * HW, dark, 'head', 10, 5, MAT_GLOSSY);
    const mouthSpec = {
      y: lipY - J.head[1],
      z: lipZ - J.head[2],
      hw: HW,
      h: H * headS,
      lipCol: lipCol.getHex(),
      darkCol: dark.getHex(),
    };

    
    // 5. HEADWEAR & ACCESSORIES (Halo / Ninja Band / Visor / Headband / Cap / Shades)
    
    if (look.halo) {
      const halo = new THREE.TorusGeometry(0.155 * HW, 0.016 * H * headS, 10, 26);
      halo.rotateX(Math.PI / 2 - 0.06);
      push(halo, new THREE.Matrix4().makeTranslation(0, hy + 0.345 * H * headS, hz + 0.01 * HW), gold, bi('head'), 0, null, MAT_METAL);
    }
    if (look.ninjaBand) {
      const nCol = C(look.ninjaColor || 0xe11d48);
      const band = new THREE.TorusGeometry(0.194 * HW, 0.028 * H * headS, 10, 24);
      band.rotateX(Math.PI / 2 - 0.12);
      push(band, new THREE.Matrix4().makeTranslation(0, hy + 0.118 * H * headS, hz + 0.01 * HW), nCol, bi('head'), 0, null, MAT_FABRIC);
      sphere([0, hy + 0.110 * H * headS, hz - 0.192 * HW], 0.032 * HW, 0.028 * H * headS, 0.028 * HW, nCol, 'head', 8, MAT_FABRIC);
      for (const s of [-1, 1]) {
        tube([
          [0, hy + 0.105 * H * headS, hz - 0.195 * HW],
          [s * 0.06 * HW, hy + 0.055 * H * headS, hz - 0.245 * HW],
          [s * 0.10 * HW, hy - 0.020 * H * headS, hz - 0.275 * HW],
        ], 0.015 * HW, nCol, 'head', 8, 5, MAT_FABRIC);
      }
    } else if (look.visor) {
      const band = new THREE.TorusGeometry(0.194 * HW, 0.026 * H * headS, 10, 24);
      band.rotateX(Math.PI / 2 - 0.14);
      push(band, new THREE.Matrix4().makeTranslation(0, hy + 0.118 * H * headS, hz + 0.01 * HW), white, bi('head'), 0, null, MAT_FABRIC);
      const brim = new THREE.CylinderGeometry(0.155 * HW, 0.172 * HW, 0.018 * H * headS, 14, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
      push(brim, new THREE.Matrix4().makeTranslation(0, hy + 0.105 * H * headS, hz + 0.138 * HW), white, bi('head'), 0, null, MAT_GLOSSY);
    } else if (look.headband) {
      const band = new THREE.TorusGeometry(0.192 * HW, 0.026 * H * headS, 10, 24);
      band.rotateX(Math.PI / 2 - 0.12);
      push(band, new THREE.Matrix4().makeTranslation(0, hy + 0.122 * H * headS, hz + 0.01 * HW), white, bi('head'), 0, null, MAT_FABRIC);
    }
    if (look.cap) {
      const capCol = C(look.capColor || 0x1f3050);
      const dome = new THREE.SphereGeometry(0.206 * HW, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
      push(dome, new THREE.Matrix4().makeTranslation(0, hy + 0.092 * H * headS, hz), capCol, bi('head'), 0, null, MAT_FABRIC);
      // Top cap button
      sphere([0, hy + 0.298 * H * headS, hz], 0.018 * HW, 0.012 * H * headS, 0.018 * HW, isCop ? gold : capCol, 'head', 6, isCop ? MAT_METAL : MAT_FABRIC);
      const visor = new THREE.CylinderGeometry(0.156 * HW, 0.172 * HW, 0.020 * H * headS, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.70);
      push(visor, new THREE.Matrix4().makeTranslation(0, hy + 0.102 * H * headS, hz + 0.138 * HW), isCop ? dark : capCol, bi('head'), 0, null, isCop ? MAT_GLOSSY : MAT_FABRIC);
      if (isCop) {
        // Frost Patrol cap gold cord & brass emblem
        const cord = new THREE.TorusGeometry(0.198 * HW, 0.010 * H * headS, 6, 20);
        cord.rotateX(Math.PI / 2 - 0.04);
        push(cord, new THREE.Matrix4().makeTranslation(0, hy + 0.124 * H * headS, hz + 0.008 * HW), gold, bi('head'), 0, null, MAT_METAL);
        sphere([0, hy + 0.176 * H * headS, hz + 0.188 * HW], 0.030 * HW, 0.034 * H * headS, 0.014 * HW, gold, 'head', 8, MAT_METAL);
      }
    }
    if (look.shades) {
      for (const s of [-1, 1]) {
        box([s * 0.066 * HW, hy + 0.032 * H * headS, hz + 0.232 * HW], 0.102 * HW, 0.066 * H * headS, 0.018 * HW, dark, 'head', 0, 0, 0, MAT_GLOSSY);
        if (look.boss) {
          // Gold aviator frame rim
          box([s * 0.066 * HW, hy + 0.068 * H * headS, hz + 0.236 * HW], 0.106 * HW, 0.012 * H * headS, 0.012 * HW, gold, 'head', 0, 0, 0, MAT_METAL);
        }
      }
      box([0, hy + 0.042 * H * headS, hz + 0.232 * HW], 0.044 * HW, 0.015 * H * headS, 0.015 * HW, look.boss ? gold : dark, 'head', 0, 0, 0, MAT_METAL);
    }
    if (look.scar) {
      // Diagonal ice-battle scar across right brow/cheek
      box([-0.065 * HW, hy + 0.068 * H * headS, hz + 0.214 * HW], 0.012 * HW, 0.072 * H * headS, 0.012 * HW, C(0x7c2d3e), 'head', 0, 0, 0.38, MAT_SKIN);
    }

    
    // 6. MERGE INTO 1 MULTI-MATERIAL SKINNED MESH + BAKED VERTEX-COLOR AO & FUR-TIP SHADING
    
    parts.sort((a, b) => a.mat - b.mat);

    const posBuf = [];
    const norBuf = [];
    const colBuf = [];
    const skinIdxBuf = [];
    const skinWgtBuf = [];
    const groups = [];
    const tmpPos = new THREE.Vector3();
    const tmpLocalPos = new THREE.Vector3();
    const tmpNor = new THREE.Vector3();
    const tmpCol = new THREE.Color();
    const normalMat = new THREE.Matrix3();

    // Baked vertex-color AO & snow-crown / fur-tip shading helper (zero-NaN, fast per-vertex)
    const shadeVertexColor = (outCol, baseCol, pos, localPos, nor, part) => {
      outCol.copy(baseCol);
      const mat = part.mat;
      // Preserve crisp eye whites, glossy fangs/shades & bright metals with minimal modulation
      if (mat === MAT_GLOSSY || mat === MAT_METAL) {
        const micro = U.clamp(0.95 + nor.y * 0.05, 0.90, 1.02);
        outCol.multiplyScalar(micro);
        return;
      }

      const ny = U.clamp(nor.y, -1, 1);
      const ax = Math.abs(pos.x);
      const py = pos.y / Math.max(0.01, H);
      const rXZ = Math.hypot(pos.x, pos.z);

      // Anatomical crevice ambient occlusion (under-chin, armpits, inner-leg/crotch, ground contact)
      let creviceAO = 0;
      // 1. Under-chin / neck crevice
      if (py > 1.36 && py < 1.56 && rXZ < 0.165 * W) {
        const neckBand = 1 - Math.abs(py - 1.46) / 0.10;
        const downBias = U.clamp((0.35 - ny) * 1.15, 0.15, 1);
        creviceAO = Math.max(creviceAO, U.clamp(neckBand * downBias * 0.42, 0, 0.42));
      }
      // 2. Armpit crevices
      if (py > 1.20 && py < 1.44 && ax > sw * 0.58 && ax < sw * 1.12 && Math.abs(pos.z) < 0.13 * W) {
        const pitY = 1 - Math.abs(py - 1.32) / 0.12;
        const pitX = 1 - Math.abs(ax - sw * 0.85) / (sw * 0.27);
        creviceAO = Math.max(creviceAO, U.clamp(pitY * pitX * 0.36, 0, 0.36));
      }
      // 3. Inner-leg / crotch crevice
      if (py > 0.36 && py < 0.88 && ax < hw * 0.88 && Math.abs(pos.z) < 0.14 * W) {
        const legIn = 1 - ax / Math.max(0.01, hw * 0.88);
        const crotchBoost = py > 0.68 ? 1.0 : 0.55;
        creviceAO = Math.max(creviceAO, U.clamp(legIn * crotchBoost * 0.34, 0, 0.34));
      }
      // 4. Ground-contact ankle/sole grounding
      if (py < 0.11) {
        creviceAO = Math.max(creviceAO, U.clamp((1 - py / 0.11) * 0.22, 0, 0.22));
      }

      if (mat === MAT_FUR) {
        // Cool icy-blue shadow tint on downward-facing surfaces & crevices
        const downShadow = U.clamp(-ny * 0.26, 0, 0.26);
        let coolBlend = U.clamp(downShadow + creviceAO, 0, 0.52);
        // Bright crisp snow-white crown highlight on upper fur shoulders, head crown & cheeks
        let crownBlend = U.clamp((ny - 0.18) * 0.26, 0, 0.22);

        // Root-to-tip gradient on sculpted fur tufts (cool icy-blue shadow at root -> crisp snow-white at tip!)
        if (part.meta && part.meta.isTuft && part.meta.tuftLen > 0.001) {
          const tipT = U.clamp(localPos.y / part.meta.tuftLen + 0.5, 0, 1);
          coolBlend = U.clamp(coolBlend + (1 - tipT) * 0.30, 0, 0.58);
          crownBlend = U.clamp(crownBlend + Math.pow(tipT, 1.4) * 0.24, 0, 0.34);
        }

        if (coolBlend > 0.001) {
          outCol.lerp(aoCool, coolBlend);
          outCol.multiplyScalar(1 - coolBlend * 0.20);
        }
        if (crownBlend > 0.001) {
          outCol.lerp(snowCrown, crownBlend);
        }
      } else if (mat === MAT_SKIN) {
        const downShadow = U.clamp(-ny * 0.22, 0, 0.22);
        const coolBlend = U.clamp(downShadow + creviceAO * 0.85, 0, 0.42);
        if (coolBlend > 0.001) {
          outCol.lerp(aoCool, coolBlend * 0.55);
          outCol.multiplyScalar(1 - coolBlend * 0.24);
        }
        if (ny > 0.25) {
          outCol.lerp(snowCrown, U.clamp((ny - 0.25) * 0.14, 0, 0.10));
        }
      } else {
        // MAT_FABRIC: subtle fold & crevice AO without washing out outfit colors
        const shade = U.clamp(1 + ny * 0.08 - creviceAO * 0.32, 0.72, 1.06);
        outCol.multiplyScalar(shade);
        if (creviceAO > 0.02) {
          outCol.lerp(aoCool, creviceAO * 0.16);
        }
      }
      outCol.r = U.clamp(outCol.r, 0, 1);
      outCol.g = U.clamp(outCol.g, 0, 1);
      outCol.b = U.clamp(outCol.b, 0, 1);
    };

    let vertCursor = 0;
    let curMat = -1;
    let groupStart = 0;

    for (let pIdx = 0; pIdx < parts.length; pIdx++) {
      const part = parts[pIdx];
      if (part.mat !== curMat) {
        if (curMat >= 0 && vertCursor > groupStart) {
          groups.push([groupStart, vertCursor - groupStart, curMat]);
        }
        curMat = part.mat;
        groupStart = vertCursor;
      }
      const partGeo = part.geo.index ? part.geo.toNonIndexed() : part.geo;
      const posAttr = partGeo.attributes.position;
      const norAttr = partGeo.attributes.normal;
      normalMat.getNormalMatrix(part.matrix);
      for (let vIdx = 0; vIdx < posAttr.count; vIdx++) {
        tmpLocalPos.fromBufferAttribute(posAttr, vIdx);
        tmpPos.copy(tmpLocalPos).applyMatrix4(part.matrix);
        tmpNor.fromBufferAttribute(norAttr, vIdx).applyMatrix3(normalMat);
        if (tmpNor.lengthSq() > 1e-10) tmpNor.normalize();
        else tmpNor.set(0, 1, 0);
        shadeVertexColor(tmpCol, part.color, tmpPos, tmpLocalPos, tmpNor, part);
        posBuf.push(tmpPos.x, tmpPos.y, tmpPos.z);
        norBuf.push(tmpNor.x, tmpNor.y, tmpNor.z);
        colBuf.push(tmpCol.r, tmpCol.g, tmpCol.b);
        if (part.transition && part.child) {
          const blendT = U.clamp((tmpPos.y - part.transition[0]) / (part.transition[1] - part.transition[0]), 0, 1);
          skinIdxBuf.push(part.bone, part.child, 0, 0);
          skinWgtBuf.push(1 - blendT, blendT, 0, 0);
        } else {
          skinIdxBuf.push(part.bone, 0, 0, 0);
          skinWgtBuf.push(1, 0, 0, 0);
        }
      }
      vertCursor += posAttr.count;
    }
    if (curMat >= 0 && vertCursor > groupStart) {
      groups.push([groupStart, vertCursor - groupStart, curMat]);
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(posBuf, 3));
    mergedGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norBuf, 3));
    mergedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colBuf, 3));
    mergedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdxBuf, 4));
    mergedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWgtBuf, 4));
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      mergedGeo.addGroup(groups[gIdx][0], groups[gIdx][1], groups[gIdx][2]);
    }
    mergedGeo.computeBoundingSphere();

    const bones = BONES.map((name) => {
      const b = new THREE.Bone();
      b.name = name;
      return b;
    });
    for (let idx = 0; idx < BONES.length; idx++) {
      const jointName = BONES[idx];
      const parentIdx = BONE_PARENT[idx];
      const curPt = J[jointName];
      const parPt = parentIdx >= 0 ? J[BONES[parentIdx]] : [0, 0, 0];
      bones[idx].position.set(curPt[0] - parPt[0], curPt[1] - parPt[1], curPt[2] - parPt[2]);
      if (parentIdx >= 0) bones[parentIdx].add(bones[idx]);
    }

    const skel = new THREE.Skeleton(bones);
    const yetiMesh = new THREE.SkinnedMesh(mergedGeo, this.materials());
    Object.assign(yetiMesh, { castShadow: true, receiveShadow: true, frustumCulled: false });
    yetiMesh.add(bones[0]);
    yetiMesh.bind(skel);

    const outline = new THREE.SkinnedMesh(mergedGeo, this.inkMat());
    outline.bind(skel);
    outline.frustumCulled = false;
    yetiMesh.add(outline);

    const map = {};
    bones.forEach((b) => { map[b.name] = b; });

    // Real articulated lower lip & mouth opening mounted directly at exact mouth coordinates on head bone
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, mouthSpec.y, mouthSpec.z);
    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.062 * mouthSpec.hw, -0.014 * mouthSpec.h, -0.012 * mouthSpec.hw),
      new THREE.Vector3(0.0, -0.022 * mouthSpec.h, 0.022 * mouthSpec.hw),
      new THREE.Vector3(0.064 * mouthSpec.hw, -0.011 * mouthSpec.h, -0.010 * mouthSpec.hw),
    ]);
    const lowerLipMesh = new THREE.Mesh(
      new THREE.TubeGeometry(lowerCurve, 10, 0.011 * mouthSpec.hw, 6, false),
      new THREE.MeshStandardMaterial({ color: mouthSpec.lipCol, roughness: 0.58, metalness: 0.04 }),
    );
    const mouthGapMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.036 * mouthSpec.hw, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x131720 }),
    );
    mouthGapMesh.scale.set(1.45, 0.02, 0.35);
    mouthGapMesh.position.set(0, -0.011 * mouthSpec.h, 0.014 * mouthSpec.hw);
    mouthGapMesh.visible = false;
    mouthGroup.add(mouthGapMesh, lowerLipMesh);
    map.head.add(mouthGroup);

    return {
      mesh: yetiMesh,
      bones: map,
      mouth: { group: mouthGroup, lower: lowerLipMesh, gap: mouthGapMesh, h: mouthSpec.h },
      rest: { hipsY: map.hips.position.y },
    };
  },
};

class Rig {
  constructor(look) {
    const built = Humanoid.create(look);
    this.mesh = built.mesh;
    this.b = built.bones;
    this.mouth = built.mouth;
    if (U.hasDOM()) {
      if (!Rig.shadow) {
        Rig.shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: Tex.radial('feet', 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }),
        );
      }
      this.shadow = Rig.shadow.clone();
      this.shadow.position.y = 0.024;
      built.mesh.add(this.shadow);
    }
    this.hipsY = built.rest.hipsY;
    this.bodyH = look.height || 1;
    this.phase = Math.random() * 6;
    this.blend = 0;
    this.dead = 0;
    this.deathDir = 1;
    this.aim = 0;
    this.air = 0;
    this.swim = 0;
    this.guard = 0;
    this.lean = 0;
    this.mixer = new THREE.AnimationMixer(this.mesh);
    this.mixActions = {};
    this.activeMixSlot = null;
  }

  playMixamo(slot, dt, loop = true) {
    if (typeof MixamoAnim === 'undefined' || !MixamoAnim.clips[slot]) {
      if (this.activeMixSlot) {
        this.mixActions[this.activeMixSlot]?.stop();
        this.activeMixSlot = null;
      }
      return false;
    }
    if (!this.mixActions[slot]) {
      const act = this.mixer.clipAction(MixamoAnim.clips[slot]);
      act.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      act.clampWhenFinished = !loop;
      this.mixActions[slot] = act;
    }
    if (this.activeMixSlot !== slot) {
      const next = this.mixActions[slot];
      next.reset().play();
      if (this.activeMixSlot && this.mixActions[this.activeMixSlot]) {
        this.mixActions[this.activeMixSlot].crossFadeTo(next, 0.16, false);
      }
      this.activeMixSlot = slot;
    }
    this.mixer.update(dt);
    return true;
  }

  // Body first, then hands: fingers and gun arms sit on top of whatever the body is doing.
  animate(dt, s) {
    this.animateBody(dt, s);
    Hands.pose(this, dt, s);
  }

  animateBody(dt, s) {
    const b = this.b;
    const t = s.t ?? 0;
    if (this.shadow) this.shadow.visible = !s.air && !s.swim;

    // Mixamo .glb clip override (skipped while aiming, reloading, or eating so procedural upper-body anim plays)
    if (typeof MixamoAnim !== 'undefined' && !s.dead && (!s.aim && !(s.reloadT > 0) && !(s.eatT > 0) || MixamoAnim.overrideClip)) {
      let slot = null;
      let loop = true;
      if (MixamoAnim.overrideClip && s.isPlayer) slot = MixamoAnim.overrideClip;
      else if ((s.punchT || 0) > 0.001) { slot = ['jab', 'cross', 'hook'][s.punchCombo || 0]; loop = false; }
      else if (s.air) { slot = 'jump'; loop = false; }
      else if (s.boxGuard) slot = 'box_idle';
      else slot = null;
      if (slot && this.playMixamo(slot, dt, loop)) return;
    }

    const speed = s.speed ?? 0;
    const gait = U.clamp((speed - 1.2) / 6.2, 0, 1);
    const strideFreq = speed > 0.15 ? 4.4 + speed * 1.15 : 0;
    this.phase += dt * strideFreq;
    this.blend += ((speed > 0.2 ? 1 : 0) - this.blend) * U.damp(10, dt);
    this.aim += ((s.aim ? 1 : 0) - this.aim) * U.damp(16, dt);
    this.air += ((s.air ? 1 : 0) - this.air) * U.damp(12, dt);
    this.swim += ((s.swim ? 1 : 0) - this.swim) * U.damp(5, dt);
    this.guard += ((s.boxGuard ? 1 : 0) - this.guard) * U.damp(14, dt);

    const ph = s.phase !== undefined ? s.phase : this.phase;
    const m = s.blend !== undefined ? s.blend : this.blend;
    const sinP = Math.sin(ph);
    const cosP = Math.cos(ph);
    const sin2P = Math.sin(ph * 2);

    // ---- 1. PROTAGONIST IDLE + FLUID WALKING + SPRINTING ----
    const idleW = 1 - m;
    const breathe = Math.sin(t * 2.0) * 0.032;
    const weightShift = Math.sin(t * 0.85) * 0.065 * idleW;
    const headScan = Math.sin(t * 0.52) * Math.pow(Math.abs(Math.sin(t * 0.26)), 0.6) * 0.32 * idleW;
    const hipSwing = U.lerp(0.46, 0.96, gait) * m;

    const swingL = -sinP * hipSwing - 0.14 * idleW;
    const swingR = sinP * hipSwing + 0.11 * idleW;
    b.hipL.rotation.set(swingL, -0.14 * idleW, 0.075 * idleW + 0.035 * m);
    b.hipR.rotation.set(swingR, 0.16 * idleW, -0.075 * idleW - 0.035 * m);

    const kneePeak = U.lerp(0.62, 1.48, gait) * m;
    const kneeL = (Math.pow(Math.max(0, cosP), 0.85) * kneePeak + Math.max(0, -sinP) * 0.18 * m) + 0.16 * idleW + 0.05 * m;
    const kneeR = (Math.pow(Math.max(0, -cosP), 0.85) * kneePeak + Math.max(0, sinP) * 0.18 * m) + 0.10 * idleW + 0.05 * m;
    b.kneeL.rotation.set(kneeL, 0, 0);
    b.kneeR.rotation.set(kneeR, 0, 0);

    b.ankleL.rotation.set(-kneeL * 0.34 + sinP * 0.24 * m - 0.04 * idleW, 0, 0);
    b.ankleR.rotation.set(-kneeR * 0.34 - sinP * 0.24 * m - 0.06 * idleW, 0, 0);

    const armSwing = U.lerp(0.48, 1.15, gait) * m;
    const armOut = U.lerp(0.14, 0.15, gait) + breathe * 0.7;
    const shRoll = Math.sin(t * 1.15) * 0.045 * idleW;
    b.shoulderL.rotation.set(sinP * armSwing + (0.06 + shRoll) * idleW, -sinP * 0.10 * m + 0.08 * idleW, armOut + 0.06 * idleW);
    b.shoulderR.rotation.set(-sinP * armSwing + (-0.08 - shRoll) * idleW, -sinP * 0.10 * m - 0.08 * idleW, -armOut - 0.06 * idleW);

    const baseElbow = U.lerp(0.18, 1.25, gait) * m + 0.34 * idleW + 0.14 * m;
    b.elbowL.rotation.set(-baseElbow - Math.max(0, -sinP) * U.lerp(0.25, 0.48, gait) * m + Math.sin(t * 1.4) * 0.04 * idleW, 0, 0.08 * idleW);
    b.elbowR.rotation.set(-baseElbow - Math.max(0, sinP) * U.lerp(0.25, 0.48, gait) * m - Math.sin(t * 1.4 + 1.0) * 0.04 * idleW, 0, -0.08 * idleW);

    b.wristL.rotation.set(cosP * 0.14 * m + 0.08 * idleW, 0, Math.sin(t * 1.7) * 0.05 * idleW);
    b.wristR.rotation.set(-cosP * 0.14 * m + 0.08 * idleW, 0, -Math.sin(t * 1.7) * 0.05 * idleW);

    const squash = s.landSquash || 0;
    const bounce = (Math.abs(cosP) * U.lerp(0.032, 0.085, gait) - U.lerp(0.012, 0.035, gait)) * m;
    b.hips.position.y = this.hipsY + bounce - squash * 0.11 - 0.025 * idleW + breathe * 0.25 * idleW;
    b.hips.rotation.set(
      squash * 0.14 + 0.03 * idleW,
      sinP * U.lerp(0.12, 0.20, gait) * m + (0.14 + weightShift) * idleW,
      sinP * 0.055 * m + weightShift * 0.65,
    );
    b.spine.rotation.set(U.lerp(0.04, 0.24, gait) * m + breathe * 1.2 + squash * 0.12 - 0.02 * idleW, -sinP * U.lerp(0.09, 0.18, gait) * m - 0.08 * idleW, -sin2P * 0.02 * m - weightShift * 0.35);
    b.chest.rotation.set(breathe * 0.9, -sinP * U.lerp(0.08, 0.16, gait) * m - 0.06 * idleW, 0);
    b.neck.rotation.set(-U.lerp(0.0, 0.10, gait) * m + 0.02 * idleW, headScan * 0.35, 0);
    b.head.rotation.set(-U.lerp(0.0, 0.14, gait) * m + (s.look || 0) - 0.04 * idleW + Math.sin(t * 1.3) * 0.025 * idleW, headScan * 0.65, Math.sin(t * 0.7) * 0.04 * idleW);

    if (squash > 0.01) {
      b.kneeL.rotation.x += squash * 0.55;
      b.kneeR.rotation.x += squash * 0.55;
      b.hipL.rotation.x -= squash * 0.30;
      b.hipR.rotation.x -= squash * 0.30;
    }

    // ---- 2. MULTI-PHASE JUMPING ----
    const airW = s.airForce !== undefined ? s.airForce : this.air;
    if (airW > 0.01) {
      const a = airW;
      const vy = s.vy !== undefined ? s.vy : 2.0;
      const rising = U.clamp((vy + 2.0) / 8.0, 0, 1);
      b.hipL.rotation.x = U.lerp(b.hipL.rotation.x, U.lerp(-0.25, -0.95, rising), a);
      b.hipR.rotation.x = U.lerp(b.hipR.rotation.x, U.lerp(-0.10, 0.35, rising), a);
      b.kneeL.rotation.x = U.lerp(b.kneeL.rotation.x, U.lerp(0.45, 1.45, rising), a);
      b.kneeR.rotation.x = U.lerp(b.kneeR.rotation.x, U.lerp(0.25, 0.85, rising), a);
      b.ankleL.rotation.x = U.lerp(b.ankleL.rotation.x, 0.35, a);
      b.ankleR.rotation.x = U.lerp(b.ankleR.rotation.x, 0.25, a);
      b.shoulderL.rotation.x = U.lerp(b.shoulderL.rotation.x, U.lerp(-0.35, -1.15, rising), a);
      b.shoulderR.rotation.x = U.lerp(b.shoulderR.rotation.x, U.lerp(-0.25, -0.65, rising), a);
      b.shoulderL.rotation.z = U.lerp(b.shoulderL.rotation.z, 0.65, a);
      b.shoulderR.rotation.z = U.lerp(b.shoulderR.rotation.z, -0.65, a);
      b.elbowL.rotation.x = U.lerp(b.elbowL.rotation.x, -0.75, a);
      b.elbowR.rotation.x = U.lerp(b.elbowR.rotation.x, -0.85, a);
      b.spine.rotation.x = U.lerp(b.spine.rotation.x, U.lerp(0.08, 0.22, rising), a);
    }

    // ---- 3. SWIMMING ----
    const swimW = this.swim;
    if (swimW > 0.01) {
      const sp = t * 4.5;
      const stroke = Math.sin(sp) * 1.4;
      b.hips.rotation.x = U.lerp(b.hips.rotation.x, 1.35, swimW);
      b.spine.rotation.x = U.lerp(b.spine.rotation.x, 0.08, swimW);
      b.head.rotation.x = U.lerp(b.head.rotation.x, -0.85, swimW);
      b.shoulderL.rotation.x = U.lerp(b.shoulderL.rotation.x, -Math.PI + stroke, swimW);
      b.shoulderR.rotation.x = U.lerp(b.shoulderR.rotation.x, -Math.PI - stroke, swimW);
      b.hipL.rotation.x = U.lerp(b.hipL.rotation.x, Math.sin(sp * 1.8) * 0.45, swimW);
      b.hipR.rotation.x = U.lerp(b.hipR.rotation.x, -Math.sin(sp * 1.8) * 0.45, swimW);
    }

    // ---- 4. BOXING GUARD + 3-HIT BOXING COMBO ----
    const punchT = s.punchT || 0;
    const guardW = s.guardForce !== undefined ? s.guardForce : this.guard;
    const boxBlend = Math.max(guardW, punchT > 0.001 ? 1 : 0);
    if (boxBlend > 0.01 && this.aim < 0.5) {
      const g = boxBlend;
      const bob = Math.sin(t * 7.5) * 0.032 * g;
      const weave = Math.cos(t * 3.8) * 0.06 * g;

      b.hips.position.y -= 0.055 * g - bob;
      b.hips.rotation.y = U.lerp(b.hips.rotation.y, 0.48, g);
      b.spine.rotation.x = U.lerp(b.spine.rotation.x, 0.18, g);
      b.spine.rotation.z = U.lerp(b.spine.rotation.z, weave, g);
      b.chest.rotation.y = U.lerp(b.chest.rotation.y, -0.18, g);
      b.head.rotation.y = U.lerp(b.head.rotation.y, -0.28, g);
      b.hipL.rotation.x = U.lerp(b.hipL.rotation.x, -0.34, g);
      b.hipR.rotation.x = U.lerp(b.hipR.rotation.x, 0.24, g);
      b.kneeL.rotation.x = U.lerp(b.kneeL.rotation.x, 0.48, g);
      b.kneeR.rotation.x = U.lerp(b.kneeR.rotation.x, 0.36, g);

      b.shoulderL.rotation.set(
        U.lerp(b.shoulderL.rotation.x, -1.08 + bob * 1.8, g),
        U.lerp(b.shoulderL.rotation.y, -0.35, g),
        U.lerp(b.shoulderL.rotation.z, 0.26, g),
      );
      b.elbowL.rotation.set(U.lerp(b.elbowL.rotation.x, -1.55, g), 0, 0);

      b.shoulderR.rotation.set(
        U.lerp(b.shoulderR.rotation.x, -0.96 - bob * 1.8, g),
        U.lerp(b.shoulderR.rotation.y, 0.40, g),
        U.lerp(b.shoulderR.rotation.z, -0.24, g),
      );
      b.elbowR.rotation.set(U.lerp(b.elbowR.rotation.x, -1.78, g), 0, 0);

      if (punchT > 0.001) {
        const snap = punchT < 0.22
          ? -(punchT / 0.22) * 0.25
          : punchT < 0.52
            ? Math.sin(((punchT - 0.22) / 0.30) * Math.PI * 0.5)
            : Math.cos(((punchT - 0.52) / 0.48) * Math.PI * 0.5);
        const ext = Math.max(0, snap);
        const wind = Math.max(0, -snap);
        const combo = s.punchCombo || 0;

        if (combo === 0) {
          b.chest.rotation.y = U.lerp(b.chest.rotation.y, -0.58, ext);
          b.hips.rotation.y = U.lerp(b.hips.rotation.y, 0.22, ext);
          b.shoulderL.rotation.x = U.lerp(b.shoulderL.rotation.x, -1.58, ext) + wind * 0.35;
          b.shoulderL.rotation.y = U.lerp(b.shoulderL.rotation.y, -0.18, ext);
          b.shoulderL.rotation.z = U.lerp(b.shoulderL.rotation.z, 0.06, ext);
          b.elbowL.rotation.x = U.lerp(b.elbowL.rotation.x, -0.08, ext);
          b.wristL.rotation.y = -0.6 * ext;
        } else if (combo === 1) {
          b.hips.rotation.y = U.lerp(b.hips.rotation.y, -0.36, ext) + wind * 0.45;
          b.chest.rotation.y = U.lerp(b.chest.rotation.y, 0.68, ext) - wind * 0.40;
          b.spine.rotation.x += 0.12 * ext;
          b.shoulderR.rotation.x = U.lerp(b.shoulderR.rotation.x, -1.62, ext) + wind * 0.45;
          b.shoulderR.rotation.y = U.lerp(b.shoulderR.rotation.y, 0.16, ext);
          b.shoulderR.rotation.z = U.lerp(b.shoulderR.rotation.z, -0.06, ext);
          b.elbowR.rotation.x = U.lerp(b.elbowR.rotation.x, -0.06, ext);
          b.wristR.rotation.y = 0.65 * ext;
        } else {
          b.hips.position.y -= 0.06 * wind;
          b.hips.rotation.y = U.lerp(b.hips.rotation.y, -0.52, ext) + wind * 0.55;
          b.chest.rotation.y = U.lerp(b.chest.rotation.y, 0.82, ext) - wind * 0.50;
          b.shoulderR.rotation.x = U.lerp(b.shoulderR.rotation.x, -1.85, ext) + wind * 0.75;
          b.shoulderR.rotation.z = U.lerp(b.shoulderR.rotation.z, -0.78, ext);
          b.elbowR.rotation.x = U.lerp(b.elbowR.rotation.x, -1.15, ext);
        }
      }
    }

    // ---- 5b. PLAYER EATING PIZZA ANIMATION ----
    if (s.eatT > 0) {
      const chew = Math.sin(t * 7.5) * 0.5 + 0.5;
      b.shoulderR.rotation.set(-1.35 - chew * 0.18, 0.28, -0.22);
      b.elbowR.rotation.set(-1.55 - chew * 0.14, 0, 0);
      b.head.rotation.x = -0.08 + chew * 0.10;
    }

    // ---- 6. SEATED / HANGOUT POSTURE ----
    if (s.sit) {
      b.hips.position.y = this.hipsY - 0.36;
      b.hips.rotation.set(-0.08, 0, 0);
      b.hipL.rotation.set(-1.42, 0.08, 0.06);
      b.hipR.rotation.set(-1.42, -0.08, -0.06);
      b.kneeL.rotation.set(1.42, 0, 0);
      b.kneeR.rotation.set(1.42, 0, 0);
      b.ankleL.rotation.set(0.05, 0, 0);
      b.ankleR.rotation.set(0.05, 0, 0);
      b.spine.rotation.set(-0.08, Math.sin(t * 0.6) * 0.04, 0);
      b.shoulderL.rotation.set(-0.28, 0.12, 0.16);
      b.shoulderR.rotation.set(-0.28, -0.12, -0.16);
      b.elbowL.rotation.set(-0.78, 0, 0);
      b.elbowR.rotation.set(-0.78, 0, 0);
      b.head.rotation.set(-0.04, Math.sin(t * 0.55) * 0.34, Math.sin(t * 0.4) * 0.04);
    }

    // ---- 7. HANDS UP ----
    if (s.handsUp) {
      b.shoulderL.rotation.set(-0.2, 0, 2.5);
      b.shoulderR.rotation.set(-0.2, 0, -2.5);
      b.elbowL.rotation.x = -0.55;
      b.elbowR.rotation.x = -0.55;
    }

    // ---- 8. KNOCKOUT / DEATH ----
    const deadTarget = s.dead ? 1 : 0;
    this.dead += (deadTarget - this.dead) * U.damp(s.dead ? 5 : 20, dt);
    const deadBlend = this.dead;
    if (deadBlend > 0.001) {
      const dir = this.deathDir;
      b.hips.position.y = U.lerp(b.hips.position.y, 0.18, deadBlend);
      b.hips.rotation.x = U.lerp(b.hips.rotation.x, (dir * -Math.PI) / 2, deadBlend);
      b.spine.rotation.x = U.lerp(b.spine.rotation.x, 0.0, deadBlend);
      b.chest.rotation.y = U.lerp(b.chest.rotation.y, 0.2, deadBlend);
      b.head.rotation.y = U.lerp(b.head.rotation.y, 0.6, deadBlend);
      b.shoulderL.rotation.z = U.lerp(b.shoulderL.rotation.z, 1.2, deadBlend);
      b.shoulderR.rotation.z = U.lerp(b.shoulderR.rotation.z, -1.1, deadBlend);
    }

    // ---- 9. ARTICULATED MODEL MOUTH (REAL LOWER-LIP DROP WHEN TALKING) ----
    if (this.mouth) {
      const talk = U.clamp(s.talkAmt || 0, 0, 1);
      this.mouth.lower.position.y = -talk * 0.022 * this.mouth.h;
      this.mouth.gap.visible = talk > 0.06;
      if (talk > 0.06) {
        this.mouth.gap.scale.set(1.25 + talk * 0.35, 0.14 + talk * 0.62, 0.35);
        this.mouth.gap.position.y = (-0.010 - talk * 0.008) * this.mouth.h;
      }
    }
  }
}

// The real gun models once loaded, so patrol and gangsters carry the same weapons as Lofi.
const GUN_MODELS = {};

function makeGunMesh(weaponKind = 'pistol') {
  if (GUN_MODELS[weaponKind]) {
    const model = GUN_MODELS[weaponKind].clone();
    model.userData.muzzle = model.getObjectByName('muzzle');
    return model;
  }
  const gunGroup = new THREE.Group();
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c20,
    roughness: 0.35,
    metalness: 0.8,
  });
  const len = weaponKind === 'smg' ? 0.34 : 0.22;
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, len), gunMat);
  slide.position.set(0, 0.02, len / 2 - 0.03);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.05), gunMat);
  grip.position.set(0, -0.03, 0);
  grip.rotation.x = 0.25;
  gunGroup.add(slide, grip);
  if (weaponKind === 'smg') {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.035), gunMat);
    mag.position.set(0, -0.05, 0.1);
    gunGroup.add(mag);
  }
  Hands.seat(gunGroup, 'box');
  gunGroup.userData.muzzle = new THREE.Object3D();
  gunGroup.userData.muzzle.position.set(0, 0.02, len - 0.02);
  gunGroup.add(gunGroup.userData.muzzle);
  gunGroup.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return gunGroup;
}
