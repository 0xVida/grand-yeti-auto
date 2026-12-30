// Frost City spatial physics: ground elevation, surface classification, collision resolution, line-of-sight & spawn sampling.
(() => {
  const GRID_CELL = 24;
  const GRID_BIAS = 4096;
  const GRID_STRIDE = 8192;
  const GRID_LARGE_CELLS = 16;
  const LEDGE_DISTS = [0.6, 0.9, 1.2, 1.5, 1.9];

  function wrapCellOffset(coord, halfSpan, cellSize) {
    return (((coord + halfSpan) % cellSize) + cellSize) % cellSize;
  }

  function cellKey(cx, cz) {
    return (cx + GRID_BIAS) * GRID_STRIDE + (cz + GRID_BIAS);
  }

  function rampTrig(wedge) {
    if (wedge._yawCached !== wedge.yaw) {
      wedge._yawCached = wedge.yaw;
      wedge._cosY = Math.cos(wedge.yaw);
      wedge._sinY = Math.sin(wedge.yaw);
    }
  }

  Object.assign(World, {
    // Check whether a world coordinate lies inside Glacier Plaza's frozen skating rink.
    onIce(x, z) {
      for (const blk of this.blocks) {
        if (blk.type === 'iceplaza' && Math.abs(x - blk.cx) < 27 && Math.abs(z - blk.cz) < 27) {
          return true;
        }
      }
      return false;
    },

    // Elevation of the gently sloping Frost Harbor snow beach west of the promenade.
    shoreHeight(x) {
      const shelfEdge = -this.half - this.ROAD * 0.5 - 6;
      if (x >= shelfEdge) return 0;
      const t = U.clamp((x - (this.shoreX - 10)) / (shelfEdge - this.shoreX + 10), 0, 1);
      return U.lerp(-0.3, 0, t);
    },

    inWater(x, y = 0) {
      return x < this.shoreX - 4 && y < 0.6;
    },

    // Surface category for footsteps and snow tracks: 'indoor' | 'road' | 'sidewalk' | 'snow'.
    surfaceAt(x, z) {
      const interiorFloors = this.floors || [];
      for (const slab of interiorFloors) {
        if (x >= slab.minX && x <= slab.maxX && z >= slab.minZ && z <= slab.maxZ) {
          return 'indoor';
        }
      }

      const halfRoad = this.ROAD * 0.5;
      if (x <= -this.half - halfRoad - 7) return 'snow';
      if (Math.abs(x) > this.half + halfRoad || Math.abs(z) > this.half + halfRoad) return 'snow';

      const cell = this.CELL;
      const cellX = wrapCellOffset(x, this.half, cell);
      const cellZ = wrapCellOffset(z, this.half, cell);
      if (cellX <= halfRoad || cellX >= cell - halfRoad || cellZ <= halfRoad || cellZ >= cell - halfRoad) {
        return 'road';
      }

      const localX = cellX - halfRoad;
      const localZ = cellZ - halfRoad;
      const edgeDist = Math.min(localX, this.BLOCK - localX, localZ, this.BLOCK - localZ);
      return edgeDist <= this.SIDEWALK ? 'sidewalk' : 'snow';
    },

    // Sample walkable/drivable ground height including curbs, shore slope, pier deck, interior floors, and stunt ramps.
    groundAt(x, z) {
      let elev = 0;
      const cell = this.CELL;
      const halfRoad = this.ROAD * 0.5;
      const cellX = wrapCellOffset(x, this.half, cell);
      const cellZ = wrapCellOffset(z, this.half, cell);

      if (
        x > -this.half && x < this.half &&
        z > -this.half && z < this.half &&
        cellX > halfRoad && cellX < cell - halfRoad &&
        cellZ > halfRoad && cellZ < cell - halfRoad
      ) {
        elev = this.CURB;
      } else if (x < -this.half - halfRoad && x > -this.half - halfRoad - 7) {
        elev = this.CURB;
      } else if (x <= -this.half - halfRoad - 7) {
        elev = this.shoreHeight(x);
      }

      if (this.pier) {
        for (const deck of this.pier.decks) {
          if (x > deck.minX && x < deck.maxX && z > deck.minZ && z < deck.maxZ) elev = Math.max(elev, this.pier.y);
        }
      }

      const interiorFloors = this.floors || [];
      for (const slab of interiorFloors) {
        if (x >= slab.minX && x <= slab.maxX && z >= slab.minZ && z <= slab.maxZ) {
          elev = Math.max(elev, slab.y);
        }
      }

      for (let i = 0; i < this.ramps.length; i++) {
        const wedge = this.ramps[i];
        const relX = x - wedge.x;
        const relZ = z - wedge.z;
        rampTrig(wedge);
        const cosY = wedge._cosY;
        const sinY = wedge._sinY;
        const localX = relX * cosY - relZ * sinY;
        const localZ = relX * sinY + relZ * cosY;
        if (Math.abs(localX) <= wedge.wid * 0.5 && Math.abs(localZ) <= wedge.len * 0.5) {
          const rampElev = wedge.base + ((localZ + wedge.len * 0.5) / wedge.len) * wedge.h;
          elev = Math.max(elev, rampElev);
        }
      }
      return elev;
    },

    // A ramp is only open from its low end. Its sides and its high end are walls for anyone standing lower than the surface.
    _rampWall(x, z, radius, y) {
      const step = radius < 0.6 ? 0.35 : 0.9; // cars reach further up the slope than their own height
      for (let i = 0; i < this.ramps.length; i++) {
        const wedge = this.ramps[i];
        const relX = x - wedge.x;
        const relZ = z - wedge.z;
        const halfW = wedge.wid * 0.5;
        const halfL = wedge.len * 0.5;
        const reach = halfW + halfL + radius;
        if (Math.abs(relX) > reach || Math.abs(relZ) > reach) continue;
        rampTrig(wedge);
        const cosY = wedge._cosY;
        const sinY = wedge._sinY;
        const localX = relX * cosY - relZ * sinY;
        const localZ = relX * sinY + relZ * cosY;
        if (Math.abs(localX) >= halfW + radius || Math.abs(localZ) >= halfL + radius) continue;
        const elev = wedge.base + ((U.clamp(localZ, -halfL, halfL) + halfL) / wedge.len) * wedge.h;
        if (elev - y <= step) continue;

        const toSide = halfW + radius - Math.abs(localX);
        const toHighEnd = halfL + radius - localZ;
        const pushX = toSide < toHighEnd ? (localX >= 0 ? toSide : -toSide) : 0;
        const pushZ = toSide < toHighEnd ? 0 : toHighEnd;
        const dx = pushX * cosY + pushZ * sinY;
        const dz = -pushX * sinY + pushZ * cosY;
        const len = Math.hypot(dx, dz) || 1;
        return { x: x + dx, z: z + dz, nx: dx / len, nz: dz / len };
      }
      return null;
    },

    // Something in front that a yeti can pull himself onto: a boat, the pier, the high end of a ramp.
    ledgeAhead(x, z, yaw, y, radius) {
      if (this.groundAt(x, z) - y > 1.6 && y < 0) return null; // under the pier
      for (let i = 0; i < LEDGE_DISTS.length; i++) {
        const dist = LEDGE_DISTS[i];
        const tx = x + Math.sin(yaw) * dist;
        const tz = z + Math.cos(yaw) * dist;
        const top = this.groundAt(tx, tz);
        const rise = top - y;
        if (rise < 0.9 || rise > 3.45 || this.inWater(tx, top)) continue; // the seabed is no ledge
        if (this.collide(tx, tz, radius, top + 0.5).hit) continue;
        return { x: tx, y: top, z: tz };
      }
      return null;
    },

    // Build or refresh a 24m spatial hash grid over World.colliders when the collider list changes.
    _ensureColliderGrid() {
      const list = this.colliders;
      const len = list ? list.length : 0;
      const tail = len ? list[len - 1] : null;
      if (
        this._colliderGrid &&
        this._colliderGridSrc === list &&
        this._colliderGridLen === len &&
        this._colliderGridTail === tail
      ) {
        return this._colliderGrid;
      }

      const cells = new Map();
      const large = [];
      for (let i = 0; i < len; i++) {
        const box = list[i];
        if (!box) continue;
        const minCX = Math.floor(box.minX / GRID_CELL);
        const maxCX = Math.floor(box.maxX / GRID_CELL);
        const minCZ = Math.floor(box.minZ / GRID_CELL);
        const maxCZ = Math.floor(box.maxZ / GRID_CELL);
        const span = (maxCX - minCX + 1) * (maxCZ - minCZ + 1);
        if (span > GRID_LARGE_CELLS) {
          large.push(i);
          continue;
        }
        for (let cx = minCX; cx <= maxCX; cx++) {
          for (let cz = minCZ; cz <= maxCZ; cz++) {
            const key = cellKey(cx, cz);
            let bucket = cells.get(key);
            if (!bucket) {
              bucket = [];
              cells.set(key, bucket);
            }
            bucket.push(i);
          }
        }
      }

      const seen =
        this._colliderGrid && this._colliderGrid.seen.length >= len
          ? this._colliderGrid.seen
          : new Int32Array(Math.max(len, 64));
      seen.fill(0);

      this._colliderGrid = { cells, large, seen, stamp: 0 };
      this._colliderGridSrc = list;
      this._colliderGridLen = len;
      this._colliderGridTail = tail;
      return this._colliderGrid;
    },

    // Resolve circle-vs-AABB overlap against all static world colliders and valley boundary walls.
    collide(x, z, radius, y = 0) {
      let collided = false;
      let normX = 0;
      let normZ = 0;

      const list = this.colliders;
      const grid = this._ensureColliderGrid();
      const seen = grid.seen;
      let stamp = grid.stamp + 1;
      if (stamp >= 0x7fffffff) {
        seen.fill(0);
        stamp = 1;
      }
      grid.stamp = stamp;

      const pad = radius + 0.5;
      const minCX = Math.floor((x - pad) / GRID_CELL);
      const maxCX = Math.floor((x + pad) / GRID_CELL);
      const minCZ = Math.floor((z - pad) / GRID_CELL);
      const maxCZ = Math.floor((z + pad) / GRID_CELL);
      for (let cx = minCX; cx <= maxCX; cx++) {
        for (let cz = minCZ; cz <= maxCZ; cz++) {
          const bucket = grid.cells.get(cellKey(cx, cz));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const idx = bucket[i];
            if (seen[idx] === stamp) continue;
            seen[idx] = stamp;
            const box = list[idx];
            if (box.h !== undefined && y > box.h) continue;
            if (x > box.minX - radius && x < box.maxX + radius && z > box.minZ - radius && z < box.maxZ + radius) {
              const penWest = x - (box.minX - radius);
              const penEast = (box.maxX + radius) - x;
              const penNorth = z - (box.minZ - radius);
              const penSouth = (box.maxZ + radius) - z;
              const minPen = Math.min(penWest, penEast, penNorth, penSouth);

              if (minPen === penWest) {
                x = box.minX - radius;
                normX = -1;
              } else if (minPen === penEast) {
                x = box.maxX + radius;
                normX = 1;
              } else if (minPen === penNorth) {
                z = box.minZ - radius;
                normZ = -1;
              } else {
                z = box.maxZ + radius;
                normZ = 1;
              }
              collided = true;
            }
          }
        }
      }
      const large = grid.large;
      for (let i = 0; i < large.length; i++) {
        const idx = large[i];
        if (seen[idx] === stamp) continue;
        seen[idx] = stamp;
        const box = list[idx];
        if (box.h !== undefined && y > box.h) continue;
        if (x > box.minX - radius && x < box.maxX + radius && z > box.minZ - radius && z < box.maxZ + radius) {
          const penWest = x - (box.minX - radius);
          const penEast = (box.maxX + radius) - x;
          const penNorth = z - (box.minZ - radius);
          const penSouth = (box.maxZ + radius) - z;
          const minPen = Math.min(penWest, penEast, penNorth, penSouth);

          if (minPen === penWest) {
            x = box.minX - radius;
            normX = -1;
          } else if (minPen === penEast) {
            x = box.maxX + radius;
            normX = 1;
          } else if (minPen === penNorth) {
            z = box.minZ - radius;
            normZ = -1;
          } else {
            z = box.maxZ + radius;
            normZ = 1;
          }
          collided = true;
        }
      }

      const wedge = this._rampWall(x, z, radius, y);
      if (wedge) {
        x = wedge.x;
        z = wedge.z;
        normX = wedge.nx;
        normZ = wedge.nz;
        collided = true;
      }

      // Outer safety clamp sealed inside the solid road construction barricades & alpine forest-edge colliders
      const westBound = this.shoreX - 180;
      const eastBound = this.half + 22;
      const zBound = this.half + 22;
      if (x < westBound) { x = westBound; normX = 1; collided = true; }
      if (x > eastBound) { x = eastBound; normX = -1; collided = true; }
      if (z < -zBound) { z = -zBound; normZ = 1; collided = true; }
      if (z > zBound) { z = zBound; normZ = -1; collided = true; }

      return { x, z, hit: collided, nx: normX, nz: normZ };
    },

    // Segment-vs-collider slab test returning normalized hit distance [0, 1] (1 = unobstructed).
    segmentHit(x0, y0, z0, x1, y1, z1) {
      let closestT = 1;
      const deltaX = x1 - x0;
      const deltaY = y1 - y0;
      const deltaZ = z1 - z0;
      const list = this.colliders;
      const absDX = Math.abs(deltaX);
      const absDZ = Math.abs(deltaZ);

      const minCX = Math.floor((x0 < x1 ? x0 : x1) / GRID_CELL);
      const maxCX = Math.floor((x0 > x1 ? x0 : x1) / GRID_CELL);
      const minCZ = Math.floor((z0 < z1 ? z0 : z1) / GRID_CELL);
      const maxCZ = Math.floor((z0 > z1 ? z0 : z1) / GRID_CELL);
      const cellCount = (maxCX - minCX + 1) * (maxCZ - minCZ + 1);

      if (cellCount <= 24) {
        const grid = this._ensureColliderGrid();
        const seen = grid.seen;
        let stamp = grid.stamp + 1;
        if (stamp >= 0x7fffffff) {
          seen.fill(0);
          stamp = 1;
        }
        grid.stamp = stamp;

        for (let cx = minCX; cx <= maxCX; cx++) {
          for (let cz = minCZ; cz <= maxCZ; cz++) {
            const bucket = grid.cells.get(cellKey(cx, cz));
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
              const idx = bucket[i];
              if (seen[idx] === stamp) continue;
              seen[idx] = stamp;
              const box = list[idx];
              let tMin = 0;
              let tMax = 1;
              if (absDX < 1e-6) {
                if (x0 < box.minX || x0 > box.maxX) continue;
              } else {
                let tx0 = (box.minX - x0) / deltaX;
                let tx1 = (box.maxX - x0) / deltaX;
                if (tx0 > tx1) { const tmp = tx0; tx0 = tx1; tx1 = tmp; }
                if (tx0 > tMin) tMin = tx0;
                if (tx1 < tMax) tMax = tx1;
                if (tMin > tMax) continue;
              }
              if (absDZ < 1e-6) {
                if (z0 < box.minZ || z0 > box.maxZ) continue;
              } else {
                let tz0 = (box.minZ - z0) / deltaZ;
                let tz1 = (box.maxZ - z0) / deltaZ;
                if (tz0 > tz1) { const tmp = tz0; tz0 = tz1; tz1 = tmp; }
                if (tz0 > tMin) tMin = tz0;
                if (tz1 < tMax) tMax = tz1;
                if (tMin > tMax) continue;
              }
              const hitY = y0 + deltaY * tMin;
              if (box.h !== undefined && hitY > box.h) continue;
              if (tMin < closestT) closestT = tMin;
            }
          }
        }
        const large = grid.large;
        for (let i = 0; i < large.length; i++) {
          const idx = large[i];
          if (seen[idx] === stamp) continue;
          seen[idx] = stamp;
          const box = list[idx];
          let tMin = 0;
          let tMax = 1;
          if (absDX < 1e-6) {
            if (x0 < box.minX || x0 > box.maxX) continue;
          } else {
            let tx0 = (box.minX - x0) / deltaX;
            let tx1 = (box.maxX - x0) / deltaX;
            if (tx0 > tx1) { const tmp = tx0; tx0 = tx1; tx1 = tmp; }
            if (tx0 > tMin) tMin = tx0;
            if (tx1 < tMax) tMax = tx1;
            if (tMin > tMax) continue;
          }
          if (absDZ < 1e-6) {
            if (z0 < box.minZ || z0 > box.maxZ) continue;
          } else {
            let tz0 = (box.minZ - z0) / deltaZ;
            let tz1 = (box.maxZ - z0) / deltaZ;
            if (tz0 > tz1) { const tmp = tz0; tz0 = tz1; tz1 = tmp; }
            if (tz0 > tMin) tMin = tz0;
            if (tz1 < tMax) tMax = tz1;
            if (tMin > tMax) continue;
          }
          const hitY = y0 + deltaY * tMin;
          if (box.h !== undefined && hitY > box.h) continue;
          if (tMin < closestT) closestT = tMin;
        }
      } else {
        for (let i = 0; i < list.length; i++) {
          const box = list[i];
          let tMin = 0;
          let tMax = 1;
          if (absDX < 1e-6) {
            if (x0 < box.minX || x0 > box.maxX) continue;
          } else {
            let tx0 = (box.minX - x0) / deltaX;
            let tx1 = (box.maxX - x0) / deltaX;
            if (tx0 > tx1) { const tmp = tx0; tx0 = tx1; tx1 = tmp; }
            if (tx0 > tMin) tMin = tx0;
            if (tx1 < tMax) tMax = tx1;
            if (tMin > tMax) continue;
          }
          if (absDZ < 1e-6) {
            if (z0 < box.minZ || z0 > box.maxZ) continue;
          } else {
            let tz0 = (box.minZ - z0) / deltaZ;
            let tz1 = (box.maxZ - z0) / deltaZ;
            if (tz0 > tz1) { const tmp = tz0; tz0 = tz1; tz1 = tmp; }
            if (tz0 > tMin) tMin = tz0;
            if (tz1 < tMax) tMax = tz1;
            if (tMin > tMax) continue;
          }
          const hitY = y0 + deltaY * tMin;
          if (box.h !== undefined && hitY > box.h) continue;
          if (tMin < closestT) closestT = tMin;
        }
      }

      return closestT;
    },

    nearestLine(coord) {
      let closest = this.lines[0];
      let bestDist = Math.abs(closest - coord);
      for (let i = 1; i < this.lines.length; i++) {
        const dist = Math.abs(this.lines[i] - coord);
        if (dist < bestDist) {
          bestDist = dist;
          closest = this.lines[i];
        }
      }
      return closest;
    },

    lineIndex(coord) {
      return Math.round((coord + this.half) / this.CELL);
    },

    // Sample a right-hand traffic lane position and heading for vehicle spawns.
    randomRoadPoint(randFn = Math.random) {
      const lineIdx = Math.floor(randFn() * this.lines.length);
      const along = -this.half + 10 + randFn() * (this.span - 20);
      const axisCoord = this.lines[lineIdx];
      const sgn = randFn() < 0.5 ? 1 : -1;
      const laneOff = randFn() < 0.5 ? 2.1 : 5.7;

      if (randFn() < 0.5) {
        return {
          x: axisCoord - sgn * laneOff,
          z: along,
          dir: sgn > 0 ? 0 : Math.PI,
          axis: 'z',
          line: lineIdx,
          sgn,
          lane: laneOff
        };
      }
      return {
        x: along,
        z: axisCoord + sgn * laneOff,
        dir: sgn > 0 ? Math.PI / 2 : -Math.PI / 2,
        axis: 'x',
        line: lineIdx,
        sgn,
        lane: laneOff
      };
    },

    // Sample a pedestrian sidewalk point around a random (or nearby) city block.
    randomSidewalkPoint(randFn = Math.random, nearPt) {
      let chosen = this.blocks[Math.floor(randFn() * this.blocks.length)];
      if (nearPt) {
        const nearby = this.blocks.filter((blk) => U.dist2(blk.cx, blk.cz, nearPt.x, nearPt.z) < 150 * 150);
        if (nearby.length) chosen = nearby[Math.floor(randFn() * nearby.length)];
      }
      const perimeter = this.BLOCK * 0.5 - 2.2;
      const edge = Math.floor(randFn() * 4);
      const slide = (randFn() - 0.5) * 2 * perimeter;
      const edgeCoords = [
        [chosen.cx + slide, chosen.cz - perimeter],
        [chosen.cx + perimeter, chosen.cz + slide],
        [chosen.cx + slide, chosen.cz + perimeter],
        [chosen.cx - perimeter, chosen.cz + slide]
      ];
      return { x: edgeCoords[edge][0], z: edgeCoords[edge][1], block: chosen, side: edge };
    },

    // Per-frame city lighting, pine wind sway, and rooftop aviation beacon updates.
    update(_dt, timeSec) {
      const nightLevel = Env.lights;
      Coast.night.value = nightLevel;
      Coast.light.opacity = nightLevel * 0.31;
      if (this.windUniform) {
        this.windUniform.value = timeSec;
      }
      if (this.poolMat && typeof Env !== 'undefined') {
        this.poolMat.opacity = nightLevel * 0.17;
        this.poolMat.visible = nightLevel > 0.02;
      }
      if (this.beacons) {
        const strobeOn = (timeSec % 1.6) < 0.2;
        for (const beacon of this.beacons) {
          beacon.visible = strobeOn;
        }
      }
      if (this.barricadeBeaconMat) {
        const pulse = (timeSec % 1.1) < 0.55 ? 4.2 : 0.7;
        this.barricadeBeaconMat.emissiveIntensity = pulse + nightLevel * 1.4;
      }
    }
  });
})();
