import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CANARY = 'CANARY-LEAD-7f3a9c';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Follow relative imports from an entry file; return every file reached. */
function importGraph(entry: string, seen = new Set<string>()): Set<string> {
  const file = resolve(entry);
  if (seen.has(file)) return seen;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const spec = m[1] ?? m[2]!;
    importGraph(resolve(dirname(file), spec), seen);
  }
  return seen;
}

describe('the private lead file never reaches the public build', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'rr-private-'));
  const leadsFile = join(tmp, 'leads.json');
  const outDir = join(tmp, 'dist');
  const briefDir = join(tmp, 'briefs');
  const prev = { leads: process.env.RR_LEADS_FILE, today: process.env.RR_TODAY };

  beforeAll(() => {
    writeFileSync(
      leadsFile,
      JSON.stringify({
        leads: [
          { id: 'apollo-tyres', kind: 'org', status: 'proposal', nextStep: `${CANARY} call on Monday`, notes: `${CANARY} budget holder`, updated: '2026-09-26' },
          { id: 'arsenal', kind: 'property', status: 'contacted', notes: CANARY, updated: '2026-09-26' },
        ],
      }),
    );
    process.env.RR_LEADS_FILE = leadsFile;
    process.env.RR_TODAY = '2026-09-26';
  });
  afterAll(() => {
    if (prev.leads === undefined) delete process.env.RR_LEADS_FILE;
    else process.env.RR_LEADS_FILE = prev.leads;
    if (prev.today === undefined) delete process.env.RR_TODAY;
    else process.env.RR_TODAY = prev.today;
  });

  it('the site build and the brief do not import the private module', () => {
    for (const entry of ['src/site/build.ts', 'src/brief/cli.ts']) {
      const reached = [...importGraph(entry)].map((f) => f.replace(resolve('.') + '/', ''));
      expect(reached.filter((f) => f.startsWith('src/private/')), `${entry} reaches src/private`).toEqual([]);
    }
  });

  it('with a lead file present, no trace of it appears in the built site or the brief', async () => {
    const { loadLeads } = await import('../src/private/leads.ts');
    expect(loadLeads().size).toBe(2); // the canary file is really there and readable
    const { build } = await import('../src/site/build.ts');
    const { writeBrief } = await import('../src/brief/cli.ts');
    build(outDir);
    writeBrief('2026-09-26', briefDir, '');
    const files = [...walk(outDir), ...walk(briefDir)];
    expect(files.length).toBeGreaterThan(10);
    const leaks = files.filter((f) => /\.(html|json|md|js|css|txt|svg)$/.test(f) && readFileSync(f, 'utf8').includes(CANARY));
    expect(leaks).toEqual([]);
    const statuses = files.filter((f) => f.endsWith('.json')).filter((f) => /"(lead|leads|nextStep)"\s*:/.test(readFileSync(f, 'utf8')));
    expect(statuses).toEqual([]);
  });

  it('git ignores the private directory and lead files', () => {
    for (const p of ['private/leads.json', 'private/leads-report.md', 'leads.json', 'my.leads.json']) {
      expect(() => execFileSync('git', ['check-ignore', '-q', p])).not.toThrow();
    }
  });

  it('git tracks the lead-loading source code (only the data folder is ignored)', () => {
    for (const p of ['src/private/leads.ts', 'src/private/cli.ts']) {
      expect(() => execFileSync('git', ['check-ignore', '-q', p]), `${p} must not be git-ignored`).toThrow();
    }
  });

  it('the public data directory holds no lead file', () => {
    const offenders = walk('data').filter((f) => /lead/i.test(f));
    expect(offenders).toEqual([]);
  });
});
