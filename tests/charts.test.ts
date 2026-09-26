import { describe, expect, it } from 'vitest';
import { niceAxis, stackedColumns, unitChart, LIGHT } from '../src/charts/svg.ts';

describe('chart axes and marks', () => {
  it('uses whole-number ticks for counts', () => {
    for (const n of [1, 3, 5, 6, 8, 9, 13, 27, 48, 120]) {
      const { max, step } = niceAxis(n);
      expect(Number.isInteger(step)).toBe(true);
      expect(max).toBeGreaterThanOrEqual(n);
      expect(max / step).toBeLessThanOrEqual(5);
    }
    expect(niceAxis(8)).toEqual({ max: 8, step: 2 });
    expect(niceAxis(9)).toEqual({ max: 10, step: 2 });
  });

  it('renders tick labels without fractions', () => {
    const svg = stackedColumns({ data: [{ label: 'Q1', values: { IN: 1, UK: 7 } }], series: [{ key: 'IN', label: 'India' }, { key: 'UK', label: 'UK' }], colors: LIGHT });
    const ticks = [...svg.matchAll(/tabular-nums">([^<]+)</g)].map((m) => m[1]);
    expect(ticks.every((t) => /^\d+$/.test(t!))).toBe(true);
    expect(svg).toContain('<title>Q1: 7 UK</title>');
  });

  it('gives every unit a tooltip and a legend entry per category', () => {
    const svg = unitChart({
      rows: [{ label: 'India · Cricket', units: [{ category: 'automotive', title: 'Apollo Tyres → India' }, { category: 'technology', title: 'Google → IPL' }] }],
      categoryLabels: { automotive: 'Automotive & tyres', technology: 'Technology' },
      categoryOrder: ['automotive', 'technology'],
      colors: LIGHT,
    });
    expect(svg).toContain('<title>Apollo Tyres → India</title>');
    expect(svg).toContain('Automotive &amp; tyres');
    expect(svg).toContain('Technology');
  });
});
