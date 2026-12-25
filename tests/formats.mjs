// Minimal in-memory test meshes, no downloaded assets.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const binary = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
const gltf = {
  asset: { version: '2.0' },
  scenes: [{ nodes: [0] }],
  scene: 0,
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
  buffers: [{ uri: 'triangle.bin', byteLength: 36 }],
  bufferViews: [{ buffer: 0, byteLength: 36 }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
  ],
};
const file = (name, raw) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(raw) });
const files = [
  [file('test1.gltf', JSON.stringify(gltf)), file('triangle.bin', binary)],
  [
    file(
      'test2.ply',
      'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n',
    ),
  ],
  [
    file(
      'test3.stl',
      'solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid test\n',
    ),
  ],
  [
    file(
      'test4.fbx',
      `; FBX 7.4.0 project file
FBXHeaderExtension:  {
\tFBXVersion: 7400
}
Objects:  {
\tGeometry: 1, "Geometry::Triangle", "Mesh" {
\t\tVertices: *9 {
\t\t\ta: 0,0,0,1,0,0,0,1,0
\t\t}
\t\tPolygonVertexIndex: *3 {
\t\t\ta: 0,1,-3
\t\t}
\t}
\tModel: 2, "Model::Triangle", "Mesh" {
\t\tVersion: 232
\t}
}
Connections:  {
\tC: "OO",1,2
\tC: "OO",2,0
}
`,
    ),
  ],
];
if (process.argv[2]) files.push([file('test5.glb', readFileSync(process.argv[2]))]);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await browser.newPage({ locale: 'en', offline: true });
  p.setDefaultTimeout(9000);
  p.on('console', (m) => console.log(m.type(), m.text().slice(0, 130)));
  p.on('pageerror', console.error);
  await p.goto(pathToFileURL(resolve('index.html')).href);
  for (const list of files) {
    await p.setInputFiles('#file', list);
    await p.waitForFunction(
      (name) =>
        document.querySelector('#caption').textContent.startsWith(name) ||
        document.querySelector('dialog').open,
      list[0].name.split('.')[0],
    );
    assert.ok(!(await p.locator('dialog').isVisible()), await p.textContent('#inside'));
    console.log(list[0].name, await p.textContent('#stat'));
  }
  const old = file(
    'preset.json',
    JSON.stringify({ format: 'five-v2-2', values: { stature: 158, hair: '#55bb00' } }),
  );
  await p.setInputFiles('#file', old);
  await p.click('#inside button');
  await p.waitForSelector('#n-stature');
  assert.equal(await p.inputValue('#n-stature'), '158');
  await p.fill('#n-stature', '168');
  await p.press('#n-stature', 'Tab');
  await p.waitForFunction(() => document.querySelector('#note').textContent.includes('Draft saved'));
  await p.reload();
  await p.click('#help');
  await p.click('#inside button');
  await p.waitForFunction(() => document.querySelector('#n-stature').value === '168');
  console.log('Parameter import and local recovery PASS');
} finally {
  await browser.close();
}
