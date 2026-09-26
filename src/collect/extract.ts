import type { Expiry } from '../schema.ts';
import type { DealTypeId } from '../taxonomy.ts';
import { parseAmounts, type ParsedAmount } from '../lib/currency.ts';
import { findMentions, type AliasIndex } from '../lib/names.ts';

export interface TermFact {
  /** Verbatim phrase from the text. */
  text: string;
  years?: number;
  expiry?: Expiry;
}

export interface ExtractedFacts {
  amounts: ParsedAmount[];
  terms: TermFact[];
  dealTypes: DealTypeId[];
  orgIds: string[];
  propertyIds: string[];
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twelve: 12, fifteen: 15, twenty: 20,
};

const DEAL_TYPE_PATTERNS: Array<[RegExp, DealTypeId]> = [
  [/\btitle (sponsor|partner|rights)\b/i, 'title'],
  [/\bpowered by\b/i, 'powered-by'],
  [/\b(principal|lead|jersey|shirt|front[- ]of[- ]shirt|main) sponsor\b|\bfront of (the )?shirt\b/i, 'front-of-shirt'],
  [/\bsleeve\b/i, 'sleeve'],
  [/\bback of (the )?(shirt|jersey)\b/i, 'back-of-shirt'],
  [/\bkit (partner|supplier|deal|manufacturer|sponsor)\b|\btechnical (kit )?partner\b|\bapparel partner\b/i, 'kit'],
  [/\bassociate (sponsor|partner)\b/i, 'associate'],
  [/\bofficial (\w+ )?(partner|sponsor)\b/i, 'official-partner'],
  [/\bofficial supplier\b|\bsupplier\b/i, 'supplier'],
  [/\bnaming rights\b/i, 'naming'],
  [/\b(media|broadcast(ing)?|streaming|digital|tv) rights\b/i, 'media-rights'],
  [/\bhost(ing)? (rights|deal|agreement|contract)\b|\bwill host\b/i, 'hosting'],
  [/\bstake\b|\bequity\b|\bacqui(res|red|sition)\b|\btakeover\b/i, 'ownership'],
];

/** Deterministic fact extraction. Every string it returns is a verbatim substring of `text`. */
export function extractFacts(text: string, orgIndex: AliasIndex, propertyIndex: AliasIndex): ExtractedFacts {
  const terms: TermFact[] = [];
  for (const m of text.matchAll(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)[- ](year|season)s?(?:[- ]long)?\b/gi)) {
    const n = /^\d+$/.test(m[1]!) ? Number(m[1]) : NUMBER_WORDS[m[1]!.toLowerCase()];
    terms.push({ text: m[0], years: n });
  }
  for (const m of text.matchAll(/\b(?:until|till|through|to|runs? (?:to|until)) (?:the end of )?(?:the )?(\d{4})[/-](\d{2})(?: season)?\b/gi)) {
    const start = Number(m[1]);
    if ((start + 1) % 100 === Number(m[2])) terms.push({ text: m[0], expiry: { precision: 'season', value: `${m[1]}/${m[2]}` } });
  }
  for (const m of text.matchAll(/\b(?:until|till|through|runs? (?:to|until)|expires? in) (20\d{2})\b(?![/-]\d{2})/gi)) {
    terms.push({ text: m[0], expiry: { precision: 'year', value: m[1]! } });
  }
  if (/\bmulti-year\b/i.test(text)) terms.push({ text: text.match(/\bmulti-year\b/i)![0], expiry: { precision: 'undisclosed', note: 'multi-year' } });

  const dealTypes = [...new Set(DEAL_TYPE_PATTERNS.filter(([re]) => re.test(text)).map(([, t]) => t))];
  return {
    amounts: parseAmounts(text),
    terms,
    dealTypes,
    orgIds: findMentions(text, orgIndex, 4),
    propertyIds: findMentions(text, propertyIndex, 4),
  };
}

export function collapseWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/** The verbatim guard: a value counts only if it appears, whitespace-normalised, in the fetched text. */
export function appearsVerbatim(value: string, text: string): boolean {
  const v = collapseWhitespace(value);
  return v.length > 0 && collapseWhitespace(text).includes(v);
}
