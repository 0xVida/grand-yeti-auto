// Frost Harbor waterfront architecture: Nordic lodges, skyline trim, blade signs & promenade fixtures.
const Coast = (() => {
  function bakeStuccoTexture() {
    const surface = Tex.canvas(512, 512);
    if (!surface) return null;
    const ctx = surface.getContext('2d', { willReadFrequently: true });
    const prng = U.seeded(471);
    const frame = ctx.createImageData(512, 512);
    const pixels = frame.data;

    for (let row = 0; row < 512; row++) {
      for (let col = 0; col < 512; col++) {
        const grain = Noise.fbm(col / 76, row / 68, 5);
        const fleck = Noise.fbm(col / 18, row / 19, 4);
        const frostWear = U.smooth(0.60, 0.73, grain * 0.68 + fleck * 0.32);
        const lum = 199 + 40 * (grain - 0.48) + 22 * (prng() - 0.5) - frostWear * (55 + 35 * prng());
        const offset = (row * 512 + col) * 4;
        pixels[offset] = lum + frostWear * 10;
        pixels[offset + 1] = lum;
        pixels[offset + 2] = lum - frostWear * 14;
        pixels[offset + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
    return surface;
  }

  function attachInteriorParallax(material, glowUniform) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uEveningGlow = glowUniform;
      shader.vertexShader =
        'varying vec3 vFacadeWorld;\nvarying vec2 vWindowUv;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n  vFacadeWorld = position;\n  vWindowUv = uv;'
        );
      shader.fragmentShader =
        'varying vec3 vFacadeWorld;\nvarying vec2 vWindowUv;\nuniform float uEveningGlow;\n' +
        shader.fragmentShader.replace(
          '#include <tonemapping_fragment>',
          `
          vec3 viewDir = normalize(cameraPosition - vFacadeWorld);
          vec3 worldNorm = inverseTransformDirection(normal, viewMatrix);
          float facing = abs(dot(viewDir, worldNorm));
          vec2 parallaxOff = vec2(dot(viewDir, vec3(worldNorm.z, 0.0, -worldNorm.x)), viewDir.y) / max(facing, 0.15);
          vec2 roomUv = vWindowUv - parallaxOff * 0.32;
          float roomSeed = fract(vColor.g * 133.2);
          float litWeight = step(0.26, roomSeed) * (0.35 + roomSeed * 0.7);
          float slatMask = step(0.83 - roomSeed * 0.36, vWindowUv.y) * step(0.25, fract(vWindowUv.y * 26.0));
          vec2 frameFade = smoothstep(vec2(0.0), vec2(0.08), min(roomUv, 1.0 - roomUv));
          float warmth = (0.31 + 0.69 * frameFade.x * frameFade.y)
            * (0.52 + 0.48 * smoothstep(0.04, 0.44, roomUv.y))
            * (1.0 - 0.52 * slatMask)
            * (0.72 + 0.28 * smoothstep(0.03, 0.13, min(vWindowUv.x, 1.0 - vWindowUv.x)));
          vec3 hearthTint = mix(vec3(1.0, 0.51, 0.22), vec3(0.46, 0.74, 0.96), step(0.88, roomSeed));
          float fresnel = 0.43 + 0.75 * pow(1.0 - facing, 3.0);
          gl_FragColor.rgb = gl_FragColor.rgb * fresnel + warmth * hearthTint * litWeight * (0.125 + uEveningGlow * 0.53);
          #include <tonemapping_fragment>`
        );
    };
  }

  function pushFixturePart(bucket, geo, color, x, y, z) {
    bucket.push({
      geo,
      color,
      matrix: new THREE.Matrix4().makeTranslation(x, y, z)
    });
  }

  function spawnInstancedFixtures(parent, parts, coords, mat, castsShadow) {
    const merged = mergeGeometries(parts);
    const instanced = new THREE.InstancedMesh(merged, mat, coords.length);
    const xf = new THREE.Matrix4();
    for (let idx = 0; idx < coords.length; idx++) {
      const pt = coords[idx];
      xf.makeTranslation(pt[0], pt[1], pt[2]);
      instanced.setMatrixAt(idx, xf);
    }
    instanced.castShadow = castsShadow;
    instanced.receiveShadow = true;
    parent.add(instanced);
    return instanced;
  }

  return {
    // Frost Harbor promenade: twin lanterns, benches, recessed pine snow beds & storm grates.
    promenade(rootGroup) {
      const ironTint = U.C(0x263839);
      const brassTint = U.C(0xb78a52);
      const cedarTint = U.C(0x89553a);
      const lanternParts = [];
      const globeParts = [];
      const benchParts = [];
      const curbBatch = new GeoBatch();
      const prng = U.seeded(819);

      const collar = (elev, rad, height, tint) =>
        pushFixturePart(lanternParts, new THREE.CylinderGeometry(rad * 0.94, rad, height, 12), tint, 0, elev, 0);

      collar(1.86, 0.071, 3.72, ironTint);
      collar(0.47, 0.153, 0.94, ironTint);
      collar(0.07, 0.22, 0.14, ironTint);
      collar(0.89, 0.165, 0.062, brassTint);
      collar(3.43, 0.101, 0.082, brassTint);
      collar(3.79, 0.111, 0.065, brassTint);

      [-1, 1].forEach((side) => {
        const bracket = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 3.3, 0),
          new THREE.Vector3(side * 0.32, 3.61, 0),
          new THREE.Vector3(side * 0.44, 3.73, 0),
          new THREE.Vector3(side * 0.44, 3.9, 0)
        ]);
        pushFixturePart(lanternParts, new THREE.TubeGeometry(bracket, 7, 0.046, 7), ironTint, 0, 0, 0);
        pushFixturePart(lanternParts, new THREE.CylinderGeometry(0.136, 0.07, 0.132, 12), brassTint, side * 0.44, 3.9, 0);
        pushFixturePart(lanternParts, new THREE.CylinderGeometry(0.046, 0.16, 0.115, 12), ironTint, side * 0.44, 4.34, 0);
        pushFixturePart(globeParts, new THREE.SphereGeometry(0.193, 12, 9).scale(1, 1.28, 1), null, side * 0.44, 4.135, 0);

        for (const legX of [-0.22, 0.22]) {
          pushFixturePart(benchParts, new THREE.BoxGeometry(0.06, 0.48, 0.068), ironTint, legX, 0.24, side * 0.78);
        }
        pushFixturePart(benchParts, new THREE.BoxGeometry(0.064, 0.68, 0.054), ironTint, -0.23, 0.62, side * 0.78);
      });

      for (let slat = 0; slat < 5; slat++) {
        pushFixturePart(benchParts, new THREE.BoxGeometry(0.096, 0.055, 2.1), cedarTint, slat * 0.11 - 0.22, 0.48, 0);
        if (slat < 3) {
          pushFixturePart(benchParts, new THREE.BoxGeometry(0.065, 0.092, 2.1), cedarTint, -0.205, 0.64 + slat * 0.12, 0);
        }
      }

      const lanternCoords = (World.harborLamps = []);
      const benchCoords = [];
      const grateBarTint = U.C(0x62615e);
      const curbStoneTint = U.C(0x8c8580);

      for (const blk of World.blocks) {
        if (blk.gx !== 0) continue;
        for (const zOff of [-6, 8, 24]) lanternCoords.push([-312.7, 0.2, blk.cz + zOff]);
        for (const zOff of [-12, 13]) lanternCoords.push([-295.45, 0.2, blk.cz + zOff]);
        for (const zOff of [-13, 12]) {
          benchCoords.push([-318.1, 0.2, blk.cz + zOff]);
          World.addCollider(-318.1, blk.cz + zOff, 0.75, 2.2, 0.95);
          if (World.benches) {
            World.benches.push({ x: -317.85, z: blk.cz + zOff, yaw: Math.PI / 2, occupied: false });
          }
        }
        [-1, 1].forEach((side) => {
          const gx = -304 + side * 7.58;
          const gz = blk.cz - 25;
          curbBatch.flat(gx, 0.022, gz, 0.64, 1.26, { color: ironTint });
          for (let bar = 0; bar < 12; bar++) {
            curbBatch.flat(gx, 0.026, gz + bar * 0.1 - 0.54, 0.55, 0.033, { color: grateBarTint });
          }
          curbBatch.box(-304 + side * 8.074, 0, blk.cz, 0.16, 0.205, 59.9, { color: curbStoneTint });
        });
      }

      const hardwareMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.55 });
      spawnInstancedFixtures(rootGroup, lanternParts, lanternCoords, hardwareMat, true);
      spawnInstancedFixtures(rootGroup, benchParts, benchCoords, hardwareMat, true);

      const globeMat = Env.night(
        new THREE.MeshStandardMaterial({ color: U.C(0xe0f2fe), emissive: U.C(0x7dd3fc) }),
        5.2,
        0.18
      );
      spawnInstancedFixtures(rootGroup, globeParts, lanternCoords, globeMat, false);

      const glowSpots = lanternCoords.map((pt) => [pt[0], pt[1] + 0.013, pt[2]]);
      this.light = new THREE.MeshBasicMaterial({
        map: Tex.radial('lamp', 'rgba(155,220,255,1)', 'rgba(120,200,255,0)'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      if (U.hasDOM()) {
        spawnInstancedFixtures(rootGroup, [new THREE.PlaneGeometry(7, 8).rotateX(-Math.PI / 2)], glowSpots, this.light, false);
      }

      const treeBeds = [];
      const rimCol = U.C(0x94a3b8);
      const bedSnowCol = U.C(0xe8f3fc);
      for (const tree of World.pines) {
        if (tree.x < -290 && tree.x >= -318) {
          curbBatch.box(tree.x, 0.201, tree.z, 1.46, 0.049, 1.65, { color: rimCol });
          curbBatch.flat(tree.x, 0.252, tree.z, 1.3, 1.49, { color: bedSnowCol });
          treeBeds.push([tree.x, 0.25, tree.z]);
        }
      }

      const snowMounds = [];
      for (let mIdx = 0; mIdx < 60; mIdx++) {
        const theta = mIdx * 2.4;
        const rad = 0.20 + prng() * 0.42;
        const drift = new THREE.SphereGeometry(1, 6, 4).scale(0.14 + prng() * 0.10, 0.08 + prng() * 0.06, 0.14 + prng() * 0.10);
        pushFixturePart(snowMounds, drift, U.C(mIdx % 4 ? 0xedf6fc : 0xd0e6f5), Math.sin(theta) * rad, 0.05, Math.cos(theta) * rad);
      }
      spawnInstancedFixtures(
        rootGroup,
        snowMounds,
        treeBeds,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
        true
      );

      const walkMesh = new THREE.Mesh(curbBatch.build(), new THREE.MeshStandardMaterial({ vertexColors: true }));
      walkMesh.receiveShadow = true;
      rootGroup.add(walkMesh);
    },

    // Vertical illuminated district signage atlas for any registered blade signs.
    dress(rootGroup) {
      const signWords = ['LOFI', 'FROST', 'YETI', 'GLACIER', 'ICE', 'AURORA', 'BLIZZARD', 'ALPINE', 'POLAR', 'DRIFT'];
      const sheet = Tex.canvas(1280, 768);
      if (!sheet) return;

      const ctx = sheet.getContext('2d');
      const quadBatch = new GeoBatch();
      const borderHues = ['#90ece3', '#ffc7a6', '#f799a4'];

      for (let slot = 0; slot < signWords.length; slot++) {
        const word = signWords[slot];
        const xOff = slot * 128;
        ctx.fillStyle = '#102029';
        ctx.fillRect(xOff, 0, 128, 768);
        const ink = borderHues[slot % 3];
        ctx.strokeStyle = ink;
        ctx.fillStyle = ink;
        ctx.lineWidth = 3;
        ctx.strokeRect(xOff + 7, 9, 114, 750);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '300 75px Segoe UI';
        for (let ch = 0; ch < word.length; ch++) {
          ctx.fillText(word[ch], xOff + 64, 384 + (ch - (word.length - 1) / 2) * 104);
        }
      }

      for (const blade of this.blades) {
        const uMin = (blade.idx % 10) / 10;
        for (const face of [-1, 1]) {
          quadBatch.quad(
            [blade.x - face * 0.705, 5.44, blade.z + face * 0.18],
            [face * 1.41, 0, 0],
            [0, 7.72, 0],
            [0, 0, face],
            [uMin, 0],
            0.1,
            1
          );
        }
      }

      const signTex = Tex.make(sheet, { repeat: false });
      const signMat = Env.night(
        new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex }),
        2.3,
        0.16
      );
      rootGroup.add(new THREE.Mesh(quadBatch.build(), signMat));
    },

    // Nordic stone-and-timber Alpine lodge with snow-dusted floor ledges and recessed chalet windows.
    hotel(cx, cz, width, depth, stories, wallColor, seedIndex, batch, waterfront) {
      const prng = U.seeded(213 + seedIndex);
      const baseStone = U.C(0x94a3b8);
      const darkTimber = U.C(0x3b2c22);
      const freshSnow = U.C(0xedf6fc);
      const awningSwatches = [0x263c50, 0x334155, 0x2a4559, 0x3d332c, 0x1f364d];
      const awningColor = U.C(awningSwatches[seedIndex % 5]);

      const windowBatch = batch('lobby');
      const timberBatch = batch('wood');
      const snowBatch = batch('roof');
      const plasterBatch = batch('plaster');
      const roofLineY = 4.7 + stories * 3.5;

      // Ground-floor stone podium and upper chalet massing
      plasterBatch.box(cx, 0.2, cz, width, 4.5, depth, { color: baseStone });
      plasterBatch.box(cx, 4.7, cz, width, roofLineY - 4.7, depth, { color: wallColor });

      // Corner structural timber posts
      for (const dirX of [-1, 1]) {
        for (const dirZ of [-1, 1]) {
          timberBatch.box(
            cx + dirX * (width * 0.5 + 0.08),
            0.2,
            cz + dirZ * (depth * 0.5 + 0.08),
            0.55,
            roofLineY - 0.1,
            0.55,
            { color: darkTimber }
          );
        }
      }

      // Horizontal floor beams topped with snow drifts
      for (let lvl = 0; lvl <= stories; lvl++) {
        const ledgeY = 4.7 + lvl * 3.5;
        const overhang = (lvl === 0 || lvl === stories) ? 0.55 : 0.28;
        timberBatch.box(cx, ledgeY - 0.22, cz, width + overhang * 2, 0.24, depth + overhang * 2, { color: darkTimber });
        snowBatch.box(cx, ledgeY + 0.02, cz, width + overhang * 2 + 0.06, 0.14, depth + overhang * 2 + 0.06, { color: freshSnow });
      }

      // Four facades: ground-level storefront bays, upper chalet windows, and waterfront balconies
      const elevations = [
        [-1, 0, depth],
        [1, 0, depth],
        [0, -1, width],
        [0, 1, width]
      ];
      for (const [normX, normZ, spanLen] of elevations) {
        const wallX = cx + normX * width * 0.5;
        const wallZ = cz + normZ * depth * 0.5;
        const bayCount = Math.max(2, Math.floor((spanLen - 2.4) / 3.3));
        const bayStep = (spanLen - 2.4) / bayCount;

        const wallBox = (target, along, elev, outset, spanW, spanH, spanD, tint) => {
          target.box(
            wallX + normZ * along + normX * outset,
            elev,
            wallZ - normX * along + normZ * outset,
            normX ? spanD : spanW,
            spanH,
            normX ? spanW : spanD,
            { color: tint, bottom: true }
          );
        };

        const addPane = (along, elev, paneW, paneH) => {
          const paneTint = U.C(0x2b3e50).multiplyScalar(0.45 + prng() * 0.65);
          windowBatch.quad(
            [wallX + normZ * (along - paneW * 0.5) + normX * 0.028, elev, wallZ - normX * (along - paneW * 0.5) + normZ * 0.028],
            [normZ * paneW, 0, -normX * paneW],
            [0, paneH, 0],
            [normX, 0, normZ],
            [0, 0],
            1,
            1,
            paneTint
          );
        };

        for (let bay = 0; bay < bayCount; bay++) {
          const uCenter = (bay + 0.5 - bayCount * 0.5) * bayStep;
          addPane(uCenter, 0.28, bayStep - 0.28, 3.45);
          wallBox(timberBatch, uCenter, 0.2, 0.08, 0.10, 3.68, 0.12, darkTimber);
          wallBox(timberBatch, uCenter + bayStep * 0.5 - 0.085, 0.2, 0.06, 0.16, 3.7, 0.14, darkTimber);

          if ((normX === -1 || (normZ !== 0 && bay < 4)) && waterfront) {
            wallBox(timberBatch, uCenter, 3.68, 0.85, bayStep, 0.16, 1.75, awningColor);
            wallBox(snowBatch, uCenter, 3.84, 0.85, bayStep + 0.06, 0.16, 1.82, freshSnow);
          }

          for (let flr = 0; flr < stories; flr++) {
            const floorBase = 4.7 + 3.5 * flr;
            const hasBalcony = normX === -1 && (seedIndex + bay) % 3 === 0;
            const winY = floorBase + (hasBalcony ? 0.16 : 0.76);
            const winH = hasBalcony ? 2.55 : 1.92;
            const winW = bayStep * (hasBalcony ? 0.74 : 0.60);

            addPane(uCenter, winY, winW, winH);
            [-1, 1].forEach((side) => {
              wallBox(timberBatch, uCenter + side * winW * 0.5, winY, 0.08, 0.12, winH, 0.15, darkTimber);
            });
            wallBox(timberBatch, uCenter, winY - 0.09, 0.10, winW + 0.26, 0.13, 0.24, darkTimber);
            wallBox(snowBatch, uCenter, winY + 0.04, 0.12, winW + 0.26, 0.09, 0.22, freshSnow);
            wallBox(timberBatch, uCenter, winY, 0.06, 0.06, winH, 0.07, darkTimber);
            wallBox(timberBatch, uCenter, winY + winH * 0.52, 0.06, winW, 0.06, 0.07, darkTimber);

            if (hasBalcony) {
              wallBox(timberBatch, uCenter, floorBase, 0.62, bayStep, 0.18, 1.3, darkTimber);
              wallBox(snowBatch, uCenter, floorBase + 0.18, 0.62, bayStep, 0.08, 1.3, freshSnow);
              wallBox(timberBatch, uCenter, floorBase + 1.06, 1.22, bayStep, 0.09, 0.09, darkTimber);
              for (let post = 0; post < 7; post++) {
                wallBox(timberBatch, uCenter + bayStep * (post / 6 - 0.5), floorBase + 0.18, 1.22, 0.06, 0.90, 0.06, darkTimber);
              }
            }
          }
        }
      }

      if (waterfront) {
        World.pines.push({ x: -294.25, z: cz + (seedIndex % 2 ? 3 : -3), s: 0.95 + prng() * 0.38 });
      }
    },

    // Architectural mullions, slab ribs, and parapet cap for Frost Downtown highrises.
    skyline(cx, cz, width, depth, baseY, height, batch, isTower) {
      const metalBatch = batch('hardware');
      const frostSilver = U.C(0xb5b3a9);
      const weatheredBronze = U.C(0x837362);
      const slateInk = U.C(0x39474a);
      const variant = Math.floor(Math.abs(cx * 1.3 + cz * 0.6)) % 3;
      const storyCount = Math.floor(height / 3.5);

      if (isTower) {
        const ribColor = [weatheredBronze, frostSilver, slateInk][variant];
        [-1, 1].forEach((side) => {
          for (let stepX = 0; stepX <= width; stepX += 7) {
            metalBatch.box(cx + side * (stepX - width * 0.5), baseY, cz + side * depth * 0.5, 0.27, height, 0.65, { color: ribColor });
          }
          for (let stepZ = 0; stepZ <= depth; stepZ += 7) {
            metalBatch.box(cx + side * width * 0.5, baseY, cz - side * (stepZ - depth * 0.5), 0.65, height, 0.27, { color: ribColor });
          }
        });
        for (let flr = 1; flr < storyCount; flr++) {
          const bandExt = flr % 5 === 0 ? 2.3 : 0.36;
          metalBatch.box(cx, baseY + flr * 3.5, cz, width + bandExt, 0.14, depth + bandExt, {
            color: ribColor,
            top: bandExt > 1,
            bottom: bandExt > 1
          });
        }
      } else {
        const xAxisAligned = variant !== 1;
        const axisLen = xAxisAligned ? width : depth;
        [-1, 1].forEach((side) => {
          const placeBand = (along, outset, elev, bw, bh, bd, tint) => {
            metalBatch.box(
              cx + (xAxisAligned ? along : side * (width * 0.5 + outset)),
              elev,
              cz + (xAxisAligned ? side * (depth * 0.5 + outset) : along),
              xAxisAligned ? bw : bd,
              bh,
              xAxisAligned ? bd : bw,
              { color: tint }
            );
          };
          const bayPos = (axisLen * 0.5 - 5.3) * side;
          for (let flr = 0; flr < storyCount; flr++) {
            const slabY = baseY + flr * 3.5;
            placeBand(bayPos, 0.54, slabY, 9.85, 0.17, 1.23, frostSilver);
            placeBand(bayPos, 1.12, slabY + 0.24, 9.78, 0.8, 0.07, slateInk);
            placeBand(bayPos, 1.12, slabY + 1.06, 9.83, 0.045, 0.083, weatheredBronze);
          }
          for (const railOff of [-4.86, 0, 4.86]) {
            placeBand(bayPos + railOff, 1.12, baseY, 0.12, height, 0.13, frostSilver);
          }
          placeBand(-bayPos, 0.09, baseY, 0.17, height, 0.24, weatheredBronze);
        });
      }

      metalBatch.box(cx, baseY + height + 0.42, cz, width + 0.48, 0.24, depth + 0.48, { color: slateInk, top: false });
    },

    // Ground-level commercial awning, snow cap, and perimeter support colonnade.
    podium(cx, cz, width, depth, height, batch) {
      const steelBatch = batch('hardware');
      const ironTint = U.C(0x36434a);
      const stoneTint = U.C(0xb4b3a5);
      const isHighLobby = height > 5;
      const canopyPalette = [0x2d3f50, 0x475569, 0x334155, 0x3b4d61];
      const canopyTint = U.C(canopyPalette[Math.floor(Math.abs(cx * 0.31 + cz)) % 4]);
      const overhang = isHighLobby ? 1.64 : 0.92;

      batch('trim').box(cx, height - 0.58, cz, width + 2 * overhang, 0.21, depth + 2 * overhang, { color: canopyTint, bottom: true });
      batch('roof').box(cx, height - 0.36, cz, width + 2 * overhang + 0.06, 0.14, depth + 2 * overhang + 0.06, { color: U.C(0xedf6fc) });

      const colTint = isHighLobby ? stoneTint : ironTint;
      [-1, 1].forEach((side) => {
        for (let stepX = 0; stepX <= width; stepX += 7) {
          steelBatch.box(cx + side * (stepX - width * 0.5), 0.2, cz + side * (depth * 0.5 + overhang * 0.76), 0.24, height - 0.76, 0.25, { color: colTint });
        }
        for (let stepZ = 0; stepZ < depth; stepZ += 7) {
          steelBatch.box(cx + side * (width * 0.5 + overhang * 0.76), 0.2, cz + side * (stepZ - depth * 0.5), 0.25, height - 0.76, 0.24, { color: colTint });
        }
      });
    },

    // Register Frost Harbor stucco, hardware, and parallax-window materials.
    materials(materialMap) {
      const stuccoCanvas = bakeStuccoTexture();
      const makeStd = (opts) => new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });

      materialMap.plaster = makeStd({
        map: stuccoCanvas ? Tex.make(stuccoCanvas) : null,
        roughness: 0.89,
        normalMap: stuccoCanvas ? Tex.normalFrom(stuccoCanvas, 0.68) : null
      });
      materialMap.hardware = makeStd({ roughness: 0.44, metalness: 0.34 });
      materialMap.ribbon = new THREE.MeshStandardMaterial({ color: U.C(0x334155), roughness: 0.85 });
      materialMap.lobby = makeStd({ roughness: 0.18, metalness: 0.36, envMapIntensity: 1.2 });

      const glowUniform = (this.night = { value: 0 });
      attachInteriorParallax(materialMap.lobby, glowUniform);
      this.cafes = [];
      this.blades = [];
    }
  };
})();
