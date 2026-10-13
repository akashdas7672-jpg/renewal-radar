/**
 * PRIVATE sales layer. Reads the git-ignored private/leads.json and joins it to
 * the public dataset at runtime, for local tools only (review CLI, `npm run
 * leads`). The site build and the brief must never import this module —
 * tests/private-isolation.test.ts enforces that.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const LEAD_STATUSES = ['new', 'researching', 'contacted', 'in-conversation', 'proposal', 'client', 'not-now', 'not-a-fit'] as const;

export const LeadEntry = z.strictObject({
  /** An org id or property id from data/. */
  id: z.string(),
  kind: z.enum(['org', 'property']),
  status: z.enum(LEAD_STATUSES),
  product: z.enum(['sponsor-proof', 'consultancy', 'both']).optional(),
  owner: z.string().optional(),
  nextStep: z.string().optional(),
  nextDate: z.string().optional(),
  notes: z.string().optional(),
  updated: z.string(),
});
export type LeadEntry = z.infer<typeof LeadEntry>;
export const LeadFile = z.strictObject({ leads: z.array(LeadEntry) });

export function leadsPath(): string {
  return process.env.RR_LEADS_FILE ?? join('private', 'leads.json');
}

export function loadLeads(path = leadsPath()): Map<string, LeadEntry> {
  if (!existsSync(path)) return new Map();
  const parsed = LeadFile.parse(JSON.parse(readFileSync(path, 'utf8')));
  return new Map(parsed.leads.map((l) => [l.id, l]));
}

export function leadStatusFor(leads: Map<string, LeadEntry>, id: string): string | null {
  const l = leads.get(id);
  return l ? `${id}: ${l.status}${l.nextStep ? ` → ${l.nextStep}` : ''}` : null;
}
