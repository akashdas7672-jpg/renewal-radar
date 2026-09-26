# Renewal Radar — working rules

## Processes

- **Never kill processes by name or pattern.** No `pkill`, `killall`, `kill $(pgrep …)`, or anything else that matches on a name or command-line pattern. A pattern like `cat` also matches every path containing "Application", which closes the user's apps.
- Only stop processes **you started**, **by PID**. Record the PID when you start something (for example `$!` after backgrounding, or the id returned by a tool), and stop only that PID. For dev servers started through the preview tools, use their own stop command.
- If a command hangs waiting on stdin, stop that one command. Don't go hunting for processes.

## Data

- Every record follows `docs/RESEARCH_GUIDE.md`: only facts seen in a source, verbatim figures, and no invented URLs. Wikipedia is never a source.
- Don't reach web content through general search engines or news aggregators (Google, Bing, Brave, DuckDuckGo, Google News RSS). Respect robots.txt.
- Confidence is derived, never stored. A published value changes only with a `correction` change-log entry. Then run `npm run corrections`.
- The private lead file (`private/`) is never read by the site or the brief, and is never committed.

## Paid services

- Ask before using any paid service or API (including Apify and the Anthropic API).

## Checks before committing

```bash
npm run check   # typecheck, tests, validate, build
```
