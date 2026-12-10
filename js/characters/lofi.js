// Frost City protagonist controller: camera-relative locomotion, stamina, combat, GLB arsenal, and collisions.

const WEAPONS = {
  fist:    { name: 'Fists',         icon: '✊', damage: 12, rate: 0.45,  range: 1.6, spread: 0,     clip: 0,  auto: false },
  pistol:  { name: 'Frost Pistol',  icon: '🔫', damage: 34, rate: 0.28,  range: 120, spread: 0.012, clip: 12, auto: false, sound: 'pistol' },
  smg:     { name: 'Frost SMG',     icon: '🔫', damage: 22, rate: 0.085, range: 90,  spread: 0.035, clip: 30, auto: true,  sound: 'smg' },
  shotgun: { name: 'Ice Shotgun',   icon: '🔫', damage: 72, rate: 0.68,  range: 38,  spread: 0.065, clip: 8,  auto: false, sound: 'pistol' },
  rifle:   { name: 'Glacier Rifle', icon: '🔫', damage: 42, rate: 0.11,  range: 140, spread: 0.018, clip: 24, auto: true,  sound: 'smg' }
};

const ARSENAL_GLB_SPECS = [
  { key: 'pistol',  url: 'assets/models/gear/frost_pistol.glb',  len: 0.28, yawFix: -Math.PI / 2, barrel: 0.066, tint: 0x9aa8b8, metal: 0.82, rough: 0.25 },
  { key: 'smg',     url: 'assets/models/gear/frost_smg.glb',     len: 0.48, yawFix: -Math.PI / 2, barrel: 0.090, tint: 0x334155, metal: 0.78, rough: 0.30 },
  { key: 'shotgun', url: 'assets/models/gear/ice_shotgun.glb',   len: 0.72, yawFix: -Math.PI / 2, barrel: 0.044, tint: 0x6b472b, metal: 0.48, rough: 0.42 },
  { key: 'rifle',   url: 'assets/models/gear/glacier_rifle.glb', len: 0.70, yawFix: -Math.PI / 2, barrel: 0.079, tint: 0x3b4754, metal: 0.74, rough: 0.34 }
];

class Character {
  constructor(worldScene) {
    this.scene = worldScene;
    const initialLook = Humanoid.randomLook(Math.random, 'player');
    const initialRig = new Rig(initialLook);
    Object.assign(this, {
      look: initialLook,
      rig: initialRig,
      mesh: initialRig.mesh
    });
    worldScene.add(initialRig.mesh);

    // Procedural fallback weapon meshes mounted on the right wrist until GLBs stream in.
    this.guns = {
      pistol: makeGunMesh('pistol'),
      smg: makeGunMesh('smg'),
      shotgun: makeGunMesh('smg'),
      rifle: makeGunMesh('smg')
    };
    for (const slot of Object.keys(this.guns)) {
      this.rig.b.wristR.add(this.guns[slot]);
      this.guns[slot].visible = false;
    }
    this.upgradeWeaponsGLB();

    // Spatial, locomotion, vitals, combat, and animation state.
    Object.assign(this, {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      vy: 0,
      yaw: 0,
      radius: 0.4,
      onGround: true,
      swimming: false,
      visible: true,
      stepTimer: 0,
      t: 0,
      health: 100,
      armor: 0,
      dead: false,
      stamina: 1,
      weapon: 'fist',
      ammo: { pistol: 48, smg: 90, shotgun: 24, rifle: 72 },
      clip: { pistol: 12, smg: 30, shotgun: 8, rifle: 24 },
      owned: { fist: true, pistol: true, smg: false, shotgun: false, rifle: false },
      aiming: false,
      aimPitch: 0,
      recoil: 0,
      reloadT: 0,
      eatT: 0,
      punchDur: 0.36,
      punchElapsed: 99,
      punchCombo: 0,
      guardHold: 0,
      landSquash: 0,
      bloodCharge: 0
    });
  }

  _syncMeshTransform() {
    const root = this.mesh;
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
  }

  setVisible(shown) {
    this.visible = shown;
    this.mesh.visible = shown;
  }

  // Pull up onto whatever is in front. Returns false when there is nothing to climb.
  climbUp() {
    if (this.dead || this.climb) return false;
    if (!this.swimming && !this.onGround) return false;
    const ledge = World.ledgeAhead(this.pos.x, this.pos.z, this.yaw, this.pos.y, this.radius);
    if (!ledge) return false;
    this.climb = { t: 0, from: this.pos.clone(), to: new THREE.Vector3(ledge.x, ledge.y, ledge.z) };
    this.swimming = false;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    return true;
  }

  _tickClimb(dt) {
    const { from, to } = this.climb;
    this.climb.t = Math.min(1, this.climb.t + dt / 0.85);
    const t = this.climb.t;
    const ease = (v) => v * v * (3 - 2 * v);
    const up = ease(U.clamp(t / 0.7, 0, 1));
    const over = ease(U.clamp((t - 0.5) / 0.5, 0, 1));
    this.pos.set(U.lerp(from.x, to.x, over), U.lerp(from.y, to.y, up), U.lerp(from.z, to.z, over));
    this.onGround = false;
    if (t >= 1) {
      this.climb = null;
      this.onGround = true;
      this.landSquash = 0.3;
    }
    this._syncMeshTransform();
    this.rig.animate(dt, { speed: 0, air: t < 0.8, handsUp: t < 0.62, weapon: 'fist', swim: false, t: this.t });
  }

  jump() {
    if (this.climbUp()) return;
    if (this.onGround && !this.swimming && !this.dead) {
      this.vy = 7.2;
      this.onGround = false;
    }
  }

  selectWeapon(weaponKey) {
    if (!this.owned[weaponKey]) return false;
    this.weapon = weaponKey;
    this._markGun();
    for (const slot of Object.keys(this.guns)) {
      this.guns[slot].visible = slot === weaponKey;
    }
    return true;
  }

  // Tells the rig which gun shape its hands should close around.
  _markGun() {
    const gun = this.guns && this.guns[this.weapon];
    this.rig.gunKey = gun ? gun.userData.gunKey || 'box' : null;
  }

  cycleWeapon(step = 1) {
    const unlocked = Object.keys(WEAPONS).filter(k => this.owned[k]);
    const currentIdx = unlocked.indexOf(this.weapon);
    const nextIdx = (currentIdx + step + unlocked.length) % unlocked.length;
    this.selectWeapon(unlocked[nextIdx]);
  }

  muzzleWorld(targetVec = new THREE.Vector3()) {
    const activeGun = this.guns[this.weapon];
    if (activeGun && activeGun.visible) {
      activeGun.userData.muzzle.getWorldPosition(targetVec);
      return targetVec;
    }
    const p = this.pos;
    return targetVec.set(p.x, p.y + 1.4, p.z);
  }

  triggerPunch() {
    if (this.dead || this.swimming) return 0;
    this.punchCombo = this.punchElapsed < 1.1 ? (this.punchCombo + 1) % 3 : 0;
    this.punchDur = this.punchCombo === 2 ? 0.42 : 0.34;
    this.punchElapsed = 0;
    this.guardHold = 1.4;
    return this.punchCombo;
  }

  setLook(overrides) {
    const mergedLook = Object.assign(Humanoid.randomLook(Math.random, 'player'), overrides);
    this.look = mergedLook;
    const prevMesh = this.mesh;

    const nextRig = new Rig(mergedLook);
    Object.assign(this, { rig: nextRig, mesh: nextRig.mesh });
    this._syncMeshTransform();
    this.mesh.visible = this.visible;

    for (const slot of Object.keys(this.guns)) {
      this.rig.b.wristR.add(this.guns[slot]);
      this.guns[slot].visible = slot === this.weapon;
    }
    this._markGun();
    this.scene.add(this.mesh);
    if (prevMesh) this.scene.remove(prevMesh);
  }

  // Stream higher-detail GLB firearms when running in a browser environment.
  async upgradeWeaponsGLB() {
    if (typeof MixamoAnim === 'undefined' || !MixamoAnim.loadMeshGLB || typeof fetch === 'undefined') return;

    for (let i = 0; i < ARSENAL_GLB_SPECS.length; i++) {
      const entry = ARSENAL_GLB_SPECS[i];
      try {
        const model = await MixamoAnim.loadMeshGLB(entry.url);
        model.traverse(node => {
          if (!node.isMesh) return;
          const baseCol = node.material && node.material.color
            ? node.material.color.clone()
            : new THREE.Color(entry.tint);
          baseCol.lerp(new THREE.Color(entry.tint), 0.65);
          node.material = new THREE.MeshStandardMaterial({
            color: baseCol, metalness: entry.metal, roughness: entry.rough
          });
        });

        // Normalize bounding size and align barrel along +Z in wrist space.
        const bounds = new THREE.Box3().setFromObject(model);
        const dims = bounds.getSize(new THREE.Vector3());
        const scale = entry.len / (Math.max(dims.x, dims.y, dims.z) || 1);
        model.scale.setScalar(scale);
        model.position.sub(bounds.getCenter(new THREE.Vector3()).multiplyScalar(scale));

        const aimPivot = new THREE.Group();
        aimPivot.add(model);
        aimPivot.rotation.y = entry.yawFix;

        const mount = new THREE.Group();
        mount.add(aimPivot);
        Hands.seat(mount, entry.key);
        mount.traverse(o => { if (o.isMesh) o.castShadow = true; });

        const muzzleNode = new THREE.Object3D();
        muzzleNode.name = 'muzzle';
        muzzleNode.position.set(0, entry.barrel, entry.len * 0.50);
        mount.add(muzzleNode);
        mount.userData.muzzle = muzzleNode;
        GUN_MODELS[entry.key] = mount.clone();

        const prevGun = this.guns[entry.key];
        if (prevGun && prevGun.parent) prevGun.parent.remove(prevGun);
        this.guns[entry.key] = mount;
        this.rig.b.wristR.add(mount);
        mount.visible = this.weapon === entry.key;
        this._markGun();
      } catch (err) {
        console.warn('[FrostArsenal] GLB load skipped:', entry.url, err);
      }
    }
  }

  _tickFitness(dt, canSprint, hasMoveInput) {
    if (canSprint && hasMoveInput) {
      this.stamina = Math.max(0, this.stamina - dt * 0.07);
      if ((this.look.fat || 0) > 0.01) {
        this._burnAccum = (this._burnAccum || 0) + dt;
        if (this._burnAccum >= 6.0) {
          this._burnAccum = 0;
          const trimmedFat = Math.max(0, (this.look.fat || 0) - 0.16);
          this.setLook(Object.assign({}, this.look, { fat: trimmedFat }));
          if (typeof Game !== 'undefined' && Game.hud) {
            Game.hud.notify(trimmedFat <= 0.01
              ? 'Back in shape! All excess fat burned off!'
              : 'Burning off calories from sprinting...');
          }
        }
      }
    } else {
      this.stamina = Math.min(1, this.stamina + dt * 0.12);
    }
  }

  _computeSupportHeight(cars) {
    let supportY = World.groundAt(this.pos.x, this.pos.z);
    if (!cars) return supportY;

    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      if (!car || car.sunk) continue;
      const dx = this.pos.x - car.pos.x;
      const dz = this.pos.z - car.pos.z;
      const reach = car.halfL + this.radius + 0.6;
      if (dx * dx + dz * dz > reach * reach) continue;

      const sy = Math.sin(car.yaw);
      const cy = Math.cos(car.yaw);
      const localX = dx * cy - dz * sy;
      const localZ = dx * sy + dz * cy;
      const roofTop = car.pos.y + (car.spec ? car.spec.roofY : 1.35);

      if (
        Math.abs(localX) < car.halfW + 0.15 &&
        Math.abs(localZ) < car.halfL + 0.15 &&
        this.pos.y >= roofTop - 0.35 &&
        this.vy <= 0 &&
        roofTop > supportY
      ) {
        supportY = roofTop;
      }
    }
    return supportY;
  }

  _pushOutOfVehicles(cars) {
    if (!cars) return;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      if (!car || car.sunk) continue;
      const dx = this.pos.x - car.pos.x;
      const dz = this.pos.z - car.pos.z;
      const reach = car.halfL + this.radius + 0.8;
      if (dx * dx + dz * dz > reach * reach) continue;

      const roofTop = car.pos.y + (car.spec ? car.spec.roofY : 1.35);
      if (this.pos.y >= roofTop - 0.25) continue;

      const sy = Math.sin(car.yaw);
      const cy = Math.cos(car.yaw);
      const localX = dx * cy - dz * sy;
      const localZ = dx * sy + dz * cy;
      const padW = car.halfW + this.radius + (this.dead ? 0.22 : 0.06);
      const padL = car.halfL + this.radius + (this.dead ? 0.22 : 0.06);

      if (Math.abs(localX) < padW && Math.abs(localZ) < padL) {
        const penX = padW - Math.abs(localX);
        const penZ = padL - Math.abs(localZ);
        let shiftX = 0;
        let shiftZ = 0;
        if (penX < penZ) shiftX = localX >= 0 ? penX : -penX;
        else shiftZ = localZ >= 0 ? penZ : -penZ;

        this.pos.x += shiftX * cy + shiftZ * sy;
        this.pos.z += -shiftX * sy + shiftZ * cy;
      }
    }
  }

  _pushOutOfCars(cars) {
    return this._pushOutOfVehicles(cars);
  }

  _pushOutOfPeds(peds) {
    if (!peds) return;
    const minSep = this.radius + 0.38;
    const minSepSq = minSep * minSep;

    for (let i = 0; i < peds.length; i++) {
      const ped = peds[i];
      if (!ped || ped.dead) continue;
      const dx = this.pos.x - ped.pos.x;
      const dz = this.pos.z - ped.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 0.0001 && distSq < minSepSq) {
        const dist = Math.sqrt(distSq);
        const overlap = minSep - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        this.pos.x += nx * overlap * 0.72;
        this.pos.z += nz * overlap * 0.72;
        ped.pos.x -= nx * overlap * 0.28;
        ped.pos.z -= nz * overlap * 0.28;
      }
    }
  }

  _tickFootsteps(dt, horizSpeed) {
    if (this.onGround && !this.swimming) {
      if (typeof Effects !== 'undefined' && Effects.isOnBlood && Effects.isOnBlood(this.pos.x, this.pos.z)) {
        this.bloodCharge = 1.0;
      }
    }
    if (this.onGround && !this.swimming && horizSpeed > 0.6) {
      this.stepTimer -= dt * (horizSpeed > 4.5 ? 2.8 : 1.75);
      if (this.stepTimer <= 0) {
        this.stepTimer = 1;
        this.stepSide = !this.stepSide;
        if (typeof Sound !== 'undefined' && Sound.footstep) {
          const surface = typeof World !== 'undefined' && World.surfaceAt
            ? World.surfaceAt(this.pos.x, this.pos.z)
            : 'hard';
          Sound.footstep(horizSpeed > 4.5 ? 0.26 : 0.16, surface);
        }
        if (typeof Effects !== 'undefined' && Effects.footprint) {
          Effects.footprint(this.pos.x, this.pos.y, this.pos.z, this.yaw, this.stepSide, this);
        }
        if (this.bloodCharge > 0.08 && typeof Effects !== 'undefined' && Effects.bloodFootprint) {
          Effects.bloodFootprint(
            this.pos.x,
            this.pos.y,
            this.pos.z,
            this.yaw,
            this.stepSide,
            Math.min(0.88, this.bloodCharge)
          );
          this.bloodCharge = Math.max(0, this.bloodCharge - 0.13);
        }
      }
    } else {
      this.stepTimer = 0.25;
    }
  }

  update(deltaSec, moveVec, isSprinting, ctx = {}) {
    this.t += deltaSec;
    if (this.dead) {
      this.climb = null;
      this.bloodCharge = 0;
      const p = this.pos;
      if (this.vel.lengthSq() > 0.0001) {
        p.x += this.vel.x * deltaSec;
        p.z += this.vel.z * deltaSec;
        const drag = U.damp(6.5, deltaSec);
        this.vel.x *= (1 - drag);
        this.vel.z *= (1 - drag);
      }
      const floorY = World.groundAt(p.x, p.z);
      if (!this.onGround || p.y > floorY) {
        this.vy -= 24 * deltaSec;
        p.y += this.vy * deltaSec;
        if (p.y <= floorY) {
          p.y = floorY;
          this.vy = 0;
          this.onGround = true;
        }
      } else {
        p.y = floorY;
        this.vy = 0;
      }
      this._pushOutOfCars(ctx.cars);
      const wallHit = World.collide(p.x, p.z, this.radius, p.y + 0.5);
      if (wallHit.hit) {
        p.x = wallHit.x;
        p.z = wallHit.z;
      }
      this._pushOutOfCars(ctx.cars);
      this.rig.animate(deltaSec, { dead: true, t: this.t });
      this._syncMeshTransform();
      return;
    }

    if (this.climb) {
      this._tickClimb(deltaSec);
      return;
    }

    const wish = moveVec.clone();
    wish.y = 0;
    const hasMove = wish.lengthSq() > 0.0001;
    if (hasMove) wish.normalize();

    const p = this.pos;
    this.aiming = Boolean(ctx.aim);
    this.swimming = World.inWater(p.x, p.y);

    const canSprint = isSprinting && this.stamina > 0.05 && !this.aiming;
    const maxSpd = this.swimming
      ? (canSprint ? 3.4 : 2.0)
      : (this.aiming ? 2.6 : (canSprint ? 7.6 : 3.3));

    this._tickFitness(deltaSec, canSprint, hasMove);

    const goalVelX = hasMove ? wish.x * maxSpd : 0;
    const goalVelZ = hasMove ? wish.z * maxSpd : 0;
    const responsiveness = this.onGround || this.swimming ? 14 : 2.5;
    this.vel.x += (goalVelX - this.vel.x) * U.damp(responsiveness, deltaSec);
    this.vel.z += (goalVelZ - this.vel.z) * U.damp(responsiveness, deltaSec);
    p.x += this.vel.x * deltaSec;
    p.z += this.vel.z * deltaSec;

    // Smooth yaw toward aim heading or locomotion vector.
    const goalYaw = this.aiming ? ctx.aimYaw : (hasMove ? Math.atan2(wish.x, wish.z) : this.yaw);
    this.yaw += U.wrap(goalYaw - this.yaw) * U.damp(this.aiming ? 20 : 11, deltaSec);
    this.aimPitch = ctx.aimPitch ?? 0;

    // Look for something to climb a few times a second; swimming into it for a moment climbs by itself.
    this.ledgeScan = (this.ledgeScan || 0) - deltaSec;
    if (this.ledgeScan <= 0) {
      this.ledgeScan = 0.15;
      this.canClimb = (this.swimming || this.onGround) &&
        !!World.ledgeAhead(p.x, p.z, this.yaw, p.y, this.radius);
      this.ledgePush = this.swimming && this.canClimb && hasMove ? (this.ledgePush || 0) + 1 : 0;
      if (this.ledgePush >= 4 && this.climbUp()) {
        this.ledgePush = 0;
        return;
      }
    }

    // Vertical physics: harbor buoyancy, gravity, landing squash, and curb snapping.
    const floorY = this._computeSupportHeight(ctx.cars);
    const inWater = this.swimming;
    if (inWater) {
      const floatY = -1.25;
      p.y += (floatY - p.y) * U.damp(4, deltaSec);
      this.vy = 0;
      this.onGround = false;
    } else {
      this.vy -= 24 * deltaSec;
      p.y += this.vy * deltaSec;
      const grounded = p.y <= floorY;
      if (grounded) {
        if (!this.onGround) {
          this.landSquash = U.clamp(-this.vy / 11, 0.18, 1);
          if (this.vy < -16 && this.onLand) this.onLand(-this.vy);
        }
        p.y = floorY;
        this.vy = 0;
        this.onGround = grounded;
      } else if (this.onGround && this.vy <= 0 && p.y - floorY < 0.35) {
        p.y = floorY;
        this.vy = 0;
      } else {
        this.onGround = false;
      }
    }

    // World, vehicle OBB, and pedestrian separation.
    const wallHit = World.collide(p.x, p.z, this.radius, p.y + 0.5);
    if (wallHit.hit) {
      p.x = wallHit.x;
      p.z = wallHit.z;
    }
    this._pushOutOfVehicles(ctx.cars);
    this._pushOutOfPeds(ctx.peds);

    // Decay combat, reload, eating, and landing timers.
    this.punchElapsed += deltaSec;
    this.guardHold = Math.max(0, this.guardHold - deltaSec);
    this.recoil = Math.max(0, (this.recoil || 0) - deltaSec * 6.5);
    this.reloadT = Math.max(0, (this.reloadT || 0) - deltaSec);
    this.eatT = Math.max(0, (this.eatT || 0) - deltaSec);
    this.landSquash += (0 - this.landSquash) * U.damp(12, deltaSec);

    const punchFrac = this.punchElapsed < this.punchDur ? this.punchElapsed / this.punchDur : 0;
    const boxingGuard = this.weapon === 'fist' && (this.aiming || this.guardHold > 0);

    this._syncMeshTransform();

    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    this._tickFootsteps(deltaSec, horizSpeed);

    this.rig.animate(deltaSec, {
      isPlayer: true,
      talkAmt: Speech.mouth(this),
      speed: horizSpeed,
      vy: this.vy,
      landSquash: this.landSquash,
      aim: this.aiming && this.weapon !== 'fist',
      aimPitch: this.aimPitch,
      weapon: this.weapon,
      recoil: this.recoil || 0,
      reloadT: this.reloadT || 0,
      eatT: this.eatT || 0,
      boxGuard: boxingGuard,
      punchT: punchFrac,
      punchCombo: this.punchCombo,
      air: !this.onGround && !this.swimming,
      swim: this.swimming,
      t: this.t
    });
  }
}
