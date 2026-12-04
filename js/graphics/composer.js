// Frost city hdr post-processing composer
// Data-driven Three.js r128 HDR render-pass pipeline:
// MSAA half-float scene buffer + depth texture, bilateral SSAO, quarter-res
// crepuscular sun shafts, dual-scale DOF, progressive mip bloom, exponential
// height haze, ACES filmic tone mapping, and arctic split-tone colour grading.

const COMPOSER_GLSL = {
  quadVert: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,

  depthHelpers: `
    uniform sampler2D tDepth;
    uniform vec4 proj;
    float linearizeDepth(vec2 uv) {
      float zBuf = texture2D(tDepth, uv).x;
      return (proj.z * proj.w) / ((proj.w - proj.z) * zBuf - proj.w);
    }
    vec3 reconstructViewPos(vec2 uv) {
      float viewZ = linearizeDepth(uv);
      return vec3((uv * 2.0 - 1.0) * proj.xy * -viewZ, viewZ);
    }
  `,

  interleavedNoise: `
    float screenBlueNoise(vec2 fragPx) {
      return fract(52.9829189 * fract(dot(fragPx, vec2(0.06711056, 0.00583715))));
    }
  `,

  acesTonemap: `
    vec3 acesFilmic(vec3 col) {
      vec3 num = col * (2.51 * col + 0.03);
      vec3 den = col * (2.43 * col + 0.59) + 0.14;
      return clamp(num / den, 0.0, 1.0);
    }
  `
};

const COMPOSER_PASS_SPECS = {
  brightExtract: {
    uniforms: () => ({
      tex: { value: null },
      threshold: { value: 1 },
      texel: { value: new THREE.Vector2() }
    }),
    fragment: () => `
      uniform sampler2D tex;
      uniform float threshold;
      uniform vec2 texel;
      varying vec2 vUv;

      void main() {
        vec3 s0 = texture2D(tex, vUv + vec2(-1.0, -1.0) * texel).rgb;
        vec3 s1 = texture2D(tex, vUv + vec2( 1.0, -1.0) * texel).rgb;
        vec3 s2 = texture2D(tex, vUv + vec2(-1.0,  1.0) * texel).rgb;
        vec3 s3 = texture2D(tex, vUv + vec2( 1.0,  1.0) * texel).rgb;
        vec3 col = (s0 + s1 + s2 + s3) * 0.25;

        float peak = max(max(col.r, col.g), col.b);
        float soft = clamp(peak - threshold + 0.5, 0.0, 1.0);
        float weight = max(soft * soft * 0.5, peak - threshold) / max(peak, 1e-4);
        col *= weight;
        col /= (1.0 + max(max(col.r, col.g), col.b) * 0.06);
        gl_FragColor = vec4(col.rgb, 1.0);
      }
    `
  },

  mipDown: {
    uniforms: () => ({
      tex: { value: null },
      texel: { value: new THREE.Vector2() }
    }),
    fragment: () => `
      uniform sampler2D tex;
      uniform vec2 texel;
      varying vec2 vUv;

      void main() {
        vec3 sum = texture2D(tex, vUv).rgb * 4.0;
        sum += texture2D(tex, vUv + vec2(-1.0, -1.0) * texel).rgb;
        sum += texture2D(tex, vUv + vec2( 1.0, -1.0) * texel).rgb;
        sum += texture2D(tex, vUv + vec2(-1.0,  1.0) * texel).rgb;
        sum += texture2D(tex, vUv + vec2( 1.0,  1.0) * texel).rgb;
        gl_FragColor = vec4(sum * 0.125, 1.0);
      }
    `
  },

  mipUp: {
    uniforms: () => ({
      tex: { value: null },
      base: { value: null },
      texel: { value: new THREE.Vector2() },
      radius: { value: 0.85 }
    }),
    fragment: () => `
      uniform sampler2D tex;
      uniform sampler2D base;
      uniform vec2 texel;
      uniform float radius;
      varying vec2 vUv;

      void main() {
        vec3 cardinals =
          texture2D(tex, vUv + vec2(-2.0,  0.0) * texel).rgb +
          texture2D(tex, vUv + vec2( 2.0,  0.0) * texel).rgb +
          texture2D(tex, vUv + vec2( 0.0, -2.0) * texel).rgb +
          texture2D(tex, vUv + vec2( 0.0,  2.0) * texel).rgb;
        vec3 diags =
          texture2D(tex, vUv + vec2(-1.0, -1.0) * texel).rgb +
          texture2D(tex, vUv + vec2( 1.0, -1.0) * texel).rgb +
          texture2D(tex, vUv + vec2(-1.0,  1.0) * texel).rgb +
          texture2D(tex, vUv + vec2( 1.0,  1.0) * texel).rgb;
        vec3 filtered = (cardinals + diags * 2.0) / 12.0;
        gl_FragColor = vec4(texture2D(base, vUv).rgb + filtered * radius, 1.0);
      }
    `
  },

  ssao: {
    uniforms: (depthTex) => ({
      tDepth: { value: depthTex },
      proj: { value: new THREE.Vector4() },
      res: { value: new THREE.Vector2() },
      texel: { value: new THREE.Vector2() },
      radius: { value: 0.85 },
      intensity: { value: 1 }
    }),
    fragment: () => `
      ${COMPOSER_GLSL.depthHelpers}
      ${COMPOSER_GLSL.interleavedNoise}
      uniform vec2 res, texel;
      uniform float radius, intensity;
      varying vec2 vUv;

      // This pass runs at half size. Read depth at pixel centres, or rows that fall on a pixel edge turn into dark lines.
      vec3 posAt(vec2 uv) {
        return reconstructViewPos((floor(uv / texel) + 0.5) * texel);
      }

      vec3 estimateViewNormal(vec3 p0, vec2 uv) {
        vec3 pR = posAt(uv + vec2(texel.x, 0.0));
        vec3 pL = posAt(uv - vec2(texel.x, 0.0));
        vec3 pU = posAt(uv + vec2(0.0, texel.y));
        vec3 pD = posAt(uv - vec2(0.0, texel.y));
        vec3 tx = abs(pR.z - p0.z) < abs(p0.z - pL.z) ? (pR - p0) : (p0 - pL);
        vec3 ty = abs(pU.z - p0.z) < abs(p0.z - pD.z) ? (pU - p0) : (p0 - pD);
        return normalize(cross(tx, ty));
      }

      void main() {
        if (texture2D(tDepth, vUv).x >= 0.99999) {
          gl_FragColor = vec4(1.0);
          return;
        }
        vec2 here = vUv + 0.25 * texel;
        vec3 origin = posAt(here);
        float pxRad = min(radius * res.y * 0.5 / (proj.y * -origin.z), 90.0);
        float rangeMask = 1.0 - smoothstep(60.0, 110.0, -origin.z);
        if (pxRad < 1.0 || rangeMask <= 0.0) {
          gl_FragColor = vec4(1.0);
          return;
        }

        vec3 normal = estimateViewNormal(origin, here);
        float baseAngle = screenBlueNoise(gl_FragCoord.xy) * 6.2831853;
        float bias = 0.02 + 0.0025 * -origin.z;
        float invMaxSq = 1.0 / (radius * radius * 3.0);
        float occ = 0.0;

        for (int tapIdx = 0; tapIdx < 11; tapIdx++) {
          float fi = float(tapIdx);
          float angle = baseAngle + fi * 2.3999632;
          float rad = sqrt((fi + 0.5) / 11.0) * pxRad;
          vec3 samplePos = posAt(here + vec2(cos(angle), sin(angle)) * rad / res);
          vec3 delta = samplePos - origin;
          float d2 = dot(delta, delta);
          float falloff = max(0.0, 1.0 - d2 * invMaxSq);
          occ += max(0.0, dot(delta, normal) - bias) / (d2 + 0.015) * falloff;
        }

        float ao = clamp(1.0 - intensity * radius * (occ / 11.0) * 1.6, 0.0, 1.0);
        gl_FragColor = vec4(vec3(mix(1.0, ao, rangeMask)), 1.0);
      }
    `
  },

  bilateralBlur: {
    uniforms: (depthTex) => ({
      tDepth: { value: depthTex },
      proj: { value: new THREE.Vector4() },
      tex: { value: null },
      dir: { value: new THREE.Vector2() }
    }),
    fragment: () => `
      ${COMPOSER_GLSL.depthHelpers}
      uniform sampler2D tex;
      uniform vec2 dir;
      varying vec2 vUv;

      void main() {
        float refZ = linearizeDepth(vUv);
        float invRange = 6.0 / max(-refZ * 0.06, 0.05);
        float total = 0.0;
        float norm = 0.0;

        for (int tap = -4; tap <= 4; tap++) {
          vec2 sampleUv = vUv + dir * float(tap);
          float gWeight = exp(-float(tap * tap) / 9.0);
          float dWeight = exp(-abs(linearizeDepth(sampleUv) - refZ) * invRange);
          float w = gWeight * dWeight;
          total += texture2D(tex, sampleUv).r * w;
          norm += w;
        }
        gl_FragColor = vec4(vec3(total / max(norm, 1e-4)), 1.0);
      }
    `
  },

  sunShafts: {
    uniforms: (depthTex) => ({
      tDepth: { value: depthTex },
      sunUV: { value: new THREE.Vector2() },
      aspect: { value: 1 }
    }),
    fragment: () => `
      ${COMPOSER_GLSL.interleavedNoise}
      uniform sampler2D tDepth;
      uniform vec2 sunUV;
      uniform float aspect;
      varying vec2 vUv;

      void main() {
        vec2 rayStep = (vUv - sunUV) * (0.92 / 28.0);
        vec2 cursor = vUv - rayStep * screenBlueNoise(gl_FragCoord.xy);
        float accum = 0.0;
        float atten = 1.0;

        for (int stepIdx = 0; stepIdx < 28; stepIdx++) {
          cursor -= rayStep;
          vec2 toSun = cursor - sunUV;
          toSun.x *= aspect;
          float skyHit = step(0.99999, texture2D(tDepth, clamp(cursor, 0.001, 0.999)).x);
          accum += skyHit * (exp(-dot(toSun, toSun) * 9.0) + 0.06) * atten;
          atten *= 0.965;
        }
        gl_FragColor = vec4(vec3(accum / 28.0), 1.0);
      }
    `
  },

  finalGrade: {
    uniforms: (depthTex) => ({
      scene: { value: null },
      bloom: { value: null },
      time: { value: 0 },
      res: { value: new THREE.Vector2() },
      exposure: { value: 1 },
      bloomStrength: { value: 0.7 },
      saturation: { value: 1 },
      contrast: { value: 1 },
      tint: { value: new THREE.Vector3(1, 1, 1) },
      vignette: { value: 0.4 },
      aberration: { value: 0.001 },
      grain: { value: 0.03 },
      desaturate: { value: 0 },
      flash: { value: 0 },
      flashColor: { value: new THREE.Vector3(1, 0, 0) },
      fade: { value: 0 },
      speedBlur: { value: 0 },
      tDepth: { value: depthTex },
      proj: { value: new THREE.Vector4() },
      tAO: { value: null },
      tRays: { value: null },
      camWorld: { value: new THREE.Matrix4() },
      camPos: { value: new THREE.Vector3() },
      aoStrength: { value: 1 },
      sharpen: { value: 0.3 },
      hazeDensity: { value: 0.002 },
      hazeFalloff: { value: 0.045 },
      hazeColor: { value: new THREE.Vector3() },
      sunScatter: { value: new THREE.Vector3() },
      raysStrength: { value: 0 },
      raysColor: { value: new THREE.Vector3() },
      sunDir: { value: new THREE.Vector3() },
      debug: { value: 0 },
      tDofA: { value: null },
      tDofB: { value: null },
      dof: { value: 0 },
      dofFocus: { value: 8 },
      dofRange: { value: 300 }
    }),
    fragment: () => `
      ${COMPOSER_GLSL.depthHelpers}
      ${COMPOSER_GLSL.acesTonemap}
      uniform sampler2D scene, bloom, tAO, tRays, tDofA, tDofB;
      uniform float time, exposure, bloomStrength, saturation, contrast, vignette;
      uniform float aberration, grain, desaturate, flash, fade, speedBlur;
      uniform float aoStrength, sharpen, hazeDensity, hazeFalloff, raysStrength, debug;
      uniform float dof, dofFocus, dofRange;
      uniform vec2 res;
      uniform vec3 tint, flashColor, camPos, hazeColor, sunScatter, raysColor, sunDir;
      uniform mat4 camWorld;
      varying vec2 vUv;

      vec3 sampleOptics(vec2 uv, vec2 centered, float r2) {
        vec2 chromaShift = centered * r2 * aberration * 5.0;
        vec3 col = vec3(
          texture2D(scene, uv - chromaShift).r,
          texture2D(scene, uv).g,
          texture2D(scene, uv + chromaShift).b
        );
        if (speedBlur > 0.001) {
          vec3 blurAcc = col;
          for (int k = 1; k < 6; k++) {
            blurAcc += texture2D(scene, uv - centered * float(k) * speedBlur * 0.012 * r2 * 4.0).rgb;
          }
          col = blurAcc / 6.0;
        }
        vec2 invRes = 1.0 / res;
        vec3 ring = (
          texture2D(scene, uv + vec2( invRes.x, 0.0)).rgb +
          texture2D(scene, uv + vec2(-invRes.x, 0.0)).rgb +
          texture2D(scene, uv + vec2(0.0,  invRes.y)).rgb +
          texture2D(scene, uv + vec2(0.0, -invRes.y)).rgb
        ) * 0.25;
        return max(col + clamp(col - ring, -0.35, 0.35) * sharpen, 0.0);
      }

      vec4 evaluateHeightHaze(vec2 uv, float rawDepth) {
        float vz = linearizeDepth(uv);
        vec3 vRay = vec3((uv * 2.0 - 1.0) * proj.xy, -1.0);
        float isSky = step(0.99999, rawDepth);
        float travel = min(-vz * length(vRay), mix(2400.0, 380.0, isSky));
        vec3 wDir = normalize(mat3(camWorld[0].xyz, camWorld[1].xyz, camWorld[2].xyz) * vRay);
        float verticalSlope = hazeFalloff * wDir.y;
        float integral = abs(verticalSlope) > 1e-4
          ? (1.0 - exp(-verticalSlope * travel)) / verticalSlope
          : travel;
        float optical = hazeDensity * exp(-hazeFalloff * max(camPos.y, 0.0)) * integral;
        float fogAmt = 1.0 - exp(-max(optical, 0.0));
        float align = max(dot(wDir, sunDir), 0.0);
        vec3 col = hazeColor + sunScatter * (pow(align, 10.0) * 0.9 + align * align * 0.22);
        return vec4(col, fogAmt * (1.0 - 0.45 * isSky));
      }

      vec3 gradeArctic(vec3 hdr, vec2 uv, float r2) {
        vec3 col = pow(acesFilmic(hdr * exposure * tint), vec3(1.0 / 2.2));
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(lum), col, saturation * (1.0 - desaturate));
        col = (col - vec3(0.5)) * contrast + vec3(0.5);

        // Arctic split-tone: frosty highlights & slate-blue shadows
        col += vec3(0.015, 0.007, -0.008) * smoothstep(0.45, 1.0, lum)
             + vec3(-0.01, 0.0, 0.03) * (1.0 - smoothstep(0.0, 0.4, lum));

        float vigAtten = 1.0 - vignette * smoothstep(0.08, 0.75, r2 * 1.6);
        col *= vigAtten;
        float noise = fract(sin(dot(uv * res + fract(time) * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (noise - 0.5) * grain;
        float flashAmt = flash * (0.35 + 0.65 * smoothstep(0.05, 0.5, r2));
        col = mix(col, flashColor, flashAmt);
        return clamp(mix(col, vec3(0.0), fade), 0.0, 1.0);
      }

      void main() {
        vec2 uv = vUv;
        vec2 centered = uv - 0.5;
        float r2 = dot(centered, centered);

        vec3 col = sampleOptics(uv, centered, r2);
        float rawDepth = texture2D(tDepth, uv).x;

        if (dof > 0.01) {
          float dist = rawDepth >= 0.99999 ? 2400.0 : -linearizeDepth(uv);
          float coc = clamp((abs(dist - dofFocus) - dofFocus * 0.35) / dofRange, 0.0, 1.0) * dof;
          vec3 blurCol = mix(texture2D(tDofA, uv).rgb, texture2D(tDofB, uv).rgb, smoothstep(0.35, 1.0, coc));
          col = mix(col, blurCol, smoothstep(0.0, 0.45, coc));
        }

        float aoVal = texture2D(tAO, uv).r;
        float preLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float aoFactor = mix(1.0, aoVal, aoStrength * (1.0 - 0.55 * smoothstep(0.35, 1.6, preLum)));
        col *= mix(vec3(aoFactor), vec3(1.0), vec3(0.0, 0.02, 0.06));

        vec4 haze = evaluateHeightHaze(uv, rawDepth);
        col = mix(col, haze.rgb, haze.a);
        float rayMask = texture2D(tRays, uv).r;
        col += raysColor * (rayMask * raysStrength);

        if (debug > 0.5) {
          float skyFactor = 1.0 - 0.45 * step(0.99999, rawDepth);
          col = debug > 1.5 ? vec3(haze.a / max(skyFactor, 1e-4)) : vec3(aoVal);
        }

        vec3 bloomRgb = texture2D(bloom, uv).rgb;
        col += bloomRgb * bloomStrength;
        gl_FragColor = vec4(gradeArctic(col, uv, r2), 1.0);
      }
    `
  }
};

const COMPOSITE_SCALAR_KEYS = [
  'exposure', 'bloomStrength', 'saturation', 'contrast', 'vignette',
  'aberration', 'grain', 'desaturate', 'flash', 'fade', 'speedBlur',
  'aoStrength', 'sharpen', 'hazeDensity', 'hazeFalloff', 'debug',
  'dof', 'dofFocus', 'dofRange'
];

const COMPOSITE_VECTOR_KEYS = [
  'tint', 'flashColor', 'hazeColor', 'sunScatter', 'raysColor', 'sunDir'
];

function createDefaultComposerParams() {
  return {
    exposure: 1.0,
    bloomStrength: 0.75,
    bloomThreshold: 0.9,
    bloomRadius: 0.85,
    saturation: 1.08,
    contrast: 1.07,
    tint: new THREE.Vector3(1.0, 0.98, 0.96),
    vignette: 0.31,
    aberration: 0.00045,
    grain: 0.017,
    desaturate: 0.0,
    flash: 0.0,
    flashColor: new THREE.Vector3(1, 0.1, 0.1),
    fade: 0.0,
    speedBlur: 0.0,
    aoRadius: 1.1,
    aoIntensity: 2.4,
    aoStrength: 0.95,
    sharpen: 0.32,
    hazeDensity: 0.0022,
    hazeFalloff: 0.045,
    hazeColor: new THREE.Vector3(0.5, 0.6, 0.7),
    sunScatter: new THREE.Vector3(1, 0.8, 0.6),
    raysStrength: 0.0,
    raysColor: new THREE.Vector3(1, 0.85, 0.6),
    sunDir: new THREE.Vector3(0, 1, 0),
    debug: 0,
    dof: 0.5,
    dofFocus: 8,
    dofRange: 320
  };
}

function createPassTarget(width, height, kind, depthTex) {
  if (kind === 'scene-msaa') {
    const rt = new THREE.WebGLMultisampleRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      depthTexture: depthTex
    });
    rt.samples = 4;
    return rt;
  }
  if (kind === 'scene-hdr') {
    return new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      depthTexture: depthTex
    });
  }
  const isHdr = kind === 'hdr';
  const cfg = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false
  };
  if (isHdr) cfg.type = THREE.HalfFloatType;
  return new THREE.WebGLRenderTarget(width, height, cfg);
}

class PassPipeline {
  constructor(glRenderer, tier) {
    this.renderer = glRenderer;
    this.quality = tier;
    this.webgl2 = glRenderer.capabilities.isWebGL2;
    this.levels = tier === 'ultra' ? 6 : 5;

    const dims = glRenderer.getDrawingBufferSize(new THREE.Vector2());
    this.depthTex = new THREE.DepthTexture(dims.x, dims.y);
    this.depthTex.type = THREE.UnsignedIntType;
    this.depthTex.minFilter = THREE.NearestFilter;
    this.depthTex.magFilter = THREE.NearestFilter;

    // Phones need the edge smoothing at Medium too: the picture is small and the jagged edges show.
    const phone = typeof TouchControls !== 'undefined' && TouchControls.isPhone();
    const useMsaa = this.webgl2 && THREE.WebGLMultisampleRenderTarget && (tier !== 'medium' || phone);
    this.targets = {
      scene: createPassTarget(dims.x, dims.y, useMsaa ? 'scene-msaa' : 'scene-hdr', this.depthTex),
      ao: createPassTarget(1, 1, 'ldr'),
      aoBlur: createPassTarget(1, 1, 'ldr'),
      rays: createPassTarget(1, 1, 'ldr'),
      dofNear: createPassTarget(1, 1, 'hdr'),
      dofFar: createPassTarget(1, 1, 'hdr'),
      bloomDown: Array.from({ length: this.levels }, () => createPassTarget(1, 1, 'hdr')),
      bloomUp: Array.from({ length: this.levels - 1 }, () => createPassTarget(1, 1, 'hdr'))
    };

    this.fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.fsQuad.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.fsQuad);

    this.passes = {};
    for (const [key, spec] of Object.entries(COMPOSER_PASS_SPECS)) {
      this.passes[key] = new THREE.ShaderMaterial({
        uniforms: spec.uniforms(this.depthTex),
        vertexShader: COMPOSER_GLSL.quadVert,
        fragmentShader: spec.fragment(),
        depthTest: false,
        depthWrite: false
      });
    }

    this._projVec = new THREE.Vector4();
    this._sunClip = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();

    this.resize(dims.x, dims.y);
  }

  resize(width, height) {
    const t = this.targets;
    t.scene.setSize(width, height);

    const halfW = Math.max(1, width >> 1);
    const halfH = Math.max(1, height >> 1);
    const qtrW = Math.max(1, width >> 2);
    const qtrH = Math.max(1, height >> 2);

    t.ao.setSize(halfW, halfH);
    t.aoBlur.setSize(halfW, halfH);
    t.dofNear.setSize(halfW, halfH);
    t.rays.setSize(qtrW, qtrH);
    t.dofFar.setSize(qtrW, qtrH);

    let mw = halfW;
    let mh = halfH;
    for (let lvl = 0; lvl < this.levels; lvl++) {
      t.bloomDown[lvl].setSize(mw, mh);
      if (lvl < this.levels - 1) t.bloomUp[lvl].setSize(mw, mh);
      mw = Math.max(1, mw >> 1);
      mh = Math.max(1, mh >> 1);
    }

    this.passes.finalGrade.uniforms.res.value.set(width, height);
  }

  blit(material, targetRT) {
    this.fsQuad.material = material;
    this.renderer.setRenderTarget(targetRT);
    this.renderer.render(this.fsScene, this.fsCamera);
  }

  runAmbientOcclusion(cfg) {
    const t = this.targets;
    const aoMat = this.passes.ssao;
    const blurMat = this.passes.bilateralBlur;

    aoMat.uniforms.proj.value.copy(this._projVec);
    aoMat.uniforms.res.value.set(t.ao.width, t.ao.height);
    aoMat.uniforms.texel.value.set(1 / t.scene.width, 1 / t.scene.height);
    aoMat.uniforms.radius.value = cfg.aoRadius;
    aoMat.uniforms.intensity.value = cfg.aoIntensity;
    this.blit(aoMat, t.ao);

    blurMat.uniforms.proj.value.copy(this._projVec);
    blurMat.uniforms.tex.value = t.ao.texture;
    blurMat.uniforms.dir.value.set(1 / t.ao.width, 0);
    this.blit(blurMat, t.aoBlur);

    blurMat.uniforms.tex.value = t.aoBlur.texture;
    blurMat.uniforms.dir.value.set(0, 1 / t.ao.height);
    this.blit(blurMat, t.ao);
  }

  runSunShafts(camera, cfg) {
    this._sunClip.copy(cfg.sunDir).multiplyScalar(1000).add(camera.position).project(camera);
    const facing = camera.getWorldDirection(this._camFwd).dot(cfg.sunDir);
    const edgeDist = Math.max(Math.abs(this._sunClip.x), Math.abs(this._sunClip.y));
    const strength = facing > 0.05
      ? cfg.raysStrength * U.clamp(1.9 - edgeDist, 0, 1) * U.clamp(facing * 4, 0, 1)
      : 0;

    if (strength > 0.002) {
      const rayMat = this.passes.sunShafts;
      rayMat.uniforms.sunUV.value.set(this._sunClip.x * 0.5 + 0.5, this._sunClip.y * 0.5 + 0.5);
      rayMat.uniforms.aspect.value = this.targets.scene.width / this.targets.scene.height;
      this.blit(rayMat, this.targets.rays);
    }
    return strength;
  }

  runDepthOfField(cfg) {
    if (cfg.dof <= 0.01) return;
    const t = this.targets;
    const downMat = this.passes.mipDown;

    downMat.uniforms.tex.value = t.scene.texture;
    downMat.uniforms.texel.value.set(1 / t.scene.width, 1 / t.scene.height);
    this.blit(downMat, t.dofNear);

    downMat.uniforms.tex.value = t.dofNear.texture;
    downMat.uniforms.texel.value.set(1.5 / t.dofNear.width, 1.5 / t.dofNear.height);
    this.blit(downMat, t.dofFar);
  }

  runBloomPyramid(cfg) {
    const t = this.targets;
    const brightMat = this.passes.brightExtract;
    const downMat = this.passes.mipDown;
    const upMat = this.passes.mipUp;

    brightMat.uniforms.tex.value = t.scene.texture;
    brightMat.uniforms.threshold.value = cfg.bloomThreshold;
    brightMat.uniforms.texel.value.set(1 / t.scene.width, 1 / t.scene.height);
    this.blit(brightMat, t.bloomDown[0]);

    for (let lvl = 1; lvl < this.levels; lvl++) {
      const src = t.bloomDown[lvl - 1];
      downMat.uniforms.tex.value = src.texture;
      downMat.uniforms.texel.value.set(1 / src.width, 1 / src.height);
      this.blit(downMat, t.bloomDown[lvl]);
    }

    let prev = t.bloomDown[this.levels - 1];
    for (let lvl = this.levels - 2; lvl >= 0; lvl--) {
      upMat.uniforms.tex.value = prev.texture;
      upMat.uniforms.base.value = t.bloomDown[lvl].texture;
      upMat.uniforms.texel.value.set(1 / prev.width, 1 / prev.height);
      upMat.uniforms.radius.value = cfg.bloomRadius;
      this.blit(upMat, t.bloomUp[lvl]);
      prev = t.bloomUp[lvl];
    }
  }

  runFinalComposite(camera, activeRays, elapsed, cfg) {
    const t = this.targets;
    const u = this.passes.finalGrade.uniforms;

    for (let i = 0; i < COMPOSITE_SCALAR_KEYS.length; i++) {
      const key = COMPOSITE_SCALAR_KEYS[i];
      u[key].value = cfg[key];
    }
    for (let i = 0; i < COMPOSITE_VECTOR_KEYS.length; i++) {
      const key = COMPOSITE_VECTOR_KEYS[i];
      u[key].value.copy(cfg[key]);
    }

    u.scene.value = t.scene.texture;
    u.bloom.value = t.bloomUp[0].texture;
    u.tAO.value = t.ao.texture;
    u.tRays.value = t.rays.texture;
    u.tDofA.value = t.dofNear.texture;
    u.tDofB.value = t.dofFar.texture;
    u.time.value = elapsed;
    u.raysStrength.value = activeRays;
    u.proj.value.copy(this._projVec);
    u.camWorld.value.copy(camera.matrixWorld);
    u.camPos.value.copy(camera.position);

    this.blit(this.passes.finalGrade, null);
  }

  execute(scene, camera, elapsed, cfg) {
    this.renderer.setRenderTarget(this.targets.scene);
    this.renderer.render(scene, camera);

    const pm = camera.projectionMatrix.elements;
    this._projVec.set(1 / pm[0], 1 / pm[5], camera.near, camera.far);

    this.runAmbientOcclusion(cfg);
    const activeRays = this.runSunShafts(camera, cfg);
    this.runDepthOfField(cfg);
    this.runBloomPyramid(cfg);
    this.runFinalComposite(camera, activeRays, elapsed, cfg);
  }
}

const PostFX = {
  enabled: false,
  params: createDefaultComposerParams(),
  _pipeline: null,

  fallback() {
    const glRend = this.renderer;
    glRend.toneMapping = THREE.ACESFilmicToneMapping;
    glRend.toneMappingExposure = 1.0;
    glRend.outputEncoding = THREE.sRGBEncoding;
  },

  init(glRenderer, tier) {
    this.renderer = glRenderer;
    const glCtx = glRenderer.getContext();
    this.webgl2 = glRenderer.capabilities.isWebGL2;
    const hasHalfFloat = this.webgl2 || !!glCtx.getExtension('OES_texture_half_float');

    if (!hasHalfFloat || tier === 'low') {
      this.enabled = false;
      this._pipeline = null;
      this.fallback();
      return;
    }

    Object.assign(this, { enabled: true, quality: tier });
    glRenderer.toneMapping = THREE.NoToneMapping;
    glRenderer.outputEncoding = THREE.LinearEncoding;

    this._pipeline = new PassPipeline(glRenderer, tier);
    this.sceneRT = this._pipeline.targets.scene;
    this.compMat = this._pipeline.passes.finalGrade;
  },

  setSize(width, height) {
    if (!this.enabled || !this._pipeline) return;
    this._pipeline.resize(width, height);
  },

  resize(width, height) {
    this.setSize(width, height);
  },

  pass(material, targetRT) {
    if (this._pipeline) this._pipeline.blit(material, targetRT);
  },

  render(scene, camera, elapsed) {
    Weather.reflect(this.renderer, scene, camera);

    if (!this.enabled || !this._pipeline) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, camera);
      return;
    }

    this._pipeline.execute(scene, camera, elapsed, this.params);
  }
};
