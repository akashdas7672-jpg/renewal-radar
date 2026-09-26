import type { DealInput, Figure, Source } from '../schema.ts';
import type { Dataset } from '../lib/load.ts';
import { slugify } from '../lib/names.ts';
import type { QueueItem, QueueSource } from '../collect/queue.ts';

/** Official sources count as a party to the deal; everything else is a news report unless flagged sponsored. */
const OFFICIAL_SOURCE_IDS = new Set(['bcci', 'iplt20', 'wplt20', 'aiff', 'isl', 'premierleague', 'efl', 'wsl', 'ecb', 'spfl', 'bse-announcements']);

export const TODO = 'TODO';

export function sourceKind(s: QueueSource): Source['kind'] {
  if (s.sponsored) return 'sponsored';
  if (s.sourceId === 'bse-announcements') return 'filing';
  if (OFFICIAL_SOURCE_IDS.has(s.sourceId)) return 'party';
  return 'outlet';
}

export function toSources(items: QueueSource[], todayIso: string, startAt = 1): Source[] {
  return items.map((s, i) => ({
    id: `s${startAt + i}`,
    url: s.url,
    outlet: s.outlet,
    headline: s.headline,
    date: s.date,
    kind: sourceKind(s),
    claim: 'confirms',
    paywalled: s.paywalled,
    accessed: todayIso,
  }));
}

/**
 * Build a draft deal from a queue item. Anything the collector couldn't pin
 * down is left as TODO and listed in `missing`; figures always need a person
 * to confirm their basis.
 */
export function draftFromItem(item: QueueItem, ds: Dataset, todayIso: string): { deal: DealInput; missing: string[] } {
  const missing: string[] = [];
  const counterparty = item.facts.orgIds.find((id) => ds.orgs.get(id)?.kind !== 'governing-body') ?? item.facts.orgIds[0];
  const properties = item.facts.propertyIds.length ? item.facts.propertyIds : [];
  const first = properties[0] ? ds.properties.get(properties[0]) : undefined;
  if (!counterparty) missing.push('counterparty');
  if (!properties.length) missing.push('properties');
  if (!first) missing.push('country/sport/competition/gender');
  const seller = first?.owners[0];
  if (!seller) missing.push('seller');
  const dealType = item.facts.dealTypes[0];
  if (!dealType) missing.push('dealType');

  const sources = toSources(item.sources, todayIso);
  const bySourceUrl = new Map(sources.map((s) => [s.url, s.id]));
  const figures: Figure[] = item.facts.amounts.map((a, i) => ({
    id: `f${i + 1}`,
    stated: a.stated,
    amount: a.amount,
    currency: a.currency,
    basis: 'total',
    form: 'unspecified',
    producedBy: sources[0]?.kind === 'sponsored' ? 'sponsored' : sources[0]?.kind === 'party' ? 'party' : 'outlet',
    producer: sources[0]?.outlet ?? TODO,
    sourceIds: [bySourceUrl.get(item.sources[0]!.url) ?? 's1'],
    note: `${TODO}: confirm basis (total / per-year / per-season / per-match), term and which source printed it`,
  }));
  if (figures.length) missing.push('figures (confirm basis)');

  const expiryTerm = item.facts.terms.find((t) => t.expiry);
  const announced = [...item.sources.map((s) => s.date)].sort()[0] ?? todayIso;
  const id = slugify([counterparty ?? 'brand', properties[0] ?? 'property', dealType ?? 'deal', announced.slice(0, 4)].join('-'));

  const deal: DealInput = {
    id,
    title: item.sources[0]?.headline ?? TODO,
    status: 'active',
    watchlist: false,
    origin: 'news',
    counterparty: counterparty ?? TODO.toLowerCase(),
    properties: properties.length ? properties : [TODO.toLowerCase()],
    seller: seller ?? TODO.toLowerCase(),
    country: first?.country ?? 'UK',
    sport: first?.sport ?? 'football',
    competition: first?.competition ?? 'premier-league',
    gender: first?.gender ?? 'men',
    dealType: dealType ?? 'official-partner',
    announced,
    termStart: null,
    expiry: expiryTerm?.expiry ?? { precision: 'undisclosed' },
    figures,
    sources,
    rosterSeasons: [],
    replaces: [],
    lastVerified: todayIso,
    notes: item.facts.terms.length ? `Term phrases seen: ${item.facts.terms.map((t) => `“${t.text}”`).join(', ')}.` : '',
    changelog: [{ date: todayIso, type: 'created', note: `Approved from the review queue (${item.sources.map((s) => s.outlet).join(', ')}).` }],
  };
  return { deal, missing };
}

/** Fields whose change on a published record is a correction. */
export const VALUE_FIELDS = ['figures', 'expiry', 'status', 'counterparty', 'properties', 'dealType', 'announced', 'termStart'] as const;

export function changedValueFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return VALUE_FIELDS.filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}
