import type { Deal, Figure, FxTable, Org, Property, Source } from '../src/schema.ts';
import type { Dataset } from '../src/lib/load.ts';

export const FX: FxTable = {
  asOf: '2026-09-25',
  reference: 'ECB euro reference rates',
  url: 'https://www.ecb.europa.eu/',
  rates: [
    { base: 'EUR', quote: 'USD', rate: 1.1403, date: '2026-09-25', reference: 'ECB euro reference rate', derived: false },
    { base: 'EUR', quote: 'GBP', rate: 0.86045, date: '2026-09-25', reference: 'ECB euro reference rate', derived: false },
    { base: 'EUR', quote: 'INR', rate: 109.2605, date: '2026-09-25', reference: 'ECB euro reference rate', derived: false },
  ],
};

export function src(id: string, kind: Source['kind'], extra: Partial<Source> = {}): Source {
  return {
    id,
    url: `https://example.com/${id}`,
    outlet: 'Example',
    headline: `Headline ${id}`,
    date: '2026-01-10',
    kind,
    claim: 'confirms',
    paywalled: false,
    accessed: '2026-09-26',
    ...extra,
  };
}

export function fig(id: string, stated: string, amount: number, extra: Partial<Figure> = {}): Figure {
  return {
    id,
    stated,
    amount,
    currency: 'INR',
    basis: 'total',
    form: 'unspecified',
    producedBy: 'outlet',
    producer: 'Example',
    sourceIds: ['s1'],
    ...extra,
  };
}

export function deal(id: string, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    title: id,
    status: 'active',
    watchlist: false,
    origin: 'news',
    counterparty: 'brand-a',
    properties: ['team-a'],
    seller: 'league-org',
    country: 'UK',
    sport: 'football',
    competition: 'premier-league',
    gender: 'men',
    dealType: 'front-of-shirt',
    announced: '2026-06-01',
    termStart: '2026/27',
    expiry: { precision: 'season', value: '2028/29' },
    figures: [],
    sources: [src('s1', 'party')],
    rosterSeasons: ['2026/27'],
    replaces: [],
    lastVerified: '2026-09-26',
    notes: '',
    changelog: [{ date: '2026-09-26', type: 'created', note: 'test' }],
    ...extra,
  };
}

export function org(id: string, extra: Partial<Org> = {}): Org {
  return { id, name: id, aliases: [], kind: 'brand', country: 'UK', category: 'technology', risk: [], ...extra };
}

export function team(id: string, competition: Property['competition'], extra: Partial<Property> = {}): Property {
  return {
    id,
    name: id,
    aliases: [],
    formerNames: [],
    kind: 'team',
    country: 'UK',
    sport: 'football',
    competition,
    gender: 'men',
    owners: [],
    ...extra,
  };
}

export function dataset(deals: Deal[], orgs: Org[] = [], properties: Property[] = []): Dataset {
  return {
    deals,
    orgs: new Map(orgs.map((o) => [o.id, o])),
    properties: new Map(properties.map((p) => [p.id, p])),
    fx: FX,
  };
}
