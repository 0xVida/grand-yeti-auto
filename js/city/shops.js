// Grand yeti auto - enterable shops & interiors
// Real open-front 3-wall enterable buildings (zero scene-swap lag!):
// 1. Frost Customs (Pay'n'Spray): Drive in to repair, respray car color & clear wanted snowflakes!
// 2. Yeti Slice & Ramen (Restaurant): Walk inside to eat pizza/ramen, restore HP & stamina!
// 3. Glacier Plaza Lodge (Safehouse Cabin): Walk inside to rest, heal, advance +6h & save!
// 4. FrostMart ATMs: Aim (RMB) or press E to hold up ATMs for cash (+ wanted heat)!

const Shops = {
  list: [],
  sprayCooldown: 0,
  sprayBusy: 0,
  eatTimer: 0,
  warmBuff: 0,
  atmRobbing: null,
  atmProgress: 0,
  housePhone: null,
  prologueMarker: null,
  prologuePos: null,
  prologuePhonePos: null,
  safehousePos: null,
  prologueActive: false,

  setPrologueActive(active) {
    this.prologueActive = !!active;
    if (this.prologueMarker) this.prologueMarker.visible = this.prologueActive;
    if (this.housePhone && this.housePhone.userData) {
      const ud = this.housePhone.userData;
      this.housePhone.position.set(ud.baseX, ud.baseY, ud.baseZ);
      this.housePhone.rotation.set(0, ud.baseRotY, 0);
      if (ud.ledMat) ud.ledMat.color.setHex(this.prologueActive ? 0xf472b6 : 0x22c55e);
    }
  },

  init(scene) {
    this.list = [];
    const shopRoot = new THREE.Group();
    this.group = shopRoot;
    scene.add(shopRoot);

    // Spread enterable shops naturally across Frost City neighborhoods (NOT clumped on the ice rink!):
    const bSpray   = World.blocks.find(b => b.gx === 2 && b.gz === 4) || { cx: -114, cz: 38 };
    const bDiner   = World.blocks.find(b => b.gx === 3 && b.gz === 2) || { cx: -38, cz: -114 };
    const bGuns    = World.blocks.find(b => b.gx === 5 && b.gz === 3) || { cx: 114, cz: -38 };
    const bClothes = World.blocks.find(b => b.gx === 4 && b.gz === 5) || { cx: 38, cz: 114 };
    const bFuel    = World.blocks.find(b => b.gx === 2 && b.gz === 2) || { cx: -114, cz: -114 };
    const bSpa     = World.blocks.find(b => b.gx === 3 && b.gz === 5) || { cx: -38, cz: 114 };

    this.dinerNpcs = [];
    this.fuelPumps = [];
    this.beacons = [];
    this.housePhone = null;
    this.prologueMarker = null;
    this.prologuePos = null;
    this.prologuePhonePos = null;
    this.safehousePos = null;
    this.prologueActive = false;

    // 1. SPRAY N DRIVE (Pay'n'Spray) - Midtown commercial corner (gx=2, gz=4, SE lot)
    this.buildPayNSpray(bSpray.cx + 13.5, bSpray.cz + 13.5, 0);

    // 2. SLICE & STEAM (Pizza & Ramen Diner) - Alpine Village housing neighborhood (gx=3, gz=2, SW lot)
    this.buildRestaurant(bDiner.cx - 13.5, bDiner.cz + 13.5, 0);

    // 3. LOFI'S HOUSE (Open Residential Safehouse) - Alpine Village (gx=4, gz=2, SE lot)
    const sh = Safehouse.pos();
    this.buildSafehouse(sh.x, sh.z);

    // 4. COLD STEEL (Enterable Weapon Shop / Gun Store) - East Alpine Ave (gx=5, gz=3, SW lot)
    this.buildGunStore(bGuns.cx - 13.5, bGuns.cz + 13.5);

    // 5. DRIP LAB (Enterable Clothing Store) - North Midtown (gx=4, gz=5, SW lot)
    this.buildClothingStore(bClothes.cx - 13.5, bClothes.cz + 13.5);

    // 6. GAS STATION (Drive-Through with Explosive Pumps + Nitro Refill!) - SW Highway (gx=2, gz=2, SE lot)
    this.buildGasStation(bFuel.cx + 13.5, bFuel.cz + 13.5);
    const bEast = World.blocks.find(b => b.gx === 6 && b.gz === 4);
    if (bEast) this.buildGasStation(bEast.cx + 13.5, bEast.cz + 13.5, 'fuel2');

    // 8. SNOWLINE MOTORS (car dealer) and Lofi's garage next to his house
    const bCars = World.blocks.find(b => b.gx === 5 && b.gz === 2);
    if (bCars) this.buildCarDealer(bCars.cx + 13.5, bCars.cz + 13.5);
    this.buildLofiGarage(sh.x - 27, sh.z);

    // 9. Things to do: drifting on the ice of Glacier Plaza, penalties on the snow pitch
    const bRink = World.blocks.find(b => b.gx === 3 && b.gz === 3);
    if (bRink) DriftNight.build(this, bRink);
    const bWater = World.blocks.find(b => b.gx === 4 && b.gz === 3);
    if (bWater) LofiWater.build(this, bWater);
    const bPitch = World.blocks.find(b => b.gx === 5 && b.gz === 4);
    if (bPitch) Penalty.build(this, bPitch.cx + 13.5, bPitch.cz + 13.5);

    // 7. ALPINE SPA (Enterable Fur & Body Color Beautician Salon!) - North Midtown (gx=3, gz=5, SE lot)
    this.buildSpa(bSpa.cx + 13.5, bSpa.cz + 13.5);

    // 4. 3 FrostMart ATMs along main avenues for hold-ups!
    const atmSpots = [
      { x: World.lines[2] + 9.5, z: World.lines[3] + 18 },
      { x: World.lines[5] - 9.5, z: World.lines[4] - 18 },
      { x: World.lines[2] + 9.5, z: World.lines[5] + 18 },
    ];
    atmSpots.forEach((a, i) => this.buildATM(a.x, a.z, i));
    StreetLife.build(this);
    this.merged = Dressing.mergeShops(this);
  },

  // Hand-carved weathered timber signboard with night-lit emissive face & glowing awning trim strip
  makeSign(text, bg, fg, w = 5.5, h = 1.2, icon = null, accentHex = null) {
    const grp = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.16),
      new THREE.MeshStandardMaterial({ color: U.C(0x362418), roughness: 0.9 })
    );
    frame.castShadow = true;
    grp.add(frame);

    const trimColor = accentHex ? U.C(accentHex) : U.C(0xffcf88);
    const trimMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      emissive: trimColor,
      emissiveIntensity: 0.14,
      roughness: 0.35,
      metalness: 0.2
    });
    if (typeof Env !== 'undefined' && Env.night) {
      Env.night(trimMat, 2.2, 0.14);
    }
    const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.065, 0.06), trimMat);
    trimStrip.position.set(0, -h * 0.5 - 0.11, 0.08);
    grp.add(trimStrip);

    const c = Tex.canvas(512, 128);
    if (!c) return grp;

    const ctx = c.getContext('2d');
    ctx.fillStyle = bg || '#4b3626';
    ctx.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(0, y, 512, 30);
      ctx.fillStyle = 'rgba(20,12,8,0.35)';
      ctx.fillRect(0, y + 30, 512, 2);
    }
    ctx.strokeStyle = 'rgba(20,14,10,0.55)'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 492, 108);
    ctx.fillStyle = '#2a3038';
    for (const [bx, by] of [[24, 24], [488, 24], [24, 104], [488, 104]]) {
      ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    }
    // Optional painted emblem on left side of signboard (e.g. pistol silhouette for Cold Steel!)
    let textX = 256, maxW = 430;
    if (icon === 'gun') {
      textX = 288; maxW = 355;
      ctx.save();
      ctx.translate(64, 58);
      ctx.fillStyle = fg || '#ece3d0';
      // Crisp pistol silhouette
      ctx.fillRect(-26, -14, 56, 14);      // barrel + slide
      ctx.fillRect(24, -18, 6, 6);         // front sight
      ctx.fillRect(-24, 0, 16, 26);        // grip
      ctx.strokeStyle = fg || '#ece3d0'; ctx.lineWidth = 4;
      ctx.strokeRect(-8, 0, 14, 12);       // trigger guard
      ctx.restore();
    }
    let fSize = 46;
    ctx.font = `bold ${fSize}px Georgia, serif`;
    while (fSize > 24 && ctx.measureText(text).width > maxW) {
      fSize -= 2;
      ctx.font = `bold ${fSize}px Georgia, serif`;
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15,10,6,0.65)';
    ctx.fillText(text, textX + 2, 68);
    ctx.fillStyle = fg || '#ece3d0';
    ctx.fillText(text, textX, 65);

    const signTex = Tex.make(c, { repeat: false });
    const faceMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffe6c2),
      emissiveIntensity: 0.12,
      roughness: 0.78,
      metalness: 0.06
    });
    if (typeof Env !== 'undefined' && Env.night) {
      Env.night(faceMat, 1.35, 0.12);
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
    face.position.z = 0.09;
    grp.add(face);
    return grp;
  },

  // Reliable Shop Yeti spawner (always supplies full valid look from Humanoid.randomLook so it NEVER fails!)
  spawnShopYeti(parentGrp, lx, lz, lyaw, seed, overrides, role) {
    if (typeof Rig === 'undefined' || typeof Humanoid === 'undefined') return null;
    const base = Humanoid.randomLook(U.seeded(seed), 'civ');
    const look = Object.assign(base, overrides || {});
    const rig = new Rig(look);
    if (!rig || !rig.mesh) return null;
    rig.mesh.position.set(lx, 0.18, lz);
    rig.mesh.rotation.y = lyaw;
    parentGrp.add(rig.mesh);
    const entry = { rig, role, phase: (seed % 10) * 0.7, baseX: lx, baseZ: lz, baseYaw: lyaw, actionT: 0 };
    if (!this.dinerNpcs) this.dinerNpcs = [];
    this.dinerNpcs.push(entry);
    return entry;
  },

  // Pulsing translucent entrance floor beacon cylinder (radius 1.15, height 2.8)
  makeEntranceBeacon(parentGrp, lx, ly, lz, hexColor) {
    const cylGeo = new THREE.CylinderGeometry(1.15, 1.15, 2.8, 28, 1, true);
    cylGeo.translate(0, 1.4, 0);
    const posAttr = cylGeo.attributes.position;
    const vCols = [];
    for (let i = 0; i < posAttr.count; i++) {
      const fade = Math.max(0, 1 - posAttr.getY(i) / 2.8);
      vCols.push(fade, fade, fade);
    }
    cylGeo.setAttribute('color', new THREE.Float32BufferAttribute(vCols, 3));
    const cylMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true
    });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    cyl.position.set(lx, ly, lz);
    cyl.renderOrder = 3;

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.22, 28), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.04;
    cyl.add(ring);

    parentGrp.add(cyl);
    if (!this.beacons) this.beacons = [];
    this.beacons.push({ mesh: cyl, mat: cylMat, ringMat, phase: this.beacons.length * 1.1 });
    return cyl;
  },

  // Helper: Open-front 3-wall enterable structure (supports yaw = 0 [+Z] or Math.PI [-Z] so doors always face the road!)
  buildOpenShell(x, z, w, d, h, wallCol, roofCol, yaw = 0) {
    const gy = World.groundAt(x, z);
    const wMat = new THREE.MeshStandardMaterial({ color: U.C(wallCol), roughness: 0.85 });
    const rMat = new THREE.MeshStandardMaterial({ color: U.C(roofCol), roughness: 0.92 });
    const fMat = new THREE.MeshStandardMaterial({ color: U.C(0x3b444f), roughness: 0.88 });
    const g = new THREE.Group(); g.position.set(x, gy, z);
    g.rotation.y = yaw;

    const t = 0.45;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), fMat);
    floor.position.set(0, 0.07, 0); floor.receiveShadow = true; g.add(floor);
    const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), wMat);
    left.position.set(-w / 2 + t / 2, h / 2, 0); left.castShadow = true; g.add(left);
    const right = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), wMat);
    right.position.set(w / 2 - t / 2, h / 2, 0); right.castShadow = true; g.add(right);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), wMat);
    back.position.set(0, h / 2, -d / 2 + t / 2); back.castShadow = true; g.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.5, d + 1.0), rMat);
    roof.position.set(0, h + 0.25, 0); roof.castShadow = true; g.add(roof);

    // 3 thin wall colliders aligned with yaw so the open front faces the road cleanly!
    const flip = Math.cos(yaw) < 0 ? -1 : 1;
    World.addCollider(x - w / 2 + t / 2, z, t + 0.2, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.2, d, h);
    World.addCollider(x, z + flip * (-d / 2 + t / 2), w, t + 0.2, h);
    if (World.addFloor) World.addFloor(x, z, w, d, gy + 0.15);

    this.group.add(g);
    return g;
  },

  buildPayNSpray(x, z, yaw = Math.PI) {
    const w = 9.5, d = 11.0, h = 4.6;
    const g = this.buildOpenShell(x, z, w, d, h, 0x364654, 0xedf6fc, yaw);
    // Animated rolling garage shutter door
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(w - 1.0, h - 0.6, 0.18),
      new THREE.MeshStandardMaterial({ color: U.C(0x8a95a3), metalness: 0.45, roughness: 0.55 })
    );
    shutter.position.set(0, h + 1.2, d / 2 - 0.25);
    g.add(shutter);
    const sign = this.makeSign("SPRAY N DRIVE", '#3c3128', '#e8dfd0', 6.4, 1.25, null, 0x38bdf8);
    sign.position.set(0, h + 1.0, d / 2 + 0.46);
    g.add(sign);
    // Matte painted garage floor bay lines (no bright neon!)
    const stripMat = new THREE.MeshStandardMaterial({ color: U.C(0xc9a84c), roughness: 0.85 });
    for (const sx of [-2.4, 2.4]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, d - 2.0), stripMat);
      st.position.set(sx, 0.16, 0); g.add(st);
    }
    this.makeEntranceBeacon(g, 0, 0.16, d / 2 - 0.3, '#38bdf8');
    this.list.push({
      id: 'paynspray', kind: 'spray', name: 'Spray n Drive',
      x, z, yaw, radius: 5.2, carOnly: true, blipColor: '#38bdf8',
      shutter, shutterYOpen: h + 1.2, shutterYClosed: h * 0.5,
    });
  },

  buildRestaurant(x, z, yaw = 0) {
    // YETI SLICE - Full-size lively Pizza & Ramen Diner with brick oven, booths, menu board & LIVE Chef + Customer Yetis!
    const w = 13.6, d = 10.2, h = 4.4, t = 0.44, doorW = 3.6, doorH = 3.1;
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    g.rotation.y = yaw;

    const brickMat  = new THREE.MeshStandardMaterial({ color: U.C(0x7c382c), roughness: 0.88 });
    const plasterMt = new THREE.MeshStandardMaterial({ color: U.C(0xeae2d3), roughness: 0.86 });
    const darkWood  = new THREE.MeshStandardMaterial({ color: U.C(0x3a2518), roughness: 0.82 });
    const oakMat    = new THREE.MeshStandardMaterial({ color: U.C(0x8a5b38), roughness: 0.74 });
    const redVinyl  = new THREE.MeshStandardMaterial({ color: U.C(0x9f1d28), roughness: 0.72 });
    const creamMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf5efe2), roughness: 0.90 });
    const snowMat   = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const stoneMat  = new THREE.MeshStandardMaterial({ color: U.C(0x4b5563), roughness: 0.86 });
    const glassMat  = new THREE.MeshStandardMaterial({ color: U.C(0x8ec5e8), roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.55 });
    const brassMat  = new THREE.MeshStandardMaterial({ color: U.C(0xd4a359), metalness: 0.65, roughness: 0.35 });

    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m);
      return m;
    };

    // 1. Checkered Diner Floor + Solid Walls with Wide Open Entrance + Panoramic Front Windows
    addBox(0, 0.08, 0, w, 0.16, d, new THREE.MeshStandardMaterial({ color: U.C(0x3d3834), roughness: 0.85 }));
    for (let ix = -5; ix <= 5; ix++) for (let iz = -4; iz <= 4; iz++) {
      if ((ix + iz) % 2 === 0) {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.02, 1.05), creamMat);
        tile.position.set(ix * 1.12, 0.165, iz * 1.05); tile.receiveShadow = true; g.add(tile);
      }
    }
    addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, plasterMt);
    addBox( w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, plasterMt);
    addBox(0, h / 2, -d / 2 + t / 2, w, h, t, brickMat);
    const wingW = (w - doorW) / 2;
    addBox(-doorW / 2 - wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, plasterMt);
    addBox( doorW / 2 + wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, plasterMt);
    const headerH = h - (doorH + 0.20);
    addBox(0, doorH + 0.20 + headerH / 2, d / 2 - t / 2, doorW, headerH, t, plasterMt);
    // Crisp timber doorframe (ZERO Z-fighting!)
    addBox(-doorW / 2 + 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.10, darkWood);
    addBox( doorW / 2 - 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.10, darkWood);
    addBox(0, doorH + 0.10, d / 2 - t / 2, doorW + 0.26, 0.20, t + 0.14, darkWood);
    // Front panoramic diner windows + brick knee walls + red-and-cream striped awning!
    for (const side of [-1, 1].values()) {
      const wx = side * (doorW / 2 + wingW / 2);
      addBox(wx, 0.55, d / 2 + 0.04, wingW - 0.2, 1.1, 0.10, brickMat);
      Dressing.shopWindow(g, 'winPizza', wx, 2.05, d / 2 + 0.075, wingW - 0.9, 1.75);
      addBox(wx, 1.15, d / 2 + 0.08, wingW - 0.7, 0.12, 0.22, darkWood);
      addBox(wx, 2.95, d / 2 + 0.08, wingW - 0.7, 0.14, 0.20, darkWood);
    }
    // Red & Cream striped projecting storefront awning + snow top
    const awnW = w - 0.4, stripes = 9, sw = awnW / stripes;
    for (let i = 0; i < stripes; i++) {
      const ax = -awnW / 2 + (i + 0.5) * sw;
      const col = i % 2 === 0 ? redVinyl : creamMat;
      const sl = addBox(ax, h - 0.85, d / 2 + 0.95, sw - 0.01, 0.16, 1.95, col);
      sl.rotation.x = 0.28;
      addBox(ax, h - 1.24, d / 2 + 1.88, sw - 0.01, 0.26, 0.08, col);
    }
    const awnSnow = addBox(0, h - 0.72, d / 2 + 0.90, awnW + 0.12, 0.12, 1.80, snowMat);
    awnSnow.rotation.x = 0.28;

    // 2. Sloped Gable Snow Roof + Brick Pizza-Oven Chimney + Carved Wooden Signboard
    addBox(0, h + 0.12, 0, w + 0.7, 0.24, d + 0.7, darkWood);
    for (const bz of [-2.4, 0, 2.4]) addBox(0, h - 0.12, bz, w - t * 2, 0.24, 0.26, darkWood);
    const roofH = 2.8, hw = w / 2 + 0.75, hd = d / 2 + 0.75;
    const slopeLen = Math.hypot(hw, roofH), slopeAng = Math.atan2(roofH, hw);
    for (const side of [-1, 1].values()) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.26, hd * 2), snowMat);
      slab.position.set(side * hw * 0.5, h + 0.24 + roofH * 0.5 - 0.12, 0);
      slab.rotation.z = -side * slopeAng;
      slab.castShadow = true; g.add(slab);
    }
    const gShape = new THREE.Shape();
    gShape.moveTo(-w / 2, 0); gShape.lineTo(w / 2, 0); gShape.lineTo(0, roofH); gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.24, bevelEnabled: false });
    for (const sz of [-1, 1]) {
      const gm = new THREE.Mesh(gGeo, brickMat);
      gm.position.set(0, h + 0.24, sz * (d / 2 - 0.12) - 0.12); g.add(gm);
    }
    addBox(-w * 0.32, h + 2.2, -d * 0.28, 1.35, 3.6, 1.35, brickMat);
    addBox(-w * 0.32, h + 4.05, -d * 0.28, 1.55, 0.22, 1.55, snowMat);

    const sign = this.makeSign("SLICE & STEAM", '#4a281d', '#f4e6cc', 5.8, 1.15, null, 0xfbbf24);
    sign.position.set(0, h + 0.95, d / 2 + 0.35);
    g.add(sign);

    // 3. Wood-Fired Brick Pizza Oven (back-left) + Long Order Counter + Glass Display Case + Menu Board!
    addBox(-4.35, 1.25, -3.55, 2.5, 2.2, 1.9, brickMat);
    addBox(-4.35, 0.85, -2.62, 1.15, 0.72, 0.22, new THREE.MeshBasicMaterial({ color: 0xff6b1a }));
    // Order counter across back half (leaving spacious dining area in front!)
    const cntZ = -1.65;
    addBox(0.6, 0.62, cntZ, 8.8, 1.02, 1.05, oakMat);
    addBox(0.6, 1.16, cntZ, 9.0, 0.08, 1.18, creamMat);
    // Glass Pizza Display Case on counter with 3 detailed multi-topping pizzas!
    addBox(-1.4, 1.46, cntZ + 0.06, 2.6, 0.56, 0.76, glassMat);
    const makePizza = (px, py, pz, r = 0.34) => {
      const crust = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.8 }));
      crust.position.set(px, py, pz); g.add(crust);
      const cheese = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.055, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }));
      cheese.position.set(px, py + 0.008, pz); g.add(cheese);
      for (let k = 0; k < 5; k++) {
        const a = k * 1.25;
        const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 8), redVinyl);
        pep.position.set(px + Math.cos(a) * r * 0.48, py + 0.012, pz + Math.sin(a) * r * 0.48); g.add(pep);
      }
    };
    makePizza(-2.15, 1.24, cntZ + 0.06, 0.34);
    makePizza(-1.40, 1.24, cntZ + 0.06, 0.34);
    makePizza(-0.65, 1.24, cntZ + 0.06, 0.34);
    // Cash register, steaming ramen bowl & stacked pizza boxes
    addBox(1.5, 1.38, cntZ + 0.08, 0.65, 0.38, 0.52, stoneMat);
    for (let k = 0; k < 4; k++) addBox(3.4, 1.25 + k * 0.11, cntZ, 0.62, 0.09, 0.62, creamMat);
    // Overhead menu board behind counter
    const menu = this.makeSign("PIZZA $15 · RAMEN $20 · COCOA $10", '#2c1e16', '#f4e6cc', 6.8, 0.88);
    menu.position.set(0.6, 3.25, -d / 2 + 0.58); g.add(menu);

    // 4. Four Classic Red-Bench Diner Booths (2 on left, 2 on right) with tables, plates & drinks!
    const addBooth = (bx, bz) => {
      addBox(bx, 0.52, bz, 1.35, 0.72, 0.85, oakMat); // table
      addBox(bx, 0.89, bz, 1.44, 0.06, 0.92, creamMat);
      makePizza(bx - 0.22, 0.94, bz, 0.22);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.16, 8), redVinyl);
      cup.position.set(bx + 0.34, 1.00, bz + 0.16); g.add(cup);
      for (const sz of [-0.92, 0.92]) {
        addBox(bx, 0.36, bz + sz, 1.40, 0.42, 0.54, redVinyl); // bench seat
        addBox(bx, 0.78, bz + sz + Math.sign(sz) * 0.22, 1.40, 0.58, 0.14, redVinyl); // backrest
      }
      World.addCollider(x + bx, z + bz, 1.55, 2.35, 1.15);
    };
    addBooth(-4.95, 1.65);
    addBooth( 4.95, 1.65);

    // Warm diner lighting (3 hanging pendant lamps)
    for (const lx of [-3.4, 0, 3.4]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6), darkWood);
      cord.position.set(lx, h - 0.42, 0.4); g.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 12, 1, true), brassMat);
      shade.position.set(lx, h - 0.84, 0.4); g.add(shade);
    }
    const dinerLight = new THREE.PointLight(0xffcf88, 1.8, 16);
    dinerLight.position.set(0, h - 0.9, 0.2); g.add(dinerLight);

    // 5. LIVE ANIMATED YETI NPCs INSIDE: 2 Servers behind counter + 2 Customer Yetis SITTING & EATING at booths!
    const chef = this.spawnShopYeti(g, -1.2, -2.85, 0, 101, Object.assign({ bodyType: 'classic', female: false, skirt: false, bareFeet: false }, Story.LOOKS.marco), 'chef');
    if (chef) {
      chef.rig.look = Story.LOOKS.marco;
      Story.dressChef(chef.rig);
      this.marco = chef;
    }
    const server = this.spawnShopYeti(g, 1.5, -2.85, 0, 102, { fur: 0x3b82d6, outfit: 'jersey', shirt: 0xb91c1c, bodyType: 'slim' }, 'server');
    // 2 Customer Yetis ACTUALLY SITTING ON THE RED BOOTH BENCHES facing their pizzas & eating (zero overlap with counter!)
    this.spawnShopYeti(g, -4.95, 2.52, Math.PI, 103, { fur: 0x1d9b77, outfit: 'hoodie', bodyType: 'slim' }, 'eater');
    this.spawnShopYeti(g,  4.95, 0.78, 0,       104, { fur: 0xe87aa8, outfit: 'varsity', bodyType: 'female', female: true }, 'eater');
    Dressing.pizzeria(g, w, d, t);
    // Animated serving pizza box that slides across the counter when you buy food!
    const serveBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.68), creamMat);
    serveBox.position.set(1.5, 1.26, cntZ - 0.35);
    serveBox.visible = false;
    g.add(serveBox);

    // Solid outer walls (leaving 3.6m entrance 100% open!), counter collider & exact floor height!
    World.addCollider(x - w / 2 + t / 2, z, t + 0.15, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.15, d, h);
    World.addCollider(x, z - d / 2 + t / 2, w, t + 0.15, h);
    World.addCollider(x - doorW / 2 - wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + doorW / 2 + wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + 0.6, z + cntZ, 9.0, 1.25, 1.4);
    if (World.addFloor) World.addFloor(x, z, w - t, d - t, gy + 0.19);

    this.makeEntranceBeacon(g, 0, 0.18, d / 2 + 0.65, '#fbbf24');
    this.group.add(g);
    this.list.push({
      id: 'diner', kind: 'food', name: 'Slice & Steam (Food)',
      x, z, radius: 6.2, onFootOnly: true, blipColor: '#fbbf24',
      attendant: server, serveBox, cntZ,
    });
  },

  buildSafehouse(x, z) {
    // LOFI'S HOUSE - Fully equipped, Z-fight-free Alpine Residential Home (indoor + outdoor + solid furniture colliders!)
    const w = 12.0, d = 10.0, h = 4.3, t = 0.44, doorW = 3.0, doorH = 3.0;
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);

    const wallMat   = new THREE.MeshStandardMaterial({ color: U.C(0xdce8f2), roughness: 0.85 });
    const darkWood  = new THREE.MeshStandardMaterial({ color: U.C(0x3a2618), roughness: 0.78 });
    const oakMat    = new THREE.MeshStandardMaterial({ color: U.C(0x7c5333), roughness: 0.72 });
    // Procedural warm planked timber floorboard texture (headless-safe via Tex.canvas null check)
    let floorTex = null;
    const floorCv = Tex.canvas(512, 512);
    if (floorCv) {
      const fctx = floorCv.getContext('2d');
      fctx.fillStyle = '#6f4d32';
      fctx.fillRect(0, 0, 512, 512);
      const plankH = 32;
      for (let row = 0; row < 16; row++) {
        const y0 = row * plankH;
        const shift = (row % 3) * 140 + ((row * 53) % 70);
        for (let col = -1; col <= 3; col++) {
          const x0 = col * 256 + shift - 256;
          const tone = ((row * 7 + col * 13) & 3);
          fctx.fillStyle = ['#7c573a', '#6d4a2f', '#765135', '#64432a'][tone];
          fctx.fillRect(x0 + 1, y0 + 1, 254, plankH - 2);
          // Subtle wood grain lines
          fctx.fillStyle = 'rgba(35, 18, 8, 0.12)';
          for (let gLine = 4; gLine < plankH - 3; gLine += 6) {
            fctx.fillRect(x0 + 2, y0 + gLine, 252, 1);
          }
          // Plank seam & subtle brass nail dots
          fctx.fillStyle = 'rgba(24, 14, 7, 0.48)';
          fctx.fillRect(x0, y0, 2, plankH);
          fctx.fillStyle = 'rgba(20, 12, 6, 0.32)';
          fctx.fillRect(x0 + 6, y0 + 8, 3, 3);
          fctx.fillRect(x0 + 6, y0 + plankH - 11, 3, 3);
        }
        fctx.fillStyle = 'rgba(24, 14, 7, 0.52)';
        fctx.fillRect(0, y0, 512, 2);
      }
      floorTex = Tex.make(floorCv, { repeat: true });
      if (floorTex && floorTex.repeat) floorTex.repeat.set(3, 3);
    }
    const floorMat  = new THREE.MeshStandardMaterial({
      color: floorTex ? 0xffffff : U.C(0x6e4e35),
      map: floorTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const stoneMat  = new THREE.MeshStandardMaterial({ color: U.C(0x526273), roughness: 0.88 });
    const slateMat  = new THREE.MeshStandardMaterial({ color: U.C(0x3f4c5a), roughness: 0.86 });
    const snowMat   = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const sofaMat   = new THREE.MeshStandardMaterial({ color: U.C(0x334155), roughness: 0.92 });
    const sofaCush  = new THREE.MeshStandardMaterial({ color: U.C(0x475569), roughness: 0.90 });
    const accentMat = new THREE.MeshStandardMaterial({ color: U.C(0x0284c7), roughness: 0.85 });
    const blanketMt = new THREE.MeshStandardMaterial({ color: U.C(0x0ea5e9), roughness: 0.88 });
    const creamMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf1efe9), roughness: 0.92 });
    const brassMat  = new THREE.MeshStandardMaterial({ color: U.C(0xd4a359), metalness: 0.65, roughness: 0.35 });
    const shutterMt = new THREE.MeshStandardMaterial({ color: U.C(0x274056), roughness: 0.85 });
    const darkFire  = new THREE.MeshStandardMaterial({ color: U.C(0x14171c), roughness: 0.95 });
    const glassMat  = new THREE.MeshStandardMaterial({ color: U.C(0x7db3d8), roughness: 0.25, metalness: 0.35 });

    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m);
      return m;
    };

    // 1. exterior architecture (zero z-fighting!)
    // Hardwood interior floor + exterior stone foundation skirt (cleanly below wall bottoms or stepped outside)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - t * 1.8, 0.16, d - t * 1.8), floorMat);
    floor.position.set(0, 0.08, 0); floor.receiveShadow = true; g.add(floor);
    // Exterior stone foundation plinth on back & sides (never crosses the front doorway!)
    addBox(0, 0.28, -d / 2 - 0.05, w + 0.24, 0.56, 0.12, stoneMat);
    addBox(-w / 2 - 0.05, 0.28, 0, 0.12, 0.56, d + 0.12, stoneMat);
    addBox( w / 2 + 0.05, 0.28, 0, 0.12, 0.56, d + 0.12, stoneMat);

    // 4 Structural Walls - cleanly non-overlapping!
    // Left, Right & Back walls span exact interior/exterior bounds
    addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox( w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox(0, h / 2, -d / 2 + t / 2, w, h, t, wallMat);
    // Front wall (+Z): Left wing, Right wing, and exact-width Header above doorway (ZERO overlap!)
    const wingW = (w - doorW) / 2;
    addBox(-doorW / 2 - wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox( doorW / 2 + wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    const headerH = h - (doorH + 0.20);
    addBox(0, doorH + 0.20 + headerH / 2, d / 2 - t / 2, doorW, headerH, t, wallMat);
    // Clean timber doorframe jambs & lintel stepped proud of front wall (ZERO Z-fighting!)
    addBox(-doorW / 2 + 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.10, darkWood);
    addBox( doorW / 2 - 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.10, darkWood);
    addBox(0, doorH + 0.10, d / 2 - t / 2, doorW + 0.26, 0.20, t + 0.14, darkWood);
    // Corner timber columns (stepped cleanly outside wall corners)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(sx * (w / 2 + 0.06), h / 2, sz * (d / 2 + 0.06), 0.34, h, 0.34, darkWood);
    }

    // True 3D Sloped Gable Snow Roof (triangular prism + timber gables + eave cornice + collared chimney!)
    addBox(0, h + 0.12, 0, w + 0.65, 0.24, d + 0.65, darkWood); // eave cornice + ceiling slab
    const roofH = 3.2, ov = 0.78, hw = w / 2 + ov, hd = d / 2 + ov;
    const slopeLen = Math.hypot(hw, roofH);
    const slopeAng = Math.atan2(roofH, hw);
    for (const side of [-1, 1].values()) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.26, hd * 2), snowMat);
      slab.position.set(side * hw * 0.5, h + 0.24 + roofH * 0.5 - 0.12, 0);
      slab.rotation.z = -side * slopeAng;
      slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
    }
    // Crisp triangular timber gable end walls (front & back)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-w / 2, 0); gableShape.lineTo(w / 2, 0); gableShape.lineTo(0, roofH); gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
    for (const sz of [-1, 1]) {
      const gm = new THREE.Mesh(gableGeo, slateMat);
      gm.position.set(0, h + 0.24, sz * (d / 2 - 0.12) - 0.12);
      gm.castShadow = true; g.add(gm);
      // Gable attic vent
      addBox(0, h + 1.55, sz * (d / 2 + 0.05), 1.25, 0.78, 0.12, darkWood);
    }
    // Stone chimney + crown collar + snow cap
    addBox(w * 0.26, h + 2.3, -d * 0.20, 1.25, 3.6, 1.25, slateMat);
    addBox(w * 0.26, h + 4.1, -d * 0.20, 1.52, 0.22, 1.52, darkWood);
    addBox(w * 0.26, h + 4.32, -d * 0.20, 1.58, 0.24, 1.58, snowMat);

    // Full Covered Front Porch (+Z): wooden deck, descending steps, railings, 4 columns & warm sconces!
    const pW = w * 0.86, pD = 2.6, pZ = d / 2 + pD / 2, pFront = d / 2 + pD;
    addBox(0, 0.12, pZ, pW, 0.24, pD, darkWood);
    addBox(0, 0.06, pFront + 0.36, doorW + 0.4, 0.12, 0.72, stoneMat); // front entry step
    for (const px of [-pW * 0.46, -doorW * 0.54, doorW * 0.54, pW * 0.46]) {
      addBox(px, 1.85, pFront - 0.18, 0.24, 3.25, 0.24, darkWood);
    }
    // Porch railings & balusters (left & right of open entry stairs!) + solid jumpable colliders!
    for (const side of [-1, 1].values()) {
      const rx = side * (pW * 0.23 + doorW * 0.27);
      const rw = pW * 0.46 - doorW * 0.54;
      addBox(rx, 1.05, pFront - 0.18, rw, 0.10, 0.12, darkWood);
      addBox(rx, 1.13, pFront - 0.18, rw, 0.06, 0.12, snowMat);
      for (let b = -2; b <= 2; b++) addBox(rx + b * (rw * 0.2), 0.62, pFront - 0.18, 0.07, 0.80, 0.07, darkWood);
      addBox(side * (pW * 0.46), 1.05, pZ, 0.12, 0.10, pD - 0.25, darkWood);
      // Solid porch railing colliders (jumpable over top at gy + 1.16; open stairs at center remain clear!)
      World.addCollider(x + rx, z + pFront - 0.18, rw + 0.16, 0.28, gy + 1.16);
      World.addCollider(x + side * (pW * 0.46), z + pZ, 0.28, pD, gy + 1.16);
      // Warm glowing porch lantern sconces flanking the open doorway!
      addBox(side * (doorW * 0.5 + 0.48), 2.45, d / 2 + 0.10, 0.20, 0.34, 0.20, darkWood);
      addBox(side * (doorW * 0.5 + 0.48), 2.48, d / 2 + 0.14, 0.14, 0.22, 0.14, new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    }
    // Porch fascia + thick snow overhang
    addBox(0, 3.55, pZ, pW + 0.45, 0.22, pD + 0.35, darkWood);
    addBox(0, 3.80, pZ, pW + 0.56, 0.28, pD + 0.44, snowMat);

    // Exterior Shuttered Front Windows (left & right wings) + Front Yard Planters & Stone Walkway!
    for (const side of [-1, 1].values()) {
      const wx = side * (doorW / 2 + wingW / 2);
      addBox(wx, 2.05, d / 2 + 0.05, 1.75, 1.45, 0.08, glassMat);
      addBox(wx, 2.05, d / 2 + 0.10, 0.09, 1.45, 0.06, darkWood);
      addBox(wx, 2.05, d / 2 + 0.10, 1.75, 0.09, 0.06, darkWood);
      addBox(wx, 1.28, d / 2 + 0.12, 2.05, 0.14, 0.24, darkWood);
      addBox(wx, 1.38, d / 2 + 0.15, 1.98, 0.07, 0.16, snowMat);
      addBox(wx, 2.82, d / 2 + 0.11, 2.02, 0.16, 0.20, darkWood);
      for (const sh of [-1, 1]) addBox(wx + sh * 1.12, 2.05, d / 2 + 0.08, 0.42, 1.42, 0.08, shutterMt);
      // Front yard stone planter with snow-capped pine shrub flanking porch steps
      const plX = side * 3.15, plZ = pFront + 1.15;
      addBox(plX, 0.24, plZ, 1.45, 0.48, 1.45, stoneMat);
      const bush = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.25, 7), new THREE.MeshStandardMaterial({ color: 0x1e4d3e, roughness: 0.9 }));
      bush.position.set(plX, 1.05, plZ); g.add(bush);
      const bCap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.52, 7), snowMat);
      bCap.position.set(plX, 1.46, plZ); g.add(bCap);
      World.addCollider(x + plX, z + plZ, 1.5, 1.5, 1.4);
    }
    // Stone walkway slabs leading from front steps to the street
    for (let k = 0; k < 4; k++) addBox(0, 0.03, pFront + 1.35 + k * 1.15, 1.65, 0.06, 0.78, stoneMat);

    // 2. rich cozy alpine safehouse interior
    // Additional interior materials
    const steelMat   = new THREE.MeshStandardMaterial({ color: U.C(0xbec8d4), metalness: 0.68, roughness: 0.30 });
    const chromeMat  = new THREE.MeshStandardMaterial({ color: U.C(0xe6edf5), metalness: 0.88, roughness: 0.16 });
    const ironMat    = new THREE.MeshStandardMaterial({ color: U.C(0x1f242b), metalness: 0.55, roughness: 0.52 });
    const glassDrk   = new THREE.MeshStandardMaterial({ color: U.C(0x111827), metalness: 0.45, roughness: 0.22 });
    const mirrorMat  = new THREE.MeshStandardMaterial({ color: U.C(0xd8e8f2), metalness: 0.90, roughness: 0.08 });
    const curtainMat = new THREE.MeshStandardMaterial({ color: U.C(0x28435e), roughness: 0.92 });
    const knitThrow  = new THREE.MeshStandardMaterial({ color: U.C(0xc85a32), roughness: 0.94 });
    const butcherMat = new THREE.MeshStandardMaterial({ color: U.C(0xa97447), roughness: 0.68 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: U.C(0xeae4d8), roughness: 0.55 });
    const terraMat   = new THREE.MeshStandardMaterial({ color: U.C(0xb4532a), roughness: 0.78 });
    const copperMat  = new THREE.MeshStandardMaterial({ color: U.C(0xb86f42), metalness: 0.72, roughness: 0.30 });
    const winGlow    = new THREE.MeshStandardMaterial({ color: U.C(0xbce6ff), emissive: U.C(0x7cc8f8), emissiveIntensity: 0.32, roughness: 0.22, metalness: 0.12 });

    // --- 2A. Architectural Interior Finish: Warm Cedar Wainscoting, Alpine Lodge Walls, Ceiling & Curtained Windows ---
    const lodgeWall  = new THREE.MeshStandardMaterial({ color: U.C(0x465b70), roughness: 0.90 }); // cozy moody alpine blue-slate plaster
    const wainscotMt = new THREE.MeshStandardMaterial({ color: U.C(0x885c3b), roughness: 0.78 }); // warm honey-cedar paneling
    const ceilWood   = new THREE.MeshStandardMaterial({ color: U.C(0x5a3c26), roughness: 0.82 }); // warm cedar ceiling
    const inW = w - t * 2 - 0.04;
    const inD = d - t * 2 - 0.04;
    // Interior wall cladding (lower cedar wainscoting + chair rail + upper alpine slate plaster - zero white indoor walls!)
    const addInteriorClad = (cx, cz, cw, cd, isZWall) => {
      const th = 0.04;
      addBox(cx, 0.84, cz, isZWall ? cw : th, 1.16, isZWall ? th : cd, wainscotMt);
      addBox(cx, 1.44, cz, isZWall ? cw : th + 0.03, 0.07, isZWall ? th + 0.03 : cd, darkWood);
      addBox(cx, 2.84, cz, isZWall ? cw : th, 2.74, isZWall ? th : cd, lodgeWall);
    };
    addInteriorClad(0, -d / 2 + t + 0.02, inW, 0, true);                                      // Back wall
    addInteriorClad(-w / 2 + t + 0.02, 0, 0, inD, false);                                     // Left wall
    addInteriorClad( w / 2 - t - 0.02, 0, 0, inD, false);                                     // Right wall
    addInteriorClad(-doorW / 2 - wingW / 2, d / 2 - t - 0.02, wingW, 0, true);                // Front-left wing
    addInteriorClad( doorW / 2 + wingW / 2, d / 2 - t - 0.02, wingW, 0, true);                // Front-right wing
    addBox(0, doorH + 0.20 + headerH / 2, d / 2 - t - 0.02, doorW, headerH, 0.04, lodgeWall); // Above doorway
    addBox(0, h - 0.02, 0, inW, 0.04, inD, ceilWood);                                         // Warm timber ceiling

    // Baseboard trim on back, left, right & front wall wings (stops cleanly at doorway jambs!)
    addBox(0, 0.24, -d / 2 + t + 0.04, w - t * 2, 0.20, 0.08, darkWood);
    addBox(-w / 2 + t + 0.04, 0.24, 0, 0.08, 0.20, d - t * 2, darkWood);
    addBox( w / 2 - t - 0.04, 0.24, 0, 0.08, 0.20, d - t * 2, darkWood);
    addBox(-doorW / 2 - wingW / 2, 0.24, d / 2 - t - 0.04, wingW - 0.12, 0.20, 0.08, darkWood);
    addBox( doorW / 2 + wingW / 2, 0.24, d / 2 - t - 0.04, wingW - 0.12, 0.20, 0.08, darkWood);
    // Upper crown trim rail
    addBox(0, h - 0.08, -d / 2 + t + 0.05, w - t * 2, 0.14, 0.10, darkWood);
    addBox(-w / 2 + t + 0.05, h - 0.08, 0, 0.10, 0.14, d - t * 2, darkWood);
    addBox(0, h - 0.08, d / 2 - t - 0.05, w - t * 2, 0.14, 0.10, darkWood);
    addBox( w / 2 - t - 0.05, h - 0.08, 0, 0.10, 0.14, d - t * 2, darkWood);
    // Exposed alpine timber ceiling crossbeams + corbel brackets + longitudinal purlins
    for (const bz of [-2.5, 0, 2.5]) {
      addBox(0, h - 0.15, bz, w - t * 2, 0.26, 0.28, darkWood);
      for (const sx of [-1, 1]) {
        const corbel = addBox(sx * (w / 2 - t - 0.22), h - 0.42, bz, 0.36, 0.28, 0.20, darkWood);
        corbel.rotation.z = sx * 0.42;
      }
    }
    for (const bxBeam of [-2.7, 2.7]) {
      addBox(bxBeam, h - 0.09, 0, 0.18, 0.16, d - t * 2, darkWood);
    }

    // Helper: Frosted paned interior window with oak sill, mullion crossbars & pleated curtains
    const addInteriorWindow = (sx, wz) => {
      const wx = sx * (w / 2 - t - 0.03);
      addBox(wx, 2.28, wz, 0.10, 1.66, 2.06, darkWood);                           // outer casing
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.44, 1.82), winGlow);
      pane.position.set(wx - sx * 0.03, 2.28, wz); g.add(pane);                   // frosted glass
      addBox(wx - sx * 0.05, 2.28, wz, 0.06, 1.46, 0.07, darkWood);               // vertical mullion
      addBox(wx - sx * 0.05, 2.28, wz, 0.06, 0.07, 1.84, darkWood);               // horizontal mullion
      addBox(wx - sx * 0.08, 1.40, wz, 0.24, 0.10, 2.28, oakMat);                 // protruding oak sill
      // Curtain rod + brass finials
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.48, 8).rotateX(Math.PI / 2), darkWood);
      rod.position.set(wx - sx * 0.12, 3.20, wz); g.add(rod);
      for (const fz of [-1.26, 1.26]) {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
        fin.position.set(wx - sx * 0.12, 3.20, wz + fz); g.add(fin);
      }
      // Pleated curtains on both sides of window
      for (const sideZ of [-1, 1]) {
        const cz = wz + sideZ * 0.96;
        for (const pOff of [-0.08, 0.0, 0.08]) {
          addBox(wx - sx * 0.12, 2.22, cz + pOff, 0.10, 1.90, 0.11, curtainMat);
        }
        addBox(wx - sx * 0.15, 1.98, cz, 0.12, 0.07, 0.30, brassMat); // brass tie-back
      }
    };
    addInteriorWindow(-1, -2.65); // Left wall bedroom window (right above headboard/bed!)
    addInteriorWindow( 1,  1.75); // Right wall living-room window (beside coffee table!)
    // Interior trim & oak sills for front-left & front-right windows
    for (const side of [-1, 1]) {
      const fwx = side * (doorW / 2 + wingW / 2);
      addBox(fwx, 2.05, d / 2 - t - 0.03, 1.82, 1.50, 0.08, darkWood);
      const fp = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.32, 0.05), winGlow);
      fp.position.set(fwx, 2.05, d / 2 - t - 0.05); g.add(fp);
      addBox(fwx, 2.05, d / 2 - t - 0.07, 0.07, 1.34, 0.05, darkWood);
      addBox(fwx, 2.05, d / 2 - t - 0.07, 1.64, 0.07, 0.05, darkWood);
      addBox(fwx, 1.27, d / 2 - t - 0.09, 2.02, 0.10, 0.20, oakMat);
    }

    // --- 2B. Woven Alpine Rugs (Living Area Nordic Rug + Entry Runner around Save Pad) ---
    let rugTex = null;
    const rugCv = Tex.canvas(512, 384);
    if (rugCv) {
      const rctx = rugCv.getContext('2d');
      rctx.fillStyle = '#1e3554';
      rctx.fillRect(0, 0, 512, 384);
      rctx.strokeStyle = '#d9e7f5'; rctx.lineWidth = 10; rctx.strokeRect(18, 18, 476, 348);
      rctx.strokeStyle = '#38bdf8'; rctx.lineWidth = 6;  rctx.strokeRect(36, 36, 440, 312);
      rctx.fillStyle = '#254266'; rctx.fillRect(46, 46, 420, 292);
      // Nordic diamond border pattern
      rctx.fillStyle = '#c85a32';
      for (let i = 0; i < 9; i++) {
        const dx = 64 + i * 48;
        for (const dy of [66, 318]) {
          rctx.beginPath();
          rctx.moveTo(dx, dy - 10); rctx.lineTo(dx + 12, dy);
          rctx.lineTo(dx, dy + 10); rctx.lineTo(dx - 12, dy);
          rctx.closePath(); rctx.fill();
        }
      }
      // Central alpine snowflake medallion
      rctx.save();
      rctx.translate(256, 192);
      rctx.strokeStyle = '#e2f1ff'; rctx.lineWidth = 6;
      for (let a = 0; a < 4; a++) {
        rctx.rotate(Math.PI / 4);
        rctx.beginPath(); rctx.moveTo(-68, 0); rctx.lineTo(68, 0); rctx.stroke();
      }
      rctx.fillStyle = '#38bdf8';
      rctx.beginPath(); rctx.arc(0, 0, 20, 0, Math.PI * 2); rctx.fill();
      rctx.restore();
      rugTex = Tex.make(rugCv, { repeat: false });
    }
    const livingRug = new THREE.Mesh(
      new THREE.BoxGeometry(3.45, 0.032, 2.75),
      new THREE.MeshStandardMaterial({ color: rugTex ? 0xffffff : U.C(0x1e3a5f), map: rugTex, roughness: 0.95 })
    );
    livingRug.position.set(3.45, 0.178, 1.85); livingRug.receiveShadow = true; g.add(livingRug);
    // Cozy woven runner rug centered under the save pad
    const runnerBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.028, 3.25), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.96 }));
    runnerBase.position.set(0, 0.176, -0.55); runnerBase.receiveShadow = true; g.add(runnerBase);
    const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.032, 2.95), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.95 }));
    runnerTrim.position.set(0, 0.178, -0.55); runnerTrim.receiveShadow = true; g.add(runnerTrim);
    const runnerCore = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.036, 2.70), new THREE.MeshStandardMaterial({ color: 0x26466d, roughness: 0.96 }));
    runnerCore.position.set(0, 0.180, -0.55); runnerCore.receiveShadow = true; g.add(runnerCore);

    // --- 2C. Sculpted Master Bed + Carved Posts + Quilted Duvet + Throw + Nightstand (Back-Left) ---
    const bx = -4.05, bz = -2.75;
    // Platform frame & side rails
    addBox(bx, 0.34, bz, 2.44, 0.22, 3.04, darkWood);
    // 4 turned corner bedposts with spherical brass finials
    for (const [px, pz, postH] of [
      [-1.18, -1.48, 1.56], [1.18, -1.48, 1.56],
      [-1.18,  1.48, 0.88], [1.18,  1.48, 0.88]
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, postH, 10), darkWood);
      post.position.set(bx + px, 0.16 + postH * 0.5, bz + pz); post.castShadow = true; g.add(post);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), brassMat);
      finial.position.set(bx + px, 0.16 + postH + 0.055, bz + pz); g.add(finial);
    }
    // Carved timber headboard (recessed oak panels + top cap rail) & footboard
    addBox(bx, 1.02, bz - 1.48, 2.36, 1.24, 0.12, darkWood);
    addBox(bx - 0.54, 1.04, bz - 1.41, 0.92, 0.84, 0.05, oakMat);
    addBox(bx + 0.54, 1.04, bz - 1.41, 0.92, 0.84, 0.05, oakMat);
    addBox(bx, 1.66, bz - 1.48, 2.50, 0.10, 0.18, darkWood);
    addBox(bx, 0.60, bz + 1.48, 2.36, 0.56, 0.10, darkWood);
    addBox(bx, 0.62, bz + 1.42, 2.08, 0.34, 0.05, oakMat);
    // Thick mattress
    addBox(bx, 0.57, bz, 2.26, 0.28, 2.84, creamMat);
    // Quilted alpine duvet with stitched baffle channels + folded top sheet cuff
    addBox(bx, 0.70, bz + 0.30, 2.34, 0.20, 2.12, accentMat);
    for (let q = 0; q < 4; q++) {
      const puff = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.30, 10).rotateZ(Math.PI / 2), accentMat);
      puff.scale.set(1, 0.55, 1.6);
      puff.position.set(bx, 0.79, bz - 0.44 + q * 0.46); g.add(puff);
    }
    addBox(bx, 0.78, bz - 0.72, 2.34, 0.14, 0.34, blanketMt); // turned-down frost cuff
    // Folded knitted throw blanket draped across the foot of the bed
    addBox(bx, 0.83, bz + 1.02, 2.38, 0.09, 0.68, knitThrow);
    addBox(bx - 1.20, 0.62, bz + 1.02, 0.06, 0.44, 0.66, knitThrow); // side drape left
    addBox(bx + 1.20, 0.62, bz + 1.02, 0.06, 0.44, 0.66, knitThrow); // side drape right
    // 2 plump angled sleeping pillows + 2 decorative alpine accent bolsters
    for (const px of [-0.55, 0.55]) {
      const pil = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), creamMat);
      pil.scale.set(1.06, 0.38, 0.76);
      pil.position.set(bx + px, 0.83, bz - 1.08);
      pil.rotation.x = 0.24; g.add(pil);
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10).rotateZ(Math.PI / 2), knitThrow);
      bol.position.set(bx + px, 0.82, bz - 0.82); g.add(bol);
    }
    // Nightstand + shaded warm bedside lamp + digital alarm clock
    const nx = -2.22, nz = -3.82;
    addBox(nx, 0.48, nz, 0.72, 0.56, 0.66, darkWood);
    addBox(nx, 0.78, nz, 0.78, 0.06, 0.72, oakMat);
    for (const lx of [-0.28, 0.28]) for (const lz of [-0.26, 0.26]) addBox(nx + lx, 0.19, nz + lz, 0.07, 0.16, 0.07, darkWood);
    addBox(nx, 0.60, nz + 0.34, 0.58, 0.20, 0.04, oakMat);
    addBox(nx, 0.36, nz + 0.34, 0.58, 0.20, 0.04, oakMat);
    addBox(nx, 0.60, nz + 0.37, 0.14, 0.035, 0.04, brassMat);
    addBox(nx, 0.36, nz + 0.37, 0.14, 0.035, 0.04, brassMat);
    // Shaded warm bedside lamp
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.06, 12), brassMat);
    lBase.position.set(nx - 0.12, 0.84, nz - 0.06); g.add(lBase);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.28, 10), brassMat);
    lStem.position.set(nx - 0.12, 1.00, nz - 0.06); g.add(lStem);
    const lShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 0.28, 14),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.72, roughness: 0.75 })
    );
    lShade.position.set(nx - 0.12, 1.24, nz - 0.06); g.add(lShade);
    const lFinial = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), brassMat);
    lFinial.position.set(nx - 0.12, 1.40, nz - 0.06); g.add(lFinial);
    // Digital alarm clock next to lamp
    addBox(nx + 0.19, 0.87, nz + 0.12, 0.22, 0.12, 0.12, ironMat);
    addBox(nx + 0.19, 0.87, nz + 0.185, 0.16, 0.06, 0.02, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    addBox(nx + 0.19, 0.94, nz + 0.12, 0.10, 0.02, 0.05, chromeMat); // snooze bar
    World.addCollider(x + bx, z + bz, 2.66, 3.24, gy + 1.95);
    World.addCollider(x + nx, z + nz, 0.90, 0.86, gy + 1.65);

    // --- 2D. Full Wardrobe, Open Hanging Yeti Jacket Rack & Standing Mirror (Mid-Left Wall) ---
    const wrX = -4.90, wrZ = 0.10;
    // Tall wooden armoire with crown molding, bottom drawers, recessed paneled doors & brass handles
    addBox(wrX, 1.24, wrZ, 0.78, 2.16, 1.54, darkWood);
    addBox(wrX + 0.02, 2.36, wrZ, 0.88, 0.12, 1.66, darkWood); // stepped crown cap
    for (const dz of [-0.37, 0.37]) {
      addBox(wrX + 0.40, 1.46, wrZ + dz, 0.05, 1.46, 0.66, oakMat);            // upper paneled door
      addBox(wrX + 0.43, 1.46, wrZ + dz, 0.03, 1.22, 0.48, darkWood);          // recessed inner frame
      addBox(wrX + 0.44, 1.46, wrZ + dz, 0.02, 1.12, 0.40, oakMat);            // inner panel
      addBox(wrX + 0.44, 1.36, wrZ + dz * 0.18, 0.04, 0.22, 0.035, brassMat);  // brass door handle
      addBox(wrX + 0.40, 0.44, wrZ + dz, 0.05, 0.36, 0.66, oakMat);            // bottom storage drawer
      addBox(wrX + 0.44, 0.44, wrZ + dz, 0.04, 0.04, 0.18, brassMat);          // drawer pull
    }
    // Open side clothing rack showing colorful hanging Yeti jackets & hoodies!
    const rkX = -4.94, rkZ = 1.42;
    addBox(rkX, 1.14, rkZ - 0.50, 0.58, 1.96, 0.07, darkWood); // side frame back
    addBox(rkX, 1.14, rkZ + 0.50, 0.58, 1.96, 0.07, darkWood); // side frame front
    addBox(rkX, 2.08, rkZ, 0.60, 0.07, 1.06, oakMat);          // top hat shelf
    addBox(rkX, 0.28, rkZ, 0.58, 0.07, 1.04, oakMat);          // bottom shoe shelf
    // Shoe boxes on bottom shelf
    addBox(rkX + 0.04, 0.40, rkZ - 0.22, 0.36, 0.18, 0.24, terraMat);
    addBox(rkX + 0.04, 0.40, rkZ + 0.18, 0.36, 0.18, 0.24, accentMat);
    // Horizontal brass hanging rod + 5 colorful Yeti jackets/hoodies
    const hangRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.98, 8).rotateX(Math.PI / 2), brassMat);
    hangRod.position.set(rkX + 0.04, 1.88, rkZ); g.add(hangRod);
    const jacketCols = [0x0ea5e9, 0xb91c1c, 0x15803d, 0xd97706, 0xe2e8f0];
    jacketCols.forEach((jCol, idx) => {
      const jz = rkZ - 0.36 + idx * 0.18;
      const jMat = new THREE.MeshStandardMaterial({ color: U.C(jCol), roughness: 0.88 });
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.10, 0.02), chromeMat);
      hook.position.set(rkX + 0.04, 1.84, jz); g.add(hook);
      addBox(rkX + 0.04, 1.52, jz, 0.42, 0.62, 0.11, jMat);  // hanging coat torso
      addBox(rkX + 0.04, 1.79, jz, 0.46, 0.09, 0.12, jMat);  // padded shoulders
    });
    // Framed full-length standing mirror beside the wardrobe (angled slightly toward the room)
    const mirGrp = new THREE.Group();
    mirGrp.position.set(-4.88, 0.16, 2.28);
    mirGrp.rotation.y = 0.46;
    const mirFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.76, 0.68), darkWood);
    mirFrame.position.set(0, 0.90, 0); mirFrame.rotation.z = -0.09; mirFrame.castShadow = true; mirGrp.add(mirFrame);
    const mirGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.58, 0.52), mirrorMat);
    mirGlass.position.set(0.038, 0.90, 0); mirGlass.rotation.z = -0.09; mirGrp.add(mirGlass);
    const mirLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.40, 0.08), darkWood);
    mirLeg.position.set(-0.24, 0.68, 0); mirLeg.rotation.z = 0.24; mirGrp.add(mirLeg);
    g.add(mirGrp);
    World.addCollider(x - 4.88, z + 0.98, 1.08, 3.55, gy + 2.55);

    // --- 2E. Equipped Kitchenette: Butcher-Block Counter, Sink, 2-Burner Cooktop, Espresso Maker, Pizza Box & Double-Door Stainless Fridge (Front-Left) ---
    const ksX = -4.35, ksZ = 3.85;
    // Lower paneled cabinets facing -Z (into the room)
    addBox(ksX, 0.54, ksZ, 1.98, 0.78, 0.78, darkWood);
    for (const dx of [-0.62, 0, 0.62]) {
      addBox(ksX + dx, 0.54, ksZ - 0.40, 0.54, 0.64, 0.04, oakMat);
      addBox(ksX + dx + 0.18, 0.64, ksZ - 0.43, 0.035, 0.16, 0.04, brassMat);
    }
    // Thick butcher-block oak countertop
    addBox(ksX, 0.97, ksZ, 2.08, 0.08, 0.88, butcherMat);
    // Recessed stainless sink basin + curved gooseneck chrome faucet + soap pump (right-center under window!)
    const sinkX = ksX + 0.42;
    addBox(sinkX, 1.015, ksZ - 0.02, 0.62, 0.02, 0.46, ironMat);
    addBox(sinkX, 1.022, ksZ - 0.02, 0.56, 0.015, 0.40, steelMat);
    const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.28, 8), chromeMat);
    fPost.position.set(sinkX, 1.15, ksZ + 0.26); g.add(fPost);
    const fArch = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.018, 8, 12, Math.PI), chromeMat);
    fArch.rotation.y = Math.PI / 2;
    fArch.position.set(sinkX, 1.28, ksZ + 0.16); g.add(fArch);
    const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.13, 8), ceramicMat);
    soap.position.set(sinkX + 0.34, 1.07, ksZ + 0.24); g.add(soap);
    // 2-burner ceramic cooktop with cast-iron skillet & copper pot (left-center)
    const cookX = ksX - 0.32;
    addBox(cookX, 1.02, ksZ - 0.02, 0.66, 0.025, 0.52, glassDrk);
    for (const [bxOff, bzOff] of [[-0.16, -0.10], [0.16, 0.08]]) {
      const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 14), ironMat);
      burner.position.set(cookX + bxOff, 1.038, ksZ - 0.02 + bzOff); g.add(burner);
    }
    // Cast-iron skillet on front burner
    const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.055, 14), ironMat);
    panBody.position.set(cookX + 0.16, 1.07, ksZ + 0.06); g.add(panBody);
    const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.022, 0.20), ironMat);
    panHandle.position.set(cookX + 0.16, 1.08, ksZ - 0.14); g.add(panHandle);
    // Small copper saucepan on rear burner
    const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.11, 12), copperMat);
    potBody.position.set(cookX - 0.16, 1.10, ksZ - 0.12); g.add(potBody);
    // Espresso / coffee maker on far left of counter
    const espX = ksX - 0.84;
    addBox(espX, 1.17, ksZ + 0.10, 0.28, 0.32, 0.30, ironMat);
    addBox(espX, 1.24, ksZ - 0.05, 0.24, 0.14, 0.04, chromeMat);
    addBox(espX, 1.03, ksZ - 0.06, 0.24, 0.03, 0.14, steelMat);
    const espMug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.08, 10), ceramicMat);
    espMug.position.set(espX, 1.08, ksZ - 0.06); g.add(espMug);
    // Stacked Slice & Steam pizza boxes on counter corner!
    for (let p = 0; p < 2; p++) {
      addBox(ksX + 0.78, 1.05 + p * 0.075, ksZ - 0.12, 0.44, 0.065, 0.44, creamMat);
      addBox(ksX + 0.78, 1.085 + p * 0.075, ksZ - 0.12, 0.32, 0.01, 0.10, terraMat);
    }

    // Detailed Double-Door Brushed Stainless-Steel Fridge (right beside counter!)
    const frX = -2.76, frZ = 3.85;
    addBox(frX, 1.14, frZ + 0.04, 0.94, 1.96, 0.80, steelMat);          // main brushed steel chassis
    addBox(frX, 2.14, frZ + 0.04, 0.96, 0.06, 0.82, ironMat);           // top hinge trim cap
    addBox(frX, 0.21, frZ - 0.36, 0.90, 0.10, 0.06, ironMat);           // bottom vent grille
    // Side-by-side French upper doors + lower freezer drawer
    addBox(frX - 0.23, 1.50, frZ - 0.38, 0.44, 1.18, 0.06, steelMat);   // right-hand door (facing -Z)
    addBox(frX + 0.23, 1.50, frZ - 0.38, 0.44, 1.18, 0.06, steelMat);   // left-hand door (facing -Z)
    addBox(frX, 0.56, frZ - 0.38, 0.90, 0.62, 0.06, steelMat);          // bottom freezer drawer
    addBox(frX, 1.50, frZ - 0.38, 0.025, 1.18, 0.05, darkFire);         // crisp vertical French seam
    addBox(frX, 0.89, frZ - 0.38, 0.90, 0.03, 0.05, darkFire);          // crisp horizontal freezer seam
    // Recessed vertical chrome handles + freezer drawer handle
    addBox(frX - 0.05, 1.48, frZ - 0.43, 0.035, 0.56, 0.05, chromeMat);
    addBox(frX + 0.05, 1.48, frZ - 0.43, 0.035, 0.56, 0.05, chromeMat);
    addBox(frX, 0.78, frZ - 0.43, 0.56, 0.038, 0.05, chromeMat);
    // Water / ice dispenser alcove on right upper door (+X side)
    addBox(frX + 0.24, 1.48, frZ - 0.40, 0.24, 0.36, 0.04, darkFire);
    addBox(frX + 0.24, 1.62, frZ - 0.42, 0.16, 0.035, 0.02, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    addBox(frX + 0.24, 1.40, frZ - 0.42, 0.08, 0.12, 0.02, chromeMat);
    // Tiny colorful fridge magnets & pinned notes on left upper door (-X side)
    addBox(frX - 0.24, 1.66, frZ - 0.415, 0.16, 0.18, 0.012, new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.9 })); // yellow sticky note
    addBox(frX - 0.26, 1.38, frZ - 0.415, 0.18, 0.22, 0.012, creamMat); // shopping list
    for (const [mx, my, mCol] of [[-0.24, 1.74, 0xef4444], [-0.26, 1.48, 0x38bdf8], [-0.34, 1.56, 0xf59e0b], [-0.14, 1.24, 0x22c55e]]) {
      const mag = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: mCol, roughness: 0.4 }));
      mag.position.set(frX + mx, my, frZ - 0.422); g.add(mag);
    }
    World.addCollider(x - 3.84, z + ksZ, 3.24, 1.12, gy + 2.45);

    // --- 2F. Cozy Living Area: Plush Sofa, Low Coffee Table (Cocoa & Gamepad), Media Console, Widescreen TV & Speakers ---
    // Plush 3-Seater Sofa (facing +Z directly toward the coffee table & widescreen TV!)
    const sx = 3.45, sz = 0.05;
    addBox(sx, 0.34, sz, 2.84, 0.20, 1.06, darkWood); // timber base plinth
    for (const lx of [-1.28, 1.28]) for (const lz of [-0.42, 0.42]) addBox(sx + lx, 0.20, sz + lz, 0.09, 0.16, 0.09, darkWood);
    addBox(sx, 0.72, sz - 0.46, 2.84, 0.62, 0.18, sofaMat); // solid rear backrest frame
    for (const cx2 of [-0.84, 0, 0.84]) {
      // Thick seat cushion
      addBox(sx + cx2, 0.54, sz + 0.05, 0.80, 0.22, 0.88, sofaCush);
      // Tufted reclined back cushion with subtle recessed buttons
      const backC = addBox(sx + cx2, 0.92, sz - 0.30, 0.78, 0.58, 0.24, sofaMat);
      backC.rotation.x = 0.15;
      for (const txOff of [-0.18, 0.18]) {
        const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), darkWood);
        tuft.position.set(sx + cx2 + txOff, 0.92, sz - 0.17); g.add(tuft);
      }
    }
    // Rolled armrests on both ends (side panel + cylindrical rolled bolster top!)
    for (const ax of [-1.32, 1.32]) {
      addBox(sx + ax, 0.62, sz, 0.24, 0.46, 1.06, sofaMat);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.08, 12).rotateX(Math.PI / 2), sofaCush);
      roll.position.set(sx + ax, 0.84, sz); roll.castShadow = true; g.add(roll);
    }
    // Throw pillows tucked into sofa corners
    for (const [px, col, ry] of [[-1.02, 0x38bdf8, 0.35], [1.02, 0xf59e0b, -0.35], [0.64, 0xf1efe9, -0.18]]) {
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
      tp.position.set(sx + px, 0.82, sz - 0.06); tp.rotation.set(-0.22, ry, 0.12); g.add(tp);
    }
    World.addCollider(x + sx, z + sz, 3.00, 1.24, gy + 1.65);

    // Low Timber Coffee Table (facing sofa) with hot cocoa mugs & sculpted game controller!
    const tx = 3.45, tz = 1.85;
    addBox(tx, 0.54, tz, 1.52, 0.08, 0.80, oakMat);      // thick timber tabletop
    addBox(tx, 0.32, tz, 1.34, 0.045, 0.64, darkWood);   // lower slatted shelf
    for (const lx of [-0.66, 0.66]) for (const lz of [-0.32, 0.32]) addBox(tx + lx, 0.34, tz + lz, 0.08, 0.42, 0.08, darkWood);
    // 2 Hot Cocoa Mugs with dark cocoa fill & handles
    for (const [mx, mz, mMat] of [[-0.42, -0.12, ceramicMat], [-0.22, 0.14, terraMat]]) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 10), mMat);
      mug.position.set(tx + mx, 0.64, tz + mz); g.add(mug);
      const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.012, 10), darkWood);
      cocoa.position.set(tx + mx, 0.698, tz + mz); g.add(cocoa);
    }
    // Sculpted Game Controller (center-right of coffee table)
    const gcX = tx + 0.32, gcZ = tz - 0.04;
    addBox(gcX, 0.60, gcZ, 0.22, 0.036, 0.12, ironMat);
    for (const side of [-1, 1]) {
      const grip = addBox(gcX + side * 0.095, 0.595, gcZ + 0.055, 0.06, 0.034, 0.10, ironMat);
      grip.rotation.y = side * 0.28;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 8), chromeMat);
      stick.position.set(gcX + side * 0.045, 0.625, gcZ + 0.01); g.add(stick);
    }
    // Tiny glowing controller status LED
    addBox(gcX, 0.62, gcZ - 0.04, 0.04, 0.01, 0.015, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    // Coffee-table art book
    addBox(tx + 0.44, 0.60, tz + 0.22, 0.34, 0.035, 0.24, accentMat);
    World.addCollider(x + tx, z + tz, 1.66, 0.94, gy + 1.25);

    // Media Console + Wall-Mounted Widescreen TV (Glowing Frost City Snowscape/Logo) + Twin Bookshelf Speakers (Front-Right)
    const tvX = 3.55, tvZ = 3.95;
    addBox(tvX, 0.44, tvZ, 2.58, 0.56, 0.58, darkWood); // mid-century console body
    addBox(tvX, 0.74, tvZ, 2.64, 0.05, 0.62, oakMat);   // oak top slab
    for (const dx of [-0.88, 0.88]) {
      addBox(tvX + dx, 0.44, tvZ - 0.30, 0.72, 0.44, 0.03, oakMat);
      addBox(tvX + dx * 0.70, 0.44, tvZ - 0.33, 0.03, 0.14, 0.03, brassMat);
    }
    // Center open bay with sleek game console + glowing cyan power bar
    addBox(tvX, 0.44, tvZ - 0.28, 0.76, 0.40, 0.05, darkFire);
    addBox(tvX, 0.34, tvZ - 0.08, 0.44, 0.09, 0.32, ironMat);
    addBox(tvX + 0.12, 0.35, tvZ - 0.25, 0.14, 0.016, 0.015, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    // Sleek wall-mounted widescreen TV with custom glowing Frost City snowscape/logo screen!
    let tvTex = null;
    const tvCv = Tex.canvas(512, 288);
    if (tvCv) {
      const tctx = tvCv.getContext('2d');
      const grad = tctx.createLinearGradient(0, 0, 0, 288);
      grad.addColorStop(0, '#0f1d38');
      grad.addColorStop(0.55, '#1d4e78');
      grad.addColorStop(1, '#38bdf8');
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, 512, 288);
      // Aurora ribbon
      tctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
      tctx.beginPath();
      tctx.moveTo(0, 88); tctx.quadraticCurveTo(180, 32, 340, 96); tctx.quadraticCurveTo(430, 120, 512, 54);
      tctx.lineTo(512, 92); tctx.quadraticCurveTo(420, 152, 320, 126); tctx.quadraticCurveTo(170, 68, 0, 124);
      tctx.closePath(); tctx.fill();
      // Jagged snow-capped Frost City peaks
      tctx.fillStyle = '#0c1a2e';
      tctx.beginPath();
      tctx.moveTo(0, 288); tctx.lineTo(0, 195); tctx.lineTo(95, 118); tctx.lineTo(185, 182);
      tctx.lineTo(290, 92); tctx.lineTo(395, 178); tctx.lineTo(465, 130); tctx.lineTo(512, 172); tctx.lineTo(512, 288);
      tctx.closePath(); tctx.fill();
      // Snow caps
      tctx.fillStyle = '#e0f2fe';
      tctx.beginPath(); tctx.moveTo(95, 118); tctx.lineTo(66, 144); tctx.lineTo(96, 138); tctx.lineTo(122, 148); tctx.closePath(); tctx.fill();
      tctx.beginPath(); tctx.moveTo(290, 92); tctx.lineTo(252, 128); tctx.lineTo(288, 120); tctx.lineTo(324, 132); tctx.closePath(); tctx.fill();
      // Crisp Frost City live title
      tctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      tctx.fillRect(106, 184, 300, 64);
      tctx.fillStyle = '#f8fafc';
      tctx.font = 'bold 34px Georgia, serif';
      tctx.textAlign = 'center';
      tctx.fillText('FROST CITY', 256, 224);
      tctx.fillStyle = '#38bdf8';
      tctx.font = 'bold 14px sans-serif';
      tctx.fillText('LOFI FM · ALPINE LIVE', 256, 242);
      tvTex = Tex.make(tvCv, { repeat: false });
    }
    addBox(tvX, 1.56, tvZ + 0.16, 1.98, 1.12, 0.08, ironMat); // thin matte-black TV bezel
    addBox(tvX, 1.56, tvZ + 0.24, 0.45, 0.30, 0.14, ironMat); // wall mount bracket
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 1.00),
      new THREE.MeshBasicMaterial({ map: tvTex || Tex.billboard(2), color: tvTex ? 0xffffff : 0xdbeafe })
    );
    tvScreen.rotation.y = Math.PI;
    tvScreen.position.set(tvX, 1.56, tvZ + 0.115); g.add(tvScreen);

    // Twin Bookshelf Speakers flanking the TV on the media console
    for (const spSide of [-1, 1]) {
      const spX = tvX + spSide * 1.08;
      addBox(spX, 0.98, tvZ - 0.02, 0.30, 0.42, 0.28, oakMat);
      addBox(spX, 0.98, tvZ - 0.165, 0.25, 0.36, 0.02, ironMat);
      const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12).rotateX(Math.PI / 2), slateMat);
      woofer.position.set(spX, 0.90, tvZ - 0.178); g.add(woofer);
      const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 10).rotateX(Math.PI / 2), brassMat);
      tweeter.position.set(spX, 1.08, tvZ - 0.178); g.add(tweeter);
    }
    World.addCollider(x + tvX, z + tvZ, 2.82, 0.82, gy + 2.25);

    // Retro-Modern Desk/Cordless Phone sitting flush on the TV media console beside the TV
    const phX = tvX - 0.56, phY = 0.765, phZ = tvZ - 0.12;
    const phoneGrp = new THREE.Group();
    phoneGrp.position.set(phX, phY, phZ);
    phoneGrp.rotation.y = Math.PI + 0.34;
    const phoneBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.25 });
    const phoneKeyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.2 });
    const phoneLedMat = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    const cradleBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.16), phoneBodyMat);
    cradleBase.position.set(0, 0.021, 0); cradleBase.castShadow = true; phoneGrp.add(cradleBase);
    const keypadDeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.07), phoneKeyMat);
    keypadDeck.position.set(0, 0.046, 0.032); keypadDeck.rotation.x = 0.24; phoneGrp.add(keypadDeck);
    const callLed = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), phoneLedMat);
    callLed.position.set(0.062, 0.048, 0.056); phoneGrp.add(callLed);
    // Cordless handset resting cleanly in cradle
    const handsetGrp = new THREE.Group();
    const hsBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.175), phoneBodyMat);
    hsBody.position.set(0, 0.072, -0.015); hsBody.rotation.x = -0.18; hsBody.castShadow = true; handsetGrp.add(hsBody);
    const hsScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.042), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    hsScreen.position.set(0, 0.090, -0.030); hsScreen.rotation.x = -Math.PI / 2 - 0.18; handsetGrp.add(hsScreen);
    const hsAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.065, 6), chromeMat);
    hsAnt.position.set(0.018, 0.105, -0.092); hsAnt.rotation.x = -0.2; handsetGrp.add(hsAnt);
    phoneGrp.add(handsetGrp);
    phoneGrp.userData = { baseX: phX, baseY: phY, baseZ: phZ, baseRotY: Math.PI + 0.34, ledMat: phoneLedMat, handset: handsetGrp };
    g.add(phoneGrp);
    this.housePhone = phoneGrp;

    // Glowing Pulsing Pink Prologue Mission Circle right beside the coffee table & TV
    const pmX = 1.75, pmY = 0.21, pmZ = 2.75;
    const pmGrp = new THREE.Group();
    pmGrp.position.set(pmX, pmY, pmZ);
    const pmCylGeo = new THREE.CylinderGeometry(0.95, 0.95, 2.2, 36, 1, true);
    pmCylGeo.translate(0, 1.1, 0);
    const pmPos = pmCylGeo.attributes.position;
    const pmCols = [];
    for (let i = 0; i < pmPos.count; i++) {
      const fade = Math.max(0, 1 - pmPos.getY(i) / 2.2);
      pmCols.push(fade, fade, fade);
    }
    pmCylGeo.setAttribute('color', new THREE.Float32BufferAttribute(pmCols, 3));
    const pmCylMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true
    });
    const pmCyl = new THREE.Mesh(pmCylGeo, pmCylMat);
    pmCyl.renderOrder = 4;
    pmCyl.scale.y = 0.45; // a low glow at his feet, so the room stays visible
    pmGrp.add(pmCyl);
    const pmRingMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const pmRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.04, 36), pmRingMat);
    pmRing.rotation.x = -Math.PI / 2;
    pmRing.position.y = 0.03;
    pmRing.renderOrder = 4;
    pmGrp.add(pmRing);
    const pmInnerMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      transparent: true,
      opacity: 0.60,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const pmInner = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.032, 8, 36), pmInnerMat);
    pmInner.rotation.x = Math.PI / 2;
    pmInner.position.y = 0.16;
    pmInner.renderOrder = 4;
    pmGrp.add(pmInner);
    pmGrp.userData = { cylMat: pmCylMat, ringMat: pmRingMat, innerRing: pmInner, innerMat: pmInnerMat };
    pmGrp.visible = this.prologueActive;
    g.add(pmGrp);
    this.prologueMarker = pmGrp;
    this.prologuePos = { x: x + pmX, y: gy + pmY, z: z + pmZ };
    this.prologuePhonePos = { x: x + phX, y: gy + phY, z: z + phZ };
    this.safehousePos = { x, y: gy, z };

    // Framed Frost City Vintage Travel Poster on the right wall (above sofa) + Back-Center Alpine Wall Art
    let posterTex = null;
    const pCv = Tex.canvas(256, 384);
    if (pCv) {
      const pctx = pCv.getContext('2d');
      pctx.fillStyle = '#f5efe2'; pctx.fillRect(0, 0, 256, 384);
      pctx.fillStyle = '#183654'; pctx.fillRect(16, 16, 224, 352);
      // Warm alpine sun disc
      pctx.fillStyle = '#f59e0b';
      pctx.beginPath(); pctx.arc(128, 130, 52, 0, Math.PI * 2); pctx.fill();
      // Stylized mountain peak
      pctx.fillStyle = '#e0f2fe';
      pctx.beginPath(); pctx.moveTo(16, 280); pctx.lineTo(128, 120); pctx.lineTo(240, 280); pctx.closePath(); pctx.fill();
      pctx.fillStyle = '#0f253c';
      pctx.beginPath(); pctx.moveTo(16, 290); pctx.lineTo(84, 215); pctx.lineTo(148, 290); pctx.closePath(); pctx.fill();
      pctx.fillStyle = '#f5efe2';
      pctx.font = 'bold 26px Georgia, serif'; pctx.textAlign = 'center';
      pctx.fillText('FROST CITY', 128, 326);
      pctx.fillStyle = '#38bdf8';
      pctx.font = 'bold 14px sans-serif';
      pctx.fillText('ALPINE PARADISE', 128, 348);
      posterTex = Tex.make(pCv, { repeat: false });
    }
    const posterX = w / 2 - t - 0.04;
    addBox(posterX, 2.38, -0.55, 0.08, 1.38, 0.96, darkWood);
    const posterFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.24),
      new THREE.MeshBasicMaterial({ map: posterTex || Tex.billboard(0) })
    );
    posterFace.rotation.y = -Math.PI / 2;
    posterFace.position.set(posterX - 0.045, 2.38, -0.55); g.add(posterFace);

    // Back-center wall: Framed panoramic alpine artwork + rustic wooden wall shelf with lantern & books
    const backWallZ = -d / 2 + t + 0.05;
    addBox(0, 2.52, backWallZ, 2.18, 1.28, 0.08, darkWood);
    const backArt = new THREE.Mesh(new THREE.PlaneGeometry(2.00, 1.10), new THREE.MeshBasicMaterial({ map: tvTex || Tex.billboard(0) }));
    backArt.position.set(0, 2.52, backWallZ + 0.048); g.add(backArt);
    addBox(0, 1.48, backWallZ + 0.14, 1.90, 0.09, 0.30, oakMat); // wall console shelf
    for (const bxBk of [-0.62, -0.52, -0.42]) addBox(bxBk, 1.66, backWallZ + 0.14, 0.07, 0.26, 0.18, bxBk < -0.5 ? terraMat : accentMat);
    const shelfCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 8), creamMat);
    shelfCandle.position.set(0.62, 1.63, backWallZ + 0.14); g.add(shelfCandle);

    // --- 2G. Corner Cast-Iron Wood Stove / Stone Hearth with Glowing Embers & Flue Pipe + Potted Snow-Pine (Back-Right) ---
    const stX = 4.30, stZ = -3.45;
    // Raised two-tier slate stone hearth & protective stone corner heat shields
    addBox(stX, 0.24, stZ, 2.02, 0.16, 1.94, slateMat);
    addBox(stX, 0.34, stZ, 1.86, 0.06, 1.78, stoneMat);
    addBox(stX, 1.38, -d / 2 + t + 0.09, 2.02, 2.25, 0.14, stoneMat); // back stone shield
    addBox(w / 2 - t - 0.09, 1.38, stZ, 0.14, 2.25, 1.94, stoneMat);  // right stone shield
    // Cast-iron wood stove angled 45° facing into the living area!
    const stoveGrp = new THREE.Group();
    stoveGrp.position.set(stX + 0.06, 0.36, stZ - 0.06);
    stoveGrp.rotation.y = -Math.PI * 0.25;
    // 4 curved cast-iron legs
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.30, 0.30]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.22, 8), ironMat);
      leg.position.set(lx, 0.11, lz); stoveGrp.add(leg);
    }
    // Main cast-iron firebox chamber & stepped warming top plate
    const stBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.74), ironMat);
    stBody.position.set(0, 0.64, 0); stBody.castShadow = true; stoveGrp.add(stBody);
    const stTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.84), ironMat);
    stTop.position.set(0, 1.12, 0); stoveGrp.add(stTop);
    // Copper tea kettle warming on top of the stove
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), copperMat);
    kettle.scale.set(1.0, 0.78, 1.0); kettle.position.set(-0.22, 1.26, 0.05); stoveGrp.add(kettle);
    // Recessed firebox door window with glowing orange embers & flames!
    const emberBg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.06), new THREE.MeshBasicMaterial({ color: 0xea580c }));
    emberBg.position.set(0, 0.62, 0.36); stoveGrp.add(emberBg);
    const emberCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.07), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    emberCore.position.set(0, 0.52, 0.37); stoveGrp.add(emberCore);
    // Cast-iron door grate bars & brass latch handle
    for (const gx of [-0.14, 0, 0.14]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 0.04), ironMat);
      bar.position.set(gx, 0.62, 0.40); stoveGrp.add(bar);
    }
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.06), brassMat);
    latch.position.set(0.34, 0.62, 0.40); stoveGrp.add(latch);
    g.add(stoveGrp);
    // Vertical cast-iron flue pipe rising cleanly into the ceiling + ceiling collar ring
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h - 1.46, 12), ironMat);
    flue.position.set(stX + 0.06, 1.48 + (h - 1.46) * 0.5, stZ - 0.06); flue.castShadow = true; g.add(flue);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 14), ironMat);
    collar.position.set(stX + 0.06, h - 0.04, stZ - 0.06); g.add(collar);
    // Stacked firewood logs resting on the hearth beside the stove
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 3 - row; k++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.48, 8).rotateX(Math.PI / 2), oakMat);
        log.position.set(stX - 0.72 + k * 0.14 + row * 0.07, 0.44 + row * 0.12, stZ - 0.45);
        g.add(log);
      }
    }
    World.addCollider(x + stX, z + stZ, 2.18, 2.08, gy + 3.1);

    // Potted Indoor Snow-Pine in a Glazed Ceramic Planter (beside the hearth)
    const pineX = 2.45, pineZ = -3.95;
    const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.22, 0.48, 14), ceramicMat);
    potBase.position.set(pineX, 0.40, pineZ); potBase.castShadow = true; g.add(potBase);
    const potBand = new THREE.Mesh(new THREE.CylinderGeometry(0.308, 0.295, 0.10, 14), terraMat);
    potBand.position.set(pineX, 0.52, pineZ); g.add(potBand);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 12), darkWood);
    soil.position.set(pineX, 0.63, pineZ); g.add(soil);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.32, 8), darkWood);
    trunk.position.set(pineX, 0.76, pineZ); g.add(trunk);
    const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x1b4d3e, roughness: 0.88 });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x24634f, roughness: 0.86 });
    for (const [py, pr, ph, pMat] of [[1.05, 0.46, 0.72, pineMat1], [1.44, 0.36, 0.62, pineMat2], [1.78, 0.24, 0.48, pineMat2]]) {
      const tier = new THREE.Mesh(new THREE.ConeGeometry(pr, ph, 8), pMat);
      tier.position.set(pineX, py, pineZ); tier.castShadow = true; g.add(tier);
      const frostTip = new THREE.Mesh(new THREE.ConeGeometry(pr * 0.48, ph * 0.32, 8), snowMat);
      frostTip.position.set(pineX, py + ph * 0.35, pineZ); g.add(frostTip);
    }
    World.addCollider(x + pineX, z + pineZ, 0.88, 0.88, gy + 2.25);
    World.addCollider(x, z + backWallZ + 0.16, 2.00, 0.42, gy + 1.95);

    // --- 2H. Warm Overhead Alpine Pendant Chandelier, Recessed Warm Glow & Save Pad ---
    const chanY = h - 0.86, chanZ = 0.20;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 14), ironMat);
    canopy.position.set(0, h - 0.04, chanZ); g.add(canopy);
    const dropRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.82, 8), ironMat);
    dropRod.position.set(0, h - 0.45, chanZ); g.add(dropRod);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.032, 8, 24).rotateX(Math.PI / 2), ironMat);
    wheel.position.set(0, chanY, chanZ); g.add(wheel);
    const globeMat = new THREE.MeshStandardMaterial({ color: 0xfff7dc, emissive: 0xfbbf24, emissiveIntensity: 0.9, roughness: 0.35 });
    for (let a = 0; a < 4; a++) {
      const ang = a * (Math.PI / 2) + Math.PI / 4;
      const gx = Math.cos(ang) * 0.58, gz = Math.sin(ang) * 0.58;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.025), brassMat);
      spoke.rotation.y = -ang;
      spoke.position.set(gx * 0.5, chanY, chanZ + gz * 0.5); g.add(spoke);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.06, 10), brassMat);
      cup.position.set(gx, chanY + 0.04, chanZ + gz); g.add(cup);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), globeMat);
      globe.position.set(gx, chanY + 0.16, chanZ + gz); g.add(globe);
    }
    const homeLight = new THREE.PointLight(0xffcf88, 2.0, 17);
    homeLight.position.set(0, chanY - 0.15, chanZ); g.add(homeLight);
    const fireLight = new THREE.PointLight(0xff8c3a, 1.35, 8.5);
    fireLight.position.set(stX - 0.60, 0.95, stZ + 0.60); g.add(fireLight);
    const savePad = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.90, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    savePad.rotation.x = -Math.PI / 2; savePad.position.set(0, 0.21, -0.55); g.add(savePad);

    // 4 thin outer wall colliders ONLY - leaves the 3.0m front doorway 100% OPEN so player walks in & out freely!
    World.addCollider(x - w / 2 + t / 2, z, t + 0.15, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.15, d, h);
    World.addCollider(x, z - d / 2 + t / 2, w, t + 0.15, h);
    World.addCollider(x - doorW / 2 - wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + doorW / 2 + wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    // Register exact indoor floor & porch heights so Yeti feet NEVER sink into the hardwood/rug!
    if (World.addFloor) {
      World.addFloor(x, z, w - t, d - t, gy + 0.20);
      World.addFloor(x, z + pZ, pW, pD, gy + 0.24);
    }

    this.souvenirs = Dressing.house(g, w, d, h, t);
    this.makeEntranceBeacon(g, 0, 0.24, d / 2 + 1.0, '#4ade80');
    this.group.add(g);
    this.list.push({
      id: 'safehouse', kind: 'home', name: "Lofi's House (Save & Rest)",
      x, z, radius: 5.4, onFootOnly: true, blipColor: '#4ade80',
    });
  },

  buildATM(x, z, idx) {
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.7), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 }));
    body.position.y = 0.925; body.castShadow = true; g.add(body);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    screen.position.set(0, 1.32, 0.36); g.add(screen);
    this.group.add(g);
    World.addCollider(x, z, 1.0, 0.8, 1.9);
    this.list.push({
      id: 'atm_' + idx, kind: 'atm', name: 'FrostBank ATM',
      x, z, radius: 2.6, onFootOnly: true, blipColor: '#a855f7', cooldown: 0,
    });
  },

  // 4. YETI ARMS - Full Armory with armored barred display windows, steel canopy, stepped parapet, gun racks & live Gunsmith!
  buildGunStore(x, z) {
    const w = 12.6, d = 9.8, h = 4.3, t = 0.44, doorW = 3.2, doorH = 3.0;
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const wallMat  = new THREE.MeshStandardMaterial({ color: U.C(0x3a434d), roughness: 0.86 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: U.C(0x283038), roughness: 0.90 });
    const woodMat  = new THREE.MeshStandardMaterial({ color: U.C(0x3e2a1d), roughness: 0.84 });
    const steelMt  = new THREE.MeshStandardMaterial({ color: U.C(0x1f2937), metalness: 0.65, roughness: 0.38 });
    const crimson  = new THREE.MeshStandardMaterial({ color: U.C(0x8c2323), roughness: 0.78 });
    const snowMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const oliveMt  = new THREE.MeshStandardMaterial({ color: U.C(0x4b5d3b), roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: U.C(0x6c8ca4), roughness: 0.25, metalness: 0.35, transparent: true, opacity: 0.58 });
    const brassMat = new THREE.MeshStandardMaterial({ color: U.C(0xd4a359), metalness: 0.65, roughness: 0.35 });
    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };

    // Floor + Walls + Corner Pilasters + Armored Stepped Parapet Roof
    addBox(0, 0.08, 0, w, 0.16, d, new THREE.MeshStandardMaterial({ color: U.C(0x2d3238), roughness: 0.88 }));
    addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox( w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox(0, h / 2, -d / 2 + t / 2, w, h, t, wallMat);
    const wingW = (w - doorW) / 2;
    addBox(-doorW / 2 - wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox( doorW / 2 + wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox(0, doorH + 0.2 + (h - doorH - 0.2) / 2, d / 2 - t / 2, doorW, h - doorH - 0.2, t, wallMat);
    addBox(-doorW / 2 + 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, steelMt);
    addBox( doorW / 2 - 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, steelMt);
    addBox(0, doorH + 0.1, d / 2 - t / 2, doorW + 0.26, 0.2, t + 0.14, steelMt);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(sx * (w / 2 + 0.08), h / 2, sz * (d / 2 + 0.08), 0.48, h, 0.48, stoneMat);
    }
    // Armored Front Display Windows with steel security bars, stone knee wall, snow sills & sconces!
    for (const side of [-1, 1].values()) {
      const wx = side * (doorW / 2 + wingW / 2);
      addBox(wx, 0.56, d / 2 + 0.05, wingW - 0.2, 1.12, 0.12, stoneMat);
      Dressing.shopWindow(g, 'winGuns', wx, 2.08, d / 2 + 0.075, wingW - 1.1, 1.68);
      addBox(wx, 1.18, d / 2 + 0.09, wingW - 0.85, 0.14, 0.24, steelMt);
      addBox(wx, 1.28, d / 2 + 0.12, wingW - 0.90, 0.07, 0.16, snowMat);
      addBox(wx, 2.96, d / 2 + 0.09, wingW - 0.85, 0.16, 0.22, steelMt);
      // Vertical security window bars
      for (let b = -2; b <= 2; b++) addBox(wx + b * 0.62, 2.08, d / 2 + 0.09, 0.05, 1.66, 0.05, steelMt);
      // Flanking warm entry sconces
      addBox(side * (doorW / 2 + 0.42), 2.55, d / 2 + 0.10, 0.18, 0.34, 0.18, steelMt);
      addBox(side * (doorW / 2 + 0.42), 2.58, d / 2 + 0.14, 0.12, 0.20, 0.12, new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    }
    // Projecting Steel Entry Canopy + Crimson Trim Band + Stepped Parapet Roof + HVAC!
    addBox(0, 3.45, d / 2 + 0.95, w - 0.4, 0.24, 1.85, steelMt);
    addBox(0, 3.68, d / 2 + 0.95, w - 0.3, 0.20, 1.92, snowMat);
    addBox(0, h + 0.14, 0, w + 0.65, 0.28, d + 0.65, steelMt);
    addBox(0, h + 0.52, 0, w + 0.42, 0.56, d + 0.42, crimson);
    addBox(0, h + 0.96, 0, w + 0.68, 0.32, d + 0.68, snowMat);
    addBox(-w * 0.24, h + 1.48, -d * 0.15, 2.2, 0.88, 1.6, stoneMat);
    addBox(-w * 0.24, h + 1.98, -d * 0.15, 2.3, 0.16, 1.7, snowMat);
    const sign = this.makeSign("COLD STEEL", '#261b17', '#f0d7b8', 6.2, 1.15, 'gun', 0xf87171);
    sign.position.set(0, h + 0.72, d / 2 + 0.36); g.add(sign);

    // Interior: Pegboard gun wall displaying properly scaled, finished 3D .glb weapons on mounting hooks!
    addBox(0, 2.25, -d / 2 + 0.56, 8.6, 2.35, 0.12, woodMat);
    if (typeof MixamoAnim !== 'undefined' && MixamoAnim.loadMeshGLB && typeof fetch !== 'undefined') {
      const rackSpecs = [
        { url: 'assets/models/gear/glacier_rifle.glb',  x: -2.4, y: 2.75, z: -d / 2 + 0.74, s: 0.52, col: 0x3b4754, met: 0.72, rgh: 0.34 },
        { url: 'assets/models/gear/ice_shotgun.glb',    x:  0.0, y: 2.75, z: -d / 2 + 0.74, s: 0.52, col: 0x6b472b, met: 0.45, rgh: 0.45 },
        { url: 'assets/models/gear/frost_sniper.glb',   x:  2.4, y: 2.75, z: -d / 2 + 0.74, s: 0.44, col: 0x4b5842, met: 0.62, rgh: 0.38 },
        { url: 'assets/models/gear/frost_smg.glb',      x: -2.1, y: 1.88, z: -d / 2 + 0.74, s: 0.52, col: 0x2f3a47, met: 0.78, rgh: 0.30 },
        { url: 'assets/models/gear/frost_pistol.glb',   x:  0.0, y: 1.88, z: -d / 2 + 0.74, s: 0.58, col: 0x9aa8b8, met: 0.85, rgh: 0.24 },
        { url: 'assets/models/gear/polar_revolver.glb', x:  2.1, y: 1.88, z: -d / 2 + 0.74, s: 0.58, col: 0xc2a878, met: 0.78, rgh: 0.28 },
      ];
      for (const rs of rackSpecs) {
        // Twin steel pegboard mounting hooks behind each weapon
        addBox(rs.x - 0.32, rs.y - 0.08, -d / 2 + 0.66, 0.05, 0.05, 0.16, brassMat);
        addBox(rs.x + 0.32, rs.y - 0.08, -d / 2 + 0.66, 0.05, 0.05, 0.16, brassMat);
        MixamoAnim.loadMeshGLB(rs.url).then((m) => {
          if (!m) return;
          m.scale.setScalar(rs.s);
          m.position.set(rs.x, rs.y, rs.z);
          m.traverse(o => {
            if (o.isMesh) {
              o.castShadow = true;
              const baseCol = o.material && o.material.color ? o.material.color.clone() : new THREE.Color(rs.col);
              // Blend rich gunmetal / walnut / brushed-chrome finish so weapons never look raw or muddy black!
              baseCol.lerp(new THREE.Color(rs.col), 0.72);
              o.material = new THREE.MeshStandardMaterial({ color: baseCol, metalness: rs.met, roughness: rs.rgh });
            }
          });
          g.add(m);
        }).catch(() => {});
      }
    }
    const cntZ = -1.35;
    addBox(0, 0.52, cntZ, 8.2, 0.88, 1.05, woodMat);
    addBox(0, 1.08, cntZ, 8.2, 0.28, 1.02, glassMat);
    addBox(0, 1.24, cntZ, 8.35, 0.06, 1.12, steelMt);
    for (let k = 0; k < 3; k++) addBox(-4.6, 0.45 + k * 0.62, 1.2 - k * 0.2, 1.15, 0.58, 0.78, oliveMt);
    addBox(4.5, 0.75, 1.0, 0.75, 1.3, 0.55, steelMt);
    addBox(4.5, 1.55, 1.0, 0.62, 0.72, 0.32, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 }));
    for (const lx of [-2.8, 2.8]) {
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 10, 1, true), brassMat);
      sh.position.set(lx, h - 0.55, 0.2); g.add(sh);
    }
    const lamp = new THREE.PointLight(0xffe0b2, 1.7, 15); lamp.position.set(0, h - 0.6, 0); g.add(lamp);

    // Live Gunsmith Yeti behind the counter!
    const gunsmith = this.spawnShopYeti(g, 0, -2.65, 0, 201, { fur: 0x25385c, outfit: 'varsity', shirt: 0x334155, bodyType: 'classic' }, 'server');
    const gunCase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.42), steelMt);
    gunCase.position.set(0, 1.34, cntZ - 0.35);
    gunCase.visible = false;
    g.add(gunCase);

    World.addCollider(x - w / 2 + t / 2, z, t + 0.15, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.15, d, h);
    World.addCollider(x, z - d / 2 + t / 2, w, t + 0.15, h);
    World.addCollider(x - doorW / 2 - wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + doorW / 2 + wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x, z + cntZ, 8.4, 1.2, 1.4);
    if (World.addFloor) World.addFloor(x, z, w - t, d - t, gy + 0.19);
    this.makeEntranceBeacon(g, 0, 0.18, d / 2 + 0.65, '#ef4444');
    this.group.add(g);
    this.list.push({ id: 'guns', kind: 'guns', name: 'Cold Steel (Weapons)', x, z, radius: 5.5, onFootOnly: true, blipColor: '#ef4444', attendant: gunsmith, serveBox: gunCase, cntZ });
  },

  // 5. YETI THREADS - Full Nordic Boutique with striped teal awning, panoramic display windows, gable snow roof & live Stylist!
  buildClothingStore(x, z) {
    const w = 12.6, d = 9.8, h = 4.3, t = 0.44, doorW = 3.4, doorH = 3.0;
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const wallMat  = new THREE.MeshStandardMaterial({ color: U.C(0xe6edf4), roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: U.C(0x526273), roughness: 0.88 });
    const woodMat  = new THREE.MeshStandardMaterial({ color: U.C(0x4a3425), roughness: 0.82 });
    const tealMat  = new THREE.MeshStandardMaterial({ color: U.C(0x0f766e), roughness: 0.78 });
    const creamMat = new THREE.MeshStandardMaterial({ color: U.C(0xf4efe4), roughness: 0.88 });
    const snowMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const chrome   = new THREE.MeshStandardMaterial({ color: U.C(0xdbe4ee), metalness: 0.8, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: U.C(0x8ec5e8), roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.52 });
    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };

    // Floor + Walls + Corner Pilasters
    addBox(0, 0.08, 0, w, 0.16, d, new THREE.MeshStandardMaterial({ color: U.C(0x8c6747), roughness: 0.78 }));
    addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox( w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox(0, h / 2, -d / 2 + t / 2, w, h, t, wallMat);
    const wingW = (w - doorW) / 2;
    addBox(-doorW / 2 - wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox( doorW / 2 + wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox(0, doorH + 0.2 + (h - doorH - 0.2) / 2, d / 2 - t / 2, doorW, h - doorH - 0.2, t, wallMat);
    addBox(-doorW / 2 + 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, woodMat);
    addBox( doorW / 2 - 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, woodMat);
    addBox(0, doorH + 0.1, d / 2 - t / 2, doorW + 0.26, 0.2, t + 0.14, woodMat);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(sx * (w / 2 + 0.07), h / 2, sz * (d / 2 + 0.07), 0.42, h, 0.42, woodMat);
    }
    // Panoramic Boutique Display Windows with stone kickplate, timber sills & window fashion displays!
    for (const side of [-1, 1].values()) {
      const wx = side * (doorW / 2 + wingW / 2);
      addBox(wx, 0.52, d / 2 + 0.05, wingW - 0.2, 1.04, 0.12, stoneMat);
      Dressing.shopWindow(g, 'winClothes', wx, 2.04, d / 2 + 0.075, wingW - 0.9, 1.82);
      addBox(wx, 1.08, d / 2 + 0.09, wingW - 0.7, 0.12, 0.24, woodMat);
      addBox(wx, 1.17, d / 2 + 0.13, wingW - 0.74, 0.06, 0.16, snowMat);
      addBox(wx, 2.98, d / 2 + 0.09, wingW - 0.7, 0.14, 0.22, woodMat);
    }
    // Teal & Cream Sloped Striped Boutique Awning + Snow Drift!
    const awnW = w - 0.4, stripes = 9, sw = awnW / stripes;
    for (let i = 0; i < stripes; i++) {
      const ax = -awnW / 2 + (i + 0.5) * sw;
      const col = i % 2 === 0 ? tealMat : creamMat;
      const sl = addBox(ax, h - 0.85, d / 2 + 0.95, sw - 0.01, 0.16, 1.92, col);
      sl.rotation.x = 0.28;
      addBox(ax, h - 1.24, d / 2 + 1.86, sw - 0.01, 0.26, 0.08, col);
    }
    const awnSnow = addBox(0, h - 0.72, d / 2 + 0.88, awnW + 0.12, 0.12, 1.78, snowMat);
    awnSnow.rotation.x = 0.28;

    // Pitched Nordic Gable Snow Roof + Carved Wooden Signboard
    addBox(0, h + 0.12, 0, w + 0.7, 0.24, d + 0.7, woodMat);
    const roofH = 2.6, hw = w / 2 + 0.75, hd = d / 2 + 0.75;
    const slopeLen = Math.hypot(hw, roofH), slopeAng = Math.atan2(roofH, hw);
    for (const side of [-1, 1].values()) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.26, hd * 2), snowMat);
      slab.position.set(side * hw * 0.5, h + 0.24 + roofH * 0.5 - 0.12, 0);
      slab.rotation.z = -side * slopeAng;
      slab.castShadow = true; g.add(slab);
    }
    const gShape = new THREE.Shape();
    gShape.moveTo(-w / 2, 0); gShape.lineTo(w / 2, 0); gShape.lineTo(0, roofH); gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.24, bevelEnabled: false });
    for (const sz of [-1, 1]) {
      const gm = new THREE.Mesh(gGeo, tealMat);
      gm.position.set(0, h + 0.24, sz * (d / 2 - 0.12) - 0.12); g.add(gm);
    }
    const sign = this.makeSign("DRIP LAB", '#1b3836', '#f2e8d4', 5.4, 1.15, null, 0xc084fc);
    sign.position.set(0, h + 0.92, d / 2 + 0.36); g.add(sign);

    // Interior: 3 Full-Size Sculpted 3D Yeti Outfit Mannequins on Raised Pedestals + Sculpted Hanging Hoodies on Hangers!
    const rackCols = [0x0284c7, 0xdc2626, 0x16a34a, 0x9333ea, 0xea580c, 0xf472b6];
    const addHangerGarment = (rx, gz2, colHex) => {
      const m = new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.82 });
      // Wire hanger hook + angled shoulder yoke + sculpted torso + twin hanging sleeves!
      addBox(rx, 1.48, gz2, 0.04, 0.16, 0.04, chrome);
      addBox(rx, 1.38, gz2, 0.48, 0.06, 0.14, chrome);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.62, 10), m);
      torso.scale.set(1.15, 1, 0.55); torso.position.set(rx, 1.04, gz2); g.add(torso);
      for (const sx of [-0.26, 0.26]) {
        const slv = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.52, 8), m);
        slv.position.set(rx + sx, 1.06, gz2); slv.rotation.z = sx > 0 ? 0.16 : -0.16; g.add(slv);
      }
    };
    for (const side of [-1, 1].values()) {
      const rx = side * 4.55;
      addBox(rx, 1.56, 0.6, 0.06, 0.06, 4.4, chrome);
      addBox(rx, 0.85, -1.5, 0.08, 1.5, 0.08, chrome);
      addBox(rx, 0.85,  2.7, 0.08, 1.5, 0.08, chrome);
      for (let i = 0; i < 5; i++) addHangerGarment(rx, -1.0 + i * 0.82, rackCols[(i + (side > 0 ? 3 : 0)) % 6]);
      World.addCollider(x + rx, z + 0.6, 0.90, 4.5, 1.6);
    }
    // 2 Full-Size 3D Yeti Fashion Mannequins on circular wooden display pedestals in front windows!
    const pedSpots = [
      { px: -3.2, pz: 3.1, preset: 'hoodie', seed: 301 },
      { px:  3.2, pz: 3.1, preset: 'ninja',  seed: 302 },
    ];
    for (const ps of pedSpots) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.34, 16), woodMat);
      ped.position.set(ps.px, 0.34, ps.pz); ped.castShadow = true; g.add(ped);
      const look = (typeof YETI_PRESETS !== 'undefined' && YETI_PRESETS[ps.preset]) ? YETI_PRESETS[ps.preset] : null;
      const man = this.spawnShopYeti(g, ps.px, ps.pz, 0, ps.seed, look, 'mannequin');
      if (man && man.rig.mesh) man.rig.mesh.position.y = 0.52;
      World.addCollider(x + ps.px, z + ps.pz, 1.65, 1.65, 2.2);
    }

    const cntZ = -2.1;
    addBox(0, 0.55, cntZ, 5.6, 0.95, 0.95, woodMat);
    addBox(0, 1.06, cntZ, 5.8, 0.08, 1.05, wallMat);
    const lamp = new THREE.PointLight(0xfff1d6, 1.7, 15); lamp.position.set(0, h - 0.6, 0); g.add(lamp);

    // Live Stylist Yeti behind the checkout counter!
    const stylist = this.spawnShopYeti(g, 0, -3.25, 0, 303, { fur: 0xe87aa8, outfit: 'skirt', female: true, bodyType: 'female' }, 'server');

    World.addCollider(x - w / 2 + t / 2, z, t + 0.15, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.15, d, h);
    World.addCollider(x, z - d / 2 + t / 2, w, t + 0.15, h);
    World.addCollider(x - doorW / 2 - wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + doorW / 2 + wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x, z + cntZ, 5.8, 1.15, 1.3);
    if (World.addFloor) World.addFloor(x, z, w - t, d - t, gy + 0.19);
    this.makeEntranceBeacon(g, 0, 0.18, d / 2 + 0.65, '#a855f7');
    this.group.add(g);
    this.list.push({ id: 'clothes', kind: 'clothes', name: 'Drip Lab (Outfits)', x, z, radius: 5.5, onFootOnly: true, blipColor: '#a855f7', attendant: stylist });
  },

  buildCarDealer(x, z) {
    const gy = World.groundAt(x, z + 9);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const sign = this.makeSign('SNOWLINE MOTORS', '#0d1622', '#e6f1f9', 9.4, 1.2, null, 0x7dd3fc);
    sign.position.set(0, 6.2, 2.5); g.add(sign);
    const mat = (c, more) => new THREE.MeshStandardMaterial(Object.assign({ color: U.C(c), roughness: 0.5 }, more));
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.12, 40), mat(0x1b222b)); plate.position.set(0, 0.18, -2.6); plate.receiveShadow = true; g.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.34, 0.035, 6, 48).rotateX(Math.PI / 2), Env.night(mat(0x7dd3fc, { emissive: U.C(0x7dd3fc) }), 1.6, 0.6)); rim.position.set(0, 0.24, -2.6); g.add(rim);
    const lamp = new THREE.PointLight(0xe8f4ff, 1.5, 20); lamp.position.set(0, 4.3, -1.4); g.add(lamp);
    const dealer = this.spawnShopYeti(g, 4.7, -5.6, -0.5, 733, { fur: 0x8a7f95, outfit: 'polo', shirt: 0x1b2a3c, bodyType: 'classic' }, 'dealer');
    // Two more cars along the walls
    for (const [type, color, cx, yaw] of [['muscle', 0x46505c, -7.0, 0.25], ['suv', 0x14532d, 7.2, -0.25]]) {
      const car = new Vehicle(Game.scene, x + cx, z - 1.9, yaw, color, type);
      Game.scene.remove(car.mesh);
      car.mesh.position.set(cx, 0.14, -1.9);
      g.add(car.mesh);
      World.addCollider(x + cx, z - 1.9, 2.6, 4.8, 1.4);
    }
    World.addCollider(x, z - 2.6, 3.6, 3.6, 1.4);
    this.makeEntranceBeacon(g, 0, 0.24, 3.6, '#7dd3fc');
    this.group.add(g);
    this.list.push({ id: 'cars', kind: 'cars', name: 'Snowline Motors (Cars)', x, z: z + 2.6, radius: 5.2, onFootOnly: true, blipColor: '#7dd3fc', attendant: dealer, floorY: gy + 0.12, floorZ: z - 2.6 });
  },

  buildLofiGarage(x, z) {
    const gy = World.groundAt(x, z + 6);
    const g = new THREE.Group();
    const sign = this.makeSign("LOFI'S GARAGE", '#0d1622', '#e6f1f9', 5, 0.8, null, 0x7dd3fc);
    sign.position.set(x, gy + 4.55, z - 0.8); g.add(sign);
    Garage.addDoors(g, x, z, gy);
    this.group.add(g);
    this.list.push({ id: 'garage', kind: 'garage', name: "Lofi's Garage", x, z, radius: 0, quiet: true, blipColor: '#7dd3fc' });
  },

  // 6. YETI FUEL - Full Drive-Through Gas Station with 4 Explosive Pumps, Bollards, Price Totem & Storefront Kiosk!
  buildGasStation(x, z, id = 'fuel') {
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const canopyMat = new THREE.MeshStandardMaterial({ color: U.C(0xb91c1c), roughness: 0.72 });
    const stripeWht = new THREE.MeshStandardMaterial({ color: U.C(0xf1f5f9), roughness: 0.75 });
    const steelMat  = new THREE.MeshStandardMaterial({ color: U.C(0x334155), metalness: 0.55, roughness: 0.45 });
    const snowMat   = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const concMat   = new THREE.MeshStandardMaterial({ color: U.C(0x64748b), roughness: 0.90 });
    const pumpRed   = new THREE.MeshStandardMaterial({ color: U.C(0xdc2626), roughness: 0.45 });
    const pumpWht   = new THREE.MeshStandardMaterial({ color: U.C(0xeef2f6), roughness: 0.55 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: U.C(0xeab308), roughness: 0.55 });
    const hoseMat   = new THREE.MeshStandardMaterial({ color: U.C(0x111827), roughness: 0.85 });
    const glassMat  = new THREE.MeshStandardMaterial({ color: U.C(0x7db3d8), roughness: 0.25, metalness: 0.35 });
    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };

    // High drive-through forecourt canopy + white racing fascia stripe + snow top
    addBox(0, 4.9, 1.4, 15.6, 0.76, 9.4, canopyMat);
    addBox(0, 4.72, 1.4, 15.72, 0.18, 9.52, stripeWht);
    addBox(0, 5.40, 1.4, 15.8, 0.28, 9.6, snowMat);
    const sign = this.makeSign("GAS STATION", '#3d1919', '#f5e8d0', 6.4, 1.1, null, 0xfb923c);
    sign.position.set(0, 4.95, 6.24); g.add(sign);
    // 4 Canopy steel pillars + Concrete islands + Yellow safety bollards + 4 Detailed Explosive Fuel Pumps!
    for (const px of [-4.6, 4.6]) {
      addBox(px, 0.14, 1.4, 1.5, 0.28, 6.8, concMat);
      for (const pz of [-1.45, 4.25]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.92, 8), yellowMat);
        bol.position.set(px, 0.62, pz); bol.castShadow = true; g.add(bol);
      }
      for (const pz of [-0.6, 3.4]) {
        addBox(px, 2.45, pz, 0.46, 4.9, 0.46, steelMat);
        World.addCollider(x + px, z + pz, 0.68, 0.68, 4.9);
      }
      for (const pz of [0.55, 2.25]) {
        const pGrp = new THREE.Group();
        pGrp.position.set(px, 0.28, pz);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.65, 0.60), pumpRed); body.position.y = 0.82; body.castShadow = true;
        const cap  = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.28, 0.64), pumpWht); cap.position.y = 1.68;
        const scr  = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.62), new THREE.MeshStandardMaterial({ color: 0x0f172a })); scr.position.y = 1.24;
        const led  = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.64), new THREE.MeshBasicMaterial({ color: 0x4ade80 })); led.position.y = 1.28;
        // Black fuel hose looping on the side of each pump!
        const hose = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 12, Math.PI * 1.15), hoseMat);
        hose.position.set(0.46, 0.95, 0); hose.rotation.z = -Math.PI * 0.55;
        pGrp.add(body, cap, scr, led, hose);
        g.add(pGrp);
        this.fuelPumps.push({ mesh: pGrp, x: x + px, y: gy + 0.8, z: z + pz, alive: true, respawn: 0 });
      }
    }
    // Roadside Fuel Price Totem Sign (right corner)
    addBox(8.2, 2.6, 4.8, 0.34, 5.2, 0.34, steelMat);
    const totem = this.makeSign("FULL TANK $80 · TUNE-UP FREE", '#1e293b', '#fde68a', 2.8, 1.4);
    totem.position.set(8.2, 4.2, 5.02); g.add(totem);
    World.addCollider(x + 8.2, z + 4.8, 0.6, 0.6, 5.2);

    // Detailed Mini-Mart Convenience Kiosk behind the forecourt (-Z) with glass windows & door!
    addBox(0, 1.85, -5.8, 9.6, 3.7, 4.2, pumpWht);
    addBox(0, 0.45, -3.65, 9.7, 0.9, 0.12, concMat);
    addBox(0, 1.45, -3.64, 1.8, 2.6, 0.12, steelMat);
    addBox(0, 1.45, -3.60, 1.45, 2.35, 0.06, glassMat);
    for (const sx of [-2.9, 2.9]) {
      addBox(sx, 2.05, -3.64, 2.8, 1.65, 0.08, glassMat);
      addBox(sx, 1.18, -3.60, 2.95, 0.12, 0.18, steelMat);
    }
    addBox(0, 3.85, -5.8, 10.0, 0.48, 4.6, canopyMat);
    addBox(0, 4.22, -5.8, 10.2, 0.26, 4.8, snowMat);
    World.addCollider(x, z - 5.8, 9.8, 4.4, 4.2);
    const fLight = new THREE.PointLight(0xfff4d6, 1.6, 18); fLight.position.set(0, 4.4, 1.4); g.add(fLight);

    // Live Gas Station Attendant Yeti standing by the fuel pumps with a real 3D Fuel Nozzle + Dynamic Fuel Hose!
    const fuelGuy = this.spawnShopYeti(g, -3.55, 1.4, Math.PI / 2, 401, { fur: 0xd97b28, outfit: 'polo', shirt: 0xb91c1c, bodyType: 'slim' }, 'fuel_attendant');
    const nozzleGrp = new THREE.Group();
    const nGrip  = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), steelMat); nGrip.position.set(0, -0.04, 0.04); nGrip.rotation.x = 0.25;
    const nBody  = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.22), pumpRed);  nBody.position.set(0, 0.04, 0.14);
    const nSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
    nSpout.position.set(0, 0.03, 0.34); nSpout.rotation.x = 0.18;
    nozzleGrp.add(nGrip, nBody, nSpout);
    nozzleGrp.visible = false;
    // Dynamic 5-segment curved sagging rubber fuel hose connecting pump to attendant's nozzle hand!
    const dynHose = new THREE.Group();
    dynHose.visible = false;
    const hoseSegs = [];
    for (let segIdx = 0; segIdx < 5; segIdx++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.0, 7), hoseMat);
      dynHose.add(seg);
      hoseSegs.push(seg);
    }
    g.add(dynHose);
    if (fuelGuy && fuelGuy.rig.b && fuelGuy.rig.b.wristR) {
      nozzleGrp.position.set(0, -0.06, 0.08);
      fuelGuy.rig.b.wristR.add(nozzleGrp);
      fuelGuy.nozzle = nozzleGrp;
      fuelGuy.dynHose = dynHose;
      fuelGuy.hoseSegs = hoseSegs;
      fuelGuy.pumpAnchor = new THREE.Vector3(-4.14, 1.15, 1.85);
      fuelGuy.stationX = x;
      fuelGuy.stationZ = z;
    }

    this.group.add(g);
    this.list.push({ id, kind: 'fuel', name: 'Gas Station', x, z: z + 1.4, radius: 6.5, carOnly: true, blipColor: '#f97316', attendant: fuelGuy });
  },

  // 7. ALPINE SPA - Enterable Beautician & Fur-Color Salon with styling chairs, mirrors, dye bottles & live Stylist!
  buildSpa(x, z) {
    const w = 12.2, d = 9.6, h = 4.3, t = 0.44, doorW = 3.4, doorH = 3.0;
    const gy = World.groundAt(x, z);
    const g = new THREE.Group(); g.position.set(x, gy, z);
    const wallMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf2e9e4), roughness: 0.85 });
    const roseMat  = new THREE.MeshStandardMaterial({ color: U.C(0xbe5a76), roughness: 0.78 });
    const woodMat  = new THREE.MeshStandardMaterial({ color: U.C(0x5c4033), roughness: 0.82 });
    const creamMat = new THREE.MeshStandardMaterial({ color: U.C(0xfaf5f0), roughness: 0.90 });
    const snowMat  = new THREE.MeshStandardMaterial({ color: U.C(0xf2f8fd), roughness: 0.90 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: U.C(0x64748b), roughness: 0.88 });
    const mirrorMt = new THREE.MeshStandardMaterial({ color: U.C(0xc8e4f8), metalness: 0.85, roughness: 0.12 });
    const glassMat = new THREE.MeshStandardMaterial({ color: U.C(0x9bd2f0), roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.52 });
    const addBox = (bx, by, bz, bw, bh, bd, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      m.position.set(bx, by, bz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };

    // Warm spa hardwood floor + walls + rose/cream striped awning + pitched snow roof
    addBox(0, 0.08, 0, w, 0.16, d, new THREE.MeshStandardMaterial({ color: U.C(0x9c7a5c), roughness: 0.78 }));
    addBox(-w / 2 + t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox( w / 2 - t / 2, h / 2, 0, t, h, d - t * 2, wallMat);
    addBox(0, h / 2, -d / 2 + t / 2, w, h, t, wallMat);
    const wingW = (w - doorW) / 2;
    addBox(-doorW / 2 - wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox( doorW / 2 + wingW / 2, h / 2, d / 2 - t / 2, wingW, h, t, wallMat);
    addBox(0, doorH + 0.2 + (h - doorH - 0.2) / 2, d / 2 - t / 2, doorW, h - doorH - 0.2, t, wallMat);
    addBox(-doorW / 2 + 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, woodMat);
    addBox( doorW / 2 - 0.09, doorH / 2, d / 2 - t / 2, 0.18, doorH, t + 0.1, woodMat);
    addBox(0, doorH + 0.1, d / 2 - t / 2, doorW + 0.26, 0.2, t + 0.14, woodMat);
    for (const side of [-1, 1].values()) {
      const wx = side * (doorW / 2 + wingW / 2);
      addBox(wx, 0.52, d / 2 + 0.05, wingW - 0.2, 1.04, 0.12, stoneMat);
      Dressing.shopWindow(g, 'winSpa', wx, 2.04, d / 2 + 0.075, wingW - 0.9, 1.82);
      addBox(wx, 1.08, d / 2 + 0.09, wingW - 0.7, 0.12, 0.24, woodMat);
      addBox(wx, 2.98, d / 2 + 0.09, wingW - 0.7, 0.14, 0.22, woodMat);
    }
    const awnW = w - 0.4, stripes = 9, sw = awnW / stripes;
    for (let i = 0; i < stripes; i++) {
      const ax = -awnW / 2 + (i + 0.5) * sw;
      const col = i % 2 === 0 ? roseMat : creamMat;
      const sl = addBox(ax, h - 0.85, d / 2 + 0.92, sw - 0.01, 0.16, 1.86, col); sl.rotation.x = 0.28;
      addBox(ax, h - 1.24, d / 2 + 1.82, sw - 0.01, 0.26, 0.08, col);
    }
    const awnSnow = addBox(0, h - 0.72, d / 2 + 0.86, awnW + 0.12, 0.12, 1.72, snowMat); awnSnow.rotation.x = 0.28;
    addBox(0, h + 0.14, 0, w + 0.7, 0.28, d + 0.7, woodMat);
    addBox(0, h + 0.48, 0, w + 0.5, 0.46, d + 0.5, roseMat);
    addBox(0, h + 0.86, 0, w + 0.74, 0.30, d + 0.74, snowMat);
    const sign = this.makeSign("ALPINE SPA · SALON", '#472230', '#f7ebe4', 6.2, 1.15, null, 0xf472b6);
    sign.position.set(0, h + 0.68, d / 2 + 0.36); g.add(sign);

    // Interior: Sculpted Hydraulic Salon Chairs, Shampoo Wash Basin, Rolled Spa Towels & Pump Bottles!
    const chromeMt = new THREE.MeshStandardMaterial({ color: U.C(0xdbe4ee), metalness: 0.85, roughness: 0.18 });
    const leatherM = new THREE.MeshStandardMaterial({ color: U.C(0x9d3b59), roughness: 0.48 });
    const dyeCols  = [0xf6f9fc, 0x1d9b77, 0xd97b28, 0x9368de, 0x3b82d6, 0xe87aa8];
    for (const side of [-1, 1].values()) {
      const sx = side * 4.45;
      // Framed salon mirror with warm vanity bulbs along top + floating oak vanity console
      addBox(sx + side * 1.0, 2.08, 0.6, 0.10, 1.65, 2.4, woodMat);
      addBox(sx + side * 0.93, 2.08, 0.6, 0.05, 1.45, 2.2, mirrorMt);
      for (let b = -2; b <= 2; b++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
        bulb.position.set(sx + side * 0.90, 2.94, 0.6 + b * 0.48); g.add(bulb);
      }
      addBox(sx + side * 0.68, 0.98, 0.6, 0.56, 0.10, 2.5, woodMat);
      // Sculpted fur-dye pump bottles (rounded bottle + tapered neck + pump spout) + rolled white spa towels!
      for (let i = 0; i < 4; i++) {
        const bz2 = -0.35 + i * 0.44;
        const bMat = new THREE.MeshStandardMaterial({ color: dyeCols[(i + (side > 0 ? 2 : 0)) % 6], roughness: 0.35 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.20, 10), bMat); body.position.set(sx + side * 0.68, 1.13, bz2); g.add(body);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.06, 8), chromeMt); neck.position.set(sx + side * 0.68, 1.26, bz2); g.add(neck);
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.02), chromeMt); pump.position.set(sx + side * 0.65, 1.29, bz2); g.add(pump);
      }
      for (let tw = 0; tw < 3; tw++) {
        const towel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10).rotateZ(Math.PI / 2), creamMat);
        towel.position.set(sx + side * 0.68, 1.10 + (tw === 2 ? 0.13 : 0), 1.42 + (tw === 1 ? 0.17 : tw === 2 ? 0.08 : 0)); g.add(towel);
      }
      // Sculpted Hydraulic Barber / Salon Chair (chrome disc base, piston, curved seat, armrests, reclining backrest, headrest & footrest!)
      const cx2 = sx - side * 0.30, cz2 = 0.6;
      const cDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.07, 16), chromeMt); cDisc.position.set(cx2, 0.20, cz2); g.add(cDisc);
      const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.44, 12), chromeMt); cStem.position.set(cx2, 0.44, cz2); g.add(cStem);
      const cSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.16, 14), leatherM); cSeat.scale.set(1.05, 1, 1.0); cSeat.position.set(cx2, 0.68, cz2); g.add(cSeat);
      const cBack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.68, 14), leatherM); cBack.scale.set(0.38, 1, 1.05); cBack.position.set(cx2 - side * 0.34, 1.05, cz2); cBack.rotation.z = side * 0.16; g.add(cBack);
      const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leatherM); cHead.scale.set(0.65, 0.8, 1.35); cHead.position.set(cx2 - side * 0.40, 1.50, cz2); g.add(cHead);
      for (const az of [-0.36, 0.36]) {
        addBox(cx2 - side * 0.04, 0.86, cz2 + az, 0.62, 0.06, 0.08, chromeMt);
        addBox(cx2 - side * 0.04, 0.91, cz2 + az, 0.52, 0.06, 0.10, leatherM);
      }
      addBox(cx2 + side * 0.46, 0.42, cz2, 0.16, 0.04, 0.48, chromeMt); // chrome footrest bar
      World.addCollider(x + sx, z + 0.6, 1.45, 2.6, 1.5);
    }
    // Ceramic Shampoo Wash Basin & Chrome Gooseneck Faucet in back-left corner
    const wbX = -3.8, wbZ = -3.2;
    addBox(wbX, 0.54, wbZ, 0.82, 0.78, 0.72, woodMat);
    const basin = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), creamMat);
    basin.position.set(wbX, 1.12, wbZ); g.add(basin);
    const faucet = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 12, Math.PI), chromeMt);
    faucet.position.set(wbX, 1.16, wbZ - 0.24); faucet.rotation.y = Math.PI / 2; g.add(faucet);
    World.addCollider(x + wbX, z + wbZ, 0.95, 0.95, 1.3);
    const cntZ = -2.1;
    addBox(0, 0.55, cntZ, 5.2, 0.95, 0.95, woodMat);
    addBox(0, 1.06, cntZ, 5.4, 0.08, 1.05, creamMat);
    const lamp = new THREE.PointLight(0xffe8e0, 1.7, 15); lamp.position.set(0, h - 0.6, 0); g.add(lamp);

    // Live Beautician / Spa Stylist Yeti behind the reception counter!
    const beautician = this.spawnShopYeti(g, 0, -3.25, 0, 501, { fur: 0x9368de, outfit: 'polo', shirt: 0xf472b6, female: true, bodyType: 'female' }, 'server');

    World.addCollider(x - w / 2 + t / 2, z, t + 0.15, d, h);
    World.addCollider(x + w / 2 - t / 2, z, t + 0.15, d, h);
    World.addCollider(x, z - d / 2 + t / 2, w, t + 0.15, h);
    World.addCollider(x - doorW / 2 - wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x + doorW / 2 + wingW / 2, z + d / 2 - t / 2, wingW, t + 0.15, h);
    World.addCollider(x, z + cntZ, 5.4, 1.15, 1.3);
    if (World.addFloor) World.addFloor(x, z, w - t, d - t, gy + 0.19);
    this.makeEntranceBeacon(g, 0, 0.18, d / 2 + 0.65, '#ec4899');
    this.group.add(g);
    this.list.push({ id: 'spa', kind: 'spa', name: 'Alpine Spa (Fur & Body Colors)', x, z, radius: 5.5, onFootOnly: true, blipColor: '#ec4899', attendant: beautician });
  },

  nearest(game) {
    const p = game.focusPos();
    let best = null, bd = Infinity;
    for (const s of this.list) {
      if (s.quiet || (s.carOnly && !game.driving)) continue;
      if (s.onFootOnly && game.driving) continue;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < s.radius && d < bd) { best = s; bd = d; }
    }
    return best;
  },

  // What a plate of pizza and ramen does
  serveMeal(game) {
    const wasFull = game.hp >= 95;
    game.hp = 100;
    game.player.stamina = 1;
    this.warmBuff = 35;
    if (typeof SideGigs !== 'undefined') SideGigs.complete('slice_steam', game);
    // Overeating -> Getting Fat (works with ALL body types & outfits!)
    this.mealsEaten = (this.mealsEaten || 0) + (wasFull ? 1 : 0.5);
    if (this.mealsEaten >= 2) {
      const curFat = game.player.look.fat || 0;
      const nextFat = Math.min(1.0, curFat + 0.34);
      if (nextFat > curFat + 0.01) {
        game.player.setLook(Object.assign({}, game.player.look, { fat: nextFat }));
        Sound.sting && Sound.sting('pickup');
        game.hud.notify(nextFat >= 0.95 ? 'Max Chunky Yeti! Sprint around to burn it off!' : 'Overate! You gained weight — sprint to burn it off!');
        return;
      }
    }
    Sound.sting && Sound.sting('pickup');
    game.hud.notify('Server handed over Hot Pizza & Ramen! Full HP + Stamina!');
  },

  interact(game) {
    if (typeof Cutscene !== 'undefined' && Cutscene.active) return true;
    const s = this.nearest(game);
    if (!s) return false;
    if (s.kind === 'spray') {
      if (this.sprayBusy > 0) return true;
      const cost = 200;
      if (game.cash < cost && Police.wanted === 0 && game.currentCar.health > 95) {
        game.hud.notify('Need $200 for Frost Customs respray'); return true;
      }
      if (game.cash >= cost) game.cash -= cost;
      const car = game.currentCar;
      const color = U.pick(CAR_COLORS);
      ShopScenes.play(game, 'spray', { shop: s, car, color, apply: () => {
        car.speed = 0; car.vlat = 0;
        car.health = 100; car.burnTimer = 0; car.destroyed = false;
        car.updateDamageVisuals();
        if (car.paint) car.paint.color.copy(U.C(color));
        car.color = color;
        if (car === game.heroCar) game.heroCarColor = color;
        if (typeof Garage !== 'undefined') {
          const entry = Garage.cars.find((c) => c.veh === car);
          if (entry) entry.color = color;
        }
        const hadHeat = Police.wanted > 0;
        if (hadHeat) Police.clear(false);
        Sound.sting && Sound.sting('pickup');
        game.hud.notify(hadHeat ? 'RESPRAYED! Frost Patrol lost your ride!' : 'Car repaired & resprayed at Frost Customs!');
      } });
      return true;
    }
    if (s.kind === 'food') {
      const cost = 25;
      if (game.cash < cost) { game.hud.notify('Need $25 for Hot Pizza & Ramen'); return true; }
      game.cash -= cost;
      if (s.attendant) s.attendant.actionT = 2.4;
      if (s.serveBox) { s.serveBox.visible = true; s.serveBoxT = 2.4; }
      ShopScenes.play(game, 'eat', { apply: () => this.serveMeal(game) });
      return true;
    }
    if (s.kind === 'home') {
      this.openHomeMenu(game);
      return true;
    }
    if (s.kind === 'atm') {
      if (s.cooldown > 0) { game.hud.notify('ATM empty — try again later'); return true; }
      s.cooldown = 75;
      ShopScenes.play(game, 'atm', { shop: s, apply: () => {
        const loot = 300 + Math.floor(Math.random() * 450);
        game.cash += loot;
        Police.add(1);
        game.scarePeds(game.player.pos, 18, 4);
        Sound.sting('cash');
        game.hud.notify(`ATM HACKED! +$${loot} · Frost Patrol alerted!`);
        if (typeof SideGigs !== 'undefined') SideGigs.complete('atm_run', game);
      } });
      return true;
    }
    if (s.kind === 'guns') {
      this.openGunStoreMenu(game, s);
      return true;
    }
    if (s.kind === 'clothes') {
      if (s.attendant) s.attendant.actionT = 1.8;
      this.openClothesPicker(game);
      return true;
    }
    if (s.kind === 'fuel') {
      const car = game.currentCar;
      if (!car) return true;
      const [cost, level] = Fuel.quote(car, game.cash);
      if (!cost) { game.hud.notify('Tank is already full'); return true; }
      if (game.cash < cost) { game.hud.notify(`Need $${cost} to fill up`); return true; }
      game.cash -= cost;
      car.speed = 0; car.vlat = 0;
      ShopScenes.play(game, 'fuel', { car, shop: s, apply: () => {
        Fuel.fill(car, level);
        car.nitro = 1.0;
        car.health = Math.min(100, (car.health || 100) + 35);
        car.updateDamageVisuals();
        Sound.sting && Sound.sting('pickup');
        game.hud.notify(level >= 1 ? 'Tank full, nitro full, engine tuned' : `Tank at ${Math.round(level * 100)}%. That was all your cash.`);
        if (typeof SideGigs !== 'undefined') SideGigs.complete('fuel_stop', game);
      } });
      return true;
    }
    if (s.kind === 'drift') { DriftNight.start(game); return true; }
    if (s.kind === 'pitch') { Penalty.begin(game); return true; }
    if (s.kind === 'water') { LofiWater.open(game); return true; }
    if (s.kind === 'cars') {
      Garage.openShowroom(game);
      if (typeof SideGigs !== 'undefined') SideGigs.complete('dealership', game);
      return true;
    }
    if (s.kind === 'spa') {
      if (s.attendant) s.attendant.actionT = 1.8;
      this.openSpaPicker(game);
      return true;
    }
    return false;
  },

  update(dt, game) {
    if (this.warmBuff > 0) {
      this.warmBuff -= dt;
      if (game.player) game.player.stamina = 1;
    }
    if (this.eatTimer > 0) this.eatTimer -= dt;
    for (const s of this.list) {
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
      if (s.shutter) {
        const targetY = (this.sprayBusy > 0 && this.activeSpray === s) ? s.shutterYClosed : s.shutterYOpen;
        s.shutter.position.y += (targetY - s.shutter.position.y) * U.damp(8, dt);
      }
    }
    LofiWater.update(dt, game);
    for (const s of this.souvenirs || []) s.o.visible = Missions.index >= s.index;
    if (this.sprayBusy > 0) this.sprayBusy = Math.max(0, this.sprayBusy - dt);
    if (this.fuelBusy > 0) this.fuelBusy = Math.max(0, this.fuelBusy - dt);
    if (this.beacons && this.beacons.length) {
      const bt = game.elapsed || 0;
      for (const b of this.beacons) {
        const pulse = 0.8 + Math.sin(bt * 3.2 + b.phase) * 0.2;
        b.mesh.getWorldPosition(this._bp || (this._bp = new THREE.Vector3()));
        const near = _glowFade(game.camera, this._bp.x, this._bp.z, 1.15);
        b.mat.opacity = 0.22 * pulse * near;
        b.ringMat.opacity = 0.52 * pulse * (0.35 + 0.65 * near);
        b.mesh.rotation.y = bt * 0.7 + b.phase;
      }
    }
    // Pulse glowing pink prologue circle & vibrate ringing desk phone inside Lofi's House
    if (this.prologueActive) {
      const pt = game.elapsed || 0;
      if (this.prologueMarker && this.prologueMarker.visible) {
        const ud = this.prologueMarker.userData;
        const pulse = 0.78 + Math.sin(pt * 4.2) * 0.22;
        const rise = (pt * 0.55) % 1;
        this.prologueMarker.rotation.y = pt * 1.1;
        if (ud.cylMat) ud.cylMat.opacity = 0.26 * pulse * _glowFade(game.camera, this.prologuePos.x, this.prologuePos.z, 0.95);
        if (ud.ringMat) ud.ringMat.opacity = 0.72 * pulse;
        if (ud.innerRing && ud.innerMat) {
          ud.innerRing.position.y = 0.08 + rise * 0.75;
          ud.innerMat.opacity = Math.sin(rise * Math.PI) * 0.65;
        }
      }
      if (this.housePhone && this.housePhone.userData) {
        const ud = this.housePhone.userData;
        // Rhythmic ring-ring burst every 3.8s (matching phone ring cadence)
        const cycle = pt % 3.8;
        const ringing = (cycle < 0.45) || (cycle > 0.65 && cycle < 1.10);
        if (ringing) {
          this.housePhone.position.x = ud.baseX + Math.sin(pt * 72) * 0.008;
          this.housePhone.position.z = ud.baseZ + Math.cos(pt * 64) * 0.006;
          this.housePhone.rotation.z = Math.sin(pt * 85) * 0.05;
        } else {
          this.housePhone.position.set(ud.baseX, ud.baseY, ud.baseZ);
          this.housePhone.rotation.set(0, ud.baseRotY, 0);
        }
        if (ud.ledMat) {
          ud.ledMat.color.setHex(Math.sin(pt * 12) > 0 ? 0xf472b6 : 0xffffff);
        }
      }
    }
    // Slide serving boxes (pizza box / weapon case) across shop counters during transactions!
    for (const s of this.list) {
      if (s.serveBox && s.serveBoxT > 0) {
        s.serveBoxT = Math.max(0, s.serveBoxT - dt);
        const prog = 1 - s.serveBoxT / 2.2;
        s.serveBox.position.z = (s.cntZ || -1.5) - 0.35 + Math.min(1, prog * 1.8) * 0.72;
        if (s.serveBoxT <= 0) s.serveBox.visible = false;
      }
    }
    // Explosive Gas Station Fuel Pumps (ramming at speed detonates them in a chain-reaction!)
    if (this.fuelPumps && this.fuelPumps.length) {
      const cars = game.cars.concat(Police.cars);
      for (const fp of this.fuelPumps) {
        if (!fp.alive) {
          fp.respawn -= dt;
          if (fp.respawn <= 0) { fp.alive = true; fp.mesh.visible = true; }
          continue;
        }
        for (const car of cars) {
          if (Math.abs(car.speed) > 6.5 && U.dist2(car.pos.x, car.pos.z, fp.x, fp.z) < 4.8) {
            fp.alive = false; fp.mesh.visible = false; fp.respawn = 60;
            game.onExplosion(new THREE.Vector3(fp.x, fp.y + 0.5, fp.z));
            if (typeof FrostProps !== 'undefined') FrostProps.dispatch(game, 'Massive explosion at the Gas Station!');
            break;
          }
        }
      }
    }
    // Animate live Chef, Attendants, Fuel Worker, Mannequins & Seated Eating Customer Yetis!
    if (this.dinerNpcs && this.dinerNpcs.length) {
      const t = game.elapsed || 0;
      for (const n of this.dinerNpcs) {
        if (!n.rig || !n.rig.animate) continue;
        if (n.hold) continue; // acting in a story scene
        if (n.role === 'mannequin') {
          n.rig.animate(dt, { speed: 0, t: 0.4 }); // crisp posed store mannequin!
          continue;
        }
        if (n.actionT > 0) n.actionT = Math.max(0, n.actionT - dt);
        const isSitting = n.role === 'eater';
        n.rig.animate(dt, { speed: 0, sit: isSitting, t: t + n.phase });
        if (n.role === 'chef' && n.rig.b && n.rig.b.shoulderR) {
          n.rig.b.shoulderR.rotation.x = -0.65 + Math.sin(t * 2.4 + n.phase) * 0.25;
          n.rig.b.elbowR.rotation.x = -0.95 + Math.sin(t * 3.1) * 0.2;
        } else if (n.role === 'server' && n.rig.b && n.rig.b.shoulderR) {
          if (n.actionT > 0) {
            // Smooth 2-phase counter handover: reach back for item, then turn forward & slide across counter!
            const phase = 1 - Math.min(1, n.actionT / 2.4);
            if (phase < 0.35) {
              n.rig.mesh.rotation.y = U.lerp(n.rig.mesh.rotation.y, 0.55, U.damp(10, dt));
              n.rig.b.shoulderR.rotation.x = -0.95;
              n.rig.b.elbowR.rotation.x = -0.65;
            } else {
              n.rig.mesh.rotation.y = U.lerp(n.rig.mesh.rotation.y, 0, U.damp(10, dt));
              n.rig.b.shoulderR.rotation.x = -1.20;
              n.rig.b.shoulderL.rotation.x = -1.15;
              n.rig.b.elbowR.rotation.x = -0.30;
              n.rig.b.elbowL.rotation.x = -0.30;
              n.rig.b.spine.rotation.x = 0.14;
            }
          } else {
            n.rig.mesh.rotation.y = U.lerp(n.rig.mesh.rotation.y, n.baseYaw || 0, U.damp(6, dt));
            n.rig.b.shoulderR.rotation.x = -0.35 + Math.sin(t * 1.8 + n.phase) * 0.15;
            n.rig.b.elbowR.rotation.x = -0.65;
          }
        } else if (n.role === 'fuel_attendant' && n.rig.b && n.rig.b.shoulderR) {
          const active = n.actionT > 0;
          const tx = active && n.targetX !== undefined ? n.targetX : n.baseX;
          const tz = active && n.targetZ !== undefined ? n.targetZ : n.baseZ;
          const dx = tx - n.rig.mesh.position.x, dz = tz - n.rig.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          const walking = dist > 0.12;
          if (walking) {
            const step = Math.min(dist, dt * 2.4);
            n.rig.mesh.position.x += (dx / dist) * step;
            n.rig.mesh.position.z += (dz / dist) * step;
            const walkYaw = Math.atan2(dx, dz);
            n.rig.mesh.rotation.y += U.wrap(walkYaw - n.rig.mesh.rotation.y) * U.damp(10, dt);
            n.rig.animate(dt, { speed: 2.3, t: t + n.phase });
          } else if (active) {
            // Turn cleanly toward car side & pump fuel with curved sagging hose!
            n.rig.mesh.rotation.y += U.wrap(Math.PI / 2 - n.rig.mesh.rotation.y) * U.damp(10, dt);
            n.rig.b.shoulderR.rotation.x = -1.18 + Math.sin(t * 6) * 0.05;
            n.rig.b.elbowR.rotation.x = -0.32;
            n.rig.b.spine.rotation.x = 0.08;
          } else {
            n.rig.mesh.rotation.y += U.wrap(n.baseYaw - n.rig.mesh.rotation.y) * U.damp(6, dt);
            if (n.nozzle) n.nozzle.visible = false;
            if (n.dynHose) n.dynHose.visible = false;
          }
          // Update 5-segment sagging curved rubber fuel hose from pump to attendant's nozzle hand!
          if (active && n.dynHose && n.hoseSegs && n.pumpAnchor) {
            const p0 = n.pumpAnchor;
            const p2 = new THREE.Vector3(n.rig.mesh.position.x + 0.42, 1.18, n.rig.mesh.position.z + 0.16);
            const p1 = p0.clone().lerp(p2, 0.5); p1.y -= 0.48; // realistic gravity sag in rubber hose!
            const up = new THREE.Vector3(0, 1, 0);
            for (let i = 0; i < n.hoseSegs.length; i++) {
              const t0 = i / n.hoseSegs.length, t1 = (i + 1) / n.hoseSegs.length;
              const q = (u) => {
                const a = 1 - u;
                return new THREE.Vector3(
                  a * a * p0.x + 2 * a * u * p1.x + u * u * p2.x,
                  a * a * p0.y + 2 * a * u * p1.y + u * u * p2.y,
                  a * a * p0.z + 2 * a * u * p1.z + u * u * p2.z
                );
              };
              const a = q(t0), b = q(t1), diff = b.clone().sub(a);
              const len = Math.max(0.05, diff.length());
              const seg = n.hoseSegs[i];
              seg.position.copy(a).addScaledVector(diff, 0.5);
              seg.scale.set(1, len + 0.03, 1);
              seg.quaternion.setFromUnitVectors(up, diff.normalize());
            }
          }
        } else if (n.role === 'crowd') {
          DriftNight.pose(n, t);
        } else if (n.role === 'eater' && n.rig.b && n.rig.b.shoulderR) {
          // Seated at diner booth lifting pizza slice to mouth & chewing!
          n.rig.b.shoulderR.rotation.x = -1.05 + Math.sin(t * 2.2 + n.phase) * 0.35;
          n.rig.b.elbowR.rotation.x = -1.45 + Math.sin(t * 2.2 + n.phase) * 0.25;
        }
      }
    }
  },

  // Left-side shop menu
  menuState: null,
  _menuGame: null,
  get menuOpen() { return !!this.menuState || LofiWater.isOpen; },

  closeMenu() {
    if (LofiWater.isOpen) LofiWater.close();
    this.menuState = null;
    this._menuGame = null;
    const el = document.getElementById('shop-menu');
    if (el) el.remove();
  },

  renderMenu() {
    const st = this.menuState;
    if (!st || typeof document === 'undefined') return;
    let el = document.getElementById('shop-menu');
    if (!el) {
      el = document.createElement('div');
      el.id = 'shop-menu';
      el.style.pointerEvents = 'auto';
      el.style.touchAction = 'manipulation';
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
      el.addEventListener('click', (e) => e.stopPropagation());
      document.body.appendChild(el);
    }
    const items = st.tabs[st.tab].items;
    if (st.onShow) st.onShow(items[st.idx]);
    const accent = st.accent || '#e2f4ff';
    const isTouch = typeof TouchControls !== 'undefined' && !!TouchControls.enabled;
    const tabBar = st.tabs.length > 1
      ? `<div class="fc-shop-tabs">${st.tabs.map((tb, i) => `<button type="button" class="fc-shop-tab${i === st.tab ? ' is-active' : ''}" data-tab="${i}" style="background:none;border:none;color:inherit;font:inherit;cursor:pointer;touch-action:manipulation;">${tb.name}</button>`).join('')}</div>`
      : '';
    const rows = items.map((it, i) => {
      const sel = i === st.idx;
      const swatch = it.hex !== undefined
        ? `<span class="fc-shop-swatch" style="background:#${it.hex.toString(16).padStart(6, '0')}"></span>`
        : '';
      const rightHtml = it.right
        ? `<span class="fc-shop-price${it.rightOwned ? ' is-owned' : ''}">${it.right}</span>`
        : '';
      return `<div class="fc-shop-row${sel ? ' is-selected' : ''}" data-idx="${i}" role="button" tabindex="0" style="cursor:pointer;touch-action:manipulation;"><span class="fc-shop-label">${swatch}${it.label}</span>${rightHtml}</div>`;
    }).join('');
    const hintText = isTouch ? 'Tap tab to switch · Tap item to buy/equip' : st.hint;
    el.innerHTML =
      `<div class="fc-shop-head" style="border-bottom-color:${accent};display:flex;align-items:center;justify-content:space-between;gap:10px;">` +
        `<span>${st.title}</span>` +
        `<button type="button" class="fc-shop-close" aria-label="Close menu" style="padding:4px 9px;border:1px solid rgba(226,244,255,0.45);border-radius:6px;background:rgba(15,23,42,0.88);color:#e2f4ff;font:700 11px/1 'Chakra Petch',sans-serif;letter-spacing:0.06em;cursor:pointer;touch-action:manipulation;flex-shrink:0;">× CLOSE</button>` +
      `</div>` +
      tabBar +
      `<div class="fc-shop-list">${rows}</div>` +
      `<div class="fc-shop-foot">${hintText}</div>`;

    const closeBtn = el.querySelector('.fc-shop-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof Sound !== 'undefined' && Sound.ui) Sound.ui();
        this.closeMenu();
      });
    }

    el.querySelectorAll('.fc-shop-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.menuState) return;
        const nextTab = Number(tabBtn.dataset.tab);
        if (!Number.isNaN(nextTab) && nextTab !== this.menuState.tab && nextTab >= 0 && nextTab < this.menuState.tabs.length) {
          this.menuState.tab = nextTab;
          this.menuState.idx = 0;
          if (typeof Sound !== 'undefined' && Sound.ui) Sound.ui();
          this.renderMenu();
        }
      });
    });

    el.querySelectorAll('.fc-shop-row').forEach((rowEl) => {
      rowEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.menuState) return;
        const rowIdx = Number(rowEl.dataset.idx);
        const activeItems = this.menuState.tabs[this.menuState.tab].items;
        if (Number.isNaN(rowIdx) || !activeItems[rowIdx]) return;
        this.menuState.idx = rowIdx;
        const chosen = activeItems[rowIdx];
        const game = this._menuGame;
        if (this.menuState.onSelect && game) {
          this.menuState.onSelect(chosen, this.menuState.tab, game);
        }
        // Re-render to reflect newly selected row if menu stayed open
        if (this.menuState) this.renderMenu();
      });
    });
  },

  handleKey(e, game) {
    if (LofiWater.isOpen) return LofiWater.key(e);
    if (!this.menuState) return false;
    const st = this.menuState;
    const code = e.code;
    const items = st.tabs[st.tab].items;
    if (code === 'ArrowUp' || code === 'KeyW') {
      st.idx = (st.idx - 1 + items.length) % items.length;
      Sound.ui && Sound.ui();
      this.renderMenu();
      return true;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      st.idx = (st.idx + 1) % items.length;
      Sound.ui && Sound.ui();
      this.renderMenu();
      return true;
    }
    if ((code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') && st.tabs.length > 1) {
      st.tab = (st.tab + 1) % st.tabs.length;
      st.idx = 0;
      Sound.ui && Sound.ui();
      this.renderMenu();
      return true;
    }
    if (code === 'Enter' || code === 'Space') {
      const it = items[st.idx];
      st.onSelect(it, st.tab, game);
      return true;
    }
    if (code === 'KeyE' && st.onSave) {
      st.onSave(items[st.idx], game);
      return true;
    }
    if (code === 'Backspace' || Controls.is('interact', code) || code === 'Escape') {
      this.closeMenu();
      return true;
    }
    return true;
  },

  getOwnedWardrobe() {
    try {
      const list = JSON.parse(localStorage.getItem('gya_wardrobe') || '["jersey"]');
      return Array.isArray(list) && list.length ? list : ['jersey'];
    } catch (e) { return ['jersey']; }
  },
  addOwnedWardrobe(key) {
    const list = this.getOwnedWardrobe();
    if (!list.includes(key)) {
      list.push(key);
      try { localStorage.setItem('gya_wardrobe', JSON.stringify(list)); } catch (e) {}
    }
  },
  applyOutfitKeepingBody(game, presetKey) {
    const p = YETI_PRESETS[presetKey];
    if (!p) return;
    // Preserve player's current fur, skin, bodyType & fat when changing clothes!
    const cur = game.player.look || {};
    const next = Object.assign({}, p, {
      fur: cur.fur !== undefined ? cur.fur : p.fur,
      skin: cur.skin || p.skin,
      bodyType: cur.bodyType || p.bodyType,
      female: cur.bodyType ? cur.bodyType === 'female' : p.female,
      fat: cur.fat || 0,
    });
    game.player.setLook(next);
  },

  // Cold Steel Interactive Keyboard Weapon & Ammo Menu!
  openGunStoreMenu(game, shop) {
    if (this.menuState) { this.closeMenu(); return; }
    this._menuGame = game;
    const P = game.player;
    const gunItems = [
      { key: 'pistol',  name: 'FROST PISTOL',  cost: 120, ammo: 36 },
      { key: 'smg',     name: 'FROST SMG',     cost: 300, ammo: 90 },
      { key: 'shotgun', name: 'ICE SHOTGUN',   cost: 420, ammo: 24 },
      { key: 'rifle',   name: 'GLACIER RIFLE', cost: 550, ammo: 60 },
    ].map(w => ({
      ...w,
      label: w.name,
      right: P.owned[w.key] ? 'OWNED' : `$${w.cost}`,
      rightOwned: !!P.owned[w.key],
    }));
    const ammoItems = [
      { key: 'pistol',  label: 'PISTOL AMMO (+36)',    right: '$60',  cost: 60,  ammo: 36 },
      { key: 'smg',     label: 'SMG AMMO (+90)',       right: '$90',  cost: 90,  ammo: 90 },
      { key: 'shotgun', label: 'SHOTGUN SHELLS (+16)', right: '$100', cost: 100, ammo: 16 },
      { key: 'rifle',   label: 'RIFLE AMMO (+60)',     right: '$110', cost: 110, ammo: 60 },
      { key: 'armor',   label: 'CRYO ARMOR (100%)',    right: '$180', cost: 180 },
    ];
    this.menuState = {
      title: 'COLD STEEL',
      accent: '#e2f4ff',
      tab: 0, idx: 0,
      hint: '↑↓ Select · ←→ Tab · Enter Confirm · Esc Close',
      tabs: [
        { name: 'WEAPONS', items: gunItems },
        { name: 'AMMO & ARMOR', items: ammoItems }
      ],
      onSelect: (it, tab, g) => {
        const pl = g.player;
        if (tab === 0) {
          if (!pl.owned[it.key]) {
            if (g.cash < it.cost) { g.hud.notify(`Need $${it.cost} for ${it.name}`); return; }
            g.cash -= it.cost;
            pl.owned[it.key] = true;
            pl.ammo[it.key] = (pl.ammo[it.key] || 0) + it.ammo;
            it.right = 'OWNED';
            it.rightOwned = true;
            this.renderMenu();
          }
          this.closeMenu();
          ShopScenes.play(g, 'guns', { key: it.key, apply: () => {
            pl.selectWeapon(it.key);
            Sound.sting && Sound.sting('pickup');
            g.hud.notify(`Cold Steel: Equipped ${it.name}!`);
          } });
        } else {
          if (g.cash < it.cost) { g.hud.notify(`Need $${it.cost}`); return; }
          g.cash -= it.cost;
          const give = () => {
            if (it.key === 'armor') { pl.armor = 100; g.hud.notify('Equipped 100% Cryo Armor!'); }
            else { pl.ammo[it.key] = (pl.ammo[it.key] || 0) + it.ammo; g.hud.notify(`Bought ${it.label}`); }
            Sound.sting && Sound.sting('pickup');
          };
          // Armour and ammo for a gun he owns get a scene; spare ammo for later just goes in the bag
          if (it.key !== 'armor' && !pl.owned[it.key]) { give(); return; }
          this.closeMenu();
          ShopScenes.play(g, 'guns', { key: it.key, armor: it.key === 'armor', apply: give });
        }
      }
    };
    this.renderMenu();
  },

  // Lofi's House Menu: Rest/Save OR Change Into Owned Wardrobe Outfits!
  openHomeMenu(game) {
    if (this.menuState) { this.closeMenu(); return; }
    this._menuGame = game;
    const LABELS = { jersey: 'LOFI JERSEY', hoodie: 'STREET HOODIE', ninja: 'CYBER NINJA', halo: 'HALO CODER', female: 'SKIRT FIT', bare: 'BARE NATURAL' };
    const owned = this.getOwnedWardrobe();
    this.menuState = {
      title: "LOFI'S HOUSE",
      accent: '#e2f4ff',
      tab: 0, idx: 0,
      hint: '↑↓ Select · ←→ Tab · Enter Confirm · Esc Close',
      tabs: [
        {
          name: 'HOME',
          items: [
            { act: 'rest', label: 'REST & SAVE (+6H · FULL HP)', right: 'FREE', rightOwned: true }
          ]
        },
        {
          name: `WARDROBE (${owned.length})`,
          items: owned.map(k => ({ key: k, label: LABELS[k] || k.toUpperCase(), right: 'OWNED', rightOwned: true }))
        }
      ],
      onSelect: (it, tab, g) => {
        if (tab === 0) {
          this.closeMenu();
          ShopScenes.play(g, 'sleep', { apply: () => {
            g.hp = 100; g.player.stamina = 1;
            Env.hours = (Env.hours + 6) % 24; Env.envTimer = 0;
            if (Police.wanted > 0 && !Police.seen) Police.setLevel(Math.max(0, Police.wanted - 1));
            const garaged = Garage.captureParkedHijack(g);
            if (garaged && typeof SideGigs !== 'undefined') SideGigs.complete('garage_mint', g);
            Garage.parkAll();
            g.save();
            if (g.syncOnChain) g.syncOnChain({ silent: true });
            Sound.sting && Sound.sting('pass');
            g.hud.banner('GAME SAVED', garaged ? `Garaged ${Garage.nameOf(garaged)} · +6h` : '+6 Hours · Full Health', 'pass', 2.8);
            g.hud.notify(garaged
              ? `Garaged ${Garage.nameOf(garaged)} & saved! Check YetiPay → $YETI for Sui sync.`
              : "Rested at Lofi's House (+6h · Full HP · Game Saved)");
          } });
        } else {
          this.closeMenu();
          ShopScenes.play(g, 'clothes', { home: true, apply: () => {
            this.applyOutfitKeepingBody(g, it.key);
            Sound.sting && Sound.sting('pickup');
            g.hud.notify(`Wardrobe: Put on ${it.label}`);
          } });
        }
      }
    };
    this.renderMenu();
  },

  openClothesPicker(game) {
    if (this.menuState) { this.closeMenu(); return; }
    this._menuGame = game;
    const owned = this.getOwnedWardrobe();
    const catalog = [
      { key: 'jersey', label: 'LOFI JERSEY',   cost: 0 },
      { key: 'hoodie', label: 'STREET HOODIE', cost: 120 },
      { key: 'ninja',  label: 'CYBER NINJA',   cost: 150 },
      { key: 'halo',   label: 'HALO CODER',    cost: 180 },
      { key: 'female', label: 'SKIRT FIT',     cost: 120 },
      { key: 'bare',   label: 'BARE NATURAL',  cost: 0 },
    ].map(it => {
      const isOwned = owned.includes(it.key) || it.cost === 0;
      return {
        ...it,
        right: isOwned ? 'OWNED' : `$${it.cost}`,
        rightOwned: isOwned,
      };
    });
    this.menuState = {
      title: 'DRIP LAB',
      accent: '#e2f4ff',
      tab: 0, idx: 0,
      hint: '↑↓ Select · Enter Confirm · E Wardrobe · Esc Close',
      tabs: [{ name: 'NEW OUTFITS', items: catalog }],
      onSelect: (it, _tab, g) => {
        const isOwned = this.getOwnedWardrobe().includes(it.key) || it.cost === 0;
        if (!isOwned) {
          if (g.cash < it.cost) { g.hud.notify(`Need $${it.cost} for this outfit`); return; }
          g.cash -= it.cost;
          this.addOwnedWardrobe(it.key);
          it.right = 'OWNED';
          it.rightOwned = true;
          this.renderMenu();
        }
        this.closeMenu();
        ShopScenes.play(g, 'clothes', { apply: () => {
          this.applyOutfitKeepingBody(g, it.key);
          Sound.sting && Sound.sting('pickup');
          g.hud.notify(isOwned ? `Equipped ${it.key.toUpperCase()}` : `Bought & equipped! Saved to Home Wardrobe`);
          if (typeof SideGigs !== 'undefined') SideGigs.complete('drip_lab', g);
        } });
      },
      onSave: (it, g) => {
        const isOwned = this.getOwnedWardrobe().includes(it.key) || it.cost === 0;
        if (!isOwned) {
          if (g.cash < it.cost) { g.hud.notify(`Need $${it.cost} to buy for Wardrobe`); return; }
          g.cash -= it.cost;
        }
        this.addOwnedWardrobe(it.key);
        it.right = 'OWNED';
        it.rightOwned = true;
        this.renderMenu();
        Sound.sting && Sound.sting('pickup');
        g.hud.notify(`Added ${it.key.toUpperCase()} to Lofi's House Wardrobe!`);
        if (typeof SideGigs !== 'undefined') SideGigs.complete('drip_lab', g);
      }
    };
    this.renderMenu();
  },

  openSpaPicker(game) {
    if (this.menuState) { this.closeMenu(); return; }
    this._menuGame = game;
    this.menuState = {
      title: 'ALPINE SPA',
      accent: '#e2f4ff',
      tab: 0, idx: 0,
      hint: '↑↓ Select · ←→ Tab · Enter Confirm · Esc Close',
      tabs: [
        {
          name: 'FUR',
          items: [
            { label: 'FROST WHITE',  hex: 0xf6f9fc, right: 'FREE', rightOwned: true },
            { label: 'CLAY TEAL',    hex: 0x1d9b77, right: 'FREE', rightOwned: true },
            { label: 'AMBER GOLD',   hex: 0xd97b28, right: 'FREE', rightOwned: true },
            { label: 'ROYAL PURPLE', hex: 0x9368de, right: 'FREE', rightOwned: true },
            { label: 'ARCTIC BLUE',  hex: 0x3b82d6, right: 'FREE', rightOwned: true },
            { label: 'MIDNIGHT',     hex: 0x25385c, right: 'FREE', rightOwned: true },
            { label: 'BUBBLEGUM',    hex: 0xe87aa8, right: 'FREE', rightOwned: true },
          ]
        },
        {
          name: 'FACE',
          items: [
            { label: 'LOFI BLUE',    skinIdx: 0, hex: 0x5c8dc4, right: 'FREE', rightOwned: true },
            { label: 'EMERALD',      skinIdx: 1, hex: 0x57a85d, right: 'FREE', rightOwned: true },
            { label: 'ROSE PINK',    skinIdx: 2, hex: 0xe070a0, right: 'FREE', rightOwned: true },
            { label: 'GOLD',         skinIdx: 3, hex: 0xe3a83b, right: 'FREE', rightOwned: true },
            { label: 'FROST VIOLET', skinIdx: 4, hex: 0x7e6dc7, right: 'FREE', rightOwned: true },
          ]
        },
        {
          name: 'BODY',
          items: [
            { label: 'CLASSIC BUILD', bodyType: 'classic', female: false, right: 'FREE', rightOwned: true },
            { label: 'SLIM ATHLETIC', bodyType: 'slim',    female: false, right: 'FREE', rightOwned: true },
            { label: 'FEMALE BUILD',  bodyType: 'female',  female: true,  right: 'FREE', rightOwned: true },
            { label: 'BURN FAT (FITNESS)', resetFat: true, right: 'FREE', rightOwned: true },
          ]
        }
      ],
      onSelect: (it, tab, g) => {
        let next;
        if (tab === 0) next = Object.assign({}, g.player.look, { fur: it.hex });
        else if (tab === 1) next = Object.assign({}, g.player.look, { skin: YETI_SKINS[it.skinIdx] });
        else if (it.resetFat) next = Object.assign({}, g.player.look, { fat: 0 });
        else next = Object.assign({}, g.player.look, { bodyType: it.bodyType, female: it.female });
        this.closeMenu();
        ShopScenes.play(g, 'spa', { apply: () => {
          g.player.setLook(next);
          Sound.sting && Sound.sting('pickup');
          g.hud.notify(`Alpine Spa: Applied ${it.label}`);
          if (typeof SideGigs !== 'undefined') SideGigs.complete('alpine_spa', g);
        } });
      }
    };
    this.renderMenu();
  },

  fuelPrompt(G) {
    const car = Game.currentCar, cost = car ? Fuel.quote(car, Game.cash)[0] : 0;
    return cost ? `${G} Gas Station: Fill Up &amp; Tune-Up ($${cost})` : 'Gas Station: Tank is full';
  },

  promptText(s) {
    if (!s) return '';
    const G = U.key('interact', 'interact');
    if (s.kind === 'spray')   return G + ' Spray n Drive: Repair, Respray &amp; Clear Wanted ($200)';
    if (s.kind === 'food')    return G + ' Slice &amp; Steam: Order Hot Pizza &amp; Ramen ($25)';
    if (s.kind === 'home')    return G + ' Lofi\'s House: Rest, Save &amp; Wardrobe';
    if (s.kind === 'guns')    return G + ' Cold Steel: Buy Weapons, Ammo &amp; Cryo Armor';
    if (s.kind === 'clothes') return G + ' Drip Lab: Browse &amp; Buy New Outfits';
    if (s.kind === 'fuel')    return this.fuelPrompt(G);
    if (s.kind === 'drift')   return DriftNight.active ? '' : `${G} ${DriftNight.prompt()}`;
    if (s.kind === 'pitch')   return Penalty.playing ? '' : G + (Penalty.active ? ' Put the Ball Down' : ' Pick Up the Ball: Penalties');
    if (s.kind === 'water')   return `${G} ${LofiWater.prompt()}`;
    if (s.kind === 'cars')    return G + ' Snowline Motors: Buy &amp; Sell Cars';
    if (s.kind === 'spa')     return G + ' Alpine Spa: Change Body Build, Fur &amp; Skin Color';
    if (s.kind === 'atm')     return s.cooldown > 0 ? 'FrostBank ATM (Empty)' : G + ' Hack FrostBank ATM (+Cash · ❄ Heat)';
    return '';
  }
};
