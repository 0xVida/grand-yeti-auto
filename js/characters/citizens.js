// Frost city citizens & patrol officers
// Procedural Yeti residents stroll sidewalks, relax on benches, talk out loud,
// square up to box (~35%), or draw sidearms (~18%).
// Frost Patrol officers share the same rig, pursue wanted suspects, and fire.

const CITIZEN_TUNING = {
  gravity: 20,
  radius: 0.4,
  copHealth: 75,
  civHealth: 48,
  boxerCutoff: 0.35,
  shooterCutoff: 0.53,
  benchChance: 0.22,
  benchRangeSq: 900,
  hangoutChance: 0.16,
  crossStreetChance: 0.3
};

function computeCornerPoint(block, cornerIndex) {
  const inset = World.BLOCK / 2 - 2.2;
  const offsets = [[-inset, -inset], [inset, -inset], [inset, inset], [-inset, inset]];
  const slot = ((cornerIndex % 4) + 4) % 4;
  return new THREE.Vector3(block.cx + offsets[slot][0], 0, block.cz + offsets[slot][1]);
}

function findAdjacentBlock(originBlock, stepX, stepZ) {
  return World.blocks.find(
    (candidate) => candidate.gx === originBlock.gx + stepX && candidate.gz === originBlock.gz + stepZ
  );
}

function findClosestBlock(worldX, worldZ) {
  let nearest = World.blocks[0];
  let bestDistSq = Infinity;
  for (const blk of World.blocks) {
    const distSq = U.dist2(blk.cx, blk.cz, worldX, worldZ);
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      nearest = blk;
    }
  }
  return nearest;
}

function resolveVehiclePush(actorPos, actorRadius) {
  if (typeof Game === 'undefined' || !Game.cars) return;
  for (const veh of Game.cars) {
    if (!veh || veh.sunk) continue;
    if (Math.hypot(veh.speed, veh.vlat) > 2.5) continue;
    const dx = actorPos.x - veh.pos.x;
    const dz = actorPos.z - veh.pos.z;
    const broadRadius = veh.halfL + actorRadius + 0.8;
    if (dx * dx + dz * dz > broadRadius * broadRadius) continue;

    const sinY = Math.sin(veh.yaw);
    const cosY = Math.cos(veh.yaw);
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    const padW = veh.halfW + actorRadius + 0.12;
    const padL = veh.halfL + actorRadius + 0.12;

    if (Math.abs(localX) < padW && Math.abs(localZ) < padL) {
      const penX = padW - Math.abs(localX);
      const penZ = padL - Math.abs(localZ);
      let pushX = 0;
      let pushZ = 0;
      if (penX < penZ) {
        pushX = localX >= 0 ? penX : -penX;
      } else {
        pushZ = localZ >= 0 ? penZ : -penZ;
      }
      actorPos.x += pushX * cosY + pushZ * sinY;
      actorPos.z += -pushX * sinY + pushZ * cosY;
    }
  }
}

function stepFootprints(actor, dt, moveSpeed, focusPos) {
  if (typeof Effects === 'undefined' || !focusPos) return;
  const distSq = U.dist2(actor.pos.x, actor.pos.z, focusPos.x, focusPos.z);
  if (distSq >= 2025) return; // > 45m from player

  if (Effects.isOnBlood && Effects.isOnBlood(actor.pos.x, actor.pos.z)) {
    actor.bloodCharge = 1.0;
  }

  actor.fpT = (actor.fpT || 0) - dt * (moveSpeed > 3 ? 2.6 : 1.5);
  if (actor.fpT > 0) return;

  actor.fpT = 1;
  actor.fpSide = !actor.fpSide;
  if (distSq < 900 && Effects.footprint) {
    Effects.footprint(actor.pos.x, actor.pos.y, actor.pos.z, actor.yaw, actor.fpSide, actor);
  }
  if ((actor.bloodCharge || 0) > 0.08 && Effects.bloodFootprint) {
    Effects.bloodFootprint(
      actor.pos.x,
      actor.pos.y,
      actor.pos.z,
      actor.yaw,
      actor.fpSide,
      Math.min(0.88, actor.bloodCharge)
    );
    actor.bloodCharge = Math.max(0, actor.bloodCharge - 0.13);
  }
}

class Ped {
  constructor(worldScene, role = 'civ', rng = Math.random) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    this.scene = worldScene;
    this.kind = role;
    this.look = Humanoid.randomLook(rand, role);
    this.voice = Speech.cast(this.look, role, rand);
    this.voiceRate = 0.95 + rand() * 0.1;
    const charRig = new Rig(this.look);
    this.rig = charRig;
    this.mesh = charRig.mesh;
    worldScene.add(charRig.mesh);

    this.pos = new THREE.Vector3().setScalar(0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.vy = 0;
    this.radius = CITIZEN_TUNING.radius;
    this.health = role === 'cop' ? CITIZEN_TUNING.copHealth : CITIZEN_TUNING.civHealth;
    this.dead = false;
    this.deadTime = 0;
    this.state = 'walk';
    this.timer = 0;
    this.t = Math.random() * 10;
    this.walkSpeed = (1.1 + Math.random() * 0.55) * (this.voice === 'nana' || this.voice === 'gramps' ? 0.72 : 1);
    this.snowBoots = 0;
    this.bloodCharge = 0;
    this.chatCd = 3 + Math.random() * 8;
    this.punchCd = 0;
    this.punchT = 0;
    this.punchCombo = 0;
    this.bench = null;

    this._initRole(rand);
    const spawn = World.randomSidewalkPoint();
    this.place(spawn);
  }

  _initRole(rand) {
    if (this.kind === 'cop') {
      this.temper = 'cop';
      const highHeat = typeof Police !== 'undefined' && Police.wanted >= 3;
      this.weaponKind = highHeat ? 'smg' : 'pistol';
      this.gun = makeGunMesh(this.weaponKind);
      this.rig.b.wristR.add(this.gun);
      this.fireCd = highHeat ? (0.45 + Math.random() * 0.45) : (1 + Math.random());
      this._burstLeft = 0;
      return;
    }
    this.proud = rand() < 0.55;  // never says sorry, however it goes
    this.manner = null;
    this.nerve = rand(); // how long he keeps a fight going: 0 a few swings, 1 all the way down the street
    const roll = rand();
    if (roll < CITIZEN_TUNING.boxerCutoff) {
      this.temper = 'boxer';
    } else if (roll < CITIZEN_TUNING.shooterCutoff) {
      this.temper = 'shooter';
      this.gun = makeGunMesh('pistol');
      this.gun.visible = false;
      this.rig.b.wristR.add(this.gun);
      this.fireCd = 0.9 + Math.random() * 0.6;
    } else {
      this.temper = 'chill';
    }
    this.manner = rand() < (this.temper === 'chill' ? 0.35 : 0.65) ? 'rude' : 'polite'; // how he answers a greeting
  }

  dispose() {
    this.releaseBench();
    if (this.scene) this.scene.remove(this.mesh);
    if (this.mesh.geometry) this.mesh.geometry.dispose();
  }

  releaseBench() {
    if (!this.bench) return;
    this.bench.occupied = false;
    this.bench = null;
  }

  nearestBlock() {
    return findClosestBlock(this.pos.x, this.pos.z);
  }

  place(spawnPoint) {
    this.releaseBench();
    if (this.pair) StreetLife.split(this.pair);
    this.greeted = 0;
    this.hurtByLofi = false;
    this.trashT = undefined;
    this.block = spawnPoint.block;
    this.dir = Math.random() >= 0.5 ? -1 : 1;
    this.pos.set(spawnPoint.x, World.groundAt(spawnPoint.x, spawnPoint.z), spawnPoint.z);
    this.corner = (spawnPoint.side + (this.dir > 0 ? 1 : 0)) % 4;
    this.target = computeCornerPoint(this.block, this.corner);

    this.dead = false;
    this.deadTime = 0;
    this.bloodCharge = 0;
    this.state = 'walk';
    this.health = this.kind === 'cop' ? CITIZEN_TUNING.copHealth : CITIZEN_TUNING.civHealth;
    this.rig.dead = 0;
    this.mesh.visible = true;
    this.vy = 0;

    if (this.gun && this.kind !== 'cop') this.gun.visible = false;

    if (
      this.kind === 'civ' &&
      World.benches &&
      World.benches.length &&
      Math.random() < CITIZEN_TUNING.benchChance
    ) {
      const openSeat = World.benches.find(
        (seat) => !seat.occupied && U.dist2(seat.x, seat.z, spawnPoint.x, spawnPoint.z) < CITIZEN_TUNING.benchRangeSq
      );
      if (openSeat) {
        openSeat.occupied = true;
        this.bench = openSeat;
        this.pos.set(openSeat.x, World.groundAt(openSeat.x, openSeat.z), openSeat.z);
        this.yaw = openSeat.yaw;
        this.state = 'sit';
        this.timer = 18 + Math.random() * 24;
      }
    }
  }

  // Stand exactly here, even if place() picked a bench nearby.
  standAt(x, z, yaw = this.yaw) {
    this.releaseBench();
    this.state = 'walk';
    this.pos.set(x, World.groundAt(x, z), z);
    this.yaw = yaw;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = yaw;
  }

  // Says something that fits the moment, in this citizen's own voice (js/gameplay/speech.js)
  say(what, chance = 1) {
    return Speech.ped(this, what, chance);
  }

  scare(threatPos, duration = 8) {
    if (this.dead || this.kind === 'cop') { return; }
    if (this.state === 'box' || this.state === 'shoot') return;

    this.releaseBench();
    this.state = 'flee';
    this.timer = duration;
    this.threat = threatPos.clone
      ? threatPos.clone()
      : new THREE.Vector3(threatPos.x, 0, threatPos.z);
    this.say('flee', 0.45);
  }

  handsUp(duration = 2) {
    if (this.dead || this.kind === 'cop') { return; }
    if (this.state === 'flee' || this.state === 'box' || this.state === 'shoot') return;
    this.releaseBench();
    if (this.state !== 'cower') this.say('gun');
    this.state = 'cower';
    this.timer = duration;
  }

  hit(damage, attackerPos, impulse) {
    if (this.dead) { return false; }
    if (attackerPos && attackerPos.distanceToSquared && attackerPos.distanceToSquared(Game.focusPos()) < 9) this.hurtByLofi = true;
    this.releaseBench();
    if (this.blockingT > 0 && !impulse && damage < 35) {
      // Blocked light melee hit: 35% chip damage, no stagger
      damage = Math.max(2, Math.round(damage * 0.35));
      this.health -= damage;
      if (this.health <= 0) {
        this.kill(attackerPos);
        return true;
      }
      return false;
    }
    this.health -= damage;

    if (impulse) {
      this.blockingT = 0;
      this.windupT = 0;
      this.vel.copy(impulse);
      this.vy = impulse.y;
      this.state = 'knocked';
      this.timer = 1.15;
    }
    if (this.health <= 0) {
      this.kill(attackerPos);
      return true;
    }

    if (this.state !== 'box' && this.state !== 'shoot') this.say(this.missionEnemy ? 'hurt' : 'hit', 0.8);
    else this.say('hurt', 0.3);

    // Wounded street fighters & thugs may tactically retreat below 25% HP
    if (this.kind !== 'cop' && this.health < 25 && (this.state === 'box' || this.state === 'shoot') && !this.stubborn && !this.proud && Math.random() < 0.65) {
      this.state = 'flee';
      this.timer = 10;
      if (this.gun) this.gun.visible = false;
      this.threat = attackerPos ? attackerPos.clone() : this.pos.clone();
      this.say('flee');
      return false;
    }

    if (!impulse && this.kind !== 'cop' && attackerPos) {
      if (this.temper === 'boxer') {
        this.state = 'box';
        this.timer = 6 + this.nerve * 30;
        this.blockingT = Math.random() < 0.35 ? 0.85 : 0;
        this.say('box') || this.say('hurt', 0.4);
      } else if (this.temper === 'shooter') {
        this.state = 'shoot';
        this.timer = 22;
        if (this.gun) this.gun.visible = true;
        this.say('box') || this.say('hurt', 0.4);
      } else {
        this.scare(attackerPos, 10);
      }
    }
    return false;
  }

  kill(attackerPos) {
    if (this.dead) { return; }
    this.releaseBench();
    this.dead = true;
    this.state = 'dead';
    this.say('down', 0.6);
    this.deadTime = 0;

    if (attackerPos) {
      const dx = this.pos.x - attackerPos.x;
      const dz = this.pos.z - attackerPos.z;
      const forwardDot = Math.cos(this.yaw) * dz + Math.sin(this.yaw) * dx;
      this.rig.deathDir = forwardDot > 0 ? -1 : 1;
    }
    if (typeof Effects !== 'undefined') {
      Effects.blood(new THREE.Vector3(this.pos.x, this.pos.y + 1.1, this.pos.z), 14);
      if (Effects.bloodPool) {
        Effects.bloodPool(this.pos.x, this.pos.y, this.pos.z);
      }
    }
    if (typeof Game !== 'undefined' && Game.onPedKilled) {
      Game.onPedKilled(this);
    }
  }

  _advanceRoute() {
    if (this.kind === 'civ' && this.state === 'walk' && Math.random() < CITIZEN_TUNING.hangoutChance) {
      this.state = 'hangout';
      this.timer = 5 + Math.random() * 7;
      return;
    }

    const prevCorner = computeCornerPoint(this.block, this.corner - this.dir);
    const currCorner = computeCornerPoint(this.block, this.corner);
    const headingVec = currCorner.clone().sub(prevCorner);
    headingVec.y = 0;
    headingVec.normalize();

    const nextBlock = findAdjacentBlock(this.block, Math.round(headingVec.x), Math.round(headingVec.z));
    if (nextBlock && Math.random() < CITIZEN_TUNING.crossStreetChance && this.state === 'walk') {
      this.block = nextBlock;
      this.corner -= this.dir;
      this.target = computeCornerPoint(nextBlock, this.corner);
      this.crossing = true;
    } else {
      this.corner += this.dir;
      this.target = computeCornerPoint(this.block, this.corner);
      this.crossing = false;
    }
  }

  _tickDead(dt) {
    this.deadTime = this.deadTime + dt;
    const floorY = World.groundAt(this.pos.x, this.pos.z);
    this.pos.y = Math.max(floorY, this.pos.y + this.vy * dt);
    this.vy -= CITIZEN_TUNING.gravity * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.vel.multiplyScalar(1 - U.damp(4, dt));
    const deadPose = { dead: true, t: this.t };
    this.rig.animate(dt, deadPose);
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  _tickKnocked(dt, ctx) {
    this.timer -= dt;
    this.vy -= CITIZEN_TUNING.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.pos.y = this.pos.y + this.vy * dt;

    const floorY = World.groundAt(this.pos.x, this.pos.z);
    if (this.pos.y <= floorY) {
      this.pos.y = floorY;
      this.vy = 0;
      this.vel.multiplyScalar(0.8);
    }

    const downPose = { dead: true, t: this.t };
    this.rig.animate(dt, downPose);
    if (this.timer <= 0) {
      this.rig.dead = 0;
      if (this.temper === 'boxer') {
        this.state = 'box';
        this.timer = 16;
      } else if (this.temper === 'shooter') {
        this.state = 'shoot';
        this.timer = 18;
        if (this.gun) this.gun.visible = true;
      } else {
        this.scare(ctx.playerPos, 8);
      }
    }
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  _decideOfficer(dt, ctx) {
    const targetPos = ctx.playerPos;
    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(dx, dz);
    const hasSight = dist < 70 && World.segmentHit(this.pos.x, 1.5, this.pos.z, targetPos.x, 1.5, targetPos.z) >= 1;

    let speed = 0;
    let strafeSpeed = 0;
    let aim = false;
    if (!this.flankDir) this.flankDir = Math.random() < 0.5 ? 1 : -1;
    this.flankTimer = (this.flankTimer || 0) - dt;
    if (this.flankTimer <= 0) {
      this.flankTimer = 1.6 + Math.random() * 1.8;
      this.flankDir = -this.flankDir;
    }

    if (ctx.playerDriving || dist > 16 || !hasSight) {
      speed = dist > 3 ? (ctx.footPatrol ? 5.4 : 6.2) : 0;
    }
    if (ctx.wanted >= 1 && !ctx.playerDriving && dist < 2.6) {
      speed = 0;
    }
    if (hasSight && dist < 45 && ctx.wanted >= 2) {
      aim = true;
      if (dist < 14) {
        speed = dist < 7 ? -2.2 : 0;
        strafeSpeed = this.flankDir * 2.1;
      }
      this.fireCd -= dt;
      if (this.fireCd <= 0 && Math.abs(U.wrap(desiredYaw - this.yaw)) < 0.4) {
        let hitChance;
        if (this.weaponKind === 'smg') {
          if (this._burstLeft > 0) {
            this._burstLeft--;
            this.fireCd = 0.13 + Math.random() * 0.05;
          } else {
            this._burstLeft = 2;
            this.fireCd = 0.62 + Math.random() * 0.42;
          }
          hitChance = U.clamp(0.64 - dist * 0.011 - (ctx.playerSpeed || 0) * 0.025, 0.10, 0.68);
        } else {
          this.fireCd = 0.70 + Math.random() * 0.90;
          hitChance = U.clamp(0.75 - dist * 0.012 - (ctx.playerSpeed || 0) * 0.03, 0.12, 0.8);
        }
        hitChance *= ctx.wanted <= 2 ? 0.6 : ctx.wanted === 3 ? 0.8 : 1;
        if (ctx.onCopShoot) ctx.onCopShoot(this, Math.random() < hitChance);
      }
    }
    return { speed, strafeSpeed, desiredYaw, aim };
  }

  // Fighters go in one at a time while the others circle.
  _takeTurn(ctx) {
    const other = ctx.striker;
    if (other && other !== this && !other.dead && other.state === 'box' && this.t < (this.waitTurn || 0)) return false;
    if (other && other !== this && !other.dead && other.state === 'box' && !this.waitTurn) {
      this.waitTurn = this.t + 1.5 + Math.random() * 1.2;
      return false;
    }
    this.waitTurn = 0;
    ctx.striker = this;
    return true;
  }

  _decideBoxer(dt, ctx) {
    const targetPos = ctx.playerPos;
    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(dx, dz);

    if (!this.flankDir) this.flankDir = Math.random() < 0.5 ? 1 : -1;
    this.flankTimer = (this.flankTimer || 0) - dt;
    if (this.flankTimer <= 0) {
      this.flankTimer = 1.3 + Math.random() * 1.4;
      this.flankDir = -this.flankDir;
    }

    let speed = 0;
    let strafeSpeed = 0;

    // Active sidestep dodge burst
    if ((this.dodgeT || 0) > 0) {
      this.dodgeT -= dt;
      strafeSpeed = (this.dodgeDir || 1) * 5.8;
      speed = -1.2;
      return { speed, strafeSpeed, desiredYaw, boxGuard: true };
    }

    // Wind-up telegraph before delivering strike in a 3-hit combo chain
    if ((this.windupT || 0) > 0) {
      this.windupT -= dt;
      speed = dist > 1.55 ? 3.2 : 0;
      if (this.windupT <= 0 && !ctx.playerDriving && dist < 2.25) {
        this.punchT = 1.0;
        const step = this.punchCombo;
        const dmg = step === 2 ? 14 : (step === 1 ? 9 : 6);
        if (ctx.onPedPunch) ctx.onPedPunch(this, dmg, step === 2);
        this.punchCombo = (this.punchCombo + 1) % 3;
        this.comboLeft = Math.max(0, (this.comboLeft || 1) - 1);
        if (this.comboLeft > 0) {
          this.punchCd = 0.34;
        } else {
          this.punchCd = 0.88 + Math.random() * 0.45;
          this.blockingT = 0.55 + Math.random() * 0.45;
        }
      }
      return { speed, strafeSpeed, desiredYaw, boxGuard: true };
    }

    if (dist > 2.35) {
      // Approach on an angled flank so multiple fighters surround instead of stacking
      speed = 5.0 * (this.pace || 1);
      strafeSpeed = this.flankDir * 1.5;
    } else if (dist < 1.35) {
      // Too close - backstep + circle out to boxing distance
      speed = -2.0;
      strafeSpeed = this.flankDir * 2.4;
    } else if (this.punchCd <= 0 && !ctx.playerDriving && this._takeTurn(ctx)) {
      // Start a 2-to-3 hit combo with crisp wind-up telegraph
      this.blockingT = 0;
      this.comboLeft = 2 + (Math.random() < 0.4 ? 1 : 0);
      this.windupT = 0.22;
      speed = 2.4;
    } else {
      // Circle & maintain boxing guard between exchanges
      strafeSpeed = this.flankDir * 2.3;
      if (Math.random() < dt * 0.65 && (this.blockingT || 0) <= 0) {
        this.blockingT = 0.7;
      }
    }

    if (this.timer <= 0 || dist > 38) this.state = 'walk';
    return { speed, strafeSpeed, desiredYaw, boxGuard: true };
  }

  _decideShooter(dt, ctx) {
    const targetPos = ctx.playerPos;
    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(dx, dz);
    const hasSight = dist < 46 && World.segmentHit(this.pos.x, 1.5, this.pos.z, targetPos.x, 1.5, targetPos.z) >= 1;

    if (!this.flankDir) this.flankDir = Math.random() < 0.5 ? 1 : -1;
    this.flankTimer = (this.flankTimer || 0) - dt;
    if (this.flankTimer <= 0) {
      this.flankTimer = 1.5 + Math.random() * 1.6;
      this.flankDir = -this.flankDir;
    }

    let speed = (dist > 18 || !hasSight) ? 4.6 : 0;
    let strafeSpeed = 0;
    let aim = false;
    if (hasSight && dist < 36) {
      aim = true;
      if (dist < 7.5) {
        speed = -2.4;
        strafeSpeed = this.flankDir * 2.4;
      } else if (dist < 15) {
        speed = 0;
        strafeSpeed = this.flankDir * 2.0;
      }
      this.fireCd -= dt;
      if (this.fireCd <= 0 && Math.abs(U.wrap(desiredYaw - this.yaw)) < 0.45) {
        this.fireCd = 0.80 + Math.random() * 0.75;
        const hitChance = U.clamp(0.58 - dist * 0.012, 0.10, 0.55);
        if (ctx.onCopShoot) ctx.onCopShoot(this, Math.random() < hitChance);
      }
    }

    if (this.timer <= 0 || dist > 55) {
      this.state = 'walk';
      if (this.gun) this.gun.visible = false;
    }
    return { speed, strafeSpeed, desiredYaw, aim };
  }

  _evaluateBehavior(dt, ctx) {
    if (ctx.wanted > 0 && this.kind === 'cop') {
      return this._decideOfficer(dt, ctx);
    }

    switch (this.state) {
      case 'box':
        this.timer -= dt;
        // He gives up once you have left him behind; how far that is depends on his nerve
        if (!this.cabbie && !this.missionEnemy && ctx.playerPos && Math.hypot(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z) > 12 + this.nerve * 38) this.timer = 0;
        StreetLife.trash(this, dt);
        return this._decideBoxer(dt, ctx);

      case 'shoot':
        this.timer -= dt;
        return this._decideShooter(dt, ctx);

      case 'sit':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.releaseBench();
          this.state = 'walk';
        }
        return { speed: 0, desiredYaw: null, sit: true };

      case 'hangout': {
        this.timer -= dt;
        let desiredYaw = null;
        if (this.pair) desiredYaw = Math.atan2(this.pair.b.pos.x - this.pos.x, this.pair.b.pos.z - this.pos.z);
        else if (ctx.playerPos && U.dist2(this.pos.x, this.pos.z, ctx.playerPos.x, ctx.playerPos.z) < 64) {
          desiredYaw = Math.atan2(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z);
        }
        if (this.timer <= 0) this.state = 'walk';
        return { speed: 0, desiredYaw };
      }

      case 'flee': {
        this.timer -= dt;
        const escapeVec = this.pos.clone().sub(this.threat);
        escapeVec.y = 0;
        if (escapeVec.lengthSq() < 0.01) {
          escapeVec.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        }
        const desiredYaw = Math.atan2(escapeVec.x, escapeVec.z) + Math.sin(this.t * 1.7) * 0.4;
        if (this.timer <= 0) {
          this.state = 'walk';
          this.place({
            x: this.pos.x,
            z: this.pos.z,
            block: this.nearestBlock(),
            side: Math.floor(Math.random() * 4)
          });
        }
        return { speed: 5.5, desiredYaw };
      }

      case 'chat': // stopped for a word with Lofi
        this.timer -= dt;
        if (this.timer <= 0 || Math.hypot(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z) > 7) this.state = 'walk';
        return { speed: 0, desiredYaw: Math.atan2(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z) };

      case 'beside':
      case 'gossip':
        return StreetLife.brain(this, ctx);

      case 'toseat':
        return StreetLife.toSeat(this, dt);

      case 'keeper':
        return Penalty.brain(this);

      case 'cower':
        this.timer -= dt;
        if (this.timer <= 0) this.scare(ctx.playerPos, 6);
        return { speed: 0, desiredYaw: null, handsUp: true };

      default: {
        const toTarget = this.target.clone().sub(this.pos);
        toTarget.y = 0;
        if (toTarget.length() < 0.8) this._advanceRoute();
        const desiredYaw = Math.atan2(toTarget.x, toTarget.z);
        let speed = this.walkSpeed * (this.crossing ? 1.4 : 1);
        if (this.crossing && ctx.carNear && ctx.carNear(this.pos, 7)) {
          speed = 0;
        }
        return { speed, desiredYaw };
      }
    }
  }

  _maybeAmbientChat(dt, playerPos) {
    if (this.kind !== 'civ' || !playerPos) return;
    if (this.state !== 'walk' && this.state !== 'sit' && this.state !== 'hangout') return;

    this.chatCd -= dt;
    if (this.chatCd <= 0 && !Speech.inCar() && U.dist2(this.pos.x, this.pos.z, playerPos.x, playerPos.z) < 20) {
      this.chatCd = 14 + Math.random() * 18;
      Speech.chat(this);
    }
  }

  _integrateLocomotion(dt, moveSpeed, desiredYaw, isSeated, playerPos, strafeSpeed = 0) {
    if (desiredYaw !== null && desiredYaw !== undefined) {
      this.yaw += U.wrap(desiredYaw - this.yaw) * U.damp(8, dt);
    }

    const totalSpeed = Math.hypot(moveSpeed, strafeSpeed);
    if (totalSpeed > 0.02) {
      const fwdX = Math.sin(this.yaw);
      const fwdZ = Math.cos(this.yaw);
      const rightX = fwdZ;
      const rightZ = -fwdX;
      this.pos.x += (fwdX * moveSpeed + rightX * strafeSpeed) * dt;
      this.pos.z += (fwdZ * moveSpeed + rightZ * strafeSpeed) * dt;

      const hit = World.collide(this.pos.x, this.pos.z, this.radius, this.pos.y + 0.5);
      if (hit.hit) {
        this.pos.x = hit.x;
        this.pos.z = hit.z;
        if (this.state === 'flee') this.yaw += 1.2;
        else if (this.state === 'walk') this._advanceRoute();
        else if (this.flankDir) this.flankDir = -this.flankDir;
      }
      if (World.inWater(this.pos.x, 0)) {
        this.pos.x = World.shoreX - 3;
        this.yaw += Math.PI;
      }
      stepFootprints(this, dt, totalSpeed, playerPos);
    }

    if (!isSeated) {
      resolveVehiclePush(this.pos, this.radius);
    }

    const groundY = World.groundAt(this.pos.x, this.pos.z);
    this.pos.y = groundY;
    this.mesh.position.set(this.pos.x, groundY, this.pos.z);
    const meshRot = this.mesh.rotation;
    meshRot.y = this.yaw;
  }

  // Somebody after Lofi who runs into a wall or a car goes sideways for a moment, then tries again,
  // each time further to the side.
  _stepAround(dt, intent) {
    if (this.state !== 'box' && this.state !== 'shoot') { this.stuckT = this.detourT = this.detours = 0; return; }
    if (this.detourT > 0) {
      this.detourT -= dt;
      intent.desiredYaw += this.detourSide * 1.45;
      intent.speed = 4.4;
      intent.strafeSpeed = 0;
      intent.aim = false;
      if (this.detourT <= 0) this.stuckT = 0;
      return;
    }
    const pushing = intent.speed > 2.5 && this.gained < intent.speed * 0.35;
    this.stuckT = pushing ? (this.stuckT || 0) + dt : Math.max(0, (this.stuckT || 0) - dt * 0.5);
    if (this.stuckT < 0.9) return;
    this.detours = (this.detours || 0) + 1;
    // The side with more room and a better view of him from there; the other one if that did not help
    const at = Game.focusPos(), look = (side) => {
      const a = intent.desiredYaw + side * 1.45, x = this.pos.x + Math.sin(a) * 6, z = this.pos.z + Math.cos(a) * 6;
      return World.segmentHit(this.pos.x, 1, this.pos.z, x, 1, z) + World.segmentHit(x, 1.5, z, at.x, 1.5, at.z);
    };
    if (this.detours % 3 === 0) this.detourSide = -this.detourSide;
    else if (this.detours % 3 === 1) this.detourSide = look(1) >= look(-1) ? 1 : -1;
    this.detourT = Math.min(3.5, 0.7 + this.detours * 0.45);
  }

  update(dt, ctx) {
    this.t += dt;
    if (this.dead) {
      this._tickDead(dt);
      return;
    }

    if (this.inCar) {
      return;
    }

    if (this.punchT > 0) this.punchT = Math.max(0, this.punchT - dt * 2.4);
    if (this.punchCd > 0) this.punchCd -= dt;
    if (this.blockingT > 0) this.blockingT = Math.max(0, this.blockingT - dt);

    if (this.state === 'knocked') { this._tickKnocked(dt, ctx); return; }

    const intent = this._evaluateBehavior(dt, ctx);
    this._stepAround(dt, intent);
    const speed = intent.speed || 0;
    const strafeSpeed = intent.strafeSpeed || 0;
    const desiredYaw = intent.desiredYaw !== undefined ? intent.desiredYaw : null;
    const aim = !!intent.aim;
    const handsUp = !!intent.handsUp;
    const boxGuard = !!intent.boxGuard;
    const sit = !!intent.sit;

    if (!this.pair) this._maybeAmbientChat(dt, ctx.playerPos);
    const fromX = this.pos.x, fromZ = this.pos.z;
    this._integrateLocomotion(dt, speed, desiredYaw, sit, ctx.playerPos, strafeSpeed);
    this.gained = Math.hypot(this.pos.x - fromX, this.pos.z - fromZ) / Math.max(dt, 1e-3);

    this.rig.gunKey = this.gun && this.gun.visible ? this.gun.userData.gunKey : null;
    this.rig.animate(dt, {
      talkAmt: Speech.mouth(this),
      speed: intent.stride !== undefined ? intent.stride : Math.hypot(speed, strafeSpeed),
      aim,
      aimPitch: 0,
      weapon: this.weaponKind || 'pistol',
      handsUp,
      boxGuard,
      punchT: this.punchT,
      punchCombo: this.punchCombo,
      sit,
      t: this.t
    });
  }
}
