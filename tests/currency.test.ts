import { describe, expect, it } from 'vitest';
import { annualise, convert, describeConversion, formatAmount, parseAmount, parseAmounts, rateBetween } from '../src/lib/currency.ts';
import { FX } from './helpers.ts';

describe('parsing published amounts', () => {
  it.each([
    ['₹2,129 crore', 21_290_000_000, 'INR'],
    ['Rs 358 crore', 3_580_000_000, 'INR'],
    ['Rs. 1.5 crore', 15_000_000, 'INR'],
    ['INR 579 crore', 5_790_000_000, 'INR'],
    ['₹48,390 crore', 483_900_000_000, 'INR'],
    ['₹1.2 lakh crore', 1_200_000_000_000, 'INR'],
    ['₹50 lakh', 5_000_000, 'INR'],
    ['£40m', 40_000_000, 'GBP'],
    ['£6.7bn', 6_700_000_000, 'GBP'],
    ['£1.5 million', 1_500_000, 'GBP'],
    ['US$5bn', 5_000_000_000, 'USD'],
    ['$5 billion', 5_000_000_000, 'USD'],
    ['€10m', 10_000_000, 'EUR'],
  ])('%s', (text, amount, currency) => {
    expect(parseAmount(`a deal worth ${text} was signed`)).toMatchObject({ amount, currency });
  });

  it('keeps the verbatim stated string', () => {
    expect(parseAmount('worth ₹2,129 crore a year')?.stated).toBe('₹2,129 crore');
  });

  it('finds several amounts', () => {
    expect(parseAmounts('from £40m to £60m').map((a) => a.amount)).toEqual([40e6, 60e6]);
  });

  it('ignores bare numbers', () => {
    expect(parseAmount('20 years and 10 teams')).toBeNull();
  });
});

describe('house-style formatting keeps the original currency', () => {
  it.each([
    [21_290_000_000, 'INR', '₹2,129 crore'],
    [3_580_000_000, 'INR', '₹358 crore'],
    [45_000_000, 'INR', '₹4.5 crore'],
    [5_790_600_000, 'INR', '₹579.06 crore'],
    [40_250_000, 'GBP', '£40.25m'],
    [5_000_000, 'INR', '₹50 lakh'],
    [1_200_000_000_000, 'INR', '₹1.2 lakh crore'],
    [40_000_000, 'GBP', '£40m'],
    [6_700_000_000, 'GBP', '£6.7bn'],
    [2_500_000, 'GBP', '£2.5m'],
    [250_000, 'GBP', '£250,000'],
    [5_000_000_000, 'USD', 'US$5bn'],
    [10_000_000, 'EUR', '€10m'],
  ] as const)('%d %s → %s', (amount, currency, expected) => {
    expect(formatAmount(amount, currency)).toBe(expected);
  });

  it('round-trips parse → format for common forms', () => {
    for (const s of ['₹2,129 crore', '£40m', 'US$5bn', '€10m']) {
      const p = parseAmount(s)!;
      expect(formatAmount(p.amount, p.currency)).toBe(s);
    }
  });
});

describe('conversion is dated and labelled', () => {
  it('uses the reference rate directly when one exists', () => {
    const r = rateBetween('EUR', 'GBP', FX);
    expect(r.rate).toBe(0.86045);
    expect(r.derived).toBe(false);
    expect(r.date).toBe('2026-09-25');
  });

  it('derives cross rates via EUR and says so', () => {
    const c = convert(21_290_000_000, 'INR', 'GBP', FX);
    expect(c.derived).toBe(true);
    expect(c.reference).toMatch(/cross rate via EUR/);
    expect(c.amount).toBeCloseTo((21_290_000_000 / 109.2605) * 0.86045, 0);
  });

  it('describes the rate and date alongside the converted amount', () => {
    const text = describeConversion(convert(21_290_000_000, 'INR', 'GBP', FX));
    expect(text).toMatch(/^≈ £167\.66m at £1 = ₹126\.98 \(ECB euro reference rates \(cross rate via EUR\), 25 Sep 2026\)$/);
  });

  it('identity conversion has rate 1', () => {
    expect(convert(5, 'GBP', 'GBP', FX).amount).toBe(5);
  });
});

describe('annualising', () => {
  it('divides totals by a stated term only', () => {
    expect(annualise({ amount: 100, basis: 'total', termYears: 4 })).toBe(25);
    expect(annualise({ amount: 100, basis: 'total' })).toBeNull();
  });
  it('per-match needs both matches and term', () => {
    expect(annualise({ amount: 10, basis: 'per-match', matches: 20, termYears: 2 })).toBe(100);
    expect(annualise({ amount: 10, basis: 'per-match' })).toBeNull();
  });
});
