// Road rage
// What drivers do when shouting did not help: some go round whatever blocks the road, on the next lane or
// against the traffic, and some get out to settle it with their fists. Never at a red light.

const RoadRage = (() => {
  const OTHER = (off) => (off < 4 ? 5.7 : 2.1);
  const along = (veh) => Traffic.along(veh);

  const api = {
    out: null,   // the one who got out: { ped, veh, back }

    // Called while a car stands still because of 'cause'
    tick(veh, cause, dt) {
      if (veh.behind !== cause || veh.isPolice || veh.hire || veh.turn || veh.panicT > 0) return; // only the first in the queue can do something
      if (!veh.fuse) { veh.fuse = 8 + Math.random() * 9; const r = Math.random(); veh.plans = r < 0.32 ? 'fight' : r < 0.85 ? 'pass' : 'wait'; }
      if (veh.wait < veh.fuse) return;
      if ((veh.tryIn = (veh.tryIn || 0) - dt) > 0) return;
      veh.tryIn = 0.8;
      if (veh.plans === 'fight' && this.getOut(veh, cause)) return;
      if (veh.plans === 'wait' && veh.wait < veh.fuse + 14) return;
      this.pass(veh, cause);
    },

    // Lofi himself, the car he sits in, or the one he left in the road and still stands next to
    isHis(cause) {
      const g = Game;
      return cause === g.player || (g.driving && cause === g.currentCar) || (!g.driving && cause === Speech.lastCar && cause.pos.distanceTo(g.player.pos) < 12);
    },

    // ---------------------------------------------------- going round
    // Is this lane empty between two points, seen from the car?
    free(veh, off, from, to, ignore) {
      const lane = { ...veh.lane, off }, at = along(veh), way = veh.lane.sgn, g = Game;
      const inIt = (p, half) => {
        const gap = ((lane.axis === 'z' ? p.z : p.x) - at) * way;
        if (gap < from || gap > to) return false;
        const [x, z] = Traffic.laneXZ(lane, 0);
        return Math.abs(lane.axis === 'z' ? p.x - x : p.z - z) < half;
      };
      for (const c of g.cars.concat(Police.cars)) if (c !== veh && c !== ignore && !c.sunk && inIt(c.pos, 2.1)) return false;
      if (!g.driving && inIt(g.player.pos, 1.7)) return false;
      return !g.peds.some((p) => !p.dead && !p.inCar && p !== ignore && inIt(p.pos, 1.5));
    },

    // Metres to the next crossing
    room(veh) {
      const at = along(veh), way = veh.lane.sgn, edge = World.ROAD / 2;
      return Math.min(...World.lines.map((l) => (l - at) * way - edge).filter((d) => d > -2), 999);
    },

    pass(veh, cause) {
      const off = veh.lane.off, room = this.room(veh);
      if (room > 17 && this.free(veh, OTHER(off), -12, 22)) this.swing(veh, OTHER(off), cause);
      else if (off > 0 && off < 4 && room > 46 && this.free(veh, -2.1, -4, 44)) { this.swing(veh, -2.1, cause); veh.overtaking = { home: off, cause }; }
      else return false;
      return true;
    },

    // A curve into another lane, passing close by the thing in the way
    swing(veh, off, cause) {
      const next = { ...veh.lane, off }, at = along(veh), way = veh.lane.sgn, end = Traffic.laneXZ(next, at + way * 13);
      const side = Traffic.laneXZ(next, at + way * 3.2), p0 = [veh.pos.x, veh.pos.z];
      const p1 = [U.lerp(p0[0], side[0], veh.lane.axis === 'z' ? 0.9 : 1), U.lerp(p0[1], side[1], veh.lane.axis === 'z' ? 1 : 0.9)];
      veh.turn = { p0, p1, p2: end, t: 0, len: Math.hypot(end[0] - p0[0], end[1] - p0[1]) * 1.12, lane: next, pass: cause || true };
      veh.wait = 0;
      veh.fuse = 0;
      if (cause && Speech.time() > (Traffic.nextScream || 0)) Traffic.scream({ ...veh, wait: 9, pos: veh.pos, voice: Traffic.voiceOf(veh) }, cause);
    },

    // While on the wrong side: back in as soon as he is past
    comeBack(veh) {
      const o = veh.overtaking;
      if (!o || veh.turn) return;
      const gone = (along(veh) - along({ lane: veh.lane, pos: o.cause.pos })) * veh.lane.sgn;
      if ((gone > 8 || gone < -30) && this.free(veh, o.home, -5, 16, o.cause)) { veh.overtaking = null; this.swing(veh, o.home, null); }
    },

    // Somebody stepped onto the curve he is driving
    blocked(veh) {
      const a = veh.turn, g = Game, near = (p, r) => {
        for (let k = 1; k <= 4; k++) {
          const u = Math.min(1, a.t + (k * 1.6) / a.len), v = 1 - u;
          const x = v * v * a.p0[0] + 2 * v * u * a.p1[0] + u * u * a.p2[0], z = v * v * a.p0[1] + 2 * v * u * a.p1[1] + u * u * a.p2[1];
          if (Math.hypot(p.x - x, p.z - z) < r) return true;
        }
        return false;
      };
      if (!g.driving && near(g.player.pos, 1.55)) return true;
      if (g.cars.some((c) => c !== veh && !c.sunk && near(c.pos, 2.2))) return true;
      return g.peds.some((p) => !p.dead && !p.inCar && near(p.pos, 1.5));
    },

    // ---------------------------------------------------- getting out
    getOut(veh, cause) {
      const g = Game;
      if (this.out || CabRide.fight || !this.isHis(cause) || (typeof Cutscene !== 'undefined' && Cutscene.active) || g.player.dead || Police.wanted > 1 || veh.pos.distanceTo(g.focusPos()) > 15) return false;
      const voice = Traffic.voiceOf(veh), female = voice === 'tasha' || voice === 'denise' || voice === 'nana';
      if (veh.openDoor) veh.openDoor(1.2);
      const ped = Traffic.pullDriver(veh, (p) => p.kind === 'civ' && !p.pair && p.voice === voice);
      if (!ped || ped.kind !== 'civ') return false;
      if (!!ped.look.female === female && voice !== 'cabbie' && voice !== 'nana' && voice !== 'gramps') ped.voice = voice;
      veh.ai = 'wreck'; // stands where it is until he comes back
      veh.speed = 0;
      veh.mission = true;
      Object.assign(ped, { temper: 'boxer', state: 'box', timer: 8 + ped.nerve * 20, quietUntil: 0, fromCar: true });
      if (ped.gun) ped.gun.visible = false;
      this.out = { ped, veh, bangT: 1.2, t: 0 };
      ped.say('box');
      return true;
    },

    release() {
      const { ped, veh } = this.out;
      ped.fromCar = false;
      veh.mission = false;
      this.out = null;
    },

    update(dt) {
      const o = this.out, g = Game;
      if (!o) return;
      const { ped, veh } = o;
      o.t += dt;
      if (ped.dead || veh.destroyed || veh.sunk || veh.occupied || ped.state === 'flee' || ped.state === 'cower' || o.t > 90) {
        if (o.t > 90 && ped.state === 'box') ped.state = 'walk';
        return this.release(); // the car stays behind
      }
      if (ped.state === 'box') {
        // Lofi keeps his doors shut: then the car gets it
        const car = g.driving && g.currentCar;
        if (car && Math.abs(car.speed) < 2 && ped.pos.distanceTo(car.pos) < car.halfL + 1.6 && (o.bangT -= dt) < 0) {
          o.bangT = 1.1 + Math.random() * 0.8;
          ped.punchT = 1;
          ped.punchCombo = (ped.punchCombo + 1) % 3;
          if (Sound.punch) Sound.punch(true);
          if (car.health > 45) car.damage(2.5);
        }
        return;
      }
      if (ped.state !== 'walk') return;
      // Enough. Back to the car and off
      const door = veh.driverDoorPos(0.9);
      ped.walkSpeed = 1.8;
      ped.crossing = false;
      ped.target.set(door.x, 0, door.z);
      if (Math.hypot(ped.pos.x - door.x, ped.pos.z - door.z) > 1.6) return;
      if (veh.openDoor) veh.openDoor(0.6);
      this.release();
      ped.place(World.randomSidewalkPoint());
      Object.assign(veh, { hasDriver: true, ai: 'traffic', plan: undefined, planNode: null, passedNode: null, wait: 0, fuse: 30, plans: 'pass' });
    }
  };
  return api;
})();
