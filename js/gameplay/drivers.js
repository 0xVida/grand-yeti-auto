// Frost City Road Grid AI & Intersection Signals
// Manages autonomous civilian drivers on right-hand lanes, Bezier intersection turns,
// collision avoidance, horn patience, population streaming, and synchronized traffic lights.

function _frostAxisYaw(axis, dirSign) {
  if (axis === 'z') return dirSign > 0 ? 0 : Math.PI;
  return dirSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
}

function _frostLanePoint(laneRef, coordAlong) {
  const centerline = World.lines[laneRef.line];
  if (laneRef.axis === 'z') {
    return [centerline - laneRef.sgn * laneRef.off, coordAlong];
  }
  return [coordAlong, centerline + laneRef.sgn * laneRef.off];
}

function _frostScanAhead(veh, simCtx, maxDist) {
  const dirX = Math.sin(veh.yaw);
  const dirZ = Math.cos(veh.yaw);
  let nearest = maxDist;
  let who = null;

  const checkCorridor = (px, pz, halfWidth, what) => {
    const relX = px - veh.pos.x;
    const relZ = pz - veh.pos.z;
    const forward = relX * dirX + relZ * dirZ;
    if (forward <= 0 || forward > nearest) return;
    const lateral = Math.abs(relX * dirZ - relZ * dirX);
    if (lateral < halfWidth) { nearest = forward; who = what; }
  };

  for (const other of simCtx.vehicles) {
    if (other !== veh && !other.sunk) {
      checkCorridor(other.pos.x, other.pos.z, 2.1, other);
    }
  }
  if (!simCtx.driving && simCtx.playerPos) {
    checkCorridor(simCtx.playerPos.x, simCtx.playerPos.z, 1.6, Game.player);
  }
  for (const walker of simCtx.peds) {
    if (!walker.dead) {
      checkCorridor(walker.pos.x, walker.pos.z, 1.5, walker);
    }
  }
  veh.behind = who; // what this car is waiting for
  return nearest;
}

const Traffic = {
  cars: [],
  target: 22,

  init(game, desiredCount) {
    this.game = game;
    this.target = desiredCount;
  },

  along(veh) {
    return veh.lane.axis === 'z' ? veh.pos.z : veh.pos.x;
  },

  yawFor(axis, dirSign) {
    return _frostAxisYaw(axis, dirSign);
  },

  laneXZ(laneRef, coordAlong) {
    return _frostLanePoint(laneRef, coordAlong);
  },

  assign(veh, spawnPoint) {
    veh.ai = 'traffic';
    veh.hasDriver = true;
    veh.lane = {
      axis: spawnPoint.axis,
      line: spawnPoint.line,
      sgn: spawnPoint.sgn,
      off: spawnPoint.lane
    };
    veh.cruise = 11 + Math.random() * 5;
    veh.speed = veh.cruise * 0.6;
    veh.turn = null;
    veh.honkCd = 0;
    veh.wait = 0;
    veh.pos.set(spawnPoint.x, 0, spawnPoint.z);
    veh.yaw = spawnPoint.dir;
    veh.updateTransform();
  },

  spawnAt(spawnPoint, modelType) {
    const paint = modelType === 'police' ? 0x101824 : undefined;
    const veh = new Vehicle(
      this.game.scene,
      spawnPoint.x,
      spawnPoint.z,
      spawnPoint.dir,
      paint,
      modelType
    );
    if (modelType === 'police') veh.sirenOn = false;
    this.assign(veh, spawnPoint);
    return veh;
  },

  nextNode(veh) {
    const curPos = this.along(veh);
    const dirSign = veh.lane.sgn;
    const minClear = 1.5;
    let closestIdx = null;
    let closestSpan = Infinity;

    for (let idx = 0; idx < World.lines.length; idx++) {
      const gridVal = World.lines[idx];
      const delta = (gridVal - curPos) * dirSign;
      if (delta > minClear) {
        const span = Math.abs(gridVal - curPos);
        if (closestIdx === null || span < closestSpan) {
          closestIdx = idx;
          closestSpan = span;
        }
      }
    }
    return closestIdx;
  },

  chooseTurn(veh, nodeIdx) {
    const ordered = veh.hire && CabRide.turnFor(veh);
    if (ordered) return ordered;
    const lane = veh.lane;
    const lastIdx = World.lines.length - 1;
    const branches = [];

    // Never drive straight off any perimeter edge (West ocean or North/South/East barricaded stubs).
    const canGoStraight = !((lane.sgn < 0 && nodeIdx === 0) || (lane.sgn > 0 && nodeIdx === lastIdx));
    if (canGoStraight) {
      branches.push('straight', 'straight');
    }

    const rightDir = lane.axis === 'z' ? -lane.sgn : lane.sgn;
    // Never turn outward off a perimeter road toward the ocean or a barricaded road stub.
    const isSafeBranch = (nextSign) =>
      !((nextSign < 0 && lane.line === 0) || (nextSign > 0 && lane.line === lastIdx));

    const rightSafe = isSafeBranch(rightDir);
    const leftSafe = isSafeBranch(-rightDir);

    if (lane.off > 4 && rightSafe) branches.push('right');
    if (lane.off < 4 && leftSafe) branches.push('left');

    // At perimeter T-intersections and corners where straight (or lane-preferred turn) is blocked,
    // force a safe turn onto the perimeter road or back inward into the city.
    if (!branches.length) {
      if (rightSafe) branches.push('right');
      if (leftSafe) branches.push('left');
    }

    return U.pick(branches);
  },

  beginTurnaround(veh) {
    const curLane = veh.lane;
    const lastIdx = World.lines.length - 1;
    const clampedLine = U.clamp(curLane.line, 0, lastIdx);
    const nextSign = -curLane.sgn;
    const nextLane = {
      axis: curLane.axis,
      line: clampedLine,
      sgn: nextSign,
      off: curLane.off
    };

    const startPt = [veh.pos.x, veh.pos.z];
    const alongNow = this.along(veh);
    const maxApex = World.half + 19.0;
    const apexAlong =
      curLane.sgn > 0
        ? Math.min(alongNow + 3.5, maxApex)
        : Math.max(alongNow - 3.5, -maxApex);
    const exitAlong =
      curLane.sgn > 0
        ? Math.min(alongNow - 8, World.half - 8)
        : Math.max(alongNow + 8, -(World.half - 8));

    const centerline = World.lines[clampedLine];
    const pivotPt = curLane.axis === 'z' ? [centerline, apexAlong] : [apexAlong, centerline];
    const endPt = this.laneXZ(nextLane, exitAlong);
    const leg1 = Math.hypot(pivotPt[0] - startPt[0], pivotPt[1] - startPt[1]);
    const leg2 = Math.hypot(endPt[0] - pivotPt[0], endPt[1] - pivotPt[1]);
    const arcLen = Math.max(10, (leg1 + leg2) * 1.15);

    veh.turn = { p0: startPt, p1: pivotPt, p2: endPt, t: 0, len: arcLen, lane: nextLane };
    veh.plan = undefined;
    veh.planNode = null;
    veh.passedNode = null;
  },

  beginTurn(veh, nodeIdx, maneuver) {
    const curLane = veh.lane;
    const crossCoord = World.lines[nodeIdx];
    const halfRoad = World.ROAD * 0.5;
    const nextAxis = curLane.axis === 'z' ? 'x' : 'z';
    const rightDir = curLane.axis === 'z' ? -curLane.sgn : curLane.sgn;
    const nextSign = maneuver === 'right' ? rightDir : -rightDir;

    const nextLane = {
      axis: nextAxis,
      line: nodeIdx,
      sgn: nextSign,
      off: curLane.off
    };

    const startPt = this.laneXZ(curLane, crossCoord - curLane.sgn * halfRoad);
    const exitCoord = World.lines[curLane.line] + nextSign * halfRoad;
    const endPt = this.laneXZ(nextLane, exitCoord);
    const pivotPt = curLane.axis === 'z' ? [startPt[0], endPt[1]] : [endPt[0], startPt[1]];
    const arcLen = Math.hypot(endPt[0] - startPt[0], endPt[1] - startPt[1]) * 1.2;

    veh.turn = { p0: startPt, p1: pivotPt, p2: endPt, t: 0, len: arcLen, lane: nextLane };
  },

  obstacleAhead(veh, simCtx, maxDist) {
    return _frostScanAhead(veh, simCtx, maxDist);
  },

  // Close up to a car in a queue, but keep room to go round anything else
  gapTo(what) { return what && what.ai === 'traffic' && what.hasDriver ? 6.5 : 8.6; },

  // Follows the queue to its head: 'light' when everybody is only waiting for green, otherwise what stands in the way
  causeOfJam(veh) {
    let at = veh;
    for (let i = 0; i < 12; i++) {
      if (at.atLight) return 'light';
      const next = at.behind;
      if (!next) return 'light';
      const queueing = next.ai === 'traffic' && next.hasDriver && !next.occupied && !next.destroyed;
      if (!queueing) return next === Game.currentCar && this.redFor(next) ? 'light' : next;
      if (Math.abs(next.speed) > 1.5 || next === veh || next.hire) return 'light'; // it is moving again, or a cab at the kerb
      at = next;
    }
    return 'light';
  },

  // Lofi's own car, standing at a red light like everybody else
  redFor(car) {
    const s = Math.sin(car.yaw), c = Math.cos(car.yaw), axis = Math.abs(c) > Math.abs(s) ? 'z' : 'x', way = Math.sign(axis === 'z' ? c : s);
    if (Signals.state(axis) === 'green') return false;
    const at = axis === 'z' ? car.pos.z : car.pos.x, edge = World.ROAD * 0.5;
    return World.lines.some((line) => { const gap = (line - at) * way - edge; return gap > -2 && gap < 12; });
  },

  voiceOf(veh) { return veh.voice || (veh.voice = veh.type === 'taxi' ? 'cabbie' : U.pick(['tasha', 'denise', 'nana', 'kev', 'mike', 'gramps'])); },

  // The driver leans out and lets whoever is in the way know. They take turns.
  scream(veh, cause) {
    if (veh.wait < 3.5 || veh.isPolice || veh.panicT > 0) return;
    const t = Speech.time(), dist = veh.pos.distanceTo(Game.focusPos());
    if (dist > 18 || t < (veh.screamAt || 0) || t < (this.nextScream || 0)) return;
    if (!Speech.say(this.voiceOf(veh), 'jam', { actor: veh, dist })) return;
    this.nextScream = t + 3.2 + Math.random() * 2;
    veh.screamAt = t + 9 + Math.random() * 6;
    const his = cause === Game.player || cause === Game.currentCar || cause === Speech.lastCar;
    if (his && Math.random() < 0.3) setTimeout(() => Speech.lofi('jam', { every: 30 }), 2600);
  },

  drive(veh, dt, simCtx, signalCtrl) {
    let desiredSpd = veh.cruise;
    const passing = veh.turn && veh.turn.pass;
    const clearance = passing ? (RoadRage.blocked(veh) ? 0 : 26) : this.obstacleAhead(veh, simCtx, 26);
    RoadRage.comeBack(veh);

    if (clearance < 26 && !(veh.reckless && clearance > 9)) {
      const floorSpd = veh.reckless ? 4 : 0;
      desiredSpd = Math.min(desiredSpd, Math.max(floorSpd, (clearance - this.gapTo(veh.behind)) * 1.1));
    }

    if (veh.hire) desiredSpd = Math.min(desiredSpd, CabRide.speedLimit(veh));
    veh.atLight = false;

    veh.honkCd -= dt;
    if (clearance < 11 && veh.speed < 1) {
      veh.wait += dt;
      const cause = veh.wait > 2.5 ? this.causeOfJam(veh) : 'light';
      if (cause !== 'light') { this.scream(veh, cause); RoadRage.tick(veh, cause, dt); }
      if (cause !== 'light' && veh.honkCd <= 0 && simCtx.onHonk) {
        simCtx.onHonk(veh);
        veh.honkCd = 4 + Math.random() * 4;
      }
    } else {
      veh.wait = 0;
    }

    if (veh.turn) {
      const arc = veh.turn;
      arc.t = Math.min(1, arc.t + (Math.max(veh.speed, arc.pass ? 0 : 2) * dt) / arc.len);
      const u = arc.t;
      const inv = 1 - u;
      const w0 = inv * inv;
      const w1 = 2 * inv * u;
      const w2 = u * u;

      veh.pos.x = w0 * arc.p0[0] + w1 * arc.p1[0] + w2 * arc.p2[0];
      veh.pos.z = w0 * arc.p0[1] + w1 * arc.p1[1] + w2 * arc.p2[1];

      const tanX = 2 * inv * (arc.p1[0] - arc.p0[0]) + 2 * u * (arc.p2[0] - arc.p1[0]);
      const tanZ = 2 * inv * (arc.p1[1] - arc.p0[1]) + 2 * u * (arc.p2[1] - arc.p1[1]);
      const heading = Math.atan2(tanX, tanZ);
      veh.yaw = arc.pass ? veh.yaw + U.wrap(heading - veh.yaw) * U.damp(2.2 * Math.max(1, veh.speed), dt) : heading;
      desiredSpd = Math.min(desiredSpd, arc.pass ? 5 : 7);

      if (arc.t >= 1) {
        veh.lane = arc.lane;
        veh.turn = null;
        veh.passedNode = null;
        if (!arc.pass) veh.yaw = this.yawFor(veh.lane.axis, veh.lane.sgn);
      }
    } else {
      const upcomingIdx = this.nextNode(veh);
      if (upcomingIdx !== null && upcomingIdx !== veh.passedNode) {
        const crossCoord = World.lines[upcomingIdx];
        const posAlong = this.along(veh);
        const dirSign = veh.lane.sgn;
        const halfRoad = World.ROAD * 0.5;
        const distToStop = (crossCoord - dirSign * (halfRoad + 1.2) - posAlong) * dirSign;

        if (veh.plan === undefined || veh.planNode !== upcomingIdx) {
          veh.plan = this.chooseTurn(veh, upcomingIdx);
          veh.planNode = upcomingIdx;
        }

        const aspect = signalCtrl.state(veh.lane.axis);
        const canBeatYellow = aspect === 'yellow' && distToStop < veh.speed * 0.6;
        if (!veh.reckless && !veh.hire && aspect !== 'green' && distToStop > -0.5 && !canBeatYellow) {
          desiredSpd = Math.min(desiredSpd, Math.max(0, distToStop - 0.5) * 0.9);
          veh.atLight = distToStop < 9;
        }
        if (veh.plan !== 'straight') {
          desiredSpd = Math.min(desiredSpd, Math.max(6, distToStop * 0.6 + 6));
        }

        const distToEntry = (crossCoord - dirSign * halfRoad - posAlong) * dirSign;
        const turnTrigger = Math.max(0.35, veh.speed * dt * 1.1);
        if (veh.plan !== 'straight' && distToEntry <= turnTrigger) {
          this.beginTurn(veh, upcomingIdx, veh.plan);
          veh.plan = undefined;
        } else if (veh.plan === 'straight' && distToEntry <= 0) {
          veh.passedNode = upcomingIdx;
          veh.plan = undefined;
        }
      }

      // If an AI car ever ends up past the final perimeter intersection heading outward toward a
      // barricaded road stub (or the ocean edge), smoothly turn it around onto the inward lane.
      if (!veh.turn) {
        const posAlong = this.along(veh);
        const headingOutward =
          (veh.lane.sgn > 0 && posAlong > World.half - 8) ||
          (veh.lane.sgn < 0 && posAlong < -(World.half - 8));
        if (headingOutward && upcomingIdx === null) {
          this.beginTurnaround(veh);
        }
      }

      if (!veh.turn) {
        const targetXZ = this.laneXZ(veh.lane, this.along(veh));
        const latBlend = U.damp(4, dt);
        if (veh.lane.axis === 'z') {
          veh.pos.x += (targetXZ[0] - veh.pos.x) * latBlend;
        } else {
          veh.pos.z += (targetXZ[1] - veh.pos.z) * latBlend;
        }
        const targetYaw = this.yawFor(veh.lane.axis, veh.lane.sgn);
        veh.yaw += U.wrap(targetYaw - veh.yaw) * U.damp(6, dt);
      }
    }

    const rate = desiredSpd > veh.speed ? 4.5 : 9;
    veh.speed += U.clamp(desiredSpd - veh.speed, -rate * dt, rate * dt);
    veh.braking = desiredSpd < veh.speed - 0.6 || (veh.speed < 0.8 && desiredSpd < 0.5);

    if (veh.turn) {
      const spinDelta = (veh.speed * dt) / veh.spec.wr;
      for (const wheel of veh.wheels) wheel.rotation.x += spinDelta;
      veh.pos.y = World.groundAt(veh.pos.x, veh.pos.z);
      veh.updateLights(null);
      veh.updateTransform();
    } else {
      veh.integrate(dt);
    }
  },

  // Puts a real yeti at the driver's door of a car that only pretended to have someone in it.
  pullDriver(veh, wanted = () => true) {
    if (!veh.hasDriver) return null;
    veh.hasDriver = false;
    const door = veh.driverDoorPos(0.95);
    const spot = World.collide(door.x, door.z, 0.4, veh.pos.y + 0.5);
    if (veh.isPolice) return Police.spawnCop(spot.x, spot.z);

    const game = this.game;
    const focus = game.focusPos();
    const idle = (p) => !p.dead && !p.missionEnemy && !p.inCar && p.pos.distanceTo(focus) > 60;
    let ped = game.peds.find((p) => idle(p) && wanted(p)) || game.peds.find(idle);
    if (!ped) {
      ped = new Ped(game.scene, 'civ');
      game.peds.push(ped);
    }
    ped.killedByPlayer = false;
    ped.place({ x: spot.x, z: spot.z, block: findClosestBlock(spot.x, spot.z), side: 0 });
    ped.standAt(spot.x, spot.z, veh.yaw);
    return ped;
  },

  // Someone attacked this car, or it is on fire: the driver speeds off or gets out.
  alarm(veh, threat, cause) {
    if (!veh.hasDriver || veh.occupied || veh.destroyed) return;
    veh.threat = threat.clone();
    if (veh.bailIn > 0) return;

    const canDrive = veh.ai === 'traffic' && !veh.isPolice && veh.health > 45;
    if (cause === 'shot' && canDrive && (veh.panicT > 0 || Math.random() < 0.6)) {
      if (!(veh.panicT > 0)) Sound.horn();
      veh.panicT = 9;
      veh.reckless = true;
      veh.cruise = 25;
      return;
    }
    veh.ai = 'wreck';
    veh.turn = null;
    veh.bailCause = cause;
    veh.bailIn = cause === 'crash' ? 1.4 + Math.random() : cause === 'fire' ? 0.7 : 0.35;
  },

  _tickDriver(veh, dt) {
    if (veh.health < 18) this.alarm(veh, veh.pos, 'fire');
    if (veh.panicT > 0) {
      veh.panicT -= dt;
      veh.boxedT = veh.speed < 1 ? (veh.boxedT || 0) + dt : 0;
      if (veh.boxedT > 1.6) {
        veh.panicT = 0;
        this.alarm(veh, veh.threat, 'boxed');
      } else if (veh.panicT <= 0) {
        veh.reckless = false;
        veh.cruise = 11 + Math.random() * 5;
      }
    }
    if (!(veh.bailIn > 0)) return;
    veh.bailIn -= dt;
    if (veh.bailIn > 0) return;
    if (Math.abs(veh.speed) > 5 && veh.health >= 18) { veh.bailIn = 0.1; return; }

    const cause = veh.bailCause;
    const jumping = Math.abs(veh.speed) > 5;
    if (veh.openDoor) veh.openDoor(1.4);
    const driver = this.pullDriver(veh);
    if (!driver || driver.kind === 'cop') return;
    driver.killedByPlayer = !!veh.lastHitByPlayer;
    if (jumping) {
      const sinY = Math.sin(veh.yaw);
      const cosY = Math.cos(veh.yaw);
      driver.hit(6, veh.pos, new THREE.Vector3(-cosY * 4, 2.4, sinY * 4));
    }
    driver.killedByPlayer = false;
    if (cause === 'crash' && driver.temper === 'boxer') {
      driver.state = 'box';
      driver.timer = 14;
    } else {
      driver.scare(veh.threat, cause === 'crash' ? 6 : 13);
    }
    driver.say(cause === 'crash' ? 'crash' : 'flee');
  },

  stream(dt, anchorPos, pinnedSet) {
    this._streamTimer = (this._streamTimer || 0) - dt;
    if (this._streamTimer > 0) return;
    this._streamTimer = 0.5;

    for (let idx = this.cars.length - 1; idx >= 0; idx--) {
      const veh = this.cars[idx];
      if (veh.occupied || veh.mission || pinnedSet.has(veh)) continue;
      const dist = veh.pos.distanceTo(anchorPos);
      if (dist > 270 || (veh.sunk && dist > 60)) {
        veh.dispose();
        this.cars.splice(idx, 1);
      }
    }

    let activeCount = 0;
    for (const veh of this.cars) {
      if (veh.ai === 'traffic') activeCount++;
    }

    if (activeCount < this.target) {
      let patrolCount = 0;
      for (const veh of this.cars) {
        if (veh.isPolice && veh.ai === 'traffic') patrolCount++;
      }
      const spawnType = patrolCount < 2 && Math.random() < 0.18 ? 'police' : undefined;
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = World.randomRoadPoint();
        const range = Math.hypot(candidate.x - anchorPos.x, candidate.z - anchorPos.z);
        if (range < 70 || range > 230) continue;
        const crowded = this.cars.some(
          (v) => U.dist2(v.pos.x, v.pos.z, candidate.x, candidate.z) < 100
        );
        if (crowded) continue;
        this.cars.push(this.spawnAt(candidate, spawnType));
        break;
      }
    }
  },

  update(dt, simCtx) {
    for (const veh of this.cars) {
      if (veh.hasDriver && !veh.occupied && !veh.destroyed) this._tickDriver(veh, dt);
      if (veh.occupied || veh.ai !== 'traffic') continue;
      if (veh.destroyed) {
        veh.ai = 'wreck';
        continue;
      }
      this.drive(veh, dt, simCtx, Signals);
    }

    for (const veh of this.cars) {
      const abandoned = !veh.occupied && (veh.ai === 'wreck' || veh.ai === null);
      if (!abandoned) continue;
      const moving =
        Math.abs(veh.speed) > 0.05 ||
        veh.airborne ||
        Math.abs(veh.vlat) > 0.05 ||
        Math.abs(veh.pitchV) > 0.05 ||
        Math.abs(veh.rollV) > 0.05;
      if (moving) {
        veh.drive(dt, { throttle: 0, steer: 0, handbrake: true });
      }
    }
  }
};

const Signals = {
  t: 0,
  cycle: 24,

  state(axis) {
    const halfCycle = this.cycle * 0.5;
    const localPhase = axis === 'z' ? this.t : (this.t + halfCycle) % this.cycle;
    if (localPhase < halfCycle - 3) return 'green';
    if (localPhase < halfCycle - 1) return 'yellow';
    return 'red';
  },

  update(dt) {
    this.t = (dt + this.t) % this.cycle;
    if (!World.signalHeads) { return; }

    this._refreshAcc = (this._refreshAcc || 0) + dt;
    if (this._refreshAcc < 0.2) return;
    this._refreshAcc = 0;

    const headMesh = World.signalHeads;
    const lampColor = new THREE.Color();
    const list = World.signalList;

    for (let idx = 0; idx < list.length; idx++) {
      const phase = this.state(list[idx].axis);
      if (phase === 'green') {
        lampColor.setRGB(0.1, 5, 1.2);
      } else if (phase === 'yellow') {
        lampColor.setRGB(4, 2.6, 0.05);
      } else {
        lampColor.setRGB(5, 0.15, 0.05);
      }
      headMesh.setColorAt(idx, lampColor);
    }
    headMesh.instanceColor.needsUpdate = true;
  }
};
