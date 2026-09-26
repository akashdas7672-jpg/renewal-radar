/**
 * The single place that knows about sports, competitions and the vocabularies
 * used in deal records. The schema, validator, site and brief all read from here.
 *
 * Adding a sport (stage 2: kabaddi) = add it to SPORTS with `core: true`, add its
 * competitions to COMPETITIONS, and (optionally) a roster league to ROSTER_LEAGUES.
 * No other code branches on a sport or competition id — tests/taxonomy.test.ts
 * enforces that.
 */

export const PROPERTY_COUNTRIES = ['IN', 'UK'] as const;
export type PropertyCountry = (typeof PROPERTY_COUNTRIES)[number];

export const COUNTRY_NAMES: Record<string, string> = {
  IN: 'India',
  UK: 'UK',
  US: 'United States',
  AE: 'UAE',
  QA: 'Qatar',
  SA: 'Saudi Arabia',
  DE: 'Germany',
  FR: 'France',
  NL: 'Netherlands',
  ES: 'Spain',
  IT: 'Italy',
  IE: 'Ireland',
  CH: 'Switzerland',
  SE: 'Sweden',
  DK: 'Denmark',
  JP: 'Japan',
  KR: 'South Korea',
  CN: 'China',
  HK: 'Hong Kong',
  SG: 'Singapore',
  AU: 'Australia',
  NZ: 'New Zealand',
  ZA: 'South Africa',
  MT: 'Malta',
  CY: 'Cyprus',
  CW: 'Curaçao',
  PH: 'Philippines',
  GI: 'Gibraltar',
  IM: 'Isle of Man',
  RW: 'Rwanda',
  CA: 'Canada',
  BR: 'Brazil',
  TR: 'Turkey',
  BE: 'Belgium',
  AT: 'Austria',
  LU: 'Luxembourg',
  KY: 'Cayman Islands',
  VG: 'British Virgin Islands',
  PK: 'Pakistan',
  BD: 'Bangladesh',
  LK: 'Sri Lanka',
  NP: 'Nepal',
  TH: 'Thailand',
  MY: 'Malaysia',
  ID: 'Indonesia',
  VN: 'Vietnam',
  TW: 'Taiwan',
  IL: 'Israel',
  NO: 'Norway',
  FI: 'Finland',
  PL: 'Poland',
  PT: 'Portugal',
  GR: 'Greece',
  HU: 'Hungary',
  KM: 'Comoros',
  MX: 'Mexico',
  AR: 'Argentina',
  NG: 'Nigeria',
  KE: 'Kenya',
  EG: 'Egypt',
  BH: 'Bahrain',
  KW: 'Kuwait',
  OM: 'Oman',
  XX: 'Unknown',
};

export interface Sport {
  id: string;
  name: string;
  /** Core sports are backfilled and fully covered; the rest appear on the watchlist only. */
  core: boolean;
}

export const SPORTS = [
  { id: 'cricket', name: 'Cricket', core: true },
  { id: 'football', name: 'Football', core: true },
  { id: 'motorsport', name: 'Motorsport', core: false },
  { id: 'wrestling', name: 'Pro wrestling', core: false },
  { id: 'tennis', name: 'Tennis', core: false },
  { id: 'golf', name: 'Golf', core: false },
  { id: 'hockey', name: 'Hockey', core: false },
  { id: 'cycling', name: 'Cycling', core: false },
  { id: 'athletics', name: 'Athletics', core: false },
  { id: 'multi-sport', name: 'Multi-sport', core: false },
] as const satisfies readonly Sport[];
export type SportId = (typeof SPORTS)[number]['id'];
export const SPORT_IDS = SPORTS.map((s) => s.id) as [SportId, ...SportId[]];

export type Gender = 'men' | 'women' | 'both';
export const GENDERS = ['men', 'women', 'both'] as const;

export interface Competition {
  id: string;
  name: string;
  short: string;
  country: PropertyCountry;
  sport: SportId;
  /**
   * Commercial level. 0 = governing body / national teams / multi-tier umbrella;
   * 1 = top tier; 2 = second tier; … For cricket, franchise leagues are 1 and
   * domestic/state competitions are 2.
   */
  level: number;
  gender: Gender;
  /** Umbrella competition (e.g. the EFL for the Championship). */
  parent?: string;
  /** How seasons are written for this competition. */
  seasonStyle: 'split' | 'calendar';
}

export const COMPETITIONS = [
  // UK football
  { id: 'premier-league', name: 'Premier League', short: 'PL', country: 'UK', sport: 'football', level: 1, gender: 'men', seasonStyle: 'split' },
  { id: 'efl', name: 'English Football League', short: 'EFL', country: 'UK', sport: 'football', level: 0, gender: 'men', seasonStyle: 'split' },
  { id: 'efl-championship', name: 'EFL Championship', short: 'Championship', country: 'UK', sport: 'football', level: 2, gender: 'men', parent: 'efl', seasonStyle: 'split' },
  { id: 'efl-league-one', name: 'EFL League One', short: 'League One', country: 'UK', sport: 'football', level: 3, gender: 'men', parent: 'efl', seasonStyle: 'split' },
  { id: 'efl-league-two', name: 'EFL League Two', short: 'League Two', country: 'UK', sport: 'football', level: 4, gender: 'men', parent: 'efl', seasonStyle: 'split' },
  { id: 'national-league', name: 'National League', short: 'National League', country: 'UK', sport: 'football', level: 5, gender: 'men', seasonStyle: 'split' },
  { id: 'wsl', name: "Women's Super League", short: 'WSL', country: 'UK', sport: 'football', level: 1, gender: 'women', seasonStyle: 'split' },
  { id: 'wsl2', name: "Women's Super League 2", short: 'WSL 2', country: 'UK', sport: 'football', level: 2, gender: 'women', seasonStyle: 'split' },
  { id: 'spfl', name: 'Scottish Professional Football League', short: 'SPFL', country: 'UK', sport: 'football', level: 0, gender: 'men', seasonStyle: 'split' },
  { id: 'spfl-premiership', name: 'Scottish Premiership', short: 'Premiership', country: 'UK', sport: 'football', level: 1, gender: 'men', parent: 'spfl', seasonStyle: 'split' },
  // UK cricket
  { id: 'ecb-england', name: 'ECB / England teams', short: 'England', country: 'UK', sport: 'cricket', level: 0, gender: 'both', seasonStyle: 'calendar' },
  { id: 'the-hundred', name: 'The Hundred', short: 'The Hundred', country: 'UK', sport: 'cricket', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'county', name: 'County cricket', short: 'County', country: 'UK', sport: 'cricket', level: 2, gender: 'both', seasonStyle: 'calendar' },
  { id: 'county-championship', name: 'County Championship', short: 'Championship', country: 'UK', sport: 'cricket', level: 2, gender: 'men', parent: 'county', seasonStyle: 'calendar' },
  { id: 't20-blast', name: 'T20 Blast', short: 'Blast', country: 'UK', sport: 'cricket', level: 2, gender: 'both', parent: 'county', seasonStyle: 'calendar' },
  { id: 'one-day-cup', name: 'One-Day Cup', short: 'One-Day Cup', country: 'UK', sport: 'cricket', level: 2, gender: 'both', parent: 'county', seasonStyle: 'calendar' },
  // India cricket
  { id: 'bcci-india', name: 'BCCI / India teams', short: 'India', country: 'IN', sport: 'cricket', level: 0, gender: 'both', seasonStyle: 'calendar' },
  { id: 'ipl', name: 'Indian Premier League', short: 'IPL', country: 'IN', sport: 'cricket', level: 1, gender: 'men', seasonStyle: 'calendar' },
  { id: 'wpl', name: "Women's Premier League", short: 'WPL', country: 'IN', sport: 'cricket', level: 1, gender: 'women', seasonStyle: 'calendar' },
  { id: 'state-t20', name: 'State T20 leagues', short: 'State T20', country: 'IN', sport: 'cricket', level: 2, gender: 'both', seasonStyle: 'calendar' },
  { id: 'tnpl', name: 'Tamil Nadu Premier League', short: 'TNPL', country: 'IN', sport: 'cricket', level: 2, gender: 'men', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'maharaja-trophy', name: 'Maharaja Trophy (Karnataka)', short: 'Maharaja Trophy', country: 'IN', sport: 'cricket', level: 2, gender: 'men', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'up-t20', name: 'UP T20 League', short: 'UP T20', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'delhi-premier-league', name: 'Delhi Premier League', short: 'DPL', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'maharashtra-premier-league', name: 'Maharashtra Premier League', short: 'MPL', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'bengal-pro-t20', name: 'Bengal Pro T20 League', short: 'Bengal Pro T20', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'kerala-cricket-league', name: 'Kerala Cricket League', short: 'KCL', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 't20-mumbai', name: 'T20 Mumbai League', short: 'T20 Mumbai', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'andhra-premier-league', name: 'Andhra Premier League', short: 'APL', country: 'IN', sport: 'cricket', level: 2, gender: 'men', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'mp-league', name: 'Madhya Pradesh League', short: 'MPL (MP)', country: 'IN', sport: 'cricket', level: 2, gender: 'both', parent: 'state-t20', seasonStyle: 'calendar' },
  { id: 'saurashtra-pro-t20', name: 'Saurashtra Pro T20', short: 'SPL', country: 'IN', sport: 'cricket', level: 2, gender: 'men', parent: 'state-t20', seasonStyle: 'calendar' },
  // India football
  { id: 'aiff-india', name: 'AIFF / India teams', short: 'India', country: 'IN', sport: 'football', level: 0, gender: 'both', seasonStyle: 'split' },
  { id: 'isl', name: 'Indian Super League', short: 'ISL', country: 'IN', sport: 'football', level: 1, gender: 'men', seasonStyle: 'split' },
  { id: 'i-league', name: 'Indian Football League (formerly I-League)', short: 'IFL', country: 'IN', sport: 'football', level: 2, gender: 'men', seasonStyle: 'split' },
  { id: 'iwl', name: "Indian Women's League", short: 'IWL', country: 'IN', sport: 'football', level: 1, gender: 'women', seasonStyle: 'split' },
  // Watchlist-only (non-core sports)
  { id: 'formula-1', name: 'Formula 1', short: 'F1', country: 'UK', sport: 'motorsport', level: 1, gender: 'men', seasonStyle: 'calendar' },
  { id: 'formula-1-in', name: 'Formula 1 (India)', short: 'F1 India', country: 'IN', sport: 'motorsport', level: 1, gender: 'men', seasonStyle: 'calendar' },
  { id: 'motogp-in', name: 'MotoGP (India)', short: 'MotoGP India', country: 'IN', sport: 'motorsport', level: 1, gender: 'men', seasonStyle: 'calendar' },
  { id: 'wwe-uk', name: 'WWE (UK)', short: 'WWE UK', country: 'UK', sport: 'wrestling', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'wwe-in', name: 'WWE (India)', short: 'WWE India', country: 'IN', sport: 'wrestling', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'tennis-uk', name: 'Tennis (UK)', short: 'Tennis UK', country: 'UK', sport: 'tennis', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'golf-uk', name: 'Golf (UK)', short: 'Golf UK', country: 'UK', sport: 'golf', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'hockey-in', name: 'Hockey (India)', short: 'Hockey India', country: 'IN', sport: 'hockey', level: 1, gender: 'both', seasonStyle: 'split' },
  { id: 'cycling-uk', name: 'Cycling (UK)', short: 'Cycling UK', country: 'UK', sport: 'cycling', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'athletics-in', name: 'Athletics (India)', short: 'Athletics India', country: 'IN', sport: 'athletics', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'multi-sport-in', name: 'Multi-sport (India)', short: 'Multi-sport India', country: 'IN', sport: 'multi-sport', level: 1, gender: 'both', seasonStyle: 'calendar' },
  { id: 'multi-sport-uk', name: 'Multi-sport (UK)', short: 'Multi-sport UK', country: 'UK', sport: 'multi-sport', level: 1, gender: 'both', seasonStyle: 'calendar' },
] as const satisfies readonly Competition[];
export type CompetitionId = (typeof COMPETITIONS)[number]['id'];
export const COMPETITION_IDS = COMPETITIONS.map((c) => c.id) as [CompetitionId, ...CompetitionId[]];

export function competition(id: string): Competition {
  const c = (COMPETITIONS as readonly Competition[]).find((x) => x.id === id);
  if (!c) throw new Error(`Unknown competition: ${id}`);
  return c;
}

export function sport(id: string): Sport {
  const s = (SPORTS as readonly Sport[]).find((x) => x.id === id);
  if (!s) throw new Error(`Unknown sport: ${id}`);
  return s;
}

export function levelLabel(level: number, sportId: string): string {
  if (level === 0) return 'Governing body / national teams';
  if (sportId === 'cricket') return level === 1 ? 'Franchise / top tier' : 'Domestic / state';
  return ['', 'Top tier', 'Second tier', 'Third tier', 'Fourth tier', 'Fifth tier'][level] ?? `Tier ${level}`;
}

/** Leagues whose rosters (every team's sponsors) are published. */
export const ROSTER_LEAGUES = [
  { competition: 'premier-league', season: '2026/27', headline: 'Premier League shirt sponsors 2026/27, after the gambling ban' },
  { competition: 'wsl', season: '2026/27', headline: "Women's Super League sponsors 2026/27" },
  { competition: 'ipl', season: '2026', headline: 'IPL team sponsors 2026' },
  { competition: 'wpl', season: '2026', headline: 'WPL team sponsors 2026' },
  { competition: 'efl-league-one', season: '2026/27', headline: 'League One shirt sponsors 2026/27' },
  { competition: 'efl-league-two', season: '2026/27', headline: 'League Two shirt sponsors 2026/27' },
  { competition: 'national-league', season: '2026/27', headline: 'National League shirt sponsors 2026/27' },
  { competition: 'county', season: '2026', headline: 'County cricket principal sponsors 2026' },
  { competition: 'isl', season: '2025/26', headline: 'ISL club shirt sponsors 2025/26' },
  { competition: 'i-league', season: '2025/26', headline: 'Indian Football League (formerly I-League) club shirt sponsors 2025/26' },
  { competition: 'tnpl', season: '2026', headline: 'TNPL team sponsors 2026' },
  { competition: 'maharaja-trophy', season: '2026', headline: 'Maharaja Trophy team sponsors 2026' },
  { competition: 'up-t20', season: '2026', headline: 'UP T20 League team sponsors 2026' },
  { competition: 'delhi-premier-league', season: '2026', headline: 'Delhi Premier League team sponsors 2026' },
  { competition: 'mp-league', season: '2026', headline: 'Madhya Pradesh League team sponsors 2026' },
  { competition: 'bengal-pro-t20', season: '2026', headline: 'Bengal T20 League team sponsors 2026' },
] as const;

/** Deal types, in the order rosters list them. */
export const DEAL_TYPES = [
  { id: 'title', label: 'Title' },
  { id: 'powered-by', label: '“Powered by”' },
  { id: 'front-of-shirt', label: 'Front of shirt' },
  { id: 'kit', label: 'Kit' },
  { id: 'sleeve', label: 'Sleeve' },
  { id: 'back-of-shirt', label: 'Back of shirt' },
  { id: 'associate', label: 'Associate' },
  { id: 'official-partner', label: 'Official partner' },
  { id: 'supplier', label: 'Supplier' },
  { id: 'naming', label: 'Naming rights' },
  { id: 'media-rights', label: 'Media rights' },
  { id: 'hosting', label: 'Hosting' },
  { id: 'ownership', label: 'Ownership / equity' },
] as const;
export type DealTypeId = (typeof DEAL_TYPES)[number]['id'];
export const DEAL_TYPE_IDS = DEAL_TYPES.map((d) => d.id) as [DealTypeId, ...DealTypeId[]];

export const BRAND_CATEGORIES = [
  { id: 'banking-finance', label: 'Banking & finance' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'fintech-payments', label: 'Fintech & payments' },
  { id: 'investing-trading', label: 'Investing & trading' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'betting', label: 'Betting & gambling' },
  { id: 'real-money-gaming', label: 'Real-money gaming (fantasy, rummy, poker)' },
  { id: 'gaming', label: 'Gaming & esports (non-money)' },
  { id: 'telecom', label: 'Telecom' },
  { id: 'technology', label: 'Technology' },
  { id: 'consumer-electronics', label: 'Consumer electronics & appliances' },
  { id: 'automotive', label: 'Automotive & tyres' },
  { id: 'airline-travel', label: 'Airlines & travel' },
  { id: 'hospitality', label: 'Hospitality' },
  { id: 'food-beverage', label: 'Food & beverage' },
  { id: 'alcohol', label: 'Alcohol (incl. surrogates)' },
  { id: 'fmcg', label: 'FMCG & personal care' },
  { id: 'apparel-sportswear', label: 'Apparel & sportswear' },
  { id: 'retail-ecommerce', label: 'Retail & e-commerce' },
  { id: 'real-estate-construction', label: 'Real estate, construction & building materials' },
  { id: 'energy-utilities', label: 'Energy & utilities' },
  { id: 'industrial', label: 'Industrial & manufacturing' },
  { id: 'healthcare', label: 'Healthcare & pharma' },
  { id: 'education', label: 'Education' },
  { id: 'media-broadcast', label: 'Media & broadcast' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'government-tourism', label: 'Government & tourism boards' },
  { id: 'investment-firm', label: 'Investment firms & private equity' },
  { id: 'sports-organisation', label: 'Sports organisations & franchise groups' },
  { id: 'conglomerate', label: 'Conglomerates' },
  { id: 'logistics', label: 'Logistics' },
  { id: 'professional-services', label: 'Professional services' },
  { id: 'other', label: 'Other' },
] as const;
export type BrandCategoryId = (typeof BRAND_CATEGORIES)[number]['id'];
export const BRAND_CATEGORY_IDS = BRAND_CATEGORIES.map((c) => c.id) as [BrandCategoryId, ...BrandCategoryId[]];

/** Categories that count as "gambling and gaming money" for replacement analysis. */
export const GAMBLING_CATEGORIES: readonly BrandCategoryId[] = ['betting', 'real-money-gaming'];

export const RISK_KINDS = [
  { id: 'betting', label: 'Betting brand' },
  { id: 'real-money-gaming', label: 'Real-money gaming brand' },
  { id: 'surrogate-betting', label: 'Surrogate betting brand' },
  { id: 'substitute-name', label: 'Substitute brand name' },
] as const;
export type RiskKindId = (typeof RISK_KINDS)[number]['id'];
export const RISK_KIND_IDS = RISK_KINDS.map((r) => r.id) as [RiskKindId, ...RiskKindId[]];

/** Restrictions that risk flags point at. Keep `basis` factual and sourced. */
export const RESTRICTIONS = [
  {
    id: 'in-proga-2025',
    jurisdiction: 'IN',
    label: 'India: Online Gaming Act 2025',
    basis:
      'The Promotion and Regulation of Online Gaming Act, 2025 (Act 32 of 2025; assent 22 Aug 2025; in force 1 May 2026) prohibits offering and advertising online money games.',
    url: 'https://www.meity.gov.in/static/uploads/2025/10/8a7f103cefc68ed8aaa2ebc9a2ed7c13.pdf',
  },
  {
    id: 'in-betting-ads',
    jurisdiction: 'IN',
    label: 'India: betting & surrogate ads',
    basis:
      'Ministry of Information and Broadcasting advisories (2022–2024) and a CCPA advisory (6 Mar 2024) direct media, platforms and influencers not to carry direct or surrogate advertising of offshore betting and gambling platforms.',
    url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1864846',
  },
  {
    id: 'uk-pl-front-of-shirt',
    jurisdiction: 'UK',
    label: 'Premier League: no gambling on shirt fronts from 2026/27',
    basis:
      'Premier League clubs agreed in April 2023 to withdraw gambling sponsorship from the front of matchday shirts from the 2026/27 season; sleeves and perimeter boards remain permitted.',
    url: 'https://www.premierleague.com/en/news/3147426',
  },
  {
    id: 'uk-gambling-act',
    jurisdiction: 'UK',
    label: 'GB: Gambling Commission licence required',
    basis:
      'Gambling operators may only advertise to consumers in Great Britain if they hold a Gambling Commission licence (Gambling Act 2005); advertising is further governed by the CAP and BCAP codes.',
    url: 'https://www.gamblingcommission.gov.uk/',
  },
] as const;
export type RestrictionId = (typeof RESTRICTIONS)[number]['id'];
export const RESTRICTION_IDS = RESTRICTIONS.map((r) => r.id) as [RestrictionId, ...RestrictionId[]];

export const CONFIDENCE_TAGS = [
  { id: 'filed', label: 'Filed', long: 'Filed with a regulator or stock exchange' },
  { id: 'disclosed', label: 'Disclosed by a party', long: 'Announced or confirmed by a party to the deal' },
  { id: 'reported', label: 'Reported by a named outlet', long: 'Reported by a named news outlet, not confirmed by a party' },
  { id: 'estimate', label: 'Third-party estimate', long: 'Terms estimated by a third party (agency, analyst, valuation firm)' },
  { id: 'sponsored', label: 'Sponsored content', long: 'Only sponsored / paid content supports this record' },
  { id: 'intent', label: 'Stated intent', long: 'A stated plan or intention, not a concluded deal' },
  { id: 'disputed', label: 'Disputed', long: 'Sources conflict on figures or on whether the deal exists' },
  { id: 'listed', label: 'Sponsor listed, no terms', long: 'The sponsor appears on an official partner list; no terms published' },
] as const;
export type ConfidenceId = (typeof CONFIDENCE_TAGS)[number]['id'];

export const SOURCE_KINDS = [
  { id: 'filing', label: 'Regulatory / exchange filing' },
  { id: 'party', label: 'Party release or statement' },
  { id: 'outlet', label: 'News report' },
  { id: 'estimate', label: 'Third-party estimate' },
  { id: 'sponsored', label: 'Sponsored content' },
  { id: 'listing', label: 'Official sponsor list' },
] as const;
export type SourceKindId = (typeof SOURCE_KINDS)[number]['id'];
export const SOURCE_KIND_IDS = SOURCE_KINDS.map((s) => s.id) as [SourceKindId, ...SourceKindId[]];

export function label<T extends { id: string; label: string }>(list: readonly T[], id: string): string {
  return list.find((x) => x.id === id)?.label ?? id;
}
