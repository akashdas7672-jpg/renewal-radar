/** Refresh data/fx.json from the ECB euro foreign exchange reference rates (free, public). */
import { writeFileSync } from 'node:fs';
import { FxTable } from '../src/schema.ts';

const URL_XML = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const res = await fetch(URL_XML, { headers: { 'User-Agent': 'RenewalRadarBot/0.1 (fx refresh)' } });
if (!res.ok) throw new Error(`ECB returned ${res.status}`);
const xml = await res.text();
const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
if (!date) throw new Error('No date in ECB file');
const rate = (c: string) => Number(xml.match(new RegExp(`currency=['"]${c}['"] rate=['"]([\\d.]+)['"]`))?.[1]);
const table = FxTable.parse({
  asOf: date,
  reference: 'ECB euro foreign exchange reference rates',
  url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
  rates: (['USD', 'GBP', 'INR'] as const).map((quote) => ({ base: 'EUR', quote, rate: rate(quote), date, reference: 'ECB euro reference rate', derived: false })),
});
writeFileSync('data/fx.json', JSON.stringify(table, null, 2) + '\n');
console.log(`data/fx.json updated to ECB rates of ${date}.`);
