import type { Currency, Figure, FxTable } from '../schema.ts';
import { formatDate } from './dates.ts';

export const CURRENCY_PREFIX: Record<Currency, string> = { INR: '₹', GBP: '£', USD: 'US$', EUR: '€' };

const CRORE = 1e7;
const LAKH = 1e5;

const UNIT_MULTIPLIER: Record<string, number> = {
  'lakh crore': 1e12,
  'lakh-crore': 1e12,
  crore: CRORE,
  crores: CRORE,
  cr: CRORE,
  lakh: LAKH,
  lakhs: LAKH,
  billion: 1e9,
  bn: 1e9,
  b: 1e9,
  million: 1e6,
  mn: 1e6,
  m: 1e6,
  k: 1e3,
  thousand: 1e3,
};

const CURRENCY_TOKENS: Array<[RegExp, Currency]> = [
  [/^(₹|rs\.?|inr)$/i, 'INR'],
  [/^(£|gbp)$/i, 'GBP'],
  [/^(us\$|usd|\$)$/i, 'USD'],
  [/^(€|eur)$/i, 'EUR'],
];

const AMOUNT_RE =
  /(₹|Rs\.?|INR|£|GBP|US\$|USD|\$|€|EUR)\s?(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s?(lakh[\s-]crore|crores?|cr\b|lakhs?|billion|bn\b|million|mn\b|m\b|b\b|k\b|thousand)?/gi;

export interface ParsedAmount {
  stated: string;
  amount: number;
  currency: Currency;
}

function currencyOf(token: string): Currency | null {
  for (const [re, c] of CURRENCY_TOKENS) if (re.test(token)) return c;
  return null;
}

/** Find every currency amount in a string, e.g. "₹2,129 crore" or "£40m". */
export function parseAmounts(text: string): ParsedAmount[] {
  const out: ParsedAmount[] = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const currency = currencyOf(m[1]!);
    if (!currency) continue;
    const n = Number(m[2]!.replace(/,/g, ''));
    if (!Number.isFinite(n) || n <= 0) continue;
    const unit = m[3]?.toLowerCase().replace(/\s+/g, ' ');
    const mult = unit ? (UNIT_MULTIPLIER[unit] ?? 1) : 1;
    out.push({ stated: m[0].trim(), amount: Math.round(n * mult), currency });
  }
  return out;
}

export function parseAmount(text: string): ParsedAmount | null {
  return parseAmounts(text)[0] ?? null;
}

function trimNumber(n: number, maxDecimals: number): string {
  const fixed = n.toFixed(maxDecimals);
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

function group(n: number): string {
  return n.toLocaleString('en-GB', { maximumFractionDigits: 2 });
}

/**
 * House style: rupees in crore/lakh (₹2,129 crore, ₹1.2 lakh crore), other
 * currencies in m/bn (£40m, US$5bn). Never changes the currency, and keeps up
 * to two decimals so a published figure (₹579.06 crore) is never rounded away.
 */
export function formatAmount(amount: number, currency: Currency): string {
  const p = CURRENCY_PREFIX[currency];
  if (currency === 'INR') {
    if (amount >= 1e12) return `${p}${trimNumber(amount / 1e12, 2)} lakh crore`;
    if (amount >= CRORE) return `${p}${group(Number(trimNumber(amount / CRORE, 2)))} crore`;
    if (amount >= LAKH) return `${p}${trimNumber(amount / LAKH, 2)} lakh`;
    return `${p}${group(amount)}`;
  }
  if (amount >= 1e9) return `${p}${trimNumber(amount / 1e9, 2)}bn`;
  if (amount >= 1e6) return `${p}${trimNumber(amount / 1e6, 2)}m`;
  return `${p}${group(amount)}`;
}

export interface Conversion {
  amount: number;
  from: Currency;
  to: Currency;
  rate: number;
  date: string;
  reference: string;
  derived: boolean;
}

/** Units of `to` per 1 unit of `from`, from the dated reference table (cross rates via EUR are labelled derived). */
export function rateBetween(from: Currency, to: Currency, fx: FxTable): Omit<Conversion, 'amount' | 'from' | 'to'> {
  if (from === to) return { rate: 1, date: fx.asOf, reference: fx.reference, derived: false };
  const direct = fx.rates.find((r) => r.base === from && r.quote === to);
  if (direct) return { rate: direct.rate, date: direct.date, reference: direct.reference, derived: direct.derived };
  const inverse = fx.rates.find((r) => r.base === to && r.quote === from);
  if (inverse) return { rate: 1 / inverse.rate, date: inverse.date, reference: inverse.reference, derived: true };
  const viaFrom = fx.rates.find((r) => r.base === 'EUR' && r.quote === from);
  const viaTo = fx.rates.find((r) => r.base === 'EUR' && r.quote === to);
  const eurFrom = from === 'EUR' ? 1 : viaFrom?.rate;
  const eurTo = to === 'EUR' ? 1 : viaTo?.rate;
  if (eurFrom && eurTo) {
    const date = [viaFrom?.date, viaTo?.date].filter(Boolean).sort()[0] ?? fx.asOf;
    return { rate: eurTo / eurFrom, date, reference: `${fx.reference} (cross rate via EUR)`, derived: true };
  }
  throw new Error(`No FX rate for ${from}→${to}`);
}

export function convert(amount: number, from: Currency, to: Currency, fx: FxTable): Conversion {
  const r = rateBetween(from, to, fx);
  return { amount: amount * r.rate, from, to, ...r };
}

/** "≈ £183m at £1 = ₹126.98 (ECB euro reference rates (cross rate via EUR), 25 Sep 2026)" */
export function describeConversion(c: Conversion): string {
  const rateText =
    c.rate < 1
      ? `${CURRENCY_PREFIX[c.to]}1 = ${CURRENCY_PREFIX[c.from]}${trimNumber(1 / c.rate, 2)}`
      : `${CURRENCY_PREFIX[c.from]}1 = ${CURRENCY_PREFIX[c.to]}${trimNumber(c.rate, 4)}`;
  return `≈ ${formatAmount(c.amount, c.to)} at ${rateText} (${c.reference}, ${formatDate(c.date)})`;
}

/** Annualised value where the figure allows it; null when it can't be derived honestly. */
export function annualise(f: Pick<Figure, 'amount' | 'basis' | 'termYears' | 'matches'>): number | null {
  switch (f.basis) {
    case 'per-year':
    case 'per-season':
      return f.amount;
    case 'total':
      return f.termYears ? f.amount / f.termYears : null;
    case 'per-match':
      return f.matches && f.termYears ? (f.amount * f.matches) / f.termYears : null;
  }
}

export function basisLabel(f: Pick<Figure, 'basis' | 'termYears' | 'matches'>): string {
  switch (f.basis) {
    case 'per-year':
      return 'per year';
    case 'per-season':
      return 'per season';
    case 'per-match':
      return 'per match';
    case 'total':
      return f.termYears ? `total over ${trimNumber(f.termYears, 1)} years` : 'total';
  }
}
