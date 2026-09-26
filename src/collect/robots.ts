/**
 * robots.txt parsing and matching (RFC 9309): user-agent groups, Allow/Disallow
 * with `*` and `$`, longest match wins, ties go to Allow; Crawl-delay honoured.
 *
 * Unreachable robots.txt: 404/410 and other 4xx → allowed (per the RFC), except
 * 401/403, which we treat as "this site is blocking automated clients" and
 * therefore as disallow-all. 5xx or network failure → disallow-all.
 */

export interface RobotsRule {
  allow: boolean;
  path: string;
}

export interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
  crawlDelay?: number;
}

export type RobotsPolicy = { kind: 'allow-all' } | { kind: 'disallow-all'; reason: string } | { kind: 'rules'; groups: RobotsGroup[] };

export function parseRobots(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === 'allow' || key === 'disallow') {
      if (value === '' && key === 'disallow') continue; // "Disallow:" = allow everything
      current.rules.push({ allow: key === 'allow', path: value });
    } else if (key === 'crawl-delay') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) current.crawlDelay = n;
    }
  }
  return groups;
}

/** The groups that apply to `token` (our product token), falling back to `*`. */
export function groupsFor(groups: RobotsGroup[], token: string): RobotsGroup[] {
  const t = token.toLowerCase();
  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && t.includes(a)));
  return specific.length ? specific : groups.filter((g) => g.agents.includes('*'));
}

function patternToRegExp(path: string): RegExp {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

export function isAllowed(policy: RobotsPolicy, token: string, urlPath: string): boolean {
  if (policy.kind === 'allow-all') return true;
  if (policy.kind === 'disallow-all') return false;
  const rules = groupsFor(policy.groups, token).flatMap((g) => g.rules);
  let best: RobotsRule | null = null;
  for (const r of rules) {
    if (!patternToRegExp(r.path).test(urlPath)) continue;
    const len = r.path.replace(/[*$]/g, '').length;
    const bestLen = best ? best.path.replace(/[*$]/g, '').length : -1;
    if (len > bestLen || (len === bestLen && r.allow && !best!.allow)) best = r;
  }
  return best ? best.allow : true;
}

export function crawlDelaySeconds(policy: RobotsPolicy, token: string): number | undefined {
  if (policy.kind !== 'rules') return undefined;
  const delays = groupsFor(policy.groups, token)
    .map((g) => g.crawlDelay)
    .filter((d): d is number => d !== undefined);
  return delays.length ? Math.max(...delays) : undefined;
}

export function policyFromResponse(status: number, body: string): RobotsPolicy {
  if (status >= 200 && status < 300) return { kind: 'rules', groups: parseRobots(body) };
  if (status === 401 || status === 403) return { kind: 'disallow-all', reason: `robots.txt returned ${status}` };
  if (status >= 400 && status < 500) return { kind: 'allow-all' };
  return { kind: 'disallow-all', reason: `robots.txt returned ${status}` };
}
