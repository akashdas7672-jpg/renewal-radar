/** Local debugging aid: show why feed items pass the keyword filter (text is printed, never stored). */
import { PoliteClient } from '../src/collect/http.ts';
import { parseFeed } from '../src/collect/feed.ts';
import { keywordFilter } from '../src/collect/filter.ts';
import { loadDatasetOrThrow } from '../src/lib/load.ts';
import { SOURCES } from '../src/collect/sources.ts';

const ds = loadDatasetOrThrow();
const extra = [...ds.properties.values()].flatMap((p) => [p.name, ...p.aliases]);
const http = new PoliteClient();
for (const s of SOURCES.filter((x) => x.feeds.length && (!process.argv[2] || x.id === process.argv[2]))) {
  const r = await http.get(s.feeds[0]!);
  if (!r) continue;
  for (const i of parseFeed(r.body).slice(0, 40)) {
    const f = keywordFilter(i.text, extra);
    if (f.pass) console.log(`${s.id} | ${i.title.slice(0, 70)} | deal:${f.dealHits} ctx:${f.contextHits.slice(0, 6).join(',')}`);
  }
}
