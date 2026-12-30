// Grand yeti auto - destructible props, bribe stars & dispatch
// 1. Destructible Frost City Snowmen (smash with cars or shoot for a powder burst!)
// 2. Explosive Red Fuel Barrels (shoot or ram at high speed for chain-reaction explosions!)
// 3. Spinning Golden Bribe Snowflakes (pick up mid-chase to drop -1 Frost Patrol wanted level!)
// 4. Frost Patrol Radio Dispatch callouts during chases & chaos!

const FrostProps = {
  snowmen: [],
  barrels: [],
  bribes: [],
  newsTimer: 0,

  init(scene) {
    this.scene = scene;
    this.snowmen = [];
    this.barrels = [];
    this.bribes = [];
    const rng = U.seeded(404);

    // 1. Place just 6 handcrafted, charming 3D Snowmen (1 in each Snowpine Park + 2 in Glacier Plaza - rare & sculpted!)
    const snowMat  = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.88 });
    const coalMat  = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.7 });
    const hatMat   = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 });
    const twigMat  = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.92 });
    const noseMat  = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 });
    const makeSnowman = (x, z) => {
      const snowmanRoot = new THREE.Group();
      // Smooth, slightly squashed snowballs stacked naturally
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), snowMat); b1.scale.set(1.06, 0.90, 1.06); b1.position.y = 0.39;
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), snowMat); b2.scale.set(1.04, 0.92, 1.04); b2.position.y = 0.98;
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), snowMat); b3.position.y = 1.46;
      // Knitted winter scarf + hanging tail
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 16).rotateX(Math.PI / 2), scarfMat);
      scarf.position.y = 1.24;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.05), scarfMat);
      tail.position.set(0.16, 1.06, 0.24); tail.rotation.z = 0.18;
      // Top hat with wide brim & red ribbon band (jauntily tilted!)
      const hatGrp = new THREE.Group();
      hatGrp.position.set(0, 1.66, 0); hatGrp.rotation.set(-0.08, 0, 0.14);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.035, 16), hatMat);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 16), scarfMat); band.position.y = 0.05;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.28, 16), hatMat); crown.position.y = 0.16;
      hatGrp.add(brim, band, crown);
      // Carrot nose, coal eyes, coal smile & 3 coat buttons
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 8).rotateX(Math.PI / 2), noseMat);
      nose.position.set(0, 1.46, 0.30);
      snowmanRoot.add(b1, b2, b3, scarf, tail, hatGrp, nose);
      for (const ex of [-0.08, 0.08]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), coalMat);
        eye.position.set(ex, 1.52, 0.21); snowmanRoot.add(eye);
      }
      for (let m = -2; m <= 2; m++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), coalMat);
        dot.position.set(m * 0.042, 1.38 + Math.abs(m) * 0.012, 0.215); snowmanRoot.add(dot);
      }
      for (const by of [0.84, 0.98, 1.12]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), coalMat);
        btn.position.set(0, by, 0.33); snowmanRoot.add(btn);
      }
      // Branching wooden stick arms
      [-1, 1].forEach((sideSign) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.62, 6), twigMat);
        arm.position.set(sideSign * 0.48, 1.06, 0.04); arm.rotation.z = -sideSign * 1.15; snowmanRoot.add(arm);
        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 5), twigMat);
        twig.position.set(sideSign * 0.68, 1.20, 0.04); twig.rotation.z = -sideSign * 0.55; snowmanRoot.add(twig);
      });
      snowmanRoot.traverse((part) => { if (part.isMesh) part.castShadow = true; });
      const y = World.groundAt(x, z);
      snowmanRoot.position.set(x, y, z);
      snowmanRoot.rotation.y = rng() * Math.PI * 2;
      scene.add(snowmanRoot);
      this.snowmen.push({ mesh: snowmanRoot, x, y, z, alive: true, respawn: 0 });
    };
    let placed = 0;
    for (const blk of World.blocks) {
      if (blk.type === 'park' || (blk.type === 'iceplaza' && blk.gz === 3)) {
        const a = rng() * Math.PI * 2, r = 16 + rng() * 6;
        makeSnowman(blk.cx + Math.cos(a) * r, blk.cz + Math.sin(a) * r);
        placed++;
        if (placed >= 6) break;
      }
    }

    // 2. Scatter 16 Explosive Red Fuel Barrels along alleys, plazas & pier!
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.4 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    for (let i = 0; i < 16; i++) {
      const b = World.blocks[Math.floor(rng() * World.blocks.length)];
      const x = b.cx + (rng() < 0.5 ? -28 : 28), z = b.cz + (rng() - 0.5) * 40;
      const barrelRoot = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 10), barrelMat); cyl.position.y = 0.52; cyl.castShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.16, 10), bandMat); band.position.y = 0.55;
      barrelRoot.add(cyl, band);
      const y = World.groundAt(x, z);
      barrelRoot.position.set(x, y, z);
      scene.add(barrelRoot);
      this.barrels.push({ mesh: barrelRoot, x, y, z, alive: true, respawn: 0 });
    }

    // 3. Place 6 Custom "UNWANTED" Badge Pickups in tucked-away alleys, parks & lighthouse plaza (NOT traffic intersections!)
    const makeUnwantedBadge = () => {
      const grp = new THREE.Group();
      const aura = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 12, 10),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      grp.add(aura);

      const c = Tex.canvas(128, 128);
      if (!c) {
        grp.add(new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.46, 0.10, 16).rotateX(Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
        ));
        return grp;
      }
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f1d2e'; ctx.fillRect(0, 0, 128, 128);
      // Outer metallic ring
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(64, 64, 54, 0, Math.PI * 2); ctx.stroke();
      // Stylized police star in center
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      for (let pt = 0; pt < 10; pt++) {
        const ang = (pt * Math.PI) / 5 - Math.PI / 2;
        const rad = pt % 2 === 0 ? 32 : 14;
        if (pt === 0) ctx.moveTo(64 + Math.cos(ang) * rad, 64 + Math.sin(ang) * rad);
        else ctx.lineTo(64 + Math.cos(ang) * rad, 64 + Math.sin(ang) * rad);
      }
      ctx.closePath(); ctx.fill();
      // Bold crimson diagonal "UNWANTED" slash across the star
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(64, 64, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(35, 35); ctx.lineTo(93, 93); ctx.stroke();
      const faceTex = Tex.make(c, { repeat: false });
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.10, 24).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.25 })
      );
      const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35, metalness: 0.2 });
      const f1 = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), faceMat); f1.position.z = 0.056;
      const f2 = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), faceMat); f2.position.z = -0.056; f2.rotation.y = Math.PI;
      grp.add(rim, f1, f2);
      return grp;
    };
    const blk = (gx, gz) => World.blocks.find(b => b.gx === gx && b.gz === gz);
    const bDT = blk(1, 6), bPK1 = blk(6, 5), bAU = blk(0, 2), bAV = blk(5, 2), bPK2 = blk(6, 1);
    const unwantedSpots = [
      bDT  ? [bDT.cx, bDT.cz + 22]        : [-180, 180],   // Frost Downtown breeze-way
      bPK1 ? [bPK1.cx + 16, bPK1.cz - 14] : [195, 110],    // Snowpine Park NE
      bAU  ? [bAU.cx - 24, bAU.cz + 6]    : [-290, -100],  // Aurora Lodges shore alley
      bAV  ? [bAV.cx, bAV.cz]             : [115, -110],   // Alpine Village courtyard
      bPK2 ? [bPK2.cx - 14, bPK2.cz + 14] : [180, -180],   // Snowpine Heights SE park
      [World.shoreX - 102, 40],                            // Glacier Lighthouse Pier head
    ];
    for (const [x, z] of unwantedSpots) {
      const mesh = makeUnwantedBadge();
      const y = World.groundAt(x, z) + 1.15;
      mesh.position.set(x, y, z);
      scene.add(mesh);
      this.bribes.push({ mesh, x, y, z, active: true, timer: 0 });
    }
  },

  // Dynamic Frost Patrol Radio Scanner & News Callouts
  dispatch(game, text) {
    if (this.newsTimer > 0) return;
    this.newsTimer = 9;
    if (game.hud) game.hud.notify('📻 DISPATCH: ' + text);
  },

  update(dt, game) {
    if (this.newsTimer > 0) this.newsTimer -= dt;
    const cars = game.cars.concat(Police.cars);
    const focus = game.focusPos();

    // Update Snowmen (smashable by cars!)
    for (const sm of this.snowmen) {
      if (!sm.alive) {
        sm.respawn -= dt;
        if (sm.respawn <= 0) { sm.alive = true; sm.mesh.visible = true; }
        continue;
      }
      for (const car of cars) {
        if (Math.abs(car.speed) > 3 && U.dist2(car.pos.x, car.pos.z, sm.x, sm.z) < 5.5) {
          sm.alive = false; sm.mesh.visible = false; sm.respawn = 40;
          for (let k = 0; k < 10; k++) Effects.tireSmoke(new THREE.Vector3(sm.x, sm.y + 0.6, sm.z), 1.0);
          Sound.punch();
          if (car === game.currentCar) {
            game.cash += 15;
            game.hud.notify('Smashed Snowman! +$15');
            if (typeof SideGigs !== 'undefined') SideGigs.complete('collectibles', game);
          }
          break;
        }
      }
    }

    // Update Explosive Barrels (ramming at speed detonates them!)
    for (const br of this.barrels) {
      if (!br.alive) {
        br.respawn -= dt;
        if (br.respawn <= 0) { br.alive = true; br.mesh.visible = true; }
        continue;
      }
      for (const car of cars) {
        if (Math.abs(car.speed) > 6 && U.dist2(car.pos.x, car.pos.z, br.x, br.z) < 5.0) {
          br.alive = false; br.mesh.visible = false; br.respawn = 55;
          game.onExplosion(new THREE.Vector3(br.x, br.y + 0.6, br.z));
          this.dispatch(game, `Explosion reported near ${World.zoneName(br.x, br.z)}!`);
          break;
        }
      }
    }

    // Update "UNWANTED" Badge Pickups (drop -1 Frost Patrol wanted level!)
    for (const b of this.bribes) {
      b.mesh.rotation.y += dt * 2.2;
      b.mesh.position.y = b.y + Math.sin(game.elapsed * 2.5 + b.x) * 0.16;
      if (!b.active) {
        b.timer -= dt;
        if (b.timer <= 0) { b.active = true; b.mesh.visible = true; }
        continue;
      }
      if (U.dist2(focus.x, focus.z, b.x, b.z) < 6.5) {
        b.active = false; b.mesh.visible = false; b.timer = 65;
        if (Police.wanted > 0) {
          Police.setLevel(Police.wanted - 1);
          Sound.sting && Sound.sting('pass');
          game.hud.notify('UNWANTED! Frost Patrol heat -1❄');
        } else {
          game.cash += 150;
          Sound.sting('cash');
          game.hud.notify('Collected Unwanted Badge! +$150');
        }
        if (typeof SideGigs !== 'undefined') SideGigs.complete('collectibles', game);
      }
    }
  },
};
