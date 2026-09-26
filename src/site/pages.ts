import type { Deal } from '../schema.ts';
import type { Dataset } from '../lib/load.ts';
import {
  BRAND_CATEGORIES,
  COMPETITIONS,
  CONFIDENCE_TAGS,
  COUNTRY_NAMES,
  DEAL_TYPES,
  RESTRICTIONS,
  RISK_KINDS,
  ROSTER_LEAGUES,
  SOURCE_KINDS,
  SPORTS,
  competition,
  label,
  levelLabel,
} from '../taxonomy.ts';
import { addDays, formatDate } from '../lib/dates.ts';
import { basisLabel, convert, describeConversion, formatAmount } from '../lib/currency.ts';
import { PRECISION_LABEL, expiryWindow, RADAR_BANDS } from '../lib/expiry.ts';
import { multiTeamBrands, rosterHasData, rosterTable } from '../lib/rosters.ts';
import { correctionEntries } from '../lib/corrections.ts';
import { BACKFILL_START } from '../lib/validate.ts';
import { categoryLabel, dealName, producerNote, replacementGroups, type DealView } from '../lib/derive.ts';
import { expiryChart, replacementChart } from '../charts/data.ts';
import { SOURCES } from '../collect/sources.ts';
import { html, raw, type Raw } from './html.ts';
import type { ChartCtx } from '../charts/data.ts';
import { datasetCounts, isRunning } from '../lib/counts.ts';
import { SITE, badges, confidenceChip, dealLink, href, mailtoCorrection } from './layout.ts';

export interface Ctx extends ChartCtx {
  byId: Map<string, DealView>;
}

const typeLabel = (id: string) => label(DEAL_TYPES, id);
const countryName = (c: string) => COUNTRY_NAMES[c] ?? c;
const sportName = (id: string) => SPORTS.find((s) => s.id === id)?.name ?? id;

function propNames(v: DealView): string {
  return v.properties.map((p) => p.name).join(', ');
}

function radarText(v: DealView): Raw | string {
  if (!v.radar) return '';
  return html`<span class="certainty">${v.radar.certainty === 'definite' ? `within ${v.radar.band} months` : `possibly within ${v.radar.band} months`}</span>`;
}

function expiryBucket(v: DealView): string {
  if (v.deal.status === 'expired' || v.deal.status === 'terminated' || v.expiredByDate) return 'ended';
  if (v.deal.expiry.precision === 'undisclosed') return 'undisclosed';
  return v.radar ? String(v.radar.band) : 'later';
}

function statusNote(d: Deal): string {
  switch (d.status) {
    case 'terminated':
      return `Ended early${d.endedOn ? `, ${formatDate(d.endedOn)}` : ''}`;
    case 'expired':
      return 'Expired';
    case 'intent':
      return 'Stated intent';
    case 'proposed':
      return 'Proposal';
    default:
      return 'Active';
  }
}

// ---------------------------------------------------------------------------
// Home

export function homePage(ctx: Ctx): Raw {
  const { views, today } = ctx;
  const counts = datasetCounts(views, today);
  const active = views.filter((v) => !v.deal.watchlist && v.deal.status === 'active');
  const disputed = views.filter((v) => !v.deal.watchlist && v.confidence.tag === 'disputed');
  const weekStart = counts.week.start;
  const changes = views
    .flatMap((v) => v.deal.changelog.filter((e) => e.date >= weekStart && e.date <= today).map((e) => ({ v, e })))
    .sort((a, b) => b.e.date.localeCompare(a.e.date) || (b.v.deal.announced ?? '').localeCompare(a.v.deal.announced ?? ''));
  const created = changes.filter((c) => c.e.type === 'created' && !c.v.deal.watchlist);
  const other = changes.filter((c) => c.e.type !== 'created');
  const newest = [...created].sort((a, b) => (b.v.deal.announced ?? '').localeCompare(a.v.deal.announced ?? '')).slice(0, 10);
  const rep = replacementChart(ctx);
  const repDeals = rep.groups.flatMap((g) => g.deals);
  const unfilled = rep.groups.reduce((n, g) => n + g.unfilled.length, 0);
  const next = [...active].filter((v) => v.radar).sort((a, b) => (expiryWindow(a.deal.expiry)?.latest ?? '').localeCompare(expiryWindow(b.deal.expiry)?.latest ?? '')).slice(0, 8);

  return html`
<p class="kicker">Week of ${formatDate(weekStart)} – ${formatDate(today)}</p>
<h1>Who pays whom in cricket and football, and when it ends</h1>
<p class="dek">A verified record of sponsorship, rights and ownership deals in India and the UK. Every entry names its sources and says how sure we are. Undisclosed values stay undisclosed.</p>

<div class="stats">
  <div class="stat" data-count="deals"><b>${counts.deals}</b><span>deals tracked</span></div>
  <div class="stat" data-count="active"><b>${counts.active}</b><span>active</span></div>
  <div class="stat" data-count="expiring12"><b>${counts.expiring[12]}</b><span>could end within 12 months</span></div>
  <div class="stat" data-count="women"><b>${counts.women}</b><span>women’s deals</span></div>
  <div class="stat" data-count="disputed"><b>${counts.disputed}</b><span>disputed figures</span></div>
</div>

<section class="section">
  <h2>This week’s changes</h2>
  ${created.length > 12 ? html`<p><strong data-count="newDeals">${counts.week.newDeals} deals added</strong> this week${counts.week.newDeals > 60 ? ' in the launch backfill' : ''}${counts.week.watchlistChanged ? html`, plus ${counts.week.watchlistChanged} watchlist change${counts.week.watchlistChanged === 1 ? '' : 's'} (see the <a href="${href('watchlist/')}">watchlist</a>)` : ''}. The ten most recently announced:</p>` : ''}
  <ul class="card-list">
    ${(created.length > 12 ? newest : created).map(({ v }) => html`<li><span class="chip">New</span> <a class="what" href="${dealLink(v)}">${dealName(v)}</a> <span class="muted">· ${typeLabel(v.deal.dealType)} · ${v.valueText}${v.deal.announced ? ` · announced ${formatDate(v.deal.announced)}` : ''}</span></li>`)}
    ${other.slice(0, 12).map(({ v, e }) => html`<li><span class="chip ${e.type === 'correction' ? 'risk' : ''}">${e.type === 'correction' ? 'Corrected' : 'Updated'}</span> <a class="what" href="${dealLink(v)}">${dealName(v)}</a> <span class="muted">· ${e.note}</span></li>`)}
    ${!changes.length ? html`<li class="muted">No changes this week.</li>` : ''}
  </ul>
  <p class="small"><a href="${href('deals/?sort=announced')}">All deals, newest first →</a></p>
</section>

<section class="section">
  <p class="kicker">Two forced exits</p>
  <h2>What replaced gambling and gaming money</h2>
  <p>India’s Promotion and Regulation of Online Gaming Act (assent 22 August 2025) pushed real-money gaming brands out of Indian sport. The Premier League’s clubs agreed to take gambling off the front of matchday shirts from 2026/27. Of the slots those brands left that we track, <strong>${repDeals.length}</strong> have a new sponsor on record${unfilled ? html` and <strong>${unfilled}</strong> have none yet` : ''}. Each square below is one replacement deal, coloured by the new sponsor’s category.</p>
  <figure class="chart">
    <div class="chart-wide">${raw(rep.svg)}</div>
    <div class="chart-narrow">${raw(replacementChart(ctx, undefined, 340).svg)}</div>
    <figcaption>${rep.alt} Hover a square for the deal.</figcaption>
  </figure>
  <div class="table-wrap"><table class="data"><thead><tr><th>Where</th><th>New sponsor’s category</th><th class="num">Deals</th><th class="num">Share</th></tr></thead><tbody>
  ${rep.groups.flatMap((g) => {
    const total = g.deals.length;
    return g.byCategory.map((c, i) => html`<tr><td>${i === 0 ? g.label : ''}</td><td>${categoryLabel(c.category)}</td><td class="num">${c.count}</td><td class="num">${total ? Math.round((c.count / total) * 100) : 0}%</td></tr>`);
  })}
  </tbody></table></div>
  <details class="table-view"><summary>Table view: every replacement</summary>
    <div class="table-wrap"><table class="data"><thead><tr><th>Property</th><th>Gone</th><th>New sponsor</th><th>Category</th><th>Type</th></tr></thead><tbody>
    ${repDeals.map((v) => html`<tr><td>${propNames(v)}</td><td>${v.replacedGambling.map((r) => ctx.ds.orgs.get(r.counterparty)?.name ?? r.counterparty).join(', ')}</td><td><a href="${dealLink(v)}">${v.org?.name}</a></td><td>${categoryLabel(v.category)}</td><td>${typeLabel(v.deal.dealType)}</td></tr>`)}
    </tbody></table></div>
  </details>
</section>

<div class="two-col">
  <section class="section">
    <h2>Ending next</h2>
    <ul class="deal-list">
      ${next.map((v) => html`<li><span><a href="${dealLink(v)}">${dealName(v)}</a> <span class="muted small">${typeLabel(v.deal.dealType)}</span></span><span class="when">${v.expiryText}</span><span>${radarText(v)}</span></li>`)}
    </ul>
    <p class="small"><a href="${href('radar/')}">Full Renewal Radar →</a></p>
  </section>
  <section class="section">
    <h2>Disputed numbers</h2>
    <ul class="card-list">
      ${disputed.slice(0, 6).map((v) => html`<li><a class="what" href="${dealLink(v)}">${dealName(v)}</a><br><span class="small">${v.valueText}</span></li>`)}
      ${!disputed.length ? html`<li class="muted">None at the moment.</li>` : ''}
    </ul>
    <p class="small">A record is Disputed when sources give conflicting figures, or one party denies what others report. We show every figure and who produced it.</p>
  </section>
</div>
`;
}

// ---------------------------------------------------------------------------
// Deals index

function options(pairs: Array<[string, string]>, all: string): Raw {
  return html`<option value="">${all}</option>${pairs.map(([v, l]) => html`<option value="${v}">${l}</option>`)}`;
}

export function dealsPage(ctx: Ctx): Raw {
  const counts = datasetCounts(ctx.views, ctx.today);
  // Watchlist rows (other sports) live on their own page.
  const views = ctx.views.filter((v) => !v.deal.watchlist).sort((a, b) => (expiryWindow(a.deal.expiry)?.latest ?? '9999').localeCompare(expiryWindow(b.deal.expiry)?.latest ?? '9999'));
  const present = <T extends string>(f: (v: DealView) => T) => [...new Set(views.map(f))];
  const comps = COMPETITIONS.filter((c) => present((v) => v.deal.competition).includes(c.id));
  const levels = [...new Set(views.map((v) => `${competition(v.deal.competition).level}`))].sort();
  return html`
<p class="kicker">The record</p>
<h1>Deals</h1>
<p class="dek">Every sponsorship, rights and ownership deal we track, with its sources. Filter, search or sort. Undisclosed means no figure has been published.</p>
<form class="filters" id="filters" role="search">
  <label class="wide">Search<input type="search" name="q" placeholder="Brand, team, league…" autocomplete="off"></label>
  <button type="button" class="filter-toggle" id="filter-toggle" aria-expanded="true" aria-controls="filter-grid" hidden>Filters and sort</button>
  <div class="filter-grid" id="filter-grid">
  <label>Country<select name="country">${options(present((v) => v.deal.country).map((c) => [c, countryName(c)]), 'All')}</select></label>
  <label>Sport<select name="sport">${options(present((v) => v.deal.sport).map((s) => [s, sportName(s)]), 'All')}</select></label>
  <label>Competition<select name="competition">${options(comps.map((c) => [c.id, c.name]), 'All')}</select></label>
  <label>Tier<select name="level">${options(levels.map((l) => [l, l === '0' ? 'Governing body / national' : l === '1' ? 'Top tier' : l === '2' ? 'Second tier / domestic' : `Tier ${l}`]), 'All')}</select></label>
  <label>Men’s / women’s<select name="gender">${options([['women', 'Women’s (incl. both)'], ['men', 'Men’s (incl. both)']], 'All')}</select></label>
  <label>Category<select name="category">${options(BRAND_CATEGORIES.filter((c) => present((v) => v.category).includes(c.id)).map((c) => [c.id, c.label]), 'All')}</select></label>
  <label>Deal type<select name="type">${options(DEAL_TYPES.filter((t) => present((v) => v.deal.dealType).includes(t.id)).map((t) => [t.id, t.label]), 'All')}</select></label>
  <label>Confidence<select name="confidence">${options(CONFIDENCE_TAGS.filter((t) => present((v) => v.confidence.tag).includes(t.id)).map((t) => [t.id, t.label]), 'All')}</select></label>
  <label>Expiry window<select name="expiry">${options([['6', 'Within 6 months'], ['12', 'Within 12 months'], ['24', 'Within 24 months'], ['later', 'Later'], ['undisclosed', 'Undisclosed'], ['ended', 'Ended']], 'Any')}</select></label>
  <label>Sort<select name="sort"><option value="expiry">Expiry, soonest</option><option value="announced">Announced, newest</option><option value="value">Value, largest (annualised)</option><option value="sponsor">Sponsor A–Z</option></select></label>
  <button type="reset">Clear</button>
  </div>
</form>
<p class="result-count" id="count" aria-live="polite" data-count="deals">${counts.deals} deals</p>
<p class="small">Rights and hosting deals in other sports are on the <a href="${href('watchlist/')}">watchlist</a> (${counts.watchlist}).</p>
<div class="table-wrap">
<table class="data cards" id="deals">
<thead><tr><th>Deal</th><th>Value</th><th>Ends</th><th>Confidence</th></tr></thead>
<tbody>
${views.map((v) => {
  const c = competition(v.deal.competition);
  const search = [v.org?.name, ...(v.org?.aliases ?? []), propNames(v), ...v.properties.flatMap((p) => p.aliases), v.seller?.name, c.name, c.short, v.deal.title, typeLabel(v.deal.dealType)].join(' ').toLowerCase();
  return html`<tr data-country="${v.deal.country}" data-sport="${v.deal.sport}" data-competition="${v.deal.competition}${c.parent ? ` ${c.parent}` : ''}" data-level="${c.level}" data-gender="${v.deal.gender}" data-category="${v.category}" data-type="${v.deal.dealType}" data-confidence="${v.confidence.tag}" data-expiry="${expiryBucket(v)}" data-expiry-key="${expiryWindow(v.deal.expiry)?.latest ?? '9999-12-31'}" data-announced="${v.deal.announced ?? ''}" data-value="${v.annualGbp === null ? -1 : Math.round(v.annualGbp)}" data-sponsor="${(v.org?.name ?? '').toLowerCase()}" data-search="${search}">
<td class="deal-name"><a href="${dealLink(v)}">${dealName(v)}</a><span class="sub">${typeLabel(v.deal.dealType)} · ${c.short} · ${countryName(v.deal.country)}${v.deal.status !== 'active' ? ` · ${statusNote(v.deal)}` : ''}</span></td>
<td data-label="Value">${v.valueText}</td>
<td data-label="Ends" class="num">${v.expiryText}<br>${radarText(v)}</td>
<td data-label="Confidence">${confidenceChip(v)}${badges(v)}</td>
</tr>`;
})}
</tbody>
</table>
</div>
<noscript><p class="nojs-note">Filters need JavaScript; the full list is shown above.</p></noscript>
`;
}

// ---------------------------------------------------------------------------
// Deal page

export function dealPage(ctx: Ctx, v: DealView): Raw {
  const d = v.deal;
  const c = competition(d.competition);
  const sourceKind = (k: string) => label(SOURCE_KINDS, k);
  const srcById = new Map(d.sources.map((s) => [s.id, s]));
  const conversions = (f: DealView['deal']['figures'][number]) =>
    (f.currency === 'INR' ? (['GBP'] as const) : f.currency === 'GBP' ? (['INR'] as const) : (['GBP', 'INR'] as const)).map((to) => describeConversion(convert(f.amount, f.currency, to, ctx.ds.fx)));
  const orgName = (id: string) => ctx.ds.orgs.get(id)?.name ?? id;
  return html`
<p class="kicker">${c.name} · ${countryName(d.country)} · ${typeLabel(d.dealType)}${d.watchlist ? ' · Watchlist' : ''}</p>
<h1>${d.title}</h1>
<p class="dek">${v.org?.name} and ${propNames(v)}${v.seller && !v.properties.some((p) => p.name === v.seller!.name) ? `, sold by ${v.seller.name}` : ''}. ${statusNote(d)}.</p>
<p>${confidenceChip(v)}${badges(v)} <span class="small">${v.confidence.reason}</span></p>

<dl class="facts">
  <div><dt>Sponsor / investor</dt><dd>${v.org?.name}<br><span class="small">${categoryLabel(v.category)} · HQ ${countryName(v.org?.country ?? 'XX')}</span></dd></div>
  <div><dt>Propert${v.properties.length > 1 ? 'ies' : 'y'}</dt><dd>${propNames(v)}${v.properties.length > 1 ? html`<br><span class="small">One deal covering ${v.properties.length} properties</span>` : ''}</dd></div>
  <div><dt>Seller</dt><dd>${v.seller?.name ?? d.seller}</dd></div>
  <div><dt>Competition</dt><dd>${c.name}<br><span class="small">${levelLabel(c.level, c.sport)} · ${d.gender === 'both' ? 'Men’s and women’s' : d.gender === 'women' ? 'Women’s' : 'Men’s'}</span></dd></div>
  <div><dt>Announced</dt><dd>${d.announced ? formatDate(d.announced) : 'Not known'}</dd></div>
  <div><dt>Term starts</dt><dd>${d.termStart ? (d.termStart.includes('/') ? `${d.termStart} season` : formatDate(d.termStart)) : 'Not stated'}</dd></div>
  <div><dt>Ends</dt><dd><strong>${v.expiryText}</strong><br><span class="small">Precision: ${PRECISION_LABEL[d.expiry.precision]}${d.expiry.note ? ` · ${d.expiry.note}` : ''}</span>${v.radar ? html`<br>${radarText(v)}` : ''}</dd></div>
  <div><dt>On the sponsor list</dt><dd>${v.span ? (v.span.first === v.span.last ? v.span.first : `${v.span.first} to ${v.span.last}`) : '—'}</dd></div>
  <div><dt>Last verified</dt><dd>${formatDate(d.lastVerified)}</dd></div>
</dl>

<section class="section">
  <h2>Value</h2>
  <p class="value-big">${v.valueText}</p>
  ${v.confidence.tag === 'disputed' && v.confidence.conflicting.length ? html`<p class="note"><strong>Why it’s disputed:</strong> ${v.confidence.conflicting.map((f) => `${f.producer} gives ${f.stated} (${basisLabel(f)})`).join('; ')}. We keep every figure and don’t pick a winner.</p>` : ''}
  ${d.figures.length ? html`<div class="table-wrap"><table class="data"><thead><tr><th>As published</th><th>Basis</th><th>Form</th><th>Who produced it</th><th>Source</th></tr></thead><tbody>
  ${d.figures.map((f) => html`<tr><td><strong>${f.stated}</strong>${f.component ? html`<br><span class="small">${f.component}</span>` : ''}<br><span class="small">${conversions(f).join(' · ')}</span></td><td>${basisLabel(f)}${f.matches ? ` (${f.matches} matches)` : ''}</td><td>${f.form}</td><td>${producerNote(f)}</td><td>${f.sourceIds.map((sid) => { const s = srcById.get(sid); return s ? html`<a href="${s.url}" rel="noopener">${s.outlet}</a> ` : ''; })}</td></tr>${f.note ? html`<tr><td colspan="5" class="small">${f.note}</td></tr>` : ''}`)}
  </tbody></table></div>` : html`<p>No figure has been published. We don’t estimate.</p>`}
</section>

${v.risk.length ? html`<section class="section"><h2>Risk flags</h2><ul>${v.risk.map((r) => html`<li><strong>${label(RISK_KINDS, r.kind)}</strong>${r.linkedBrand ? ` (linked to ${r.linkedBrand})` : ''}: ${r.note}<br><span class="small">${r.restrictions.map((id) => { const x = RESTRICTIONS.find((q) => q.id === id)!; return html`${x.label}: ${x.basis} <a href="${x.url}" rel="noopener">Source</a>. `; })}</span></li>`)}</ul></section>` : ''}

${v.replaces.length || v.replacedBy.length ? html`<section class="section"><h2>Before and after</h2><ul>
${v.replaces.map((r) => html`<li>Replaced <a href="${href(`deals/${r.id}/`)}">${orgName(r.counterparty)}</a> (${typeLabel(r.dealType)}, ${statusNote(r).toLowerCase()})</li>`)}
${v.replacedBy.map((r) => html`<li>Replaced by <a href="${href(`deals/${r.id}/`)}">${orgName(r.counterparty)}</a> (${typeLabel(r.dealType)})</li>`)}
</ul></section>` : ''}

<section class="section">
  <h2>Sources</h2>
  <ul class="sources">
  ${d.sources.map((s) => html`<li><a href="${s.url}" rel="noopener">${s.headline}</a><br><span class="meta">${s.outlet} · ${formatDate(s.date)} · ${sourceKind(s.kind)}${s.claim !== 'confirms' ? ` · ${s.claim === 'intent' ? 'states an intention' : 'denies the report'}` : ''}${s.paywalled ? ' · paywalled (link only)' : ''}</span></li>`)}
  </ul>
</section>

${d.notes ? html`<section class="section"><h2>Notes</h2><p>${d.notes}</p></section>` : ''}

<section class="section">
  <h2>Change log</h2>
  <ul class="changelog">${[...d.changelog].reverse().map((e) => html`<li><strong>${formatDate(e.date)}</strong> · ${e.type}${e.field ? ` (${e.field})` : ''}: ${e.note}</li>`)}</ul>
  <p class="small">Full history: ${SITE.repoUrl ? html`<a href="${`${SITE.repoUrl.replace(/\/$/, '')}/commits/main/data/deals/${d.id}.json`}" rel="noopener">git log for this record</a>` : html`the repository’s git log for <code>data/deals/${d.id}.json</code>`}.</p>
  <p><a href="${mailtoCorrection(`${d.id}`)}">Suggest a correction to this record</a></p>
</section>
`;
}

// ---------------------------------------------------------------------------
// Renewal Radar

export function radarPage(ctx: Ctx): Raw {
  const counts = datasetCounts(ctx.views, ctx.today);
  const active = ctx.views.filter((v) => !v.deal.watchlist && isRunning(v));
  const chart = expiryChart(ctx);
  const bandLabel = { 6: 'Next 6 months', 12: '6 to 12 months', 24: '12 to 24 months' } as const;
  const undisclosed = counts.undisclosedExpiry;
  const groupsFor = (band: 6 | 12 | 24) => {
    const inBand = active.filter((v) => v.radar?.band === band).sort((a, b) => (expiryWindow(a.deal.expiry)!.latest).localeCompare(expiryWindow(b.deal.expiry)!.latest));
    const keys = [...new Set(inBand.map((v) => `${v.deal.country}|${v.deal.sport}`))].sort();
    return { count: counts.bands[band], groups: keys.map((k) => ({ k, items: inBand.filter((v) => `${v.deal.country}|${v.deal.sport}` === k) })) };
  };
  return html`
<p class="kicker">Renewal Radar</p>
<h1>Deals ending in the next two years</h1>
<p class="dek">Sorted by when each deal could end. When the end date is known only to the month, season or year, the deal appears in the earliest window it could fall in, marked <em>possibly</em>.</p>
<figure class="chart"><div class="chart-wide">${raw(chart.svg)}</div><div class="chart-narrow">${raw(expiryChart(ctx, undefined, 360).svg)}</div><figcaption>${chart.alt}</figcaption></figure>
<details class="table-view"><summary>Table view</summary><div class="table-wrap"><table class="data"><thead><tr><th>Quarter</th><th class="num">India</th><th class="num">UK</th></tr></thead><tbody>${chart.data.map((d) => html`<tr><td>${d.label}</td><td class="num">${d.values.IN}</td><td class="num">${d.values.UK}</td></tr>`)}</tbody></table></div></details>
<div class="bands">
${RADAR_BANDS.map((band) => {
  const g = groupsFor(band);
  return html`<section class="band section"><h2>${bandLabel[band]} <span class="count" data-count="band${band}">${g.count}</span></h2>
  ${g.groups.map(({ k, items }) => {
    const [country, sport] = k.split('|') as [string, string];
    return html`<h3>${countryName(country)} · ${sportName(sport)}</h3><ul class="deal-list">${items.map((v) => html`<li><span><a href="${dealLink(v)}">${dealName(v)}</a> <span class="muted small">${typeLabel(v.deal.dealType)} · ${competition(v.deal.competition).short}</span></span><span class="when">${v.expiryText}<br>${radarText(v)}</span><span class="small">${v.valueText}</span></li>`)}</ul>`;
  })}
  ${!g.count ? html`<p class="muted">None on record.</p>` : ''}
  </section>`;
})}
</div>
<p class="small">${undisclosed} active deals have an undisclosed end date and can’t be placed on the radar. <a href="${href('deals/?expiry=undisclosed')}">See them</a>.</p>
`;
}

// ---------------------------------------------------------------------------
// Rosters

const ROSTER_COLUMNS = [
  { id: 'front-of-shirt', label: 'Front of shirt' },
  { id: 'kit', label: 'Kit' },
  { id: 'sleeve', label: 'Sleeve' },
] as const;

export function publishedRosters(ctx: Ctx) {
  return ROSTER_LEAGUES.filter((r) => rosterHasData(ctx.ds, r.competition, r.season));
}

export function rostersIndexPage(ctx: Ctx): Raw {
  const comps = COMPETITIONS.filter((c) => ctx.views.some((v) => v.deal.competition === c.id && !v.deal.watchlist));
  const multi = comps
    .map((c) => {
      const season = ROSTER_LEAGUES.find((r) => r.competition === c.id)?.season;
      return { c, season, brands: multiTeamBrands(ctx.ds, c.id, season) };
    })
    .filter((x) => x.brands.length);
  return html`
<p class="kicker">Rosters</p>
<h1>Every team’s sponsors</h1>
<p class="dek">Shirt, kit and sleeve partners for every team in each league we track in depth, plus the brands that back more than one team in the same league.</p>
<ul class="card-list">
${publishedRosters(ctx).map((r) => html`<li><a class="what" href="${href(`rosters/${r.competition}/`)}">${r.headline}</a> <span class="muted small">${competition(r.competition).country === 'IN' ? 'India' : 'UK'} · ${sportName(competition(r.competition).sport)}</span></li>`)}
</ul>
<section class="section">
  <h2>Brands on more than one team</h2>
  ${multi.map((m) => html`<h3>${m.c.name}${m.season ? ` ${m.season}` : ''}</h3><ul class="card-list">${m.brands.map((b) => html`<li><span class="what">${ctx.ds.orgs.get(b.org)?.name ?? b.org}</span> <span class="muted">· ${b.teams.length} teams:</span> ${b.teams.map((t, i) => html`${i ? ', ' : ''}${ctx.ds.properties.get(t)?.name ?? t}`)}</li>`)}</ul>`)}
  ${!multi.length ? html`<p class="muted">No brand backs more than one team in any league we track yet.</p>` : ''}
</section>`;
}

export function rosterPage(ctx: Ctx, r: (typeof ROSTER_LEAGUES)[number]): Raw {
  const rows = rosterTable(ctx.ds, r.competition, r.season);
  const multi = multiTeamBrands(ctx.ds, r.competition, r.season);
  const cell = (deals: Deal[]) =>
    deals.length
      ? deals.map((d) => {
          const v = ctx.byId.get(d.id)!;
          const gone = v.replacedGambling.map((x) => ctx.ds.orgs.get(x.counterparty)?.name ?? x.counterparty);
          return html`<a href="${dealLink(v)}">${v.org?.name}</a>${v.risk.length ? html` <span class="chip risk">${label(RISK_KINDS, v.risk[0]!.kind)}</span>` : ''}<span class="was">${v.expiryText}${gone.length ? ` · replaced ${gone.join(', ')}` : ''}</span>`;
        })
      : html`<span class="none">none listed</span>`;
  const others = (byType: (typeof rows)[number]['byType']) => byType.filter((g) => !ROSTER_COLUMNS.some((c) => c.id === g.dealType));
  const noFront = rows.filter((row) => !row.byType.some((g) => g.dealType === 'front-of-shirt'));
  return html`
<p class="kicker">Rosters · ${competition(r.competition).name}</p>
<h1>${r.headline}</h1>
<p class="dek">${rows.length} teams. Each sponsor links to its record, with sources and confidence. “Replaced” marks a slot that a betting or real-money gaming brand held before.</p>
${noFront.length && ROSTER_COLUMNS.length ? html`<p class="small">No front-of-shirt sponsor on record for ${r.season}: ${noFront.map((x) => x.property.name).join(', ')}.</p>` : ''}
<div class="table-wrap">
<table class="data roster cards">
<thead><tr><th>Team</th>${ROSTER_COLUMNS.map((c) => html`<th>${c.label}</th>`)}<th>Other deals</th></tr></thead>
<tbody>
${rows.map((row) => html`<tr><td>${row.property.name}</td>${ROSTER_COLUMNS.map((c) => html`<td data-label="${c.label}">${cell(row.byType.find((g) => g.dealType === c.id)?.deals ?? [])}</td>`)}<td data-label="Other">${others(row.byType).length ? others(row.byType).map((g) => html`<div><span class="small">${typeLabel(g.dealType)}:</span> ${g.deals.map((d, i) => html`${i ? ', ' : ''}<a href="${href(`deals/${d.id}/`)}">${ctx.ds.orgs.get(d.counterparty)?.name ?? d.counterparty}</a>`)}</div>`) : html`<span class="none">—</span>`}</td></tr>`)}
</tbody></table></div>
<section class="section">
  <h2>Brands on more than one team</h2>
  ${multi.length ? html`<ul class="card-list">${multi.map((b) => html`<li><span class="what">${ctx.ds.orgs.get(b.org)?.name ?? b.org}</span> <span class="muted">· ${b.teams.length} teams:</span> ${b.teams.map((t) => ctx.ds.properties.get(t)?.name ?? t).join(', ')}</li>`)}</ul>` : html`<p class="muted">None in ${r.season}.</p>`}
</section>`;
}

// ---------------------------------------------------------------------------
// Corridor, Watchlist

function dealTable(ctx: Ctx, views: DealView[], extraCol?: { head: string; cell: (v: DealView) => Raw | string }): Raw {
  return html`<div class="table-wrap"><table class="data cards"><thead><tr><th>Deal</th>${extraCol ? html`<th>${extraCol.head}</th>` : ''}<th>Value</th><th>Ends</th><th>Confidence</th></tr></thead><tbody>
  ${views.map((v) => html`<tr><td class="deal-name"><a href="${dealLink(v)}">${dealName(v)}</a><span class="sub">${typeLabel(v.deal.dealType)} · ${competition(v.deal.competition).short}${v.deal.status !== 'active' ? ` · ${statusNote(v.deal)}` : ''}</span></td>${extraCol ? html`<td data-label="${extraCol.head}">${extraCol.cell(v)}</td>` : ''}<td data-label="Value">${v.valueText}</td><td data-label="Ends">${v.expiryText}</td><td data-label="Confidence">${confidenceChip(v)}${badges(v)}</td></tr>`)}
  </tbody></table></div>`;
}

export function corridorPage(ctx: Ctx): Raw {
  const views = ctx.views.filter((v) => v.corridor && !v.deal.watchlist);
  const inToUk = views.filter((v) => v.corridor === 'in-to-uk').sort((a, b) => (a.deal.dealType === 'ownership' ? -1 : 0) - (b.deal.dealType === 'ownership' ? -1 : 0));
  const ukToIn = views.filter((v) => v.corridor === 'uk-to-in');
  return html`
<p class="kicker">The India–UK corridor</p>
<h1>Indian money in UK sport, and UK money in India</h1>
<p class="dek">Cross-border deals: a sponsor or investor headquartered in one country backing a property in the other. It includes IPL owners buying into The Hundred.</p>
<section class="section"><h2>Indian money in UK sport <span class="small">${inToUk.length}</span></h2>${dealTable(ctx, inToUk)}</section>
<section class="section"><h2>UK money in Indian sport <span class="small">${ukToIn.length}</span></h2>${ukToIn.length ? dealTable(ctx, ukToIn) : html`<p class="muted">None on record yet.</p>`}</section>`;
}

export function watchlistPage(ctx: Ctx): Raw {
  const views = ctx.views.filter((v) => v.deal.watchlist).sort((a, b) => (expiryWindow(a.deal.expiry)?.latest ?? '9999').localeCompare(expiryWindow(b.deal.expiry)?.latest ?? '9999'));
  return html`
<p class="kicker">Watchlist</p>
<h1>Rights and hosting deals in other sports</h1>
<p class="dek">A short list of UK and India deals outside cricket and football that have public end dates. These rows aren’t backfilled. They’re updated only when something changes.</p>
${dealTable(ctx, views, { head: 'Last change', cell: (v) => formatDate(v.deal.changelog[v.deal.changelog.length - 1]!.date) })}`;
}

// ---------------------------------------------------------------------------
// Methodology, Corrections, 404

export function methodologyPage(ctx: Ctx): Raw {
  return html`
<p class="kicker">How this works</p>
<h1>Methodology</h1>
<p class="dek">A record is only as good as its sources. Here’s what we count, how we label certainty, and what we won’t do.</p>

<section class="section"><h2>What counts as a deal</h2>
<p>One record per deal: a sponsor, brand, broadcaster or investor, the property (team, league, competition, event), and the entity that sold the rights. A deal can cover several properties. Coverage: Premier League, EFL, National League, WSL and WSL 2, SPFL; ECB/England, The Hundred and county cricket; BCCI/India teams, IPL, WPL and state T20 leagues; ISL, I-League, AIFF/India teams and the Indian Women’s League. A short watchlist tracks rights and hosting deals in other sports.</p>
<p>Backfill starts on ${formatDate(BACKFILL_START.IN)} for India (the day the online gaming law received assent) and ${formatDate(BACKFILL_START.UK)} for the UK. Deals signed earlier appear when they are on a current roster we publish.</p></section>

<section class="section"><h2>Confidence tags</h2>
<p>Every record carries one tag, <strong>derived automatically from its sources</strong>. Nobody types it in. The order of precedence:</p>
<div class="table-wrap"><table class="data"><thead><tr><th>Tag</th><th>Meaning</th></tr></thead><tbody>
${CONFIDENCE_TAGS.map((t) => html`<tr><td><span class="chip conf conf-${t.id}">${t.label}</span></td><td>${t.long}</td></tr>`)}
</tbody></table></div>
<p>Sponsored content never raises or lowers a tag. It is always flagged on the record. A record becomes <strong>Disputed</strong> when sources of the same standing give conflicting figures in the same currency (more than 5% apart once put on the same basis, or the same amount described per year by one source and as a total by another), or when a party denies what others report. Figures in different currencies aren’t compared, because one is usually an outlet’s conversion of the other. Figures for different parts of a deal (home and away matches, say) aren’t compared either. A filed or party-disclosed figure isn’t overturned by a lower-standing report, but both are shown.</p></section>

<section class="section"><h2>Values</h2>
<p>Values are optional. The end date matters more. We record each figure <strong>exactly as published</strong>, with its currency, whether it’s per year, per season, per match or a total, whether it’s cash or in kind, and <strong>who produced it</strong>: a filing, a party, a news outlet, or a third-party estimate. Rupee figures are shown in crore and lakh, other currencies in m/bn. When we convert, we show the rate and its date (${ctx.ds.fx.reference}, ${formatDate(ctx.ds.fx.asOf)}; cross rates are derived via the euro and labelled). Undisclosed values stay undisclosed. We don’t estimate.</p></section>

<section class="section"><h2>End dates and precision</h2>
<p>Each end date carries its precision: an exact date, a month, a season (“end of 2027/28”, taken as 1 May to 30 June 2028), a year, or “multi-year, undisclosed”. The Renewal Radar puts each deal in the earliest window it could fall in, and marks it <em>possibly</em> when the precision doesn’t let us be sure.</p></section>

<section class="section"><h2>Risk flags</h2>
<p>We label betting brands, real-money gaming brands, surrogate-betting brands, and substitute names that stand in for a betting brand. Each label names the rule that restricts the brand:</p>
<ul>${RESTRICTIONS.map((r) => html`<li><strong>${r.label}.</strong> ${r.basis} <a href="${r.url}" rel="noopener">Source</a></li>`)}</ul></section>

<section class="section"><h2>Paid content</h2>
<p>In Indian sports business coverage, the most-repeated figures often trace back to paid “brand” content published on news sites. We detect paid sections by their URLs and labels and tag them <strong>Sponsored content</strong>. A figure that comes only from paid content is labelled that way and never presented as reporting.</p></section>

<section class="section"><h2>How records are collected</h2>
<p>Each week a collector reads the feeds below. It honours robots.txt: a site that refuses automated access is checked by hand. The collector keeps only the headline, link, date and extracted facts, never article text. Paywalled pages are link-only. Keyword filters come first. An optional language-model pass may suggest facts, but any value that doesn’t appear word for word in the source text is thrown away. Nothing is published without an editor’s approval.</p>
<div class="table-wrap"><table class="data"><thead><tr><th>Source</th><th>Country</th><th>How</th></tr></thead><tbody>
${SOURCES.map((s) => html`<tr><td><a href="${s.homepage}" rel="noopener">${s.name}</a></td><td>${s.country}</td><td>${s.feeds.length ? 'Feed' : `Checked by hand (${s.manualReason})`}</td></tr>`)}
</tbody></table></div></section>

<section class="section"><h2>What we won’t do</h2>
<ul><li>Republish articles. We link and summarise.</li><li>Use logos.</li><li>Fill gaps with guesses, rounding or back-calculation.</li><li>Pick a winner between conflicting figures.</li></ul></section>

<section class="section"><h2>Corrections</h2>
<p>When a published value changes, the record’s change log says what changed, from what, to what and why, and the change is listed on the <a href="${href('corrections/')}">corrections page</a>. The full history is public in git. <a href="${mailtoCorrection('methodology')}">Suggest a correction</a>.</p></section>
`;
}

export function correctionsPage(ctx: Ctx): Raw {
  const rows = correctionEntries(ctx.ds);
  const show = (x: unknown) => (x === undefined ? '—' : typeof x === 'string' ? x : JSON.stringify(x));
  return html`
<p class="kicker">Corrections</p>
<h1>Corrections</h1>
<p class="dek">Every change to a published value, newest first. The record’s own change log has the detail, and git has the full history.</p>
${rows.length ? html`<ul class="card-list">${rows.map(({ deal, entry }) => html`<li><strong>${formatDate(entry.date)}</strong> · <a href="${href(`deals/${deal.id}/`)}">${deal.title}</a><br><span class="small">${entry.field ? `${entry.field}: ` : ''}was ${show(entry.from)}, now ${show(entry.to)}. ${entry.note}</span></li>`)}</ul>` : html`<p>No corrections yet. If you spot one, <a href="${mailtoCorrection('general')}">tell us</a>.</p>`}
`;
}

export function notFoundPage(): Raw {
  return html`<h1>Not found</h1><p>That page doesn’t exist. Try <a href="${href('deals/')}">all deals</a>.</p>`;
}

export { formatAmount };
