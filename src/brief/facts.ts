/**
 * Every number the weekly brief, LinkedIn draft and video script use comes
 * from this facts object, which is computed from the public dataset only.
 * tests/brief.test.ts checks each number in the outputs against the dataset.
 */
import type { Dataset } from '../lib/load.ts';
import { buildViews, categoryLabel, dealName, figureText, replacementGroups, type DealView } from '../lib/derive.ts';
import { addDays, formatDate } from '../lib/dates.ts';
import { expiryPhrase, expiryWindow } from '../lib/expiry.ts';
import { createdInWeek, datasetCounts, isRunning, type Counts } from '../lib/counts.ts';
import { annualise, basisLabel, formatAmount } from '../lib/currency.ts';
import { CONFIDENCE_TAGS, DEAL_TYPES, competition, label } from '../taxonomy.ts';

export interface RowFact {
  id: string;
  name: string;
  sponsor: string;
  property: string;
  /** "ends in Mar 2028" etc., for running text. */
  endsPhrase: string;
  type: string;
  competition: string;
  value: string;
  ends: string;
  confidence: string;
  women: boolean;
  announced: string | null;
}

export interface BriefFacts {
  /** The shared counts (src/lib/counts.ts); the fields below restate them for the renderers. */
  counts: Counts;
  weekStart: string;
  weekEnd: string;
  tracked: number;
  active: number;
  newRows: RowFact[];
  rosterChanges: Array<RowFact & { change: 'joined' | 'left'; season: string }>;
  expiring: Array<{ band: 6 | 12 | 24; definite: number; possible: number; rows: RowFact[] }>;
  expiring24: number;
  disputedCount: number;
  disputed: null | {
    row: RowFact;
    figures: Array<{ producer: string; shortProducer: string; stated: string; amount: string; basis: string; annual: string | null }>;
    ratio: number | null;
  };
  watchlistChanges: Array<RowFact & { note: string }>;
  womenNew: number;
  womenTracked: number;
  /** What replaced gambling and real-money gaming sponsors. */
  replacements: { total: number; unfilled: number; topCategory: { label: string; count: number } | null };
}

function row(v: DealView): RowFact {
  return {
    id: v.deal.id,
    name: dealName(v),
    sponsor: v.org?.name ?? v.deal.counterparty,
    property: v.properties.map((p) => p.name).join(', '),
    endsPhrase: expiryPhrase(v.deal.expiry),
    type: label(DEAL_TYPES, v.deal.dealType),
    competition: competition(v.deal.competition).short,
    value: v.valueText,
    ends: v.expiryText,
    confidence: CONFIDENCE_TAGS.find((c) => c.id === v.confidence.tag)!.label,
    women: v.women,
    announced: v.deal.announced,
  };
}

/** Rank new rows: priced deals and top-tier competitions first, then most recent. */
function importance(v: DealView): number {
  return (v.deal.figures.length ? 4 : 0) + (competition(v.deal.competition).level <= 1 ? 2 : 0) + (v.replacedGambling.length ? 3 : 0);
}

export function buildFacts(ds: Dataset, todayIso: string): BriefFacts {
  const views = buildViews(ds, todayIso);
  const counts = datasetCounts(views, todayIso);
  const weekStart = counts.week.start;
  const inWeek = (d: string) => d >= weekStart && d <= todayIso;
  const live = views.filter((v) => !v.deal.watchlist);

  const created = live.filter((v) => createdInWeek(v, weekStart, todayIso));
  const newRows = [...created]
    .sort((a, b) => importance(b) - importance(a) || (b.deal.announced ?? '').localeCompare(a.deal.announced ?? ''))
    .map(row);

  const rosterChanges: BriefFacts['rosterChanges'] = [];
  for (const v of live) {
    for (const e of v.deal.changelog) {
      if (!inWeek(e.date)) continue;
      if (e.type === 'roster' && Array.isArray(e.to) && Array.isArray(e.from)) {
        const added = (e.to as string[]).filter((s) => !(e.from as string[]).includes(s));
        const removed = (e.from as string[]).filter((s) => !(e.to as string[]).includes(s));
        for (const s of added) rosterChanges.push({ ...row(v), change: 'joined', season: s });
        for (const s of removed) rosterChanges.push({ ...row(v), change: 'left', season: s });
      }
      if (e.type !== 'created' && e.field === 'status' && (e.to === 'expired' || e.to === 'terminated'))
        rosterChanges.push({ ...row(v), change: 'left', season: v.span?.last ?? '' });
    }
  }

  const active = live.filter(isRunning);
  const expiring = ([6, 12, 24] as const).map((band) => {
    const inBand = active
      .filter((v) => v.radar?.band === band)
      .sort((a, b) => expiryWindow(a.deal.expiry)!.latest.localeCompare(expiryWindow(b.deal.expiry)!.latest));
    return {
      band,
      definite: inBand.filter((v) => v.radar!.certainty === 'definite').length,
      possible: inBand.filter((v) => v.radar!.certainty === 'possible').length,
      rows: inBand.map(row),
    };
  });

  const disputedViews = live.filter((v) => v.confidence.tag === 'disputed');
  // Prefer a disputed record with conflicting figures (the explainable kind), newest first.
  // Prefer a dispute whose gap can be measured on an annual basis, then more conflicting figures, then the newest.
  const measurable = (v: DealView) => {
    const figs = v.confidence.conflicting;
    return new Set(figs.map((f) => f.currency)).size === 1 && figs.filter((f) => annualise(f) !== null).length >= 2 ? 1 : 0;
  };
  const pick = [...disputedViews].sort(
    (a, b) => measurable(b) - measurable(a) || b.confidence.conflicting.length - a.confidence.conflicting.length || (b.deal.announced ?? '').localeCompare(a.deal.announced ?? ''),
  )[0];
  let disputed: BriefFacts['disputed'] = null;
  if (pick) {
    const figs = pick.confidence.conflicting.length ? pick.confidence.conflicting : pick.deal.figures;
    const annuals = figs.map((f) => annualise(f));
    const known = annuals.filter((a): a is number => a !== null);
    const sameCurrency = new Set(figs.map((f) => f.currency)).size === 1;
    disputed = {
      row: row(pick),
      figures: figs.map((f, i) => ({
        producer: f.producer,
        shortProducer: f.producer.split(/[,(]| as reported| via /)[0]!.trim(),
        stated: f.stated,
        amount: formatAmount(f.amount, f.currency),
        basis: basisLabel(f),
        annual: annuals[i] !== null && f.basis === 'total' ? `${formatAmount(annuals[i]!, f.currency)} a year` : null,
      })),
      ratio: sameCurrency && known.length >= 2 ? Math.round(Math.max(...known) / Math.min(...known)) : null,
    };
  }

  const watchlistChanges = views
    .filter((v) => v.deal.watchlist)
    .flatMap((v) => v.deal.changelog.filter((e) => inWeek(e.date)).map((e) => ({ ...row(v), note: e.note })));

  return {
    counts,
    weekStart,
    weekEnd: todayIso,
    tracked: counts.deals,
    active: counts.running,
    newRows,
    rosterChanges,
    expiring,
    expiring24: counts.expiring[24],
    disputedCount: counts.disputed,
    disputed,
    watchlistChanges,
    womenNew: counts.week.newWomen,
    womenTracked: counts.women,
    replacements: (() => {
      const groups = replacementGroups(views, ds);
      const counts = new Map<string, number>();
      for (const g of groups) for (const c of g.byCategory) counts.set(c.category, (counts.get(c.category) ?? 0) + c.count);
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return {
        total: groups.reduce((n, g) => n + g.deals.length, 0),
        unfilled: groups.reduce((n, g) => n + g.unfilled.length, 0),
        topCategory: top ? { label: categoryLabel(top[0]), count: top[1] } : null,
      };
    })(),
  };
}

export function weekLabel(f: BriefFacts): string {
  return `${formatDate(f.weekStart)} – ${formatDate(f.weekEnd)}`;
}

export { figureText };
