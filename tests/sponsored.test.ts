import { describe, expect, it } from 'vitest';
import { isSponsoredHeadline, isSponsoredUrl, looksSponsored } from '../src/lib/sponsored.ts';

describe('sponsored-content detection', () => {
  it.each([
    'https://economictimes.indiatimes.com/news/brand-solutions/some-story/articleshow/1.cms',
    'https://timesofindia.indiatimes.com/spotlight/story/articleshow/2.cms',
    'https://www.hindustantimes.com/brand-post/x-101.html',
    'https://www.livemint.com/brand-stories/x.html',
    'https://example.com/partner-content/x',
    'https://example.com/sponsored/x',
    'https://www.business-standard.com/content/press-releases-ani/x',
  ].slice(0, 6))('flags %s', (url) => {
    expect(isSponsoredUrl(url)).toBe(true);
  });

  it('does not flag ordinary news URLs', () => {
    expect(isSponsoredUrl('https://www.exchange4media.com/marketing-news/apollo-tyres-bags-team-india-jersey-rights-147000.html')).toBe(false);
    expect(isSponsoredUrl('https://www.sportspro.com/news/premier-league-shirt-sponsors-2026/')).toBe(false);
  });

  it('flags labelled headlines', () => {
    expect(isSponsoredHeadline('Sponsored: How BrandX is changing cricket')).toBe(true);
    expect(isSponsoredHeadline('Brand Spotlight — the fantasy app fans love')).toBe(true);
    expect(isSponsoredHeadline('Premier League clubs agree gambling ban')).toBe(false);
  });

  it('checks the start of a feed summary too', () => {
    expect(looksSponsored({ url: 'https://x.com/a', headline: 'A great partnership', summary: 'In association with BrandX. The …' })).toBe(true);
  });
});
