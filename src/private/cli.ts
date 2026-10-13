/**
 * npm run leads            — write private/leads-report.md (git-ignored)
 * npm run leads -- --init  — create private/leads.json if it doesn't exist
 *
 * Joins the private lead statuses to the public dataset: every sponsor and
 * property, what they're in, when their deals expire, and your status.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadDatasetOrThrow } from '../lib/load.ts';
import { expiryLabel, expirySortKey, radarBand } from '../lib/expiry.ts';
import { today } from '../lib/dates.ts';
import { leadsPath, loadLeads, type LeadEntry } from './leads.ts';

const todayIso = today();
const path = leadsPath();

if (process.argv.includes('--init')) {
  if (existsSync(path)) {
    console.log(`${path} already exists — not touching it.`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    const example: { leads: LeadEntry[] } = {
      leads: [{ id: 'example-org-id', kind: 'org', status: 'new', product: 'sponsor-proof', nextStep: 'Replace with a real org or property id from data/', updated: todayIso }],
    };
    writeFileSync(path, JSON.stringify(example, null, 2) + '\n');
    console.log(`Created ${path} (git-ignored). Add one entry per sponsor or property you're tracking.`);
  }
  process.exit(0);
}

const ds = loadDatasetOrThrow();
const leads = loadLeads(path);
interface Row { id: string; kind: 'org' | 'property'; name: string; deals: string[]; nextExpiry: string; band: string; lead?: LeadEntry }
const rows = new Map<string, Row>();
const add = (id: string, kind: Row['kind'], name: string, dealId: string, e: Parameters<typeof expiryLabel>[0]) => {
  const r = rows.get(id) ?? { id, kind, name, deals: [], nextExpiry: '9999-12-31', band: '' };
  r.deals.push(dealId);
  const key = expirySortKey(e);
  if (key < r.nextExpiry && key >= todayIso) {
    r.nextExpiry = key;
    const b = radarBand(e, todayIso);
    r.band = b ? `≤${b.band}m (${b.certainty})` : expiryLabel(e);
  }
  rows.set(id, r);
};
for (const d of ds.deals.filter((x) => x.status === 'active' || x.status === 'intent' || x.status === 'proposed')) {
  add(d.counterparty, 'org', ds.orgs.get(d.counterparty)?.name ?? d.counterparty, d.id, d.expiry);
  for (const p of d.properties) add(p, 'property', ds.properties.get(p)?.name ?? p, d.id, d.expiry);
}
for (const r of rows.values()) {
  const lead = leads.get(r.id);
  if (lead) r.lead = lead;
}
const sorted = [...rows.values()].sort((a, b) => a.nextExpiry.localeCompare(b.nextExpiry) || a.name.localeCompare(b.name));
const unknown = [...leads.keys()].filter((id) => !rows.has(id) && !ds.orgs.has(id) && !ds.properties.has(id));

const lines = [
  `# Leads report — ${todayIso}`,
  '',
  'PRIVATE. Generated from private/leads.json joined to the public dataset. Never commit or publish.',
  '',
  '| Name | Kind | Deals | Next expiry | Radar | Lead status | Next step |',
  '|---|---|---:|---|---|---|---|',
  ...sorted.map((r) => `| ${r.name} | ${r.kind} | ${r.deals.length} | ${r.nextExpiry === '9999-12-31' ? 'undisclosed' : r.nextExpiry} | ${r.band} | ${r.lead?.status ?? '—'} | ${r.lead?.nextStep ?? ''} |`),
  '',
  unknown.length ? `Lead ids not found in the dataset: ${unknown.join(', ')}` : '',
];
mkdirSync('private', { recursive: true });
writeFileSync('private/leads-report.md', lines.join('\n') + '\n');
console.log(`private/leads-report.md written: ${sorted.length} sponsors/properties, ${leads.size} with a lead status.`);
