import { z } from 'zod';
import {
  BRAND_CATEGORY_IDS,
  COMPETITION_IDS,
  DEAL_TYPE_IDS,
  GENDERS,
  PROPERTY_COUNTRIES,
  RESTRICTION_IDS,
  RISK_KIND_IDS,
  SOURCE_KIND_IDS,
  SPORT_IDS,
} from './taxonomy.ts';

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lower-case kebab-case id');
export const isoDate = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'YYYY-MM-DD');
/** YYYY, YYYY-MM or YYYY-MM-DD */
export const partialDate = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, 'YYYY, YYYY-MM or YYYY-MM-DD');
/** Split-year season, e.g. 2026/27 */
export const splitSeason = z.string().regex(/^\d{4}\/\d{2}$/, 'split season like 2026/27');
/** A season as written on rosters: 2026/27 (split) or 2026 (calendar). */
export const season = z.string().regex(/^\d{4}(\/\d{2})?$/, 'season like 2026/27 or 2026');
const iso2 = z.string().regex(/^[A-Z]{2}$/, 'two-letter country code');

export const CURRENCIES = ['INR', 'GBP', 'USD', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

// ---------------------------------------------------------------------------
// Registries

export const RiskFlag = z.strictObject({
  kind: z.enum(RISK_KIND_IDS),
  restrictions: z.array(z.enum(RESTRICTION_IDS)).min(1),
  note: z.string().min(1),
  /** For substitute / surrogate names: the gambling brand this name stands in for. */
  linkedBrand: z.string().optional(),
  sourceUrl: z.url().optional(),
});
export type RiskFlag = z.infer<typeof RiskFlag>;

export const ORG_KINDS = [
  'brand',
  'company',
  'governing-body',
  'league-operator',
  'club',
  'franchise-group',
  'investor',
  'broadcaster',
  'government',
  'agency',
] as const;

export const Org = z.strictObject({
  id: slug,
  name: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  kind: z.enum(ORG_KINDS),
  /** Headquarters country (two-letter code, UK for the United Kingdom). */
  country: iso2,
  parent: slug.optional(),
  category: z.enum(BRAND_CATEGORY_IDS),
  risk: z.array(RiskFlag).default([]),
  website: z.url().optional(),
  notes: z.string().optional(),
});
export type Org = z.infer<typeof Org>;

export const PROPERTY_KINDS = ['team', 'national-team', 'competition', 'event', 'venue', 'governing-body'] as const;

export const Property = z.strictObject({
  id: slug,
  name: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  formerNames: z
    .array(z.strictObject({ name: z.string(), until: partialDate }))
    .default([]),
  kind: z.enum(PROPERTY_KINDS),
  country: z.enum(PROPERTY_COUNTRIES),
  sport: z.enum(SPORT_IDS),
  /** Competition the property currently plays in (or is). */
  competition: z.enum(COMPETITION_IDS),
  gender: z.enum(GENDERS),
  owners: z.array(slug).default([]),
  /** e.g. a club's women's team points at the club. */
  parentProperty: slug.optional(),
  website: z.url().optional(),
});
export type Property = z.infer<typeof Property>;

// ---------------------------------------------------------------------------
// Deals

export const Source = z.strictObject({
  id: z.string().regex(/^s\d+$/, 's1, s2, …'),
  url: z.url(),
  outlet: z.string().min(1),
  headline: z.string().min(1),
  /** Publication date of the source. */
  date: isoDate,
  kind: z.enum(SOURCE_KIND_IDS),
  /** What the source says about the deal. */
  claim: z.enum(['confirms', 'intent', 'denies']).default('confirms'),
  paywalled: z.boolean().default(false),
  accessed: isoDate,
});
export type Source = z.infer<typeof Source>;

export const Figure = z.strictObject({
  id: z.string().regex(/^f\d+$/, 'f1, f2, …'),
  /** Exactly as published, e.g. "₹2,129 crore". */
  stated: z.string().min(1),
  /** Whole currency units (₹2,129 crore → 21290000000). */
  amount: z.number().positive(),
  currency: z.enum(CURRENCIES),
  basis: z.enum(['total', 'per-year', 'per-season', 'per-match']),
  /** Length of term the figure covers, when a total. */
  termYears: z.number().positive().optional(),
  /** Number of matches, when per-match. */
  matches: z.number().int().positive().optional(),
  /**
   * What part of the deal this figure prices, when a deal is priced in parts
   * (e.g. "home match", "away match", "bilateral", "ICC events"). Figures are
   * only compared with figures for the same component.
   */
  component: z.string().min(1).optional(),
  form: z.enum(['cash', 'in-kind', 'mixed', 'unspecified']).default('unspecified'),
  /** Who produced the number (not who repeated it). */
  producedBy: z.enum(['filing', 'party', 'outlet', 'estimate', 'sponsored']),
  producer: z.string().min(1),
  sourceIds: z.array(z.string()).min(1),
  note: z.string().optional(),
});
export type Figure = z.infer<typeof Figure>;

export const Expiry = z.discriminatedUnion('precision', [
  z.strictObject({ precision: z.literal('day'), value: isoDate, note: z.string().optional() }),
  z.strictObject({ precision: z.literal('month'), value: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), note: z.string().optional() }),
  z.strictObject({ precision: z.literal('year'), value: z.string().regex(/^\d{4}$/), note: z.string().optional() }),
  z.strictObject({ precision: z.literal('season'), value: splitSeason, note: z.string().optional() }),
  z.strictObject({ precision: z.literal('undisclosed'), note: z.string().optional() }),
]);
export type Expiry = z.infer<typeof Expiry>;

export const ChangelogEntry = z.strictObject({
  date: isoDate,
  type: z.enum(['created', 'update', 'correction', 'source-added', 'verified', 'roster']),
  field: z.string().optional(),
  from: z.unknown().optional(),
  to: z.unknown().optional(),
  note: z.string().min(1),
});
export type ChangelogEntry = z.infer<typeof ChangelogEntry>;

export const DEAL_STATUSES = ['active', 'intent', 'proposed', 'expired', 'terminated'] as const;

export const Deal = z.strictObject({
  id: slug,
  title: z.string().min(1),
  status: z.enum(DEAL_STATUSES),
  watchlist: z.boolean().default(false),
  /** `news` = found via an announcement in the backfill window; `roster` = recorded to complete a roster. */
  origin: z.enum(['news', 'roster']),
  counterparty: slug,
  properties: z.array(slug).min(1),
  seller: slug,
  country: z.enum(PROPERTY_COUNTRIES),
  sport: z.enum(SPORT_IDS),
  competition: z.enum(COMPETITION_IDS),
  gender: z.enum(GENDERS),
  dealType: z.enum(DEAL_TYPE_IDS),
  categoryOverride: z.enum(BRAND_CATEGORY_IDS).optional(),
  announced: isoDate.nullable(),
  termStart: z.union([partialDate, splitSeason]).nullable(),
  expiry: Expiry,
  endedOn: isoDate.optional(),
  figures: z.array(Figure).default([]),
  sources: z.array(Source).min(1),
  rosterSeasons: z.array(season).default([]),
  replaces: z.array(slug).default([]),
  lastVerified: isoDate,
  notes: z.string().default(''),
  changelog: z.array(ChangelogEntry).min(1),
});
export type Deal = z.infer<typeof Deal>;
export type DealInput = z.input<typeof Deal>;

export const FxRate = z.strictObject({
  /** Units of `quote` per 1 unit of `base`. */
  base: z.enum(CURRENCIES),
  quote: z.enum(CURRENCIES),
  rate: z.number().positive(),
  date: isoDate,
  reference: z.string().min(1),
  derived: z.boolean().default(false),
});
export type FxRate = z.infer<typeof FxRate>;

export const FxTable = z.strictObject({
  asOf: isoDate,
  reference: z.string(),
  url: z.url(),
  rates: z.array(FxRate).min(1),
});
export type FxTable = z.infer<typeof FxTable>;
