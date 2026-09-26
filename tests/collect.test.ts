import { describe, expect, it } from 'vitest';
import { crawlDelaySeconds, isAllowed, parseRobots, policyFromResponse } from '../src/collect/robots.ts';
import { keywordFilter } from '../src/collect/filter.ts';
import { appearsVerbatim, extractFacts } from '../src/collect/extract.ts';
import { parseFeed } from '../src/collect/feed.ts';
import { extractWithLlm, guardVerbatim, type LlmClientLike } from '../src/collect/llm.ts';
import { buildAliasIndex } from '../src/lib/names.ts';
import { draftFromItem, sourceKind, changedValueFields } from '../src/review/draft.ts';
import { dataset, org, team } from './helpers.ts';

const TOKEN = 'renewalradarbot';

describe('robots.txt', () => {
  const robots = `
User-agent: *
Disallow: /search/
Disallow: /*?s=
Allow: /search/allowed-page
Crawl-delay: 5

User-agent: RenewalRadarBot
Disallow: /private/

User-agent: GPTBot
Disallow: /
`;
  const policy = { kind: 'rules' as const, groups: parseRobots(robots) };

  it('uses our own group when one names us, instead of *', () => {
    expect(isAllowed(policy, TOKEN, '/private/x')).toBe(false);
    expect(isAllowed(policy, TOKEN, '/search/x')).toBe(true); // * rules don't apply once we have our own group
  });
  it('applies * rules with wildcards and longest-match', () => {
    expect(isAllowed(policy, 'otherbot', '/search/x')).toBe(false);
    expect(isAllowed(policy, 'otherbot', '/search/allowed-page')).toBe(true);
    expect(isAllowed(policy, 'otherbot', '/news?s=cricket')).toBe(false);
    expect(isAllowed(policy, 'otherbot', '/news/feed/')).toBe(true);
  });
  it('supports $ anchors', () => {
    const p = { kind: 'rules' as const, groups: parseRobots('User-agent: *\nDisallow: /*.xml$\n') };
    expect(isAllowed(p, TOKEN, '/feed.xml')).toBe(false);
    expect(isAllowed(p, TOKEN, '/feed.xml?x=1')).toBe(true);
  });
  it('reads crawl-delay', () => {
    expect(crawlDelaySeconds(policy, 'otherbot')).toBe(5);
  });
  it('treats a blocked robots.txt (401/403) and server errors as disallow-all, a missing one as allow-all', () => {
    expect(isAllowed(policyFromResponse(403, ''), TOKEN, '/feed/')).toBe(false);
    expect(isAllowed(policyFromResponse(503, ''), TOKEN, '/feed/')).toBe(false);
    expect(isAllowed(policyFromResponse(404, ''), TOKEN, '/feed/')).toBe(true);
  });
  it('an empty Disallow allows everything', () => {
    expect(isAllowed({ kind: 'rules', groups: parseRobots('User-agent: *\nDisallow:\n') }, TOKEN, '/anything')).toBe(true);
  });
});

describe('keyword filter', () => {
  it('keeps deal news about tracked sport', () => {
    expect(keywordFilter('Apollo Tyres bags Team India jersey sponsorship for ₹579 crore').pass).toBe(true);
    expect(keywordFilter('Sunderland name new front-of-shirt sponsor for Premier League return').pass).toBe(true);
  });
  it('drops fantasy tips and previews even when they name sponsors', () => {
    expect(keywordFilter('MI vs CSK Dream11 prediction: fantasy team, playing XI and pitch report').pass).toBe(false);
  });
  it('drops deal news with no tracked context', () => {
    expect(keywordFilter('Acme signs sponsorship deal with regional theatre').pass).toBe(false);
  });
  it('does not treat a bare country name as sport context', () => {
    expect(keywordFilter('Nykaa and L’Oréal join hands to invest in Indian beauty brands in India').pass).toBe(false);
    expect(keywordFilter('The Body Shop’s Diwali campaign in India puts jasmine in the spotlight').pass).toBe(false);
  });
  it('needs a money figure before weak words (exits, renews, signs) count', () => {
    expect(keywordFilter('Sachin Sharma exits LinkedIn after six years in cricket marketing').pass).toBe(false);
    expect(keywordFilter('Club renews cricket deal worth ₹40 crore').pass).toBe(true);
  });
  it('uses dataset names as extra context', () => {
    expect(keywordFilter('Acme signs partnership with Welsh Fire', ['Welsh Fire']).pass).toBe(true);
  });
});

describe('deterministic extraction', () => {
  const orgs = buildAliasIndex([{ id: 'apollo-tyres', name: 'Apollo Tyres' }, { id: 'bcci', name: 'BCCI' }]);
  const props = buildAliasIndex([{ id: 'india-cricket-men', name: 'India men', aliases: ['Team India'] }]);
  const text = 'Apollo Tyres will be Team India’s lead sponsor in a deal worth ₹579 crore, running until March 2028 — a two-and-a-half-year, multi-year arrangement until 2028. It replaces Dream11 as principal sponsor.';
  const f = extractFacts(text, orgs, props);

  it('finds amounts, entities, types and terms — all verbatim', () => {
    expect(f.amounts.map((a) => a.stated)).toEqual(['₹579 crore']);
    expect(f.orgIds).toEqual(['apollo-tyres']);
    expect(f.propertyIds).toEqual(['india-cricket-men']);
    expect(f.dealTypes).toContain('front-of-shirt');
    expect(f.terms.some((t) => t.expiry?.precision === 'year' && t.expiry.value === '2028')).toBe(true);
    expect(f.terms.some((t) => t.expiry?.precision === 'undisclosed')).toBe(true);
    for (const t of f.terms) expect(appearsVerbatim(t.text, text)).toBe(true);
  });

  it('reads split-season expiries and year counts', () => {
    const g = extractFacts('A five-year deal running until the end of the 2029/30 season.', orgs, props);
    expect(g.terms).toEqual(
      expect.arrayContaining([
        { text: 'five-year', years: 5 },
        { text: 'until the end of the 2029/30 season', expiry: { precision: 'season', value: '2029/30' } },
      ]),
    );
  });
});

describe('LLM extraction is held to the verbatim rule', () => {
  const text = 'Genius Sports has submitted a proposal worth ₹2,129 crore for the Indian Super League commercial rights, according to reports.';
  const fake = (deals: Parameters<typeof guardVerbatim>[0]): LlmClientLike => ({ extract: async () => deals });

  it('keeps values that appear verbatim', async () => {
    const r = await extractWithLlm(
      fake([{ sponsor: 'Genius Sports', property: 'Indian Super League', seller: null, dealTypePhrase: 'commercial rights', amount: '₹2,129 crore', amountBasisPhrase: null, termPhrase: null }]),
      text,
    );
    expect(r).toHaveLength(1);
    expect(r[0]!.dropped).toEqual([]);
    expect(r[0]!.deal.amount).toBe('₹2,129 crore');
  });

  it('drops fields that were paraphrased, converted or invented', async () => {
    const r = await extractWithLlm(
      fake([{ sponsor: 'Genius Sports', property: 'Indian Super League', seller: 'AIFF', dealTypePhrase: 'commercial rights', amount: 'INR 21.29 billion', amountBasisPhrase: 'per year', termPhrase: '20 years' }]),
      text,
    );
    expect(r[0]!.deal.amount).toBeNull();
    expect(r[0]!.deal.seller).toBeNull();
    expect(r[0]!.deal.amountBasisPhrase).toBeNull();
    expect(r[0]!.deal.termPhrase).toBeNull();
    expect(r[0]!.dropped.sort()).toEqual(['amount', 'amountBasisPhrase', 'seller', 'termPhrase']);
  });

  it('drops the whole deal when the parties are not in the text', async () => {
    const r = await extractWithLlm(fake([{ sponsor: 'Dream11', property: 'Indian Super League', seller: null, dealTypePhrase: null, amount: null, amountBasisPhrase: null, termPhrase: null }]), text);
    expect(r).toEqual([]);
  });

  it('tolerates whitespace differences only', () => {
    expect(guardVerbatim([{ sponsor: 'Genius  Sports', property: 'Indian Super\nLeague', seller: null, dealTypePhrase: null, amount: null, amountBasisPhrase: null, termPhrase: null }], text)).toHaveLength(1);
  });
});

describe('feed parsing', () => {
  it('reads RSS items and Atom entries', () => {
    const rss = `<?xml version="1.0"?><rss><channel><item><title><![CDATA[Apollo &amp; BCCI]]></title><link>https://x.com/a</link><pubDate>Tue, 16 Sep 2025 10:00:00 +0530</pubDate><description>&lt;p&gt;Deal worth &#8377;579 crore&lt;/p&gt;</description></item></channel></rss>`;
    const [item] = parseFeed(rss);
    expect(item).toMatchObject({ title: 'Apollo & BCCI', url: 'https://x.com/a', date: '2025-09-16' });
    expect(item!.text).toContain('₹579 crore');
    const atom = `<feed><entry><title>Hello</title><link rel="alternate" href="https://y.com/b"/><updated>2026-01-02T00:00:00Z</updated><summary>s</summary></entry></feed>`;
    expect(parseFeed(atom)[0]).toMatchObject({ title: 'Hello', url: 'https://y.com/b', date: '2026-01-02' });
  });
});

describe('review drafts', () => {
  const ds = dataset([], [org('apollo-tyres'), org('bcci', { kind: 'governing-body' })], [team('india-cricket-men', 'bcci-india', { kind: 'national-team', country: 'IN', sport: 'cricket', owners: ['bcci'] })]);
  const item = {
    id: 'x',
    created: '2026-09-26',
    sources: [
      { url: 'https://www.bcci.tv/a', outlet: 'BCCI', sourceId: 'bcci', headline: 'BCCI announces Apollo Tyres', date: '2025-09-16', paywalled: false, sponsored: false },
      { url: 'https://brand.example/brand-stories/b', outlet: 'Example', sourceId: 'inbox', headline: 'Brand story', date: '2025-09-17', paywalled: false, sponsored: true },
    ],
    facts: { amounts: [{ stated: '₹579 crore', amount: 5.79e9, currency: 'INR' as const }], terms: [], dealTypes: ['front-of-shirt' as const], orgIds: ['bcci', 'apollo-tyres'], propertyIds: ['india-cricket-men'] },
    matches: [],
  };

  it('prefers a non-governing-body brand as counterparty and the owner as seller', () => {
    const { deal, missing } = draftFromItem(item, ds, '2026-09-26');
    expect(deal.counterparty).toBe('apollo-tyres');
    expect(deal.seller).toBe('bcci');
    expect(deal.competition).toBe('bcci-india');
    expect(missing).toEqual(['figures (confirm basis)']);
  });

  it('classifies sources: official → party, flagged → sponsored', () => {
    expect(sourceKind(item.sources[0]!)).toBe('party');
    expect(sourceKind(item.sources[1]!)).toBe('sponsored');
  });

  it('knows which edits are corrections to published values', () => {
    expect(changedValueFields({ figures: [1], notes: 'a' }, { figures: [2], notes: 'b' })).toEqual(['figures']);
    expect(changedValueFields({ notes: 'a' }, { notes: 'b' })).toEqual([]);
  });
});
