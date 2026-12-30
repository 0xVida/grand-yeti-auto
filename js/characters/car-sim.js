// Frost City vehicle dynamics: arcade-drift handling, ice traction, ramps, damage, and car-to-car impulses.

const TRAFFIC_WEIGHTS = [
  ['sedan', 38.0],
  ['suv', 22.0],
  ['taxi', 14.0],
  ['van', 12.5],
  ['muscle', 10.0],
  ['sport', 2.1],
  ['coupe', 0.55],
  ['rally', 0.45],
  ['hyper', 0.25],
  ['apex', 0.15]
];
const TWO_SEATER_TYPES = new Set(['sport', 'coupe', 'hyper', 'apex']);
const GEAR_THRESHOLDS = [0, 0.18, 0.34, 0.52, 0.72, 1.01];

function pickTrafficClass() {
  let roll = Math.random() * 100;
  for (let i = 0; i < TRAFFIC_WEIGHTS.length; i++) {
    roll -= TRAFFIC_WEIGHTS[i][1];
    if (roll <= 0) return TRAFFIC_WEIGHTS[i][0];
  }
  return 'sedan';
}

// Resolve overlapping hulls between two vehicles via 3-circle swept checks and impulse exchange.
function collideCars(first, second) {
  const radA = first.halfW + 0.1;
  const radB = second.halfW + 0.1;
  const spanA = first.halfL - first.halfW;
  const spanB = second.halfL - second.halfW;

  const sinA = Math.sin(first.yaw);
  const cosA = Math.cos(first.yaw);
  const sinB = Math.sin(second.yaw);
  const cosB = Math.cos(second.yaw);

  let contact = null;
  let deepest = 0;
  const probesA = [spanA, 0, -spanA];
  const probesB = [spanB, 0, -spanB];

  for (let i = 0; i < 3; i++) {
    const ax = first.pos.x + sinA * probesA[i];
    const az = first.pos.z + cosA * probesA[i];
    for (let j = 0; j < 3; j++) {
      const bx = second.pos.x + sinB * probesB[j];
      const bz = second.pos.z + cosB * probesB[j];
      const dx = bx - ax;
      const dz = bz - az;
      const dist = Math.hypot(dx, dz);
      const overlap = radA + radB - dist;
      if (overlap > deepest && dist > 1e-4) {
        deepest = overlap;
        contact = { nx: dx / dist, nz: dz / dist, pen: overlap };
      }
    }
  }

  if (!contact) return 0;

  const massA = first.spec.mass;
  const massB = second.spec.mass;
  const massSum = massA + massB;

  first.pos.x -= (contact.nx * contact.pen * massB) / massSum;
  first.pos.z -= (contact.nz * contact.pen * massB) / massSum;
  second.pos.x += (contact.nx * contact.pen * massA) / massSum;
  second.pos.z += (contact.nz * contact.pen * massA) / massSum;

  const velA = first.velocity();
  const velB = second.velocity();
  const closingSpeed = (velB.x - velA.x) * contact.nx + (velB.z - velA.z) * contact.nz;
  if (closingSpeed >= 0) return 0;

  const impulse = (-1.3 * closingSpeed) / (1 / massA + 1 / massB);
  velA.x -= (impulse / massA) * contact.nx;
  velA.z -= (impulse / massA) * contact.nz;
  velB.x += (impulse / massB) * contact.nx;
  velB.z += (impulse / massB) * contact.nz;

  first.setVelocity(velA.x, velA.z);
  second.setVelocity(velB.x, velB.z);
  first.yawRate += (Math.random() - 0.5) * -closingSpeed * 0.08;
  second.yawRate += (Math.random() - 0.5) * -closingSpeed * 0.08;
  first.updateTransform();
  second.updateTransform();
  return -closingSpeed;
}

class Vehicle {
  constructor(worldScene, x, z, yaw = 0, paintColor, vehicleType) {
    this.type = vehicleType || (paintColor === undefined ? pickTrafficClass() : 'sport');
    const spec = (this.spec = VEHICLE_TYPES[this.type]);

    let chosenColor = paintColor;
    if (this.type === 'taxi') chosenColor = 0xf6c445;
    else if (this.type === 'police') chosenColor = 0x101317;
    else if (chosenColor === undefined) chosenColor = U.pick(CAR_COLORS);

    this.color = chosenColor;
    this.scene = worldScene;
    this.buildModel(chosenColor);
    worldScene.add(this.mesh);

    const startY = World.groundAt ? World.groundAt(x, z) : 0;
    Object.assign(this, {
      pos: new THREE.Vector3(x, startY, z),
      yaw,
      speed: 0,
      vlat: 0,
      yawRate: 0,
      steer: 0,
      vy: 0,
      airborne: false,
      maxSpeed: spec.maxSpeed,
      radius: Math.max(2.2, spec.L * 0.5),
      halfW: spec.W * 0.5,
      halfL: spec.L * 0.5,
      occupied: false,
      health: 100,
      destroyed: false,
      nitro: 1.0,
      boosting: false,
      rpm: 0,
      gear: 1,
      slip: 0,
      braking: false,
      pitch: 0,
      roll: 0,
      pitchV: 0,
      rollV: 0,
      prevSpeed: 0,
      prevLat: 0,
      lightsOn: false,
      doorAngle: 0,
      doorTarget: 0,
      doorTimer: 0,
      doorAngleR: 0,
      doorTargetR: 0,
      doorTimerR: 0,
      passengers: [],
      maxPassengers: TWO_SEATER_TYPES.has(this.type) ? 1 : 3
    });

    this._applyPose();
  }

  buildModel(paintHex) {
    VehicleKit.assemble(this, paintHex);
  }

  get speedKmh() {
    return Math.abs(this.speed) * 3.6;
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  velocity(target = new THREE.Vector3()) {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    return target.set(sy * this.speed + cy * this.vlat, this.vy, cy * this.speed - sy * this.vlat);
  }

  setVelocity(velX, velZ) {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    this.speed = velX * sy + velZ * cy;
    this.vlat = velX * cy - velZ * sy;
  }

  dispose() {
    const worldScene = this.scene;
    worldScene.remove(this.mesh);
    this.paint.dispose();
    this.tailMat.dispose();
    if (this.revMat) this.revMat.dispose();
    if (this.tailCoronaMat) this.tailCoronaMat.dispose();
    if (this.barRedCoronaMat) this.barRedCoronaMat.dispose();
    if (this.barBlueCoronaMat) this.barBlueCoronaMat.dispose();
    if (this.crackOverlay && this.crackOverlay.material) {
      this.crackOverlay.material.dispose();
    }
  }

  _refreshVisuals(inputState) {
    this.updateLights(inputState);
    this._applyPose();
  }

  openDoor(holdSec = 0.85, angle = 1.05, side = 'left') {
    const clamped = U.clamp(angle, 0, 1.1);
    if (side === 'left' || side === 'both') {
      this.doorTarget = clamped;
      this.doorTimer = Math.max(this.doorTimer || 0, holdSec);
    }
    if (side === 'right' || side === 'both') {
      this.doorTargetR = clamped;
      this.doorTimerR = Math.max(this.doorTimerR || 0, holdSec);
    }
  }

  stepDoor(dt) {
    const movingFast = Math.abs(this.speed) > 4;

    if (this.doorTimer > 0) {
      this.doorTimer -= dt;
      if (this.doorTimer <= 0) {
        this.doorTimer = 0;
        this.doorTarget = 0;
      }
    }
    if (movingFast && this.doorTarget > 0) {
      this.doorTarget = 0;
      this.doorTimer = 0;
    }
    const rateL = this.doorTarget > this.doorAngle ? 12 : 9;
    this.doorAngle += (this.doorTarget - this.doorAngle) * U.damp(rateL, dt);
    if (Math.abs(this.doorAngle - this.doorTarget) < 0.002) {
      this.doorAngle = this.doorTarget;
    }
    if (this.doorPivotL) {
      this.doorPivotL.rotation.y = this.doorAngle;
      this.doorPivotL.visible = this.doorAngle > 0.02;
    }

    if (this.doorTimerR > 0) {
      this.doorTimerR -= dt;
      if (this.doorTimerR <= 0) {
        this.doorTimerR = 0;
        this.doorTargetR = 0;
      }
    }
    if (movingFast && this.doorTargetR > 0) {
      this.doorTargetR = 0;
      this.doorTimerR = 0;
    }
    const rateR = this.doorTargetR > this.doorAngleR ? 12 : 9;
    this.doorAngleR += (this.doorTargetR - this.doorAngleR) * U.damp(rateR, dt);
    if (Math.abs(this.doorAngleR - this.doorTargetR) < 0.002) {
      this.doorAngleR = this.doorTargetR;
    }
    if (this.doorPivotR) {
      this.doorPivotR.rotation.y = -this.doorAngleR;
      this.doorPivotR.visible = this.doorAngleR > 0.02;
    }
  }

  seatOffset(slot = 0) {
    const seatY = this.spec.c + 0.16;
    const frontZ = this.spec.cowl - 0.56;
    const rearZ = this.spec.cowl - 1.32;
    const latX = this.halfW * 0.42;
    if (slot === 1) return new THREE.Vector3(-latX, seatY, rearZ);
    if (slot === 2) return new THREE.Vector3(latX, seatY, rearZ);
    return new THREE.Vector3(latX, seatY, frontZ);
  }

  boardPassenger(ped) {
    if (!ped || ped.dead || this.destroyed || this.sunk) return false;
    if (this.passengers.includes(ped)) return true;
    if (this.passengers.length >= this.maxPassengers) return false;

    const usedSlots = new Set(this.passengers.map((p) => p.seatSlot));
    let freeSlot = 0;
    while (freeSlot < this.maxPassengers && usedSlots.has(freeSlot)) freeSlot++;

    if (ped.releaseBench) ped.releaseBench();
    ped.inCar = this;
    ped.seatSlot = freeSlot;
    this.passengers.push(ped);
    this.openDoor(0.9, 1.05, 'right');
    this._syncPassengers();
    return true;
  }

  ejectPassengers() {
    if (!this.passengers || !this.passengers.length) return;
    this.openDoor(1.1, 1.05, 'right');
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const sideOff = this.halfW + 1.05;

    for (let i = 0; i < this.passengers.length; i++) {
      const ped = this.passengers[i];
      if (!ped) continue;
      const zOff = (this.spec.cowl - 0.58) - i * 0.85;
      const wx = this.pos.x + cy * sideOff + sy * zOff;
      const wz = this.pos.z - sy * sideOff + cy * zOff;
      const clamped = World.collide ? World.collide(wx, wz, ped.radius || 0.4) : { x: wx, z: wz };
      const wy = World.groundAt ? World.groundAt(clamped.x, clamped.z) : this.pos.y;
      ped.inCar = null;
      ped.seatSlot = -1;
      ped.pos.set(clamped.x, wy, clamped.z);
      ped.yaw = this.yaw;
      if (ped.mesh) {
        ped.mesh.position.copy(ped.pos);
        ped.mesh.rotation.set(0, ped.yaw, 0);
        ped.mesh.visible = true;
      }
    }
    this.passengers.length = 0;
  }

  _syncPassengers() {
    if (!this.passengers || !this.passengers.length) return;
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    for (let i = this.passengers.length - 1; i >= 0; i--) {
      const ped = this.passengers[i];
      if (!ped || ped.dead) {
        if (ped) {
          ped.inCar = null;
          ped.seatSlot = -1;
        }
        this.passengers.splice(i, 1);
        continue;
      }
      const off = this.seatOffset(ped.seatSlot || 0);
      const wx = this.pos.x + cy * off.x + sy * off.z;
      const wy = this.pos.y + off.y;
      const wz = this.pos.z - sy * off.x + cy * off.z;
      ped.pos.set(wx, wy, wz);
      ped.yaw = this.yaw;
      if (ped.mesh) {
        ped.mesh.position.set(wx, wy, wz);
        ped.mesh.rotation.set(this.pitch, this.yaw, this.roll);
        // Hide seated passenger inside closed-roof cabin (matches driver) so heads/horns never clip through the roof
        ped.mesh.visible = false;
      }
    }
  }

  driverDoorPos(outOffset = 1.05, target = new THREE.Vector3()) {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const sideOff = this.halfW + outOffset;
    const zOff = this.spec.cowl - 0.58;
    const wx = this.pos.x - cy * sideOff + sy * zOff;
    const wz = this.pos.z + sy * sideOff + cy * zOff;
    const wy = World.groundAt ? World.groundAt(wx, wz) : this.pos.y;
    return target.set(wx, wy, wz);
  }

  _applyPose() {
    const root = this.mesh;
    root.position.copy(this.pos);
    if (this.contact) this.contact.visible = !this.airborne && !this.sunk;
    root.rotation.set(0, this.yaw, 0);
    const chassis = this.body;
    chassis.rotation.set(this.pitch, 0, this.roll);
    if (this.doorPivotL) this.doorPivotL.rotation.y = this.doorAngle || 0;
    if (this.doorPivotR) this.doorPivotR.rotation.y = -(this.doorAngleR || 0);
    this.updateDamageVisuals();
    this._syncPassengers();
  }

  updateDamageVisuals() {
    const hp = this.health;

    if (this.destroyed) {
      if (this.crackOverlay) {
        this.crackOverlay.visible = true;
        this.crackOverlay.material.opacity = 0.95;
      }
      if (this.hoodPivot) {
        this.hoodPivot.visible = true;
        this.hoodPivot.rotation.x = -0.42;
      }
      if (this.engineBlock) this.engineBlock.visible = true;
      return;
    }

    if (hp < 78) {
      const wear = U.clamp((78 - hp) / (78 - 25), 0, 1);
      if (this.crackOverlay) {
        this.crackOverlay.visible = true;
        this.crackOverlay.material.opacity = U.lerp(0.35, 0.95, wear);
      }
      if (this.paint) {
        this.paint.roughness = U.lerp(0.225, 0.48, wear);
      }
    } else {
      if (this.crackOverlay) this.crackOverlay.visible = false;
      if (this.paint) this.paint.roughness = 0.225;
    }

    if (hp < 50) {
      if (this.hoodPivot) {
        this.hoodPivot.visible = true;
        if (hp < 30) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          this.hoodPivot.rotation.x = -0.40 + Math.sin(now * 0.018) * 0.045;
        } else {
          this.hoodPivot.rotation.x = -0.22;
        }
      }
      if (this.engineBlock) this.engineBlock.visible = true;
    } else {
      if (this.hoodPivot) {
        this.hoodPivot.visible = false;
        this.hoodPivot.rotation.x = 0;
      }
      if (this.engineBlock) this.engineBlock.visible = false;
    }
  }

  updateTransform() {
    this._applyPose();
  }

  updateLights(inputState) {
    const intact = !this.destroyed;
    const nightLevel = typeof Env !== 'undefined' && typeof Env.lights === 'number' ? Env.lights : 0;
    const beamsActive = intact && (this.occupied || this.ai || this.isPolice) && nightLevel > 0.25;
    const brakeLit = intact && (this.braking || (inputState && inputState.throttle < 0 && this.speed > 0.5));
    const reversing = intact && this.gear < 0;

    this.lightsOn = beamsActive;
    this.tailMat.emissiveIntensity = intact ? (brakeLit ? 5 : (beamsActive ? 1.8 : 0.35)) : 0;
    this.headMesh.visible = intact;
    if (this.revMesh) this.revMesh.visible = intact;
    if (this.revMat) this.revMat.emissiveIntensity = reversing ? 6.5 : 0;

    for (let i = 0; i < this.cones.length; i++) this.cones[i].visible = beamsActive;

    if (this.headCoronas) {
      for (let i = 0; i < this.headCoronas.length; i++) {
        this.headCoronas[i].visible = this.lightsOn;
      }
    }

    if (this.tailCoronas && this.tailCoronaMat) {
      const showTail = intact && (brakeLit || beamsActive);
      const tailScale = brakeLit ? 1.05 : 0.58;
      this.tailCoronaMat.opacity = brakeLit ? 0.92 : 0.42;
      for (let i = 0; i < this.tailCoronas.length; i++) {
        const spr = this.tailCoronas[i];
        spr.visible = showTail;
        if (showTail) spr.scale.set(tailScale, tailScale, 1);
      }
    }

    if (this.brakeGlow) {
      this.brakeGlow.visible = intact && nightLevel > 0.25 && brakeLit && !this.airborne && !this.sunk;
    }

    if (this.isPolice && this.barRed) {
      if (intact && this.sirenOn) {
        const phase = Math.floor((performance.now() / 1000) * 8) % 4;
        const redFlash = phase < 2 && phase % 2 === 0;
        const blueFlash = phase >= 2 && phase % 2 === 0;
        this.barRed.emissiveIntensity = redFlash ? 14 : 0.2;
        this.barBlue.emissiveIntensity = blueFlash ? 14 : 0.2;
        if (this.policeCoronas) {
          this.policeCoronas.red.visible = redFlash;
          this.policeCoronas.blue.visible = blueFlash;
        }
      } else {
        this.barRed.emissiveIntensity = 0;
        this.barBlue.emissiveIntensity = 0;
        if (this.policeCoronas) {
          this.policeCoronas.red.visible = false;
          this.policeCoronas.blue.visible = false;
        }
      }
    }
  }

  damage(amount) {
    if (this.destroyed) { return; }
    this.health -= amount;
    if (this.health <= 0) {
      this.health = 0;
      this.explode();
    }
    this.updateDamageVisuals();
  }

  onImpact(impactSpeed) {
    if (impactSpeed < 5.5) return;
    const scale = this.type === 'police' ? 0.36 : 0.46;
    const dmg = Math.min(18, Math.max(0, impactSpeed - 5.5) * scale);
    this.damage(dmg);
    if (this.onCrash) this.onCrash(this, impactSpeed);
    else if (typeof Game !== 'undefined' && Game.onCrash) Game.onCrash(this, impactSpeed);
  }

  explode() {
    if (this.destroyed && this.burnt) { return; }
    this.destroyed = true;
    this.burnt = true;
    this.lightsOn = false;
    this.paint.color.setHex(0x111111);
    this.paint.roughness = 0.9;
    this.paint.clearcoat = 0;
    this.paint.metalness = 0.2;
    this.headMesh.visible = false;
    this.tailMat.emissiveIntensity = 0;
    if (this.revMesh) this.revMesh.visible = false;
    if (this.revMat) this.revMat.emissiveIntensity = 0;
    if (this.headCoronas) {
      for (let i = 0; i < this.headCoronas.length; i++) this.headCoronas[i].visible = false;
    }
    if (this.tailCoronas) {
      for (let i = 0; i < this.tailCoronas.length; i++) this.tailCoronas[i].visible = false;
    }
    if (this.brakeGlow) this.brakeGlow.visible = false;
    if (this.barRed) {
      this.barRed.emissiveIntensity = 0;
      this.barBlue.emissiveIntensity = 0;
    }
    if (this.policeCoronas) {
      this.policeCoronas.red.visible = false;
      this.policeCoronas.blue.visible = false;
    }

    // Darken chrome trim and window glass on the charred wreck without mutating shared intact materials.
    const mats = VehicleKit.shared();
    if (this.body) {
      this.body.traverse(node => {
        if (!node.isMesh) return;
        if (node.material === mats.glass) node.material = mats.burntGlass;
        else if (node.material === mats.chrome) node.material = mats.burntChrome;
      });
    }

    this.vy = 7;
    this.airborne = true;
    this.speed *= 0.3;
    this.yawRate += (Math.random() - 0.5) * 4.5;
    this.pitchV += (Math.random() - 0.5) * 3.2;
    this.rollV += (Math.random() - 0.5) * 3.8;
    this.ejectPassengers();
    if (typeof Game !== 'undefined' && Game.onExplosion) {
      Game.onExplosion(this.pos.clone(), this);
    }
  }

  // Simplified kinematic advance used by ambient AI traffic.
  integrate(deltaSec) {
    this.vlat = 0;
    this.yawRate = 0;
    this.slip = 0;
    if (this.braking && Math.abs(this.speed) > 12) this.slip = Math.max(this.slip, 0.38);
    const p = this.pos;
    const nextX = p.x + Math.sin(this.yaw) * this.speed * deltaSec;
    const nextZ = p.z + Math.cos(this.yaw) * this.speed * deltaSec;
    const hit = World.collide(nextX, nextZ, this.halfW, p.y + 0.3);
    if (hit.hit) this.speed *= 0.25;

    p.set(hit.x, World.groundAt(hit.x, hit.z), hit.z);

    const spinStep = (this.speed * deltaSec) / this.spec.wr;
    for (let i = 0; i < this.wheels.length; i++) this.wheels[i].rotation.x += spinStep;
    this.pitch *= 0.9;
    this.roll *= 0.9;
    this.stepDoor(deltaSec);
    this._refreshVisuals(null);
  }

  // Full player/pursuit simulation with 2-step substepping.
  drive(dt, ctrl) {
    const input = this.destroyed ? { throttle: 0, steer: 0, handbrake: true } : ctrl;
    const subDt = dt * 0.5;
    this.physics(subDt, input);
    this.physics(subDt, input);
    this.afterPhysics(dt, input);
  }

  physics(dt, ctrl) {
    const spec = this.spec;
    const fwd = this.speed;
    const absFwd = Math.abs(fwd);

    // Speed-sensitive front wheel steer angle.
    const maxLock = 0.62 / (1 + absFwd * 0.045);
    const steerCmd = U.clamp(ctrl.steer || 0, -1, 1);
    const goalSteer = -steerCmd * maxLock;
    this.steer += (goalSteer - this.steer) * U.damp(ctrl.steer ? 7 : 9, dt);

    // Longitudinal forces: throttle, braking, reverse, handbrake, Frost Nitro, aero drag.
    let accelX = 0;
    this.braking = false;
    const throttle = ctrl.throttle || 0;

    const grounded = !this.airborne;
    if (grounded) {
      if (throttle > 0) {
        if (fwd < -0.5) {
          accelX = spec.accel * 2.2;
          this.braking = true;
        } else {
          const speedRatio = U.clamp(fwd / spec.maxSpeed, 0, 1);
          const launchBoost = fwd < 8 ? 1.25 : 1;
          accelX = spec.accel * throttle * (1 - Math.pow(speedRatio, 2.2)) * launchBoost;
        }
      } else if (throttle < 0) {
        if (fwd > 0.5) {
          accelX = -spec.accel * 2.6;
          this.braking = true;
        } else {
          accelX = -spec.accel * 0.55 * (fwd > -spec.maxSpeed * 0.3 ? 1 : 0);
        }
      } else {
        accelX = -Math.sign(fwd) * Math.min(absFwd / dt, 1.4);
      }

      if (ctrl.handbrake) accelX -= Math.sign(fwd) * Math.min(absFwd / dt, 6);

      this.boosting = !!(ctrl.nitro && this.nitro > 0.05 && throttle > 0);
      if (this.boosting) {
        this.nitro = Math.max(0, this.nitro - dt * 0.38);
        accelX += spec.accel * 1.45;
      } else {
        this.nitro = Math.min(1, this.nitro + dt * 0.16);
      }
    }

    accelX -= 0.00042 * fwd * absFwd * (this.boosting ? 5.5 : 9);
    this.speed += accelX * dt;

    if (!grounded) {
      this.yawRate *= 0.94;
      return;
    }

    // Crisp arcade turning with Glacier Plaza ice-rink slide and handbrake drift.
    const onIce = World.onIce ? World.onIce(this.pos.x, this.pos.z) : false;
    const lowSpeedScale = Math.min(1, absFwd / 3.5);
    const dirSign = fwd >= -0.2 ? 1 : -1;
    const turnCeiling = (ctrl.handbrake ? 2.55 : onIce ? 2.35 : 2.05) / (1 + absFwd * 0.032);
    const goalYawRate = -steerCmd * turnCeiling * lowSpeedScale * dirSign;
    const yawStiffness = onIce ? 6 : (steerCmd !== 0 ? 14 : 24);
    this.yawRate += (goalYawRate - this.yawRate) * U.damp(yawStiffness, dt);

    if ((onIce || ctrl.handbrake) && absFwd > 4.5 && steerCmd !== 0) {
      this.vlat += steerCmd * Math.min(absFwd, 24) * (onIce ? 0.85 : 0.65) * dt;
      this.vlat *= Math.exp(-(onIce ? 1.8 : 3.2) * dt);
    } else {
      this.vlat *= Math.exp(-(onIce ? 2.4 : 14.0) * dt);
    }
    this.vlat = U.clamp(this.vlat, -10, 10);

    if (absFwd < 1.0) {
      this.vlat *= 1 - U.damp(16, dt);
      this.yawRate *= 1 - U.damp(20, dt);
    }

    this.slip = Math.min(1, Math.abs(this.vlat) / 7 + (ctrl.handbrake && absFwd > 6 ? 0.45 : 0)) * (absFwd > 4 ? 1 : 0);
    if (this.braking && absFwd > 12) this.slip = Math.max(this.slip, 0.38);
    this.lastAlphaR = Math.atan2(this.vlat, Math.max(absFwd, 2.5));
  }

  afterPhysics(deltaSec, inputState) {
    this.yaw += this.yawRate * deltaSec;
    const vel = this.velocity(this._v || (this._v = new THREE.Vector3()));
    const p = this.pos;
    let nextX = p.x + vel.x * deltaSec;
    let nextZ = p.z + vel.z * deltaSec;

    // 3-circle world collision along the chassis spine.
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const spineOffset = this.halfL - this.halfW;
    let peakImpact = 0;
    const offsets = [spineOffset, -spineOffset, 0];

    for (let i = 0; i < offsets.length; i++) {
      const k = offsets[i];
      const probeX = nextX + sy * k;
      const probeZ = nextZ + cy * k;
      const res = World.collide(probeX, probeZ, this.halfW + 0.05, p.y + 0.3);
      if (res.hit) {
        nextX += res.x - probeX;
        nextZ += res.z - probeZ;
        if (res.nx || res.nz) {
          const vn = vel.x * res.nx + vel.z * res.nz;
          if (vn < 0) {
            peakImpact = Math.max(peakImpact, -vn);
            vel.x -= 1.35 * vn * res.nx;
            vel.z -= 1.35 * vn * res.nz;
          }
        }
      }
    }

    if (peakImpact > 0) {
      this.setVelocity(vel.x * 0.82, vel.z * 0.82);
      this.yawRate = this.yawRate * 0.6;
      this.onImpact(peakImpact);
    }

    p.x = nextX;
    p.z = nextZ;

    // Ground tracking, stunt-ramp launches, and airtime gravity.
    const safeDt = Math.max(deltaSec, 1e-4);
    const groundY = World.groundAt(p.x, p.z);
    const inAir = this.airborne;
    if (inAir) {
      this.vy -= 22 * deltaSec;
      p.y += this.vy * deltaSec;
      if (p.y <= groundY) {
        const dropSpeed = -this.vy;
        p.y = groundY;
        this.vy = 0;
        this.airborne = false;
        this.pitchV -= dropSpeed * 0.04;
        if (dropSpeed > 9) this.onImpact(dropSpeed * 0.35);
      }
    } else {
      const slopeVy = (groundY - p.y) / safeDt;
      if (groundY < p.y - 0.25 && Math.abs(this.speed) > 6) {
        this.airborne = true;
        this.vy = Math.max(this.lastRise || 0, 0) * 0.9;
        this.airTime = 0;
      } else {
        p.y = groundY;
        this.lastRise = U.clamp(slopeVy, -30, 30);
      }
    }
    if (this.airborne === true) {
      this.airTime = (this.airTime || 0) + deltaSec;
    }

    // Submersion in Frost Harbor water.
    if (World.inWater(p.x, p.y) && !this.sunk) {
      this.sunk = true;
      this.health = 0;
      this.destroyed = true;
      this.ejectPassengers();
    }
    if (this.sunk) {
      p.y = Math.max(p.y - deltaSec * 0.6, -1.6);
      this.speed *= 0.95;
      this.vlat *= 0.95;
    }

    // Damped spring body roll and pitch.
    const longAccel = (this.speed - this.prevSpeed) / safeDt;
    this.prevSpeed = this.speed;
    const latAccel = this.speed * this.yawRate;
    const goalPitch = U.clamp(-longAccel * 0.006, -0.06, 0.06) + (this.airborne ? -U.clamp(this.vy * 0.01, -0.15, 0.15) : 0);
    const goalRoll = U.clamp(latAccel * 0.0085, -0.08, 0.08);
    this.pitchV += ((goalPitch - this.pitch) * 120 - this.pitchV * 14) * deltaSec;
    this.pitch += this.pitchV * deltaSec;
    this.rollV += ((goalRoll - this.roll) * 110 - this.rollV * 12) * deltaSec;
    this.roll += this.rollV * deltaSec;

    // Wheel spin, front steering visual, and 5-speed automatic gearbox RPM.
    const wheelDelta = (this.speed * deltaSec) / this.spec.wr;
    for (let i = 0; i < this.wheels.length; i++) this.wheels[i].rotation.x += wheelDelta;
    const pivots = this.wheelPivots;
    pivots[2].rotation.y = this.steer;
    pivots[3].rotation.y = this.steer;

    const speedFrac = Math.abs(this.speed) / this.maxSpeed;
    let gearIdx = 1;
    while (gearIdx < 5 && speedFrac > GEAR_THRESHOLDS[gearIdx]) gearIdx++;
    this.gear = this.speed < -0.5 ? -1 : gearIdx;

    const bandLo = GEAR_THRESHOLDS[gearIdx - 1];
    const bandHi = GEAR_THRESHOLDS[gearIdx];
    const goalRpm = U.clamp((speedFrac - bandLo) / (bandHi - bandLo), 0, 1) * 0.75 + 0.2 + (inputState.throttle > 0 ? 0.05 : 0);
    this.rpm += (goalRpm - this.rpm) * U.damp(10, deltaSec);

    this.stepDoor(deltaSec);
    this._refreshVisuals(inputState);
  }
}
