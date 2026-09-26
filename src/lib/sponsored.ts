/**
 * Deterministic sponsored-content detection. Indian business and trade media
 * run paid "brand" sections on the same domains as their journalism; figures
 * that trace back only to those pages must never be presented as reporting.
 */

const URL_MARKERS = [
  /\/brand-?stories?\//i,
  /\/brand-?connect\//i,
  /\/brand-?post\//i,
  /\/brand-?hub\//i,
  /\/brand-?solutions?\//i,
  /\/brandwire\//i,
  /\/brand-?desk\//i,
  /\/brand-?studio\//i,
  /\/partner-?content\//i,
  /\/partnered\//i,
  /\/sponsored(-content)?\//i,
  /\/spotlight\//i,
  /\/impact-?feature\//i,
  /\/advertorials?\//i,
  /\/promotions?\//i,
  /\/press-?release\/?(?:[a-z0-9-]*\/)?(?:pr-?newswire|business-?wire)/i,
  /[?&]utm_campaign=sponsored/i,
];

const HEADLINE_MARKERS = [
  /\bsponsored\b/i,
  /\bpaid (post|content|feature)\b/i,
  /\bbrand (spotlight|story|post|connect)\b/i,
  /\bin association with\b/i,
  /\bpartnered content\b/i,
  /\badvertorial\b/i,
  /\bimpact feature\b/i,
  /\bmedia ?wire\b/i,
];

export function isSponsoredUrl(url: string): boolean {
  return URL_MARKERS.some((re) => re.test(url));
}

export function isSponsoredHeadline(headline: string): boolean {
  return HEADLINE_MARKERS.some((re) => re.test(headline));
}

export function looksSponsored(item: { url: string; headline: string; summary?: string }): boolean {
  return isSponsoredUrl(item.url) || isSponsoredHeadline(item.headline) || (!!item.summary && isSponsoredHeadline(item.summary.slice(0, 200)));
}
