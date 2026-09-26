/**
 * Static site build: data/ → dist/. Reads ONLY the public dataset (src/lib/load.ts
 * reads data/ and nothing else) — the private lead file is never imported here.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDatasetOrThrow, dataDir } from '../lib/load.ts';
import { validateDataset } from '../lib/validate.ts';
import { buildViews } from '../lib/derive.ts';
import { today } from '../lib/dates.ts';
import { ROSTER_LEAGUES } from '../taxonomy.ts';
import { page } from './layout.ts';
import * as P from './pages.ts';

const here = dirname(fileURLToPath(import.meta.url));

export function build(outDir = process.env.RR_OUT_DIR ?? 'dist'): { pages: number; outDir: string } {
  const todayIso = today();
  const ds = loadDatasetOrThrow(dataDir());
  const errors = validateDataset(ds, todayIso).filter((f) => f.level === 'error');
  if (errors.length) throw new Error(`Refusing to build: ${errors.length} validation error(s). Run npm run validate.`);
  const views = buildViews(ds, todayIso);
  const ctx: P.Ctx = { ds, views, byId: new Map(views.map((v) => [v.deal.id, v])), today: todayIso };

  rmSync(outDir, { recursive: true, force: true });
  let pages = 0;
  const write = (path: string, title: string, description: string, body: ReturnType<typeof P.homePage>, active?: string, scripts?: string[]) => {
    const file = join(outDir, path, 'index.html');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page({ title, description, path, body, builtOn: todayIso, ...(active ? { active } : {}), ...(scripts ? { scripts } : {}) }));
    pages++;
  };

  write('', 'Home', 'A verified record of sponsorship, rights and ownership deals in cricket and football in India and the UK, with a weekly Renewal Radar.', P.homePage(ctx));
  write('deals/', 'Deals', 'Every tracked sponsorship, rights and ownership deal with sources, values as published and confidence.', P.dealsPage(ctx), 'deals/', ['assets/deals.js']);
  for (const v of views) write(`deals/${v.deal.id}/`, v.deal.title, `${v.deal.title}: sources, value as published, end date and change log.`, P.dealPage(ctx, v), 'deals/');
  write('radar/', 'Renewal Radar', 'Sponsorship and rights deals ending in the next 6, 12 and 24 months in Indian and UK cricket and football.', P.radarPage(ctx), 'radar/');
  write('rosters/', 'Rosters', 'Every team’s sponsors in the Premier League, WSL, IPL and WPL, and brands on more than one team.', P.rostersIndexPage(ctx), 'rosters/');
  for (const r of ROSTER_LEAGUES) write(`rosters/${r.competition}/`, r.headline, `${r.headline}: every team’s front-of-shirt, kit and sleeve sponsors.`, P.rosterPage(ctx, r), 'rosters/');
  write('corridor/', 'India–UK corridor', 'Indian money in UK sport and UK money in Indian sport: sponsorships and ownership.', P.corridorPage(ctx), 'corridor/');
  write('watchlist/', 'Watchlist', 'UK and India rights and hosting deals in other sports with public end dates.', P.watchlistPage(ctx), 'watchlist/');
  write('methodology/', 'Methodology', 'How Renewal Radar sources, labels and corrects its records.', P.methodologyPage(ctx), 'methodology/');
  write('corrections/', 'Corrections', 'Every change to a published value.', P.correctionsPage(ctx));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, '404.html'), page({ title: 'Not found', description: 'Page not found.', path: '404', body: P.notFoundPage(), builtOn: todayIso }));

  cpSync(join(here, 'assets'), join(outDir, 'assets'), { recursive: true });
  mkdirSync(join(outDir, 'data'), { recursive: true });
  writeFileSync(
    join(outDir, 'data', 'renewal-radar.json'),
    JSON.stringify(
      {
        generated: todayIso,
        note: 'Reported values are as published; see sources. Confidence is derived from sources (see /methodology/).',
        fx: ds.fx,
        deals: views.map((v) => ({ ...v.deal, confidence: v.confidence.tag })),
        orgs: [...ds.orgs.values()],
        properties: [...ds.properties.values()],
      },
      null,
      1,
    ),
  );
  writeFileSync(join(outDir, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  return { pages, outDir };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = build();
  console.log(`Built ${r.pages} pages into ${r.outDir}/`);
}
