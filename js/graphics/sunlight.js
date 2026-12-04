// Frost city night irradiance & streetlamps
// Bakes citywide streetlamp pools, harbor lanterns, and cabin window spill into a
// single 2D irradiance map sampled by every PBR material via an onBeforeCompile hook,
// paired with instanced additive volumetric cones under Frost City lamp posts.

function _hexToRgbStr(hex, fallback = '255,205,140') {
  if (typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return fallback;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return fallback;
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, worldX, worldZ, radiusM, rgbStr, peakAlpha) {
  const cx = mapX(worldX);
  const cz = mapZ(worldZ);
  const radPx = radiusM * scaleX;
  const grad = ctx.createRadialGradient(cx, cz, 0, cx, cz, radPx);
  grad.addColorStop(0, `rgba(${rgbStr},${peakAlpha})`);
  grad.addColorStop(0.3, `rgba(${rgbStr},${peakAlpha * 0.55})`);
  grad.addColorStop(1, `rgba(${rgbStr},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(mapX(worldX - radiusM), mapZ(worldZ - radiusM), 2 * radiusM * scaleX, 2 * radiusM * scaleZ);
}

const Lighting = {
  u: {
    lampMap: { value: null },
    lampRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    lampGain: { value: 0 },
    plainRough: { value: 0 } // 1 on Low: rough surfaces skip their (invisible) mirror reflection
  },
  strength: 2.4,

  update() {
    const nightWeight = typeof Env !== 'undefined' ? Env.lights : 0;
    const stormWeight = typeof Weather !== 'undefined' ? Weather.rain : 0;
    this.u.lampGain.value = nightWeight * this.strength;
    if (this.coneMesh) {
      this.coneMesh.visible = nightWeight > 0.05;
      this.coneMat.opacity = nightWeight * (0.035 + stormWeight * 0.11);
    }
    if (typeof World !== 'undefined') {
      if (World.lampCoronaMat) World.lampCoronaMat.opacity = nightWeight * 0.68;
      if (World.lampCoronaGroup) World.lampCoronaGroup.visible = nightWeight > 0.03;
      if (World.signalCoronaMat) World.signalCoronaMat.opacity = 0.24 + nightWeight * 0.44;
    }
  },

  patch(shaderObj) {
    if (
      !shaderObj.fragmentShader ||
      shaderObj.fragmentShader.indexOf('#include <lights_fragment_end>') < 0 ||
      shaderObj.fragmentShader.indexOf('lights_physical_fragment') < 0
    ) {
      return;
    }
    if (shaderObj.fragmentShader.indexOf('lampMap') >= 0) return;

    shaderObj.uniforms.lampMap = Lighting.u.lampMap;
    shaderObj.uniforms.lampRect = Lighting.u.lampRect;
    shaderObj.uniforms.lampGain = Lighting.u.lampGain;
    shaderObj.uniforms.plainRough = Lighting.u.plainRough;

    shaderObj.vertexShader = 'varying vec3 vIrradPos;\n' + shaderObj.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 irradPos = vec4(transformed, 1.0);
      #if defined(USE_INSTANCING)
        irradPos = instanceMatrix * irradPos;
      #endif
      vIrradPos = (modelMatrix * irradPos).xyz;`
    );

    shaderObj.fragmentShader =
      'varying vec3 vIrradPos; uniform sampler2D lampMap; uniform vec4 lampRect; uniform float lampGain; uniform float plainRough;\n' +
      shaderObj.fragmentShader.replace(
        '#include <lights_fragment_maps>',
        THREE.ShaderChunk.lights_fragment_maps.replace(
          'radiance += getLightProbeIndirectRadiance( geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel );',
          `if (plainRough > 0.5 && material.specularRoughness > 0.55) radiance += iblIrradiance * RECIPROCAL_PI;
          else radiance += getLightProbeIndirectRadiance( geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel );`
        )
      ).replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        if (lampGain > 1e-3) {
          vec3 irradRGB = texture2D(lampMap, (vIrradPos.xz - lampRect.xy) * lampRect.zw).rgb;
          irradRGB *= (0.3 + 0.7 * irradRGB) * lampGain;
          vec3 worldNorm = inverseTransformDirection(geometry.normal, viewMatrix);
          float heightMask = 1.0 - smoothstep(3.5, 20.0, vIrradPos.y);
          float facingMask = 0.22 + 0.78 * clamp(worldNorm.y * 0.62 + 0.52, 0.0, 1.0);
          reflectedLight.directDiffuse += irradRGB * heightMask * facingMask * material.diffuseColor;
          float gloss = 1.0 - material.specularRoughness;
          float rim = pow(1.0 - clamp(dot(geometry.normal, geometry.viewDir), 0.0, 1.0), 2.0);
          reflectedLight.directSpecular += irradRGB * heightMask * gloss * gloss * 0.3 * rim;
        }`
      );
  },

  install(scene) {
    const attachHook = (mat) => {
      if (!mat || mat.__lamp || !(mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial)) return;
      mat.__lamp = true;
      if (Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile')) {
        const prevCompile = mat.onBeforeCompile;
        mat.onBeforeCompile = (shaderObj, renderer) => {
          prevCompile(shaderObj, renderer);
          Lighting.patch(shaderObj);
        };
        mat.customProgramCacheKey = () => prevCompile.toString() + '|lamp';
        mat.needsUpdate = true;
      }
    };

    THREE.Material.prototype.onBeforeCompile = function (shaderObj) {
      Lighting.patch(shaderObj);
    };

    scene.traverse((node) => {
      if (!node.material) return;
      if (Array.isArray(node.material)) {
        for (let i = 0; i < node.material.length; i++) attachHook(node.material[i]);
      } else {
        attachHook(node.material);
      }
    });

    if (typeof Humanoid !== 'undefined') attachHook(Humanoid.material);
    if (typeof World !== 'undefined' && World.mats) {
      const matKeys = Object.keys(World.mats);
      for (let i = 0; i < matKeys.length; i++) attachHook(World.mats[matKeys[i]]);
    }
  },

  cones(scene) {
    const posts = World.lamps;
    if (!posts.length || !U.hasDOM()) return;

    const coneGeo = new THREE.ConeGeometry(3.4, 7.1, 14, 3, true);
    coneGeo.translate(0, -3.55, 0);

    const posAttr = coneGeo.attributes.position;
    const colors = [];
    for (let i = 0; i < posAttr.count; i++) {
      const falloff = Math.pow(1 + posAttr.getY(i) / 7.1, 2.2);
      colors.push(falloff * 1.0, falloff * 0.80, falloff * 0.56);
    }
    coneGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    this.coneMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0,
      fog: false
    });

    const instMesh = new THREE.InstancedMesh(coneGeo, this.coneMat, posts.length);
    const xform = new THREE.Matrix4();
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      instMesh.setMatrixAt(i, xform.makeTranslation(post.x, 7.3, post.z));
    }
    instMesh.renderOrder = 3;
    instMesh.frustumCulled = false;
    instMesh.visible = false;

    this.coneMesh = instMesh;
    scene.add(instMesh);
  },

  bake() {
    const minX = World.shoreX - 20;
    const maxX = World.half + 60;
    const minZ = -World.half - 60;
    const maxZ = World.half + 60;

    this.u.lampRect.value.set(minX, minZ, 1 / (maxX - minX), 1 / (maxZ - minZ));

    const texDim = 2048;
    const surface = Tex.canvas(texDim, texDim);
    if (!surface) return;

    const ctx = surface.getContext('2d');
    const scaleX = texDim / (maxX - minX);
    const scaleZ = texDim / (maxZ - minZ);
    const mapX = (wx) => (wx - minX) * scaleX;
    const mapZ = (wz) => (wz - minZ) * scaleZ;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, texDim, texDim);
    ctx.globalCompositeOperation = 'lighter';

    // Ambient window spill around Nordic residential cabins and glass towers
    for (let i = 0; i < World.lots.length; i++) {
      const lot = World.lots[i];
      const isGlass = lot.style === 'glass';
      const rgb = isGlass ? '150,205,255' : '255,210,155';
      const alpha = isGlass ? 0.30 : 0.38;
      ctx.shadowColor = `rgba(${rgb},${alpha})`;
      ctx.shadowBlur = 6 * scaleX;
      ctx.strokeStyle = `rgba(${rgb},${alpha * 0.45})`;
      ctx.lineWidth = 1.4 * scaleX;
      ctx.strokeRect(
        mapX(lot.cx - lot.w * 0.5 - 0.6),
        mapZ(lot.cz - lot.d * 0.5 - 0.6),
        (lot.w + 1.2) * scaleX,
        (lot.d + 1.2) * scaleZ
      );
    }

    ctx.shadowBlur = 0;

    for (let i = 0; i < World.lamps.length; i++) {
      const post = World.lamps[i];
      const inIcePlaza = Math.abs(post.x) <= 86 && Math.abs(post.z) <= 86;
      const onHarborEdge = post.x < -World.half + 2;
      const lampRgb = (inIcePlaza || onHarborEdge) ? '165,220,255' : '255,200,135';
      _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, post.x, post.z, 21, lampRgb, 0.85);
    }

    const harborLights = World.harborLamps || [];
    for (let i = 0; i < harborLights.length; i++) {
      const beacon = harborLights[i];
      _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, beacon[0], beacon[2], 9, '150,215,255', 0.72);
    }

    if (typeof Shops !== 'undefined' && Array.isArray(Shops.list)) {
      for (let i = 0; i < Shops.list.length; i++) {
        const shop = Shops.list[i];
        const shopRgb = _hexToRgbStr(shop.blipColor, '255,205,140');
        if (shop.kind === 'atm') {
          _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, shop.x, shop.z, 5.5, shopRgb, 0.34);
        } else {
          _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, shop.x, shop.z + 5.0, 13, shopRgb, 0.50);
          _paintRadialLightPool(ctx, mapX, mapZ, scaleX, scaleZ, shop.x, shop.z, 9.5, '255,215,160', 0.34);
        }
      }
    }

    const irradTex = new THREE.CanvasTexture(surface);
    irradTex.flipY = false;
    irradTex.minFilter = THREE.LinearFilter;
    irradTex.generateMipmaps = false;
    this.u.lampMap.value = irradTex;
  },

  init(worldScene) {
    this.bake();
    this.cones(worldScene);
    this.install(worldScene);
  }
};
