import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { Deal, FxTable, Org, Property } from '../schema.ts';
import type { z } from 'zod';

export interface Dataset {
  deals: Deal[];
  orgs: Map<string, Org>;
  properties: Map<string, Property>;
  fx: FxTable;
}

export interface LoadIssue {
  file: string;
  message: string;
}

function readDir<T extends z.ZodTypeAny>(dir: string, schema: T, issues: LoadIssue[]): Array<z.infer<T>> {
  if (!existsSync(dir)) return [];
  const out: Array<z.infer<T>> = [];
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const file = join(dir, name);
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      issues.push({ file, message: `Invalid JSON: ${(e as Error).message}` });
      continue;
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      for (const i of parsed.error.issues) issues.push({ file, message: `${i.path.join('.') || '(root)'}: ${i.message}` });
      continue;
    }
    const idFromFile = name.replace(/\.json$/, '');
    if ((parsed.data as { id?: string }).id !== idFromFile)
      issues.push({ file, message: `id "${(parsed.data as { id?: string }).id}" does not match file name "${idFromFile}"` });
    out.push(parsed.data);
  }
  return out;
}

export function dataDir(root = process.cwd()): string {
  return process.env.RR_DATA_DIR ?? join(root, 'data');
}

/** Load and schema-check the public dataset. Never reads anything outside `data/`. */
export function loadDataset(dir = dataDir()): { dataset: Dataset; issues: LoadIssue[] } {
  const issues: LoadIssue[] = [];
  const deals = readDir(join(dir, 'deals'), Deal, issues);
  const orgs = readDir(join(dir, 'orgs'), Org, issues);
  const properties = readDir(join(dir, 'properties'), Property, issues);
  const fx = FxTable.parse(JSON.parse(readFileSync(join(dir, 'fx.json'), 'utf8')));
  return {
    dataset: {
      deals,
      orgs: new Map(orgs.map((o) => [o.id, o])),
      properties: new Map(properties.map((p) => [p.id, p])),
      fx,
    },
    issues,
  };
}

export function loadDatasetOrThrow(dir = dataDir()): Dataset {
  const { dataset, issues } = loadDataset(dir);
  if (issues.length) {
    const lines = issues.slice(0, 30).map((i) => `  ${i.file}: ${i.message}`);
    throw new Error(`Dataset has ${issues.length} schema issue(s):\n${lines.join('\n')}`);
  }
  return dataset;
}
