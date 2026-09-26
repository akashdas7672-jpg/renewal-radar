import { USER_AGENT, UA_TOKEN } from './sources.ts';
import { crawlDelaySeconds, isAllowed, policyFromResponse, type RobotsPolicy } from './robots.ts';

const MIN_DELAY_MS = 2_000;
const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 3;

/** Polite HTTP client: robots.txt checked for every host (redirect targets too), one request per host at a time, spaced. */
export class PoliteClient {
  private robots = new Map<string, Promise<RobotsPolicy>>();
  private lastHit = new Map<string, number>();
  readonly log: string[] = [];

  constructor(private fetchImpl: typeof fetch = fetch) {}

  private async raw(url: string, accept: string): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      return await this.fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: accept },
        redirect: 'manual',
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async policy(origin: string): Promise<RobotsPolicy> {
    if (!this.robots.has(origin)) {
      this.robots.set(
        origin,
        (async () => {
          try {
            const res = await this.raw(`${origin}/robots.txt`, 'text/plain');
            return policyFromResponse(res.status, res.status < 300 ? await res.text() : '');
          } catch (e) {
            return { kind: 'disallow-all', reason: `robots.txt unreachable: ${(e as Error).message}` } as RobotsPolicy;
          }
        })(),
      );
    }
    return this.robots.get(origin)!;
  }

  private async wait(origin: string, policy: RobotsPolicy): Promise<void> {
    const delay = Math.max(MIN_DELAY_MS, (crawlDelaySeconds(policy, UA_TOKEN) ?? 0) * 1000);
    const last = this.lastHit.get(origin) ?? 0;
    const due = last + delay - Date.now();
    if (due > 0) await new Promise((r) => setTimeout(r, due));
    this.lastHit.set(origin, Date.now());
  }

  /** Returns null (and logs why) when robots.txt forbids the URL or the request fails. */
  async get(url: string, accept = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'): Promise<{ url: string; status: number; body: string } | null> {
    let current = url;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const u = new URL(current);
      const policy = await this.policy(u.origin);
      if (!isAllowed(policy, UA_TOKEN, u.pathname + u.search)) {
        this.log.push(`skipped (robots.txt${policy.kind === 'disallow-all' ? `: ${policy.reason}` : ''}): ${current}`);
        return null;
      }
      await this.wait(u.origin, policy);
      let res: Response;
      try {
        res = await this.raw(current, accept);
      } catch (e) {
        this.log.push(`failed (${(e as Error).message}): ${current}`);
        return null;
      }
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location')!, current).toString();
        continue;
      }
      if (res.status >= 400) {
        this.log.push(`HTTP ${res.status}: ${current}`);
        return null;
      }
      return { url: current, status: res.status, body: await res.text() };
    }
    this.log.push(`too many redirects: ${url}`);
    return null;
  }
}
