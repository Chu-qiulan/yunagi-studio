// Optional local bridge. Do not bundle third-party avatars or the old app.
// node tools/legacy.mjs path/to/paint-editor.html output-directory [look.json ...]
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const [path, out, ...files] = process.argv.slice(2);
if (!path || !out)
  throw Error('Expected path to the original v2 paint-editor.html and output directory');
let html = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
if (
  createHash('sha256').update(html).digest('hex') !==
  '6247b420e87585db38efa331b783d64e9ba48f91ed91622e1ab9de36f0ed68f4'
)
  throw Error('Unrecognized source. Use the unmodified v2 paint editor (1c61c73).');
const re = /const savedLooks=(\[.+\]);/;
const looks = JSON.parse(html.match(re)[1]),
  custom = new Set();
for (const file of files) {
  const look = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const i = look.format === 'yunagi-203-v1' ? 5 : Number(/^five-v2-([0-5])$/.exec(look.format)?.[1]);
  if (!looks[i] || !look.values || custom.has(i)) throw Error('Unsupported or duplicate look: ' + file);
  look.values.stature ??= looks[i].values.stature;
  looks[i] = look;
  custom.add(i);
}
html = html.replace(
  re,
  () => 'const savedLooks=' + JSON.stringify(looks).replaceAll('<', '\\u003c') + ';',
);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.warn(err.message));
  await page.route('**/*', (r) =>
    r.request().url() === 'http://localhost/legacy'
      ? r.fulfill({ body: html, contentType: 'text/html' })
      : r.abort(),
  );
  await page.goto('http://localhost/legacy');
  await page.waitForFunction(() => document.querySelector('#saveLayer')?.onclick != null);
  for (const i of custom.size ? custom : looks.keys()) {
    await page.selectOption('#paintGuest', String(i));
    await page.waitForFunction(
      (i) => guest.I === i && !document.getElementById('paintGuest').disabled,
      i,
    );
    const obj = await page.evaluate((i) => {
      const root = guest.resident.root,
        s = detailPaint.sheets.get(i),
        xyz = [],
        uv = [],
        parts = [];
      root.updateMatrixWorld(true);
      const c = document.createElement('canvas');
      c.width = c.height = 2048;
      const ctx = c.getContext('2d'),
        img = ctx.createImageData(2048, 2048),
        d = img.data;
      const cache = new Map(),
        bounds = new THREE.Box3(),
        v = new THREE.Vector3();
      for (const f of s.faces) {
        let visible = true;
        for (let o = f.o; o; o = o.parent) if (!o.visible) visible = false;
        if (!visible) continue;
        const a = f.o.geometry.attributes,
          tex = f.o.material.uniforms.tex.value,
          pic = tex.image;
        if (!cache.has(pic))
          cache.set(pic, pic.getContext('2d').getImageData(0, 0, pic.width, pic.height).data);
        const pixels = cache.get(pic),
          points = [];
        for (let k = f.k; k < f.k + 3; k++) {
          v.fromBufferAttribute(a.position, k).applyMatrix4(f.o.matrixWorld);
          bounds.expandByPoint(v);
          xyz.push(...v.toArray());
          uv.push(a.detailUV.getX(k), a.detailUV.getY(k));
          points.push([a.uv.getX(k), a.uv.getY(k), a.ink.getX(k), a.ink.getY(k), a.ink.getZ(k)]);
        }
        parts.push(f.part);
        for (let y = 0; y < f.side; y++)
          for (let x = 0; x < f.side; x++) {
            const b = x / (f.side - 1),
              e = y / (f.side - 1),
              idx = ((y + f.y) * 2048 + x + f.x) * 4;
            const at = (k) => points[0][k] * (1 - b - e) + points[1][k] * b + points[2][k] * e;
            const rep = (n, w) => Math.floor((n - Math.floor(n)) * w);
            const p =
              4 * (rep(at(0), pic.width) + pic.width * rep(tex.flipY ? 1 - at(1) : at(1), pic.height));
            for (let k = 0; k < 3; k++) d[idx + k] = at(2 + k) * pixels[p + k];
            d[idx + 3] = 255;
          }
      }
      const center = root.getWorldPosition(v);
      for (let k = 0; k < xyz.length; k += 3) {
        xyz[k] -= center.x;
        xyz[k + 1] -= bounds.min.y;
        xyz[k + 2] -= center.z;
      }
      if (!xyz.length) throw Error('Empty character');
      ctx.putImageData(img, 0, 0);
      return {
        format: 'yunagi-1',
        name: cast[i],
        source: { xyz, uv, parts, base: c.toDataURL(), legacy: i },
        paint: detailPaint.data[i] || null,
      };
    }, i);
    if (custom.has(i)) obj.paint = null; // explicit layer import for modified topology
    writeFileSync(join(out, 'legacy-' + i + '.yunagi'), JSON.stringify(obj), { flag: 'wx' });
    console.log(i, obj.source.parts.length, 'triangles', !!obj.paint);
  }
} finally {
  await browser.close();
}
