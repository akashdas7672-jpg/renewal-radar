import { describe, expect, it } from 'vitest';
import { addMonths } from '../src/lib/dates.ts';
import { expiringWithin, expiryLabel, expiryWindow, radarBand, expirySortKey, isPastExpiry } from '../src/lib/expiry.ts';

const TODAY = '2026-09-26';

describe('month arithmetic', () => {
  it('clamps to the end of the month', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29'); // leap year
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });
  it('crosses year boundaries both ways', () => {
    expect(addMonths('2026-09-26', 24)).toBe('2028-09-26');
    expect(addMonths('2026-02-15', -3)).toBe('2025-11-15');
  });
});

describe('expiry windows by precision', () => {
  it('day is a single day', () => {
    expect(expiryWindow({ precision: 'day', value: '2028-03-31' })).toEqual({ earliest: '2028-03-31', latest: '2028-03-31' });
  });
  it('month spans the whole month, including leap Februaries', () => {
    expect(expiryWindow({ precision: 'month', value: '2028-02' })).toEqual({ earliest: '2028-02-01', latest: '2028-02-29' });
  });
  it('year spans the calendar year', () => {
    expect(expiryWindow({ precision: 'year', value: '2027' })).toEqual({ earliest: '2027-01-01', latest: '2027-12-31' });
  });
  it('a split season ends between 1 May and 30 June of its second year', () => {
    expect(expiryWindow({ precision: 'season', value: '2027/28' })).toEqual({ earliest: '2028-05-01', latest: '2028-06-30' });
    expect(expiryWindow({ precision: 'season', value: '2099/00' })).toEqual({ earliest: '2100-05-01', latest: '2100-06-30' });
  });
  it('rejects malformed seasons', () => {
    expect(() => expiryWindow({ precision: 'season', value: '2027/29' })).toThrow();
  });
  it('undisclosed has no window', () => {
    expect(expiryWindow({ precision: 'undisclosed' })).toBeNull();
  });
});

describe('expiring within N months', () => {
  it('an exact date inside the horizon is definite', () => {
    expect(expiringWithin({ precision: 'day', value: '2027-03-01' }, TODAY, 6)).toBe('definite');
  });
  it('an exact date on the horizon counts', () => {
    expect(expiringWithin({ precision: 'day', value: '2027-03-26' }, TODAY, 6)).toBe('definite');
    expect(expiringWithin({ precision: 'day', value: '2027-03-27' }, TODAY, 6)).toBeNull();
  });
  it('a year-only expiry straddling the horizon is only possible', () => {
    expect(expiringWithin({ precision: 'year', value: '2027' }, TODAY, 6)).toBe('possible');
    expect(expiringWithin({ precision: 'year', value: '2027' }, TODAY, 24)).toBe('definite');
  });
  it('a season expiry is definite once the whole end window fits', () => {
    expect(expiringWithin({ precision: 'season', value: '2026/27' }, TODAY, 6)).toBeNull();
    expect(expiringWithin({ precision: 'season', value: '2026/27' }, TODAY, 12)).toBe('definite');
  });
  it('the current month is possible, not definite (it may already have ended)', () => {
    expect(expiringWithin({ precision: 'month', value: '2026-09' }, TODAY, 6)).toBe('possible');
  });
  it('a deal already past its expiry is not on the radar', () => {
    expect(expiringWithin({ precision: 'day', value: '2026-09-01' }, TODAY, 6)).toBeNull();
    expect(isPastExpiry({ precision: 'season', value: '2025/26' }, TODAY)).toBe(true);
  });
  it('undisclosed expiries are never on the radar', () => {
    expect(expiringWithin({ precision: 'undisclosed' }, TODAY, 24)).toBeNull();
  });
});

describe('radar bands', () => {
  it('uses the earliest band the deal could fall in', () => {
    expect(radarBand({ precision: 'year', value: '2027' }, TODAY)).toEqual({ band: 6, certainty: 'possible' });
    expect(radarBand({ precision: 'season', value: '2026/27' }, TODAY)).toEqual({ band: 12, certainty: 'definite' });
    expect(radarBand({ precision: 'day', value: '2028-06-30' }, TODAY)).toEqual({ band: 24, certainty: 'definite' });
    expect(radarBand({ precision: 'year', value: '2030' }, TODAY)).toBeNull();
  });
});

describe('labels and sorting', () => {
  it('labels each precision honestly', () => {
    expect(expiryLabel({ precision: 'day', value: '2028-03-31' })).toBe('31 Mar 2028');
    expect(expiryLabel({ precision: 'month', value: '2028-03' })).toBe('Mar 2028');
    expect(expiryLabel({ precision: 'year', value: '2028' })).toBe('2028 (year only)');
    expect(expiryLabel({ precision: 'season', value: '2027/28' })).toBe('End of 2027/28 season');
    expect(expiryLabel({ precision: 'undisclosed' })).toBe('Multi-year, undisclosed');
  });
  it('sorts undisclosed last', () => {
    const keys = [
      expirySortKey({ precision: 'undisclosed' }),
      expirySortKey({ precision: 'year', value: '2027' }),
      expirySortKey({ precision: 'day', value: '2027-06-01' }),
    ].sort();
    expect(keys).toEqual(['2027-06-01', '2027-12-31', '9999-12-31']);
  });
});
