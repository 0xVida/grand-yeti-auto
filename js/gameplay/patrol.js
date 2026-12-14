// Frost city patrol dispatch & pursuit
// Tier-driven five-snowflake escalation system with grid waypoint routing,
// intercept cruisers, dismounted officers, Arctic spotlight chopper, and
// arrest/evasion state controllers.

// One star: two officers on foot who try to arrest Lofi and never shoot. Cars join at two stars,
// roadblocks at three, the chopper at four, and it opens fire at five.
const HEAT_TIERS = [
  { level: 0, footPatrol: 0, maxCruisers: 0, sight: 60, spawnInterval: 5,   airSupport: false, heliArmed: false, escapeDuration: 6  },
  { level: 1, footPatrol: 2, maxCruisers: 0, sight: 38, spawnInterval: 12,  airSupport: false, heliArmed: false, escapeDuration: 7  },
  { level: 2, footPatrol: 0, maxCruisers: 1, sight: 50, spawnInterval: 9,   airSupport: false, heliArmed: false, escapeDuration: 10 },
  { level: 3, footPatrol: 0, maxCruisers: 2, sight: 60, spawnInterval: 6,   airSupport: false, heliArmed: false, escapeDuration: 14 },
  { level: 4, footPatrol: 0, maxCruisers: 3, sight: 60, spawnInterval: 4,   airSupport: true,  heliArmed: false, escapeDuration: 18 },
  { level: 5, footPatrol: 0, maxCruisers: 5, sight: 60, spawnInterval: 2.5, airSupport: true,  heliArmed: true,  escapeDuration: 22 }
];

const PatrolNavigator = {
  hasSightline(ax, ay, az, bx, by, bz) {
    return World.segmentHit(ax, ay, az, bx, by, bz) >= 1;
  },

  nearestIntersection(x, z) {
    return [World.nearestLine(x), World.nearestLine(z)];
  },

  pickWaypoint(origin, targetX, targetZ) {
    const gx = World.nearestLine(origin.x);
    const gz = World.nearestLine(origin.z);
    const step = World.CELL;
    const limit = World.half + 1;

    const candidates = [
      [gx, gz],
      [gx + step, gz],
      [gx - step, gz],
      [gx, gz + step],
      [gx, gz - step]
    ];

    let best = null;
    let lowestCost = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const pt = candidates[i];
      if (Math.abs(pt[0]) > limit || Math.abs(pt[1]) > limit) continue;
      if (!best) best = pt;
      if (U.dist2(pt[0], pt[1], origin.x, origin.z) < 100) continue;

      const cost =
        Math.hypot(pt[0] - targetX, pt[1] - targetZ) +
        Math.hypot(pt[0] - origin.x, pt[1] - origin.z) * 0.35;
      if (cost < lowestCost) {
        lowestCost = cost;
        best = pt;
      }
    }
    return best || [gx, gz];
  }
};

const AirUnitController = {
  _beamDown: new THREE.Vector3(0, -1, 0),
  _tmpTarget: new THREE.Vector3(),
  _tmpDir: new THREE.Vector3(),

  spawn(scene, anchor) {
    const root = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.5, roughness: 0.4 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, metalness: 0.3, roughness: 0.4 });
    const glassMat = VehicleKit.shared().glass;

    const addPart = (geo, mat, pos, scale, rotX) => {
      const m = new THREE.Mesh(geo, mat);
      if (pos) m.position.set(pos[0], pos[1], pos[2]);
      if (scale) m.scale.set(scale[0], scale[1], scale[2]);
      if (rotX) m.rotation.x = rotX;
      root.add(m);
      return m;
    };

    addPart(new THREE.SphereGeometry(1, 16, 12), bodyMat, null, [1.25, 1.15, 2.3]);
    addPart(
      new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      glassMat,
      [0, 0.25, 1.4],
      [1.1, 0.9, 1.3],
      Math.PI / 2.4
    );
    addPart(new THREE.CylinderGeometry(0.18, 0.4, 5, 8), darkMat, [0, 0.3, -3.8], null, Math.PI * 0.5);
    addPart(new THREE.BoxGeometry(0.1, 1.4, 0.8), darkMat, [0, 0.9, -6.1]);
    addPart(new THREE.BoxGeometry(0.1, 0.1, 3.2), darkMat, [-0.9, -1.4, 0.2]);
    addPart(new THREE.BoxGeometry(0.1, 0.1, 3.2), darkMat, [0.9, -1.4, 0.2]);

    const mainRotor = new THREE.Group();
    mainRotor.position.y = 1.35;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 11), darkMat);
      blade.rotation.y = i * Math.PI * 0.5;
      mainRotor.add(blade);
    }
    root.add(mainRotor);

    const tailRotor = addPart(new THREE.BoxGeometry(0.05, 1.6, 0.16), darkMat, [0.15, 0.9, -6.1]);
    const beacon = addPart(
      new THREE.SphereGeometry(0.15, 6, 4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.3, 0.3) }),
      [0, -1.1, -1]
    );

    const searchLight = new THREE.SpotLight(0xdfe8ff, 0, 140, 0.22, 0.5, 1.2);
    searchLight.position.set(0, -1.2, 1.6);
    root.add(searchLight);
    root.add(searchLight.target);
    const spot = searchLight;

    const coneGeo = new THREE.ConeGeometry(7, 50, 20, 1, true);
    coneGeo.translate(0, -25, 0);
    const cone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0x8090a0,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    cone.position.copy(spot.position);
    root.add(cone);

    root.traverse((node) => {
      if (node.isMesh && node !== cone) node.castShadow = true;
    });

    root.position.set(anchor.x + 120, 60, anchor.z + 120);
    scene.add(root);

    return {
      group: root,
      rotor: mainRotor,
      trotor: tailRotor,
      spot,
      cone,
      beacon,
      angle: 0,
      fireCd: 3,
      seen: false
    };
  },

  tick(chopper, dt, anchor, isArmed, simCtx) {
    chopper.angle += dt * 0.25;
    const goalX = anchor.x + Math.cos(chopper.angle) * 32;
    const goalZ = anchor.z + Math.sin(chopper.angle) * 32;
    const body = chopper.group;
    const alpha = U.damp(0.8, dt);
    const rate = alpha / Math.max(dt, 1e-4);

    const vx = (goalX - body.position.x) * rate;
    const vz = (goalZ - body.position.z) * rate;
    body.position.x += (goalX - body.position.x) * alpha;
    body.position.z += (goalZ - body.position.z) * alpha;
    body.position.y += (48 - body.position.y) * alpha;

    body.rotation.y = Math.atan2(anchor.x - body.position.x, anchor.z - body.position.z);
    body.rotation.z = U.clamp(-vx * 0.01, -0.3, 0.3);
    body.rotation.x = U.clamp(vz * 0.01, -0.3, 0.3);

    chopper.rotor.rotation.y += dt * 38;
    chopper.trotor.rotation.x += dt * 50;
    chopper.beacon.visible = (performance.now() % 1000) < 120;

    this._tmpTarget.set(anchor.x, anchor.y, anchor.z);
    body.worldToLocal(this._tmpTarget);
    chopper.spot.target.position.copy(this._tmpTarget);

    const lit = Env.lights > 0.2;
    chopper.spot.intensity = lit ? 6 : 0;
    chopper.cone.visible = lit;

    this._tmpDir.copy(this._tmpTarget).sub(chopper.cone.position).normalize();
    chopper.cone.quaternion.setFromUnitVectors(this._beamDown, this._tmpDir);

    const range = body.position.distanceTo(anchor);
    const visible = PatrolNavigator.hasSightline(
      body.position.x, body.position.y, body.position.z,
      anchor.x, anchor.y + 1, anchor.z
    );
    chopper.seen = range < 150 && visible;

    if (isArmed && chopper.seen) {
      chopper.fireCd -= dt;
      if (chopper.fireCd <= 0) {
        chopper.fireCd = 1.4;
        if (simCtx.onHeliShoot) {
          simCtx.onHeliShoot(body.position.clone(), Math.random() < 0.3);
        }
      }
    }
  }
};

const CruiserController = {
  _outfitTacticalSUV(car) {
    const spec = car.spec;
    const body = car.body;
    const mats = VehicleKit.shared();

    car.paint.color.copy(U.C(0x162238));
    car.paint.roughness = 0.52;
    car.paint.metalness = 0.35;
    car.paint.clearcoat = 0.25;

    const barY = spec.roofY + 0.10;
    const barZ = spec.roofF - 0.22;

    car.barRed = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1030, emissiveIntensity: 0 });
    car.barBlue = new THREE.MeshStandardMaterial({ color: 0x001a33, emissive: 0x38bdf8, emissiveIntensity: 0 });

    const baseBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.30), mats.trim);
    baseBar.position.set(0, spec.roofY + 0.03, barZ);
    body.add(baseBar);

    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.28), car.barRed);
    redPod.position.set(0.34, barY, barZ);
    body.add(redPod);

    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.28), car.barBlue);
    bluePod.position.set(-0.34, barY, barZ);
    body.add(bluePod);

    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xcbe8ff, roughness: 0.35, metalness: 0.25 });
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, spec.L * 0.62), stripeMat);
      stripe.position.set(side * (spec.W * 0.5 + 0.008), spec.H - 0.16, -0.05);
      body.add(stripe);
    }

    car.isPolice = true;
    car.isTactical = true;
    car.bar = redPod;
    car.maxSpeed = 62;
    car.health = 140;
    return car;
  },

  _createPatrolVehicle(game, x, z, yaw, useTacticalSUV) {
    const car = useTacticalSUV
      ? new Vehicle(game.scene, x, z, yaw, 0x162238, 'suv')
      : new Vehicle(game.scene, x, z, yaw, undefined, 'police');
    if (useTacticalSUV) this._outfitTacticalSUV(car);
    car.ai = 'police';
    car.sirenOn = true;
    car.stuck = 0;
    car.reverse = 0;
    car.deployed = false;
    car.node = null;
    car.onCrash = (v, severity) => game.onCrash(v, severity);
    return car;
  },

  spawn(game, anchor, wantedLevel = 0) {
    const suvChance = wantedLevel >= 5 ? 0.65 : wantedLevel === 4 ? 0.55 : wantedLevel === 3 ? 0.45 : 0;
    const useTacticalSUV = suvChance > 0 && Math.random() < suvChance;

    for (let attempt = 0; attempt < 10; attempt++) {
      const pt = World.randomRoadPoint();
      const dist = Math.hypot(pt.x - anchor.x, pt.z - anchor.z);
      if (dist < 85 || dist > 160) continue;

      const yaw = Math.atan2(anchor.x - pt.x, anchor.z - pt.z);
      return this._createPatrolVehicle(game, pt.x, pt.z, yaw, useTacticalSUV);
    }
    return null;
  },

  steer(cruiser, dt, targetPos, simCtx) {
    const dist = Math.hypot(targetPos.x - cruiser.pos.x, targetPos.z - cruiser.pos.z);
    const directSight =
      dist < 80 &&
      PatrolNavigator.hasSightline(cruiser.pos.x, 1.2, cruiser.pos.z, targetPos.x, 1.2, targetPos.z);

    let destX = targetPos.x;
    let destZ = targetPos.z;
    if (directSight) {
      cruiser.node = null;
      if (simCtx.targetVel) {
        destX += simCtx.targetVel.x * 0.6;
        destZ += simCtx.targetVel.z * 0.6;
      }
    } else {
      const arrived = !cruiser.node || U.dist2(cruiser.node[0], cruiser.node[1], cruiser.pos.x, cruiser.pos.z) < 144;
      if (arrived) cruiser.node = PatrolNavigator.pickWaypoint(cruiser.pos, targetPos.x, targetPos.z);
      destX = cruiser.node[0];
      destZ = cruiser.node[1];
    }

    const yawDelta = U.wrap(Math.atan2(destX - cruiser.pos.x, destZ - cruiser.pos.z) - cruiser.yaw);
    let ctrl = { throttle: 1, steer: U.clamp(-yawDelta * 2.4, -1, 1), handbrake: false };

    if (Math.abs(yawDelta) > 1.1 && cruiser.speed > 14) ctrl.throttle = -1;
    if (Math.abs(yawDelta) > 1.6 && cruiser.speed > 8) ctrl.handbrake = true;

    const slowCar = simCtx.playerDriving && simCtx.carSpeed < 3.8;
    if ((!simCtx.playerDriving && dist < 16) || (slowCar && dist < 13)) {
      ctrl = { throttle: cruiser.speed > 1 ? -1 : 0, steer: 0, handbrake: cruiser.speed < 4 };
    }

    if (cruiser.reverse > 0) {
      cruiser.reverse -= dt;
      ctrl = { throttle: -1, steer: cruiser.revSteer, handbrake: false };
    } else if (ctrl.throttle > 0 && Math.abs(cruiser.speed) < 1.5) {
      cruiser.stuck += dt;
      if (cruiser.stuck > 1.3) {
        cruiser.reverse = 1.2;
        cruiser.revSteer = yawDelta > 0 ? 1 : -1;
        cruiser.stuck = 0;
      }
    } else {
      cruiser.stuck = 0;
    }

    cruiser.drive(dt, ctrl);
    return dist;
  },

  deployPair(cruiser, spawnOfficerFn) {
    cruiser.deployed = true;
    if (cruiser.openDoor) cruiser.openDoor(1.2);
    const s = Math.sin(cruiser.yaw);
    const c = Math.cos(cruiser.yaw);
    cruiser.crew = [
      spawnOfficerFn(cruiser.pos.x - c * 1.8, cruiser.pos.z + s * 1.8),
      spawnOfficerFn(cruiser.pos.x + c * 1.8, cruiser.pos.z - s * 1.8)
    ];
  },

  // The crew left the car: it stays parked, and drives again only if someone gets back in.
  standBy(cruiser, dt, dist, playerDriving, police) {
    cruiser.drive(dt, { throttle: 0, steer: 0, handbrake: true });
    if (!playerDriving || dist < 30 || cruiser.health < 18) return;
    const back = (cruiser.crew || []).filter((c) => !c.dead && c.pos.distanceTo(cruiser.pos) < 30);
    if (!back.length) return;
    for (const officer of back) {
      const slot = police.cops.indexOf(officer);
      if (slot !== -1) police.cops.splice(slot, 1);
      officer.dispose();
    }
    cruiser.crew = null;
    cruiser.deployed = false;
  }
};

const RoadblockController = {
  trySpawn(game, police, simCtx) {
    if (police.wanted < 3 || !simCtx.playerDriving || simCtx.playerDead || !simCtx.currentCar) return false;
    if (simCtx.carSpeed < 18) return false;

    let activeBlockers = 0;
    for (let i = 0; i < police.cars.length; i++) {
      if (police.cars[i].ai === 'roadblock' && !police.cars[i].destroyed) activeBlockers++;
    }
    if (activeBlockers > 0 || police.cars.length >= 10 || police.cops.length >= 14) return false;

    const anchor = simCtx.focus;
    const yaw = simCtx.currentCar.yaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const alongX = Math.abs(fx) >= Math.abs(fz);
    const dirSign = alongX ? (fx >= 0 ? 1 : -1) : (fz >= 0 ? 1 : -1);
    const roadHalf = World.ROAD * 0.5;
    const aheadDist = 92 + Math.random() * 12;

    let centerX = 0;
    let centerZ = 0;
    let latX = 0;
    let latZ = 0;
    let fwdX = 0;
    let fwdZ = 0;

    if (alongX) {
      const roadZ = World.nearestLine(anchor.z);
      if (Math.abs(anchor.z - roadZ) > roadHalf + 1.5) return false;
      let targetX = anchor.x + dirSign * aheadDist;
      const perpLine = World.nearestLine(targetX);
      if (Math.abs(targetX - perpLine) < roadHalf + 6) {
        targetX += dirSign * 14;
      }
      if (Math.abs(targetX) > World.half - 14 || Math.abs(roadZ) > World.half - 14) return false;
      centerX = targetX;
      centerZ = roadZ;
      fwdX = dirSign;
      fwdZ = 0;
      latX = 0;
      latZ = 1;
    } else {
      const roadX = World.nearestLine(anchor.x);
      if (Math.abs(anchor.x - roadX) > roadHalf + 1.5) return false;
      let targetZ = anchor.z + dirSign * aheadDist;
      const perpLine = World.nearestLine(targetZ);
      if (Math.abs(targetZ - perpLine) < roadHalf + 6) {
        targetZ += dirSign * 14;
      }
      if (Math.abs(roadX) > World.half - 14 || Math.abs(targetZ) > World.half - 14) return false;
      centerX = roadX;
      centerZ = targetZ;
      fwdX = 0;
      fwdZ = dirSign;
      latX = 1;
      latZ = 0;
    }

    const spots = [
      { x: centerX - latX * 3.05, z: centerZ - latZ * 3.05, side: -1 },
      { x: centerX + latX * 3.05, z: centerZ + latZ * 3.05, side: 1 }
    ];

    for (let i = 0; i < spots.length; i++) {
      const check = World.collide(spots[i].x, spots[i].z, 2.5, 0.5);
      if (check.hit) return false;
    }

    const oncomingYaw = Math.atan2(-fwdX, -fwdZ);
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const useSUV = police.wanted >= 4 || i === 1;
      const carYaw = U.wrap(oncomingYaw + s.side * 1.15);
      const car = CruiserController._createPatrolVehicle(game, s.x, s.z, carYaw, useSUV);
      car.ai = 'roadblock';
      car.deployed = true;
      car.roadblockAge = 0;
      car.updateTransform();
      police.cars.push(car);

      const copX = s.x + fwdX * 2.7;
      const copZ = s.z + fwdZ * 2.7;
      const copCheck = World.collide(copX, copZ, 0.5, 0.5);
      const cop = police.spawnCop(copCheck.x, copCheck.z);
      cop.yaw = oncomingYaw;
      cop.roadblockUnit = true;
    }
    return true;
  }
};

const ArrestTracker = {
  step(wanted, busting, dt, anchor, simCtx, cops, cars) {
    if (wanted <= 0 || simCtx.playerDead) return { busting: 0, busted: false, dragCop: null };

    if (!simCtx.playerDriving) {
      const officerNear = cops.some((c) => !c.dead && c.pos.distanceTo(anchor) < 3.2);
      const canArrest = officerNear && (wanted <= 2 ? simCtx.playerSpeed < 3.2 : simCtx.playerSpeed < 1.8);
      const next = canArrest
        ? busting + dt
        : Math.max(0, busting - dt * 2);
      return next >= 1.6
        ? { busting: 0, busted: true, dragCop: null }
        : { busting: next, busted: false, dragCop: null };
    }

    if (simCtx.playerDriving && simCtx.carSpeed < 3.8) {
      const veh = simCtx.currentCar;
      const doorSpot = veh && veh.driverDoorPos ? veh.driverDoorPos(0.85) : anchor;
      const dragCop = cops.find((c) => !c.dead && c.pos.distanceTo(doorSpot) < 2.6) || null;
      if (dragCop) {
        return { busting: 0, busted: true, dragCop };
      }

      if (simCtx.carSpeed < 1.5) {
        let surroundCount = 0;
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          if (!c.destroyed && c.ai === 'police' && c.pos.distanceTo(anchor) < 6.5) surroundCount++;
        }
        const next = surroundCount >= 2 ? busting + dt : Math.max(0, busting - dt);
        return next > 3
          ? { busting: 0, busted: true, dragCop: null }
          : { busting: next, busted: false, dragCop: null };
      }
    }

    return { busting: 0, busted: false, dragCop: null };
  }
};

const Police = {
  wanted: 0,
  escape: 0,
  seen: false,
  cars: [],
  cops: [],
  heli: null,
  lastKnown: new THREE.Vector3(),
  busting: 0,
  spawnCd: 0,
  roadblockCd: 0,

  get heat() {
    return this.wanted;
  },

  get escapeNeed() {
    return HEAT_TIERS[this.wanted].escapeDuration;
  },

  init(game) {
    this.game = game;
    this.cars = [];
    this.cops = [];
    this.heli = null;
    this.wanted = 0;
    this.escape = 0;
    this.busting = 0;
    this.spawnCd = 0;
    this.roadblockCd = 0;
  },

  reset() {
    this.clear(true);
  },

  setLevel(level) {
    this.wanted = U.clamp(level, 0, 5);
    this.escape = 0;
    if (this.wanted > 0) this.lastKnown.copy(this.game.focusPos());
  },

  // Killing bystanders: the first brings one star, a third in the same chase brings the second.
  civilianDown() {
    this.civKills = (this.civKills || 0) + 1;
    if (this.wanted < 1) this.add(1);
    else if (this.wanted < 2 && this.civKills >= 3) this.add(1);
  },

  // Killing an officer is always at least two stars, then one more for every second one.
  copDown() {
    if (this.wanted < 2) { this.add(2 - this.wanted); return; }
    this.copKills = (this.copKills || 0) + 1;
    if (this.copKills % 2 === 0) this.add(1);
  },

  add(delta) {
    const prevLevel = this.wanted;
    this.wanted = U.clamp(this.wanted + delta, 0, 5);
    if (this.wanted >= 1) {
      this.escape = 0;
      this.lastKnown.copy(this.game.focusPos());
      if (prevLevel === 0 && typeof Sound !== 'undefined' && Sound.policeDispatch) {
        Sound.policeDispatch();
      }
    }
    return this.wanted > prevLevel;
  },

  clear(immediate) {
    if (immediate === undefined) immediate = true;
    this.wanted = 0;
    this.escape = 0;
    this.busting = 0;
    this.roadblockCd = 0;
    this.civKills = 0;
    this.copKills = 0;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      car.sirenOn = false;
      car.updateLights(null);
      if (immediate && !car.occupied) {
        car.dispose();
      } else {
        car.ai = 'retreat';
      }
    }

    if (immediate) {
      this.cars = this.cars.filter((c) => c.occupied);
      for (let i = 0; i < this.cops.length; i++) this.cops[i].dispose();
      this.cops = [];
    }

    if (this.heli) {
      this.game.scene.remove(this.heli.group);
      this.heli = null;
    }
  },

  nearestNode(x, z) {
    return PatrolNavigator.nearestIntersection(x, z);
  },

  routeNode(cruiser, destX, destZ) {
    return PatrolNavigator.pickWaypoint(cruiser.pos, destX, destZ);
  },

  spawnCop(x, z) {
    const officer = new Ped(this.game.scene, 'cop');
    officer.pos.set(x, World.groundAt(x, z), z);
    officer.state = 'chase';
    this.cops.push(officer);
    return officer;
  },

  // Officers walking a beat nearby: far enough to see them coming.
  spawnFootPatrol(anchorPos, count) {
    let best = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const spot = World.randomSidewalkPoint(Math.random, anchorPos);
      const dist = Math.hypot(spot.x - anchorPos.x, spot.z - anchorPos.z);
      if (dist < 24 || dist > 55) continue;
      best = spot;
      if (!PatrolNavigator.hasSightline(spot.x, 1.5, spot.z, anchorPos.x, 1.5, anchorPos.z)) break;
    }
    if (!best) return false;
    for (let k = 0; k < count; k++) this.spawnCop(best.x + k * 1.3, best.z + k * 0.6);
    return true;
  },

  spawnCar(anchorPos) {
    const car = CruiserController.spawn(this.game, anchorPos, this.wanted);
    if (car) this.cars.push(car);
    return car;
  },

  makeHeli(anchorPos) {
    this.heli = AirUnitController.spawn(this.game.scene, anchorPos);
  },

  updateHeli(dt, anchorPos, simCtx) {
    if (!this.heli) return;
    const tier = HEAT_TIERS[this.wanted];
    AirUnitController.tick(this.heli, dt, anchorPos, tier.heliArmed, simCtx);
  },

  driveCar(cruiser, dt, targetPos, simCtx) {
    return CruiserController.steer(cruiser, dt, targetPos, simCtx);
  },

  _reconcileDispatch(dt, anchor, tier) {
    let activeCount = 0;
    for (let i = 0; i < this.cars.length; i++) {
      if (this.cars[i].ai === 'police' && !this.cars[i].destroyed) activeCount++;
    }

    this.spawnCd = (this.spawnCd ? this.spawnCd : 0) - dt;
    if (tier.footPatrol > 0) {
      // Dropped back to one star: the cars give up the chase
      for (const cruiser of this.cars) {
        if (cruiser.occupied || cruiser.ai !== 'police') continue;
        cruiser.ai = 'retreat';
        cruiser.sirenOn = false;
        cruiser.updateLights(null);
      }
      const onFoot = this.cops.filter((c) => !c.dead && c.pos.distanceTo(anchor) < 90).length;
      if (onFoot < tier.footPatrol && this.spawnCd <= 0 && this.spawnFootPatrol(anchor, tier.footPatrol - onFoot)) {
        this.spawnCd = tier.spawnInterval;
      }
    }
    if (this.wanted > 0 && activeCount < tier.maxCruisers && this.spawnCd <= 0) {
      this.spawnCar(anchor);
      this.spawnCd = tier.spawnInterval;
    }

    if (tier.airSupport && !this.heli) {
      this.makeHeli(anchor);
    } else if (!tier.airSupport && this.heli) {
      this.game.scene.remove(this.heli.group);
      this.heli = null;
    }
  },

  _pruneStaleUnits(anchor) {
    for (let idx = this.cars.length - 1; idx >= 0; idx--) {
      const cruiser = this.cars[idx];
      if (cruiser.occupied) continue;
      const dist = cruiser.pos.distanceTo(anchor);
      const staleRoadblock = cruiser.ai === 'roadblock' && (dist > 155 || (cruiser.roadblockAge || 0) > 40);
      if ((this.wanted === 0 && dist > 90) || dist > 300 || staleRoadblock) {
        cruiser.dispose();
        this.cars.splice(idx, 1);
      }
    }

    for (let idx = this.cops.length - 1; idx >= 0; idx--) {
      const officer = this.cops[idx];
      const expired = (this.wanted === 0 || officer.dead) &&
        (officer.pos.distanceTo(anchor) > 70 || (officer.dead && officer.deadTime > 30));
      if (expired) {
        officer.dispose();
        this.cops.splice(idx, 1);
      }
    }
  },

  update(dt, simCtx) {
    const anchor = simCtx.focus;
    const tier = HEAT_TIERS[this.wanted];
    this._reconcileDispatch(dt, anchor, tier);

    this.roadblockCd = Math.max(0, (this.roadblockCd || 0) - dt);
    if (this.wanted >= 3 && this.roadblockCd <= 0 && simCtx.playerDriving && simCtx.carSpeed > 18) {
      const built = RoadblockController.trySpawn(this.game, this, simCtx);
      this.roadblockCd = built ? 24 : 2.5;
    }

    let spotted = false;

    for (let idx = 0; idx < this.cars.length; idx++) {
      const cruiser = this.cars[idx];
      if (cruiser.occupied) continue;

      if (!cruiser.destroyed && cruiser.ai === 'police') {
        const range = cruiser.pos.distanceTo(anchor);
        const abandoned = cruiser.deployed || cruiser.health < 18;
        if (abandoned) CruiserController.standBy(cruiser, dt, range, simCtx.playerDriving, this);
        const dist = abandoned ? range : this.driveCar(cruiser, dt, anchor, simCtx);
        if (dist < tier.sight + 10 && !cruiser.deployed && PatrolNavigator.hasSightline(cruiser.pos.x, 1.4, cruiser.pos.z, anchor.x, 1.4, anchor.z)) {
          spotted = true;
        }
        const reached = (!simCtx.playerDriving || simCtx.carSpeed < 3.8) && dist < 22 && Math.abs(cruiser.speed) < 3.5;
        const burning = cruiser.health < 18 && Math.abs(cruiser.speed) < 6;
        if ((reached || burning) && !cruiser.deployed && this.wanted > 0) {
          CruiserController.deployPair(cruiser, (x, z) => this.spawnCop(x, z));
        }
      } else if (!cruiser.destroyed && cruiser.ai === 'roadblock') {
        cruiser.roadblockAge = (cruiser.roadblockAge || 0) + dt;
        cruiser.drive(dt, { throttle: 0, steer: 0, handbrake: true });
        const dist = cruiser.pos.distanceTo(anchor);
        if (dist < 75 && PatrolNavigator.hasSightline(cruiser.pos.x, 1.4, cruiser.pos.z, anchor.x, 1.4, anchor.z)) {
          spotted = true;
        }
      } else if (cruiser.ai === 'retreat') {
        const retreatThrottle = cruiser.speed > 9 ? 0 : 0.6;
        cruiser.drive(dt, { throttle: retreatThrottle, steer: 0, handbrake: false });
      } else if (cruiser.destroyed) {
        cruiser.drive(dt, { throttle: 0, steer: 0, handbrake: true });
      }
    }

    const slowCarArrest = !!(
      this.wanted > 0 &&
      !simCtx.playerDead &&
      simCtx.playerDriving &&
      simCtx.carSpeed < 3.8 &&
      simCtx.currentCar
    );
    const doorTarget = slowCarArrest && simCtx.currentCar.driverDoorPos
      ? simCtx.currentCar.driverDoorPos(0.85)
      : null;

    for (let i = 0; i < this.cops.length; i++) {
      const cop = this.cops[i];
      let copCtx = simCtx.copCtx;
      if (!cop.dead && this.wanted > 0 && !simCtx.playerDead) {
        if (slowCarArrest && doorTarget) {
          const doorDist = cop.pos.distanceTo(doorTarget);
          const lethalCarFire = this.wanted >= 3 && doorDist > 12;
          copCtx = Object.assign({}, simCtx.copCtx, {
            playerPos: doorTarget,
            playerDriving: false,
            wanted: lethalCarFire ? this.wanted : 1,
            onCopShoot: lethalCarFire ? simCtx.copCtx.onCopShoot : null
          });
          if (doorDist > 1.5 && doorDist < 4.5) {
            const dx = doorTarget.x - cop.pos.x;
            const dz = doorTarget.z - cop.pos.z;
            const step = Math.min(doorDist - 1.2, 4.8 * dt);
            const hit = World.collide(cop.pos.x + (dx / doorDist) * step, cop.pos.z + (dz / doorDist) * step, cop.radius, cop.pos.y + 0.5);
            cop.pos.x = hit.x;
            cop.pos.z = hit.z;
          }
        } else if (!simCtx.playerDriving && this.wanted <= 2) {
          const dist = cop.pos.distanceTo(anchor);
          if (this.wanted === 1) {
            // One star: chase on foot and arrest, never shoot.
            copCtx = Object.assign({}, simCtx.copCtx, {
              wanted: dist <= 3.2 ? 2 : 1,
              onCopShoot: null,
              footPatrol: true
            });
          } else if (simCtx.playerHostile) {
            copCtx = Object.assign({}, simCtx.copCtx, {
              wanted: Math.max(2, this.wanted)
            });
          } else if (dist <= 3.2) {
            // Aim at suspect within arrest range without shooting while busting meter fills.
            copCtx = Object.assign({}, simCtx.copCtx, {
              wanted: 2,
              onCopShoot: null
            });
          } else if (this.wanted === 2 && dist > 18 && simCtx.playerSpeed > 4.5) {
            copCtx = simCtx.copCtx;
          } else {
            // Close distance to arrest instead of gunning down a low-wanted suspect.
            copCtx = Object.assign({}, simCtx.copCtx, {
              wanted: 1,
              onCopShoot: null
            });
          }
        }
      }
      cop.update(dt, copCtx);
      if (
        !cop.dead &&
        cop.pos.distanceTo(anchor) < tier.sight &&
        PatrolNavigator.hasSightline(cop.pos.x, 1.6, cop.pos.z, anchor.x, 1.4, anchor.z)
      ) {
        spotted = true;
      }
    }

    if (this.heli) {
      this.updateHeli(dt, anchor, simCtx);
      if (this.heli.seen) spotted = true;
    }

    this._pruneStaleUnits(anchor);

    this.seen = spotted;
    if (this.wanted >= 1) {
      if (spotted) {
        this.escape = 0;
        this.lastKnown.copy(anchor);
      } else {
        this.escape += dt;
      }
      if (this.escape > tier.escapeDuration) {
        this.clear(false);
        if (this.game.onEscaped) this.game.onEscaped();
      }
    }

    const arrest = ArrestTracker.step(this.wanted, this.busting, dt, anchor, simCtx, this.cops, this.cars);
    this.busting = arrest.busting;
    if (arrest.busted) {
      if (arrest.dragCop && this.game.dragOutArrest) {
        this.game.dragOutArrest(arrest.dragCop, simCtx.currentCar);
      } else {
        this.game.busted();
      }
    }
  }
};
