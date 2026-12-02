// Frost city geometry batching
// Static mesh batching and multi-geometry combiner to minimize WebGL draw calls.

// Two faces in exactly the same place blink when the camera moves. Every box therefore grows by its own hair,
// at most 8 mm, so that no two boxes share a face.
const hair = (() => { let n = 0; return () => 0.0006 + ((++n * 0.6180339) % 1) * 0.0078; })();

function mergeGeometries(entries) {
  const positions = [];
  const normals = [];
  const texCoords = [];
  const vertexColors = [];

  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  for (let e = 0; e < entries.length; e++) {
    const entry = entries[e];
    let srcGeo = entry.geo || entry;
    const xform = entry.matrix;
    const tint = entry.color;

    if (srcGeo.index) {
      srcGeo = srcGeo.toNonIndexed();
    }

    const posAttr = srcGeo.attributes.position;
    const normAttr = srcGeo.attributes.normal;
    const uvAttr = srcGeo.attributes.uv;

    if (xform) {
      normalMat.getNormalMatrix(xform);
    }

    for (let idx = 0; idx < posAttr.count; idx++) {
      tmpPos.fromBufferAttribute(posAttr, idx);
      if (xform) tmpPos.applyMatrix4(xform);
      positions.push(tmpPos.x, tmpPos.y, tmpPos.z);

      if (normAttr) {
        tmpNorm.fromBufferAttribute(normAttr, idx);
        if (xform) tmpNorm.applyMatrix3(normalMat).normalize();
        normals.push(tmpNorm.x, tmpNorm.y, tmpNorm.z);
      } else {
        normals.push(0, 1, 0);
      }

      if (uvAttr) {
        texCoords.push(uvAttr.getX(idx), uvAttr.getY(idx));
      } else {
        texCoords.push(0, 0);
      }

      if (tint) {
        vertexColors.push(tint.r, tint.g, tint.b);
      } else {
        vertexColors.push(1, 1, 1);
      }
    }
  }

  const combined = new THREE.BufferGeometry();
  combined.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  combined.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  combined.setAttribute('uv', new THREE.Float32BufferAttribute(texCoords, 2));
  combined.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
  combined.computeBoundingSphere();
  return combined;
}

// Accumulates world-space quads, triangles, and boxes into one indexed BufferGeometry.
class GeoBatch {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  build() {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));

    const indexBuffer = this.count > 65535
      ? new THREE.Uint32BufferAttribute(this.idx, 1)
      : new THREE.Uint16BufferAttribute(this.idx, 1);
    geom.setIndex(indexBuffer);
    geom.computeBoundingSphere();
    return geom;
  }

  flat(centerX, elevY, centerZ, width, depth, cfg = {}) {
    const tileScale = cfg.uv || 1;
    const minX = centerX - width * 0.5;
    const maxZ = centerZ + depth * 0.5;

    if (cfg.alongX) {
      this.quad(
        [minX, elevY, maxZ],
        [width, 0, 0],
        [0, 0, -depth],
        [0, 1, 0],
        [0, 0],
        width / tileScale,
        depth / tileScale,
        cfg.color
      );
    } else {
      this.quad(
        [minX + width, elevY, maxZ],
        [0, 0, -depth],
        [-width, 0, 0],
        [0, 1, 0],
        [0, 0],
        depth / tileScale,
        width / tileScale,
        cfg.color
      );
    }
  }

  box(centerX, baseY, centerZ, width, height, depth, cfg = {}) {
    const more = hair();
    width += more * 2; depth += more * 2; height += more;
    const tileU = cfg.uv || 1;
    const tileV = cfg.uvy || tileU;
    const minX = centerX - width * 0.5;
    const maxX = centerX + width * 0.5;
    const minZ = centerZ - depth * 0.5;
    const maxZ = centerZ + depth * 0.5;
    const topY = baseY + height;

    const tint = cfg.color;
    const offU = cfg.uOffset || 0;
    const offV = cfg.vOffset || 0;
    const baseV = offV + baseY / tileV;

    if (cfg.sides !== false) {
      // +Z front, -Z back, +X east, -X west
      this.quad([minX, baseY, maxZ], [width, 0, 0], [0, height, 0], [0, 0, 1], [offU, baseV], width / tileU, height / tileV, tint);
      this.quad([maxX, baseY, minZ], [-width, 0, 0], [0, height, 0], [0, 0, -1], [offU, baseV], width / tileU, height / tileV, tint);
      this.quad([maxX, baseY, maxZ], [0, 0, -depth], [0, height, 0], [1, 0, 0], [offU, baseV], depth / tileU, height / tileV, tint);
      this.quad([minX, baseY, minZ], [0, 0, depth], [0, height, 0], [-1, 0, 0], [offU, baseV], depth / tileU, height / tileV, tint);
    }

    if (cfg.top !== false) {
      this.quad(
        [minX, topY, maxZ],
        [width, 0, 0],
        [0, 0, -depth],
        [0, 1, 0],
        [minX / tileU, maxZ / tileU],
        width / tileU,
        depth / tileU,
        cfg.topColor || tint
      );
    }

    if (cfg.bottom) {
      this.quad([minX, baseY, minZ], [width, 0, 0], [0, 0, depth], [0, -1, 0], [0, 0], width / tileU, depth / tileU, tint);
    }
  }

  tri(v0, v1, v2, normal, tint) {
    const baseIdx = this.count;
    const verts = [v0, v1, v2];
    const uvs = [[0, 0], [1, 0], [0.5, 1]];

    for (let k = 0; k < 3; k++) {
      this.pos.push(verts[k][0], verts[k][1], verts[k][2]);
      this.nor.push(normal[0], normal[1], normal[2]);
      this.uv.push(uvs[k][0], uvs[k][1]);
      if (tint) this.col.push(tint.r, tint.g, tint.b);
      else this.col.push(1, 1, 1);
    }

    this.idx.push(baseIdx, baseIdx + 1, baseIdx + 2);
  }

  quad(origin, uEdge, vEdge, normal, uvOrigin, uvSpanU, uvSpanV, tint) {
    const baseIdx = this.count;
    const ox = origin[0], oy = origin[1], oz = origin[2];
    const ux = uEdge[0], uy = uEdge[1], uz = uEdge[2];
    const vx = vEdge[0], vy = vEdge[1], vz = vEdge[2];

    const corners = [
      [ox, oy, oz],
      [ox + ux, oy + uy, oz + uz],
      [ox + ux + vx, oy + uy + vy, oz + uz + vz],
      [ox + vx, oy + vy, oz + vz]
    ];
    const u0 = uvOrigin[0];
    const v0 = uvOrigin[1];
    const coords = [
      [u0, v0],
      [u0 + uvSpanU, v0],
      [u0 + uvSpanU, v0 + uvSpanV],
      [u0, v0 + uvSpanV]
    ];

    for (let vi = 0; vi < 4; vi++) {
      this.pos.push(corners[vi][0], corners[vi][1], corners[vi][2]);
      this.nor.push(normal[0], normal[1], normal[2]);
      this.uv.push(coords[vi][0], coords[vi][1]);
      if (tint) this.col.push(tint.r, tint.g, tint.b);
      else this.col.push(1, 1, 1);
    }

    this.idx.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }
}
