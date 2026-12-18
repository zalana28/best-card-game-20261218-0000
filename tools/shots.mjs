// Screenshot shooter: renders the four staged ?shot= scenes at 1280x720
// with Playwright's headless Chromium and writes JPEGs to screenshots/.
// Usage: PORT=8141 node serve.ts &  then  node tools/shots.mjs [port]
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('/home/hatch/.dev-browser/package.json');
const { chromium } = require('playwright');
const entry = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = process.argv[2] || '8141';
const scenes = [
  ['1-title.jpg', '?shot=title'],
  ['2-table.jpg', '?shot=table'],
  ['3-win.jpg', '?shot=win'],
  ['4-loss.jpg', '?shot=loss'],
];

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(err.message));
for (const [name, query] of scenes) {
  await page.goto(`http://localhost:${port}/${query}`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(entry, 'screenshots', name), type: 'jpeg', quality: 86, timeout: 90000 });
  console.log('shot ok:', name);
}
console.log('console errors:', errors.length, errors);
await browser.close();
