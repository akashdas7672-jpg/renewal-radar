import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPETITIONS, SPORTS } from '../src/taxonomy.ts';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('taxonomy drives everything (stage-2 sports need no code changes)', () => {
  it('every competition points at a known sport', () => {
    const ids = new Set(SPORTS.map((s) => s.id));
    for (const c of COMPETITIONS) expect(ids.has(c.sport)).toBe(true);
  });

  it('competition ids are unique and parents exist', () => {
    const ids = COMPETITIONS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of COMPETITIONS) if ('parent' in c) expect(ids).toContain(c.parent);
  });

  it('no code outside the taxonomy branches on a sport name', () => {
    const offenders: string[] = [];
    for (const file of walk('src')) {
      if (file.endsWith('taxonomy.ts')) continue;
      const text = readFileSync(file, 'utf8');
      if (/(===|!==|case)\s*['"](cricket|football|kabaddi)['"]/.test(text)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('kabaddi is not added yet', () => {
    expect(SPORTS.map((s) => s.id)).not.toContain('kabaddi');
  });
});
