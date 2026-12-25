import * as T from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { grid, limit, sheet, N } from './atlas.js';

// Flatten to editable triangles at the current pose, baking base color and UV samples.
export function flatten(root) {
  const xyz = [],
    parts = [],
    list = [],
    v = new T.Vector3(),
    box = new T.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const g = o.geometry,
      n = g.index?.count ?? g.attributes.position.count;
    const name = o.name || o.parent?.name || 'Mesh ' + (list.length + 1);
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    const groups = Array.isArray(o.material) ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const group of groups) {
      const mat = materials[group.materialIndex] || materials[0];
      if (!mat?.visible) continue;
      const start = xyz.length / 9;
      for (let k = group.start; k + 2 < Math.min(n, group.start + group.count); k += 3) {
        if (parts.length >= limit) throw Error('≤ 65,536 △');
        for (let m = k; m < k + 3; m++) {
          const i = g.index ? g.index.getX(m) : m;
          o.getVertexPosition(i, v);
          v.applyMatrix4(o.matrixWorld);
          box.expandByPoint(v);
          xyz.push(v.x, v.y, v.z);
        }
        parts.push(name.slice(0, 64));
      }
      list.push({ g, group, mat, start, end: parts.length });
    }
  });
  const center = box.getCenter(v),
    size = box.getSize(new T.Vector3()),
    scale = 1.84 / Math.max(size.x, size.y, size.z);
  if (!parts.length || !Number.isFinite(scale) || !xyz.every(Number.isFinite))
    throw Error('No triangle mesh');
  for (let i = 0; i < xyz.length; i += 3) {
    xyz[i] = (xyz[i] - center.x) * scale;
    xyz[i + 1] = (xyz[i + 1] - box.min.y) * scale;
    xyz[i + 2] = (xyz[i + 2] - center.z) * scale;
  }
  const base = sheet(),
    ctx = base.getContext('2d'),
    out = ctx.createImageData(N, N),
    bytes = out.data,
    cell = grid(parts.length);
  for (const { g, group, mat, start, end } of list) {
    let image = null;
    const tex = mat.map,
      attr = g.attributes;
    if (tex?.image && attr.uv) {
      const c = document.createElement('canvas');
      c.width = Math.min(4096, tex.image.width);
      c.height = Math.min(4096, tex.image.height);
      if (c.width && c.height) {
        const q = c.getContext('2d');
        q.drawImage(tex.image, 0, 0, c.width, c.height);
        image = q.getImageData(0, 0, c.width, c.height);
        tex.updateMatrix();
      }
    }
    const rgb = mat.color || new T.Color(1, 1, 1),
      color = new T.Color(),
      t = new T.Vector2();
    for (let i = start; i < end; i++) {
      const [x, y, w] = cell(i),
        corners = [0, 1, 2].map((k) => {
          let index = group.start + 3 * (i - start) + k;
          if (g.index) index = g.index.getX(index);
          color.copy(rgb);
          if (mat.vertexColors && attr.color)
            color.multiply(new T.Color().fromBufferAttribute(attr.color, index));
          if (image) t.fromBufferAttribute(attr.uv, index).applyMatrix3(tex.matrix);
          return [...color.convertLinearToSRGB().toArray(), t.x, t.y];
        });
      const [a, b, c] = corners;
      for (let j = 0; j < w; j++)
        for (let k = 0; k < w; k++) {
          let u = Math.max(0, (k - 1) / (w - 3)),
            v = Math.max(0, (j - 1) / (w - 3));
          const norm = Math.max(1, u + v);
          u /= norm;
          v /= norm;
          const at = (s) => a[s] * (1 - u - v) + u * b[s] + v * c[s];
          const idx = ((j + y) * N + k + x) * 4;
          let px = 0;
          if (image) {
            const coord = (z, max, wrap) =>
              Math.min(
                max - 1,
                Math.floor(max * (wrap === T.RepeatWrapping ? z - Math.floor(z) : Math.max(0, z))),
              );
            px =
              4 *
              (coord(at(3), image.width, tex.wrapS) +
                image.width * coord(tex.flipY ? 1 - at(4) : at(4), image.height, tex.wrapT));
          }
          for (let l = 0; l < 3; l++) bytes[idx + l] = at(l) * (image ? image.data[px + l] : 255);
          bytes[idx + 3] = (image ? image.data[px + 3] : 255) * mat.opacity;
        }
    }
  }
  ctx.putImageData(out, 0, 0);
  return { xyz, parts, base: base.toDataURL() };
}
export async function loadMesh(file, files) {
  const manager = new T.LoadingManager(),
    urls = [];
  const name = file.name.toLowerCase().split('.').pop();
  manager.setURLModifier((url) => {
    if (/^(data:|blob:)/.test(url)) return url;
    const item = files.find((f) => f.name === decodeURIComponent(url.split(/[\\/]/).pop()));
    if (!item) throw Error('Missing file · ' + url.split('/').pop());
    const temp = URL.createObjectURL(item);
    urls.push(temp);
    return temp;
  });
  let pending = null;
  manager.onStart = () => {
    pending = new Promise((resolve) => (manager.onLoad = resolve));
  };
  let root;
  try {
    const buf = await file.arrayBuffer();
    if (name === 'obj') root = new OBJLoader(manager).parse(new TextDecoder().decode(buf));
    else if (name === 'fbx') root = new FBXLoader(manager).parse(buf, '');
    else if (name === 'stl' || name === 'ply') {
      const geo = (name === 'stl' ? new STLLoader() : new PLYLoader()).parse(buf);
      root = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: !!geo.attributes.color }));
    } else root = (await new GLTFLoader(manager).parseAsync(buf, '')).scene;
    if (pending) await pending;
    return flatten(root);
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
