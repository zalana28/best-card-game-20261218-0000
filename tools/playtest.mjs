// Playtest: auto-plays full duels through window.EMBER.testStep (greedy
// player vs Morvain's AI, same engine rules) and reports outcomes, proving
// win/loss are reachable and no game stalls. Also collects console errors.
// Usage: PORT=8141 node serve.ts &  then  node tools/playtest.mjs [port]
import { createRequire } from 'node:module';

const require = createRequire('/home/hatch/.dev-browser/package.json');
const { chromium } = require('playwright');
const port = process.argv[2] || '8141';

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(err.message));

await page.goto(`http://localhost:${port}/?seed=7`, { waitUntil: 'load' });
const results = await page.evaluate(() => {
  const out = [];
  for (const seed of [7, 42, 1234, 20261218, 99, 555, 31337, 8]) {
    window.EMBER.startGame(seed);
    let steps = 0;
    while (window.EMBER.state.phase === 'play' && steps < 600) {
      window.EMBER.testStep();
      steps += 1;
    }
    const s = window.EMBER.state;
    out.push({
      seed, steps, phase: s.phase, winner: s.winner, turn: s.turn,
      playerLife: s.heroes[0].life, foeLife: s.heroes[1].life,
      damage: s.stats.damage, kills: s.stats.kills, cards: s.stats.cards,
    });
  }
  return out;
});
for (const r of results) console.log(JSON.stringify(r));
const finished = results.filter((r) => r.phase === 'over').length;
const wins = results.filter((r) => r.winner === 0).length;
console.log(`finished ${finished}/${results.length}, greedy-player wins ${wins}, losses ${finished - wins}`);
console.log('console errors:', errors.length, errors);
await browser.close();
