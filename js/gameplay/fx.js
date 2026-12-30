// Frost City Visual Effects & Dual-Layer Snow Footprints
// GPU point-sprite particle pools, drifting tire ribbons, bullet tracers, pooled flash
// lights, fire/explosion bursts, and snow-boot indentation + dry-ground track decals.

const FROST_SPRITE_VERT = `
attribute float size;
attribute vec4 tint;
varying vec4 vTint;
uniform float ptScale;
void main() {
  vTint = tint;
  vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * ptScale / max(-viewPos.z, 0.1);
  gl_Position = projectionMatrix * viewPos;
}`;

const FROST_SPRITE_FRAG = `
uniform sampler2D map;
uniform float useMap;
varying vec4 vTint;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float radial = length(offset) * 2.0;
  float mask = useMap > 0.5
    ? texture2D(map, gl_PointCoord).a
    : (1.0 - smoothstep(0.2, 1.0, radial));
  gl_FragColor = vec4(vTint.rgb, vTint.a * mask);
  if (gl_FragColor.a <= 0.004) { discard; }
  #include  <encodings_fragment>
}`;

const FROST_SKID_VERT = `
attribute float alpha;
varying float vAlpha;
void main() {
  vAlpha = alpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FROST_SKID_FRAG = `
varying float vAlpha;
void main() {
  gl_FragColor = vec4(0.02, 0.02, 0.025, vAlpha * 0.55);
}`;

function _buildBootPrintTexture(recessed) {
  const cv = Tex.canvas(64, 96);
  if (!cv) return null;
  const g2d = cv.getContext('2d');
  g2d.clearRect(0, 0, 64, 96);

  if (recessed) {
    // Raised powdery rim framing the pressed boot hollow
    g2d.fillStyle = 'rgba(246, 252, 255, 0.48)';
    g2d.beginPath();
    g2d.ellipse(32, 48, 25, 42, 0, 0, Math.PI * 2);
    g2d.fill();

    // Sunken ice-blue shadow inside sole and heel cavity
    const grad = g2d.createRadialGradient(30, 44, 4, 32, 48, 36);
    grad.addColorStop(0, 'rgba(34, 62, 92, 0.82)');
    grad.addColorStop(0.65, 'rgba(62, 96, 128, 0.68)');
    grad.addColorStop(1, 'rgba(120, 156, 188, 0.0)');
    g2d.fillStyle = grad;
    g2d.beginPath();
    g2d.ellipse(32, 34, 17, 22, 0, 0, Math.PI * 2);
    g2d.fill();
    g2d.beginPath();
    g2d.ellipse(32, 68, 13, 15, 0, 0, Math.PI * 2);
    g2d.fill();
  } else {
    // Packed snow residue left on dry pavement or indoor floors
    g2d.fillStyle = 'rgba(238, 247, 255, 0.88)';
    g2d.beginPath();
    g2d.ellipse(32, 33, 15, 21, 0, 0, Math.PI * 2);
    g2d.fill();
    g2d.beginPath();
    g2d.ellipse(32, 68, 12, 14, 0, 0, Math.PI * 2);
    g2d.fill();

    g2d.fillStyle = 'rgba(180, 205, 225, 0.45)';
    for (const rowY of [22, 32, 42, 66]) {
      g2d.fillRect(19, rowY, 26, 3);
    }
  }
  return Tex.make(cv, { repeat: false });
}

function _buildBloodFootprintTexture() {
  const cv = Tex.canvas(64, 96);
  if (!cv) return null;
  const g2d = cv.getContext('2d');
  g2d.clearRect(0, 0, 64, 96);

  // Forefoot sole silhouette
  g2d.fillStyle = 'rgba(255, 255, 255, 0.94)';
  g2d.beginPath();
  g2d.ellipse(32, 33, 15, 22, 0, 0, Math.PI * 2);
  g2d.fill();

  // Heel silhouette
  g2d.beginPath();
  g2d.ellipse(32, 69, 12, 14, 0, 0, Math.PI * 2);
  g2d.fill();

  // Subtle boot tread notches
  g2d.globalCompositeOperation = 'destination-out';
  g2d.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const rowY of [23, 33, 43, 67]) {
    g2d.fillRect(18, rowY, 28, 3);
  }
  g2d.globalCompositeOperation = 'source-over';
  return Tex.make(cv, { repeat: false });
}

function _buildBloodPoolGeometry() {
  const geo = new THREE.CircleGeometry(0.82, 20);
  const pos = geo.attributes.position;
  for (let i = 1; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ang = Math.atan2(y, x);
    const wobble = 1.0 + 0.2 * Math.sin(ang * 3 + 0.4) + 0.13 * Math.cos(ang * 5 - 0.7) + 0.07 * Math.sin(ang * 7);
    pos.setXY(i, x * wobble, y * wobble);
  }
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function _buildScorchGeometry() {
  const geo = new THREE.CircleGeometry(3.3, 24);
  const pos = geo.attributes.position;
  for (let i = 1; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ang = Math.atan2(y, x);
    const wobble = 1.0 + 0.14 * Math.sin(ang * 4 + 0.6) + 0.09 * Math.cos(ang * 7 - 0.3);
    pos.setXY(i, x * wobble, y * wobble);
  }
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

const ParticlePool = class {
  constructor(scene, capacity, additive, spriteTex) {
    this.max = capacity;
    this.n = 0;

    this.p = new Float32Array(capacity * 3);
    this.v = new Float32Array(capacity * 3);
    this.life = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.size0 = new Float32Array(capacity);
    this.size1 = new Float32Array(capacity);
    this.col = new Float32Array(capacity * 4);
    this.drag = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);

    const geom = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
    this.tintAttr = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);

    geom.setAttribute('position', this.posAttr);
    geom.setAttribute('size', this.sizeAttr);
    geom.setAttribute('tint', this.tintAttr);
    geom.setDrawRange(0, 0);

    const spriteMat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: spriteTex },
        useMap: { value: spriteTex ? 1 : 0 },
        ptScale: { value: 600 }
      },
      vertexShader: FROST_SPRITE_VERT,
      fragmentShader: FROST_SPRITE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: !additive ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    this.mat = spriteMat;

    const pointCloud = new THREE.Points(geom, spriteMat);
    pointCloud.frustumCulled = false;
    pointCloud.renderOrder = 5;
    scene.add(pointCloud);
    this.points = pointCloud;
    this.geo = geom;
  }

  emit(px, py, pz, vx, vy, vz, lifespan, startSz, endSz, r, g, b, a, dragCoeff = 1, gravity = 0) {
    const slot = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    const i3 = slot * 3;
    const i4 = slot * 4;

    this.p[i3] = px;
    this.p[i3 + 1] = py;
    this.p[i3 + 2] = pz;
    this.v[i3] = vx;
    this.v[i3 + 1] = vy;
    this.v[i3 + 2] = vz;

    this.life[slot] = lifespan;
    this.age[slot] = 0;
    this.size0[slot] = startSz;
    this.size1[slot] = endSz;
    this.drag[slot] = dragCoeff;
    this.grav[slot] = gravity;

    this.col[i4] = r;
    this.col[i4 + 1] = g;
    this.col[i4 + 2] = b;
    this.col[i4 + 3] = a;
  }

  update(dt) {
    if (this.n === 0) return;
    let writeIdx = 0;
    const outPos = this.posAttr.array;
    const outSize = this.sizeAttr.array;
    const outTint = this.tintAttr.array;

    for (let readIdx = 0; readIdx < this.n; readIdx++) {
      this.age[readIdx] += dt;
      if (this.age[readIdx] >= this.life[readIdx]) continue;

      if (writeIdx !== readIdx) {
        const w3 = writeIdx * 3;
        const r3 = readIdx * 3;
        const w4 = writeIdx * 4;
        const r4 = readIdx * 4;

        this.p[w3] = this.p[r3];
        this.p[w3 + 1] = this.p[r3 + 1];
        this.p[w3 + 2] = this.p[r3 + 2];
        this.v[w3] = this.v[r3];
        this.v[w3 + 1] = this.v[r3 + 1];
        this.v[w3 + 2] = this.v[r3 + 2];

        this.col[w4] = this.col[r4];
        this.col[w4 + 1] = this.col[r4 + 1];
        this.col[w4 + 2] = this.col[r4 + 2];
        this.col[w4 + 3] = this.col[r4 + 3];

        this.life[writeIdx] = this.life[readIdx];
        this.age[writeIdx] = this.age[readIdx];
        this.size0[writeIdx] = this.size0[readIdx];
        this.size1[writeIdx] = this.size1[readIdx];
        this.drag[writeIdx] = this.drag[readIdx];
        this.grav[writeIdx] = this.grav[readIdx];
      }

      const w3 = writeIdx * 3;
      const w4 = writeIdx * 4;
      const damp = Math.exp(-this.drag[writeIdx] * dt);

      this.v[w3] *= damp;
      this.v[w3 + 1] = this.v[w3 + 1] * damp - this.grav[writeIdx] * dt;
      this.v[w3 + 2] *= damp;

      this.p[w3] += this.v[w3] * dt;
      this.p[w3 + 1] += this.v[w3 + 1] * dt;
      this.p[w3 + 2] += this.v[w3 + 2] * dt;

      const frac = this.age[writeIdx] / this.life[writeIdx];
      outPos[w3] = this.p[w3];
      outPos[w3 + 1] = this.p[w3 + 1];
      outPos[w3 + 2] = this.p[w3 + 2];

      outSize[writeIdx] = U.lerp(this.size0[writeIdx], this.size1[writeIdx], frac);
      outTint[w4] = this.col[w4];
      outTint[w4 + 1] = this.col[w4 + 1];
      outTint[w4 + 2] = this.col[w4 + 2];
      outTint[w4 + 3] = this.col[w4 + 3] * (1 - frac) * Math.min(1, this.age[writeIdx] * 12);

      writeIdx++;
    }

    this.n = writeIdx;
    this.geo.setDrawRange(0, writeIdx);
    if (writeIdx > 0) {
      this.posAttr.updateRange.count = writeIdx * 3;
      this.sizeAttr.updateRange.count = writeIdx;
      this.tintAttr.updateRange.count = writeIdx * 4;
      this.posAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.tintAttr.needsUpdate = true;
    }
  }
}

const Effects = {
  shake: 0,

  // Every point light is worked out for every pixel on screen, lit or not, so Low keeps a single one.
  setQuality(quality) {
    this.lit = quality === 'low' ? 1 : 4;
    this.lights.forEach((entry, i) => { entry.l.visible = i < this.lit; });
  },

  init(scene) {
    this.scene = scene;

    // Soft smoke/snow pool & additive spark/flame pool
    this.smoke = new ParticlePool(scene, 1400, false, Tex.smoke());
    this.glow = new ParticlePool(scene, 1200, true, undefined);

    // Skid-mark quad ring buffer
    this.skidMax = 900;
    this.skidN = 0;
    this.skidPos = new Float32Array(this.skidMax * 12);
    this.skidAlpha = new Float32Array(this.skidMax * 4);

    const skidGeo = new THREE.BufferGeometry();
    skidGeo.setAttribute('position', new THREE.BufferAttribute(this.skidPos, 3).setUsage(THREE.DynamicDrawUsage));
    skidGeo.setAttribute('alpha', new THREE.BufferAttribute(this.skidAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    const skidIndices = [];
    for (let q = 0; q < this.skidMax; q++) {
      const b = q * 4;
      skidIndices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    skidGeo.setIndex(skidIndices);
    this.skidGeo = skidGeo;

    const ribbonMat = new THREE.ShaderMaterial({
      vertexShader: FROST_SKID_VERT,
      fragmentShader: FROST_SKID_FRAG,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const ribbonMesh = new THREE.Mesh(skidGeo, ribbonMat);
    ribbonMesh.frustumCulled = false;
    ribbonMesh.renderOrder = 1;
    scene.add(ribbonMesh);
    this.skidMesh = ribbonMesh;
    this.lastSkid = new Map(); // vehicle -> last rear tire positions

    // Bullet tracer line pool
    const maxTracers = 64;
    this.tracerMax = maxTracers;
    this.tracerI = 0;
    this.tracerPos = new Float32Array(this.tracerMax * 6);
    this.tracerCol = new Float32Array(this.tracerMax * 6);
    this.tracerAge = new Float32Array(this.tracerMax).fill(9);

    const tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    tracerGeo.setAttribute('color', new THREE.BufferAttribute(this.tracerCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.tracers = new THREE.LineSegments(
      tracerGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.tracers.frustumCulled = false;
    scene.add(this.tracers);

    // Pooled dynamic point lights for gunshots & blasts
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const ptLight = new THREE.PointLight(0xffaa55, 0, 18, 2);
      scene.add(ptLight);
      this.lights.push({ l: ptLight, t: 0, dur: 0.1, peak: 0 });
    }
    this.setQuality(typeof Game !== 'undefined' ? Game.quality : 'medium');
    this.fires = [];

    // Dual-layer snow footprint pools: recessed snow hollows + fading dry-surface boot tracks
    this.fpMax = 420;
    this.fpIdx = 0;
    this.fpAge = new Float32Array(this.fpMax).fill(99);

    const printGeo = new THREE.PlaneGeometry(0.32, 0.48).rotateX(-Math.PI * 0.5);
    const hollowMat = new THREE.MeshBasicMaterial({
      map: _buildBootPrintTexture(true),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    const residueMat = new THREE.MeshBasicMaterial({
      map: _buildBootPrintTexture(false),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });

    this.fpHoleMax = 260;
    this.fpHoleIdx = 0;
    this.fpHoleAge = new Float32Array(this.fpHoleMax).fill(99);

    this.fpTrackMax = 260;
    this.fpTrackIdx = 0;
    this.fpTrackAge = new Float32Array(this.fpTrackMax).fill(99);

    this.fpHoleMesh = new THREE.InstancedMesh(printGeo, hollowMat, this.fpHoleMax);
    this.fpTrackMesh = new THREE.InstancedMesh(printGeo, residueMat, this.fpTrackMax);
    this.fpHoleMesh.frustumCulled = false;
    this.fpTrackMesh.frustumCulled = false;
    this.fpHoleMesh.renderOrder = 2;
    this.fpTrackMesh.renderOrder = 2;

    this._fpM = new THREE.Matrix4();
    this._fpS = new THREE.Matrix4();
    this._fpZero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._tmpVec = new THREE.Vector3();
    this._tracersDirty = false;
    this._fpLayers = [
      [this.fpHoleMesh, this.fpHoleAge, this.fpHoleMax],
      [this.fpTrackMesh, this.fpTrackAge, this.fpTrackMax]
    ];

    for (let i = 0; i < this.fpHoleMax; i++) this.fpHoleMesh.setMatrixAt(i, this._fpZero);
    for (let i = 0; i < this.fpTrackMax; i++) this.fpTrackMesh.setMatrixAt(i, this._fpZero);
    scene.add(this.fpHoleMesh, this.fpTrackMesh);

    // Pooled fading ground blood puddles (per-slot material for independent opacity fade)
    this.bloodPoolMax = 24;
    this.bloodPoolIdx = 0;
    this.bloodPools = [];
    const poolGeo = _buildBloodPoolGeometry();
    for (let i = 0; i < this.bloodPoolMax; i++) {
      const poolMat = new THREE.MeshBasicMaterial({
        color: 0x420205,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      });
      const mesh = new THREE.Mesh(poolGeo, poolMat);
      mesh.visible = false;
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.bloodPools.push({
        mesh,
        mat: poolMat,
        active: false,
        age: 0,
        dur: 1.4,
        holdDur: 30,
        fadeDur: 10,
        life: 41.4,
        startScale: 0.22,
        targetScale: 1.2,
        curScale: 0.22,
        curR: 0.82 * 0.22,
        baseOpacity: 0.94,
        opacity: 0,
        x: 0,
        z: 0
      });
    }

    // Pooled fading dark-crimson bloody boot-print decals (48 slots, ~18s lifetime)
    this.bloodFpMax = 48;
    this.bloodFpIdx = 0;
    this.bloodFootprints = [];
    const bloodFpGeo = new THREE.PlaneGeometry(0.28, 0.44).rotateX(-Math.PI * 0.5);
    const bloodFpTex = _buildBloodFootprintTexture();
    for (let i = 0; i < this.bloodFpMax; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x420205,
        map: bloodFpTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      });
      const mesh = new THREE.Mesh(bloodFpGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      scene.add(mesh);
      this.bloodFootprints.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 18,
        baseAlpha: 0.85
      });
    }

    // Pooled spinning brass shell casings
    this.shellMax = 24;
    this.shellIdx = 0;
    this.shells = [];
    const shellGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.048, 6);
    const shellMat = new THREE.MeshBasicMaterial({ color: 0xe8bc4f });
    for (let i = 0; i < this.shellMax; i++) {
      const mesh = new THREE.Mesh(shellGeo, shellMat);
      mesh.visible = false;
      scene.add(mesh);
      this.shells.push({
        mesh,
        active: false,
        age: 0,
        life: 1.5,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        groundY: 0.015
      });
    }

    // Pooled explosion fireball domes & ground shockwave rings
    this.blastMax = 8;
    this.blastIdx = 0;
    this.blasts = [];
    const domeGeo = new THREE.SphereGeometry(1, 16, 12);
    const ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    ringGeo.rotateX(-Math.PI * 0.5);
    for (let i = 0; i < this.blastMax; i++) {
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0xffa62b,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.visible = false;
      dome.renderOrder = 6;
      scene.add(dome);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd066,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.visible = false;
      ring.renderOrder = 6;
      scene.add(ring);

      this.blasts.push({ dome, ring, domeMat, ringMat, active: false, age: 0, dur: 0.48 });
    }

    // Pooled persistent explosion ground scorch decals (max 18)
    this.scorchMax = 18;
    this.scorchIdx = 0;
    this.scorchMarks = [];
    const scorchGeo = _buildScorchGeometry();
    const scorchMat = new THREE.MeshBasicMaterial({
      color: 0x0e1014,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4
    });
    for (let i = 0; i < this.scorchMax; i++) {
      const mesh = new THREE.Mesh(scorchGeo, scorchMat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.scorchMarks.push(mesh);
    }
  },

  flash(origin, hexColor, peakIntensity, radius, duration) {
    const limit = Math.min(this.lit, this.lights.length);
    if (limit <= 0) return;
    let chosen = null;
    for (let i = 0; i < limit; i++) {
      const entry = this.lights[i];
      if (entry.t >= entry.dur) {
        chosen = entry;
        break;
      }
      if (!chosen || entry.t / entry.dur > chosen.t / chosen.dur) {
        chosen = entry;
      }
    }
    chosen.l.position.copy(origin);
    chosen.l.color.setHex(hexColor);
    chosen.l.distance = radius;
    chosen.peak = peakIntensity;
    chosen.t = 0;
    chosen.dur = duration;
  },

  skid(wheelKey, px, pz, heading, halfWidth, intensity) {
    const prev = this.lastSkid.get(wheelKey);
    const groundY = World.groundAt(px, pz) + 0.025;
    const stepDist = prev ? Math.hypot(px - prev.x, pz - prev.z) : Infinity;

    if (prev && stepDist < 3 && stepDist > 0.25) {
      const slot = this.skidN % this.skidMax;
      this.skidN++;
      const offX = Math.cos(heading) * halfWidth;
      const offZ = -Math.sin(heading) * halfWidth;

      const p0 = slot * 12;
      this.skidPos[p0] = prev.x - offX;
      this.skidPos[p0 + 1] = prev.y;
      this.skidPos[p0 + 2] = prev.z - offZ;
      this.skidPos[p0 + 3] = prev.x + offX;
      this.skidPos[p0 + 4] = prev.y;
      this.skidPos[p0 + 5] = prev.z + offZ;
      this.skidPos[p0 + 6] = px + offX;
      this.skidPos[p0 + 7] = groundY;
      this.skidPos[p0 + 8] = pz + offZ;
      this.skidPos[p0 + 9] = px - offX;
      this.skidPos[p0 + 10] = groundY;
      this.skidPos[p0 + 11] = pz - offZ;

      const clampedAlpha = U.clamp(intensity, 0.2, 1);
      const a0 = slot * 4;
      this.skidAlpha[a0] = prev.a;
      this.skidAlpha[a0 + 1] = prev.a;
      this.skidAlpha[a0 + 2] = clampedAlpha;
      this.skidAlpha[a0 + 3] = clampedAlpha;

      this.skidGeo.attributes.position.needsUpdate = true;
      this.skidGeo.attributes.alpha.needsUpdate = true;
      prev.x = px;
      prev.y = groundY;
      prev.z = pz;
      prev.a = clampedAlpha;
    } else if (!prev) {
      this.lastSkid.set(wheelKey, { x: px, y: groundY, z: pz, a: U.clamp(intensity, 0.2, 1) });
    } else if (stepDist >= 3) {
      prev.x = px;
      prev.y = groundY;
      prev.z = pz;
      prev.a = U.clamp(intensity, 0.2, 1);
    }
  },

  endSkid(wheelKey) {
    this.lastSkid.delete(wheelKey);
  },

  footprint(px, py, pz, heading, leftFoot, walker) {
    if (!this.fpHoleMesh || !this.fpTrackMesh) return;

    const lateral = leftFoot ? 0.16 : -0.16;
    const fx = px + Math.cos(heading) * lateral;
    const fz = pz - Math.sin(heading) * lateral;
    const surface = World.surfaceAt ? World.surfaceAt(fx, fz) : 'snow';
    const fy = (World.groundAt ? World.groundAt(fx, fz) : py) + 0.022;

    if (surface === 'snow') {
      if (walker) walker.snowBoots = 1.0;
      const slot = this.fpHoleIdx;
      this.fpHoleIdx = (this.fpHoleIdx + 1) % this.fpHoleMax;
      this.fpHoleAge[slot] = 0;

      this._fpM.makeRotationY(heading);
      this._fpM.setPosition(fx, fy, fz);
      this.fpHoleMesh.setMatrixAt(slot, this._fpM);
      this.fpHoleMesh.instanceMatrix.needsUpdate = true;
    } else {
      const bootSnow = walker ? walker.snowBoots || 0 : 0;
      if (bootSnow <= 0.08) return;

      const slot = this.fpTrackIdx;
      this.fpTrackIdx = (this.fpTrackIdx + 1) % this.fpTrackMax;
      this.fpTrackAge[slot] = 0;

      const printScale = 0.42 + bootSnow * 0.62;
      this._fpM.makeRotationY(heading);
      this._fpS.makeScale(printScale, 1, printScale);
      this._fpM.multiply(this._fpS);
      this._fpM.setPosition(fx, fy, fz);
      this.fpTrackMesh.setMatrixAt(slot, this._fpM);
      this.fpTrackMesh.instanceMatrix.needsUpdate = true;

      if (walker) walker.snowBoots = Math.max(0, bootSnow - 0.17);
    }
  },

  tracer(startPt, endPt) {
    this.tracerI = (this.tracerI + 1) % this.tracerMax;
    const o = this.tracerI * 6;
    this.tracerPos[o] = startPt.x;
    this.tracerPos[o + 1] = startPt.y;
    this.tracerPos[o + 2] = startPt.z;
    this.tracerPos[o + 3] = endPt.x;
    this.tracerPos[o + 4] = endPt.y;
    this.tracerPos[o + 5] = endPt.z;
    this.tracerAge[this.tracerI] = 0;
    this._tracersDirty = true;
    this.tracers.geometry.attributes.position.needsUpdate = true;
  },

  muzzle(origin, aimDir) {
    for (let idx = 0; idx < 6; idx++) {
      this.glow.emit(
        origin.x + aimDir.x * idx * 0.05,
        origin.y + aimDir.y * idx * 0.05,
        origin.z + aimDir.z * idx * 0.05,
        aimDir.x * 6,
        aimDir.y * 6,
        aimDir.z * 6,
        0.05,
        0.35 - idx * 0.03,
        0.1,
        6,
        3.5,
        1.2,
        1,
        8
      );
    }
    this.smoke.emit(
      origin.x,
      origin.y,
      origin.z,
      aimDir.x * 1.5,
      0.4,
      aimDir.z * 1.5,
      0.6,
      0.15,
      0.6,
      0.7,
      0.7,
      0.7,
      0.25,
      3
    );
    this.flash(origin, 0xffb060, 6, 9, 0.06);

    // Eject one spinning brass shell casing to the right-up of the breech
    if (this.shells && this.shells.length) {
      const slot = this.shells[this.shellIdx];
      this.shellIdx = (this.shellIdx + 1) % this.shellMax;

      let rightX = -aimDir.z;
      let rightZ = aimDir.x;
      const rightLen = Math.hypot(rightX, rightZ);
      if (rightLen > 1e-4) {
        rightX /= rightLen;
        rightZ /= rightLen;
      } else {
        rightX = 1;
        rightZ = 0;
      }

      const breechX = origin.x - aimDir.x * 0.22;
      const breechY = origin.y - aimDir.y * 0.22;
      const breechZ = origin.z - aimDir.z * 0.22;
      const ejectSpd = 1.6 + Math.random() * 1.1;

      slot.mesh.position.set(breechX, breechY, breechZ);
      slot.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      slot.mesh.visible = true;
      slot.active = true;
      slot.age = 0;
      slot.life = 1.35 + Math.random() * 0.35;
      slot.vx = rightX * ejectSpd + (Math.random() - 0.5) * 0.5;
      slot.vy = 1.45 + Math.random() * 0.85;
      slot.vz = rightZ * ejectSpd + (Math.random() - 0.5) * 0.5;
      slot.rx = (Math.random() - 0.5) * 28;
      slot.ry = 14 + Math.random() * 14;
      slot.rz = (Math.random() - 0.5) * 28;
      slot.groundY = (typeof World !== 'undefined' && World.groundAt ? World.groundAt(breechX, breechZ) : 0) + 0.015;
    }
  },

  blood(origin, count) {
    const mistCount = Math.max(count, Math.round(count * 1.4));
    for (let k = 0; k < mistCount; k++) {
      this.smoke.emit(
        origin.x + (Math.random() - 0.5) * 0.18,
        origin.y + (Math.random() - 0.5) * 0.18,
        origin.z + (Math.random() - 0.5) * 0.18,
        (Math.random() - 0.5) * 4.4,
        0.6 + Math.random() * 3.0,
        (Math.random() - 0.5) * 4.4,
        0.48 + Math.random() * 0.45,
        0.16,
        0.42,
        0.34,
        0.004,
        0.006,
        0.95,
        1.4,
        9.5
      );
    }
    const dropCount = Math.max(4, Math.round(count * 0.75));
    for (let k = 0; k < dropCount; k++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 3.8;
      this.smoke.emit(
        origin.x,
        origin.y,
        origin.z,
        Math.cos(ang) * spd,
        1.4 + Math.random() * 2.8,
        Math.sin(ang) * spd,
        0.38 + Math.random() * 0.35,
        0.08,
        0.18,
        0.46,
        0.005,
        0.008,
        0.98,
        0.8,
        13.5
      );
    }
  },

  bloodPool(x, y, z) {
    if (!this.bloodPools || !this.bloodPools.length) return;
    const slot = this.bloodPools[this.bloodPoolIdx];
    this.bloodPoolIdx = (this.bloodPoolIdx + 1) % this.bloodPoolMax;

    const groundY = (typeof World !== 'undefined' && World.groundAt ? World.groundAt(x, z) : y) + 0.028;
    slot.x = x;
    slot.z = z;
    slot.mesh.position.set(x, groundY, z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.active = true;
    slot.age = 0;
    slot.dur = 1.3 + Math.random() * 0.25;
    slot.holdDur = 27 + Math.random() * 6;
    slot.fadeDur = 9.5 + Math.random() * 1.5;
    slot.life = slot.dur + slot.holdDur + slot.fadeDur;
    slot.startScale = 0.22;
    slot.targetScale = 1.0 + Math.random() * 0.4;
    slot.curScale = slot.startScale;
    slot.curR = 0.82 * slot.startScale;
    slot.baseOpacity = 0.94;
    slot.opacity = slot.baseOpacity;
    slot.mat.opacity = slot.opacity;
    slot.mesh.scale.set(slot.startScale, 1, slot.startScale);
    slot.mesh.visible = true;
  },

  isOnBlood(x, z) {
    if (!this.bloodPools || !this.bloodPools.length) return false;
    for (let i = 0; i < this.bloodPools.length; i++) {
      const pool = this.bloodPools[i];
      if (!pool.active || !pool.mesh.visible || pool.opacity <= 0.25) continue;
      const rad = pool.curR || 0.85;
      const dx = x - pool.x;
      const dz = z - pool.z;
      if (dx * dx + dz * dz <= rad * rad) return true;
    }
    return false;
  },

  bloodFootprint(x, y, z, yaw, isRight, alpha = 0.85) {
    if (!this.bloodFootprints || !this.bloodFootprints.length) return;
    const clampedAlpha = U.clamp(alpha, 0, 1);
    if (clampedAlpha <= 0.02) return;

    const slot = this.bloodFootprints[this.bloodFpIdx];
    this.bloodFpIdx = (this.bloodFpIdx + 1) % this.bloodFpMax;

    const lateral = isRight ? 0.14 : -0.14;
    const fx = x + Math.cos(yaw) * lateral;
    const fz = z - Math.sin(yaw) * lateral;
    const fy = (typeof World !== 'undefined' && World.groundAt ? World.groundAt(fx, fz) : y) + 0.028;

    slot.mesh.position.set(fx, fy, fz);
    slot.mesh.rotation.y = yaw;
    slot.mesh.visible = true;
    slot.active = true;
    slot.age = 0;
    slot.life = 18;
    slot.baseAlpha = clampedAlpha;
    slot.mat.opacity = clampedAlpha;
  },

  impact(origin, surfNorm, surfaceKind) {
    if (surfaceKind === 'blood') return this.blood(origin, 6);
    for (let k = 0; k < 8; k++) {
      this.glow.emit(
        origin.x,
        origin.y,
        origin.z,
        (surfNorm.x + (Math.random() - 0.5)) * 6,
        (surfNorm.y + Math.random()) * 4,
        (surfNorm.z + (Math.random() - 0.5)) * 6,
        0.25 + Math.random() * 0.2,
        0.08,
        0.02,
        5,
        3,
        1,
        1,
        1,
        14
      );
    }
    for (let k = 0; k < 3; k++) {
      this.smoke.emit(
        origin.x,
        origin.y,
        origin.z,
        surfNorm.x * 1.2,
        0.5,
        surfNorm.z * 1.2,
        0.8,
        0.2,
        1.0,
        0.75,
        0.7,
        0.65,
        0.4,
        2
      );
    }
  },

  splash(origin, count = 12) {
    for (let k = 0; k < count; k++) {
      this.smoke.emit(
        origin.x,
        origin.y,
        origin.z,
        (Math.random() - 0.5) * 4,
        2 + Math.random() * 4,
        (Math.random() - 0.5) * 4,
        0.9,
        0.3,
        1.1,
        0.85,
        0.92,
        0.95,
        0.7,
        1,
        9
      );
    }
  },

  tireSmoke(origin, intensity) {
    // Snow plume and icy flakes thrown off drifting Frost City tires
    this.smoke.emit(
      origin.x + (Math.random() - 0.5) * 0.45,
      origin.y + 0.22,
      origin.z + (Math.random() - 0.5) * 0.45,
      (Math.random() - 0.5) * 2.1,
      0.9 + Math.random() * 1.1,
      (Math.random() - 0.5) * 2.1,
      1.0 + Math.random() * 0.7,
      0.5,
      2.8 + intensity * 1.8,
      0.92,
      0.96,
      1.0,
      0.28 + intensity * 0.28,
      1.6,
      2.2
    );
    if (Math.random() < 0.55) {
      this.glow.emit(
        origin.x + (Math.random() - 0.5) * 0.35,
        origin.y + 0.18,
        origin.z + (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 3.0,
        1.4 + Math.random() * 1.8,
        (Math.random() - 0.5) * 3.0,
        0.45 + Math.random() * 0.3,
        0.14,
        0.04,
        0.85,
        0.95,
        1.0,
        0.85,
        1.2,
        8.5
      );
    }
  },

  dust(origin) {
    this.smoke.emit(
      origin.x,
      origin.y + 0.2,
      origin.z,
      (Math.random() - 0.5) * 2,
      0.5,
      (Math.random() - 0.5) * 2,
      1.2,
      0.5,
      2.5,
      0.8,
      0.7,
      0.55,
      0.35,
      1.5
    );
  },

  engineSmoke(origin, heavy) {
    const shadeR = heavy ? 0.12 : 0.55;
    const shadeG = heavy ? 0.12 : 0.55;
    const shadeB = heavy ? 0.13 : 0.58;
    const opacity = heavy ? 0.6 : 0.35;
    this.smoke.emit(
      origin.x,
      origin.y,
      origin.z,
      (Math.random() - 0.5) * 0.6,
      1.6 + Math.random(),
      (Math.random() - 0.5) * 0.6,
      1.6,
      0.5,
      2.8,
      shadeR,
      shadeG,
      shadeB,
      opacity,
      0.8
    );
  },

  fire(origin, scale = 1) {
    this.glow.emit(
      origin.x + (Math.random() - 0.5) * 0.8 * scale,
      origin.y,
      origin.z + (Math.random() - 0.5) * 0.8 * scale,
      0,
      2 + Math.random() * 2,
      0,
      0.45 + Math.random() * 0.3,
      1.2 * scale,
      0.3,
      4,
      1.4,
      0.3,
      0.8,
      1
    );
  },

  explosion(origin) {
    for (let k = 0; k < 60; k++) {
      const azimuth = Math.random() * Math.PI * 2;
      const pitch = Math.random() * 1.2;
      const speed = 4 + Math.random() * 10;
      const cosP = Math.cos(pitch);
      this.glow.emit(
        origin.x,
        origin.y + 0.8,
        origin.z,
        Math.cos(azimuth) * cosP * speed,
        Math.sin(pitch) * speed + 2,
        Math.sin(azimuth) * cosP * speed,
        0.4 + Math.random() * 0.5,
        2.5,
        0.5,
        6,
        2.2,
        0.5,
        1,
        3,
        2
      );
    }
    for (let k = 0; k < 30; k++) {
      this.glow.emit(
        origin.x,
        origin.y + 1,
        origin.z,
        (Math.random() - 0.5) * 30,
        Math.random() * 20,
        (Math.random() - 0.5) * 30,
        1 + Math.random(),
        0.15,
        0.05,
        6,
        3,
        1,
        1,
        0.5,
        18
      );
    }
    for (let k = 0; k < 40; k++) {
      this.smoke.emit(
        origin.x + (Math.random() - 0.5) * 3,
        origin.y + 1 + Math.random() * 2,
        origin.z + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 5,
        2 + Math.random() * 4,
        (Math.random() - 0.5) * 5,
        3 + Math.random() * 3,
        2,
        9,
        0.08,
        0.08,
        0.09,
        0.75,
        0.8
      );
    }
    this._tmpVec.set(origin.x, origin.y + 2, origin.z);
    this.flash(this._tmpVec, 0xff8830, 60, 60, 0.6);
    this.fires.push({ pos: origin.clone(), t: 12 });

    const groundY = typeof World !== 'undefined' && World.groundAt ? World.groundAt(origin.x, origin.z) : origin.y;

    // Expanding additive fireball dome & ground shockwave ring
    if (this.blasts && this.blasts.length) {
      const slot = this.blasts[this.blastIdx];
      this.blastIdx = (this.blastIdx + 1) % this.blastMax;
      slot.active = true;
      slot.age = 0;
      slot.dur = 0.48;
      slot.dome.position.set(origin.x, origin.y + 0.6, origin.z);
      slot.dome.scale.setScalar(0.6);
      slot.domeMat.opacity = 0.88;
      slot.dome.visible = true;

      slot.ring.position.set(origin.x, groundY + 0.08, origin.z);
      slot.ring.scale.set(0.8, 1, 0.8);
      slot.ringMat.opacity = 0.82;
      slot.ring.visible = true;
    }

    // Persistent dark road scorch decal
    if (this.scorchMarks && this.scorchMarks.length) {
      const decal = this.scorchMarks[this.scorchIdx];
      this.scorchIdx = (this.scorchIdx + 1) % this.scorchMax;
      decal.position.set(origin.x, groundY + 0.03, origin.z);
      decal.rotation.y = Math.random() * Math.PI * 2;
      const sc = 0.88 + Math.random() * 0.3;
      decal.scale.set(sc, 1, sc);
      decal.visible = true;
    }
  },

  update(dt, activeCam) {
    this.smoke.update(dt);
    this.glow.update(dt);

    const viewH = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 800;
    const projScale =
      activeCam && activeCam.isPerspectiveCamera
        ? viewH / (2 * Math.tan((activeCam.fov * Math.PI) / 360))
        : 600;
    this.smoke.mat.uniforms.ptScale.value = projScale;
    this.glow.mat.uniforms.ptScale.value = projScale;

    if (this._tracersDirty) {
      let anyAlive = false;
      const col = this.tracerCol;
      for (let idx = 0; idx < this.tracerMax; idx++) {
        const prevAge = this.tracerAge[idx];
        if (prevAge >= 0.08 && col[idx * 6] === 0) continue;
        const nextAge = prevAge + dt;
        this.tracerAge[idx] = nextAge;
        const glow = nextAge < 0.08 ? (1 - nextAge / 0.08) * 3 : 0;
        if (glow > 0) anyAlive = true;
        const o = idx * 6;
        col[o] = glow;
        col[o + 1] = glow * 0.85;
        col[o + 2] = glow * 0.5;
        col[o + 3] = glow * 0.6;
        col[o + 4] = glow * 0.4;
        col[o + 5] = glow * 0.2;
      }
      this.tracers.geometry.attributes.color.needsUpdate = true;
      this._tracersDirty = anyAlive;
    }

    // Modulate intensity without flipping visibility to avoid shader recompilation
    for (let i = 0; i < this.lights.length; i++) {
      const slot = this.lights[i];
      slot.t += dt;
      slot.l.intensity = slot.t < slot.dur ? slot.peak * (1 - slot.t / slot.dur) : 0;
    }

    for (let idx = this.fires.length - 1; idx >= 0; idx--) {
      const ember = this.fires[idx];
      ember.t -= dt;
      if (Math.random() < 0.8) this.fire(ember.pos, U.clamp(ember.t / 6, 0.4, 1.4));
      if (Math.random() < 0.3) {
        this._tmpVec.set(ember.pos.x, ember.pos.y + 1.5, ember.pos.z);
        this.engineSmoke(this._tmpVec, true);
      }
      if (ember.t <= 0) this.fires.splice(idx, 1);
    }

    this.shake = Math.max(0, this.shake - 2.5 * dt);

    // Expand, hold, and fade active ground blood pools over ~38-45s
    if (this.bloodPools) {
      for (let i = 0; i < this.bloodPools.length; i++) {
        const pool = this.bloodPools[i];
        if (!pool.active) continue;
        pool.age += dt;
        if (pool.age >= pool.life) {
          pool.active = false;
          pool.opacity = 0;
          pool.mat.opacity = 0;
          pool.mesh.visible = false;
          continue;
        }
        if (pool.age <= pool.dur) {
          const eased = 1 - Math.pow(1 - pool.age / pool.dur, 3);
          const sc = U.lerp(pool.startScale, pool.targetScale, eased);
          pool.curScale = sc;
          pool.curR = 0.82 * sc;
          pool.mesh.scale.set(sc, 1, sc);
          pool.opacity = pool.baseOpacity;
          pool.mat.opacity = pool.opacity;
        } else {
          if (pool.curScale !== pool.targetScale) {
            pool.curScale = pool.targetScale;
            pool.curR = 0.82 * pool.targetScale;
            pool.mesh.scale.set(pool.targetScale, 1, pool.targetScale);
          }
          const fadeStart = pool.dur + pool.holdDur;
          if (pool.age > fadeStart) {
            const fadeFrac = Math.min(1, (pool.age - fadeStart) / pool.fadeDur);
            pool.opacity = pool.baseOpacity * (1 - fadeFrac);
            pool.mat.opacity = pool.opacity;
          }
        }
      }
    }

    // Fade out active bloody footprints over ~18 seconds
    if (this.bloodFootprints) {
      for (let i = 0; i < this.bloodFootprints.length; i++) {
        const fp = this.bloodFootprints[i];
        if (!fp.active) continue;
        fp.age += dt;
        if (fp.age >= fp.life) {
          fp.active = false;
          fp.mat.opacity = 0;
          fp.mesh.visible = false;
          continue;
        }
        const frac = fp.age / fp.life;
        fp.mat.opacity = fp.baseAlpha * (1 - frac);
      }
    }

    // Step ejected brass shell casings with gravity bounce
    if (this.shells) {
      for (let i = 0; i < this.shells.length; i++) {
        const sh = this.shells[i];
        if (!sh.active) continue;
        sh.age += dt;
        if (sh.age >= sh.life) {
          sh.active = false;
          sh.mesh.visible = false;
          continue;
        }
        sh.vy -= 16 * dt;
        sh.mesh.position.x += sh.vx * dt;
        sh.mesh.position.y += sh.vy * dt;
        sh.mesh.position.z += sh.vz * dt;
        sh.mesh.rotation.x += sh.rx * dt;
        sh.mesh.rotation.y += sh.ry * dt;
        sh.mesh.rotation.z += sh.rz * dt;

        if (sh.mesh.position.y <= sh.groundY) {
          sh.mesh.position.y = sh.groundY;
          sh.vy = Math.abs(sh.vy) * 0.38;
          sh.vx *= 0.55;
          sh.vz *= 0.55;
          sh.rx *= 0.45;
          sh.ry *= 0.45;
          sh.rz *= 0.45;
        }
      }
    }

    // Expand & fade pooled explosion fireball domes + ground shockwave rings
    if (this.blasts) {
      for (let i = 0; i < this.blasts.length; i++) {
        const bl = this.blasts[i];
        if (!bl.active) continue;
        bl.age += dt;
        const frac = Math.min(1, bl.age / bl.dur);
        const eased = 1 - Math.pow(1 - frac, 3);

        const domeScale = U.lerp(0.6, 6.8, eased);
        bl.dome.scale.setScalar(domeScale);
        bl.domeMat.opacity = 0.88 * (1 - frac) * (1 - frac);

        const ringScale = U.lerp(0.8, 11.5, eased);
        bl.ring.scale.set(ringScale, 1, ringScale);
        bl.ringMat.opacity = 0.82 * (1 - frac);

        if (frac >= 1) {
          bl.active = false;
          bl.dome.visible = false;
          bl.ring.visible = false;
        }
      }
    }

    // Expire snow hollows and tracked prints after 18 seconds
    if (this._fpLayers) {
      for (let li = 0; li < this._fpLayers.length; li++) {
        const layer = this._fpLayers[li];
        const instMesh = layer[0];
        const ages = layer[1];
        const limit = layer[2];
        if (!instMesh || !ages) continue;
        let changed = false;
        for (let idx = 0; idx < limit; idx++) {
          if (ages[idx] < 18) {
            ages[idx] += dt;
            if (ages[idx] >= 18) {
              instMesh.setMatrixAt(idx, this._fpZero);
              changed = true;
            }
          }
        }
        if (changed) instMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
};
