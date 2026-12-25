import { Vector3, Matrix4 } from 'three';

// Orthographic viewport for browsers without WebGL 2. Keep the same geometry,
// skinned vertex positions, texture and camera as the editor's picking code.
export function softwareViewport(texture) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const mvp = new Matrix4();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const normal = new Vector3(), edge = new Vector3();
  const sun = new Vector3(-3, 5, 5).normalize(), rim = new Vector3(3, 2, -5).normalize();
  let frame, depth, texels, version = -1, w, h, scale;

  function resize(width, height) {
    scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1400000 / (width * height)));
    w = canvas.width = Math.max(1, Math.round(width * scale));
    h = canvas.height = Math.max(1, Math.round(height * scale));
    frame = ctx.createImageData(w, h);
    depth = new Float32Array(w * h);
  }
  function project(v) {
    v.applyMatrix4(mvp);
    v.x = (1 + v.x) * w / 2 - 0.5;
    v.y = (1 - v.y) * h / 2 - 0.5;
  }
  function render(mesh, camera, wire, points, highlight) {
    if (!mesh || !frame) return;
    camera.updateMatrixWorld();
    mesh.updateMatrixWorld(true);
    mvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    const image = texture.image, n = image.width;
    if (texture.version !== version) {
      texels = image.getContext('2d').getImageData(0, 0, n, n).data;
      version = texture.version;
    }
    const pixels = frame.data;
    pixels.fill(0);
    depth.fill(Infinity);
    const { position, uv } = mesh.geometry.attributes;
    const dots = [];
    for (let i = 0; i < position.count; i += 3) {
      mesh.getVertexPosition(i, a);
      mesh.getVertexPosition(i + 1, b);
      mesh.getVertexPosition(i + 2, c);
      normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
      project(a);
      project(b);
      project(c);
      const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
      const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
      const x1 = Math.min(w - 1, Math.floor(Math.max(a.x, b.x, c.x)));
      const y1 = Math.min(h - 1, Math.floor(Math.max(a.y, b.y, c.y)));
      if (x0 > x1 || y0 > y1) continue;
      const dx = b.x - a.x, dy = b.y - a.y, ex = c.x - a.x, ey = c.y - a.y;
      const det = dx * ey - ex * dy;
      if (Math.abs(det) < 1e-8) continue;
      if (det > 0) normal.negate();
      const key = Math.max(0, normal.dot(sun)), back = Math.max(0, normal.dot(rim));
      const light = 0.74 + 0.06 * normal.y + 0.34 * key + 0.32 * back;
      const j = i * 2, t = uv.array;
      const fa = wire ? Math.hypot(dx - ex, dy - ey) * 0.56 * scale / Math.abs(det) : 0;
      const fb = wire ? Math.hypot(ex, ey) * 0.56 * scale / Math.abs(det) : 0;
      const fc = wire ? Math.hypot(dx, dy) * 0.56 * scale / Math.abs(det) : 0;
      if (points) dots.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((x - a.x) * ey - (y - a.y) * ex) / det;
          const v = ((y - a.y) * dx - (x - a.x) * dy) / det;
          const s = 1 - u - v;
          if (s < -1e-7 || u < -1e-7 || v < -1e-7) continue;
          const z = s * a.z + u * b.z + v * c.z, k = y * w + x;
          if (z >= depth[k]) continue;
          const tx = Math.min(n - 1, Math.max(0, Math.floor(n * (s*t[j] + u*t[j+2] + v*t[j+4]))));
          const ty = Math.min(n - 1, Math.max(0, Math.floor(n * (s*t[j+1] + u*t[j+3] + v*t[j+5]))));
          const p = 4 * (ty * n + tx);
          if (texels[p + 3] < 125) continue;
          depth[k] = z;
          const line = wire && (s < fa || u < fb || v < fc);
          const f = line ? 0.62 : 1;
          pixels[4*k] = texels[p] * light * f + (line ? 18 : 0);
          pixels[4*k+1] = texels[p+1] * (light - back * 0.08) * f + (line ? 13 : 0);
          pixels[4*k+2] = texels[p+2] * (light + 0.035 - key * 0.06 - back * 0.14) * f + (line ? 27 : 0);
          pixels[4*k+3] = 255;
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
    ctx.fillStyle = '#5332cb';
    for (let i = 0; i < dots.length; i += 3) {
      const x = Math.round(dots[i]), y = Math.round(dots[i + 1]);
      if (x >= 0 && y >= 0 && x < w && y < h && dots[i+2] <= depth[y*w+x] + 0.0002)
        ctx.fillRect(x - 2 * scale, y - 2 * scale, 4 * scale, 4 * scale);
    }
    if (highlight.visible) {
      a.copy(highlight.position);
      project(a);
      ctx.fillStyle = '#ff417a';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 6 * scale, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  return { canvas, resize, render };
}
