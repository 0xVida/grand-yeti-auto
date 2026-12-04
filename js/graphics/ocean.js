// Frost city arctic fjord ocean
// Procedural cold-water surface west of the snowfront: data-driven harmonic
// swell, analytical + micro-ripple normals, Fresnel sky & planar reflections,
// solar/lunar specular glints, and icy shoreline surf bands.

const FJORD_SURFACE_CFG = {
  size: 2600,
  segments: 160,
  shoreOffset: -1298,
  waterlineY: -0.35
};

const FJORD_WAVE_HARMONICS = [
  { kx: 0.021,  kz: 0.008,  speed: 0.9, amp: 0.45 },
  { kx: -0.013, kz: 0.027,  speed: 1.3, amp: 0.28 },
  { kx: 0.05,   kz: 0.034,  speed: 1.9, amp: 0.12 },
  { kx: 0.09,   kz: -0.06,  speed: 2.6, amp: 0.05 }
];

function emitHarmonicHeightGlsl() {
  return FJORD_WAVE_HARMONICS
    .map((w) => `sin(dot(p, vec2(${w.kx}, ${w.kz})) + t * ${w.speed}) * ${w.amp}`)
    .join(' +\n        ');
}

function emitHarmonicSlopeGlsl() {
  return FJORD_WAVE_HARMONICS
    .map((w) => `grad += vec2(${w.kx}, ${w.kz}) * cos(dot(p, vec2(${w.kx}, ${w.kz})) + t * ${w.speed}) * ${w.amp};`)
    .join('\n      ');
}

function composeFjordShaders() {
  const vertexShader = `
    uniform float time;
    uniform float shoreX;
    varying vec3 vWorldPos;
    varying float vShoreDist;

    float sampleSwell(vec2 p, float t) {
      return ${emitHarmonicHeightGlsl()};
    }

    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vShoreDist = shoreX - wp.x;
      float openWater = smoothstep(0.0, 60.0, vShoreDist);
      float swell = sampleSwell(wp.xz, time) * (0.25 + 0.75 * openWater);
      float shoreSurge = sin(vShoreDist * 0.25 - time * 1.6) * 0.08 * (1.0 - openWater);
      wp.y += swell + shoreSurge;
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = `
    uniform float reflectOn, time, night, fogDensity, shoreX;
    uniform sampler2D reflected; uniform mat4 mirrorVP;
    uniform vec3 sunDir, sunColor, zenith, horizon, fogColor;
    varying vec3 vWorldPos;
    varying float vShoreDist;

    float cellNoise(vec2 p) {
      vec2 id = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float n00 = fract(sin(dot(id + vec2(0.0, 0.0), vec2(41.3, 289.1))) * 43758.5453);
      float n10 = fract(sin(dot(id + vec2(1.0, 0.0), vec2(41.3, 289.1))) * 43758.5453);
      float n01 = fract(sin(dot(id + vec2(0.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
      float n11 = fract(sin(dot(id + vec2(1.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
      return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
    }

    vec2 noiseGrad(vec2 uv, float eps) {
      return vec2(
        cellNoise(uv + vec2(eps, 0.0)) - cellNoise(uv - vec2(eps, 0.0)),
        cellNoise(uv + vec2(0.0, eps)) - cellNoise(uv - vec2(0.0, eps))
      );
    }

    vec2 evaluateSurfaceSlope(vec2 p, float t) {
      vec2 grad = vec2(0.0);
      ${emitHarmonicSlopeGlsl()}
      grad += noiseGrad(p * 0.35 + vec2(t * 0.35, t * 0.2), 0.35) * 0.22;
      grad += noiseGrad(p * 1.1 - vec2(t * 0.5, -t * 0.3), 0.35) * 0.08;
      return grad;
    }

    vec3 applyPlanarReflection(vec3 baseCol, vec2 slope, float fresnel) {
      if (reflectOn <= 0.5) return baseCol;
      vec4 clip = mirrorVP * vec4(vWorldPos.x, 0.01, vWorldPos.z, 1.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5 + slope * vec2(0.09, 0.28);
      vec2 edgeFade = smoothstep(vec2(0.0), vec2(0.04), min(uv, 1.0 - uv));
      float blend = (0.24 + 0.62 * fresnel) * edgeFade.x * edgeFade.y;
      return mix(baseCol, texture2D(reflected, uv).rgb, blend);
    }

    float computeGlacialSurf(vec2 xz, float shoreDist, float t) {
      float crest = sin(shoreDist * 0.42 - t * 1.7 + cellNoise(xz * 0.15) * 4.0);
      float band = smoothstep(0.72, 1.0, crest) * (1.0 - smoothstep(4.0, 30.0, shoreDist));
      float edge = (1.0 - smoothstep(0.0, 3.5, shoreDist)) * (0.55 + 0.45 * cellNoise(xz * 0.8 + t));
      float breakup = 0.55 + 0.45 * cellNoise(xz * 1.7 - t * 0.4);
      return clamp((band + edge) * breakup, 0.0, 1.0);
    }

    void main() {
      vec3 camDelta = cameraPosition - vWorldPos;
      float camDist = length(camDelta);
      vec3 viewDir = camDelta / max(camDist, 1e-4);

      float distDamp = mix(1.0, 0.35, smoothstep(80.0, 600.0, camDist));
      vec2 slope = evaluateSurfaceSlope(vWorldPos.xz, time) * distDamp;
      vec3 normal = normalize(vec3(-slope.x * 2.2, 1.0, -slope.y * 2.2));
      vec3 refl = reflect(-viewDir, normal);
      refl.y = abs(refl.y);

      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(normal, viewDir), 0.0), 5.0);
      vec3 deepCol = mix(vec3(0.01, 0.04, 0.09), vec3(0.004, 0.012, 0.028), night);
      vec3 shallowCol = mix(vec3(0.05, 0.18, 0.28), vec3(0.015, 0.045, 0.08), night);
      vec3 bodyCol = mix(deepCol, shallowCol, 1.0 - smoothstep(0.0, 45.0, vShoreDist));

      // Forward subsurface tint on sun-lit crests
      vec3 sunHorizon = normalize(vec3(sunDir.x, 0.2, sunDir.z));
      bodyCol += shallowCol * 0.35 * max(dot(normal, sunHorizon), 0.0) * (1.0 - night);

      vec3 skyRefl = mix(horizon, zenith, pow(max(refl.y, 0.0), 0.42));
      vec3 col = mix(bodyCol, skyRefl, fresnel);
      col = applyPlanarReflection(col, slope, fresnel);

      // Solar & lunar specular glints
      float sAlign = max(dot(refl, sunDir), 0.0);
      float sunSpec = pow(sAlign, 380.0) * 18.0 + pow(sAlign, 40.0) * 0.35;
      col += sunColor * sunSpec * (sunDir.y > -0.05 ? 1.0 : 0.0);

      float mAlign = max(dot(refl, -sunDir), 0.0);
      col += vec3(0.6, 0.7, 1.0) * pow(mAlign, 300.0) * 4.0 * night;

      // Glacial shoreline foam & exponential fog
      float foam = computeGlacialSurf(vWorldPos.xz, vShoreDist, time);
      col = mix(col, vec3(0.74, 0.86, 0.92) * mix(1.0, 0.12, night), foam);

      float fogFactor = clamp(1.0 - exp(-fogDensity * fogDensity * camDist * camDist), 0.0, 1.0);
      gl_FragColor = vec4(mix(col, fogColor, fogFactor), 1.0);
      #include  <tonemapping_fragment>
      #include  <encodings_fragment>
    }
  `;

  return { vertexShader, fragmentShader };
}

function assembleFjordUniforms(shoreX) {
  return {
    reflectOn: { value: 0 },
    reflected: { value: null },
    mirrorVP: { value: new THREE.Matrix4() },
    time: { value: 0 },
    sunDir: Env.uniforms.sunDir,
    sunColor: Env.uniforms.sunColor,
    zenith: Env.uniforms.zenith,
    horizon: Env.uniforms.horizon,
    night: Env.uniforms.night,
    fogColor: { value: new THREE.Color() },
    fogDensity: { value: 0.002 },
    shoreX: { value: shoreX }
  };
}

function createFjordPlaneGeometry() {
  const { size, segments } = FJORD_SURFACE_CFG;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-0.5 * Math.PI);
  return geo;
}

const Water = {
  mat: null,
  mesh: null,

  get uniforms() {
    return this.mat ? this.mat.uniforms : null;
  },

  build(worldScene, shoreX, _span) {
    const shaders = composeFjordShaders();
    const shaderMat = new THREE.ShaderMaterial({
      uniforms: assembleFjordUniforms(shoreX),
      vertexShader: shaders.vertexShader,
      fragmentShader: shaders.fragmentShader
    });
    this.mat = shaderMat;

    const surfaceMesh = new THREE.Mesh(createFjordPlaneGeometry(), shaderMat);
    surfaceMesh.position.set(
      shoreX + FJORD_SURFACE_CFG.shoreOffset,
      FJORD_SURFACE_CFG.waterlineY,
      0
    );
    surfaceMesh.frustumCulled = false;
    this.mesh = surfaceMesh;
    worldScene.add(surfaceMesh);
    return surfaceMesh;
  },

  update(deltaSec, scene) {
    if (this.mat == null) return;
    const u = this.mat.uniforms;
    u.time.value += deltaSec;
    if (scene && scene.fog) {
      u.fogColor.value.copy(scene.fog.color);
      u.fogDensity.value = scene.fog.density;
    }
  }
};
