import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import { buildViews } from '../src/lib/derive.ts';
import { datasetCounts, type Counts } from '../src/lib/counts.ts';
import { buildFacts } from '../src/brief/facts.ts';
import { renderBrief, renderLinkedIn } from '../src/brief/render.ts';

const TODAY = '2026-09-26';

/** Pull `data-count="key"` values out of built HTML. */
function htmlCounts(file: string): Record<string, number> {
  const html = readFileSync(file, 'utf8');
  const out: Record<string, number> = {};
  for (const m of html.matchAll(/data-count="([a-z0-9]+)"[^>]*>(?:<b>)?\s*(\d+)/gi)) out[m[1]!] = Number(m[2]);
  return out;
}

describe('one set of counts everywhere', () => {
  let counts: Counts;
  let outDir: string;

  beforeAll(async () => {
    process.env.RR_TODAY = TODAY;
    const ds = loadDatasetOrThrow();
    counts = datasetCounts(buildViews(ds, TODAY), TODAY);
    outDir = mkdtempSync(join(tmpdir(), 'rr-counts-'));
    const { build } = await import('../src/site/build.ts');
    build(outDir);
  });

  it('is internally consistent', () => {
    expect(counts.records).toBe(counts.deals + counts.watchlist);
    expect(Object.values(counts.byCountrySport).reduce((a, b) => a + b, 0)).toBe(counts.deals);
    expect(counts.bands[6] + counts.bands[12] + counts.bands[24]).toBe(counts.expiring[24]);
    expect(counts.expiring[6]).toBe(counts.bands[6]);
    expect(counts.expiring[12]).toBe(counts.bands[6] + counts.bands[12]);
    expect(counts.active).toBeLessThanOrEqual(counts.running);
    expect(counts.week.newDeals).toBeLessThanOrEqual(counts.deals);
  });

  it('the home page shows the shared counts', () => {
    const h = htmlCounts(join(outDir, 'index.html'));
    expect(h).toMatchObject({ deals: counts.deals, active: counts.active, expiring12: counts.expiring[12], women: counts.women, disputed: counts.disputed });
    if ('newDeals' in h) expect(h.newDeals).toBe(counts.week.newDeals);
  });

  it('the deals page lists exactly the deals counted (watchlist excluded)', () => {
    const html = readFileSync(join(outDir, 'deals', 'index.html'), 'utf8');
    expect(htmlCounts(join(outDir, 'deals', 'index.html')).deals).toBe(counts.deals);
    expect([...html.matchAll(/<tr data-country=/g)].length).toBe(counts.deals);
  });

  it('the radar page bands match', () => {
    const h = htmlCounts(join(outDir, 'radar', 'index.html'));
    expect([h.band6, h.band12, h.band24]).toEqual([counts.bands[6], counts.bands[12], counts.bands[24]]);
    const radar = readFileSync(join(outDir, 'radar', 'index.html'), 'utf8');
    expect(radar).toContain(`${counts.undisclosedExpiry} active deals have an undisclosed end date`);
  });

  it('the brief and LinkedIn draft use the same counts', () => {
    const f = buildFacts(loadDatasetOrThrow(), TODAY);
    expect(f.counts).toEqual(counts);
    expect([f.tracked, f.expiring24, f.disputedCount, f.womenTracked, f.newRows.length, f.womenNew]).toEqual([
      counts.deals, counts.expiring[24], counts.disputed, counts.women, counts.week.newDeals, counts.week.newWomen,
    ]);
    expect(f.expiring.map((b) => b.rows.length)).toEqual([counts.bands[6], counts.bands[12], counts.bands[24]]);
    const opts = { siteUrl: '', chartFile: 'c.png', chartAlt: 'c' };
    const brief = renderBrief(f, opts);
    expect(brief).toContain(`**This week:** ${counts.week.newDeals} new deals`);
    expect(brief).toContain(`${counts.expiring[24]} deals could end within 24 months · ${counts.disputed} disputed figures. ${counts.deals} deals tracked in all.`);
    const li = renderLinkedIn(f, opts);
    expect(li).toContain(`${counts.expiring[24]} sponsorship and rights deals`);
    expect(li).toContain(`${counts.expiring[12]} of them within a year`);
    expect(li).toContain(`${counts.deals} deals tracked so far`);
  });
});
