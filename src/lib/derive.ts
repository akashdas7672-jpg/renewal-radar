/**
 * Derived, presentation-ready views of the public dataset. Shared by the site
 * and the brief so both say exactly the same thing. Reads only the public
 * dataset — never the private lead file.
 */
import type { Deal, Figure, Org, Property, RiskFlag } from '../schema.ts';
import { BRAND_CATEGORIES, GAMBLING_CATEGORIES, competition, type BrandCategoryId } from '../taxonomy.ts';
import { deriveConfidence, type ConfidenceResult } from './confidence.ts';
import { annualise, basisLabel, convert, formatAmount } from './currency.ts';
import { expiryLabel, radarBand, isPastExpiry, type Certainty, type RadarBand } from './expiry.ts';
import { seasonSpan } from './rosters.ts';
import type { Dataset } from './load.ts';

export interface DealView {
  deal: Deal;
  org: Org;
  properties: Property[];
  seller: Org | undefined;
  confidence: ConfidenceResult;
  category: BrandCategoryId;
  risk: RiskFlag[];
  women: boolean;
  corridor: 'in-to-uk' | 'uk-to-in' | null;
  headline: Figure | null;
  valueText: string;
  annualGbp: number | null;
  expiryText: string;
  radar: { band: RadarBand; certainty: Certainty } | null;
  expiredByDate: boolean;
  replaces: Deal[];
  replacedBy: Deal[];
  replacedGambling: Deal[];
  span: { first: string; last: string } | null;
}

const PRODUCER_RANK: Record<Figure['producedBy'], number> = { filing: 4, party: 3, outlet: 2, estimate: 1, sponsored: 0 };

export function categoryOf(deal: Deal, ds: Dataset): BrandCategoryId {
  return deal.categoryOverride ?? ds.orgs.get(deal.counterparty)?.category ?? 'other';
}

export function isGamblingDeal(deal: Deal, ds: Dataset): boolean {
  return GAMBLING_CATEGORIES.includes(categoryOf(deal, ds));
}

export function categoryLabel(id: string): string {
  return BRAND_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

/** The figure to lead with: most authoritative producer, then the latest source. */
export function headlineFigure(deal: Deal): Figure | null {
  if (!deal.figures.length) return null;
  const date = (f: Figure) => f.sourceIds.map((id) => deal.sources.find((s) => s.id === id)?.date ?? '').sort().pop() ?? '';
  return [...deal.figures].sort((a, b) => PRODUCER_RANK[b.producedBy] - PRODUCER_RANK[a.producedBy] || date(b).localeCompare(date(a)))[0]!;
}

export function figureText(f: Figure): string {
  return `${formatAmount(f.amount, f.currency)} ${basisLabel(f)}`;
}

export function producerNote(f: Figure): string {
  switch (f.producedBy) {
    case 'estimate':
      return `Third-party estimate (${f.producer})`;
    case 'sponsored':
      return `From sponsored content (${f.producer})`;
    case 'filing':
      return `Filed (${f.producer})`;
    case 'party':
      return `Disclosed by ${f.producer}`;
    case 'outlet':
      return `Reported by ${f.producer}`;
  }
}

export function valueText(deal: Deal, confidence: ConfidenceResult): string {
  if (confidence.tag === 'disputed' && confidence.conflicting.length > 1)
    return `Disputed: ${confidence.conflicting.map(figureText).join(' vs ')}`;
  const f = headlineFigure(deal);
  if (!f) return 'Undisclosed';
  const suffix = f.producedBy === 'estimate' ? ' (estimate)' : f.producedBy === 'sponsored' ? ' (sponsored content)' : '';
  return `${figureText(f)}${suffix}`;
}

export function buildViews(ds: Dataset, todayIso: string): DealView[] {
  const byId = new Map(ds.deals.map((d) => [d.id, d]));
  const replacedBy = new Map<string, Deal[]>();
  for (const d of ds.deals) for (const r of d.replaces) replacedBy.set(r, [...(replacedBy.get(r) ?? []), d]);

  return ds.deals.map((deal) => {
    const org = ds.orgs.get(deal.counterparty)!;
    const properties = deal.properties.map((p) => ds.properties.get(p)!).filter(Boolean);
    const confidence = deriveConfidence(deal, ds.fx);
    const headline = headlineFigure(deal);
    const annual = headline ? annualise(headline) : null;
    const replaces = deal.replaces.map((id) => byId.get(id)!).filter(Boolean);
    const orgCountry = org?.country;
    const corridor =
      orgCountry === 'IN' && deal.country === 'UK' ? 'in-to-uk' : orgCountry === 'UK' && deal.country === 'IN' ? 'uk-to-in' : null;
    return {
      deal,
      org,
      properties,
      seller: ds.orgs.get(deal.seller),
      confidence,
      category: categoryOf(deal, ds),
      risk: org?.risk ?? [],
      women: deal.gender !== 'men',
      corridor,
      headline,
      valueText: valueText(deal, confidence),
      annualGbp: headline && annual !== null ? convert(annual, headline.currency, 'GBP', ds.fx).amount : null,
      expiryText: expiryLabel(deal.expiry),
      radar: deal.status === 'active' || deal.status === 'intent' ? radarBand(deal.expiry, todayIso) : null,
      expiredByDate: isPastExpiry(deal.expiry, todayIso),
      replaces,
      replacedBy: replacedBy.get(deal.id) ?? [],
      replacedGambling: replaces.filter((r) => isGamblingDeal(r, ds)),
      span: seasonSpan(deal),
    };
  });
}

export interface ReplacementGroup {
  key: string;
  label: string;
  country: string;
  sport: string;
  /** Replacement deals, one per new sponsor slot. */
  deals: DealView[];
  byCategory: Array<{ category: BrandCategoryId; count: number }>;
  /** Gambling/gaming deals that ended with nothing recorded in their place. */
  unfilled: Deal[];
}

/** What replaced gambling and real-money-gaming money, by country and sport. */
export function replacementGroups(views: DealView[], ds: Dataset): ReplacementGroup[] {
  const groups = new Map<string, ReplacementGroup>();
  const key = (country: string, sport: string) => `${country}-${sport}`;
  const ensure = (country: string, sport: string) => {
    const k = key(country, sport);
    if (!groups.has(k))
      groups.set(k, { key: k, label: `${country === 'IN' ? 'India' : 'UK'} · ${sport[0]!.toUpperCase()}${sport.slice(1)}`, country, sport, deals: [], byCategory: [], unfilled: [] });
    return groups.get(k)!;
  };
  for (const v of views) {
    if (v.deal.watchlist || !v.replacedGambling.length) continue;
    ensure(v.deal.country, v.deal.sport).deals.push(v);
  }
  const replaced = new Set(views.flatMap((v) => v.deal.replaces));
  for (const d of ds.deals) {
    if (d.watchlist || !isGamblingDeal(d, ds)) continue;
    if ((d.status === 'terminated' || d.status === 'expired') && !replaced.has(d.id)) ensure(d.country, d.sport).unfilled.push(d);
  }
  for (const g of groups.values()) {
    const counts = new Map<BrandCategoryId, number>();
    for (const v of g.deals) counts.set(v.category, (counts.get(v.category) ?? 0) + 1);
    g.byCategory = [...counts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
  }
  const order = ['IN-cricket', 'IN-football', 'UK-football', 'UK-cricket'];
  return [...groups.values()].sort((a, b) => (order.indexOf(a.key) + 99) % 99 - (order.indexOf(b.key) + 99) % 99 || a.key.localeCompare(b.key));
}

export function competitionName(id: string): string {
  return competition(id).short;
}

export function dealName(v: DealView): string {
  return `${v.org?.name ?? v.deal.counterparty} → ${v.properties.map((p) => p.name).join(', ')}`;
}
