import { COMPETITIONS } from '../taxonomy.ts';

/** Words that signal a commercial deal. */
const DEAL_TERMS: RegExp[] = [
  /\bsponsor(s|ship|ships|ed)?\b/i,
  /\bpartner(s|ship|ships)?\b/i,
  /\bties? up\b|\btie-up\b/i,
  /\bropes? in\b/i,
  /\bnaming rights\b/i,
  /\b(media|broadcast(ing)?|streaming|digital|commercial) rights\b/i,
  /\btitle (sponsor|partner|rights)\b/i,
  /\b(jersey|shirt|sleeve|kit)\b/i,
  /\bstake\b|\bequity\b/i,
  /\bacqui(re|res|red|sition)\b|\btakeover\b/i,
  /\binvest(s|ed|ment|or|ors)\b/i,
  /\bvaluation\b/i,
  /\brenew(s|al|ed)?\b|\bextend(s|ed)?\b|\bextension\b/i,
  /\bassociate (sponsor|partner)\b|\bofficial partner\b|\bpowered by\b/i,
  /\btender\b|\bbid(s|der|ders)?\b/i,
  /\bexit(s|ed)?\b|\bterminat(e|es|ed|ion)\b|\bpulls? out\b|\bwalks? away\b/i,
  /\bhost(s|ing)? (rights|deal|agreement)\b/i,
  /(₹|rs\.?\s?|inr\s?|£|us\$|\$|€)\s?\d/i,
  /\bcrore\b/i,
];

/** Match previews, fantasy tips and betting tips mention sponsors' names but aren't deal news. */
const NOISE: RegExp[] = [
  /\b(dream11|fantasy|my11circle)\b.{0,20}\b(prediction|team|tips|picks)\b/i,
  /\b(prediction|preview|pitch report|playing (xi|11)|probable xi|head[- ]to[- ]head|live score|live updates|scorecard)\b/i,
  /\b(betting )?(odds|tips)\b.{0,15}\b(today|tonight|match)\b/i,
  /\bhighlights\b/i,
];

const CONTEXT_WORDS = [
  'cricket', 'football', 'bcci', 'ecb', 'aiff', 'fsdl', 'spfl', 'efl', 'wsl', 'ipl', 'wpl', 'isl',
  'premier league', 'the hundred', 'county', 'team india', 'england', 'championship', 'league one', 'league two',
  'national league', 'franchise', 'club',
];

export interface FilterResult {
  pass: boolean;
  dealHits: number;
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
  const dealHits = DEAL_TERMS.filter((re) => re.test(head)).length;
  const context = [...CONTEXT_WORDS, ...COMPETITIONS.flatMap((c) => [c.name.toLowerCase(), c.short.toLowerCase()]), ...extraContext.map((s) => s.toLowerCase())];
  const contextHits = [...new Set(context.filter((w) => w.length > 2 && lower.includes(w.length <= 4 ? ` ${w} ` : w)))];
  const noise = NOISE.some((re) => re.test(head.split('\n')[0] ?? head));
  return { pass: dealHits > 0 && contextHits.length > 0 && !noise, dealHits, contextHits, noise };
}
