import { html, raw, type Raw } from './html.ts';
import { formatDate } from '../lib/dates.ts';
import { CONFIDENCE_TAGS, RISK_KINDS, label } from '../taxonomy.ts';
import type { DealView } from '../lib/derive.ts';

export const SITE = {
  name: 'Renewal Radar',
  tagline: 'Who sponsors whom in cricket and football, India and the UK — for how much, and until when.',
  /** Set CORRECTIONS_EMAIL before publishing; the placeholder is deliberately not a real inbox. */
  correctionsEmail: process.env.CORRECTIONS_EMAIL ?? 'corrections@example.com',
  /** Public repository URL (for "full history" links). */
  repoUrl: process.env.REPO_URL ?? '',
};

export function base(): string {
  const b = process.env.BASE_PATH ?? '/';
  return b.endsWith('/') ? b : `${b}/`;
}

/** Root-relative link that respects BASE_PATH (e.g. /renewal-radar/ on GitHub Pages). */
export function href(path: string): string {
  return base() + path.replace(/^\//, '');
}

const NAV = [
  ['deals/', 'Deals'],
  ['radar/', 'Renewal Radar'],
  ['rosters/', 'Rosters'],
  ['corridor/', 'Corridor'],
  ['watchlist/', 'Watchlist'],
  ['methodology/', 'Method'],
] as const;

export interface PageOpts {
  title: string;
  description: string;
  path: string;
  body: Raw;
  builtOn: string;
  active?: string;
  scripts?: string[];
}

export function mailtoCorrection(subject: string): string {
  return `mailto:${SITE.correctionsEmail}?subject=${encodeURIComponent(`Correction: ${subject}`)}&body=${encodeURIComponent('What is wrong, and a link that shows the right value:\n\n')}`;
}

export function page(o: PageOpts): string {
  const fullTitle = o.path === '' ? `${SITE.name} — sponsorship and rights deals in cricket and football` : `${o.title} — ${SITE.name}`;
  return `<!doctype html>\n${html`<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${o.description}">
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="${href('assets/site.css')}">
<link rel="icon" href="${href('assets/favicon.svg')}" type="image/svg+xml">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="wrap masthead-inner">
    <a class="wordmark" href="${href('')}">Renewal <span>Radar</span></a>
    <nav aria-label="Main">
      <ul>${NAV.map(([p, l]) => html`<li><a href="${href(p)}"${o.active === p ? raw(' aria-current="page"') : ''}>${l}</a></li>`)}</ul>
    </nav>
  </div>
</header>
<main id="main" class="wrap">
${o.body}
</main>
<footer class="colophon">
  <div class="wrap">
    <p class="as-published"><strong>Reported values are as published; see sources.</strong> Figures stay in their original currency. Any conversion shows its rate and date.</p>
    <p>
      <a href="${href('corrections/')}">Corrections</a> ·
      <a href="${mailtoCorrection('general')}">Suggest a correction</a> ·
      <a href="${href('methodology/')}">Methodology</a> ·
      <a href="${href('data/renewal-radar.json')}">Download the data (JSON)</a>
    </p>
    <p class="small">We link to and summarise reporting. We don't republish it. No logos are used. Built ${formatDate(o.builtOn)}.</p>
  </div>
</footer>
${(o.scripts ?? []).map((s) => html`<script src="${href(s)}" defer></script>`)}
</body>
</html>`}\n`;
}

export function confidenceChip(v: DealView): Raw {
  const tag = CONFIDENCE_TAGS.find((c) => c.id === v.confidence.tag)!;
  return html`<span class="chip conf conf-${tag.id}" title="${tag.long}">${tag.label}</span>`;
}

export function badges(v: DealView): Raw {
  return html`${v.women ? html`<span class="chip women" title="Women's deal${v.deal.gender === 'both' ? ' (covers men’s and women’s teams)' : ''}">Women’s${v.deal.gender === 'both' ? ' + men’s' : ''}</span>` : ''}${v.risk.map(
    (r) => html`<span class="chip risk" title="${r.note}">${label(RISK_KINDS, r.kind)}</span>`,
  )}${v.confidence.sponsoredSources && v.confidence.tag !== 'sponsored' ? html`<span class="chip sponsored" title="At least one source is sponsored content">Sponsored source</span>` : ''}`;
}

export function dealLink(v: DealView): string {
  return href(`deals/${v.deal.id}/`);
}
