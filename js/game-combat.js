// Frost City Combat, Damage, Wanted & Respawn Extension
// Loaded immediately after js/main.js; attaches ballistics, melee, crashes,
// blast shockwaves, run-over detection, and wasted/busted respawn onto Game.

(() => {
  const MAX_AIM_RANGE = 150;
  const PED_HIT_RADIUS = 0.42;
  const PED_HIT_HEIGHT = 1.85;
  const PED_HEADSHOT_Y = 1.52;
  const BARREL_HIT_RADIUS = 0.65;
  const BARREL_HIT_HEIGHT = 1.2;
  const SNOWMAN_HIT_RADIUS = 0.75;
  const SNOWMAN_HIT_HEIGHT = 1.7;
  const SHOTGUN_PELLETS = 6;
  const SHOTGUN_CONE_RAD = 0.055;

  function intersectPropCylinder(origin, rayDir, prop, radius, height, maxDist, kind) {
    if (!prop || !prop.alive) return null;
    const relX = prop.x - origin.x;
    const relZ = prop.z - origin.z;
    const horizLenSq = rayDir.x * rayDir.x + rayDir.z * rayDir.z;
    if (horizLenSq < 1e-8) return null;
    const dist = (relX * rayDir.x + relZ * rayDir.z) / horizLenSq;
    if (dist < 0.5 || dist > maxDist) return null;

    const hitDx = origin.x + rayDir.x * dist - prop.x;
    const hitDz = origin.z + rayDir.z * dist - prop.z;
    const localY = origin.y + rayDir.y * dist - prop.y;
    if (Math.hypot(hitDx, hitDz) < radius && localY >= -0.1 && localY <= height) {
      return { t: dist, kind, prop };
    }
    return null;
  }

  function intersectPedCapsule(origin, rayDir, ped, maxDist) {
    if (ped.dead) return null;
    const relX = ped.pos.x - origin.x;
    const relZ = ped.pos.z - origin.z;
    const horizLen = Math.hypot(rayDir.x, rayDir.z) || 1e-6;
    const dist = (relX * rayDir.x + relZ * rayDir.z) / (horizLen * horizLen);
    if (dist < 0.5 || dist > maxDist) return null;

    const hitDx = origin.x + rayDir.x * dist - ped.pos.x;
    const hitDz = origin.z + rayDir.z * dist - ped.pos.z;
    const localY = origin.y + rayDir.y * dist - ped.pos.y;
    if (Math.hypot(hitDx, hitDz) < PED_HIT_RADIUS && localY > 0 && localY < PED_HIT_HEIGHT) {
      const headshot = localY > PED_HEADSHOT_Y;
      return { t: dist, kind: 'ped', ped, head: headshot, headshot };
    }
    return null;
  }

  function intersectVehicleBox(origin, rayDir, veh, maxDist) {
    const sinNeg = Math.sin(-veh.yaw);
    const cosNeg = Math.cos(-veh.yaw);
    const dx = origin.x - veh.pos.x;
    const dz = origin.z - veh.pos.z;

    const localOrig = [dx * cosNeg + dz * sinNeg, origin.y - veh.pos.y, -dx * sinNeg + dz * cosNeg];
    const localDir = [rayDir.x * cosNeg + rayDir.z * sinNeg, rayDir.y, -rayDir.x * sinNeg + rayDir.z * cosNeg];
    const boxMin = [-veh.halfW, 0.2, -veh.halfL];
    const boxMax = [veh.halfW, veh.spec.roofY, veh.halfL];

    let enterT = 0;
    let exitT = maxDist;
    for (let axis = 0; axis < 3; axis++) {
      if (Math.abs(localDir[axis]) < 1e-6) {
        if (localOrig[axis] < boxMin[axis] || localOrig[axis] > boxMax[axis]) return null;
        continue;
      }
      let tMin = (boxMin[axis] - localOrig[axis]) / localDir[axis];
      let tMax = (boxMax[axis] - localOrig[axis]) / localDir[axis];
      if (tMin > tMax) {
        const swap = tMin;
        tMin = tMax;
        tMax = swap;
      }
      enterT = Math.max(enterT, tMin);
      exitT = Math.min(exitT, tMax);
      if (enterT > exitT) return null;
    }

    if (enterT > 0.5 && enterT < maxDist) {
      return { t: enterT, kind: 'car', car: veh };
    }
    return null;
  }

  function ensureDriveByFirearm(hero) {
    if (hero.weapon !== 'fist') return true;
    if (hero.owned.smg) {
      hero.selectWeapon('smg');
      return true;
    }
    if (hero.owned.pistol) {
      hero.selectWeapon('pistol');
      return true;
    }
    return false;
  }

  const combatModule = {
    // ---- Death, Arrest & Respawn ----

    respawn() {
      const wasArrested = this.deathKind === 'busted';
      Police.clear(true);
      this.player.dead = false;
      this.player.rig.dead = 0;
      this.hp = 100;
      if (wasArrested) this.player.armor = 0;

      const penalty = wasArrested ? 250 : 120;
      this.cash = Math.max(0, this.cash - penalty);

      const dropPoint = wasArrested
        ? new THREE.Vector3(World.lines[4] + 9.5, 0, World.lines[3] + 20)
        : new THREE.Vector3(World.lines[6] + 9.5, 0, World.lines[2] + 25);
      const hero = this.player;
      hero.pos.set(dropPoint.x, World.groundAt(dropPoint.x, dropPoint.z), dropPoint.z);
      hero.vel.set(0, 0, 0);

      PostFX.params.desaturate = 0;
      PostFX.params.fade = 0;
      this.timeScale = 1;
      this.hud.notify(wasArrested ? `Bail -$${penalty}. No car? Order a cab in Maps on your phone` : `Hospital -$${penalty}`);
      Env.hours = (6 + Env.hours) % 24;
    },

    wasted() {
      const hero = this.player;
      if (hero.dead) return;
      if (this.driving) { this.toggleCarForce(); }
      hero.dead = true;
      this.hp = 0;
      this.deathT = 0;
      this.deathKind = 'wasted';
      this.stats.wasted++;
      this.hud.banner('WASTED', '', 'wasted', 4.60);
      Sound.sting && Sound.sting('wasted');
      if (Missions.active) Missions.fail('Wasted');
    },

    busted() {
      const hero = this.player;
      if (hero.dead) return;
      if (this.driving) { this.toggleCarForce(); }
      hero.dead = true;
      this.deathT = 0;
      this.deathKind = 'busted';
      Speech.cop('bust', 20);
      this.stats.busted++;
      this.hud.banner('BUSTED', '', 'busted', 4.60);
      Sound.sting && Sound.sting('fail');
      if (Missions.active) Missions.fail('Busted');
    },

    dragOutArrest(officer, car) {
      const hero = this.player;
      if (hero.dead) return;
      const veh = car || this.currentCar;
      this.boarding = null;
      if (veh) {
        if (veh.openDoor) veh.openDoor(2.5);
        if (typeof Sound !== 'undefined') {
          if (Sound.carDoor) Sound.carDoor();
          if (Sound.punch) Sound.punch(true);
        }
        const sinY = Math.sin(veh.yaw);
        const cosY = Math.cos(veh.yaw);
        const sideClear = (veh.halfW || 1.0) + 1.15;
        const doorZ = veh.spec && veh.spec.cowl !== undefined ? (veh.spec.cowl - 0.55) : 0;
        const ejectX = veh.pos.x - cosY * sideClear + sinY * doorZ;
        const ejectZ = veh.pos.z + sinY * sideClear + cosY * doorZ;
        const clamped = World.collide(ejectX, ejectZ, hero.radius);
        hero.pos.set(clamped.x, World.groundAt(clamped.x, clamped.z), clamped.z);
        if (hero._pushOutOfCars) hero._pushOutOfCars([veh]);
        const finalHit = World.collide(hero.pos.x, hero.pos.z, hero.radius, hero.pos.y + 0.5);
        if (finalHit.hit) {
          hero.pos.set(finalHit.x, World.groundAt(finalHit.x, finalHit.z), finalHit.z);
        }
        hero.yaw = officer ? Math.atan2(officer.pos.x - hero.pos.x, officer.pos.z - hero.pos.z) : veh.yaw;
        hero.vel.set(-cosY * 2.8, 0, sinY * 2.8);
        hero.vy = 1.8;
        hero.onGround = false;
        hero.setVisible(true);
        if (hero.rig) hero.rig.dead = 0.85;
        veh.occupied = false;
        veh.speed *= 0.2;
        this.driving = false;
        this.currentCar = null;
      }
      Effects.shake = Math.max(Effects.shake, 0.35);
      this.busted();
    },

    // ---- Damage, Wanted & Crowd Reactions ----

    hurt(amount, attackerPos, ignoreArmor) {
      const hero = this.player;
      if (hero.dead || this.godMode || CabRide.inside || Penalty.playing) return;
      let remaining = amount;
      if (amount > 7) Speech.lofi('hurt', { chance: 0.35, every: 16 });
      if (hero.armor > 0 && !ignoreArmor) {
        const absorbed = Math.min(hero.armor, remaining * 0.7);
        hero.armor -= absorbed;
        remaining -= absorbed;
      }
      this.hp -= remaining;
      PostFX.params.flash = Math.min(0.55, PostFX.params.flash + remaining * 0.025);
      if (this.hp <= 0) { this.wasted(); }
    },

    onPedKilled(citizen) {
      if (!citizen.killedByPlayer) return;
      if (citizen.kind === 'cop') {
        Police.copDown();
      } else if (!citizen.missionEnemy) {
        Police.civilianDown();
      }
      const loot = U.randi(5, 40);
      if (typeof Pickups !== 'undefined' && typeof Pickups.drop === 'function') {
        Pickups.drop('cash', citizen.pos.x, citizen.pos.z, loot);
        const isArmed =
          citizen.kind === 'cop' ||
          citizen.role === 'cop' ||
          citizen.temper === 'shooter' ||
          Boolean(citizen.gun);
        if (isArmed) {
          const dropAngle = Math.random() * Math.PI * 2;
          Pickups.drop(
            'ammo',
            citizen.pos.x + Math.cos(dropAngle) * 0.65,
            citizen.pos.z + Math.sin(dropAngle) * 0.65,
            18
          );
        }
      } else {
        this.cash += loot;
      }
    },

    scarePeds(epicenter, radius, duration = 8) {
      for (const citizen of this.peds) {
        if (!citizen.dead && citizen.pos.distanceTo(epicenter) < radius) {
          citizen.scare(epicenter, duration);
        }
      }
    },

    // ---- Crashes, Explosions & Run-Over Collisions ----

    onCrash(veh, impactSpeed) {
      const listenerDist = veh.pos.distanceTo(this.focusPos());
      if (listenerDist < 80) {
        const loudness = U.clamp(impactSpeed / 20, 0.1, 1) * U.clamp(1 - listenerDist / 80, 0, 1);
        Sound.crash(loudness);
      }
      if (impactSpeed > 7 && listenerDist < 30) {
        const witness = this.peds.find((p) => !p.dead && !p.inCar && p.state === 'walk' && p.pos.distanceTo(veh.pos) < 16);
        if (!(veh === this.currentCar && Speech.lofi('crash', { chance: 0.5, every: 14 })) && witness) witness.say('crash', 0.7);
      }
      if (veh === this.currentCar) {
        Effects.shake = Math.max(Effects.shake, U.clamp(impactSpeed / 25, 0.1, 0.8));
        if (impactSpeed > 18) this.hurt((impactSpeed - 18) * 1.2, null, true);
      }
      const sparkCount = Math.min(12, impactSpeed);
      for (let i = 0; i < sparkCount; i++) {
        Effects.glow.emit(
          veh.pos.x, veh.pos.y + 0.6, veh.pos.z,
          (Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8,
          0.3, 0.1, 0.03, 6, 3.5, 1, 1, 1, 14
        );
      }
    },

    onExplosion(blastPos, sourceCar) {
      Effects.explosion(blastPos);
      // A driver who did not get out in time is caught by the blast below
      if (sourceCar && sourceCar.hasDriver) {
        const driver = Traffic.pullDriver(sourceCar);
        if (driver) driver.killedByPlayer = !!sourceCar.lastHitByPlayer;
      }
      const focusDist = blastPos.distanceTo(this.focusPos());
      Sound.explosion(focusDist);
      Effects.shake = Math.max(Effects.shake, U.clamp(1.4 - focusDist / 40, 0, 1.2));

      for (const veh of [...this.cars, ...Police.cars]) {
        if (veh === sourceCar || veh.destroyed) continue;
        const dist = veh.pos.distanceTo(blastPos);
        if (dist < 8) {
          if (sourceCar && sourceCar.lastHitByPlayer) veh.lastHitByPlayer = true;
          veh.damage((8 - dist) * 14);
          Traffic.alarm(veh, blastPos, 'shot');
          const vel = veh.velocity();
          vel.x += ((veh.pos.x - blastPos.x) / dist) * 6;
          vel.z += ((veh.pos.z - blastPos.z) / dist) * 6;
          veh.setVelocity(vel.x, vel.z);
        }
      }

      for (const actor of [...this.peds, ...Police.cops]) {
        const dist = actor.pos.distanceTo(blastPos);
        if (dist < 9) {
          const fling = new THREE.Vector3(((actor.pos.x - blastPos.x) / dist) * 9, 7, ((actor.pos.z - blastPos.z) / dist) * 9);
          actor.hit(200, blastPos, fling);
        } else if (dist < 40) {
          actor.scare(blastPos, 10);
        }
      }

      if (focusDist < 8) this.hurt((8 - focusDist) * 16, blastPos, true);
      if (sourceCar === this.currentCar) this.toggleCarForce();
      if (sourceCar && sourceCar.lastHitByPlayer && sourceCar.isPolice) Police.add(1);
    },

    checkRunOver() {
      const vehicles = this.cars.concat(Police.cars);
      const actors = this.peds.concat(Police.cops);

      for (const veh of vehicles) {
        const vehSpeed = Math.hypot(veh.speed, veh.vlat);
        if (vehSpeed < 2.5) continue;
        const fwdX = Math.sin(veh.yaw);
        const fwdZ = Math.cos(veh.yaw);

        for (const actor of actors) {
          if (actor.dead || actor.state === 'knocked' || actor.inCar) continue;
          const relX = actor.pos.x - veh.pos.x;
          const relZ = actor.pos.z - veh.pos.z;
          const along = relX * fwdX + relZ * fwdZ;
          const across = Math.abs(relX * fwdZ - relZ * fwdX);
          if (Math.abs(along) < veh.halfL + 0.3 && across < veh.halfW + 0.35) {
            const vel = veh.velocity();
            const knockVec = new THREE.Vector3(
              vel.x * 0.75 + (Math.random() - 0.5) * 2,
              4.2 + vehSpeed * 0.22,
              vel.z * 0.75 + (Math.random() - 0.5) * 2
            );
            if (veh === this.currentCar) actor.killedByPlayer = true;
            actor.hit(vehSpeed > 7 ? 200 : vehSpeed * 7, veh.pos, knockVec);
            if (typeof Effects !== 'undefined' && Effects.blood) {
              Effects.blood(new THREE.Vector3(actor.pos.x, actor.pos.y + 1.0, actor.pos.z), 10);
            }
            Sound.punch(vehSpeed > 7);
            if (Sound.crash && (veh === this.currentCar || veh.pos.distanceTo(this.focusPos()) < 45)) {
              Sound.crash(0.35);
            }
            if (veh === this.currentCar) {
              veh.speed *= 0.92;
              Effects.shake = Math.max(Effects.shake, 0.22);
              if (actor.kind === 'cop' && Police.wanted < 2) Police.add(1);
            }
          }
        }
      }

      // Check pedestrian player struck by moving traffic
      if (!this.driving && !this.player.dead) {
        for (const veh of vehicles) {
          const vehSpeed = Math.hypot(veh.speed, veh.vlat);
          if (vehSpeed < 5) continue;
          const relX = this.player.pos.x - veh.pos.x;
          const relZ = this.player.pos.z - veh.pos.z;
          const fwdX = Math.sin(veh.yaw);
          const fwdZ = Math.cos(veh.yaw);
          if (Math.abs(relX * fwdX + relZ * fwdZ) < veh.halfL + 0.2 && Math.abs(relX * fwdZ - relZ * fwdX) < veh.halfW + 0.3) {
            this.hurt(vehSpeed * 2.2, veh.pos, true);
            const vel = veh.velocity();
            this.player.vel.set(vel.x * 0.8, 0, vel.z * 0.8);
            this.player.vy = 5;
            this.player.onGround = false;
          }
        }
      }
    },

    // ---- Patrol Ballistics & Player Combat ----

    copShoot(officer, landed) {
      if (officer.kind === 'cop') Police.shotAt = Speech.time();
      const origin = officer.gun
        ? officer.gun.userData.muzzle.getWorldPosition(new THREE.Vector3())
        : officer.pos.clone().setY(officer.pos.y + 1.4);
      const targetPt = this.focusPos().clone();
      targetPt.y += this.driving ? 0.8 : 1.2;
      if (!landed) {
        targetPt.x += (Math.random() - 0.5) * 3;
        targetPt.y += Math.random() * 1.5;
        targetPt.z += (Math.random() - 0.5) * 3;
      }
      Effects.muzzle(origin, targetPt.clone().sub(origin).normalize());
      Effects.tracer(origin, targetPt);
      Sound.shot('pistol', origin.distanceTo(this.focusPos()));
      if (landed) {
        if (this.driving) this.currentCar.damage(4);
        else this.hurt(9, origin);
      }
    },

    heliShoot(origin, landed) {
      const targetPt = this.focusPos().clone();
      targetPt.y += 1;
      if (!landed) {
        targetPt.x += (Math.random() - 0.5) * 4;
        targetPt.z += (Math.random() - 0.5) * 4;
      }
      Effects.tracer(origin, targetPt);
      Sound.shot('smg', origin.distanceTo(targetPt));
      if (landed) {
        if (this.driving) this.currentCar.damage(6);
        else this.hurt(12, origin);
      }
    },

    punch() {
      const hero = this.player;
      const comboStep = hero.triggerPunch();
      Sound.punch(comboStep === 2);
      Lesson.punched();
      const faceX = Math.sin(hero.yaw);
      const faceZ = Math.cos(hero.yaw);
      const strikeDmg = comboStep === 2 ? WEAPONS.fist.damage * 1.75 : WEAPONS.fist.damage;
      const pushForce = comboStep === 2 ? 5.2 : 3.0;

      for (const target of [...this.peds, ...Police.cops]) {
        if (target.dead) continue;
        const dx = target.pos.x - hero.pos.x;
        const dz = target.pos.z - hero.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.9 && (dx * faceX + dz * faceZ) / (dist || 1) > 0.35) {
          // Skilled boxers can occasionally sidestep dodge light swings
          if (target.state === 'box' && comboStep !== 2 && (target.dodgeT || 0) <= 0 && Math.random() < 0.22) {
            target.dodgeT = 0.28;
            target.dodgeDir = Math.random() < 0.5 ? 1 : -1;
            break;
          }

          const wasBlocking = (target.blockingT || 0) > 0;
          const isGuardBreak = wasBlocking && comboStep === 2;
          const knockVec = (!wasBlocking || isGuardBreak)
            ? new THREE.Vector3(faceX * pushForce, comboStep === 2 ? 3.2 : 2.0, faceZ * pushForce)
            : null;
          target.killedByPlayer = true;
          target.hit(strikeDmg, hero.pos, knockVec);
          if (isGuardBreak && this.hud) {
            this.hud.notify('GUARD BROKEN!');
            if (this.hud.flashHit) this.hud.flashHit(true);
          } else if (this.hud && this.hud.flashHit) {
            this.hud.flashHit(comboStep === 2);
          }

          // Rally a nearby street fighter buddy within 10m if brawling
          if (target.kind === 'civ' && target.temper === 'boxer') {
            for (const ally of this.peds) {
              if (ally === target || ally.dead || ally.temper !== 'boxer' || ally.state === 'box') continue;
              if (U.dist2(ally.pos.x, ally.pos.z, target.pos.x, target.pos.z) < 100) {
                ally.state = 'box';
                ally.timer = 18;
                if (ally.say) ally.say('box', 0.6);
                break;
              }
            }
          }

          if (typeof Effects !== 'undefined') {
            Effects.shake = Math.max(Effects.shake, comboStep === 2 ? 0.14 : 0.08);
            if (Effects.glow) {
              const hitX = (hero.pos.x + target.pos.x) * 0.5;
              const hitY = target.pos.y + 1.25;
              const hitZ = (hero.pos.z + target.pos.z) * 0.5;
              const sparkCount = comboStep === 2 ? 9 : 5;
              for (let k = 0; k < sparkCount; k++) {
                Effects.glow.emit(
                  hitX, hitY, hitZ,
                  (Math.random() - 0.5) * 4.5, 1.2 + Math.random() * 2.5, (Math.random() - 0.5) * 4.5,
                  0.22, 0.14, 0.04,
                  wasBlocking && !isGuardBreak ? 0.45 : 1.0,
                  wasBlocking && !isGuardBreak ? 0.85 : 0.92,
                  wasBlocking && !isGuardBreak ? 1.0 : 0.72,
                  1.0, 1.5
                );
              }
            }
          }
          if (target.kind === 'cop' && Police.wanted < 1) Police.add(1);
          break;
        }
      }
    },

    aimRay(maxRange, customDir) {
      const range = maxRange > 0 ? maxRange : MAX_AIM_RANGE;
      const origin = this.camera.position.clone();
      const rayDir = new THREE.Vector3();
      if (customDir) {
        rayDir.copy(customDir).normalize();
      } else {
        this.camera.getWorldDirection(rayDir);
      }

      let nearest = { t: range, kind: 'none' };

      const wallDist = World.segmentHit(
        origin.x, origin.y, origin.z,
        origin.x + rayDir.x * range,
        origin.y + rayDir.y * range,
        origin.z + rayDir.z * range
      ) * range;
      if (wallDist < nearest.t) nearest = { t: wallDist, kind: 'wall' };

      if (rayDir.y < -0.001) {
        const groundT = (World.groundAt(origin.x, origin.z) - origin.y) / rayDir.y;
        if (groundT > 0 && groundT < nearest.t) nearest = { t: groundT, kind: 'ground' };
      }

      for (const citizen of this.peds) {
        const hit = intersectPedCapsule(origin, rayDir, citizen, nearest.t);
        if (hit) nearest = hit;
      }
      for (const officer of Police.cops) {
        const hit = intersectPedCapsule(origin, rayDir, officer, nearest.t);
        if (hit) nearest = hit;
      }
      for (const veh of [...this.cars, ...Police.cars]) {
        if (veh === this.currentCar || veh.sunk) continue;
        const hit = intersectVehicleBox(origin, rayDir, veh, nearest.t);
        if (hit) nearest = hit;
      }

      if (typeof FrostProps !== 'undefined') {
        if (FrostProps.barrels) {
          for (const barrel of FrostProps.barrels) {
            const hit = intersectPropCylinder(
              origin, rayDir, barrel, BARREL_HIT_RADIUS, BARREL_HIT_HEIGHT, nearest.t, 'barrel'
            );
            if (hit) {
              hit.barrel = barrel;
              nearest = hit;
            }
          }
        }
        if (FrostProps.snowmen) {
          for (const snowman of FrostProps.snowmen) {
            const hit = intersectPropCylinder(
              origin, rayDir, snowman, SNOWMAN_HIT_RADIUS, SNOWMAN_HIT_HEIGHT, nearest.t, 'snowman'
            );
            if (hit) {
              hit.snowman = snowman;
              nearest = hit;
            }
          }
        }
      }

      // Check tutorial targets against full range (never blocked by the table itself or hip-fire ground tilt)
      const bottleMaxT = nearest.kind === 'ped' || nearest.kind === 'car' ? nearest.t : range;
      for (const bottle of Lesson.bottles) {
        if (!bottle.alive) continue;
        // Generous beginner-friendly hitbox for tutorial targets (especially on mobile touch).
        const hit = intersectPropCylinder(origin, rayDir, bottle, 0.95, 1.6, bottleMaxT, 'bottle');
        if (hit && hit.t <= bottleMaxT) nearest = hit;
      }
      // Extra beginner aim-assist cone for tutorial targets if the ray missed slightly
      if (nearest.kind !== 'bottle' && Lesson.active && Lesson.bottles.length) {
        let bestDot = 0.945; // ~19 degree forgiving cone
        let bestBottle = null;
        let bestT = bottleMaxT;
        const toTarget = new THREE.Vector3();
        for (const bottle of Lesson.bottles) {
          if (!bottle.alive) continue;
          toTarget.set(bottle.x - origin.x, (bottle.y + 0.55) - origin.y, bottle.z - origin.z);
          const dist = toTarget.length();
          if (dist < 0.15 || dist > 55 || dist > bottleMaxT) continue;
          const dot = toTarget.dot(rayDir) / dist;
          if (dot > bestDot) { bestDot = dot; bestBottle = bottle; bestT = dist; }
        }
        if (bestBottle) nearest = { t: bestT, kind: 'bottle', prop: bestBottle };
      }

      nearest.point = origin.clone().addScaledVector(rayDir, nearest.t);
      nearest.dir = rayDir;
      return nearest;
    },

    _applyShotHit(shotHit, shotDir, damage, hero) {
      if (shotHit.kind === 'ped') {
        const victim = shotHit.ped;
        victim.killedByPlayer = true;
        const isThug = !!victim.missionEnemy; // the patrol does not protect Black Ice
        const isHead = Boolean(shotHit.head || shotHit.headshot);
        const dmg = damage * (isHead ? 3 : 1);
        Effects.blood(shotHit.point, 8);
        if (Police.wanted < 1 && !isThug) Police.add(1);
        const deathImpulse = victim.health - dmg <= 0
          ? new THREE.Vector3(shotDir.x * 3, 1.5, shotDir.z * 3)
          : null;
        victim.hit(dmg, hero.pos, deathImpulse);
        if (victim.kind === 'cop' && !victim.dead && Police.wanted < 2) Police.add(1);
        return { hit: true, headshot: isHead };
      }

      if (shotHit.kind === 'car') {
        shotHit.car.lastHitByPlayer = true;
        shotHit.car.damage(damage * 0.35);
        Effects.impact(shotHit.point, shotDir.clone().negate(), 'metal');
        Traffic.alarm(shotHit.car, hero.pos, 'shot');
        if (shotHit.car.isPolice && Police.wanted < 2) Police.add(1);
        return { hit: true, headshot: false };
      }

      if (shotHit.kind === 'barrel') {
        const barrel = shotHit.barrel || shotHit.prop;
        if (barrel && barrel.alive) {
          if (typeof FrostProps !== 'undefined' && typeof FrostProps.detonateBarrel === 'function') {
            FrostProps.detonateBarrel(barrel, this);
          } else {
            barrel.alive = false;
            if (barrel.mesh) barrel.mesh.visible = false;
            barrel.respawn = 55;
            this.onExplosion(new THREE.Vector3(barrel.x, barrel.y + 0.6, barrel.z));
            if (typeof FrostProps !== 'undefined' && FrostProps.dispatch) {
              FrostProps.dispatch(this, `Explosion reported near ${World.zoneName(barrel.x, barrel.z)}!`);
            }
          }
        }
        return { hit: false, headshot: false };
      }

      if (shotHit.kind === 'bottle') { Lesson.shatter(shotHit.prop); return { hit: true, headshot: false }; }

      if (shotHit.kind === 'snowman') {
        const snowman = shotHit.snowman || shotHit.prop;
        if (snowman && snowman.alive) {
          snowman.alive = false;
          if (snowman.mesh) snowman.mesh.visible = false;
          snowman.respawn = 40;
          if (typeof Effects !== 'undefined' && Effects.tireSmoke) {
            for (let k = 0; k < 10; k++) {
              Effects.tireSmoke(new THREE.Vector3(snowman.x, snowman.y + 0.6, snowman.z), 1.0);
            }
          }
          if (typeof Sound !== 'undefined' && Sound.punch) Sound.punch();
        }
        return { hit: false, headshot: false };
      }

      if (shotHit.kind !== 'none') {
        Effects.impact(shotHit.point, shotDir.clone().negate(), 'wall');
      }
      return { hit: false, headshot: false };
    },

    updateCombat(dt) {
      const hero = this.player;
      const equipped = WEAPONS[hero.weapon];
      const prevCd = this.fireCd || 0;
      this.fireCd = Math.max(0, prevCd - dt);
      this.aiming = !this.driving && !hero.dead && (this.mouse.right || (this.mouse.left && hero.weapon !== 'fist'));
      this.aimTarget = null; // cleared until aimRay locks onto a ped

      if (this.aiming && hero.weapon !== 'fist') {
        const sightHit = this.aimRay(equipped.range);
        this.lastAim = sightHit;
        this.aimTarget = sightHit.kind === 'ped' ? sightHit.ped : null;

        // Stick-up mugging when aiming a firearm at a civilian
        if (sightHit.kind === 'ped' && this.mouse.right) {
          sightHit.ped.handsUp(1.5);
          if (!sightHit.ped.mugged && sightHit.ped.kind !== 'cop') {
            sightHit.ped.mugged = true;
            const droppedCash = 25 + Math.floor(Math.random() * 55);
            this.cash += droppedCash;
            Sound.sting('cash');
            this.hud.notify(`Hold-up! Ped dropped +$${droppedCash}`);
          }
        }
      }

      const firePressed = this.mouse.left && (equipped.auto || !this.triggerHeld);
      this.triggerHeld = !!this.mouse.left;
      if (!firePressed || this.fireCd > 0 || hero.dead) return;

      if (this.driving && !ensureDriveByFirearm(hero)) return;

      const activeWeapon = WEAPONS[hero.weapon];
      if (hero.weapon === 'fist') {
        this.fireCd = activeWeapon.rate;
        this.punch();
        return;
      }

      if (hero.clip[hero.weapon] <= 0) {
        if (hero.ammo[hero.weapon] > 0) {
          const reloadCount = Math.min(activeWeapon.clip, hero.ammo[hero.weapon]);
          hero.clip[hero.weapon] = reloadCount;
          hero.ammo[hero.weapon] -= reloadCount;
          hero.reloadT = 1.05;
          if (typeof Sound !== 'undefined' && Sound.reload) Sound.reload();
          this.fireCd = 1.05;
          this.hud.notify('Reloading...');
        } else {
          this.hud.notify('Out of ammo');
          this.fireCd = 0.5;
        }
        return;
      }

      hero.clip[hero.weapon]--;
      this.fireCd = activeWeapon.rate;
      hero.recoil = 1.0;
      this.lastShotAt = this.elapsed;

      const muzzlePos = this.driving
        ? this.currentCar.pos.clone().add(new THREE.Vector3(0, 1.35, 0))
        : hero.muzzleWorld();

      this.camRecoil = (this.camRecoil || 0) + (
        hero.weapon === 'smg' ? 0.012 : hero.weapon === 'shotgun' ? 0.048 : 0.03
      );
      if (!Lesson.active) this.scarePeds(hero.pos, 45, 9);

      const inThugFight = this.peds.some((p) => p.missionEnemy && !p.dead && p.pos.distanceTo(hero.pos) < 45);
      if (Police.wanted === 0 && !inThugFight && !Lesson.active && Police.cops.some((c) => !c.dead && c.pos.distanceTo(hero.pos) < 40)) {
        Police.add(1);
      }

      if (hero.weapon === 'shotgun') {
        const baseForward = new THREE.Vector3();
        this.camera.getWorldDirection(baseForward);
        const worldUp = new THREE.Vector3(0, 1, 0);
        const rightAxis = new THREE.Vector3().crossVectors(baseForward, worldUp);
        if (rightAxis.lengthSq() < 1e-6) rightAxis.set(1, 0, 0);
        else rightAxis.normalize();
        const upAxis = new THREE.Vector3().crossVectors(rightAxis, baseForward).normalize();

        Effects.muzzle(muzzlePos, baseForward);
        Sound.shot(hero.weapon);

        const pelletDamage = Math.round(activeWeapon.damage / 5);
        let anyHit = false;
        let anyHeadshot = false;

        for (let p = 0; p < SHOTGUN_PELLETS; p++) {
          const spreadX = (Math.random() - 0.5) * 2 * SHOTGUN_CONE_RAD;
          const spreadY = (Math.random() - 0.5) * 2 * SHOTGUN_CONE_RAD;
          const pelletDir = baseForward
            .clone()
            .addScaledVector(rightAxis, spreadX)
            .addScaledVector(upAxis, spreadY)
            .normalize();
          const pelletHit = this.aimRay(activeWeapon.range, pelletDir);
          const tracerDir = pelletHit.point.clone().sub(muzzlePos).normalize();
          Effects.tracer(muzzlePos, pelletHit.point);
          const outcome = this._applyShotHit(pelletHit, tracerDir, pelletDamage, hero);
          if (outcome.hit) {
            anyHit = true;
            if (outcome.headshot) anyHeadshot = true;
          }
        }

        if (anyHit && this.hud && this.hud.flashHit) {
          this.hud.flashHit(anyHeadshot);
        }
        return;
      }

      const shotHit = this.aimRay(activeWeapon.range);
      const dispersion = activeWeapon.spread * (this.mouse.right ? 1 : 2.2);
      shotHit.point.x += (Math.random() - 0.5) * dispersion * shotHit.t;
      shotHit.point.y += (Math.random() - 0.5) * dispersion * shotHit.t;

      const shotDir = shotHit.point.clone().sub(muzzlePos).normalize();
      Effects.muzzle(muzzlePos, shotDir);
      Effects.tracer(muzzlePos, shotHit.point);
      Sound.shot(hero.weapon);

      const outcome = this._applyShotHit(shotHit, shotDir, activeWeapon.damage, hero);
      if (outcome.hit && this.hud && this.hud.flashHit) {
        this.hud.flashHit(outcome.headshot);
      }
    }
  };

  Object.assign(Game, combatModule);
})();
