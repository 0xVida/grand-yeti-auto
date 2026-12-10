// Grand yeti auto - mixamo animation retargeter
// Zero-dependency GLB animation parser & Mixamo-to-Yeti 18-bone retargeter for Three.js r128.
//
// How to use:
// 1. Download any animation from mixamo.com (Format: FBX or GLB; if FBX, convert to .glb in Blender
//    or any free FBX->GLB converter with "Without Skin" or "With Skin").
// 2. Drop the .glb into `assets/anims/` (e.g. `walk.glb`, `run.glb`, `jab.glb`, `dance.glb`)
//    and add it to `assets/anims/clips.json` - OR simply drag-and-drop any Mixamo .glb
//    directly onto the game window to preview it live on your Yeti!

const MixamoAnim = {
  clips: {},        // slotName -> THREE.AnimationClip (retargeted to Yeti bone names)
  overrideClip: null, // live drag-and-drop test clip name
  loaded: false,

  // Map Mixamo (and standard humanoid) bone names -> Yeti 18-bone skeleton names
  BONE_MAP: {
    hips: 'hips',
    spine: 'spine',
    spine1: 'chest',
    spine2: 'chest',
    chest: 'chest',
    upperchest: 'chest',
    neck: 'neck',
    head: 'head',
    leftarm: 'shoulderL',
    leftupperarm: 'shoulderL',
    leftforearm: 'elbowL',
    leftlowerarm: 'elbowL',
    lefthand: 'wristL',
    rightarm: 'shoulderR',
    rightupperarm: 'shoulderR',
    rightforearm: 'elbowR',
    rightlowerarm: 'elbowR',
    righthand: 'wristR',
    leftupleg: 'hipL',
    leftthigh: 'hipL',
    leftleg: 'kneeL',
    leftshin: 'kneeL',
    leftfoot: 'ankleL',
    rightupleg: 'hipR',
    rightthigh: 'hipR',
    rightleg: 'kneeR',
    rightshin: 'kneeR',
    rightfoot: 'ankleR',
  },

  // Mixamo animations are authored in T-Pose (arms horizontal along +-X);
  // our Yeti bind pose is relaxed A-Pose (arms hanging down along -Y, ~76 deg down from horizontal).
  // Rotating shoulderL by +1.34 rad Z (and shoulderR by -1.34 rad Z) aligns Yeti's bind arms to Mixamo's T-Pose!
  TPOSE_TO_YETI_Q: (() => {
    const qL = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 1.34);
    const qR = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.34);
    return { shoulderL: qL, shoulderR: qR };
  })(),

  normalizeBoneName(raw) {
    if (!raw) return null;
    // Strip Mixamo prefixes like "mixamorig:", "mixamorig1:", "mixamorig", "Armature|"
    const clean = raw
      .replace(/^.*[:|]/, '')
      .replace(/^mixamorig\d*/i, '')
      .replace(/[_\-\s]/g, '')
      .toLowerCase();
    return this.BONE_MAP[clean] || null;
  },

  // Pure-JS GLB (glTF 2.0 binary) animation extractor - zero external loader dependencies!
  parseGLB(arrayBuffer, slotName = 'custom') {
    const view = new DataView(arrayBuffer);
    if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546C67) {
      throw new Error('Not a valid .glb (glTF 2.0 binary) file');
    }
    let offset = 12;
    let json = null;
    let bin = null;
    while (offset + 8 <= view.byteLength) {
      const len = view.getUint32(offset, true);
      const type = view.getUint32(offset + 4, true);
      offset += 8;
      if (type === 0x4E4F534A) { // JSON
        json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, offset, len)));
      } else if (type === 0x004E4942) { // BIN
        bin = new Uint8Array(arrayBuffer, offset, len);
      }
      offset += len;
    }
    if (!json || !bin || !json.animations || !json.animations.length) {
      throw new Error('GLB contains no animations');
    }

    const NUM_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const readAccessor = (accIdx) => {
      const acc = json.accessors[accIdx];
      const bv = json.bufferViews[acc.bufferView];
      const byteOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const comps = NUM_COMPS[acc.type] || 1;
      const count = acc.count * comps;
      const stride = bv.byteStride || 0;
      const out = new Float32Array(count);
      const dv = new DataView(bin.buffer, bin.byteOffset + byteOff);
      const compBytes = acc.componentType === 5126 ? 4 : (acc.componentType === 5123 || acc.componentType === 5122 ? 2 : 1);
      const step = stride || (comps * compBytes);
      for (let i = 0; i < acc.count; i++) {
        for (let c = 0; c < comps; c++) {
          const p = i * step + c * compBytes;
          let val = 0;
          if (acc.componentType === 5126) val = dv.getFloat32(p, true);
          else if (acc.componentType === 5122) val = dv.getInt16(p, true) / (acc.normalized ? 32767 : 1);
          else if (acc.componentType === 5123) val = dv.getUint16(p, true) / (acc.normalized ? 65535 : 1);
          else if (acc.componentType === 5120) val = dv.getInt8(p, true) / (acc.normalized ? 127 : 1);
          else if (acc.componentType === 5121) val = dv.getUint8(p, true) / (acc.normalized ? 255 : 1);
          out[i * comps + c] = val;
        }
      }
      return out;
    };

    const anim = json.animations[0];
    const nodes = json.nodes || [];

    // Compute each Mixamo node's local & world bind-rest quaternion from the glTF hierarchy!
    const localRest = nodes.map((n) => {
      const r = n.rotation;
      return r ? new THREE.Quaternion(r[0], r[1], r[2], r[3]).normalize() : new THREE.Quaternion();
    });
    const parentOf = new Array(nodes.length).fill(-1);
    nodes.forEach((n, idx) => {
      if (n.children) n.children.forEach((c) => { parentOf[c] = idx; });
    });
    const worldRest = new Array(nodes.length);
    const getWorldRest = (idx) => {
      if (worldRest[idx]) return worldRest[idx];
      const p = parentOf[idx];
      if (p < 0) worldRest[idx] = localRest[idx].clone();
      else worldRest[idx] = getWorldRest(p).clone().multiply(localRest[idx]);
      return worldRest[idx];
    };
    for (let i = 0; i < nodes.length; i++) getWorldRest(i);

    const seenBones = new Set();
    const tracks = [];
    const tmpQ = new THREE.Quaternion();
    const invLocal = new THREE.Quaternion();
    const invWorld = new THREE.Quaternion();
    const deltaWorld = new THREE.Quaternion();

    for (const ch of anim.channels) {
      const target = ch.target;
      if (!target || target.node === undefined) continue;
      const nodeIdx = target.node;
      const node = nodes[nodeIdx];
      const yetiBone = this.normalizeBoneName(node && node.name);
      if (!yetiBone) continue;

      const sampler = anim.samplers[ch.sampler];
      const times = readAccessor(sampler.input);
      const values = readAccessor(sampler.output);

      if (target.path === 'rotation') {
        const key = yetiBone + '.quaternion';
        if (seenBones.has(key)) continue;
        seenBones.add(key);

        // Exact world-space delta-quaternion retargeting:
        // Q_delta_local = Q_rest_local^-1 * Q_anim
        // Q_delta_world = W_rest * Q_delta_local * W_rest^-1
        // For shoulderL/R, compose with T-Pose -> Yeti A-Pose bind offset!
        const wRest = worldRest[nodeIdx];
        invLocal.copy(localRest[nodeIdx]).invert();
        invWorld.copy(wRest).invert();
        const tposeOff = this.TPOSE_TO_YETI_Q[yetiBone];

        const retargeted = new Float32Array(values.length);
        for (let i = 0; i < values.length; i += 4) {
          tmpQ.set(values[i], values[i + 1], values[i + 2], values[i + 3]).normalize();
          deltaWorld.copy(wRest).multiply(invLocal).multiply(tmpQ).multiply(invWorld);
          if (tposeOff) deltaWorld.multiply(tposeOff);
          retargeted[i] = deltaWorld.x;
          retargeted[i + 1] = deltaWorld.y;
          retargeted[i + 2] = deltaWorld.z;
          retargeted[i + 3] = deltaWorld.w;
        }
        tracks.push(new THREE.QuaternionKeyframeTrack(key, times, retargeted));
      } else if (target.path === 'translation' && yetiBone === 'hips') {
        // Keep only vertical hip bounce (in-place locomotion) scaled to Yeti hip height (~0.87m)
        const key = 'hips.position';
        if (seenBones.has(key)) continue;
        seenBones.add(key);
        const y0 = values[1] || 0.87;
        const scale = Math.abs(y0) > 5 ? 0.01 : 1.0; // auto-handle Mixamo cm vs meters
        const baseY = y0 * scale;
        const retargeted = new Float32Array(values.length);
        for (let i = 0; i < values.length; i += 3) {
          retargeted[i] = 0;
          retargeted[i + 1] = 0.87 + (values[i + 1] * scale - baseY) * 0.85;
          retargeted[i + 2] = 0;
        }
        tracks.push(new THREE.VectorKeyframeTrack(key, times, retargeted));
      }
    }

    if (!tracks.length) throw new Error('No Mixamo/humanoid bone tracks found in GLB');
    const clip = new THREE.AnimationClip(slotName, -1, tracks);
    this.clips[slotName] = clip;
    return clip;
  },

  async loadURL(slotName, url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    const buf = await res.arrayBuffer();
    return this.parseGLB(buf, slotName);
  },

  async init() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const res = await fetch('assets/anims/clips.json');
      if (res.ok) {
        const manifest = await res.json();
        const jobs = [];
        for (const [slot, file] of Object.entries(manifest)) {
          if (file && typeof file === 'string') {
            jobs.push(this.loadURL(slot, `assets/anims/${file}`).catch(() => {}));
          }
        }
        await Promise.all(jobs);
      }
    } catch (_) {
      // No manifest or optional clips yet - seamless procedural fallback
    }
    this.enableDragDrop();
  },

  // Lightweight zero-dependency static GLB mesh loader (for CC0 Quaternius 3D weapons & props!)
  async loadMeshGLB(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    const arrayBuffer = await res.arrayBuffer();
    const view = new DataView(arrayBuffer);
    if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546C67) throw new Error('Invalid GLB');
    let offset = 12, json = null, bin = null;
    while (offset + 8 <= view.byteLength) {
      const len = view.getUint32(offset, true), type = view.getUint32(offset + 4, true);
      offset += 8;
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(arrayBuffer, offset, len)));
      else if (type === 0x004E4942) bin = new Uint8Array(arrayBuffer, offset, len);
      offset += len;
    }
    const NUM_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const readAcc = (idx) => {
      const acc = json.accessors[idx], bv = json.bufferViews[acc.bufferView];
      const byteOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const comps = NUM_COMPS[acc.type] || 1;
      const dv = new DataView(bin.buffer, bin.byteOffset + byteOff);
      const compBytes = acc.componentType === 5126 ? 4 : (acc.componentType === 5125 ? 4 : (acc.componentType === 5123 || acc.componentType === 5122 ? 2 : 1));
      const step = bv.byteStride || (comps * compBytes);
      const out = (acc.componentType === 5125 || acc.componentType === 5123) ? new Uint32Array(acc.count * comps) : new Float32Array(acc.count * comps);
      for (let i = 0; i < acc.count; i++) {
        for (let c = 0; c < comps; c++) {
          const p = i * step + c * compBytes;
          if (acc.componentType === 5126) out[i * comps + c] = dv.getFloat32(p, true);
          else if (acc.componentType === 5125) out[i * comps + c] = dv.getUint32(p, true);
          else if (acc.componentType === 5123) out[i * comps + c] = dv.getUint16(p, true);
          else if (acc.componentType === 5122) out[i * comps + c] = dv.getInt16(p, true);
          else out[i * comps + c] = dv.getUint8(p, true);
        }
      }
      return out;
    };
    const root = new THREE.Group();
    const mats = (json.materials || []).map((m) => {
      const pbr = m.pbrMetallicRoughness || {};
      const bc = pbr.baseColorFactor || [0.22, 0.25, 0.30, 1];
      // Lift ultra-dark Quaternius linear base colors so gun steel/wood stays crisp & readable
      const r = Math.min(1, bc[0] * 2.6 + 0.08);
      const g = Math.min(1, bc[1] * 2.6 + 0.08);
      const b = Math.min(1, bc[2] * 2.6 + 0.09);
      const name = (m.name || '').toLowerCase();
      const isWood = name.includes('wood') || (r > g * 1.25 && r > b * 1.5);
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(r, g, b),
        metalness: isWood ? 0.08 : (pbr.metallicFactor !== undefined ? Math.min(0.65, pbr.metallicFactor) : 0.48),
        roughness: isWood ? 0.68 : (pbr.roughnessFactor !== undefined ? Math.max(0.28, pbr.roughnessFactor) : 0.36),
      });
    });
    const fallbackMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.48, roughness: 0.34 });
    const buildNode = (nodeIdx) => {
      const n = json.nodes[nodeIdx];
      const nodeGrp = new THREE.Group();
      if (n.translation) nodeGrp.position.fromArray(n.translation);
      if (n.rotation) nodeGrp.quaternion.fromArray(n.rotation);
      if (n.scale) nodeGrp.scale.fromArray(n.scale);
      if (n.mesh !== undefined) {
        for (const prim of json.meshes[n.mesh].primitives) {
          if (prim.attributes.POSITION === undefined) continue;
          const bufGeo = new THREE.BufferGeometry();
          bufGeo.setAttribute('position', new THREE.BufferAttribute(readAcc(prim.attributes.POSITION), 3));
          if (prim.attributes.NORMAL !== undefined) bufGeo.setAttribute('normal', new THREE.BufferAttribute(readAcc(prim.attributes.NORMAL), 3));
          else bufGeo.computeVertexNormals();
          if (prim.indices !== undefined) bufGeo.setIndex(new THREE.BufferAttribute(readAcc(prim.indices), 1));
          const mesh = new THREE.Mesh(bufGeo, (prim.material !== undefined && mats[prim.material]) || fallbackMat);
          mesh.castShadow = true;
          nodeGrp.add(mesh);
        }
      }
      if (n.children) n.children.forEach((c) => nodeGrp.add(buildNode(c)));
      return nodeGrp;
    };
    const sc = (json.scenes && json.scenes[json.scene || 0]) || { nodes: [0] };
    (sc.nodes || []).forEach((ni) => root.add(buildNode(ni)));
    return root;
  },

  // Drag & drop any Mixamo .glb directly onto the browser window to test it live on your Yeti!
  enableDragDrop() {
    if (typeof window === 'undefined') return;
    window.addEventListener('dragover', (e) => { e.preventDefault(); });
    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.name.toLowerCase().endsWith('.glb')) return;
      try {
        const buf = await file.arrayBuffer();
        const name = file.name.replace(/\.glb$/i, '');
        this.parseGLB(buf, name);
        this.overrideClip = name;
        if (window.Game && Game.hud) Game.hud.notify(`Mixamo loaded: ${name} (Press X to clear)`);
      } catch (err) {
        if (window.Game && Game.hud) Game.hud.notify(`Mixamo error: ${err.message}`);
      }
    });
    window.addEventListener('keydown', (evt) => {
      if ((evt.key === 'x' || evt.key === 'X') && this.overrideClip) {
        this.overrideClip = null;
        if (window.Game && Game.hud) Game.hud.notify('Mixamo preview cleared');
      }
    });
  },
};
