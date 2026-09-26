import type { Deal } from '../schema.ts';
import { daysBetween } from './dates.ts';
import { jaccard, tokens } from './names.ts';

/** Stories about the same deal from different outlets land within a week of each other. */
export const SAME_STORY_DAYS = 7;
export const TITLE_SIMILARITY = 0.5;

export interface CandidateLike {
  url: string;
  outlet: string;
  headline: string;
  date: string;
  orgIds: string[];
  propertyIds: string[];
  dealType?: string;
}

export function normalizeUrl(u: string): string {
  try {
    const url = new URL(u);
    const host = url.hostname.replace(/^(www|m|amp)\./, '');
    const path = url.pathname.replace(/\/amp\/?$/, '/').replace(/\/+$/, '');
    return `${host}${path}`.toLowerCase();
  } catch {
    return u.trim().toLowerCase();
  }
}

/** Two candidates describe the same story: same brand and property, or near-identical headlines, close in time. */
export function sameStory(a: CandidateLike, b: CandidateLike): boolean {
  if (normalizeUrl(a.url) === normalizeUrl(b.url)) return true;
  if (Math.abs(daysBetween(a.date, b.date)) > SAME_STORY_DAYS) return false;
  const orgOverlap = a.orgIds.some((x) => b.orgIds.includes(x));
  const propOverlap = a.propertyIds.some((x) => b.propertyIds.includes(x));
  const titleSim = jaccard(tokens(a.headline), tokens(b.headline));
  // Entity overlap alone chains unrelated stories that mention the same big names; ask for some headline overlap too.
  if (orgOverlap && (propOverlap ? titleSim > 0 : titleSim >= 0.25)) return true;
  return titleSim >= TITLE_SIMILARITY;
}

/** Group candidates from different outlets that cover the same story (union–find, order-stable). */
export function clusterCandidates<T extends CandidateLike>(items: T[]): T[][] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++)
      if (sameStory(items[i]!, items[j]!)) parent[find(j)] = find(i);
  const groups = new Map<number, T[]>();
  items.forEach((item, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), item]);
  });
  return [...groups.values()];
}

export interface DealMatch {
  dealId: string;
  score: number;
  reasons: string[];
}

/**
 * Existing deals a candidate may duplicate. A URL already cited is a certain
 * match; otherwise the brand must match and the property should.
 */
export function matchDeals(c: CandidateLike, deals: Deal[]): DealMatch[] {
  const url = normalizeUrl(c.url);
  const out: DealMatch[] = [];
  for (const d of deals) {
    const reasons: string[] = [];
    let score = 0;
    if (d.sources.some((s) => normalizeUrl(s.url) === url)) {
      score += 10;
      reasons.push('URL already cited');
    }
    if (c.orgIds.includes(d.counterparty)) {
      score += 3;
      reasons.push('same brand');
      if (c.propertyIds.some((p) => d.properties.includes(p))) {
        score += 2;
        reasons.push('same property');
      }
      if (c.dealType && c.dealType === d.dealType) {
        score += 1;
        reasons.push('same deal type');
      }
    }
    if (score >= 5) out.push({ dealId: d.id, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function isKnownUrl(url: string, deals: Deal[]): string | null {
  const n = normalizeUrl(url);
  return deals.find((d) => d.sources.some((s) => normalizeUrl(s.url) === n))?.id ?? null;
}
