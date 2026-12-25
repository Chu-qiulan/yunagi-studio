import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const read = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const result = await build({
  entryPoints: ['src/app.js'],
  target: 'es2022',
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
});
const notices = ['LICENSE', 'licenses/three.txt', 'licenses/fflate.txt'].map(read).join('\n');
const html = read('src/page.html.in')
  .replace('/*styles*/', () => read('src/ui.css'))
  .replace('/*bundle*/', () =>
    ('/*\n' + notices + '\n*/\n' + result.outputFiles[0].text).replace(/<\/script/gi, '<\\/script'),
  );
writeFileSync('index.html', html);
console.log('Offline index.html', Buffer.byteLength(html));
