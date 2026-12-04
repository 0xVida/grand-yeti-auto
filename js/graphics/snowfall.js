// Frost city arctic precipitation & planar reflections
// Manages 3D GPU-wrapped snowfall particles, dynamic blizzard/frost weather cycles,
// glazed street roughness response, and a shared planar reflection pass for roads & fjord.

function _createSnowflakeMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float t;
      uniform float amount;
      uniform float wind;
      attribute vec2 aSeed;
      varying float vFade;

      void main() {
        vec3 boxOrigin = cameraPosition - vec3(24.0, 15.0, 24.0);
        float fallRate = 2.6 + aSeed.y * 1.4;
        vec3 velocity = vec3(wind * aSeed.y, -fallRate, 0.8);
        vec3 flakePos = boxOrigin + mod(position + velocity * t - boxOrigin, vec3(48.0, 26.0, 48.0));
        flakePos.x += sin(t * 1.8 + aSeed.x) * 0.55;
        flakePos.z += cos(t * 1.4 + aSeed.x) * 0.45;

        float camDist = length(flakePos - cameraPosition);
        vFade = 0.85 * amount * (1.0 - smoothstep(10.0, 24.0, camDist));
        vec4 mvPos = modelViewMatrix * vec4(flakePos, 1.0);
        gl_PointSize = clamp((24.0 * aSeed.y) / max(-mvPos.z, 1.0), 1.8, 7.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vFade;

      void main() {
        vec2 centered = gl_PointCoord - 0.5;
        float distSq = dot(centered, centered);
        if (distSq > 0.25) discard;
        float halo = smoothstep(0.25, 0.02, distSq);
        gl_FragColor = vec4(0.92, 0.97, 1.0, vFade * halo);
      }
    `
  });
}

function _patchGlazedPavement(material, sharedUniforms) {
  material.onBeforeCompile = (shaderObj) => {
    Object.assign(shaderObj.uniforms, sharedUniforms);
    shaderObj.vertexShader = 'varying vec3 vGlazeWorld;\n' + shaderObj.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vGlazeWorld = (modelMatrix * vec4(position, 1.0)).xyz;'
    );
    shaderObj.fragmentShader = `
      varying vec3 vGlazeWorld;
      uniform mat4 mirrorVP; uniform sampler2D reflected;
      uniform float wet; uniform float reflectOn;
    ` + shaderObj.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `
      if (reflectOn > 0.5 && wet > 0.01) {
        vec4 projMirror = mirrorVP * vec4(vGlazeWorld.x, 0.01, vGlazeWorld.z, 1.0);
        vec2 reflUV = 0.5 + 0.5 * projMirror.xy / projMirror.w;
        vec2 xz = vGlazeWorld.xz;
        float puddle = smoothstep(0.3, 1.4, sin(xz.x * 0.9 + sin(xz.y)) + sin(xz.y * 1.7 + 0.3 * xz.x) + 0.4 * sin(xz.x * 4.0 + xz.y * 5.0));
        float microRipple = sin(xz.x * 51.0 + xz.y * 35.0) * sin(xz.y * 59.0);
        reflUV.y += microRipple * (0.004 - 0.003 * puddle);
        vec2 blurStep = vec2(0.001, 0.006) * (1.0 - puddle * 0.8);
        vec3 reflCol = texture2D(reflected, reflUV).rgb * 0.4
          + 0.3 * (texture2D(reflected, reflUV + blurStep).rgb + texture2D(reflected, reflUV - blurStep).rgb);
        float graze = pow(1.0 - clamp(normalize(cameraPosition - vGlazeWorld).y, 0.0, 1.0), 3.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, reflCol, wet * (0.08 + 0.48 * graze + 0.18 * puddle));
      }
      #include <tonemapping_fragment>`
    );
  };
}

const _FROST_MODES_DURATIONS = [185, 75, 110, 90];
const _FROST_MODES_INTENSITY = [0.72, 1.0, 0.0, 0.25];
const _GLAZED_MAT_KEYS = ['road', 'isect', 'sidewalk'];
const _OMIT_BATCH_NAMES = ['batch_road', 'batch_isect', 'batch_sidewalk', 'batch_sand', 'batch_ground', 'batch_grass'];

const Weather = {
  names: ['Snowfall', 'Blizzard', 'Clear Frost', 'Aurora Dusk'],
  mode: 0,
  rain: 0.72,
  wet: 0.35,
  flash: 0,
  remaining: 185,
  thunder: 0,
  bolt: 6,

  reflect(glRenderer, worldScene, mainCam) {
    if (!this.rt) { return; }
    const surf = this.surface;
    if (!PostFX.enabled) { surf.reflectOn.value = 0; return; } // Low draws no mirror image
    const camDir = mainCam.getWorldDirection(new THREE.Vector3());
    const facingFjord = mainCam.position.x < World.shoreX + 108 && camDir.x < 0.75;
    surf.reflectOn.value = (facingFjord || this.wet > 0.01) ? 1 : 0;
    if (!surf.reflectOn.value) { return; }

    const mirCam = this.mirror;
    mirCam.position.copy(mainCam.position);
    mirCam.position.y = 0.02 - mirCam.position.y;
    const lookDir = mainCam.getWorldDirection(new THREE.Vector3());
    lookDir.y *= -1;
    mirCam.lookAt(lookDir.add(mirCam.position));
    mirCam.projectionMatrix.copy(mainCam.projectionMatrix);
    mirCam.updateMatrixWorld();
    surf.mirrorVP.value.multiplyMatrices(mirCam.projectionMatrix, mirCam.matrixWorldInverse);

    const prevVis = this.omit.map((obj) => obj.visible);
    const prevShadows = glRenderer.shadowMap.autoUpdate;
    for (let i = 0; i < this.omit.length; i++) this.omit[i].visible = false;
    glRenderer.shadowMap.autoUpdate = false;

    try {
      glRenderer.setRenderTarget(this.rt);
      glRenderer.render(worldScene, mirCam);
    } finally {
      glRenderer.shadowMap.autoUpdate = prevShadows;
      for (let i = 0; i < this.omit.length; i++) this.omit[i].visible = prevVis[i];
      glRenderer.setRenderTarget(null);
    }
  },

  setupMirror(tier) {
    const mirrorWidth = { high: 640, ultra: 960 }[tier];
    this.surface = {
      wet: { value: 0 },
      reflected: { value: null },
      mirrorVP: { value: new THREE.Matrix4() },
      reflectOn: { value: 0 }
    };
    if (!mirrorWidth || !PostFX.enabled) { return; }

    this.rt = new THREE.WebGLRenderTarget(mirrorWidth, mirrorWidth * 9 / 16, { type: THREE.HalfFloatType });
    const mirrorCam = new THREE.PerspectiveCamera();
    this.mirror = mirrorCam;

    const surf = this.surface;
    surf.reflected.value = this.rt.texture;
    Object.assign(Water.mat.uniforms, surf);

    this.omit = [
      this.drops,
      Water.mesh,
      ...World.group.children.filter((child) => _OMIT_BATCH_NAMES.includes(child.name))
    ];

    for (let i = 0; i < _GLAZED_MAT_KEYS.length; i++) {
      _patchGlazedPavement(World.mats[_GLAZED_MAT_KEYS[i]], surf);
    }
  },

  update(deltaSec) {
    this.remaining -= deltaSec;
    if (this.remaining <= 0) this.change();

    const targetPrecip = _FROST_MODES_INTENSITY[this.mode];
    const targetGlaze = targetPrecip > 0.3 ? 0.55 : 0.15;

    this.rain += (targetPrecip - this.rain) * U.damp(0.85, deltaSec);
    this.wet += (targetGlaze - this.wet) * U.damp(0.25, deltaSec);
    this.flash *= Math.exp(-deltaSec * 8);

    const uniforms = this.u;
    uniforms.wind.value = this.mode === 1 ? 7.5 : 2.2;
    uniforms.t.value += deltaSec;
    uniforms.amount.value = this.rain;
    this.drops.visible = this.rain > 0.01;
    const surf = this.surface;
    surf.wet.value = this.wet;

    for (let i = 0; i < _GLAZED_MAT_KEYS.length; i++) {
      const key = _GLAZED_MAT_KEYS[i];
      const mat = World.mats[key];
      const isWalk = key === 'sidewalk';
      mat.roughness = (isWalk ? 0.88 : 0.74) - this.wet * 0.40;
      mat.color.setScalar(isWalk ? 0.94 : (0.92 - this.wet * 0.24));
    }
  },

  change(nextMode = (this.mode + 1) % 4) {
    this.mode = nextMode;
    this.remaining = _FROST_MODES_DURATIONS[nextMode];
    this.bolt = 4;
  },

  init(worldScene, tier) {
    const flakeCount = { low: 1100, medium: 2200, high: 3800, ultra: 5400 }[tier];
    const rng = U.seeded(420);
    const coords = [];
    const traits = [];

    for (let i = 0; i < flakeCount; i++) {
      coords.push(rng() * 48, rng() * 26, rng() * 48);
      traits.push(rng() * 6.283, 0.6 + rng() * 1.1);
    }

    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    flakeGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(traits, 2));

    this.u = {
      t: { value: 0 },
      amount: { value: 0.72 },
      wind: { value: 2.2 }
    };

    this.drops = new THREE.Points(flakeGeo, _createSnowflakeMaterial(this.u));
    Object.assign(this.drops, {
      visible: true,
      frustumCulled: false,
      renderOrder: 5
    });
    worldScene.add(this.drops);

    this.setupMirror(tier);
  }
};
