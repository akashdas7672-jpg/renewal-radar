/**
 * npm run collect [-- --days 10] [--dry-run] [--no-llm]
 *
 * Reads the configured feeds (robots.txt permitting), filters for deal news,
 * extracts facts, dedupes across outlets and against the dataset, and writes
 * review-queue items to queue/pending. Also picks up URLs pasted into
 * queue/inbox.txt (one per line) from sites that block automated feeds.
 * Nothing is published: `npm run review` decides.
 */
import { loadDatasetOrThrow } from '../lib/load.ts';
import { buildAliasIndex } from '../lib/names.ts';
import { clusterCandidates, isKnownUrl, matchDeals } from '../lib/dedupe.ts';
import { looksSponsored } from '../lib/sponsored.ts';
import { addDays, today } from '../lib/dates.ts';
import { SOURCES, sourceForUrl } from './sources.ts';
import { PoliteClient } from './http.ts';
import { htmlToText, parseFeed, toIsoDate } from './feed.ts';
import { keywordFilter } from './filter.ts';
import { extractFacts, type ExtractedFacts } from './extract.ts';
import { anthropicExtractor, extractWithLlm, type GuardedDeal } from './llm.ts';
import { clearInbox, isSeen, itemId, loadLedger, markSeen, readInbox, saveLedger, writeItem, type QueueItem } from './queue.ts';

interface Candidate {
  url: string;
  outlet: string;
  sourceId: string;
  headline: string;
  date: string;
  paywalled: boolean;
  sponsored: boolean;
  articleFetch: boolean;
  text: string; // transient
  facts: ExtractedFacts;
  orgIds: string[];
  propertyIds: string[];
  dealType?: string;
}

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

function metaContent(html: string, prop: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, 'i');
  return html.match(re)?.[1] ?? html.match(re2)?.[1] ?? null;
}

async function main() {
  const ds = loadDatasetOrThrow();
  const todayIso = today();
  const since = addDays(todayIso, -Number(arg('days', '10')));
  const dryRun = flag('dry-run');
  const orgIndex = buildAliasIndex(ds.orgs.values());
  const propIndex = buildAliasIndex(ds.properties.values());
  const extraContext = [...ds.properties.values()].flatMap((p) => [p.name, ...p.aliases]);
  const ledger = loadLedger();
  const http = new PoliteClient();
  const llm = flag('no-llm') ? null : await anthropicExtractor();

  console.log(`Collecting items published since ${since}${llm ? ' (LLM extraction on)' : ' (deterministic extraction only)'}\n`);

  const candidates: Candidate[] = [];
  let seenCount = 0;
  let filteredOut = 0;

  const consider = async (c: Omit<Candidate, 'facts' | 'orgIds' | 'propertyIds' | 'dealType'>) => {
    if (isSeen(ledger, c.url) || isKnownUrl(c.url, ds.deals)) {
      seenCount++;
      return;
    }
    const f = keywordFilter(c.text, extraContext);
    if (!f.pass) {
      filteredOut++;
      return;
    }
    let text = c.text;
    if (c.articleFetch && !c.paywalled) {
      const page = await http.get(c.url);
      if (page) text = `${c.text}\n${htmlToText(page.body)}`;
    }
    // Money and terms from the whole text; who-is-involved from the headline and lede only.
    const facts = extractFacts(text, orgIndex, propIndex);
    const lede = extractFacts(text.slice(0, 600), orgIndex, propIndex);
    facts.orgIds = lede.orgIds;
    facts.propertyIds = lede.propertyIds;
    candidates.push({ ...c, text, facts, orgIds: facts.orgIds, propertyIds: facts.propertyIds, dealType: facts.dealTypes[0] });
  };

  for (const s of SOURCES.filter((x) => x.feeds.length)) {
    for (const feedUrl of s.feeds) {
      const res = await http.get(feedUrl, 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5');
      if (!res) continue;
      let items;
      try {
        items = parseFeed(res.body);
      } catch (e) {
        console.warn(`  ${s.name}: could not parse feed (${(e as Error).message})`);
        continue;
      }
      const recent = items.filter((i) => !i.date || i.date >= since);
      console.log(`  ${s.name}: ${items.length} items, ${recent.length} recent`);
      for (const i of recent) {
        await consider({
          url: i.url,
          outlet: s.name,
          sourceId: s.id,
          headline: i.title,
          date: i.date ?? todayIso,
          paywalled: s.paywalled,
          sponsored: looksSponsored({ url: i.url, headline: i.title, summary: i.text.slice(i.title.length) }),
          articleFetch: s.articleFetch,
          text: i.text,
        });
      }
    }
  }

  // URLs pasted by hand from sites that block automated feeds.
  const inbox = readInbox();
  for (const url of inbox) {
    const s = sourceForUrl(url);
    const page = s?.paywalled ? null : await http.get(url);
    const headline = page ? (metaContent(page.body, 'og:title') ?? page.body.match(/<title>([^<]+)<\/title>/i)?.[1] ?? '').trim() : '';
    const date = page ? toIsoDate(metaContent(page.body, 'article:published_time') ?? '') : null;
    const text = page ? htmlToText(page.body) : headline;
    const c = {
      url,
      outlet: s?.name ?? new URL(url).hostname.replace(/^www\./, ''),
      sourceId: s?.id ?? 'inbox',
      headline: headline || '(headline needed — page not fetched)',
      date: date ?? todayIso,
      paywalled: s?.paywalled ?? !page,
      sponsored: looksSponsored({ url, headline }),
      articleFetch: false,
      text,
    };
    // Pasted links were chosen by a person: skip the keyword filter, keep the dedupe.
    if (isSeen(ledger, url) || isKnownUrl(url, ds.deals)) {
      seenCount++;
      continue;
    }
    const facts = extractFacts(text, orgIndex, propIndex);
    candidates.push({ ...c, facts, orgIds: facts.orgIds, propertyIds: facts.propertyIds, dealType: facts.dealTypes[0] });
  }

  const clusters = clusterCandidates(candidates);
  let written = 0;
  for (const group of clusters) {
    const llmResults: GuardedDeal[] = [];
    if (llm) {
      for (const c of group) {
        try {
          llmResults.push(...(await extractWithLlm(llm, c.text)));
        } catch (e) {
          console.warn(`  LLM extraction failed for ${c.url}: ${(e as Error).message}`);
        }
      }
    }
    const merged: ExtractedFacts = {
      amounts: group.flatMap((c) => c.facts.amounts),
      terms: group.flatMap((c) => c.facts.terms),
      dealTypes: [...new Set(group.flatMap((c) => c.facts.dealTypes))],
      orgIds: [...new Set(group.flatMap((c) => c.orgIds))],
      propertyIds: [...new Set(group.flatMap((c) => c.propertyIds))],
    };
    const matches = matchDeals({ ...group[0]!, orgIds: merged.orgIds, propertyIds: merged.propertyIds, dealType: merged.dealTypes[0] }, ds.deals);
    const item: QueueItem = {
      id: itemId(group.map((c) => c.url)),
      created: todayIso,
      sources: group.map(({ url, outlet, sourceId, headline, date, paywalled, sponsored }) => ({ url, outlet, sourceId, headline, date, paywalled, sponsored })),
      facts: merged,
      ...(llm ? { llm: llmResults } : {}),
      matches,
    };
    if (!dryRun) {
      writeItem(item);
      markSeen(ledger, item.sources.map((s) => s.url), 'queued', todayIso);
    }
    written++;
  }
  if (!dryRun) {
    saveLedger(ledger);
    if (inbox.length) clearInbox();
  }

  console.log(`\n${candidates.length} candidate(s) → ${written} review item(s)${dryRun ? ' (dry run: nothing written)' : ' in queue/pending'}; ${filteredOut} filtered out, ${seenCount} already seen.`);
  if (http.log.length) {
    console.log('\nFetch notes:');
    for (const l of http.log) console.log(`  ${l}`);
  }
  console.log('\nManual checks this week (no automated feed — paste story URLs into queue/inbox.txt):');
  for (const s of SOURCES.filter((x) => !x.feeds.length)) console.log(`  [${s.country}] ${s.name.padEnd(46)} ${s.homepage}  (${s.manualReason})`);
  console.log('\nNext: npm run review');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
