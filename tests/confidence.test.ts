import { describe, expect, it } from 'vitest';
import { deriveConfidence, figuresConflict } from '../src/lib/confidence.ts';
import { FX, fig, src } from './helpers.ts';

describe('confidence derivation', () => {
  it('a filing outranks everything else', () => {
    const r = deriveConfidence({ sources: [src('s1', 'outlet'), src('s2', 'filing'), src('s3', 'party')], figures: [] });
    expect(r.tag).toBe('filed');
  });

  it('a party release beats a news report', () => {
    expect(deriveConfidence({ sources: [src('s1', 'outlet'), src('s2', 'party')], figures: [] }).tag).toBe('disclosed');
  });

  it('news report only → reported', () => {
    expect(deriveConfidence({ sources: [src('s1', 'outlet')], figures: [] }).tag).toBe('reported');
  });

  it('third-party estimate only → estimate', () => {
    expect(deriveConfidence({ sources: [src('s1', 'estimate')], figures: [] }).tag).toBe('estimate');
  });

  it('official partner list only → listed, no terms', () => {
    expect(deriveConfidence({ sources: [src('s1', 'listing')], figures: [] }).tag).toBe('listed');
  });

  it('a listing plus a news report is reported', () => {
    expect(deriveConfidence({ sources: [src('s1', 'listing'), src('s2', 'outlet')], figures: [] }).tag).toBe('reported');
  });

  it('only sponsored content → sponsored, and it is counted', () => {
    const r = deriveConfidence({ sources: [src('s1', 'sponsored'), src('s2', 'sponsored')], figures: [] });
    expect(r.tag).toBe('sponsored');
    expect(r.sponsoredSources).toBe(2);
  });

  it('sponsored content never upgrades or downgrades a record, but is still counted', () => {
    const r = deriveConfidence({ sources: [src('s1', 'outlet'), src('s2', 'sponsored')], figures: [] });
    expect(r.tag).toBe('reported');
    expect(r.sponsoredSources).toBe(1);
  });

  it('a stated plan with no confirmation → stated intent', () => {
    const r = deriveConfidence({ sources: [src('s1', 'party', { claim: 'intent' }), src('s2', 'outlet', { claim: 'intent' })], figures: [] });
    expect(r.tag).toBe('intent');
  });

  it('a denial against a report → disputed', () => {
    const r = deriveConfidence({ sources: [src('s1', 'outlet'), src('s2', 'party', { claim: 'denies' })], figures: [] });
    expect(r.tag).toBe('disputed');
  });

  it('same amount reported per year by one outlet and as a 20-year total by another → disputed (the Genius Sports case)', () => {
    const r = deriveConfidence(
      {
        sources: [src('s1', 'outlet'), src('s2', 'outlet')],
        figures: [
          fig('f1', '₹2,129 crore per year', 21_290_000_000, { basis: 'per-year', sourceIds: ['s1'] }),
          fig('f2', '₹2,129 crore over 20 years', 21_290_000_000, { basis: 'total', termYears: 20, sourceIds: ['s2'] }),
        ],
      },
      FX,
    );
    expect(r.tag).toBe('disputed');
    expect(r.conflicting.map((f) => f.id).sort()).toEqual(['f1', 'f2']);
  });

  it('rounding differences are not a dispute', () => {
    const r = deriveConfidence({
      sources: [src('s1', 'outlet'), src('s2', 'outlet')],
      figures: [
        fig('f1', '₹579 crore', 5_790_000_000, { sourceIds: ['s1'] }),
        fig('f2', '₹580 crore', 5_800_000_000, { sourceIds: ['s2'] }),
      ],
    });
    expect(r.tag).toBe('reported');
  });

  it('a lower-authority figure does not dispute a filed one', () => {
    const r = deriveConfidence({
      sources: [src('s1', 'filing'), src('s2', 'outlet')],
      figures: [
        fig('f1', '£40m', 40e6, { currency: 'GBP', producedBy: 'filing', sourceIds: ['s1'] }),
        fig('f2', '£60m', 60e6, { currency: 'GBP', producedBy: 'outlet', sourceIds: ['s2'] }),
      ],
    });
    expect(r.tag).toBe('filed');
  });

  it('two outlets far apart on the same basis → disputed', () => {
    const r = deriveConfidence({
      sources: [src('s1', 'outlet'), src('s2', 'outlet')],
      figures: [
        fig('f1', '£40m a year', 40e6, { currency: 'GBP', basis: 'per-year', sourceIds: ['s1'] }),
        fig('f2', '£60m a year', 60e6, { currency: 'GBP', basis: 'per-year', sourceIds: ['s2'] }),
      ],
    });
    expect(r.tag).toBe('disputed');
  });

  it('figures in different currencies are never compared (they are usually an outlet’s conversion)', () => {
    const inr = fig('f1', '₹125 crore a year', 1.25e9, { basis: 'per-year' });
    const usd = fig('f2', 'US$14.7m a year', 14.7e6, { currency: 'USD', basis: 'per-year' });
    const gbpFar = fig('f3', '£20m', 20e6, { currency: 'GBP', basis: 'per-year' });
    expect(figuresConflict(inr, usd, FX)).toBe(false);
    expect(figuresConflict(inr, gbpFar, FX)).toBe(false);
  });

  it('per-year and per-season are the same basis', () => {
    const a = fig('f1', '£5m a season', 5e6, { currency: 'GBP', basis: 'per-season' });
    const b = fig('f2', '£5m a year', 5e6, { currency: 'GBP', basis: 'per-year' });
    expect(figuresConflict(a, b)).toBe(false);
  });

  it('figures for different components of a deal (home vs away) are never compared', () => {
    const home = fig('f1', '₹3 crore per home match', 30_000_000, { basis: 'per-match', component: 'home match' });
    const away = fig('f2', '₹1 crore per away match', 10_000_000, { basis: 'per-match', component: 'away match' });
    const home2 = fig('f3', 'Rs 4 crore per game', 40_000_000, { basis: 'per-match', component: 'home match' });
    expect(figuresConflict(home, away)).toBe(false);
    expect(figuresConflict(home, home2)).toBe(true);
  });

  it('figures that cannot be put on a common basis are not invented into a dispute', () => {
    const perMatch = fig('f1', '₹4.5 crore per match', 45_000_000, { basis: 'per-match' });
    const total = fig('f2', '₹579 crore', 5_790_000_000, { basis: 'total' });
    expect(figuresConflict(perMatch, total)).toBe(false);
  });
});
