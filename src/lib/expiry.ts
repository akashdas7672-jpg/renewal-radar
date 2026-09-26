import type { Expiry } from '../schema.ts';
import { addMonths, daysInMonth, formatDate, iso } from './dates.ts';

export interface ExpiryWindow {
  earliest: string;
  latest: string;
}

/** Split-year seasons end between 1 May and 30 June of the second year. */
export const SEASON_END = { fromMonth: 5, fromDay: 1, toMonth: 6, toDay: 30 } as const;

export function seasonEndYear(season: string): number {
  const [a, b] = season.split('/');
  const start = Number(a);
  const end = Number(b);
  if ((start + 1) % 100 !== end) throw new Error(`Malformed season ${season}`);
  return start + 1;
}

/** The range of dates on which the deal could end, given how precisely the expiry is known. */
export function expiryWindow(e: Expiry): ExpiryWindow | null {
  switch (e.precision) {
    case 'day':
      return { earliest: e.value, latest: e.value };
    case 'month': {
      const [y, m] = e.value.split('-').map(Number) as [number, number];
      return { earliest: iso(y, m, 1), latest: iso(y, m, daysInMonth(y, m)) };
    }
    case 'year':
      return { earliest: `${e.value}-01-01`, latest: `${e.value}-12-31` };
    case 'season': {
      const y = seasonEndYear(e.value);
      return {
        earliest: iso(y, SEASON_END.fromMonth, SEASON_END.fromDay),
        latest: iso(y, SEASON_END.toMonth, SEASON_END.toDay),
      };
    }
    case 'undisclosed':
      return null;
  }
}

export type Certainty = 'definite' | 'possible';

/**
 * Does the deal expire within `months` of `today`?
 * - `definite`: the whole expiry window lies inside [today, today + months]
 * - `possible`: the window overlaps it but isn't contained (imprecise expiry)
 * - `null`: no overlap, already definitely over, or expiry undisclosed
 */
export function expiringWithin(e: Expiry, todayIso: string, months: number): Certainty | null {
  const w = expiryWindow(e);
  if (!w) return null;
  const horizon = addMonths(todayIso, months);
  if (w.latest < todayIso) return null;
  if (w.earliest > horizon) return null;
  if (w.earliest >= todayIso && w.latest <= horizon) return 'definite';
  return 'possible';
}

export const RADAR_BANDS = [6, 12, 24] as const;
export type RadarBand = (typeof RADAR_BANDS)[number];

/** The smallest radar band the deal could fall in, and how sure we are. */
export function radarBand(e: Expiry, todayIso: string): { band: RadarBand; certainty: Certainty } | null {
  for (const band of RADAR_BANDS) {
    const c = expiringWithin(e, todayIso, band);
    if (c) return { band, certainty: c };
  }
  return null;
}

export function isPastExpiry(e: Expiry, todayIso: string): boolean {
  const w = expiryWindow(e);
  return !!w && w.latest < todayIso;
}

export function expiryLabel(e: Expiry): string {
  switch (e.precision) {
    case 'day':
    case 'month':
      return formatDate(e.value);
    case 'year':
      return `${e.value} (year only)`;
    case 'season':
      return `End of ${e.value} season`;
    case 'undisclosed':
      return 'Multi-year, undisclosed';
  }
}

/** For running text: "ends in March 2028", "ends at the end of the 2027/28 season", "has no published end date". */
export function expiryPhrase(e: Expiry): string {
  switch (e.precision) {
    case 'day':
      return `ends on ${formatDate(e.value)}`;
    case 'month':
      return `ends in ${formatDate(e.value)}`;
    case 'year':
      return `ends in ${e.value}`;
    case 'season':
      return `ends at the end of the ${e.value} season`;
    case 'undisclosed':
      return 'has no published end date';
  }
}

export const PRECISION_LABEL: Record<Expiry['precision'], string> = {
  day: 'Exact date',
  month: 'Month',
  year: 'Year',
  season: 'Season',
  undisclosed: 'Undisclosed',
};

/** Sort key: latest possible end date; undisclosed sorts last. */
export function expirySortKey(e: Expiry): string {
  return expiryWindow(e)?.latest ?? '9999-12-31';
}
