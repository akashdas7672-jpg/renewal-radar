import { describe, expect, it } from 'vitest';
import { clusterCandidates, isKnownUrl, matchDeals, normalizeUrl, sameStory, type CandidateLike } from '../src/lib/dedupe.ts';
import { buildAliasIndex, findMentions, normalizeName, resolveName } from '../src/lib/names.ts';
import { deal, src } from './helpers.ts';

const c = (url: string, headline: string, date: string, orgIds: string[] = [], propertyIds: string[] = []): CandidateLike => ({
  url,
  outlet: new URL(url).hostname,
  headline,
  date,
  orgIds,
  propertyIds,
});

describe('name normalisation', () => {
  it('drops legal suffixes, punctuation and accents', () => {
    expect(normalizeName('Apollo Tyres Ltd.')).toBe('apollo tyres');
    expect(normalizeName('Brighton & Hove Albion F.C.')).toBe('brighton and hove albion');
    expect(normalizeName('Erreà')).toBe('errea');
  });
  it('resolves aliases and former names, and refuses ambiguity', () => {
    const idx = buildAliasIndex([
      { id: 'mi-london', name: 'MI London', formerNames: [{ name: 'Oval Invincibles' }] },
      { id: 'dream11', name: 'Dream11', aliases: ['Dream Sports'] },
      { id: 'a', name: 'Rockets' },
      { id: 'b', name: 'Rockets' },
    ]);
    expect(resolveName('Oval Invincibles', idx)).toBe('mi-london');
    expect(resolveName('Dream Sports Pvt Ltd', idx)).toBe('dream11');
    expect(resolveName('Rockets', idx)).toBeNull();
    expect(findMentions('Dream11 exits as MI London sign new partner', idx).sort()).toEqual(['dream11', 'mi-london']);
  });
  it('single-word brand names must match their capitalisation', () => {
    const idx = buildAliasIndex([{ id: 'nothing', name: 'Nothing' }, { id: 'circle', name: 'Circle' }]);
    expect(findMentions('There is nothing to report and the circle is complete', idx)).toEqual([]);
    expect(findMentions('Nothing becomes RCB shirt sponsor; Circle joins Chelsea', idx).sort()).toEqual(['circle', 'nothing']);
  });
});

describe('same story across outlets', () => {
  it('matches the same brand and property within a week', () => {
    const a = c('https://www.exchange4media.com/x', 'Apollo Tyres bags Team India jersey rights', '2025-09-16', ['apollo-tyres'], ['india-cricket-men']);
    const b = c('https://www.afaqs.com/y', 'BCCI names Apollo Tyres new lead sponsor', '2025-09-17', ['apollo-tyres'], ['india-cricket-men']);
    expect(sameStory(a, b)).toBe(true);
  });
  it('does not match the same pair months apart (a renewal is a new story)', () => {
    const a = c('https://a.com/1', 'Brand X renews with Club Y', '2025-09-16', ['x'], ['y']);
    const b = c('https://b.com/2', 'Brand X renews with Club Y', '2026-03-01', ['x'], ['y']);
    expect(sameStory(a, b)).toBe(false);
  });
  it('matches the same brand with a similar headline even when only one story names the property', () => {
    const a = c('https://afaqs.com/1', 'Muthoot Fincorp bags BCCI title sponsorship rights till 2028', '2026-09-25', ['bcci', 'muthoot-fincorp'], ['india-cricket-men']);
    const b = c('https://sportsmint.com/2', 'Muthoot FinCorp bags India home cricket title sponsorship through 2028', '2026-09-26', ['muthoot-fincorp'], []);
    expect(sameStory(a, b)).toBe(true);
  });
  it('falls back to headline similarity when entities are unknown', () => {
    const a = c('https://a.com/1', 'Genius Sports submits proposal for ISL commercial rights', '2025-11-01');
    const b = c('https://b.com/2', 'Genius Sports proposal for ISL commercial rights submitted to AIFF', '2025-11-02');
    const d = c('https://b.com/3', 'Premier League clubs agree kit deals', '2025-11-02');
    expect(sameStory(a, b)).toBe(true);
    expect(sameStory(a, d)).toBe(false);
  });
  it('treats AMP/mobile/www/trailing-slash variants of a URL as one', () => {
    expect(normalizeUrl('https://www.example.com/story/amp/')).toBe(normalizeUrl('https://m.example.com/story'));
  });
  it('clusters transitively and keeps singletons', () => {
    const items = [
      c('https://a.com/1', 'Apollo Tyres Team India jersey', '2025-09-16', ['apollo-tyres'], ['india-cricket-men']),
      c('https://b.com/1', 'Something unrelated entirely', '2025-09-16'),
      c('https://c.com/1', 'Apollo named India sponsor', '2025-09-18', ['apollo-tyres'], ['india-cricket-men']),
    ];
    const groups = clusterCandidates(items);
    expect(groups).toHaveLength(2);
    expect(groups[0]!.map((i) => i.url)).toEqual(['https://a.com/1', 'https://c.com/1']);
  });
});

describe('matching candidates to existing deals', () => {
  const existing = [
    deal('apollo-india', { counterparty: 'apollo-tyres', properties: ['india-cricket-men'], dealType: 'front-of-shirt', sources: [src('s1', 'party', { url: 'https://www.bcci.tv/articles/2025/news/1' })] }),
    deal('apollo-other', { counterparty: 'apollo-tyres', properties: ['some-club'], dealType: 'sleeve' }),
  ];
  it('a URL already cited is an exact duplicate', () => {
    expect(isKnownUrl('https://bcci.tv/articles/2025/news/1/', existing)).toBe('apollo-india');
  });
  it('ranks brand+property+type above brand-only', () => {
    const m = matchDeals(c('https://x.com/1', 'Apollo Tyres', '2025-09-20', ['apollo-tyres'], ['india-cricket-men']), existing);
    expect(m[0]?.dealId).toBe('apollo-india');
    expect(m.map((x) => x.dealId)).not.toContain('apollo-other');
  });
  it('does not match a different brand on the same property', () => {
    expect(matchDeals(c('https://x.com/2', 'Dream11', '2025-09-20', ['dream11'], ['india-cricket-men']), existing)).toEqual([]);
  });
});
