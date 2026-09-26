import type { Deal } from '../schema.ts';
import { COUNTRY_NAMES, competition, sport } from '../taxonomy.ts';
import { seasonEndYear } from './expiry.ts';
import { isPastExpiry } from './expiry.ts';
import { daysBetween } from './dates.ts';
import type { Dataset } from './load.ts';

export const BACKFILL_START = { IN: '2025-08-22', UK: '2025-07-01' } as const;
export const STALE_AFTER_DAYS = 120;

export interface Finding {
  level: 'error' | 'warning';
  id: string;
  message: string;
}

export function validateDataset(ds: Dataset, todayIso: string): Finding[] {
  const out: Finding[] = [];
  const err = (id: string, message: string) => out.push({ level: 'error', id, message });
  const warn = (id: string, message: string) => out.push({ level: 'warning', id, message });

  for (const o of ds.orgs.values()) {
    if (o.parent && !ds.orgs.has(o.parent)) err(`org:${o.id}`, `parent "${o.parent}" not found`);
    if (!(o.country in COUNTRY_NAMES)) err(`org:${o.id}`, `country "${o.country}" has no name in COUNTRY_NAMES (src/taxonomy.ts)`);
    if ((o.category === 'betting' || o.category === 'real-money-gaming') && !o.risk.length)
      err(`org:${o.id}`, `${o.category} brand needs a risk flag naming the restriction that applies`);
  }
  for (const p of ds.properties.values()) {
    for (const owner of p.owners) if (!ds.orgs.has(owner)) err(`property:${p.id}`, `owner "${owner}" not found in orgs`);
    if (p.parentProperty && !ds.properties.has(p.parentProperty))
      err(`property:${p.id}`, `parentProperty "${p.parentProperty}" not found`);
    const c = competition(p.competition);
    if (c.sport !== p.sport) err(`property:${p.id}`, `competition ${c.id} is ${c.sport}, property is ${p.sport}`);
  }

  const dealIds = new Set<string>();
  for (const d of ds.deals) {
    const id = d.id;
    if (dealIds.has(id)) err(id, 'duplicate deal id');
    dealIds.add(id);
  }

  for (const d of ds.deals) checkDeal(d, ds, dealIds, todayIso, err, warn);
  return out;
}

function checkDeal(
  d: Deal,
  ds: Dataset,
  dealIds: Set<string>,
  todayIso: string,
  err: (id: string, m: string) => void,
  warn: (id: string, m: string) => void,
): void {
  const id = d.id;
  if (!ds.orgs.has(d.counterparty)) err(id, `counterparty "${d.counterparty}" not found in data/orgs`);
  if (!ds.orgs.has(d.seller)) err(id, `seller "${d.seller}" not found in data/orgs`);
  for (const p of d.properties) if (!ds.properties.has(p)) err(id, `property "${p}" not found in data/properties`);
  if (new Set(d.properties).size !== d.properties.length) err(id, 'duplicate property ids');

  const c = competition(d.competition);
  if (c.sport !== d.sport) err(id, `competition ${c.id} is ${c.sport}, deal says ${d.sport}`);
  if (c.country !== d.country) err(id, `competition ${c.id} is in ${c.country}, deal says ${d.country}`);
  if (!sport(d.sport).core && !d.watchlist) err(id, `${d.sport} is not a core sport: only watchlist rows allowed`);
  // A club deal filed under a men's (or women's) competition may also cover the club's other side: `both` is allowed.
  if (c.gender !== 'both' && d.gender !== c.gender && d.gender !== 'both') err(id, `competition ${c.id} is ${c.gender}'s, deal gender is ${d.gender}`);

  const sourceIds = new Set<string>();
  for (const s of d.sources) {
    if (sourceIds.has(s.id)) err(id, `duplicate source id ${s.id}`);
    sourceIds.add(s.id);
    if (s.date > todayIso) err(id, `source ${s.id} dated in the future (${s.date})`);
    if (s.accessed > todayIso) err(id, `source ${s.id} accessed in the future (${s.accessed})`);
  }
  const urls = d.sources.map((s) => s.url);
  if (new Set(urls).size !== urls.length) err(id, 'the same URL is listed twice as a source');

  const figIds = new Set<string>();
  for (const f of d.figures) {
    if (figIds.has(f.id)) err(id, `duplicate figure id ${f.id}`);
    figIds.add(f.id);
    for (const sid of f.sourceIds) if (!sourceIds.has(sid)) err(id, `figure ${f.id} cites unknown source ${sid}`);
    const kinds = f.sourceIds.map((sid) => d.sources.find((s) => s.id === sid)?.kind);
    if (f.producedBy === 'sponsored' && !kinds.includes('sponsored'))
      err(id, `figure ${f.id} is producedBy "sponsored" but cites no sponsored source`);
    if (kinds.length && kinds.every((k) => k === 'sponsored') && f.producedBy !== 'sponsored')
      err(id, `figure ${f.id} cites only sponsored content, so producedBy must be "sponsored"`);
    if (f.producedBy === 'filing' && !kinds.includes('filing')) err(id, `figure ${f.id} is producedBy "filing" but cites no filing`);
    if (f.basis === 'total' && !f.termYears && d.dealType !== 'ownership') warn(id, `figure ${f.id} is a total with no termYears; it can't be annualised`);
    if (f.basis === 'per-match' && !f.matches) warn(id, `figure ${f.id} is per-match with no match count`);
  }

  for (const r of d.replaces) {
    if (r === id) err(id, 'deal replaces itself');
    else if (!dealIds.has(r)) err(id, `replaces unknown deal "${r}"`);
  }

  if (d.expiry.precision === 'season') {
    try {
      seasonEndYear(d.expiry.value);
    } catch (e) {
      err(id, (e as Error).message);
    }
  }
  if (d.announced && d.announced > todayIso) err(id, `announced date is in the future (${d.announced})`);
  if (d.lastVerified > todayIso) err(id, `lastVerified is in the future (${d.lastVerified})`);
  if (d.changelog[0]?.type !== 'created') err(id, 'the first changelog entry must be "created"');
  for (const e of d.changelog) if (e.date > todayIso) err(id, `changelog entry dated in the future (${e.date})`);
  if (d.status === 'terminated' && !d.endedOn) err(id, 'terminated deals need endedOn');

  const seasonRe = c.seasonStyle === 'split' ? /^\d{4}\/\d{2}$/ : /^\d{4}$/;
  for (const s of d.rosterSeasons)
    if (!seasonRe.test(s)) err(id, `roster season "${s}" doesn't match ${c.id}'s ${c.seasonStyle} season style`);

  for (const pid of d.properties) {
    const p = ds.properties.get(pid);
    if (p && p.sport !== d.sport) err(id, `property ${pid} is ${p.sport}, deal is ${d.sport}`);
  }

  if (d.status === 'active' && isPastExpiry(d.expiry, todayIso)) warn(id, 'status is active but the expiry has passed');
  if (daysBetween(d.lastVerified, todayIso) > STALE_AFTER_DAYS) warn(id, `not verified for over ${STALE_AFTER_DAYS} days`);
  if (d.origin === 'news' && d.announced && !d.watchlist && d.announced < BACKFILL_START[d.country])
    warn(id, `origin "news" but announced ${d.announced}, before the ${d.country} backfill window`);
  if (d.watchlist && d.expiry.precision === 'undisclosed') warn(id, 'watchlist rows should carry a public end date');
}
