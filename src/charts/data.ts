/** Chart data + SVG for the site and the brief (shared so both show the same numbers). */
import type { Dataset } from '../lib/load.ts';
import { BRAND_CATEGORIES } from '../taxonomy.ts';
import { addDays } from '../lib/dates.ts';
import { expiryWindow } from '../lib/expiry.ts';
import { categoryLabel, replacementGroups, type DealView } from '../lib/derive.ts';
import { CSS_VARS, stackedColumns, unitChart } from './svg.ts';

export interface ChartCtx {
  ds: Dataset;
  views: DealView[];
  today: string;
}

function propNames(v: DealView): string {
  return v.properties.map((p) => p.name).join(', ');
}


export function replacementChart(ctx: ChartCtx, colors = CSS_VARS, width = 720, title?: string): { svg: string; alt: string; groups: ReturnType<typeof replacementGroups> } {
  const groups = replacementGroups(ctx.views, ctx.ds);
  const totals = new Map<string, number>();
  for (const g of groups) for (const c of g.byCategory) totals.set(c.category, (totals.get(c.category) ?? 0) + c.count);
  const order = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  const svg = unitChart({
    rows: groups.map((g) => ({
      label: g.label,
      units: g.deals.map((v) => ({ category: v.category, title: `${v.org?.name} → ${propNames(v)} (${categoryLabel(v.category)}), replacing ${v.replacedGambling.map((r) => ctx.ds.orgs.get(r.counterparty)?.name ?? r.counterparty).join(', ')}` })),
      ...(g.unfilled.length ? { note: `${g.unfilled.length} gambling/gaming slot${g.unfilled.length === 1 ? '' : 's'} with no replacement recorded` } : {}),
    })),
    categoryLabels: Object.fromEntries(BRAND_CATEGORIES.map((c) => [c.id, c.label])),
    categoryOrder: order,
    colors,
    width,
    ...(title ? { title } : {}),
  });
  const parts = groups.map((g) => `${g.label}: ${g.deals.length} replacement deal${g.deals.length === 1 ? '' : 's'}${g.byCategory.length ? ` (${g.byCategory.map((c) => `${c.count} ${categoryLabel(c.category).toLowerCase()}`).join(', ')})` : ''}`);
  const alt = `Unit chart of sponsors that took over slots vacated by betting and real-money gaming brands. ${parts.join('. ')}.`;
  return { svg, alt, groups };
}

export function quarterKey(iso: string): string {
  const [y, m] = iso.split('-').map(Number) as [number, number];
  return `${y} Q${Math.ceil(m / 3)}`;
}

/** Deals expiring in the next 24 months by quarter, precise expiries only (day, month, season). */
export function expiryQuarterData(ctx: ChartCtx, months = 24) {
  const horizon = addDays(ctx.today, Math.round(months * 30.44));
  const precise = ctx.views.filter(
    (v) => !v.deal.watchlist && v.deal.status === 'active' && v.radar && ['day', 'month', 'season'].includes(v.deal.expiry.precision),
  );
  const buckets = new Map<string, { IN: number; UK: number }>();
  let q = quarterKey(ctx.today);
  const end = quarterKey(horizon);
  for (let i = 0; i < 12; i++) {
    buckets.set(q, { IN: 0, UK: 0 });
    if (q === end) break;
    const [y, n] = q.split(' Q').map(Number) as [number, number];
    q = n === 4 ? `${y + 1} Q1` : `${y} Q${n + 1}`;
  }
  for (const v of precise) {
    const w = expiryWindow(v.deal.expiry)!;
    const k = quarterKey(w.latest);
    const b = buckets.get(k);
    if (b) b[v.deal.country]++;
  }
  const yearOnly = ctx.views.filter((v) => !v.deal.watchlist && v.deal.status === 'active' && v.radar && v.deal.expiry.precision === 'year').length;
  const data = [...buckets.entries()].map(([label, values]) => ({ label: label.replace(/^20(\d\d) /, "'$1 "), values }));
  return { data, yearOnly, total: precise.length };
}

export function expiryChart(ctx: ChartCtx, colors = CSS_VARS, width = 720, title?: string, subtitle?: string) {
  const { data, yearOnly, total } = expiryQuarterData(ctx);
  const svg = stackedColumns({
    data,
    series: [
      { key: 'IN', label: 'India' },
      { key: 'UK', label: 'UK' },
    ],
    colors,
    width,
    height: 300,
    ...(title ? { title } : {}),
    ...(subtitle ? { subtitle } : {}),
  });
  const busiest = [...data].sort((a, b) => b.values.IN + b.values.UK - (a.values.IN + a.values.UK))[0];
  const alt = `Column chart of ${total} deals with a known end date expiring in the next 24 months, by quarter, India and UK stacked.${busiest ? ` The busiest quarter is ${busiest.label} with ${busiest.values.IN + busiest.values.UK} (${busiest.values.IN} India, ${busiest.values.UK} UK).` : ''}${yearOnly ? ` ${yearOnly} more deals are known only to the year and are not placed in a quarter.` : ''}`;
  return { svg, alt, yearOnly, total, data };
}

