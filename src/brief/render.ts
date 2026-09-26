import { formatDate } from '../lib/dates.ts';
import type { BriefFacts, RowFact } from './facts.ts';
import { weekLabel } from './facts.ts';

export interface RenderOpts {
  siteUrl: string; // e.g. https://example.org/ or '' for relative
  chartFile: string; // relative path to the PNG
  chartAlt: string;
}

const MAX_NEW = 10;
const MAX_ROSTER = 10;
const MAX_EXPIRING = 6;

function link(o: RenderOpts, id: string): string {
  return `${o.siteUrl.replace(/\/?$/, '/')}deals/${id}/`;
}

function rowLine(r: RowFact, o: RenderOpts): string {
  return `- **${r.name}** — ${r.type}, ${r.competition}. ${r.value}. Ends: ${r.ends}. *${r.confidence}*${r.women ? ' · women’s' : ''} · [record](${link(o, r.id)})`;
}

/** "£20m per year" → "£20m a year" for running text. */
function prose(value: string): string {
  return value.replace(/ per year\b/g, ' a year').replace(/ per season\b/g, ' a season').replace(/ per match\b/g, ' a match');
}

const more = (n: number, shown: number, what: string) => (n > shown ? `\n- …and ${n - shown} more ${what} in the dataset.` : '');

export function renderBrief(f: BriefFacts, o: RenderOpts): string {
  const e6 = f.expiring.find((b) => b.band === 6)!;
  const lines: string[] = [];
  lines.push(`# Renewal Radar — week of ${weekLabel(f)}`);
  lines.push('');
  lines.push(`**This week:** ${f.newRows.length} new records · ${f.rosterChanges.length} sponsor-list changes · ${f.expiring24} deals could end within 24 months · ${f.disputedCount} disputed figures.`);
  lines.push('');
  lines.push('> [MY TAKE] — two or three sentences on what this week means. Delete this line if there’s no take.');
  lines.push('');
  lines.push(`## New this week (${f.newRows.length})`);
  lines.push('');
  if (!f.newRows.length) lines.push('No new records this week.');
  lines.push(...f.newRows.slice(0, MAX_NEW).map((r) => rowLine(r, o)));
  if (f.newRows.length > MAX_NEW) lines.push(more(f.newRows.length, MAX_NEW, 'new records').trimStart());
  if (f.womenNew) lines.push('', `${f.womenNew} of the new records are women’s deals.`);
  lines.push('');
  lines.push(`## Sponsor-list changes (${f.rosterChanges.length})`);
  lines.push('');
  if (!f.rosterChanges.length) lines.push('No sponsor joined or left a tracked roster this week.');
  lines.push(...f.rosterChanges.slice(0, MAX_ROSTER).map((r) => `- ${r.change === 'joined' ? 'Joined' : 'Left'}${r.season ? ` (${r.season})` : ''}: **${r.name}** — ${r.type}. [record](${link(o, r.id)})`));
  if (f.rosterChanges.length > MAX_ROSTER) lines.push(more(f.rosterChanges.length, MAX_ROSTER, 'changes').trimStart());
  lines.push('');
  lines.push(`## Ending within 24 months (${f.expiring24})`);
  lines.push('');
  for (const b of f.expiring) {
    const title = b.band === 6 ? 'Next 6 months' : b.band === 12 ? '6 to 12 months' : '12 to 24 months';
    lines.push(`**${title}: ${b.rows.length}** (${b.definite} definite, ${b.possible} possible — imprecise end dates are counted in the earliest window they could fall in)`);
    lines.push(...b.rows.slice(0, MAX_EXPIRING).map((r) => rowLine(r, o)));
    if (b.rows.length > MAX_EXPIRING) lines.push(more(b.rows.length, MAX_EXPIRING, 'deals in this window').trimStart());
    lines.push('');
  }
  lines.push(`## The disputed number`);
  lines.push('');
  if (f.disputed) {
    const d = f.disputed;
    lines.push(`**${d.row.name}** (${d.row.type}, ${d.row.competition}).`);
    lines.push('');
    for (const x of d.figures) lines.push(`- **${x.amount} ${x.basis}**${x.annual ? ` (about ${x.annual})` : ''} — ${x.producer}. Published as “${x.stated}”.`);
    lines.push('');
    lines.push(
      d.ratio && d.ratio > 1
        ? `Put on the same annual basis, the readings are ${d.ratio}× apart. We keep both and label the record Disputed until a party or a filing settles it. [record](${link(o, d.row.id)})`
        : `The sources can’t both be right. We keep every figure and label the record Disputed until a party or a filing settles it. [record](${link(o, d.row.id)})`,
    );
  } else {
    lines.push('No disputed figures this week.');
  }
  lines.push('');
  lines.push('## Chart');
  lines.push('');
  lines.push(`![${o.chartAlt}](${o.chartFile})`);
  lines.push('');
  lines.push(`*Alt text:* ${o.chartAlt}`);
  lines.push('');
  if (f.watchlistChanges.length) {
    lines.push(`## Watchlist (${f.watchlistChanges.length} change${f.watchlistChanges.length === 1 ? '' : 's'})`);
    lines.push('');
    lines.push(...f.watchlistChanges.map((r) => `- **${r.name}** — ${r.note} Ends: ${r.ends}. [record](${link(o, r.id)})`));
    lines.push('');
  }
  lines.push('---');
  lines.push('');
  lines.push(`Reported values are as published; see sources. ${e6.rows.length ? '' : ''}Corrections are listed at ${o.siteUrl ? `${o.siteUrl.replace(/\/?$/, '/')}corrections/` : 'the corrections page'}.`);
  lines.push('');
  return lines.join('\n');
}

export function renderLinkedIn(f: BriefFacts, o: RenderOpts): string {
  const top = f.newRows.slice(0, 3);
  const e12 = f.expiring.filter((b) => b.band <= 12).reduce((n, b) => n + b.rows.length, 0);
  const lines = [
    `${f.expiring24} sponsorship and rights deals in Indian and UK cricket and football could end in the next 24 months. ${e12} of them within a year.`,
    '',
    `This week on Renewal Radar (${weekLabel(f)}):`,
    '',
    ...top.map((r) => `→ ${r.name}: ${r.type.toLowerCase()}, ${r.value === 'Undisclosed' ? 'value undisclosed' : prose(r.value)}. It ${r.endsPhrase}.`),
    '',
  ];
  if (f.disputed) {
    const d = f.disputed;
    lines.push(`The disputed number: ${d.row.name}. ${d.figures.map((x) => `${x.shortProducer} says ${prose(`${x.amount} ${x.basis}`)}`).join('; ')}.${d.ratio && d.ratio > 1 ? ` That’s a ${d.ratio}× gap on an annual basis.` : ''} We show both.`);
    lines.push('');
  }
  lines.push('[MY TAKE]');
  lines.push('');
  lines.push(`Every entry names its sources and how sure we are. ${f.tracked} deals tracked so far.${o.siteUrl ? ` ${o.siteUrl}` : ''}`);
  lines.push('');
  lines.push('#SportsBusiness #Sponsorship #Cricket #Football');
  return lines.join('\n') + '\n';
}

export interface VideoScene {
  time: string;
  onScreen: string;
  voiceOver: string;
}

export const WORDS_PER_SECOND = 2.5;

export function videoScenes(f: BriefFacts): VideoScene[] {
  const e6 = f.expiring.find((b) => b.band === 6)!;
  const top = f.newRows.slice(0, 2);
  const core: VideoScene[] = [
    {
      time: 'Hook',
      onScreen: `${f.expiring24} deals could end in 24 months`,
      voiceOver: `${f.expiring24} sponsorship and rights deals in Indian and UK cricket and football could end in the next two years. Here's what moved this week.`,
    },
    {
      time: 'New',
      onScreen: `${f.newRows.length} new records`,
      voiceOver: `We added ${f.newRows.length} records this week.${top.length ? ` ${top.map((r) => `${r.sponsor} and ${r.property}: ${r.type.toLowerCase()}, ${r.value === 'Undisclosed' ? 'value undisclosed' : prose(r.value)}`).join('. ')}.` : ''}`,
    },
    {
      time: 'Soon',
      onScreen: `${e6.rows.length} could end within 6 months`,
      voiceOver: `${e6.rows.length} deals could end within six months.${e6.rows[0] ? ` First up: ${e6.rows[0].sponsor} and ${e6.rows[0].property}, which ${e6.rows[0].endsPhrase}.` : ''} If you sell or buy sponsorship, that's your renewal window.`,
    },
  ];
  const optional: VideoScene[] = [];
  if (f.disputed) {
    const d = f.disputed;
    optional.push({
      time: 'Dispute',
      onScreen: d.figures.map((x) => prose(`${x.amount} ${x.basis}`)).join('  vs  '),
      voiceOver: `One number we can't settle: ${d.row.sponsor} and ${d.row.property}. ${d.figures.map((x) => `${x.shortProducer} says ${prose(`${x.amount} ${x.basis}`)}`).join('. ')}.${d.ratio && d.ratio > 1 ? ` That's ${d.ratio} times apart.` : ''} So we show both.`,
    });
  }
  if (f.replacements.total) {
    const t = f.replacements.topCategory;
    optional.push({
      time: 'Gambling exit',
      onScreen: `${f.replacements.total} gambling and gaming slots refilled`,
      voiceOver: `Gambling and real-money gaming brands were forced out in India and off Premier League shirt fronts. We've logged ${f.replacements.total} replacement deals so far.${t ? ` The biggest group: ${t.label.toLowerCase()}, with ${t.count}.` : ''}${f.replacements.unfilled ? ` ${f.replacements.unfilled} slots still have no replacement on record.` : ''}`,
    });
  }
  if (f.womenTracked) {
    optional.push({
      time: "Women's game",
      onScreen: `${f.womenTracked} women's deals tracked`,
      voiceOver: `The women's game has its own sponsors now. We track ${f.womenTracked} women's deals across the WPL, the WSL and The Hundred${f.womenNew ? `, and ${f.womenNew} of this week's new records are women's deals` : ''}.`,
    });
  }
  const close: VideoScene[] = [
    { time: 'Take', onScreen: '[MY TAKE]', voiceOver: '[MY TAKE: one sentence]' },
    { time: 'Close', onScreen: 'Renewal Radar · sources on every record', voiceOver: `Every record names its sources and how sure we are. Full list on Renewal Radar.` },
  ];
  // Add optional beats in priority order until the script reaches 60 seconds, never past 90.
  const scenes = [...core];
  for (const o of optional) {
    const secs = spokenWords([...scenes, ...close]) / WORDS_PER_SECOND;
    if (secs >= 60) break;
    if (spokenWords([...scenes, o, ...close]) / WORDS_PER_SECOND > 90) continue;
    scenes.push(o);
  }
  return [...scenes, ...close];
}

export function spokenWords(scenes: VideoScene[]): number {
  return scenes.reduce((n, s) => n + s.voiceOver.replace(/\[[^\]]*\]/g, 'x x x x x x x x x x x x').split(/\s+/).filter(Boolean).length, 0);
}

export function renderVideo(f: BriefFacts): string {
  const scenes = videoScenes(f);
  const words = spokenWords(scenes);
  const seconds = Math.round(words / WORDS_PER_SECOND);
  const out = [
    `# Vertical video script (9:16) — week of ${weekLabel(f)}`,
    '',
    `Estimated length: about ${seconds} seconds at ${WORDS_PER_SECOND} words per second (target 60–90). Numbers on screen are the dataset’s; don’t round them.`,
    '',
    '| Beat | On screen | Voice-over |',
    '|---|---|---|',
    ...scenes.map((s) => `| ${s.time} | ${s.onScreen.replace(/\|/g, '/')} | ${s.voiceOver.replace(/\|/g, '/')} |`),
    '',
    'B-roll: stadium wide shots and shirt close-ups you have rights to, with no logos on screen. Caption every line.',
    '',
  ];
  return out.join('\n');
}

export function briefFileNames(dateIso: string) {
  return {
    brief: `brief-${dateIso}.md`,
    linkedin: `linkedin-${dateIso}.md`,
    video: `video-${dateIso}.md`,
    chart: `chart-${dateIso}.png`,
  };
}

export { formatDate };
