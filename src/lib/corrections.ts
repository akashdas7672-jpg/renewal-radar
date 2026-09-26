import type { Dataset } from './load.ts';
import { formatDate } from './dates.ts';

function show(v: unknown): string {
  if (v === undefined) return '—';
  return typeof v === 'string' ? v : JSON.stringify(v);
}

/** CORRECTIONS.md is generated from `correction` changelog entries so it can never drift. */
export function correctionEntries(ds: Dataset) {
  return ds.deals
    .flatMap((d) => d.changelog.filter((e) => e.type === 'correction').map((e) => ({ deal: d, entry: e })))
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || a.deal.id.localeCompare(b.deal.id));
}

export function renderCorrections(ds: Dataset): string {
  const rows = correctionEntries(ds);
  const lines = [
    '# Corrections',
    '',
    'Every change to a published value is listed here, newest first. This file is generated from the',
    '`correction` entries in each deal\'s change log (`npm run corrections`); CI fails if it is out of date.',
    'Git history holds the full audit trail.',
    '',
  ];
  if (!rows.length) {
    lines.push('No corrections yet.', '');
    return lines.join('\n');
  }
  for (const { deal, entry } of rows) {
    lines.push(`## ${formatDate(entry.date)} — ${deal.title}`);
    lines.push('');
    lines.push(`- Record: \`${deal.id}\``);
    if (entry.field) lines.push(`- Field: \`${entry.field}\``);
    if (entry.from !== undefined || entry.to !== undefined) lines.push(`- Was: ${show(entry.from)}`, `- Now: ${show(entry.to)}`);
    lines.push(`- Why: ${entry.note}`);
    lines.push('');
  }
  return lines.join('\n');
}
