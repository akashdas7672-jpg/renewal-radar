# Handoff: Renewal Radar

State as of **13 October 2026**. Read this first, then `CLAUDE.md` (standing rules), `README.md` (commands) and `docs/RESEARCH_GUIDE.md` (sourcing standard). Nothing here depends on chat history.

---

## 1. What this is

Renewal Radar is a verified record of sponsorship, rights and ownership deals in **cricket and football**, in **India and the UK**, plus a weekly briefing. Each record names a sponsor, a property and a seller, so the dataset is also the owner's lead list for Sponsor Proof and the consultancy. A small watchlist covers rights and hosting deals in other sports.

The repo holds everything: data as JSON (one file per deal), a static site generator, the weekly collector and review CLI, the brief generator, tests and CI.

## 2. Current state

**Counts** (from `npm run stats`, the same function the site and brief use; never hand-sum):

| | |
|---|---|
| Records | **487** = 475 deals + 12 watchlist rows |
| By country/sport | UK football 213 · India cricket 154 · UK cricket 67 · India football 41 |
| Active | 423 |
| Could end within 6 / 12 / 24 months | 10 / 40 / 75 |
| Running deals with an undisclosed end date | 309 |
| Women's or mixed deals | 192 |
| Disputed | 2 deals (CMC Markets–Everton; Genius Sports–ISL) + 1 watchlist row (Indian Grand Prix) |
| India–UK corridor deals | 11 |
| Registries | 566 orgs, 257 properties |
| Corrections published | 24 (see `CORRECTIONS.md`) |
| Single-source records | 112 (`npx tsx scripts/audit.ts`), mostly mid-tier rows backed by one club release or official partners page |

- **Build**: 144 tests pass. `npm run check` is clean (0 errors; 4 expected warnings). The site builds 510 pages, including 15 roster pages.
- **Repo**: private on GitHub at https://github.com/akashdas7672-jpg/renewal-radar (`origin`); `main` tracks `origin/main`.
- **Deploy**: nothing is deployed. CI is configured (`.github/workflows/ci.yml`) and runs on every push to `main`.
- **Briefs**: the first is `briefs/brief-2026-09-26.md`, covering the backfill week.

**Coverage by segment** (what is complete, and the known gaps):

| Segment | Status |
|---|---|
| Premier League 2026/27 | Front, sleeve and kit for all 20 clubs. Gambling-ban replacements done for all 11 affected clubs. Sunderland has no front sponsor. No sleeve sponsor for Chelsea or Ipswich. |
| WSL 2026/27 | All 14 clubs confirmed. Women's front sponsor verified for 9; none for Brighton, Liverpool (Turkish Airlines from 2027/28), Man City, Tottenham or West Ham. |
| EFL | League One 23/24 (MK Dons have no front sponsor), League Two 24/24, plus Championship/EFL league-level deals. |
| National League 2026/27 | 24/24 front sponsors. |
| SPFL | League-level deals only (title, cup, media rights, partners). |
| ECB / Hundred / counties | All 8 Hundred stake sales (4 to IPL owners). England partners. County principal sponsors verified for 11 of 18; unverified: Derbyshire, Gloucestershire (main shirt), Hampshire, Lancashire, Leicestershire, Surrey (men), Sussex. |
| BCCI / IPL / WPL 2026 | India team deals including Dream11 → Apollo Tyres. Every IPL team's front-of-shirt sponsor. Kit missing for CSK, KKR, GT, RR and SRH, and for WPL's Gujarat Giants and UP Warriorz. |
| State T20 | TNPL, Maharaja Trophy, UP T20, Delhi PL, MP League, Maharashtra PL (2025 season), Bengal T20. Mostly league partners; team sponsors are thin. |
| ISL | Shirt sponsors for Chennaiyin, FC Goa, East Bengal and Kerala Blasters, plus gaming exits (Melbat, Wolf777 News, DafaNews → ISGL). Unverified: Bengaluru, SC Delhi, Inter Kashi, Jamshedpur, Mohammedan, Mohun Bagan, NorthEast, Odisha, Punjab. |
| Indian Football League (formerly I-League) | Shirt sponsors for only 2 of 10 clubs, plus the league's media rights. |
| Watchlist | 12 rows (F1–Sky to 2034, British GP to 2034, F1–FanCode to 2028, WWE–Netflix, and others). |

## 3. Decisions and why

| Decision | Why |
|---|---|
| **Confidence is derived from sources, never stored** (`src/lib/confidence.ts`) | It can't drift from the evidence. The order is: sponsored-only → disputed → filed → disclosed → reported → estimate → intent → listed. |
| **Values verbatim, original currency, never converted** | The brief demanded it, and conversions hide who produced a number. The site shows a conversion only with its rate and date (ECB reference rates, `data/fx.json`). |
| **Only same-currency figures are compared for disputes** | An outlet's US$ conversion of a ₹ figure, compared at today's rate, created false Disputed tags. |
| **Figures can carry a `component`** (home vs away, bilateral vs ICC) | So legitimately split pricing isn't flagged as Disputed. |
| **Same amount, different basis = Disputed** | This is the Genius Sports case: ₹2,129 crore as a 20-year total versus "annually" (Outlook India). Both readings are kept and no winner is picked. |
| **Expiry has a precision** (day/month/season/year/undisclosed) | The Radar puts each deal in the *earliest* window it could fall in and marks it "possibly" when the precision can't confirm it. A split season ends 1 May–30 Jun. |
| **One counts function** (`src/lib/counts.ts`, `npm run stats`) | A hand-summed count was once wrong. Every number on the site and in the brief now comes from it, and a test checks the built HTML. |
| **Watchlist rows are kept out of the Deals table and the deal counts** | They're other sports. They have their own page. |
| **Gender `both`** for club deals that cover the women's team, unless the women's side has its own record | So that women's deals are tagged, without double-counting women's teams that already have WSL rows. |
| **Corrections come from the change log** (`type: "correction"`) → `CORRECTIONS.md`; CI guard `scripts/check-value-changes.ts` | Fast, public corrections, with the git log as the audit trail. A published value can't change silently. |
| **Collector honours robots.txt; a robots.txt that returns 401/403 means "don't crawl"; no User-Agent spoofing** | The brief said to respect robots and terms. Only 5 outlets offer a feed we may read (afaqs, InsideSport, SportsMint, Khel Now, City AM). The rest are a manual checklist plus a paste-in inbox. Google News RSS is disallowed by its robots.txt. |
| **Article fetching off** (`articleFetch: false` everywhere) | Each site's terms haven't been reviewed. Only feed titles and summaries are read, in memory, and never stored. |
| **LLM extraction optional and off unless `ANTHROPIC_API_KEY` is set** | It's a paid API, so the owner decides. The default model is `claude-opus-5` (`RR_LLM_MODEL` overrides it). A verbatim guard drops any value not found in the text. |
| **Private lead layer**: `/private/leads.json` is git-ignored; `src/private/` (code) is committed; the site and brief never import it | It's sales data. Tests cover it with a canary build, an import graph check and the ignore rules. |
| **Static site, no framework**, editorial design, inline SVG charts; the brief chart is a PNG via resvg | Fast, phone-friendly, no runtime, light and dark modes. |
| **Rosters are published only once a league has data** | No empty pages. |
| **I-League renamed to "Indian Football League"** (agreed 28 Jan 2026); the id stays `i-league` | Stable ids, current name. |
| **Kabaddi (stage 2) is a taxonomy-only change** | Add a sport and its competitions in `src/taxonomy.ts`. A test forbids code branching on sport names. |
| **Cloudflare Pages from a private GitHub repo**; the build fails on Pages without `CORRECTIONS_EMAIL` | The placeholder can never go live. Leave `REPO_URL` unset while the repo is private. |

## 4. Weekly workflow

```bash
npm run weekly
```

This runs collect → review → corrections → validate → brief → build, and stops at the first failure.

1. **Collect** reads the 5 permitted feeds and writes review items to `queue/pending/`. It also prints a **manual checklist** (exchange4media, SportsPro, ESPNcricinfo, BCCI/IPL/PL/EFL/ECB pages, and others). Paste story URLs from those into `queue/inbox.txt`, one per line, and re-run.
2. **Review** each item: `a` approve (opens `$EDITOR` if fields are missing), `e` edit, `r` reject (the URL is remembered), `m` merge into an existing deal (adds a source and an optional figure), `s` skip, `q` quit.
3. **Correct** a published record with `npm run review -- --correct <deal-id>`. It asks for a public reason and regenerates `CORRECTIONS.md`.
4. **Commit and push**: `git add data CORRECTIONS.md briefs && git commit -m "Week of …" && git push`. Pushing to `main` redeploys once Pages is connected.

Also:
- Refresh FX rates monthly with `npx tsx scripts/update-fx.ts`.
- `npx tsx scripts/audit.ts` lists single-source rows, derived end dates and unknown HQs.
- The validator warns when a record hasn't been verified for over 120 days.

## 5. Deploy (not done; the owner decides when)

Full steps are in **`docs/DEPLOY.md`**. In short:
1. The private repo already exists: https://github.com/akashdas7672-jpg/renewal-radar (see §8).
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git. Install the "Cloudflare Workers and Pages" GitHub App and choose **Only select repositories**.
3. Framework preset **None**, build `npm run build`, output `dist`. Node 22 comes from `.node-version`.
4. Environment variables: `CORRECTIONS_EMAIL` (**required**; the owner fills it in) and `SITE_URL` (optional; enables the sitemap). Leave `REPO_URL` unset while the repo is private.

## 6. Open judgement calls (owner to decide)

1. **Strike.com: Sutton United front-of-shirt 2026/27.** An AB Newswire release (Sept 2025) says the brand was launched by "28 International Gaming Limited" (Anjouan, Comoros). No source calls it a betting operator, so it carries **no risk flag**. Files: `data/orgs/strike.json`, `data/deals/strike-sutton-united-front-of-shirt-2026.json`. Flag it only if a source supports it.
2. **Wolf777 News: FC Goa front-of-shirt 2024/25, replaced by ISGL.** It shares its name with the Wolf777 betting platform, but SportsMint and Khel Now call it only a "digital news platform", so it carries **no risk flag**. As a result, FC Goa's switch to ISGL is **not** counted in "What replaced gambling and gaming money". File: `data/orgs/wolf777-news.json`.
3. **1XBET on the Hubli Tigers website (Maharaja Trophy).** The logo appears under "Our sponsors" with no tier or season, so it is **not recorded**. A dated source is needed before it can become a record (it would need betting risk flags).
4. **Maharashtra Premier League 2026.** The only evidence of cancellation is a Threads post citing Mid-Day (30 May 2026). The 2025 season's deals are recorded as **expired** (`data/deals/*maharashtra-premier-league*`). Confirm with an MCA or primary source before saying publicly that 2026 wasn't held.

## 7. Gotchas

- **Processes**: never kill by name or pattern. A `pkill -f cat` once closed the owner's apps. See `CLAUDE.md`.
- **`.gitignore`** anchors `/private/` to the repo root. Until 13 Oct 2026, `private/` also matched `src/private/`, so that source code was missing from git. It's fixed, and a test guards it.
- **Research agents**: the WebSearch budget (200 per session) is shared by every subagent, so cap each agent (about 18) and do the rest with WebFetch. Never use search engines or Google/Bing News RSS through WebFetch. Wikipedia is for discovery only.
- **Many club sites are JavaScript-rendered**, so WebFetch returns nothing. Clubs' own news feeds or the in-app browser work. Many outlets return 403 to bots; never spoof.
- **While background agents write `data/`**, commit with explicit paths (`git add src tests …`), never `git add -A`.
- **Dates**: `RR_TODAY=YYYY-MM-DD` pins "today" for tests and for re-running an old brief. The tests pin 2026-09-26. One real-data test asserts the video script stays within 60–90 s.
- **Brief length** is set by `MAX_NEW` and `MAX_EXPIRING` in `src/brief/render.ts`. `tests/brief.test.ts` mirrors them in `remainder()`, so change both.
- **Validator rules**: betting and real-money-gaming orgs need a risk flag; every org country code needs a name in `COUNTRY_NAMES`; club deals in a men's competition may be `both`; watchlist rows should have an end date.
- **Currencies**: only INR, GBP, USD and EUR exist. Adding one needs an FX rate in `data/fx.json`.
- **Screenshots** (`npm run screenshots`) use the locally installed Google Chrome, with no browser download.
- **Public data**: `dist/data/renewal-radar.json` exports the full public dataset. That's intended; it never contains private data.
- **Dependencies**: production has 0 known vulnerabilities. A dev-only advisory was patched on 13 Oct 2026.

## 8. What is NOT in git

| Item | Exists now? | Matters? |
|---|---|---|
| `private/leads.json` | No (not created yet) | **Yes, most of all, once you start using it.** It's your sales pipeline and is never committed. Back it up yourself (e.g. an encrypted cloud folder or a password-manager secure note). Create it with `npm run leads -- --init`. |
| `private/leads-report.md` | No | No. Regenerated by `npm run leads`. |
| `queue/` (`pending/`, `done/`, `seen.json`, `inbox.txt`) | No (created by the first `collect`) | **Moderately, after the first run.** `seen.json` stops rejected stories coming back. If lost, you re-review; nothing published is lost. |
| `.env` / secrets | None exist | Set environment variables per machine or in Cloudflare: `CORRECTIONS_EMAIL`, `SITE_URL`, optionally `ANTHROPIC_API_KEY` (paid). |
| `dist/` | Yes (generated) | No. `npm run build`. |
| `node_modules/` | Yes (generated) | No. `npm ci`. |
| `.claude/` (`launch.json` for the local preview server) | Yes, committed | n/a |

A fresh clone was verified on 13 Oct 2026 (`git clone` → `npm ci` → `npm run check` passes; `npm run brief` and `npm run leads` work).

### The GitHub repo

The repo is published, **private**, at https://github.com/akashdas7672-jpg/renewal-radar. `origin` points there and `main` tracks `origin/main`. It was first created under `akashdas-dasnogood`, then transferred to `akashdas7672-jpg`.

On a new machine:

```bash
git clone https://github.com/akashdas7672-jpg/renewal-radar.git
cd renewal-radar && npm ci && npm run check
```

To push, the GitHub login on that machine needs write access to the `akashdas7672-jpg` repo. Check with `gh auth status`, and sign in with `gh auth login` if needed.
