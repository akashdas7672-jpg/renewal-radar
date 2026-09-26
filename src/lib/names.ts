/** Name normalisation, alias resolution and similarity used by dedupe and the collector. */

const SUFFIXES = new Set([
  'ltd', 'limited', 'plc', 'pvt', 'private', 'inc', 'llc', 'llp', 'corp', 'corporation', 'co', 'company',
  'group', 'the', 'fc', 'afc', 'cfc', 'football', 'club', 'cricket', 'ccc', 'cc', 'sc', 'holdings',
]);

export function normalizeName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]s\b/g, '')
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !SUFFIXES.has(w))
    .join(' ')
    .trim();
}

export function slugify(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface Named {
  id: string;
  name: string;
  aliases?: string[];
  formerNames?: Array<{ name: string }>;
}

export type AliasIndex = Map<string, Set<string>>;

export function buildAliasIndex(entities: Iterable<Named>): AliasIndex {
  const index: AliasIndex = new Map();
  for (const e of entities) {
    const names = [e.name, e.id.replace(/-/g, ' '), ...(e.aliases ?? []), ...(e.formerNames ?? []).map((f) => f.name)];
    for (const n of names) {
      const key = normalizeName(n);
      if (!key) continue;
      if (!index.has(key)) index.set(key, new Set());
      index.get(key)!.add(e.id);
    }
  }
  return index;
}

/** Exact alias match after normalisation; returns null when unknown or ambiguous. */
export function resolveName(name: string, index: AliasIndex): string | null {
  const ids = index.get(normalizeName(name));
  if (!ids || ids.size !== 1) return null;
  return [...ids][0]!;
}

/** Every entity whose alias appears as a whole phrase inside `text`. */
export function findMentions(text: string, index: AliasIndex, minLength = 3): string[] {
  const hay = ` ${normalizeName(text)} `;
  const found = new Set<string>();
  for (const [alias, ids] of index) {
    if (alias.length < minLength) continue;
    if (hay.includes(` ${alias} `)) for (const id of ids) found.add(id);
  }
  return [...found];
}

const STOP = new Set(['a', 'an', 'the', 'and', 'of', 'to', 'in', 'for', 'with', 'as', 'on', 'at', 'by', 'its', 'new', 'deal', 'partner', 'partnership', 'sponsor', 'sponsorship', 'official', 'signs', 'announces', 'ropes', 'in', 'x']);

export function tokens(s: string): Set<string> {
  return new Set(normalizeName(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
