# Renewal Radar

A verified tracker of sponsorship, rights and ownership deals in **cricket and football** in **India and the UK**, with a weekly briefing. Every record names its sponsor, property and seller, its sources, and how sure we are. Its end date sits front and centre.

- **Data**: one JSON file per deal in `data/deals/`, validated against a schema in CI. Git history is the audit trail, and `CORRECTIONS.md` lists every change to a published value.
- **Site**: a static site with no framework and a single CSS file, built into `dist/`.
- **Brief**: `npm run brief` writes the weekly Markdown brief, a LinkedIn draft, a 60–90 s video script and a chart PNG.

## Quick start

```bash
npm install
npm run check        # typecheck + tests + validate + build
npm run serve        # http://localhost:4173
```

Node 20+ is required. Screenshots use your installed Google Chrome, with no browser download.

## The weekly run

```bash
npm run weekly
```

This runs, in order:

1. **collect**: reads the configured feeds (robots.txt permitting), keyword-filters them, extracts facts, dedupes across outlets and against the dataset, and writes review items to `queue/pending/` (git-ignored). It prints a checklist of sources that have to be checked by hand. Paste story URLs from those into `queue/inbox.txt`, one per line, and they're processed on the next run.
2. **review**: **Approve / Edit / Reject / Merge** each item. Nothing reaches `data/` without your decision.
3. **corrections → validate → brief → build**.

Then review the diff and commit `data/`, `CORRECTIONS.md` and `briefs/`.

The optional LLM extraction runs **only** if `ANTHROPIC_API_KEY` is set (it's a paid API, so it's your call). It uses `claude-opus-5` by default (`RR_LLM_MODEL` overrides it) with server-side refusal fallback on. Every value it extracts must appear **verbatim** in the fetched text, or it is dropped. Article text is held in memory only and never stored.

### Correcting a published record

```bash
npm run review -- --correct <deal-id>
```

This opens the record in `$EDITOR`. If a published value changed (figures, end date, parties, type, dates), it asks for a public reason, appends `correction` entries to the change log and regenerates `CORRECTIONS.md`. CI fails if a published value changes without a change-log entry (`scripts/check-value-changes.ts`), or if `CORRECTIONS.md` is stale.

## Private sales layer

Lead statuses live in **`private/leads.json`**, which is git-ignored and never built:

```bash
npm run leads -- --init   # creates private/leads.json
npm run leads             # writes private/leads-report.md, joined to the public data
```

Only local tools read it: the review CLI shows the lead status next to each item. `tests/private-isolation.test.ts` builds the site and the brief with a canary lead file present and fails if any trace reaches the output. It also fails if `src/site` or `src/brief` imports `src/private`, or if git stops ignoring the file.

## Data model

See [`docs/RESEARCH_GUIDE.md`](docs/RESEARCH_GUIDE.md) for the full standard every record meets, and `src/schema.ts` / `schema/*.schema.json` for the schema. In brief:

| | |
|---|---|
| Parties | `counterparty` (sponsor/brand/investor) · `properties[]` (one deal can cover several) · `seller` |
| Where | `country` (IN/UK), `sport`, `competition` (with its tier), `gender` (men / women / both) |
| Deal | `dealType`: title, powered-by, front-of-shirt, kit, sleeve, back-of-shirt, associate, official partner, supplier, naming, media rights, hosting, ownership |
| Dates | `announced`, `termStart`, **`expiry`** with precision (day / month / season / year / undisclosed) |
| Value | `figures[]`: stated verbatim, normalised amount, currency, basis, form, **who produced it**, sources |
| Evidence | `sources[]`: outlet, date, headline, kind (filing / party / outlet / estimate / sponsored / listing), claim, paywall |
| Confidence | **derived**, never stored: Filed · Disclosed by a party · Reported by a named outlet · Third-party estimate · Sponsored content · Stated intent · Disputed · Sponsor listed, no terms |
| Risk | on the sponsor org: betting, real-money gaming, surrogate betting and substitute names, each with the restricting rule |
| Rosters | `rosterSeasons[]`, giving the first and last season on the property's sponsor list |
| Audit | `lastVerified`, `notes`, an append-only `changelog[]` |

**Adding a sport (stage 2, kabaddi):** add it to `SPORTS` in `src/taxonomy.ts` with `core: true`, then add its competitions to `COMPETITIONS` and, optionally, a roster league. No other code branches on a sport name, and a test enforces that.

## Commands

| Command | What it does |
|---|---|
| `npm run check` | typecheck, tests, validate, build |
| `npm run validate` | schema, referential integrity, freshness of `CORRECTIONS.md` |
| `npm run build` / `npm run serve` | build `dist/` / serve it locally |
| `npm run collect` / `npm run review` | weekly collection / review queue |
| `npm run brief` | `briefs/brief-YYYY-MM-DD.md` + LinkedIn + video script + chart |
| `npm run leads` | private lead report (local only) |
| `npm run screenshots` | 375 px and 1440 px screenshots into `docs/screenshots/` |
| `npm run schema` | regenerate `schema/*.schema.json` |
| `npx tsx scripts/update-fx.ts` | refresh `data/fx.json` from the ECB reference rates |

## Configuration (environment variables)

| Variable | Used by | Default |
|---|---|---|
| `CORRECTIONS_EMAIL` | site "Suggest a correction" mailto | placeholder locally; **required on Cloudflare Pages** (the build fails without it) |
| `REPO_URL` | per-record "git log" links | none (leave unset while the repo is private) |
| `SITE_URL` | absolute links in the brief/LinkedIn; `sitemap.xml` | relative links, no sitemap |
| `BASE_PATH` | site served from a sub-path (e.g. `/renewal-radar/`) | `/` |
| `ANTHROPIC_API_KEY`, `RR_LLM_MODEL` | optional LLM extraction | off |
| `RR_TODAY` | pin "today" (tests, re-running an old brief) | today |

## Hosting

Not deployed. The target is **Cloudflare Pages, built from a private GitHub repo**; the steps are in [`docs/DEPLOY.md`](docs/DEPLOY.md). Build command `npm run build`, output `dist`. On Pages the build refuses to run until `CORRECTIONS_EMAIL` is set.

## Principles

We link and summarise; we never republish. Paid content is tagged. Betting, surrogate-betting and substitute-name brands are labelled. Values stay in their original currency, and any conversion shows its rate and date. Undisclosed stays undisclosed. Corrections are made quickly and publicly. No logos.
