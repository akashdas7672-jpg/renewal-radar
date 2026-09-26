/**
 * npm run brief [-- --date 2026-09-28] [-- --out briefs]
 * Writes brief-YYYY-MM-DD.md, linkedin-YYYY-MM-DD.md, video-YYYY-MM-DD.md and
 * assets/chart-YYYY-MM-DD.png. Uses only the public dataset.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDatasetOrThrow } from '../lib/load.ts';
import { today } from '../lib/dates.ts';
import { buildFacts } from './facts.ts';
import { briefChart } from './chart.ts';
import { briefFileNames, renderBrief, renderLinkedIn, renderVideo } from './render.ts';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

export function writeBrief(dateIso: string, outDir: string, siteUrl = process.env.SITE_URL ?? '') {
  const ds = loadDatasetOrThrow();
  const facts = buildFacts(ds, dateIso);
  const names = briefFileNames(dateIso);
  mkdirSync(join(outDir, 'assets'), { recursive: true });
  const chart = briefChart(ds, dateIso);
  writeFileSync(join(outDir, 'assets', names.chart), chart.png);
  const opts = { siteUrl, chartFile: `assets/${names.chart}`, chartAlt: chart.alt };
  const brief = renderBrief(facts, opts);
  const linkedin = renderLinkedIn(facts, opts);
  const video = renderVideo(facts);
  writeFileSync(join(outDir, names.brief), brief);
  writeFileSync(join(outDir, names.linkedin), linkedin);
  writeFileSync(join(outDir, names.video), video);
  return { facts, brief, linkedin, video, names };
}

const isMain = process.argv[1]?.endsWith('brief/cli.ts');
if (isMain) {
  const date = arg('date') ?? today();
  const out = arg('out') ?? 'briefs';
  const r = writeBrief(date, out);
  const words = r.brief.replace(/\]\([^)]*\)/g, ']').replace(/!\[[^\]]*\]/g, '').split(/\s+/).filter(Boolean).length;
  console.log(`Wrote ${out}/${r.names.brief} (~${words} words, ~${Math.round(words / 220)} min read), ${r.names.linkedin}, ${r.names.video}, assets/${r.names.chart}`);
}
