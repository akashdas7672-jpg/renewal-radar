# Research guide: adding and verifying records

This is the standard every record in `data/` has to meet, whether a person or a tool adds it. Read it all before adding anything.

## The rules that matter most

1. **Only record what a source actually says.** Every fact in a record has to be traceable to text you saw: the fetched page, or the search-result snippet for a paywalled page. If you didn't see it, leave it out.
2. **Never invent or guess a URL.** Each `sources[].url` must be a URL you actually retrieved or saw in search results.
3. **Primary sources first.** Look in this order: official releases and statements from a party to the deal (league, club, franchise, brand, investor), stock-exchange filings (BSE/NSE, LSE RNS, SEC), regulator documents, then named outlets. When a party announced it, cite the party.
4. **Undisclosed stays undisclosed.** If no figure is published, `figures` is `[]`. Don't estimate, back-calculate or round.
5. **Figures are verbatim.** `stated` is the figure exactly as printed ("₹2,129 crore", "£40m a year", "a reported £60 million"). `amount` is the same number in whole currency units.
6. **Keep conflicting figures.** If two outlets disagree (different amount, or the same amount on a different basis: per year vs total), record **both** as separate figures, each citing its own source. The record then derives as *Disputed*. Never pick a winner.
7. **Tag paid content.** An article is sponsored if it sits in a paid/brand section (URL or label like `/brand-stories/`, `brand-connect`, `spotlight`, `partner content`, `sponsored`, `in association with`, `impact feature`, `advertorial`). Give it `kind: "sponsored"`, and any figure that comes only from it gets `producedBy: "sponsored"`.
8. **Paywalled pages are link-only.** Set `paywalled: true`. Record only what's visible without logging in (headline, date, search snippet).
9. **Don't copy article text.** `headline` is the page's headline. `notes` are your own words, two sentences at most. Quote nothing longer than a few words.
10. **No search engines through the back door.** Never fetch general search engines or news aggregators (Google, Bing, Brave, DuckDuckGo, Google News or Bing News RSS) as a way to find pages. You can use an outlet's own tag, section or on-site search pages, but only where its robots.txt allows them.
11. **Wikipedia is for discovery only.** Its tables and reference lists can point you to the primary page. Never cite Wikipedia, and confirm every fact on the page itself.
12. **Don't record currency conversions.** If an outlet converts a ₹ figure into US$ (or £ into €), that's not a separate figure. Record only the figure in the currency the deal was reported in.
13. **Existing records are append-only.** To strengthen an existing record, add a source (plus a `source-added` change-log entry) or add a figure (plus an `update` entry with `field: "figures"`). Never change or remove a published value without a `correction` entry naming the field.
14. **Estimates are labelled.** A figure from a valuation firm, agency, analyst, or phrasing like "industry estimates" / "experts estimate" / "valued at around" with no party or outlet standing behind it gets `producedBy: "estimate"`, and `producer` names who estimated it.

## Where things go

- `data/deals/<deal-id>.json`: one file per deal.
- `data/orgs/<org-id>.json`: sponsors, brands, investors, sellers, parent groups, broadcasters.
- `data/properties/<property-id>.json`: teams, competitions, events, venues.

Before creating an org or property, run `ls data/orgs data/properties` and reuse an existing id if there is one. **Never overwrite** a file someone else created. If an existing record needs changing, add a source or changelog entry instead.

IDs are lower-case kebab-case:

- Orgs are the common brand name: `apollo-tyres`, `tata-group`, `emirates`, `stake`.
- Properties are the team or competition name: `arsenal`, `mumbai-indians`, `arsenal-women`, `mi-london`. Women's club sides use `<club>-women` with `parentProperty: "<club>"`.
- Deals are `<counterparty>-<main property or seller>-<deal type>[-<start year>]`: `apollo-tyres-india-cricket-men-front-of-shirt-2025`.

## Vocabulary (see `src/taxonomy.ts`)

- `country`: where the **property** is: `IN` or `UK`.
- `sport`: `cricket` or `football`. Other sports appear **only** on the watchlist (`watchlist: true`).
- `competition`: see `COMPETITIONS` in `src/taxonomy.ts` (e.g. `premier-league`, `efl-championship`, `wsl`, `wsl2`, `spfl-premiership`, `ecb-england`, `the-hundred`, `county`, `t20-blast`, `bcci-india`, `ipl`, `wpl`, `state-t20`, `tnpl`, `isl`, `i-league`, `iwl`, `aiff-india`, plus watchlist ids like `formula-1`, `formula-1-in`, `wwe-uk`, `wwe-in`).
- `gender`: `men`, `women` or `both`. **Every women's deal must say `women`** (or `both` if it covers both sides, e.g. a Hundred team partner for men's and women's teams). A club deal filed under a men's competition that the source says also covers the women's team is `both`. The exception is when the women's side already has its own record for the same sponsor (e.g. a WSL row); then keep the club row `men` so the women's deal isn't counted twice.
- `dealType`: `title`, `powered-by`, `front-of-shirt`, `kit`, `sleeve`, `back-of-shirt`, `associate`, `official-partner`, `supplier`, `naming`, `media-rights`, `hosting`, `ownership`. IPL "principal sponsor" is `front-of-shirt`. Kit manufacturer is `kit`.
- `status`: `active`, `intent` (announced plan, not signed), `proposed` (a bid or proposal), `expired`, `terminated` (ended early; needs `endedOn`).
- `origin`: `news` for a deal announced inside the backfill window (India from 2025-08-22, UK from 2025-07-01). `roster` for a deal recorded because it's on a current roster, even though it was signed earlier.

### Sources

```json
{ "id": "s1", "url": "https://…", "outlet": "Premier League", "headline": "…", "date": "2025-09-16",
  "kind": "party", "claim": "confirms", "paywalled": false, "accessed": "2026-09-26" }
```

- `kind`: `filing` (regulator or exchange filing), `party` (release or statement from a party to the deal, including its official website/news page), `outlet` (a named outlet's own reporting), `estimate` (a third-party valuation/estimate publication), `sponsored` (paid content), `listing` (an official partners page or sponsor roster with no terms).
- `claim`: `confirms`, `intent` (the source describes a plan), or `denies` (the source says it's not happening or not true).
- `date` is the publication date. If you can't find one, use the date the page shows as updated. If there's none at all, use the access date and say so in `notes`.

### Figures

```json
{ "id": "f1", "stated": "₹579 crore", "amount": 5790000000, "currency": "INR", "basis": "total", "termYears": 2.5,
  "form": "cash", "producedBy": "outlet", "producer": "Cricbuzz (citing BCCI sources)", "sourceIds": ["s2"] }
```

- `currency`: `INR`, `GBP`, `USD`, `EUR`. Keep the original currency and **never convert**.
- ₹1 crore = 10,000,000 and ₹1 lakh = 100,000. So "₹579 crore" → `5790000000`, and "£40m" → `40000000`.
- `basis`: `total`, `per-year`, `per-season` or `per-match` (add `matches` if stated). For totals, add `termYears` only if the source states the term.
- `component` (optional): when a deal is priced in parts (e.g. `"home match"` / `"away match"`, `"bilateral"` / `"ICC events"`), give each figure its component. Figures are only compared with figures for the same component, so legitimately different parts are never flagged as Disputed, while two outlets disagreeing about the *same* part still are.
- `form`: `cash`, `in-kind`, `mixed` or `unspecified`.
- `producedBy`: who **produced** the number (`filing`, `party`, `outlet`, `estimate`, `sponsored`). This isn't necessarily who repeated it. `producer` names them in plain words.

### Dates

- `announced`: YYYY-MM-DD, or `null` if unknown.
- `termStart`: `2025`, `2025-09`, `2025-09-16` or a season like `2026/27`, or `null`.
- `expiry`, choosing **the precision the sources support**:
  - `{ "precision": "day", "value": "2028-03-31" }`
  - `{ "precision": "month", "value": "2028-03" }`
  - `{ "precision": "year", "value": "2028" }`
  - `{ "precision": "season", "value": "2027/28" }` means "until the end of the 2027/28 season" (split-year seasons only; a calendar-year cricket season like "IPL 2028" is `year`)
  - `{ "precision": "undisclosed", "note": "multi-year" }` for "multi-year, undisclosed"
- `rosterSeasons`: the seasons the sponsor appears on the property's sponsor list. Split-year competitions write `2026/27`; calendar ones (IPL, WPL, Hundred, county, India) write `2026`.

### Risk (on the org, not the deal)

Betting brands, real-money gaming brands (fantasy, rummy, poker, etc.), surrogate-betting brands and substitute brand names (a "news", "club" or "sports lines" name standing in for a betting brand) carry a `risk` entry on their **org** file:

```json
"risk": [{ "kind": "real-money-gaming", "restrictions": ["in-proga-2025"], "note": "Fantasy-sports operator; paid contests stopped after the 2025 Act." }]
```

`restrictions` ids are `in-proga-2025`, `in-betting-ads`, `uk-pl-front-of-shirt`, `uk-gambling-act`. Put the substitute's parent brand in `linkedBrand`.

### Replacements

When a deal took over a slot that a gambling or real-money-gaming sponsor left, record the old deal too (usually `status: "terminated"` or `"expired"`), and list its id in the new deal's `replaces`. This drives "What replaced gambling and gaming money".

### Change log and verification

New records have `"lastVerified": "<today>"` and a single changelog entry:

```json
"changelog": [{ "date": "<today>", "type": "created", "note": "Backfill: verified from the <outlet> release." }]
```

## A complete example (illustrative only, not a real deal)

```json
{
  "id": "examplebrand-example-fc-front-of-shirt-2026",
  "title": "ExampleBrand becomes Example FC's front-of-shirt sponsor",
  "status": "active",
  "watchlist": false,
  "origin": "news",
  "counterparty": "examplebrand",
  "properties": ["example-fc"],
  "seller": "example-fc-ltd",
  "country": "UK",
  "sport": "football",
  "competition": "premier-league",
  "gender": "men",
  "dealType": "front-of-shirt",
  "announced": "2026-06-01",
  "termStart": "2026/27",
  "expiry": { "precision": "season", "value": "2028/29" },
  "figures": [
    { "id": "f1", "stated": "£20m a year", "amount": 20000000, "currency": "GBP", "basis": "per-year", "form": "cash",
      "producedBy": "outlet", "producer": "The Athletic", "sourceIds": ["s2"] }
  ],
  "sources": [
    { "id": "s1", "url": "https://example.com/news/partner", "outlet": "Example FC", "headline": "Example FC welcome ExampleBrand",
      "date": "2026-06-01", "kind": "party", "claim": "confirms", "paywalled": false, "accessed": "2026-09-26" },
    { "id": "s2", "url": "https://example.com/athletic", "outlet": "The Athletic", "headline": "Example FC's new deal worth £20m a year",
      "date": "2026-06-02", "kind": "outlet", "claim": "confirms", "paywalled": true, "accessed": "2026-09-26" }
  ],
  "rosterSeasons": ["2026/27"],
  "replaces": ["gamblingbrand-example-fc-front-of-shirt-2023"],
  "lastVerified": "2026-09-26",
  "notes": "Three-season deal replacing a betting sponsor after the Premier League's front-of-shirt ban.",
  "changelog": [{ "date": "2026-09-26", "type": "created", "note": "Backfill: club release plus The Athletic figure." }]
}
```

The matching org file (`data/orgs/examplebrand.json`):

```json
{ "id": "examplebrand", "name": "ExampleBrand", "aliases": ["Example Brand"], "kind": "brand", "country": "US", "category": "technology", "risk": [] }
```

Org `kind` is one of `brand`, `company`, `governing-body`, `league-operator`, `club`, `franchise-group`, `investor`, `broadcaster`, `government` or `agency`. `country` is the HQ as a two-letter code (`UK` for the United Kingdom). `category` is one of the `BRAND_CATEGORIES` ids in `src/taxonomy.ts`. For sellers, clubs usually sell their own rights: create a club org such as `arsenal-fc` (kind `club`, category `sports-organisation`) as the `seller`, separate from the `arsenal` property.

Property `kind` is one of `team`, `national-team`, `competition`, `event`, `venue` or `governing-body`.

## Check your work

```bash
npx tsx scripts/validate.ts --quiet
```

It must report 0 errors for your files. Confidence is **derived** from your sources and figures (see `src/lib/confidence.ts`), so there's no confidence field to fill in.
