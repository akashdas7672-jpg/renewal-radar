/**
 * npm run screenshots — full-page screenshots at 375px and 1440px of the key
 * pages, using the locally installed Google Chrome (no browser download).
 * Builds first if dist/ is missing. Output: docs/screenshots/.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

const root = 'dist';
if (!existsSync(join(root, 'index.html'))) throw new Error('Run npm run build first.');
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = normalize(join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
  res.end(readFileSync(p));
}).listen(0);
const port = (server.address() as { port: number }).port;

const firstDeal = process.env.SHOT_DEAL ?? 'apollo-tyres-india-cricket-men-front-of-shirt-2025';
const pages: Array<[string, string]> = [
  ['home', '/'],
  ['deals', '/deals/'],
  ['deal', `/deals/${firstDeal}/`],
  ['radar', '/radar/'],
  ['roster-pl', '/rosters/premier-league/'],
  ['corridor', '/corridor/'],
];

mkdirSync('docs/screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [375, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    const page = await context.newPage();
    for (const [name, path] of pages) {
      await page.goto(`http://localhost:${port}${path}`, { waitUntil: 'load' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) console.warn(`  ⚠ ${name} @${width}: horizontal overflow of ${overflow}px`);
      await page.screenshot({ path: `docs/screenshots/${name}-${width}.png`, fullPage: true });
      console.log(`  docs/screenshots/${name}-${width}.png`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
