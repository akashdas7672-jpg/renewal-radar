import type { Deal, Figure, FxTable, Source } from '../schema.ts';
import type { ConfidenceId } from '../taxonomy.ts';
import { annualise, convert } from './currency.ts';

/** Figures within this relative gap are treated as the same number (rounding, "about"). */
export const FIGURE_TOLERANCE = 0.05;

const FIGURE_RANK: Record<Figure['producedBy'], number> = {
  filing: 4,
  party: 3,
  outlet: 2,
  estimate: 1,
  sponsored: 0,
};

export interface ConfidenceResult {
  tag: ConfidenceId;
  reason: string;
  /** Figures that disagree (for Disputed). */
  conflicting: Figure[];
  /** Number of sponsored-content sources attached (always disclosed on the record). */
  sponsoredSources: number;
}

type Comparable = { value: number; key: string } | null;

/** Put a figure on a basis that can be compared with others, in `currency`. */
function comparable(f: Figure, currency: Figure['currency'], fx?: FxTable): Comparable {
  const annual = annualise(f);
  const pick = (value: number, key: string): Comparable => {
    if (f.currency === currency) return { value, key };
    if (!fx) return null;
    return { value: convert(value, f.currency, currency, fx).amount, key };
  };
  if (annual !== null) return pick(annual, 'annual');
  return pick(f.amount, `raw:${f.basis}`);
}

function differ(a: number, b: number): boolean {
  return Math.abs(a - b) / Math.max(a, b) > FIGURE_TOLERANCE;
}

/**
 * Two figures conflict when, in the same currency and on a common basis, they
 * differ by more than the tolerance — or when the same stated amount is given
 * on different bases (e.g. "₹2,129 crore a year" vs "₹2,129 crore over 20 years").
 */
const basisClass = (f: Figure) => (f.basis === 'per-season' ? 'per-year' : f.basis);

export function figuresConflict(a: Figure, b: Figure, fx?: FxTable): boolean {
  if ((a.component ?? '') !== (b.component ?? '')) return false; // different parts of the deal
  // A figure in another currency is almost always an outlet's own conversion, made at
  // a different date's rate; comparing it at today's rate would invent disputes.
  if (a.currency !== b.currency) return false;
  if (basisClass(a) !== basisClass(b) && a.currency === b.currency && !differ(a.amount, b.amount)) return true;
  const ca = comparable(a, a.currency, fx);
  const cb = comparable(b, a.currency, fx);
  if (!ca || !cb || ca.key !== cb.key) return false; // not comparable: don't invent a dispute
  return differ(ca.value, cb.value);
}

export function conflictingFigures(figures: Figure[], fx?: FxTable): Figure[] {
  const bad = new Set<Figure>();
  for (let i = 0; i < figures.length; i++)
    for (let j = i + 1; j < figures.length; j++)
      if (figuresConflict(figures[i]!, figures[j]!, fx)) {
        bad.add(figures[i]!);
        bad.add(figures[j]!);
      }
  return [...bad];
}

function has(sources: Source[], kind: Source['kind']): boolean {
  return sources.some((s) => s.kind === kind);
}

/**
 * Derive the record's confidence tag from its sources and figures.
 * Order: sponsored-only → disputed (existence, then figures) → filed → disclosed
 * → reported → estimate → intent → listed.
 */
export function deriveConfidence(deal: Pick<Deal, 'sources' | 'figures'>, fx?: FxTable): ConfidenceResult {
  const sponsoredSources = deal.sources.filter((s) => s.kind === 'sponsored').length;
  const evidence = deal.sources.filter((s) => s.kind !== 'sponsored');
  const result = (tag: ConfidenceId, reason: string, conflicting: Figure[] = []): ConfidenceResult => ({
    tag,
    reason,
    conflicting,
    sponsoredSources,
  });

  if (evidence.length === 0) return result('sponsored', 'Only sponsored content supports this record.');

  const denies = evidence.filter((s) => s.claim === 'denies');
  const affirms = evidence.filter((s) => s.claim !== 'denies');
  if (denies.length && affirms.length)
    return result('disputed', `${denies.length} source(s) deny what ${affirms.length} other source(s) report.`);

  // Conflicts are judged within the most authoritative group of figures present.
  const figures = deal.figures.filter((f) => f.producedBy !== 'sponsored');
  if (figures.length > 1) {
    const top = Math.max(...figures.map((f) => FIGURE_RANK[f.producedBy]));
    const topGroup = figures.filter((f) => FIGURE_RANK[f.producedBy] === top);
    const conflicts = conflictingFigures(topGroup, fx);
    if (conflicts.length) return result('disputed', 'Sources give conflicting figures.', conflicts);
  }

  const confirming = evidence.filter((s) => s.claim === 'confirms');
  if (has(confirming, 'filing')) return result('filed', 'Supported by a regulatory or stock-exchange filing.');
  if (has(confirming, 'party')) return result('disclosed', 'Announced or confirmed by a party to the deal.');
  if (has(confirming, 'outlet')) return result('reported', 'Reported by a named outlet; not confirmed by a party.');
  if (has(confirming, 'estimate')) return result('estimate', 'Terms come from a third-party estimate.');
  if (evidence.some((s) => s.claim === 'intent')) return result('intent', 'Sources describe a stated plan, not a signed deal.');
  return result('listed', 'Sponsor appears on an official partner list; no terms published.');
}
