import { Resvg } from '@resvg/resvg-js';
import type { Dataset } from '../lib/load.ts';
import { buildViews } from '../lib/derive.ts';
import { expiryChart } from '../charts/data.ts';
import { LIGHT } from '../charts/svg.ts';

/** The brief's chart: deals that could end in the next 24 months, by quarter, as a PNG with alt text. */
export function briefChart(ds: Dataset, todayIso: string): { png: Buffer; svg: string; alt: string } {
  const views = buildViews(ds, todayIso);
  const { svg, alt } = expiryChart({ ds, views, today: todayIso }, LIGHT, 1080, 'Deals that could end, by quarter', 'Next 24 months · deals with a known end date · India and UK');
  const withBg = svg.replace('role="img">', `role="img"><rect width="100%" height="100%" fill="${LIGHT.surface}"/>`);
  const png = new Resvg(withBg, {
    fitTo: { mode: 'width', value: 1080 },
    font: { loadSystemFonts: true, defaultFontFamily: 'Helvetica' },
    background: LIGHT.surface,
  })
    .render()
    .asPng();
  return { png, svg: withBg, alt };
}
