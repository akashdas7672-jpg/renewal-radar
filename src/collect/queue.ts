import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DealMatch } from '../lib/dedupe.ts';
import { normalizeUrl } from '../lib/dedupe.ts';
import type { ExtractedFacts } from './extract.ts';
import type { GuardedDeal } from './llm.ts';

/** One outlet's version of a story. Headline, URL and date only — never article text. */
export interface QueueSource {
  url: string;
  outlet: string;
  sourceId: string;
  headline: string;
  date: string;
  paywalled: boolean;
  sponsored: boolean;
}

export interface QueueItem {
  id: string;
  created: string;
  sources: QueueSource[];
  facts: ExtractedFacts;
  llm?: GuardedDeal[];
  matches: DealMatch[];
}

export type LedgerStatus = 'queued' | 'approved' | 'merged' | 'rejected';
export type Ledger = Record<string, { status: LedgerStatus; date: string; dealId?: string }>;

export function queueRoot(): string {
  return process.env.RR_QUEUE_DIR ?? 'queue';
}

function paths() {
  const root = queueRoot();
  return { root, pending: join(root, 'pending'), done: join(root, 'done'), ledger: join(root, 'seen.json'), inbox: join(root, 'inbox.txt') };
}

export function itemId(urls: string[]): string {
  return createHash('sha1').update(urls.map(normalizeUrl).sort().join('|')).digest('hex').slice(0, 12);
}

export function loadLedger(): Ledger {
  const { ledger } = paths();
  return existsSync(ledger) ? (JSON.parse(readFileSync(ledger, 'utf8')) as Ledger) : {};
}

export function saveLedger(l: Ledger): void {
  const { root, ledger } = paths();
  mkdirSync(root, { recursive: true });
  writeFileSync(ledger, JSON.stringify(l, null, 2) + '\n');
}

export function markSeen(l: Ledger, urls: string[], status: LedgerStatus, date: string, dealId?: string): void {
  for (const u of urls) l[normalizeUrl(u)] = { status, date, ...(dealId ? { dealId } : {}) };
}

export function isSeen(l: Ledger, url: string): boolean {
  return normalizeUrl(url) in l;
}

export function writeItem(item: QueueItem): void {
  const { pending } = paths();
  mkdirSync(pending, { recursive: true });
  writeFileSync(join(pending, `${item.id}.json`), JSON.stringify(item, null, 2) + '\n');
}

export function pendingItems(): QueueItem[] {
  const { pending } = paths();
  if (!existsSync(pending)) return [];
  return readdirSync(pending)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(pending, f), 'utf8')) as QueueItem)
    .sort((a, b) => (b.sources[0]?.date ?? '').localeCompare(a.sources[0]?.date ?? ''));
}

export function closeItem(id: string, outcome: LedgerStatus): void {
  const { pending, done } = paths();
  mkdirSync(done, { recursive: true });
  const from = join(pending, `${id}.json`);
  if (existsSync(from)) renameSync(from, join(done, `${id}.${outcome}.json`));
}

export function readInbox(): string[] {
  const { inbox } = paths();
  if (!existsSync(inbox)) return [];
  return readFileSync(inbox, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^https?:\/\//.test(l));
}

export function clearInbox(): void {
  const { inbox } = paths();
  if (existsSync(inbox)) writeFileSync(inbox, '');
}
