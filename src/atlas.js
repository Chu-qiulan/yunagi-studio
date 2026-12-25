import * as T from 'three';
export const N = 2048,
  limit = 65536;
export function sheet() {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  return c;
}
export function image(url) {
  if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,')) throw Error('PNG');
  const img = new Image();
  img.src = url;
  return img.decode().then(() => {
    if (img.width !== N || img.height !== N) throw Error('2048 × 2048 PNG');
    return img;
  });
}
// A fixed cell per ORIGINAL triangle. Splits interpolate the existing UVs.
export function grid(count) {
  const side = Math.ceil(Math.sqrt(count)),
    w = Math.floor(N / side);
  return (i) => [(i % side) * w, Math.floor(i / side) * w, w];
}
export function nativeBase(data, base) {
  const ctx = base.getContext('2d'),
    cell = grid(data.colors.length);
  data.colors.forEach((hex, i) => {
    const [x, y, w] = cell(i);
    ctx.fillStyle = hex;
    ctx.fillRect(x, y, w, w);
  });
}
export function geometry(data, project) {
  const xyz = [],
    uv = [],
    joints = [],
    weights = [],
    keys = [],
    parts = [],
    origins = [],
    triangles = [];
  const ids = Object.fromEntries((data.bones || []).map(([name], i) => [name, i]));
  const cell = grid(data.xyz.length / 9),
    vertices = new Map(),
    weld = new Map();
  function node(i, part, point, t) {
    const identity = i >= 0 && data.reference ? data.reference.slice(i * 3, i * 3 + 3) : point;
    const key = i < 0 ? String(i) : part + '|' + identity.map((n) => Math.round(n * 1e6)).join(',');
    if (!weld.has(key)) weld.set(key, i);
    const id = weld.get(key);
    if (!vertices.has(id)) {
      const delta = project.edits[id] || [0, 0, 0];
      vertices.set(
        id,
        point.map((n, k) => n + delta[k]),
      );
    }
    return [id, vertices.get(id), t];
  }
  function face(nodes, i, part) {
    for (const [id, v, tex] of nodes) {
      keys.push(id);
      xyz.push(...v);
      uv.push(...tex);
      if (data.bones) {
        joints.push(ids[part] ?? ids.Head, 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
    }
    parts.push(part);
    origins.push(i);
    triangles.push(nodes);
  }
  for (let i = 0; i < data.xyz.length / 9; i++) {
    const part = data.parts[i],
      [x, y, w] = cell(i);
    const nodes = [0, 1, 2].map((k) => {
      const j = i * 3 + k;
      return node(
        j,
        part,
        data.xyz.slice(j * 3, j * 3 + 3),
        data.uv
          ? data.uv.slice(j * 2, j * 2 + 2)
          : [(x + 1.5 + (k === 1 ? w - 3 : 0)) / N, (y + 1.5 + (k === 2 ? w - 3 : 0)) / N],
      );
    });
    if (project.split[i]) {
      const avg = (n) => nodes[0][n].map((_, k) => nodes.reduce((s, v) => s + v[n][k] / 3, 0));
      const mid = node(-1 - i, part, avg(1), avg(2));
      for (let k = 0; k < 3; k++) face([nodes[k], nodes[(k + 1) % 3], mid], i, part);
    } else face(nodes, i, part);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (data.bones) {
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return { geo, keys, parts, origins, triangles, vertices };
}
// Brush samples in object space so a stroke spans UV seams, including edited faces.
export function dab(model, ctx, point, r, color, erase, mask) {
  const A = new T.Vector3(),
    B = A.clone(),
    C = A.clone(),
    closest = A.clone(),
    triangle = new T.Triangle(A, B, C);
  const rr = r * r;
  ctx.fillStyle = color;
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  for (let i = 0; i < model.triangles.length; i++) {
    if (mask && model.parts[i] !== mask) continue;
    const t = model.triangles[i];
    A.fromArray(t[0][1]);
    B.fromArray(t[1][1]);
    C.fromArray(t[2][1]);
    if (triangle.closestPointToPoint(point, closest).distanceToSquared(point) > rr) continue;
    const [[, , [u, v]], [, , [j, k]], [, , [l, m]]] = t;
    const det = (j - u) * (m - v) - (l - u) * (k - v);
    if (Math.abs(det) < 1e-12) continue;
    const left = Math.floor(N * Math.min(u, j, l)),
      right = Math.ceil(N * Math.max(u, j, l));
    const top = Math.floor(N * Math.min(v, k, m)),
      bottom = Math.ceil(N * Math.max(v, k, m));
    for (let y = top; y < bottom; y++) {
      let first = -1;
      for (let x = left; x <= right; x++) {
        const X = (x + 0.5) / N - u,
          Y = (y + 0.5) / N - v;
        const a = (X * (m - v) - Y * (l - u)) / det,
          b = (Y * (j - u) - X * (k - v)) / det,
          c = 1 - a - b;
        let ok = x < right && Math.min(a, b, c) > -0.00001;
        if (ok) {
          const dx = A.x * c + B.x * a + C.x * b - point.x,
            dy = A.y * c + B.y * a + C.y * b - point.y,
            dz = A.z * c + B.z * a + C.z * b - point.z;
          ok = dx * dx + dy * dy + dz * dz <= rr;
        }
        if (ok && first < 0) first = x;
        if (!ok && first >= 0) {
          ctx.fillRect(first, y, x - first, 1);
          first = -1;
        }
      }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
