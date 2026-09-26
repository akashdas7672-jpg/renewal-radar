/**
 * CI guard: a published value may only change with a change-log entry.
 * Compares every deal that exists at BASE_REF (default origin/main, else HEAD~1)
 * with the working tree. Figures, expiry, parties, deal type or dates changing
 * need a new `correction` entry naming the field; a status change needs any new entry.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { VALUE_FIELDS } from '../src/review/draft.ts';

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

const base = process.env.BASE_REF ?? (git(['rev-parse', '--verify', 'origin/main']) ? 'origin/main' : 'HEAD~1');
if (!git(['rev-parse', '--verify', base])) {
  console.log(`No base ref (${base}); nothing to compare.`);
  process.exit(0);
}

const problems: string[] = [];
let compared = 0;
for (const file of readdirSync('data/deals').filter((f) => f.endsWith('.json'))) {
  const before = git(['show', `${base}:data/deals/${file}`]);
  if (!before) continue; // new record
  compared++;
  const a = JSON.parse(before) as Record<string, unknown> & { changelog: Array<Record<string, unknown>> };
  const b = JSON.parse(readFileSync(`data/deals/${file}`, 'utf8')) as typeof a;
  const newEntries = b.changelog.slice(a.changelog.length);
  for (const field of VALUE_FIELDS) {
    if (JSON.stringify(a[field]) === JSON.stringify(b[field])) continue;
    const ok =
      field === 'status'
        ? newEntries.length > 0
        : newEntries.some((e) => e.type === 'correction' && e.field === field) || newEntries.some((e) => e.type === 'update' && e.field === field && field === 'figures' && (b[field] as unknown[]).length > (a[field] as unknown[]).length && JSON.stringify((b[field] as unknown[]).slice(0, (a[field] as unknown[]).length)) === JSON.stringify(a[field]));
    if (!ok) problems.push(`${file}: "${field}" changed without a change-log entry (corrections need type "correction" and field "${field}")`);
  }
  if (b.changelog.length < a.changelog.length || JSON.stringify(b.changelog.slice(0, a.changelog.length)) !== JSON.stringify(a.changelog))
    problems.push(`${file}: change log entries were edited or removed; it is append-only`);
}
for (const p of problems) console.error(p);
console.log(`Compared ${compared} published deals against ${base}: ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
