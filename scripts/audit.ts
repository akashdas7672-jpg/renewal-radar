/**
 * npx tsx scripts/audit.ts — editorial audit list (not a CI gate): things a
 * person should look at before launch or after a big backfill.
 */
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import { deriveConfidence } from '../src/lib/confidence.ts';

const ds = loadDatasetOrThrow();
const out: Record<string, string[]> = {};
const flag = (k: string, v: string) => (out[k] ??= []).push(v);

const seen = new Map<string, string>();
for (const d of ds.deals) {
  const conf = deriveConfidence(d, ds.fx).tag;
  if (d.sources.some((s) => /wikipedia\.org|google\.|bing\.com|duckduckgo/.test(s.url))) flag('Source is Wikipedia or a search engine (not allowed)', d.id);
  if (d.sources.length === 1) flag('Single source', `${d.id} (${d.sources[0]!.outlet}, ${d.sources[0]!.kind})`);
  if (d.sources.every((s) => s.kind === 'listing') && d.origin === 'news') flag('News record resting only on a listing', d.id);
  for (const f of d.figures) if (f.basis === 'total' && !f.termYears && d.dealType !== 'ownership') flag('Total figure without a term', `${d.id} ${f.stated}`);
  if (/deriv|reading|infer|assum/i.test(`${d.expiry.note ?? ''} ${d.notes}`)) flag('Expiry or terms derived (check wording)', `${d.id}: ${d.expiry.precision} ${'value' in d.expiry ? d.expiry.value : ''} — ${d.expiry.note ?? ''}`);
  if (d.sources.some((s) => s.date === s.accessed && s.kind !== 'listing')) flag('Source dated on access day (no publication date found)', d.id);
  const key = `${d.counterparty}|${[...d.properties].sort().join(',')}|${d.dealType}`;
  if (seen.has(key) && d.status === 'active') flag('Possible duplicate', `${d.id} ~ ${seen.get(key)}`);
  if (d.status === 'active') seen.set(key, d.id);
  if (conf === 'disputed') flag('Disputed', d.id);
  if (conf === 'sponsored') flag('Sponsored content only', d.id);
}
for (const o of ds.orgs.values()) {
  if (o.country === 'XX') flag('Org HQ unknown', o.id);
  if (o.category === 'other') flag('Org category "other"', o.id);
}
for (const [k, v] of Object.entries(out)) {
  console.log(`\n## ${k} (${v.length})`);
  for (const x of v) console.log(`- ${x}`);
}
