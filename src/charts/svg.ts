/**
 * Build-time SVG charts. The same functions render into the site (colours as
 * CSS variables, so dark mode works) and into the brief's PNG (hex colours,
 * rasterised with resvg). Mark specs follow the house data-viz rules: thin
 * bars with a 4px rounded data-end, 2px surface gaps, hairline grid, legend for
 * 2+ series, text in ink colours only, <title> tooltips on every mark.
 */

export interface ChartColors {
  surface: string;
  ink: string;
  inkSecondary: string;
  muted: string;
  grid: string;
  baseline: string;
  series: string[]; // categorical slots in fixed order
  other: string;
}

/** Reference categorical palette (validated light + dark with the data-viz validator). */
export const LIGHT: ChartColors = {
  surface: '#fcfcfb',
  ink: '#0b0b0b',
  inkSecondary: '#52514e',
  muted: '#898781',
  grid: '#e1e0d9',
  baseline: '#c3c2b7',
  series: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7'],
  other: '#b4b2a9',
};

export const CSS_VARS: ChartColors = {
  surface: 'var(--chart-surface)',
  ink: 'var(--ink)',
  inkSecondary: 'var(--ink-2)',
  muted: 'var(--muted)',
  grid: 'var(--grid)',
  baseline: 'var(--baseline)',
  series: [1, 2, 3, 4, 5, 6, 7].map((i) => `var(--s${i})`),
  other: 'var(--s-other)',
};

const FONT = 'system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif';

function x(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

// ---------------------------------------------------------------------------
// Unit chart: one square per deal, one row per group, coloured by category.

export interface UnitRow {
  label: string;
  units: Array<{ category: string; title: string }>;
  note?: string;
}

export interface UnitChartOpts {
  rows: UnitRow[];
  categoryLabels: Record<string, string>;
  /** Category ids in slot order (max 7; the rest fold into Other). */
  categoryOrder: string[];
  colors: ChartColors;
  width?: number;
  title?: string;
}

export function unitChart(o: UnitChartOpts): string {
  const width = o.width ?? 720;
  const unit = 16;
  const gap = 2;
  const labelW = 132;
  const perLine = Math.max(8, Math.floor((width - labelW - 60) / (unit + gap)));
  const slots = o.categoryOrder.slice(0, 7);
  const colorOf = (cat: string) => {
    const i = slots.indexOf(cat);
    return i >= 0 ? o.colors.series[i]! : o.colors.other;
  };
  const top = o.title ? 28 : 6;
  let y = top;
  const parts: string[] = [];
  for (const row of o.rows) {
    const sorted = [...row.units].sort((a, b) => {
      const ia = slots.indexOf(a.category);
      const ib = slots.indexOf(b.category);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const lines = Math.max(1, Math.ceil(sorted.length / perLine));
    parts.push(`<text x="0" y="${y + 12}" font-size="13" font-weight="600" fill="${o.colors.ink}">${x(row.label)}</text>`);
    sorted.forEach((u, i) => {
      const cx = labelW + (i % perLine) * (unit + gap);
      const cy = y + Math.floor(i / perLine) * (unit + gap);
      parts.push(`<rect x="${cx}" y="${cy}" width="${unit}" height="${unit}" rx="3" fill="${colorOf(u.category)}"><title>${x(u.title)}</title></rect>`);
    });
    const endX = labelW + Math.min(sorted.length, perLine) * (unit + gap) + 6;
    parts.push(`<text x="${endX}" y="${y + 12}" font-size="12" fill="${o.colors.inkSecondary}">${sorted.length}</text>`);
    if (row.note) parts.push(`<text x="${labelW}" y="${y + lines * (unit + gap) + 12}" font-size="11" fill="${o.colors.muted}">${x(row.note)}</text>`);
    y += lines * (unit + gap) + (row.note ? 26 : 12);
  }
  // Legend (always shown for 2+ categories)
  const legendItems = [...slots.map((c) => ({ c, color: colorOf(c) })), ...(o.rows.some((r) => r.units.some((u) => !slots.includes(u.category))) ? [{ c: 'other', color: o.colors.other }] : [])];
  let lx = 0;
  let ly = y + 8;
  for (const item of legendItems) {
    const text = item.c === 'other' ? 'Other' : (o.categoryLabels[item.c] ?? item.c);
    const w = 22 + text.length * 6.6;
    if (lx + w > width) {
      lx = 0;
      ly += 20;
    }
    parts.push(`<rect x="${lx}" y="${ly}" width="10" height="10" rx="2" fill="${item.color}"/><text x="${lx + 15}" y="${ly + 9}" font-size="11.5" fill="${o.colors.inkSecondary}">${x(text)}</text>`);
    lx += w + 12;
  }
  const height = ly + 18;
  const title = o.title ? `<text x="0" y="16" font-size="15" font-weight="700" fill="${o.colors.ink}">${x(o.title)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="${FONT}" role="img">${title}${parts.join('')}</svg>`;
}

// ---------------------------------------------------------------------------
// Stacked columns by period (e.g. deals expiring per quarter, India vs UK).

export interface ColumnDatum {
  label: string;
  values: Record<string, number>;
}

export interface ColumnChartOpts {
  data: ColumnDatum[];
  series: Array<{ key: string; label: string }>;
  colors: ChartColors;
  width?: number;
  height?: number;
  title?: string;
  subtitle?: string;
  yLabel?: string;
}

/** Whole-number axis: step from 1/2/5 × 10^k so there are at most five intervals. */
export function niceAxis(maxValue: number): { max: number; step: number } {
  const target = Math.max(1, maxValue) / 5;
  const pow = 10 ** Math.floor(Math.log10(target));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= target) ?? 10 * pow);
  return { max: Math.max(step, Math.ceil(Math.max(1, maxValue) / step) * step), step };
}

export function stackedColumns(o: ColumnChartOpts): string {
  const width = o.width ?? 720;
  const height = o.height ?? 300;
  const top = (o.title ? 26 : 0) + (o.subtitle ? 18 : 0) + 12;
  const legendH = o.series.length > 1 ? 24 : 0;
  const bottom = 34 + legendH;
  const left = 34;
  const right = 8;
  const plotH = height - top - bottom;
  const plotW = width - left - right;
  const totals = o.data.map((d) => o.series.reduce((s, k) => s + (d.values[k.key] ?? 0), 0));
  const { max, step } = niceAxis(Math.max(1, ...totals));
  const band = plotW / Math.max(1, o.data.length);
  const barW = Math.min(24, band * 0.6);
  const yOf = (v: number) => top + plotH - (v / max) * plotH;
  const parts: string[] = [];
  if (o.title) parts.push(`<text x="0" y="16" font-size="15" font-weight="700" fill="${o.colors.ink}">${x(o.title)}</text>`);
  if (o.subtitle) parts.push(`<text x="0" y="${o.title ? 36 : 14}" font-size="12" fill="${o.colors.inkSecondary}">${x(o.subtitle)}</text>`);
  for (let v = 0; v <= max; v += step) {
    const yy = yOf(v);
    parts.push(`<line x1="${left}" x2="${width - right}" y1="${yy}" y2="${yy}" stroke="${v === 0 ? o.colors.baseline : o.colors.grid}" stroke-width="1"/>`);
    parts.push(`<text x="${left - 6}" y="${yy + 4}" font-size="11" text-anchor="end" fill="${o.colors.muted}" style="font-variant-numeric: tabular-nums">${v}</text>`);
  }
  o.data.forEach((d, i) => {
    const cx = left + band * i + band / 2;
    let acc = 0;
    const present = o.series.filter((s) => (d.values[s.key] ?? 0) > 0);
    present.forEach((s, si) => {
      const v = d.values[s.key]!;
      const y0 = yOf(acc);
      const y1 = yOf(acc + v);
      const isTop = si === present.length - 1;
      const h = Math.max(0, y0 - y1 - (isTop ? 0 : 2)); // 2px surface gap between segments
      const yTop = y1 + (isTop ? 0 : 2);
      const color = o.colors.series[o.series.findIndex((q) => q.key === s.key)]!;
      const tip = `${d.label}: ${v} ${s.label}`;
      if (isTop && h > 4) {
        const r = 4;
        const xl = cx - barW / 2;
        const xr = cx + barW / 2;
        parts.push(
          `<path d="M${xl},${y0 - (si === 0 ? 0 : 0)} V${yTop + r} Q${xl},${yTop} ${xl + r},${yTop} H${xr - r} Q${xr},${yTop} ${xr},${yTop + r} V${y0} Z" fill="${color}"><title>${x(tip)}</title></path>`,
        );
      } else {
        parts.push(`<rect x="${cx - barW / 2}" y="${yTop}" width="${barW}" height="${h}" fill="${color}"><title>${x(tip)}</title></rect>`);
      }
      acc += v;
    });
    if (totals[i]) parts.push(`<text x="${cx}" y="${yOf(totals[i]!) - 5}" font-size="11" text-anchor="middle" fill="${o.colors.inkSecondary}">${totals[i]}</text>`);
    parts.push(`<text x="${cx}" y="${top + plotH + 16}" font-size="11" text-anchor="middle" fill="${o.colors.muted}">${x(d.label)}</text>`);
  });
  if (o.series.length > 1) {
    let lx = left;
    const ly = height - 14;
    for (const [i, s] of o.series.entries()) {
      parts.push(`<rect x="${lx}" y="${ly - 9}" width="10" height="10" rx="2" fill="${o.colors.series[i]}"/><text x="${lx + 15}" y="${ly}" font-size="12" fill="${o.colors.inkSecondary}">${x(s.label)}</text>`);
      lx += 30 + s.label.length * 7;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="${FONT}" role="img">${parts.join('')}</svg>`;
}
