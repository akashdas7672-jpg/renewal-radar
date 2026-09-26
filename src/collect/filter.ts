import { COMPETITIONS } from '../taxonomy.ts';

/** Words that on their own signal a commercial deal. */
const STRONG_DEAL_TERMS: RegExp[] = [
  /\bsponsor(s|ship|ships|ed)?\b/i,
  /\bpartner(s|ship|ships)?\b/i,
  /\bties? up\b|\btie-up\b/i,
  /\bropes? in\b/i,
  /\bnaming rights\b/i,
  /\b(media|broadcast(ing)?|streaming|digital|commercial|title) rights\b/i,
  /\btitle (sponsor|partner)\b/i,
  /\b(jersey|shirt|sleeve|kit) (sponsor|partner|deal|supplier|manufacturer)\b|\bfront[- ]of[- ]shirt\b/i,
  /\bstake\b|\bequity\b|\btakeover\b|\bfranchise (fee|sale|rights)\b/i,
  /\bassociate (sponsor|partner)\b|\bofficial partner\b|\bpowered by\b/i,
  /\bhost(s|ing)? (rights|deal|agreement)\b/i,
];

/** Words that signal a deal only when a money figure is present too. */
const WEAK_DEAL_TERMS: RegExp[] = [
  /\bdeal\b|\bsigns?\b|\bagreement\b/i,
  /\bacqui(re|res|red|sition)\b|\binvest(s|ed|ment|or|ors)\b|\bvaluation\b/i,
  /\brenew(s|al|ed)?\b|\bextend(s|ed)?\b|\bextension\b/i,
  /\btender\b|\bbid(s|der|ders)?\b/i,
  /\bexit(s|ed)?\b|\bterminat(e|es|ed|ion)\b|\bpulls? out\b|\bwalks? away\b/i,
];

const MONEY = /(₹|rs\.?\s?|inr\s?|£|us\$|\$|€)\s?\d|\bcrore\b|\bmillion\b|\bbillion\b/i;

/** Match previews, fantasy tips and betting tips mention sponsors' names but aren't deal news. */
const NOISE: RegExp[] = [
  /\b(dream11|fantasy|my11circle)\b.{0,20}\b(prediction|team|tips|picks)\b/i,
  /\b(prediction|preview|pitch report|playing (xi|11)|probable xi|head[- ]to[- ]head|live score|live updates|scorecard)\b/i,
  /\b(betting )?(odds|tips)\b.{0,15}\b(today|tonight|match)\b/i,
  /\bhighlights\b/i,
];

const CONTEXT_WORDS = [
  'cricket', 'football', 'bcci', 'ecb', 'aiff', 'fsdl', 'spfl', 'efl', 'wsl', 'ipl', 'wpl', 'isl',
  'premier league', 'the hundred', 'county cricket', 'team india', 'england cricket', 'lionesses', 'three lions',
  'national league', 'i-league', 'indian super league', 'scottish premiership',
];

/** Too generic to count as sport context on their own (they appear in most business stories). */
const NOT_CONTEXT = new Set(['india', 'england', 'uk', 'championship', 'county', 'club', 'league one', 'league two', 'franchise']);

export interface FilterResult {
  pass: boolean;
  dealHits: number;
  strong: boolean;
  contextHits: string[];
  noise: boolean;
}

/**
 * Deterministic relevance filter: needs at least one deal signal and one
 * sport/property context signal, and must not look like a preview or tips piece.
 * `extraContext` = tracked property and org names from the dataset.
 */
export function keywordFilter(text: string, extraContext: string[] = []): FilterResult {
  const head = text.slice(0, 1200);
  const lower = ` ${head.toLowerCase()} `;
  const strongHits = STRONG_DEAL_TERMS.filter((re) => re.test(head)).length;
  const weakHits = WEAK_DEAL_TERMS.filter((re) => re.test(head)).length;
  const strong = strongHits > 0;
  const dealHits = strongHits + weakHits;
  const context = [...CONTEXT_WORDS, ...COMPETITIONS.flatMap((c) => [c.name.toLowerCase(), c.short.toLowerCase()]), ...extraContext.map((s) => s.toLowerCase())].filter(
    (w) => !NOT_CONTEXT.has(w),
  );
  const contextHits = [...new Set(context.filter((w) => w.length > 2 && lower.includes(w.length <= 4 ? ` ${w} ` : w)))];
  const noise = NOISE.some((re) => re.test(head.split('\n')[0] ?? head));
  const dealSignal = strong || (weakHits > 0 && MONEY.test(head));
  return { pass: dealSignal && contextHits.length > 0 && !noise, dealHits, strong, contextHits, noise };
}
