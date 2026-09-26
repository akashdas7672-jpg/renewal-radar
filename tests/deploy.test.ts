import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertPublishable, build } from '../src/site/build.ts';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('Cloudflare Pages readiness', () => {
  it('refuses to build on Pages without a real corrections address', () => {
    expect(() => assertPublishable({ CF_PAGES: '1' })).toThrow(/CORRECTIONS_EMAIL/);
    expect(() => assertPublishable({ CF_PAGES: '1', CORRECTIONS_EMAIL: 'corrections@example.com' })).toThrow();
    expect(() => assertPublishable({ CF_PAGES: '1', CORRECTIONS_EMAIL: 'desk@renewalradar.co' })).not.toThrow();
    expect(() => assertPublishable({})).not.toThrow(); // local builds are fine
  });

  it('ships _headers at the root and no inline scripts or handlers (CSP script-src self)', () => {
    process.env.RR_TODAY = '2026-09-26';
    const out = mkdtempSync(join(tmpdir(), 'rr-deploy-'));
    build(out);
    expect(existsSync(join(out, '_headers'))).toBe(true);
    expect(readFileSync(join(out, '_headers'), 'utf8')).toContain("script-src 'self'");
    expect(existsSync(join(out, '404.html'))).toBe(true);
    const offenders = walk(out)
      .filter((f) => f.endsWith('.html'))
      .filter((f) => /<script(?![^>]*\bsrc=)[^>]*>|\son[a-z]+="/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
