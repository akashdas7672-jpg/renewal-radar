/**
 * The single source of every count shown on the site, in the brief and in
 * `npm run stats`. Nothing else should count deals itself.
 */
import type { DealView } from './derive.ts';
import { addDays } from './dates.ts';

export interface Counts {
  /** Every record, including watchlist rows. */
  records: number;
  /** Cricket and football deals (the watchlist excluded). */
  deals: number;
  watchlist: number;
  byCountrySport: Record<string, number>;
  /** Status "active". */
  active: number;
  /** Status "active" or "intent": deals that can still come up for renewal. */
  running: number;
  /** Running deals that could end within N months (earliest radar band ≤ N). */
  expiring: { 6: number; 12: number; 24: number };
  /** Running deals in each radar band (0–6, 6–12, 12–24 months). */
  bands: { 6: number; 12: number; 24: number };
  undisclosedExpiry: number;
  women: number;
  disputed: number;
  corridor: number;
  week: { start: string; end: string; newDeals: number; newWomen: number; watchlistChanged: number };
}

export function isRunning(v: DealView): boolean {
  return v.deal.status === 'active' || v.deal.status === 'intent';
}

export function createdInWeek(v: DealView, start: string, end: string): boolean {
  return v.deal.changelog.some((e) => e.type === 'created' && e.date >= start && e.date <= end);
}

export function weekStart(todayIso: string): string {
  return addDays(todayIso, -6);
}

export function datasetCounts(views: DealView[], todayIso: string): Counts {
  const deals = views.filter((v) => !v.deal.watchlist);
  const wl = views.filter((v) => v.deal.watchlist);
  const running = deals.filter(isRunning);
  const inBand = (b: 6 | 12 | 24) => running.filter((v) => v.radar?.band === b).length;
  const within = (n: 6 | 12 | 24) => running.filter((v) => v.radar && v.radar.band <= n).length;
  const byCountrySport: Record<string, number> = {};
  for (const v of deals) {
    const k = `${v.deal.country} ${v.deal.sport}`;
    byCountrySport[k] = (byCountrySport[k] ?? 0) + 1;
  }
  const start = weekStart(todayIso);
  const newDeals = deals.filter((v) => createdInWeek(v, start, todayIso));
  return {
    records: views.length,
    deals: deals.length,
    watchlist: wl.length,
    byCountrySport,
    active: deals.filter((v) => v.deal.status === 'active').length,
    running: running.length,
    expiring: { 6: within(6), 12: within(12), 24: within(24) },
    bands: { 6: inBand(6), 12: inBand(12), 24: inBand(24) },
    undisclosedExpiry: running.filter((v) => v.deal.expiry.precision === 'undisclosed').length,
    women: deals.filter((v) => v.women).length,
    disputed: deals.filter((v) => v.confidence.tag === 'disputed').length,
    corridor: deals.filter((v) => v.corridor).length,
    week: {
      start,
      end: todayIso,
      newDeals: newDeals.length,
      newWomen: newDeals.filter((v) => v.women).length,
      watchlistChanged: wl.filter((v) => v.deal.changelog.some((e) => e.date >= start && e.date <= todayIso)).length,
    },
  };
}
