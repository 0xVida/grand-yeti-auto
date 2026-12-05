// Frost City View Budget
// Keeps what the camera cannot see, or could barely see, off the GPU. Static city
// meshes are cut into regions that cull on their own; shop fittings, cars and
// citizens drop out once they are only a few pixels tall.

const ViewBudget = (() => {
  // peds / cars / staff: draw distance in metres (staff: shopkeepers, diners and mannequins). fitting / carPart: smallest size worth drawing (radius over distance).
  // room: how near the small things inside a shop are drawn, in metres.
  // trim: how near a block's rails, window sills, icicles and light strings are drawn, in metres.
  // shade: shop fittings with a smaller radius than this cast no shadow.
  // `lit` is how many indoor lamps are on at once: every lamp costs time on every surface in view.
  const BUDGETS = {
    low:    { peds: 95,  trim: 175, staff: 60,  cars: 185, fitting: 0.0075, carPart: 0.006,  room: 62,  shade: 1.2, lit: 3 },
    medium: { peds: 125, trim: 200, staff: 75,  cars: 205, fitting: 0.006,  carPart: 0.0035, room: 75,  shade: 0.5, lit: 3 },
    high:   { peds: 155, trim: 225, staff: 95,  cars: 250, fitting: 0.0045, carPart: 0.002,  room: 95,  shade: 0.2, lit: 3 },
    ultra:  { peds: 175, trim: 260, staff: 120, cars: 280, fitting: 0,      carPart: 0,      room: 130, shade: 0,   lit: 3 }
  };
  const REGION = 140;          // metres per city region
  const LARGE_BATCH = 12000;   // triangles before a mesh is worth cutting up
  const HIDDEN_LAYER = 9;      // the camera never looks at this layer
  const ALWAYS_DRAWN = 14;     // metres around the camera that never cull

  const regionKey = (x, z) => `${Math.floor(x / REGION)}:${Math.floor(z / REGION)}`;

  function groupByRegion(count, readPoint) {
    const regions = new Map();
    const pt = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      readPoint(i, pt);
      const key = regionKey(pt.x, pt.z);
      if (!regions.has(key)) regions.set(key, []);
      regions.get(key).push(i);
    }
    return regions;
  }

  // Same vertices on the GPU, separate bounds.
  function shareGeometry(source) {
    const geo = new THREE.BufferGeometry();
    for (const name of Object.keys(source.attributes)) geo.setAttribute(name, source.attributes[name]);
    if (source.index) geo.setIndex(source.index);
    return geo;
  }

  function copyMeshSettings(from, to) {
    to.position.copy(from.position);
    to.quaternion.copy(from.quaternion);
    to.scale.copy(from.scale);
    to.castShadow = from.castShadow;
    to.receiveShadow = from.receiveShadow;
    to.renderOrder = from.renderOrder;
    to.name = from.name;
    to.frustumCulled = true;
  }

  function splitInstances(mesh) {
    const mat = new THREE.Matrix4();
    const regions = groupByRegion(mesh.count, (i, pt) => {
      mesh.getMatrixAt(i, mat);
      pt.setFromMatrixPosition(mat);
    });
    if (regions.size < 2) return null;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const unit = mesh.geometry.boundingSphere;
    const tint = new THREE.Color();

    return Array.from(regions.values()).map((ids) => {
      const part = new THREE.InstancedMesh(shareGeometry(mesh.geometry), mesh.material, ids.length);
      const bounds = new THREE.Box3();
      const ball = new THREE.Sphere();
      ids.forEach((id, n) => {
        mesh.getMatrixAt(id, mat);
        part.setMatrixAt(n, mat);
        if (mesh.instanceColor) {
          mesh.getColorAt(id, tint);
          part.setColorAt(n, tint);
        }
        ball.copy(unit).applyMatrix4(mat);
        bounds.expandByPoint(ball.center.clone().addScalar(ball.radius));
        bounds.expandByPoint(ball.center.clone().addScalar(-ball.radius));
      });
      part.geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      copyMeshSettings(mesh, part);
      return part;
    });
  }

  function splitTriangles(mesh) {
    const src = mesh.geometry;
    const pos = src.attributes.position;
    const idx = src.index;
    const at = idx ? (n) => idx.getX(n) : (n) => n;
    const triCount = (idx ? idx.count : pos.count) / 3;
    const regions = groupByRegion(triCount, (t, pt) => {
      const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2);
      pt.set((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, 0, (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3);
    });
    if (regions.size < 2) return null;

    return Array.from(regions.values()).map((tris) => {
      const Ids = pos.count > 65535 ? Uint32Array : Uint16Array;
      const ids = new Ids(tris.length * 3);
      const bounds = new THREE.Box3();
      const pt = new THREE.Vector3();
      tris.forEach((t, n) => {
        for (let k = 0; k < 3; k++) {
          const v = at(t * 3 + k);
          ids[n * 3 + k] = v;
          bounds.expandByPoint(pt.fromBufferAttribute(pos, v));
        }
      });
      const geo = shareGeometry(src);
      geo.setIndex(new THREE.BufferAttribute(ids, 1));
      geo.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      const part = new THREE.Mesh(geo, mesh.material);
      copyMeshSettings(mesh, part);
      return part;
    });
  }

  function triangles(mesh) {
    const g = mesh.geometry;
    return ((g.index ? g.index.count : g.attributes.position.count) / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
  }

  const setDrawn = (node, drawn) => node.layers.set(drawn ? 0 : HIDDEN_LAYER);

  return {
    tier: BUDGETS.medium,
    fittings: [],
    staff: [],
    lamps: [],
    trims: [],
    _timer: 0,
    _frustum: new THREE.Frustum(),
    _viewMat: new THREE.Matrix4(),
    _ball: new THREE.Sphere(),

    // Cuts the finished city into regions. `keep` lists meshes other systems still write to.
    splitCity(root, keep) {
      this.trims = [];
      for (const mesh of root.children.slice()) {
        if (!mesh.isMesh || keep.has(mesh) || Array.isArray(mesh.material) || triangles(mesh) < LARGE_BATCH) continue;
        if (!mesh.isInstancedMesh && !/^batch_/.test(mesh.name)) continue;
        const parts = mesh.isInstancedMesh ? splitInstances(mesh) : splitTriangles(mesh);
        if (!parts) continue;
        root.remove(mesh);
        root.add(...parts);
      }
      for (const mesh of root.children) if (mesh.name === 'batch_homeFine') this.trims.push(mesh);
    },

    init(shopRoot, quality) {
      this.fittings = [];
      this.staff = [];
      this.lamps = [];
      if (!shopRoot) return void this.setQuality(quality);
      shopRoot.updateMatrixWorld(true);
      shopRoot.traverse((node) => {
        if (node.isPointLight) {
          this.lamps.push({ node, at: node.getWorldPosition(new THREE.Vector3()) });
        } else if (node.isSkinnedMesh) {
          this.staff.push({ node, at: node.getWorldPosition(new THREE.Vector3()) });
        } else if (node.isMesh && !node.isInstancedMesh) {
          if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
          const ball = node.geometry.boundingSphere.clone().applyMatrix4(node.matrixWorld);
          this.fittings.push({ node, at: ball.center, r: ball.radius, casts: node.castShadow, near: !!node.userData.nearOnly });
        }
      });
      this.setQuality(quality);
    },

    setQuality(quality) {
      this.tier = BUDGETS[quality] || BUDGETS.medium;
      this._timer = 0;
      // Keep full sky/hemisphere IBL on rough building walls so mobile/Low houses never crush to black.
      Lighting.u.plainRough.value = 0;
      for (const f of this.fittings) f.node.castShadow = f.casts && (f.near ? this.tier.shade < 0.4 : f.r >= this.tier.shade);
    },

    _carParts(veh) {
      if (veh._viewParts) return veh._viewParts;
      const parts = [];
      veh.mesh.traverse((node) => {
        if (!node.isMesh) return;
        if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
        const s = node.getWorldScale(new THREE.Vector3());
        parts.push({ node, r: node.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) });
      });
      veh._viewParts = parts;
      return parts;
    },

    // Fine detail settles four times a second; the wide checks run every frame.
    _settle(eye, cars, ownCar) {
      const { fitting, carPart, room, trim } = this.tier;
      for (const mesh of this.trims) {
        const ball = mesh.geometry.boundingSphere;
        setDrawn(mesh, Math.hypot(ball.center.x - eye.x, ball.center.z - eye.z) - ball.radius < trim);
      }
      for (const f of this.fittings) {
        const dist = f.at.distanceTo(eye);
        const drawn = f.near ? dist < room : f.r > fitting * dist;
        if (f.drawn !== drawn) setDrawn(f.node, (f.drawn = drawn));
      }

      // The number of lit lamps stays fixed, because changing it rebuilds every material.
      this.lamps.sort((a, b) => a.at.distanceToSquared(eye) - b.at.distanceToSquared(eye));
      this.lamps.forEach((lamp, i) => { lamp.node.visible = i < this.tier.lit; });

      for (const veh of cars) {
        const floor = veh === ownCar ? 0 : carPart * veh.pos.distanceTo(eye);
        for (const part of this._carParts(veh)) {
          const drawn = part.r > floor;
          if (part.drawn !== drawn) setDrawn(part.node, (part.drawn = drawn));
        }
      }
    },

    update(dt, camera, peds, cars, ownCar) {
      const eye = camera.position;
      camera.updateMatrixWorld();
      this._viewMat.multiplyMatrices(camera.projectionMatrix, this._viewMat.copy(camera.matrixWorld).invert());
      this._frustum.setFromProjectionMatrix(this._viewMat);

      const seen = (pos, lift, radius, reach) => {
        const dist = pos.distanceTo(eye);
        if (dist < ALWAYS_DRAWN) return true;
        if (dist > reach) return false;
        this._ball.center.set(pos.x, pos.y + lift, pos.z);
        this._ball.radius = radius;
        return this._frustum.intersectsSphere(this._ball);
      };

      for (const ped of peds) {
        if (!ped.mesh || ped.inCar) continue;
        ped.mesh.visible = seen(ped.pos, 1, 4, this.tier.peds);
      }
      for (const veh of cars) {
        if (!veh.mesh) continue;
        veh.mesh.visible = veh === ownCar || seen(veh.pos, 1, 9, this.tier.cars);
      }

      for (const figure of this.staff) {
        const drawn = seen(figure.at, 1, 3, this.tier.staff);
        if (figure.drawn !== drawn) setDrawn(figure.node, (figure.drawn = drawn));
      }

      this._timer -= dt;
      if (this._timer <= 0) {
        this._timer = ownCar ? 0.08 : 0.2;
        let focus = eye;
        if (ownCar && ownCar.vel) {
          if (!this._leadEye) this._leadEye = new THREE.Vector3();
          const spd = Math.hypot(ownCar.vel.x || 0, ownCar.vel.z || 0);
          const lead = Math.min(42, spd * 1.15);
          if (lead > 2) {
            this._leadEye.set(eye.x + (ownCar.vel.x / spd) * lead, eye.y, eye.z + (ownCar.vel.z / spd) * lead);
            focus = this._leadEye;
          }
        }
        this._settle(focus, cars, ownCar);
      }
    }
  };
})();
