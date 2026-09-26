# Renewal Radar — build plan

A verified tracker of sponsorship, rights and ownership deals in **cricket and football**, in **India and the UK**, plus a weekly briefing. Everything outside that scope lives on a small, hand-kept **watchlist**.

This plan is written before any building starts. Each numbered step below ends in its own commit.

---

## 0. Decisions and interpretations (read these first)

| Topic | Decision |
|---|---|
| Attached notes | No notes were attached to the brief. Backfill starts from primary research; if notes turn up later they go through the review queue as leads, never as sources. |
| Backfill window | Applies to *announcements*: India from 22 Aug 2025, UK from 1 Jul 2025. Roster pages (PL, WSL, IPL, WPL) need every current sponsor, so a deal that is active in the current season is recorded even if it was signed earlier. Those rows are marked `origin: "roster"`, so window-only counts can exclude them. |
| "Tier" | Two separate fields. `level` = where the competition sits (Premier League 1, Championship 2 … National League 5). `dealType` = the kind of deal (title, powered-by, associate, official partner, supplier, front-of-shirt, sleeve, kit, naming, media rights, hosting, ownership). |
| Confidence | **Derived, never stored.** It is computed from the sources every time the site, brief or validator runs, so it can't drift from the evidence. |
| Expiry precision | `day` / `month` / `year` / `season` (split-year, e.g. "end of 2027/28") / `undisclosed` ("multi-year, undisclosed"). `season` is added because UK deals are nearly always reported that way. It maps to a 1 May–30 Jun window in the second year. |
| Values | Optional. Stored as published (`stated`, verbatim), plus a normalised amount, currency, basis (total / per year / per match / per season), form (cash / in kind / mixed) and who produced the figure. Undisclosed stays undisclosed. Nothing is inferred. |
| Currency | Shown in original currency (₹ crore, £, US$, €). Any conversion is shown with its rate, the date and the reference (ECB euro reference rates; cross rates derived and labelled). |
| Paid services | Nothing paid is used without asking. Backfill research uses the web search/fetch built into this coding environment. Apify is **not** used. The Anthropic API is optional in code and is only called when `ANTHROPIC_API_KEY` is set; I will not set it or call it. |
| Stage 2 (kabaddi) | Not added. Sports, competitions and their rules live in one taxonomy module that the schema reads, so adding kabaddi means adding one sport and its competitions (PKL etc.). No code paths branch on a sport name. A test enforces this. |
| Deploy | Nothing is deployed. The final report names the simplest free host. |

---

## 1. Repository layout

```
data/
  deals/<deal-id>.json        one file per deal (the public dataset)
  orgs/<org-id>.json          sponsors, brands, investors, sellers, parent groups
  properties/<prop-id>.json   teams, competitions, events, venues
  fx.json                     dated reference rates used for conversions
schema/                       generated JSON Schema (for editors and outside contributors)
src/
  taxonomy.ts                 sports, countries, competitions, deal types, categories, risk rules
  schema.ts                   zod schemas → TS types + JSON Schema
  lib/                        confidence, expiry, currency, dedupe, names, rosters, sponsored-content, load
  collect/                    feeds, robots.txt, keyword filter, deterministic extraction, optional LLM extraction
  review/                     review-queue CLI (Approve / Edit / Reject / Merge)
  site/                       static site generator (no framework), templates, CSS, tiny filter JS
  brief/                      weekly brief, chart (SVG → PNG), LinkedIn draft, video script
  private/                    loader for the git-ignored lead file (local tools only)
scripts/                      validate, corrections, value-change guard, screenshots
tests/
briefs/                       generated weekly briefs (committed: they're published output)
private/                      GIT-IGNORED: leads.json (sales pipeline)
queue/                        GIT-IGNORED: review queue + seen-URL ledger
dist/                         GIT-IGNORED: built site
CORRECTIONS.md                generated from `correction` changelog entries, and checked in CI
```

## 2. Data model (one record per deal)

`data/deals/<id>.json`, validated by zod (`src/schema.ts`) and exported as JSON Schema:

- **Identity**: `id`, `title`, `status` (`active` · `intent` · `proposed` · `expired` · `terminated`), `watchlist` (bool), `origin` (`news` · `roster`).
- **Parties**: `counterparty` (org id: sponsor/brand/investor/broadcaster), `properties[]` (property ids, so one deal can cover several), `seller` (org id: league, club, franchise, parent group). `multiProperty` is derived.
- **Where**: `country` (`IN` · `UK`), `sport`, `competition` (taxonomy id; `level` comes from the taxonomy), `gender` (`men` · `women` · `both`), so every women's deal is tagged.
- **Deal**: `dealType`, `categoryOverride?` (brand category otherwise comes from the org).
- **Dates**: `announced`, `termStart` (partial date), `expiry {precision, value}`, `endedOn?`. Expiry is the primary field.
- **Value**: `figures[]`. Each has `stated` (verbatim), `amount`, `currency`, `basis`, `termYears?`, `matches?`, `form`, `producedBy` (party · filing · outlet · estimate · sponsored), `producer` (who), `sourceIds[]`.
- **Sources**: `sources[]`, each with `id`, `url`, `outlet`, `date`, `headline`, `kind` (filing · party · outlet · estimate · sponsored · listing), `claim` (confirms · intent · denies), `paywalled`, `accessed`.
- **Risk**: comes from the counterparty org (`risk[]`: betting · real-money-gaming · surrogate-betting · substitute-name, each with the restricting jurisdiction and legal basis). The deal shows it.
- **Rosters**: `rosterSeasons[]`, the seasons the sponsor appears on the property's sponsor list. First and last appearances are derived.
- **Replacement**: `replaces[]` (deal ids). This powers "What replaced gambling and gaming money".
- **Audit**: `lastVerified`, `notes`, `changelog[]` (`created` · `update` · `correction` · `source-added` · `verified`, with field/from/to/note). Git history is the full audit trail.

Registries: `orgs/*.json` (name, aliases, parent, HQ country, category, risk) and `properties/*.json` (name, aliases, kind, country, sport, competition, gender, owner orgs). There is one file per entity, so parallel edits don't collide.

### Confidence derivation (pure function, tested)

1. Ignore `sponsored` sources for everything except the sponsored flag. If nothing else is left → **Sponsored content**.
2. Any non-sponsored source `denies` while another `confirms` → **Disputed**.
3. Figures conflict within the highest-authority group that states one (after normalising to per-year and converting currency with dated rates; basis mismatch counts as a conflict; >5% gap counts) → **Disputed**, showing every figure.
4. Otherwise the strongest source type wins: filing → **Filed**; party → **Disclosed by a party**; outlet → **Reported by a named outlet**; estimate → **Third-party estimate**.
5. All remaining sources only state intent → **Stated intent**. Only roster listings → **Sponsor listed, no terms**.

The *value* also carries its own producer label, so an estimate is always labelled **Third-party estimate** even on a deal disclosed by a party.

### Expiry maths (tested)

Every expiry becomes a window `[earliest, latest]`: day → that day; month → first to last day; year → 1 Jan to 31 Dec; season `2027/28` → 1 May to 30 Jun 2028; undisclosed → no window. "Expiring within N months" = window overlaps `[today, today+N months]` (**possibly**). It is **definitely** when `latest ≤ horizon`. Month addition clamps to month end (31 Aug + 6 months = 28/29 Feb).

## 3. Weekly collection → review queue

`npm run collect` (the single weekly command is `npm run weekly` = collect → review → validate → brief):

1. Load source config (India: exchange4media, afaqs, BestMediaInfo, Storyboard18, InsideSport, SportsMint Media incl. Sponsors Watch, ESPNcricinfo, Cricbuzz, Khel Now, The Bridge, official BCCI/IPL/WPL/AIFF/ISL/club/franchise releases; UK: SportsPro, SportBusiness, The Stadium Business, Insider Sport, City AM, The Cricketer, league/club/county releases).
2. For each feed: check robots.txt (cached, honours `Disallow` and `Crawl-delay`), identify with an honest User-Agent, rate-limit per host. Sources without a usable feed are listed as **manual checks** with links. Paywalled sources are link-only. Article pages are fetched only where the config says the site's terms allow it; otherwise only the feed's title and summary are read.
3. Deterministic keyword filter (deal verbs, deal types, tracked properties and aliases, currency patterns), then sponsored-content detection (URL and headline markers).
4. Deterministic extraction (currency amounts, durations, "until 20xx", season spans, known entities).
5. **Optional**: if `ANTHROPIC_API_KEY` is set, LLM extraction. Every extracted value must appear verbatim in the fetched text or it is dropped. The text is held in memory only.
6. Dedupe: cluster candidates across outlets (entity match + title similarity + date proximity), then match each against existing deals. Conflicting figures are kept, which makes the record Disputed.
7. Write `queue/*.json`, which stores **only** headline, URL, date, outlet and extracted facts, never article text.

`npm run review`: for each candidate, **Approve** (creates a draft deal and opens `$EDITOR`), **Edit**, **Reject** (URL remembered so it isn't re-queued) or **Merge** (adds the source and figure to an existing deal, with a changelog entry). Nothing publishes without approval. Editing a published value writes a `correction` changelog entry, and `CORRECTIONS.md` is regenerated from those.

## 4. Private sales layer

`private/leads.json` (git-ignored) holds a lead status per org and per property. Local tools join it at runtime: `npm run leads` writes `private/leads-report.md`, and the review CLI shows the status. The site build and brief **never import** `src/private`. Tests cover this: (a) a canary lead file is present during a test build and the canary string must not appear anywhere in `dist/` or the brief outputs; (b) an import-graph test fails if `src/site` or `src/brief` reaches `src/private`; (c) `git check-ignore` confirms the file is ignored.

## 5. Public site (static, no framework)

A TypeScript generator writes plain HTML and one CSS file. The only JS is a small progressive-enhancement script for filters. Charts are inline SVG built at build time. The look is editorial: serif headlines, tabular figures, hairline rules, one accent colour, light and dark themes, no logos, no dashboard chrome.

- **Home**: this week's changes; *What replaced gambling and gaming money* (category shares of replacement deals, India vs UK, by sport); headline counts.
- **Deals**: server-rendered table/cards with filters (country, sport, competition, level, men's/women's, category, type, confidence, expiry window), search and sort. Deal pages show every source (outlet, date, type, paywall), the figures with their producers, the risk flags and the change log.
- **Renewal Radar**: expiring in 6 / 12 / 24 months, by country and sport, with possible/definite precision.
- **Rosters**: every team's sponsors by deal type for the Premier League, WSL, IPL and WPL (e.g. "Premier League shirt sponsors 2026/27, after the gambling ban"), plus *Brands on more than one team* for every league.
- **Corridor**: India–UK cross-border deals (Indian money in UK sport, UK money in Indian sport, IPL owners in The Hundred).
- **Watchlist**: about a dozen rows, no backfill, updated only when they change.
- **Methodology**, **Corrections**, **Suggest a correction** (mailto). The footer on every page reads "Reported values are as published; see sources."

## 6. Weekly brief

`npm run brief` writes `briefs/brief-YYYY-MM-DD.md` with: new rows; sponsor-list changes; deals expiring within 24 months; one disputed number explained; one chart (`.png` + alt text); and a `[MY TAKE]` placeholder. It's a five-minute read. Watchlist rows appear only when they changed that week. The same `facts` object also drives `linkedin-YYYY-MM-DD.md` and `video-YYYY-MM-DD.md` (a 60–90 s vertical script). A test extracts every number from all three outputs and checks each one against the dataset-derived facts.

## 7. Verification

`npm run typecheck`, `npm test` (vitest: confidence derivation, dedupe, expiry-precision maths, multi-team sponsor detection, currency handling, sponsored-content detection, verbatim LLM guard, private-file isolation, brief numbers), `npm run validate` (schema + referential integrity + CORRECTIONS.md freshness), `npm run build`, and `npm run screenshots` (375 px and 1440 px via the locally installed Chrome). CI runs typecheck, test, validate and build, plus a guard that fails if a published value changes without a changelog entry.

## 8. Build steps (one commit each)

1. `PLAN.md`, `.gitignore`, git init. *(this commit)*
2. Scaffold: package, tsconfig, taxonomy, schema, core libs and their tests.
3. Seed registries (competitions, clubs, governing bodies), then **backfill research** by segment: BCCI/India + state T20; IPL + WPL; Indian football; PL shirts and the gambling ban; PL sleeves/kit/league; EFL/National League/SPFL; WSL/WSL2; UK cricket; Corridor + watchlist. Anchor stories are verified from primary sources first. Target is about 150+ records.
4. Collector, review CLI, optional LLM extractor.
5. Static site.
6. Weekly brief + chart + LinkedIn + video script.
7. CI workflow, README, screenshots, final verification.

## 9. Anchor stories (to be verified from primary sources before they are written)

- India's online gaming law (assent 22 Aug 2025) and the exit of Dream11, My11Circle and others. What replaced them, by category?
- The Premier League front-of-shirt gambling ban from 2026/27. Who replaced each gambling sponsor?
- The ISL commercial partnership expiry (Dec 2025) and the Genius Sports ~₹2,129 crore figure (per year vs 20-year total), recorded as **Disputed** with both readings.
- The India–UK corridor: IPL owners in The Hundred (Oval Invincibles → MI London etc.), Indian brands in UK sport, UK brands in India.
- The women's game: WPL, WSL and The Hundred women's teams, with every women's deal tagged.

## 10. Risks

- **Source access**: some outlets are paywalled or disallow crawling. Those stay link-only, and figures seen only behind a paywall are not recorded.
- **Paid-content contamination** (India): sponsored/"brand" URLs are detected and tagged. A figure that traces only to paid content is labelled that way and never presented as reported.
- **Name drift** (clubs rebranding, e.g. The Hundred teams renamed after IPL-owner investment): handled by aliases on properties plus dated `formerNames`.
- **Stale rosters**: every record has `lastVerified`. The Radar shows staleness.
