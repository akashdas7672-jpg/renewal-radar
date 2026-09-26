/**
 * npm run review                 — work through queue/pending
 * npm run review -- --correct <deal-id>   — correct a published record
 *
 * Approve / Edit / Reject / Merge. Nothing reaches data/ without a decision
 * here. Lead statuses from the private file are shown locally for context and
 * are never written into data/.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Deal, type Figure } from '../schema.ts';
import { loadDatasetOrThrow, dataDir, type Dataset } from '../lib/load.ts';
import { validateDataset } from '../lib/validate.ts';
import { deriveConfidence } from '../lib/confidence.ts';
import { renderCorrections } from '../lib/corrections.ts';
import { formatAmount } from '../lib/currency.ts';
import { today } from '../lib/dates.ts';
import { closeItem, loadLedger, markSeen, pendingItems, saveLedger, type QueueItem } from '../collect/queue.ts';
import { changedValueFields, draftFromItem, toSources } from './draft.ts';
import { leadStatusFor, loadLeads } from '../private/leads.ts';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (q: string) => (await rl.question(q)).trim();

function editInEditor(obj: unknown, name: string): unknown | null {
  const dir = mkdtempSync(join(tmpdir(), 'rr-'));
  const file = join(dir, `${name}.json`);
  writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
  const editor = process.env.VISUAL || process.env.EDITOR || 'nano';
  const r = spawnSync(editor, [file], { stdio: 'inherit' });
  if (r.status !== 0) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`  Not valid JSON: ${(e as Error).message}`);
    return null;
  }
}

function checkDeal(raw: unknown, ds: Dataset, todayIso: string, replacing?: string): { ok: true; deal: Deal } | { ok: false; errors: string[] } {
  const parsed = Deal.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  const deals = ds.deals.filter((d) => d.id !== (replacing ?? parsed.data.id));
  if (!replacing && ds.deals.some((d) => d.id === parsed.data.id)) return { ok: false, errors: [`deal id ${parsed.data.id} already exists`] };
  const errors = validateDataset({ ...ds, deals: [...deals, parsed.data] }, todayIso)
    .filter((f) => f.level === 'error' && f.id === parsed.data.id)
    .map((f) => f.message);
  return errors.length ? { ok: false, errors } : { ok: true, deal: parsed.data };
}

function writeDeal(d: Deal): void {
  writeFileSync(join(dataDir(), 'deals', `${d.id}.json`), JSON.stringify(d, null, 2) + '\n');
}

function show(item: QueueItem, i: number, n: number, ds: Dataset, leads: ReturnType<typeof loadLeads>): void {
  const first = item.sources[0]!;
  console.log(`\n─── [${i + 1}/${n}] ${first.date} · ${item.sources.map((s) => s.outlet).join(', ')}`);
  for (const s of item.sources) console.log(`  ${s.sponsored ? '⚠ SPONSORED ' : ''}${s.paywalled ? '[paywall] ' : ''}${s.headline}\n    ${s.url}`);
  const f = item.facts;
  if (f.amounts.length) console.log(`  Amounts: ${f.amounts.map((a) => `${a.stated} (= ${formatAmount(a.amount, a.currency)})`).join('; ')}`);
  if (f.terms.length) console.log(`  Terms:   ${f.terms.map((t) => `“${t.text}”`).join('; ')}`);
  if (f.dealTypes.length) console.log(`  Types:   ${f.dealTypes.join(', ')}`);
  console.log(`  Orgs:    ${f.orgIds.join(', ') || '— none recognised'}`);
  console.log(`  Props:   ${f.propertyIds.join(', ') || '— none recognised'}`);
  for (const g of item.llm ?? [])
    console.log(`  LLM:     ${g.deal.sponsor} → ${g.deal.property}${g.deal.amount ? ` · ${g.deal.amount}` : ''}${g.deal.termPhrase ? ` · ${g.deal.termPhrase}` : ''}${g.dropped.length ? `  (dropped, not verbatim: ${g.dropped.join(', ')})` : ''}`);
  for (const m of item.matches) console.log(`  Possible duplicate: ${m.dealId} (${m.reasons.join(', ')})`);
  const leadLines = [...f.orgIds, ...f.propertyIds].map((id) => leadStatusFor(leads, id)).filter(Boolean);
  if (leadLines.length) console.log(`  Lead (private): ${leadLines.join('; ')}`);
  void ds;
}

async function approveOrEdit(item: QueueItem, ds: Dataset, todayIso: string, forceEdit: boolean): Promise<Deal | null> {
  const { deal: draft, missing } = draftFromItem(item, ds, todayIso);
  let candidate: unknown = draft;
  if (forceEdit || missing.length) {
    if (missing.length) console.log(`  Needs a person: ${missing.join(', ')}. Opening the draft…`);
    candidate = editInEditor(draft, draft.id);
    if (!candidate) return null;
  }
  for (;;) {
    const r = checkDeal(candidate, ds, todayIso);
    if (r.ok) {
      const c = deriveConfidence(r.deal, ds.fx);
      console.log(`  ✓ ${r.deal.id} — ${c.tag}${c.sponsoredSources ? ` (${c.sponsoredSources} sponsored source(s) tagged)` : ''}`);
      return r.deal;
    }
    console.log(`  ✗ ${r.errors.join('\n    ')}`);
    if ((await ask('  Re-open editor? [Y/n] ')).toLowerCase() === 'n') return null;
    candidate = editInEditor(candidate, draft.id);
    if (!candidate) return null;
  }
}

async function merge(item: QueueItem, ds: Dataset, todayIso: string): Promise<Deal | null> {
  const suggestion = item.matches[0]?.dealId;
  const id = (await ask(`  Merge into which deal id${suggestion ? ` [${suggestion}]` : ''}? `)) || suggestion;
  const target = ds.deals.find((d) => d.id === id);
  if (!target) {
    console.log('  No such deal.');
    return null;
  }
  const known = new Set(target.sources.map((s) => s.url));
  const newSources = toSources(item.sources.filter((s) => !known.has(s.url)), todayIso, target.sources.length + 1);
  const figures: Figure[] = [...target.figures];
  for (const a of item.facts.amounts) {
    const ans = (await ask(`  Add figure ${a.stated}? basis [t]otal/[y]ear/[s]eason/[m]atch, or [n]o: `)).toLowerCase();
    const basis = ({ t: 'total', y: 'per-year', s: 'per-season', m: 'per-match' } as const)[ans as 't'];
    if (!basis) continue;
    const years = basis === 'total' ? Number(await ask('    Term in years (blank if not stated): ')) || undefined : undefined;
    const src = newSources[0] ?? target.sources[0]!;
    figures.push({
      id: `f${figures.length + 1}`,
      stated: a.stated,
      amount: a.amount,
      currency: a.currency,
      basis,
      ...(years ? { termYears: years } : {}),
      form: 'unspecified',
      producedBy: src.kind === 'sponsored' ? 'sponsored' : src.kind === 'party' ? 'party' : src.kind === 'filing' ? 'filing' : 'outlet',
      producer: src.outlet,
      sourceIds: [src.id],
    });
  }
  const before = deriveConfidence(target, ds.fx).tag;
  const updated: Deal = {
    ...target,
    sources: [...target.sources, ...newSources],
    figures,
    lastVerified: todayIso,
    changelog: [
      ...target.changelog,
      { date: todayIso, type: 'source-added', note: `Added ${newSources.length} source(s): ${newSources.map((s) => s.outlet).join(', ') || 'none new'}.` },
      ...(figures.length > target.figures.length
        ? [{ date: todayIso, type: 'update' as const, field: 'figures', note: `Added ${figures.length - target.figures.length} reported figure(s); earlier figures kept.` }]
        : []),
    ],
  };
  const r = checkDeal(updated, ds, todayIso, target.id);
  if (!r.ok) {
    console.log(`  ✗ ${r.errors.join('\n    ')}`);
    return null;
  }
  const after = deriveConfidence(r.deal, ds.fx).tag;
  console.log(`  ✓ merged into ${target.id}; confidence ${before}${after !== before ? ` → ${after}` : ''}`);
  return r.deal;
}

async function correct(id: string, ds: Dataset, todayIso: string): Promise<void> {
  const target = ds.deals.find((d) => d.id === id);
  if (!target) throw new Error(`No deal ${id}`);
  const edited = editInEditor(target, id) as Record<string, unknown> | null;
  if (!edited) return;
  const changed = changedValueFields(target as unknown as Record<string, unknown>, edited);
  const entries = [];
  if (changed.length) {
    const why = await ask(`  Published value(s) changed (${changed.join(', ')}). Reason for the public correction: `);
    if (!why) {
      console.log('  A correction needs a reason. Nothing saved.');
      return;
    }
    for (const field of changed)
      entries.push({ date: todayIso, type: 'correction' as const, field, from: (target as unknown as Record<string, unknown>)[field], to: edited[field], note: why });
  } else {
    entries.push({ date: todayIso, type: 'update' as const, note: (await ask('  Note for the change log: ')) || 'Edited.' });
  }
  const updated = { ...edited, lastVerified: todayIso, changelog: [...((edited.changelog as unknown[]) ?? []), ...entries] };
  const r = checkDeal(updated, ds, todayIso, id);
  if (!r.ok) {
    console.log(`  ✗ ${r.errors.join('\n    ')}`);
    return;
  }
  writeDeal(r.deal);
  const fresh = loadDatasetOrThrow();
  writeFileSync('CORRECTIONS.md', renderCorrections(fresh));
  console.log(`  ✓ ${id} saved${changed.length ? '; CORRECTIONS.md updated' : ''}. Commit both.`);
}

async function main() {
  const todayIso = today();
  let ds = loadDatasetOrThrow();
  const correctIdx = process.argv.indexOf('--correct');
  if (correctIdx >= 0) {
    await correct(process.argv[correctIdx + 1] ?? '', ds, todayIso);
    rl.close();
    return;
  }
  const items = pendingItems();
  if (!items.length) {
    console.log('Review queue is empty. Run `npm run collect` first.');
    rl.close();
    return;
  }
  const leads = loadLeads();
  const ledger = loadLedger();
  let approved = 0;
  for (const [i, item] of items.entries()) {
    show(item, i, items.length, ds, leads);
    const choice = (await ask('  [a]pprove  [e]dit  [r]eject  [m]erge  [s]kip  [q]uit > ')).toLowerCase();
    const urls = item.sources.map((s) => s.url);
    if (choice === 'q') break;
    if (choice === 's' || !choice) continue;
    if (choice === 'r') {
      markSeen(ledger, urls, 'rejected', todayIso);
      closeItem(item.id, 'rejected');
      continue;
    }
    const deal = choice === 'm' ? await merge(item, ds, todayIso) : choice === 'a' || choice === 'e' ? await approveOrEdit(item, ds, todayIso, choice === 'e') : null;
    if (!deal) continue;
    writeDeal(deal);
    markSeen(ledger, urls, choice === 'm' ? 'merged' : 'approved', todayIso, deal.id);
    closeItem(item.id, choice === 'm' ? 'merged' : 'approved');
    approved++;
    ds = loadDatasetOrThrow();
  }
  saveLedger(ledger);
  rl.close();
  console.log(`\n${approved} record(s) written to data/deals. Run \`npm run validate\`, then commit.`);
  if (!existsSync('CORRECTIONS.md')) console.log('Note: CORRECTIONS.md missing — run `npm run corrections`.');
}

main().catch((e) => {
  console.error(e);
  rl.close();
  process.exit(1);
});
