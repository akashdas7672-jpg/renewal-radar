/** Date helpers. All dates are ISO strings (YYYY-MM-DD) handled as UTC calendar days. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function today(): string {
  const fixed = process.env.RR_TODAY;
  if (fixed) return fixed;
  return new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function parts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y: y!, m: m ?? 1, d: d ?? 1 };
}

export function iso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Calendar month addition that clamps to the end of the month (31 Aug + 6 → 28/29 Feb). */
export function addMonths(date: string, n: number): string {
  const { y, m, d } = parts(date);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

export function addDays(date: string, n: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** 26 Sep 2026 / Sep 2026 / 2026, depending on how precise the input is. */
export function formatDate(date: string): string {
  const [y, m, d] = date.split('-');
  if (!m) return y!;
  const mon = MONTHS[Number(m) - 1];
  if (!d) return `${mon} ${y}`;
  return `${Number(d)} ${mon} ${y}`;
}

export function monthName(m1: number): string {
  return MONTHS[m1 - 1]!;
}
