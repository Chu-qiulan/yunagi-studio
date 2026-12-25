// Recreate the bundled example and documentation using the actual offline controls.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
for (const dir of ['examples', 'docs']) mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 1280, height: 800 },
    offline: true,
  });
  await page.goto(pathToFileURL(resolve('index.html')).href);
  await page.click('#portrait');
  await page.mouse.move(502, 372);
  await page.mouse.down();
  await page.mouse.move(452, 379, { steps: 6 });
  await page.mouse.up();
  await page.getByText('五官', { exact: true }).click();
  await page.screenshot({ path: 'docs/studio.png' });
  await page.click('#fit');
  await page.getByText('配色', { exact: true }).click();
  for (const [key, val] of Object.entries({
    shirt: '#709bba',
    hair: '#963e42',
    fur: '#953c42',
    iris: '#f1a741',
    trim: '#fff1ab',
    shoes: '#824044',
  })) {
    await page.locator('#n-' + key).evaluate((e, v) => {
      e.value = v;
      e.dispatchEvent(new Event('input'));
      e.dispatchEvent(new Event('change'));
    }, val);
  }
  await page.getByText('头发与猫耳', { exact: true }).click();
  await page.fill('#n-nape', '148');
  await page.click('#mode2');
  await page.click('.swatches button:nth-child(3)');
  await page.fill('#n-brush', '6');
  await page.press('#n-brush', 'Tab');
  await page.mouse.move(418, 389);
  await page.mouse.down();
  await page.mouse.move(440, 396, { steps: 10 });
  await page.mouse.up();
  await page.click('.swatches button:nth-child(6)');
  await page.fill('#n-brush', '4');
  await page.press('#n-brush', 'Tab');
  await page.mouse.move(414, 401);
  await page.mouse.down();
  await page.mouse.move(436, 408, { steps: 10 });
  await page.mouse.up();
  const wait = page.waitForEvent('download');
  await page.click('#save');
  const obj = JSON.parse(readFileSync(await (await wait).path()));
  if (!obj.paint) throw Error('Expected paint');
  obj.name = 'Maple';
  writeFileSync('examples/Maple.yunagi', JSON.stringify(obj));
  await page.click('#lang');
  await page.setInputFiles('#file', 'examples/Maple.yunagi');
  await page.waitForFunction(() => document.getElementById('caption').textContent.includes('Maple'));
  await page.getByText('Palette', { exact: true }).click();
  await page.screenshot({ path: 'docs/maple.png' });
} finally {
  await browser.close();
}
