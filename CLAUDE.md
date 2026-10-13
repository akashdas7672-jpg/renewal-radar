# Renewal Radar — working rules

Start with `HANDOFF.md` (state, decisions, workflow, open questions). Commands are in `README.md`; the sourcing standard is in `docs/RESEARCH_GUIDE.md`.

## Processes

- **Never kill processes by name or pattern.** No `pkill`, `killall`, `kill $(pgrep …)`, or anything else that matches on a name or command-line pattern. A pattern like `cat` also matches every path containing "Application", which closes the user's apps.
- Only stop processes **you started**, **by PID**. Record the PID when you start something (for example `$!` after backgrounding, or the id returned by a tool), and stop only that PID. For dev servers started through the preview tools, use their own stop command.
- If a command hangs waiting on stdin, stop that one command. Don't go hunting for processes.

## Data

- Every record follows `docs/RESEARCH_GUIDE.md`: only facts seen in a source, verbatim figures, and no invented URLs. Wikipedia is for discovery only and is never a source.
- Don't reach web content through general search engines or news aggregators (Google, Bing, Brave, DuckDuckGo, Google News or Bing News RSS). Respect robots.txt.
- Never record an outlet's currency conversion as a figure. Keep values in their original currency.
- Existing records are append-only. Confidence is derived, never stored. A published value changes only with a `correction` change-log entry naming the field. Then run `npm run corrections`.
- When unsure, leave it out and list it for the owner. Don't guess (unverified sponsors, risk flags without a source).
- The private lead file (`/private/`) is never read by the site or the brief, and is never committed. `src/private/` is source code and **is** committed.

## Counts and the brief

- Every count comes from `src/lib/counts.ts` (`npm run stats`). Never hand-sum counts for the site, the brief or a summary.
- The weekly brief stays a five-minute read. Every number in the brief, the LinkedIn draft and the video script must trace to the dataset (`tests/brief.test.ts`). The video script stays within 60–90 seconds.

## Collector

- Honour robots.txt. A robots.txt that returns 401/403 means disallow. Never spoof the User-Agent or work around a block. Sites that block us go on the manual checklist.
- Article pages are fetched only where `articleFetch` is true in `src/collect/sources.ts`, after the site's terms have been checked.

## Research agents

- WebSearch has a session budget shared by all subagents. Give each agent an explicit cap and have it do the rest with WebFetch.
- While background agents are writing `data/`, commit with explicit paths (`git add src tests …`), never `git add -A`.

## Paid services and publishing

- Ask before using any paid service or API (including Apify and the Anthropic API).
- Don't deploy, publish, push or create remotes until the owner says so. Leave `CORRECTIONS_EMAIL` for the owner to fill in.

## Checks before committing

```bash
npm run check   # typecheck, tests, validate, build
```
