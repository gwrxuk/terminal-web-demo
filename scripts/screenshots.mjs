/**
 * Captures the README screenshots against a running server.
 *
 *   npm run build && npx next start --port 3100
 *   node scripts/screenshots.mjs
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:3100';

const SHOTS = [
  { path: '/', file: 'dashboard.png' },
  { path: '/channels', file: 'channels.png' },
  { path: '/swaps', file: 'swaps.png' },
];

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

await mkdir('docs', { recursive: true });

for (const shot of SHOTS) {
  await page.goto(`${BASE}${shot.path}`, { waitUntil: 'networkidle' });
  // Let the liquidity bars finish their width transition before capturing.
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/${shot.file}` });
  console.log(`docs/${shot.file}`);
}

await browser.close();
