// Frost city arctic atmosphere & day-night cycle
// Modular keyframe-driven polar sky dome (gradient atmosphere, solar/lunar discs,
// starfield, cloud deck), directional/hemisphere lighting rig, PostFX atmosphere
// synchronizer, and PMREM + street-level reflection probe controller.

const POLAR_TIMELINE = [
  { h: 0.0,  zenith: 0x040b18, horizon: 0x10243d, sun: 0x9ec5ff, sunI: 0.24, hemiSky: 0x264266, hemiGnd: 0x1a2838, hemiI: 0.38, exp: 1.42, glow: 0x142c4a, night: 1.00 },
  { h: 5.0,  zenith: 0x071326, horizon: 0x1c3554, sun: 0xa8d0ff, sunI: 0.22, hemiSky: 0x2c486b, hemiGnd: 0x1c2c3d, hemiI: 0.38, exp: 1.36, glow: 0x1e3c5e, night: 1.00 },
  { h: 6.5,  zenith: 0x24466e, horizon: 0x9ec8e8, sun: 0xd8ecff, sunI: 1.25, hemiSky: 0x7ba4cc, hemiGnd: 0x5c7288, hemiI: 0.65, exp: 1.10, glow: 0x7db8e8, night: 0.50 },
  { h: 8.5,  zenith: 0x366ea8, horizon: 0xc8e4f8, sun: 0xf2f8ff, sunI: 1.90, hemiSky: 0xb2d4f0, hemiGnd: 0x8ea6bc, hemiI: 0.72, exp: 0.94, glow: 0xd4ecff, night: 0.00 },
  { h: 12.0, zenith: 0x2b68ab, horizon: 0xd4ebfa, sun: 0xffffff, sunI: 2.10, hemiSky: 0xc8e2f8, hemiGnd: 0xa6bccf, hemiI: 0.76, exp: 0.85, glow: 0xe8f5ff, night: 0.00 },
  { h: 15.5, zenith: 0x2f639e, horizon: 0xc4dff5, sun: 0xeef5ff, sunI: 1.95, hemiSky: 0xb4d2ee, hemiGnd: 0x94acc2, hemiI: 0.72, exp: 0.88, glow: 0xd4e8fa, night: 0.00 },
  { h: 17.5, zenith: 0x183c6b, horizon: 0x8ab8de, sun: 0xcfe4ff, sunI: 1.55, hemiSky: 0x7da4cc, hemiGnd: 0x627a92, hemiI: 0.65, exp: 0.98, glow: 0x7ab4e6, night: 0.10 },
  { h: 18.8, zenith: 0x14284e, horizon: 0x5e88b8, sun: 0x9ec4f0, sunI: 0.95, hemiSky: 0x5478a4, hemiGnd: 0x3a5068, hemiI: 0.58, exp: 1.12, glow: 0x4e86c2, night: 0.65 },
  { h: 20.0, zenith: 0x0a162d, horizon: 0x26446b, sun: 0x8fb8ec, sunI: 0.35, hemiSky: 0x304c72, hemiGnd: 0x203246, hemiI: 0.44, exp: 1.32, glow: 0x245282, night: 1.00 },
  { h: 22.0, zenith: 0x050d1c, horizon: 0x142844, sun: 0x9ec5ff, sunI: 0.24, hemiSky: 0x264266, hemiGnd: 0x1a2838, hemiI: 0.38, exp: 1.42, glow: 0x163052, night: 1.00 },
  { h: 24.0, zenith: 0x040b18, horizon: 0x10243d, sun: 0x9ec5ff, sunI: 0.24, hemiSky: 0x264266, hemiGnd: 0x1a2838, hemiI: 0.38, exp: 1.42, glow: 0x142c4a, night: 1.00 }
];

const SHADOW_QUALITY_TABLE = {
  low:    { mapSize: 1024, span: 88 },
  medium: { mapSize: 2048, span: 80 },
  high:   { mapSize: 4096, span: 72 },
  ultra:  { mapSize: 4096, span: 95 }
};

const TimelineSampler = {
  _cA: new THREE.Color(),
  _cB: new THREE.Color(),

  bracket(hour) {
    const h = ((hour % 24) + 24) % 24;
    for (let i = 0; i < POLAR_TIMELINE.length - 1; i++) {
      const k0 = POLAR_TIMELINE[i];
      const k1 = POLAR_TIMELINE[i + 1];
      if (h >= k0.h && h <= k1.h) {
        return { k0, k1, t: (h - k0.h) / (k1.h - k0.h) };
      }
    }
    return { k0: POLAR_TIMELINE[0], k1: POLAR_TIMELINE[0], t: 0 };
  },

  scalar(key, span) {
    return U.lerp(span.k0[key], span.k1[key], span.t);
  },

  linearColor(key, span, outColor) {
    this._cA.setHex(span.k0[key]);
    this._cB.setHex(span.k1[key]);
    return outColor.copy(this._cA).lerp(this._cB, span.t).convertSRGBToLinear();
  }
};

function createPolarSkyShaders() {
  const vertexShader = `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = clip.xyww;
    }
  `;

  const fragmentShader = `
    uniform vec3 sunDir, zenith, horizon, ground, sunColor, glowColor;
    uniform float night, time, cloudCover;
    varying vec3 vDir;

    float vNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i + vec2(0.0, 0.0), vec2(41.3, 289.1))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(41.3, 289.1))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm5(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int o = 0; o < 5; o++) {
        sum += amp * vNoise(p);
        p = p * 2.03 + 7.1;
        amp *= 0.5;
      }
      return sum;
    }

    // Same average as fbm5, for layers where the finest grain cannot be seen
    float fbm3(vec2 p) {
      return 0.5 * vNoise(p) + 0.25 * vNoise(p * 2.03 + 7.1) + 0.125 * vNoise((p * 2.03 + 7.1) * 2.03 + 7.1) + 0.047;
    }

    vec3 addCelestialDiscs(vec3 base, vec3 dir, float gradT, float sunDot) {
      base += glowColor * pow(sunDot, 6.0) * (1.0 - gradT) * 0.9;
      base += glowColor * pow(sunDot, 48.0) * 0.6;
      base += sunColor * smoothstep(0.99946, 0.99961, sunDot) * 8.0 * (1.0 - night);

      float moonDot = max(dot(dir, -sunDir), 0.0);
      base += vec3(0.9, 0.95, 1.1) * smoothstep(0.99955, 0.99975, moonDot) * 3.0 * night;
      base += vec3(0.12, 0.16, 0.25) * pow(moonDot, 30.0) * night * 0.6;
      return base;
    }

    vec3 addPolarStarfield(vec3 base, vec3 dir) {
      if (night <= 0.01 || dir.y <= 0.0) return base;
      vec3 g = dir * 180.0;
      vec3 cell = floor(g);
      vec3 local = fract(g) - 0.5;
      float rnd = fract(sin(dot(cell, vec3(12.989, 78.233, 37.719))) * 43758.5453);
      float pulse = 0.65 + 0.35 * sin(time * 2.5 + rnd * 80.0);
      float star = step(0.985, rnd) * smoothstep(0.22, 0.0, length(local)) * (rnd - 0.985) * 66.0;
      return base + vec3(0.9, 0.95, 1.0) * star * pulse * night * smoothstep(0.02, 0.3, dir.y) * 2.2;
    }

    vec3 blendCloudLayer(vec3 sky, vec3 dir, float sunDot) {
      if (dir.y <= 0.0) return sky;
      vec2 uv = dir.xz / (dir.y + 0.34) * 4.3 + vec2(time * 0.006, time * 0.002);
      float d = fbm5(uv) + fbm3(uv * 4.0) * 0.24 + vNoise(uv * 61.0) * 0.036 - 0.128;
      float alpha = smoothstep(0.84 - cloudCover * 0.83, 0.95 - cloudCover * 0.85, d)
                  * smoothstep(0.005, 0.12, dir.y);
      float lit = 0.55 + 0.45 * fbm3(uv * 1.7 + sunDir.xz * 0.6);

      vec3 col = mix(
        horizon * 0.55 + zenith * 0.2,
        sunColor * 0.6 + glowColor * 0.6,
        lit * (0.4 + 0.6 * pow(sunDot, 3.0))
      );
      col = mix(col, vec3(0.03, 0.035, 0.06), night * 0.85);
      col = mix(col, zenith * 0.55 + horizon * 0.16, smoothstep(0.54, 0.79, d));
      col += smoothstep(0.14, 0.45, dir.y) * vec3(0.32, 0.33, 0.32)
           * (1.0 - night) * (1.0 - smoothstep(0.42, 0.75, cloudCover));
      col += glowColor * pow(sunDot, 4.0) * 1.3 * (1.0 - alpha);
      return mix(sky, col, alpha * 0.9);
    }

    void main() {
      vec3 dir = normalize(vDir);
      float gradT = pow(max(dir.y, 0.0), 0.34);
      float sunDot = max(dot(dir, sunDir), 0.0);

      vec3 col = mix(horizon, zenith, gradT);
      col = addCelestialDiscs(col, dir, gradT, sunDot);
      col = addPolarStarfield(col, dir);
      col = blendCloudLayer(col, dir, sunDot);
      col = mix(col, ground, smoothstep(0.0, -0.08, dir.y));

      gl_FragColor = vec4(col.rgb, 1.0);
      #include  <tonemapping_fragment>
      #include  <encodings_fragment>
    }
  `;

  return { vertexShader, fragmentShader };
}

function createSkyUniforms() {
  return {
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    zenith: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    ground: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    glowColor: { value: new THREE.Color() },
    night: { value: 0 },
    time: { value: 0 },
    cloudCover: { value: 0.42 }
  };
}

function paintSkylineRingTextures() {
  if (typeof Tex === 'undefined') return null;
  const dayCanvas = Tex.canvas(1024, 128);
  if (!dayCanvas) return null;

  const nightCanvas = Tex.canvas(1024, 128);
  const dCtx = dayCanvas.getContext('2d');
  const nCtx = nightCanvas.getContext('2d');
  const rand = U.seeded(77);

  let cursorX = 0;
  while (cursorX < 1024) {
    const w = 14 + rand() * 44;
    const h = 18 + Math.pow(rand(), 2.2) * 100;
    const lum = 150 + rand() * 70;

    dCtx.fillStyle = `rgb(${lum},${lum + 8},${Math.min(255, lum + 22)})`;
    dCtx.fillRect(cursorX, 128 - h, w - 2, h);

    nCtx.fillStyle = '#0b0d14';
    nCtx.fillRect(cursorX, 128 - h, w - 2, h);

    for (let y = 128 - h + 4; y < 124; y += 6) {
      for (let x = cursorX + 3; x < cursorX + w - 5; x += 5) {
        if (rand() < 0.3) {
          nCtx.fillStyle = rand() < 0.7 ? '#ffd9a0' : '#bfe6ff';
          nCtx.fillRect(x, y, 2, 3);
        }
      }
    }
    cursorX += w;
  }

  return {
    dayTex: new THREE.CanvasTexture(dayCanvas),
    nightTex: new THREE.CanvasTexture(nightCanvas)
  };
}

class EnvironmentProbeRig {
  constructor(glRenderer, skyUniforms, shaders) {
    this.renderer = glRenderer;
    this.pmrem = new THREE.PMREMGenerator(glRenderer);
    const envStage = new THREE.Scene();
    this.envScene = envStage;
    this.envRT = null;
    this.localRT = null;
    this.cube = null;
    this.probe = null;
    this.probeFace = 0;
    this.probeFrame = 0;
    this.probeSky = null;

    const envSkyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: shaders.vertexShader,
      fragmentShader: shaders.fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), envSkyMat);
    dome.scale.setScalar(100);
    dome.renderOrder = -1;
    this.envScene.add(dome);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(100, 24),
      new THREE.MeshBasicMaterial({ color: 0x1a1820 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2;
    this.envScene.add(floor);
    const envFloorMat = floor.material;
    this.floorMat = envFloorMat;

    const ring = paintSkylineRingTextures();
    if (ring) {
      this.skylineDay = ring.dayTex;
      this.skylineNight = ring.nightTex;
      this.skylineMat = new THREE.MeshBasicMaterial({
        map: this.skylineDay,
        alphaTest: 0.5,
        side: THREE.BackSide
      });
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(94, 94, 36, 48, 1, true),
        this.skylineMat
      );
      cyl.position.y = 16;
      this.envScene.add(cyl);
    }
  }

  bakeSky(scene, hemi, fogColor, nightLevel) {
    this.floorMat.color.copy(hemi.groundColor).multiplyScalar(0.5);
    if (this.skylineMat) {
      const darkRing = nightLevel > 0.5;
      this.skylineMat.map = darkRing ? this.skylineNight : this.skylineDay;
      if (darkRing) {
        this.skylineMat.color.setScalar(1.7);
      } else {
        this.skylineMat.color
          .copy(hemi.color)
          .multiplyScalar(hemi.intensity * 0.8)
          .lerp(fogColor, 0.4);
      }
    }
    const stale = this.envRT;
    const freshRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    this.envRT = freshRT;
    scene.environment = this.envRT.texture;
    if (stale) stale.dispose();
    return this.envRT;
  }

  stepStreetProbe(focus, scene, skyMesh, cars, quality) {
    if (!PostFX.enabled || quality === 'medium' || (typeof TouchControls !== 'undefined' && TouchControls.isPhone())) return this.localRT;
    if (!this.probe) {
      this.cube = new THREE.WebGLCubeRenderTarget(128, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat
      });
      this.probe = new THREE.CubeCamera(0.35, 430, this.cube);
      this.probeFace = 0;
      this.probeFrame = 0;
    }

    if (this.localRT && (++this.probeFrame % 12)) return this.localRT;

    if (this.probeFace === 0) {
      if (this.localRT && this.probe.position.distanceTo(focus) < 24 && this.envRT === this.probeSky) {
        return this.localRT;
      }
      this.probeSky = this.envRT;
      this.probe.position.set(focus.x, focus.y + 1.36, focus.z);
      this.probe.updateMatrixWorld(true);
    }

    const masked = scene.children.filter(
      (n) => n.visible && !n.isLight && n !== skyMesh && n !== World.group
    );
    const savedAuto = this.renderer.shadowMap.autoUpdate;
    const savedRT = this.renderer.getRenderTarget();

    try {
      this.renderer.shadowMap.autoUpdate = false;
      for (let i = 0; i < masked.length; i++) masked[i].visible = false;

      do {
        this.renderer.setRenderTarget(this.cube, this.probeFace);
        this.renderer.render(scene, this.probe.children[this.probeFace]);
        this.probeFace = (this.probeFace + 1) % 6;
      } while (!this.localRT && this.probeFace !== 0);

      if (!this.probeFace) {
        const stale = this.localRT;
        this.localRT = this.pmrem.fromCubemap(this.cube.texture);
        VehicleKit.mats.glass.envMap = this.localRT.texture;
        VehicleKit.mats.chrome.envMap = this.localRT.texture;
        const fleet = cars.concat(Police.cars);
        for (let i = 0; i < fleet.length; i++) {
          fleet[i].paint.envMap = this.localRT.texture;
        }
        if (stale) stale.dispose();
      }
    } finally {
      this.renderer.setRenderTarget(savedRT);
      this.renderer.shadowMap.autoUpdate = savedAuto;
      for (let i = 0; i < masked.length; i++) masked[i].visible = true;
    }
    return this.localRT;
  }
}

function computeSolarVector(hour, outVec) {
  const angle = (hour >= 6 && hour < 19.25)
    ? ((hour - 6) / 13.25) * Math.PI
    : Math.PI + ((((hour - 19.25) + 24) % 24) / 10.75) * Math.PI;
  return outVec.set(Math.cos(angle), Math.sin(angle) * 0.88, -0.48).normalize();
}

function syncPostFxAtmosphere(state) {
  if (typeof PostFX === 'undefined') return;
  const fx = PostFX.params;
  const { sunAbove, activeDir, sunLight, fogColor, baseExp, nightLevel, stormAmt, renderer } = state;

  fx.exposure = baseExp * U.lerp(0.55, 1.05, nightLevel);
  if (!PostFX.enabled && renderer) {
    // Low graphics has no grading pass: keep bright daylight balanced without crushing shadowed house walls to black.
    renderer.toneMappingExposure = baseExp * U.lerp(0.84, 1.08, nightLevel);
  }
  fx.bloomThreshold = U.lerp(1.42, 0.94, nightLevel);
  fx.bloomStrength = U.lerp(0.12, 0.28, nightLevel);

  const lowSun = sunAbove ? 1 - U.smooth(0.1, 0.5, state.sunDirY) : 0;
  const riseMask = sunAbove ? U.smooth(-0.02, 0.07, state.sunDirY) : 0;

  fx.sunDir.copy(activeDir);
  fx.hazeColor.set(fogColor.r, fogColor.g, fogColor.b).multiplyScalar(0.92);
  fx.hazeDensity = 0.001 + lowSun * 0.0006 + nightLevel * 0.0009 + stormAmt * 0.0045;

  const sc = sunLight.color;
  const scatter = sunAbove ? sunLight.intensity * (0.16 + 0.2 * lowSun) : 0.05;
  fx.sunScatter.set(sc.r * scatter, sc.g * scatter, sc.b * scatter);
  fx.raysColor.set(sc.r, sc.g, sc.b).multiplyScalar(0.55 + 0.6 * lowSun);
  fx.raysStrength = (sunAbove ? (0.28 + 0.75 * lowSun) * riseMask : 0.1) * (1 - stormAmt);
}

function snapDirectionalShadow(sunLight, span, focus, viewDir, activeDir) {
  const texel = (span * 2) / sunLight.shadow.mapSize.x;
  const lead = span * 0.42;
  const cx = Math.round((focus.x + (viewDir ? viewDir.x * lead : 0)) / texel) * texel;
  const cz = Math.round((focus.z + (viewDir ? viewDir.z * lead : 0)) / texel) * texel;
  sunLight.target.position.set(cx, 0, cz);
  sunLight.position.set(cx + activeDir.x * 250, activeDir.y * 250, cz + activeDir.z * 250);
}

const DAWN = {
  horizon: new THREE.Color(0xf6b48a).convertSRGBToLinear(),
  zenith: new THREE.Color(0x4a5f9a).convertSRGBToLinear(),
  sun: new THREE.Color(0xffc68f).convertSRGBToLinear(),
  glow: new THREE.Color(0xff9a5c).convertSRGBToLinear(),
  sky: new THREE.Color(0xf0c4b0).convertSRGBToLinear()
};

const Env = {
  warmth: 0,
  hours: 15.2,
  daySpeed: 1 / 60,
  lights: 0,
  nightMats: [],
  sunDir: new THREE.Vector3(0, 0, 0),
  _moonDir: new THREE.Vector3(),
  _stormTint: new THREE.Color(),
  _rig: null,

  get sunLight() { return this.sun; },
  get fogColor() { return this.scene && this.scene.fog ? this.scene.fog.color : null; },
  get fogDensity() { return this.scene && this.scene.fog ? this.scene.fog.density : 0; },

  setHour(hour) {
    this.hours = ((hour % 24) + 24) % 24;
    this.envTimer = 0;
  },

  night(material, base = 1, day = 0) {
    this.nightMats.push({ mat: material, base, day });
    material.emissiveIntensity = day;
    return material;
  },

  init(worldScene, glRenderer, tier) {
    this.scene = worldScene;
    this.renderer = glRenderer;
    this.quality = tier;

    const shaders = createPolarSkyShaders();
    this.uniforms = createSkyUniforms();
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: shaders.vertexShader,
      fragmentShader: shaders.fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true, // drawn last, only where nothing else covers it: the clouds are expensive
      fog: false
    });

    const domeGeo = new THREE.SphereGeometry(1, 48, 24);
    this.sky = new THREE.Mesh(domeGeo, this.skyMat);
    this.sky.scale.setScalar(900);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 10;
    worldScene.add(this.sky);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    this.hemi = hemiLight;
    worldScene.add(hemiLight);

    const qCfg = SHADOW_QUALITY_TABLE[tier] || SHADOW_QUALITY_TABLE.medium;
    this.shadowSpan = qCfg.span;
    const sunLight = new THREE.DirectionalLight(0xffffff, 2);
    sunLight.castShadow = true;
    this.sun = sunLight;
    this.sun.shadow.mapSize.set(qCfg.mapSize, qCfg.mapSize);
    Object.assign(this.sun.shadow.camera, {
      left: -qCfg.span,
      right: qCfg.span,
      top: qCfg.span,
      bottom: -qCfg.span,
      near: 1,
      far: 600
    });
    this.sun.shadow.bias = -0.00012;
    this.sun.shadow.normalBias = 0.027;
    worldScene.add(this.sun);
    worldScene.add(this.sun.target);

    worldScene.fog = new THREE.FogExp2(0x000000, 0.0022);

    if (glRenderer && typeof THREE.PMREMGenerator === 'function') {
      this._rig = new EnvironmentProbeRig(glRenderer, this.uniforms, shaders);
      this.pmrem = this._rig.pmrem;
      this.envScene = this._rig.envScene;
    }

    this.envTimer = 0;
    this._lastBakeHour = -99;
    this._lastBakeStorm = -1;
    this._lastBakeNight = -1;
    this.update(0, new THREE.Vector3(0, 0, 0), true);
  },

  update(deltaSec, focus, forceBake) {
    this.hours = (this.hours + deltaSec * this.daySpeed) % 24;
    const span = TimelineSampler.bracket(this.hours);
    const u = this.uniforms;
    u.time.value += deltaSec;

    computeSolarVector(this.hours, this.sunDir);
    u.sunDir.value.set(this.sunDir.x, this.sunDir.y, this.sunDir.z);

    TimelineSampler.linearColor('zenith', span, u.zenith.value);
    TimelineSampler.linearColor('horizon', span, u.horizon.value);
    TimelineSampler.linearColor('sun', span, u.sunColor.value);
    TimelineSampler.linearColor('glow', span, u.glowColor.value);
    // Story scenes can ask for a warm sunrise instead of the usual icy one.
    if (this.warmth) {
      u.horizon.value.lerp(DAWN.horizon, 0.80 * this.warmth);
      u.zenith.value.lerp(DAWN.zenith, 0.45 * this.warmth);
      u.sunColor.value.lerp(DAWN.sun, 0.85 * this.warmth);
      u.glowColor.value.lerp(DAWN.glow, 0.90 * this.warmth);
    }
    const groundTint = u.ground.value;
    groundTint.copy(u.horizon.value).multiplyScalar(0.35);

    const stormAmt = Weather.rain;
    const baseNight = TimelineSampler.scalar('night', span);
    u.cloudCover.value = 0.378 + stormAmt * 0.48;

    this._stormTint.setRGB(0.22, 0.29, 0.4).multiplyScalar(1 - baseNight * 0.9);
    u.zenith.value.lerp(this._stormTint, stormAmt * 0.7).addScalar(Weather.flash);
    u.horizon.value.lerp(this._stormTint, stormAmt * 0.88).addScalar(Weather.flash * 0.7);
    u.glowColor.value.multiplyScalar(1 - 0.98 * stormAmt);
    u.sunColor.value.multiplyScalar(1 - stormAmt);

    const nightLevel = Math.max(baseNight, stormAmt * 0.72);
    this.lights = nightLevel;
    u.night.value = U.smooth(0.3, 1, nightLevel);

    const sunAbove = this.sunDir.y > -0.02;
    TimelineSampler.linearColor('sun', span, this.sun.color);
    if (this.warmth) this.sun.color.lerp(DAWN.sun, 0.75 * this.warmth);
    const sunBaseI = TimelineSampler.scalar('sunI', span);
    this.sun.intensity = sunAbove
      ? sunBaseI * U.smooth(-0.02, 0.08, this.sunDir.y)
      : 0.18;

    let activeDir = this.sunDir;
    if (!sunAbove) {
      this._moonDir.copy(this.sunDir).negate();
      this._moonDir.y = Math.max(0.35, this._moonDir.y);
      this._moonDir.normalize();
      this.sun.color.setRGB(0.45, 0.55, 0.85);
      activeDir = this._moonDir;
    }

    TimelineSampler.linearColor('hemiSky', span, this.hemi.color);
    TimelineSampler.linearColor('hemiGnd', span, this.hemi.groundColor);
    if (this.warmth) this.hemi.color.lerp(DAWN.sky, 0.45 * this.warmth);
    this.hemi.intensity = TimelineSampler.scalar('hemiI', span) + Weather.flash * 3 + 0.08;
    this.sun.intensity *= (1 - 0.9 * stormAmt);

    const activeFog = this.scene.fog;
    activeFog.color.copy(u.horizon.value).lerp(u.zenith.value, 0.25);
    activeFog.density = 0.00125 + nightLevel * 0.0009 + stormAmt * 0.0032;

    syncPostFxAtmosphere({
      sunAbove,
      activeDir,
      sunDirY: this.sunDir.y,
      sunLight: this.sun,
      fogColor: this.scene.fog.color,
      baseExp: TimelineSampler.scalar('exp', span),
      nightLevel,
      stormAmt,
      renderer: this.renderer
    });

    if (focus) {
      snapDirectionalShadow(this.sun, this.shadowSpan, focus, this.viewDir, activeDir);
      this.sky.position.set(focus.x, focus.y, focus.z);
    }

    for (let i = 0; i < this.nightMats.length; i++) {
      const item = this.nightMats[i];
      item.mat.emissiveIntensity = U.lerp(item.day, item.base, nightLevel);
    }

    this.envTimer -= deltaSec;
    const skyDrifted = Math.abs(this.hours - this._lastBakeHour) >= 0.32
      || Math.abs(stormAmt - this._lastBakeStorm) >= 0.12
      || Math.abs(nightLevel - this._lastBakeNight) >= 0.08;
    if (this._rig && (forceBake || (this.envTimer <= 0 && skyDrifted))) {
      this.envTimer = this.quality === 'low' ? 24 : 14;
      this._lastBakeHour = this.hours;
      this._lastBakeStorm = stormAmt;
      this._lastBakeNight = nightLevel;
      this.envRT = this._rig.bakeSky(this.scene, this.hemi, this.scene.fog.color, nightLevel);
    }
  },

  // Shadows follow a change of graphics level without a reload.
  setQuality(tier) {
    this.quality = tier;
    const cfg = SHADOW_QUALITY_TABLE[tier] || SHADOW_QUALITY_TABLE.medium;
    const shadow = this.sun.shadow;
    this.shadowSpan = cfg.span;
    shadow.mapSize.set(cfg.mapSize, cfg.mapSize);
    Object.assign(shadow.camera, { left: -cfg.span, right: cfg.span, top: cfg.span, bottom: -cfg.span });
    shadow.camera.updateProjectionMatrix();
    if (shadow.map) { shadow.map.dispose(); shadow.map = null; }
  },

  streetProbe(focusPt, worldScene, fleetCars) {
    if (!this._rig) return;
    this.localRT = this._rig.stepStreetProbe(focusPt, worldScene, this.sky, fleetCars, this.quality);
  }
};
