import type { Deal, Property } from '../schema.ts';
import { DEAL_TYPES, type DealTypeId } from '../taxonomy.ts';
import type { Dataset } from './load.ts';

function seasonStart(s: string): number {
  return Number(s.slice(0, 4));
}

export function compareSeasons(a: string, b: string): number {
  return seasonStart(a) - seasonStart(b) || a.length - b.length;
}

/** First and last season the sponsor appears on the property's sponsor list. */
export function seasonSpan(deal: Pick<Deal, 'rosterSeasons'>): { first: string; last: string } | null {
  if (!deal.rosterSeasons.length) return null;
  const sorted = [...deal.rosterSeasons].sort(compareSeasons);
  return { first: sorted[0]!, last: sorted[sorted.length - 1]! };
}

/** Is the deal on the roster for `season`? Falls back to active status when no roster seasons are recorded. */
export function onRoster(deal: Deal, season?: string): boolean {
  if (season && deal.rosterSeasons.length) return deal.rosterSeasons.includes(season);
  return deal.status === 'active';
}

function isTeam(p: Property | undefined): p is Property {
  return !!p && (p.kind === 'team' || p.kind === 'national-team');
}

export interface RosterRow {
  property: Property;
  byType: Array<{ dealType: DealTypeId; deals: Deal[] }>;
}

/** Every team in `competition` with its sponsors grouped by deal type (roster order). */
export function rosterTable(ds: Dataset, competition: string, season: string): RosterRow[] {
  const teams = new Map<string, Property>();
  for (const p of ds.properties.values()) if (p.competition === competition && isTeam(p)) teams.set(p.id, p);
  const deals = ds.deals.filter((d) => d.competition === competition && !d.watchlist && onRoster(d, season));
  for (const d of deals) for (const pid of d.properties) if (isTeam(ds.properties.get(pid))) teams.set(pid, ds.properties.get(pid)!);

  return [...teams.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((property) => {
      const mine = deals.filter((d) => d.properties.includes(property.id));
      const byType = DEAL_TYPES.map((t) => ({ dealType: t.id, deals: mine.filter((d) => d.dealType === t.id) })).filter(
        (g) => g.deals.length,
      );
      return { property, byType };
    });
}

export interface MultiTeamBrand {
  org: string;
  teams: string[];
  deals: string[];
}

/**
 * Brands that sponsor more than one team in the same competition. Counts
 * distinct team properties per counterparty; league-level deals don't count.
 * One multi-property deal counts once per team it covers.
 */
export function multiTeamBrands(ds: Dataset, competition: string, season?: string): MultiTeamBrand[] {
  const byOrg = new Map<string, { teams: Set<string>; deals: Set<string> }>();
  for (const d of ds.deals) {
    if (d.competition !== competition || d.watchlist || !onRoster(d, season)) continue;
    for (const pid of d.properties) {
      if (!isTeam(ds.properties.get(pid))) continue;
      const entry = byOrg.get(d.counterparty) ?? { teams: new Set(), deals: new Set() };
      entry.teams.add(pid);
      entry.deals.add(d.id);
      byOrg.set(d.counterparty, entry);
    }
  }
  return [...byOrg.entries()]
    .filter(([, v]) => v.teams.size > 1)
    .map(([org, v]) => ({ org, teams: [...v.teams].sort(), deals: [...v.deals].sort() }))
    .sort((a, b) => b.teams.length - a.teams.length || a.org.localeCompare(b.org));
}

/** A roster is worth publishing once at least one team in it has a sponsor on record for the season. */
export function rosterHasData(ds: Dataset, competition: string, season: string): boolean {
  return rosterTable(ds, competition, season).some((r) => r.byType.length > 0);
}
