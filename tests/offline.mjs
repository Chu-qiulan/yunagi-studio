import { chromium } from 'playwright';
import validator from 'gltf-validator';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { character, defaults } from '../src/character.js';
import { geometry } from '../src/atlas.js';
const html = readFileSync('index.html', 'utf8');
for (const file of ['NOTICE.md', 'LICENSE', 'licenses/CC0-1.0.txt', 'licenses/three.txt', 'licenses/fflate.txt']) {
  assert.ok(html.includes(readFileSync(file, 'utf8').replaceAll('\r\n', '\n').trim()), file);
}
const glbJSON = (bytes) => JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
const project = { edits: {}, split: {} };
const a = geometry(character(defaults), project),
  b = geometry(character({ ...defaults, legs: 118, hairScale: 110 }), project);
assert.deepEqual(a.geo.attributes.uv.array, b.geo.attributes.uv.array);
const sub = geometry(character(defaults), { ...project, split: { 4: true } });
assert.deepEqual(a.geo.attributes.uv.array.slice(30), sub.geo.attributes.uv.array.slice(42));
mkdirSync('checks', { recursive: true });
const compat = process.argv.includes('--compat');
const browser = await chromium.launch({
  channel: 'chrome',
  args: [compat ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({
    locale: 'en',
    viewport: { width: 1200, height: 768 },
    offline: true,
  });
  const errors = [];
  p.setDefaultTimeout(8500);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on('console', (e) => {
    if (['error', 'warning'].includes(e.type())) console.log(e.type(), e.text().slice(0, 180));
  });
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const goto = () => p.goto(pathToFileURL(resolve('index.html')).href);
  const click = async (s) => p.click(s);
  const ink = () => p.locator('#preview').evaluate((c) => c.toDataURL());
  const get = async (selector) => {
    const wait = p.waitForEvent('download');
    await click(selector);
    const file = await wait;
    return readFileSync(await file.path());
  };
  const load = async (path) => {
    await p.setInputFiles('#file', path);
    await p.waitForFunction(() => !document.querySelector('#note').textContent.includes('Opening'));
  };
  const check = async (bytes) => {
    const report = await validator.validateBytes(new Uint8Array(bytes));
    console.log(
      'GLB',
      bytes.length,
      report.issues.numErrors,
      'errors',
      report.issues.numWarnings,
      'warnings',
    );
    if (report.issues.numErrors) console.log(report.issues.messages.slice(0, 4));
    assert.equal(report.issues.numErrors, 0);
  };
  // Both the old source bookmark and the normal offline entry must start the editor.
  const suffix = compat ? '?compat=1' : '';
  await p.goto(pathToFileURL(resolve('src/page.html')).href + suffix, { waitUntil: 'commit' });
  await p.waitForURL(pathToFileURL(resolve('index.html')).href + suffix);
  await p.waitForSelector('#mode0');
  if (compat) assert.equal(await p.getAttribute('#stage', 'data-renderer'), 'software');
  await click('#mode2');
  await p.waitForSelector('#preview');
  assert.equal(await p.textContent('#mode0'), 'Shape');
  assert.equal(await p.locator('#startup').count(), 0);
  await goto();
  await p.waitForSelector('#mode0');
  assert.equal(await p.locator('#startup').count(), 0);
  if (compat) {
    assert.equal(await p.getAttribute('#stage', 'data-renderer'), 'software');
    const visiblePixels = await p.locator('#stage canvas:last-of-type').evaluate((canvas) => {
      const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) count++;
      return count;
    });
    assert.ok(visiblePixels > 10000, 'Compatibility viewport must display the model');
  }
  await click('#lang');
  assert.equal(await p.textContent('#mode0'), '造型');
  await click('#help');
  assert.match(await p.textContent('#inside'), /MIT.*CC0 1\.0/);
  await click('#close');
  await click('#lang');
  await click('#help');
  assert.match(await p.textContent('#inside'), /MIT.*CC0 1\.0/);
  await click('#close');
  await p.fill('#n-waist', '118');
  await p.press('#n-waist', 'Tab');
  await click('#mode2');
  const empty = await ink();
  const box = await p.locator('#stage').boundingBox(),
    x = box.x + box.width * 0.47,
    y = box.y + box.height * 0.47;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 14, y, { steps: 3 });
  await p.mouse.up();
  await p.waitForFunction((str) => document.querySelector('#preview').toDataURL() !== str, empty);
  const painted = await ink();
  await click('#undo');
  await p.waitForFunction((str) => document.querySelector('#preview').toDataURL() === str, empty);
  await click('#redo');
  await p.waitForFunction((str) => document.querySelector('#preview').toDataURL() === str, painted);
  await click('#mode1');
  await p.mouse.click(x, y);
  await p.getByText('＋ Split face').click();
  await p.fill('#n-axis0', '8');
  await p.press('#n-axis0', 'Tab');
  const data = await get('#save'),
    json = JSON.parse(data);
  assert.equal(json.values.waist, 118);
  assert.equal(Object.keys(json.split).length, 1);
  assert.ok(Object.keys(json.edits).length);
  writeFileSync('checks/temp.yunagi', data);
  await click('#mode3');
  await p.getByText('Hello', { exact: true }).click();
  const glb = await get('#export');
  writeFileSync('checks/mikan.glb', glb);
  await check(glb);
  const doc = glbJSON(glb);
  const origin = doc.nodes.find((n) => n.mesh !== undefined).extras.yunagiBaseAsset;
  assert.equal(origin.license, 'CC0-1.0');
  assert.match(origin.scope, /Excludes user modifications/);
  assert.ok(!doc.asset.license);
  assert.equal(doc.animations.length, 2);
  assert.equal(doc.skins.length, 1);
  await click('#new');
  await load('checks/temp.yunagi');
  await p.waitForFunction(() => document.querySelector('#n-waist')?.value === '118');
  await click('#mode2');
  assert.equal(await ink(), painted);
  console.log('Shape / mirror brush / undo / split / save / reopen OK');
  await load('checks/mikan.glb');
  await p.waitForFunction(() => document.querySelector('#caption').textContent.includes('MESH'));
  await p.screenshot({ path: 'checks/roundtrip.png' });
  const imported = await get('#export');
  await check(imported);
  assert.doesNotMatch(JSON.stringify(glbJSON(imported)), /CC0|yunagiBaseAsset/);
  const raw = Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
  await load({ name: 'sample.obj', mimeType: 'text/plain', buffer: raw });
  await p.waitForFunction(() => document.querySelector('#caption').textContent.includes('sample'));
  const objExport = await get('#export');
  await check(objExport);
  assert.doesNotMatch(JSON.stringify(glbJSON(objExport)), /CC0|yunagiBaseAsset/);
  await load('examples/Maple.yunagi');
  await p.waitForFunction(() => document.querySelector('#caption').textContent.includes('Maple'));
  const maple = glbJSON(await get('#export'));
  assert.equal(maple.nodes.find((n) => n.mesh !== undefined).extras.yunagiBaseAsset.license, 'CC0-1.0');
  console.log('OBJ / GLB OK');
  const legacyPath = process.argv.slice(2).find((arg) => arg !== '--compat');
  if (legacyPath)
    for (let i = 0; i < 6; i++) {
      await load(resolve(legacyPath, 'legacy-' + i + '.yunagi'));
      const saved = JSON.parse(await get('#save'));
      assert.equal(saved.source.legacy, i);
      if (i === 5) {
        assert.ok(saved.paint);
        await p.screenshot({ path: 'checks/legacy.png' });
        await check(await get('#export'));
        await load({
          name: 'paint.json',
          mimeType: 'application/json',
          buffer: Buffer.from(
            JSON.stringify({ character: 5, format: 'yunagi-paint-1', src: saved.paint }),
          ),
        });
        await p.waitForSelector('#preview');
      }
    }
  assert.deepEqual(errors, []);
  console.log('PASS offline');
} finally {
  await browser.close();
}
