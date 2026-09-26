import { describe, expect, it } from 'vitest';
import { buildFacts } from '../src/brief/facts.ts';
import { renderBrief, renderLinkedIn, renderVideo, spokenWords, videoScenes, WORDS_PER_SECOND } from '../src/brief/render.ts';
import { deriveConfidence } from '../src/lib/confidence.ts';
import { expiringWithin, expiryWindow, radarBand } from '../src/lib/expiry.ts';
import { formatAmount } from '../src/lib/currency.ts';
import { addDays } from '../src/lib/dates.ts';
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import type { Dataset } from '../src/lib/load.ts';
import { dataset, deal, fig, org, src, team } from './helpers.ts';

const TODAY = '2026-09-26';
const OPTS = { siteUrl: 'https://example.org/', chartFile: 'assets/chart.png', chartAlt: 'Chart' };

/** Replacement deals recomputed from raw records: new deals whose `replaces` points at a betting / real-money-gaming sponsor's deal. */
function replacementCounts(ds: Dataset) {
  const gambling = (id: string) => {
    const d = ds.deals.find((x) => x.id === id)!;
    const cat = d.categoryOverride ?? ds.orgs.get(d.counterparty)?.category;
    return cat === 'betting' || cat === 'real-money-gaming';
  };
  const reps = ds.deals.filter((d) => !d.watchlist && d.replaces.some(gambling));
  const byCat = new Map<string, number>();
  for (const d of reps) {
    const c = d.categoryOverride ?? ds.orgs.get(d.counterparty)?.category ?? 'other';
    byCat.set(c, (byCat.get(c) ?? 0) + 1);
  }
  const replaced = new Set(ds.deals.flatMap((d) => d.replaces));
  const unfilled = ds.deals.filter((d) => !d.watchlist && (d.status === 'terminated' || d.status === 'expired') && !replaced.has(d.id) && (() => { const c = d.categoryOverride ?? ds.orgs.get(d.counterparty)?.category; return c === 'betting' || c === 'real-money-gaming'; })()).length;
  return { replacementsTotal: reps.length, replacementsTop: Math.max(0, ...byCat.values()), replacementsUnfilled: unfilled };
}

/** Independent recomputation of the headline numbers straight from the dataset. */
function expected(ds: Dataset, today: string) {
  const weekStart = addDays(today, -6);
  const live = ds.deals.filter((d) => !d.watchlist);
  const running = live.filter((d) => d.status === 'active' || d.status === 'intent');
  const inWeek = (d: string) => d >= weekStart && d <= today;
  const created = live.filter((d) => d.changelog.some((e) => e.type === 'created' && inWeek(e.date)));
  let roster = 0;
  for (const d of live)
    for (const e of d.changelog) {
      if (!inWeek(e.date)) continue;
      if (e.type === 'roster' && Array.isArray(e.to) && Array.isArray(e.from))
        roster += (e.to as string[]).filter((x) => !(e.from as string[]).includes(x)).length + (e.from as string[]).filter((x) => !(e.to as string[]).includes(x)).length;
      if (e.type !== 'created' && e.field === 'status' && (e.to === 'expired' || e.to === 'terminated')) roster++;
    }
  const bands = [6, 12, 24].map((band) => {
    const inBand = running.filter((d) => radarBand(d.expiry, today)?.band === band);
    const definite = inBand.filter((d) => radarBand(d.expiry, today)!.certainty === 'definite').length;
    return { band, n: inBand.length, definite, possible: inBand.length - definite };
  });
  const remainder = (n: number, shown: number) => (n > shown ? n - shown : 0);
  return {
    tracked: live.length,
    newThisWeek: created.length,
    newWomen: created.filter((d) => d.gender !== 'men').length,
    newMore: remainder(created.length, 10),
    roster,
    rosterMore: remainder(roster, 10),
    ...Object.fromEntries(bands.flatMap((b) => [[`band${b.band}`, b.n], [`band${b.band}definite`, b.definite], [`band${b.band}possible`, b.possible], [`band${b.band}more`, remainder(b.n, 6)]])),
    expiring24: running.filter((d) => expiringWithin(d.expiry, today, 24) !== null).length,
    expiring6: running.filter((d) => expiringWithin(d.expiry, today, 6) !== null).length,
    expiring12: running.filter((d) => expiringWithin(d.expiry, today, 12) !== null).length,
    disputed: live.filter((d) => deriveConfidence(d, ds.fx).tag === 'disputed').length,
    womenTracked: live.filter((d) => d.gender !== 'men').length,
    ...replacementCounts(ds),
  };
}

/** Every string that may legitimately carry a number in the outputs, derived from the dataset. */
function provenance(ds: Dataset, today: string): Set<string> {
  const ok = new Set<string>();
  const add = (s: string) => {
    for (const m of s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) ok.add(m);
  };
  for (const d of ds.deals) {
    for (const f of d.figures) {
      add(f.stated);
      add(formatAmount(f.amount, f.currency));
      if (f.termYears) add(String(f.termYears));
      if (f.matches) add(String(f.matches));
      if (f.basis === 'total' && f.termYears) add(formatAmount(f.amount / f.termYears, f.currency));
    }
    for (const x of [d.announced, d.termStart, d.expiry.precision !== 'undisclosed' ? d.expiry.value : null, ...d.rosterSeasons]) if (x) add(x);
    const w = expiryWindow(d.expiry);
    if (w) add(`${w.earliest} ${w.latest}`);
    add(d.title);
    add(d.id);
    for (const e of d.changelog) add(e.note);
    for (const s of d.sources) add(`${s.outlet} ${s.headline}`);
    for (const p of d.properties) add(ds.properties.get(p)?.name ?? '');
    add(ds.orgs.get(d.counterparty)?.name ?? '');
  }
  for (const v of Object.values(expected(ds, today))) ok.add(String(v));
  const weekStart = addDays(today, -6);
  add(`${weekStart} ${today}`);
  for (const d of [weekStart, today]) add(d.split('-').map(Number).join(' '));
  // Fixed template language: 6/12/24-month windows, the 60–90 s target, 9:16 video, words per second.
  ['6', '12', '24', '60', '90', '9', '16', String(WORDS_PER_SECOND), '1080'].forEach((n) => ok.add(n));
  return ok;
}

function numbersIn(text: string): string[] {
  const withoutLinks = text.replace(/\]\([^)]*\)/g, ']').replace(/https?:\/\/\S+/g, '');
  return withoutLinks.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
}

function checkOutputs(ds: Dataset, today: string) {
  const f = buildFacts(ds, today);
  const exp = expected(ds, today);
  expect(f.tracked).toBe(exp.tracked);
  expect(f.newRows.length).toBe(exp.newThisWeek);
  expect(f.expiring24).toBe(exp.expiring24);
  expect(f.expiring.find((b) => b.band === 6)!.rows.length).toBe(exp.expiring6);
  expect(f.expiring.filter((b) => b.band <= 12).reduce((n, b) => n + b.rows.length, 0)).toBe(exp.expiring12);
  expect(f.disputedCount).toBe(exp.disputed);

  const ok = provenance(ds, today);
  if (f.disputed?.ratio) ok.add(String(f.disputed.ratio));
  const brief = renderBrief(f, OPTS);
  const linkedin = renderLinkedIn(f, OPTS);
  const video = renderVideo(f);
  const secs = Math.round(spokenWords(videoScenes(f)) / WORDS_PER_SECOND);
  ok.add(String(secs));
  for (const [name, text] of Object.entries({ brief, linkedin, video })) {
    const stray = numbersIn(text).filter((n) => !ok.has(n));
    expect(stray, `${name} contains numbers not traceable to the dataset: ${stray.join(', ')}`).toEqual([]);
  }
  expect(brief).toContain('[MY TAKE]');
  expect(linkedin).toContain('[MY TAKE]');
  expect(video).toContain('[MY TAKE');
  return { f, brief, linkedin, video, secs };
}

describe('weekly brief numbers match the dataset (fixture)', () => {
  const ds = dataset(
    [
      deal('genius-isl', {
        title: 'Genius Sports proposal for ISL commercial rights',
        status: 'proposed',
        counterparty: 'genius',
        properties: ['isl-prop'],
        country: 'IN',
        sport: 'football',
        competition: 'isl',
        expiry: { precision: 'undisclosed' },
        rosterSeasons: [],
        sources: [src('s1', 'outlet', { outlet: 'Outlet A' }), src('s2', 'outlet', { outlet: 'Outlet B' })],
        figures: [
          fig('f1', '₹2,129 crore', 21_290_000_000, { basis: 'per-year', producer: 'Outlet A', sourceIds: ['s1'] }),
          fig('f2', '₹2,129 crore', 21_290_000_000, { basis: 'total', termYears: 20, producer: 'Outlet B', sourceIds: ['s2'] }),
        ],
      }),
      deal('apollo', {
        counterparty: 'apollo',
        properties: ['team-a'],
        expiry: { precision: 'month', value: '2027-03' },
        figures: [fig('f1', '₹579 crore', 5_790_000_000, { termYears: 2.5 })],
        rosterSeasons: [],
      }),
      deal('old', { counterparty: 'apollo', properties: ['team-a'], changelog: [{ date: '2025-01-01', type: 'created', note: 'old' }], expiry: { precision: 'season', value: '2027/28' } }),
      deal('wl', { watchlist: true, counterparty: 'apollo', properties: ['team-a'], sport: 'motorsport', competition: 'formula-1', expiry: { precision: 'year', value: '2034' } }),
    ],
    [org('genius', { name: 'Genius Sports' }), org('apollo', { name: 'Apollo Tyres' })],
    [team('team-a', 'premier-league', { name: 'Team A' }), team('isl-prop', 'isl', { name: 'ISL', country: 'IN', kind: 'competition' })],
  );

  it('headline counts, amounts and dates all trace to the data', () => {
    const { f, brief, video, secs } = checkOutputs(ds, TODAY);
    expect(f.disputed?.ratio).toBe(20); // per-year vs 20-year total of the same amount
    expect(brief).toContain('20× apart');
    expect(video).toMatch(/Estimated length: about \d+ seconds/);
    expect(secs).toBeGreaterThan(0);
  });

  it('watchlist rows appear only when they changed this week', () => {
    const quiet = { ...ds, deals: ds.deals.map((d) => (d.id === 'wl' ? { ...d, changelog: [{ date: '2025-01-01', type: 'created' as const, note: 'old' }] } : d)) };
    expect(renderBrief(buildFacts(quiet, TODAY), OPTS)).not.toContain('## Watchlist');
    expect(renderBrief(buildFacts(ds, TODAY), OPTS)).toContain('## Watchlist');
  });
});

describe('weekly brief numbers match the dataset (real data)', () => {
  it('every number in the brief, LinkedIn draft and video script is traceable', () => {
    const ds = loadDatasetOrThrow();
    const { secs } = checkOutputs(ds, TODAY);
    expect(secs).toBeGreaterThanOrEqual(60);
    expect(secs).toBeLessThanOrEqual(90);
  });
});
