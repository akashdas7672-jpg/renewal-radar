/**
 * Where the weekly collection looks. Probed 2026-09-26 with the collector's own
 * User-Agent: sources whose feed or robots.txt refused us (HTTP 403) or that
 * publish no feed are `manual` — the collector prints them as a checklist and
 * never tries to get round a block.
 *
 * `articleFetch` stays false until someone has read that site's terms and
 * confirmed automated fetching of article pages is allowed. Until then only
 * the feed item (title + summary, published for syndication) is read, and
 * even that text is held in memory for extraction and never stored.
 */
export interface SourceConfig {
  id: string;
  name: string;
  country: 'IN' | 'UK';
  homepage: string;
  feeds: string[];
  /** Why there is no automated feed, when there isn't one. */
  manualReason?: string;
  paywalled: boolean;
  articleFetch: boolean;
  termsReviewed: boolean;
}

export const USER_AGENT = 'RenewalRadarBot/0.1 (+https://github.com/renewal-radar; weekly headline check; honours robots.txt)';
export const UA_TOKEN = 'renewalradarbot';

export const SOURCES: SourceConfig[] = [
  // India — trade and sports media
  { id: 'afaqs', name: 'afaqs!', country: 'IN', homepage: 'https://www.afaqs.com/', feeds: ['https://www.afaqs.com/rss'], paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'insidesport', name: 'InsideSport', country: 'IN', homepage: 'https://www.insidesport.in/', feeds: ['https://www.insidesport.in/feed/'], paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'sportsmint', name: 'SportsMint Media', country: 'IN', homepage: 'https://sportsmintmedia.com/', feeds: ['https://sportsmintmedia.com/feed/'], paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'khelnow', name: 'Khel Now', country: 'IN', homepage: 'https://khelnow.com/', feeds: ['https://khelnow.com/feed/'], paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'exchange4media', name: 'exchange4media', country: 'IN', homepage: 'https://www.exchange4media.com/sports-news.html', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'bestmediainfo', name: 'BestMediaInfo', country: 'IN', homepage: 'https://bestmediainfo.com/', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'storyboard18', name: 'Storyboard18', country: 'IN', homepage: 'https://www.storyboard18.com/brand-marketing/', feeds: [], manualReason: 'no public RSS feed found', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'sportsmint-sponsors-watch', name: 'SportsMint “Sponsors Watch”', country: 'IN', homepage: 'https://sportsmintmedia.com/?s=sponsors+watch', feeds: [], manualReason: 'roster pages; check each season', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'espncricinfo', name: 'ESPNcricinfo', country: 'IN', homepage: 'https://www.espncricinfo.com/', feeds: [], manualReason: 'robots.txt returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'cricbuzz', name: 'Cricbuzz', country: 'IN', homepage: 'https://www.cricbuzz.com/cricket-news', feeds: [], manualReason: 'no public RSS feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'thebridge', name: 'The Bridge', country: 'IN', homepage: 'https://thebridge.in/', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  // India — official
  { id: 'bcci', name: 'BCCI media releases', country: 'IN', homepage: 'https://www.bcci.tv/media-releases', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'iplt20', name: 'IPL news', country: 'IN', homepage: 'https://www.iplt20.com/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'wplt20', name: 'WPL news', country: 'IN', homepage: 'https://www.wplt20.com/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'aiff', name: 'AIFF news', country: 'IN', homepage: 'https://www.the-aiff.com/', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'isl', name: 'ISL news', country: 'IN', homepage: 'https://www.indiansuperleague.com/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'bse-announcements', name: 'BSE corporate announcements (listed sponsors)', country: 'IN', homepage: 'https://www.bseindia.com/corporates/ann.html', feeds: [], manualReason: 'search by company when a listed sponsor is involved', paywalled: false, articleFetch: false, termsReviewed: false },
  // UK
  { id: 'cityam-sport', name: 'City AM (sport)', country: 'UK', homepage: 'https://www.cityam.com/sport/', feeds: ['https://www.cityam.com/sport/feed/'], paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'sportspro', name: 'SportsPro', country: 'UK', homepage: 'https://www.sportspro.com/news/', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'sportbusiness', name: 'SportBusiness', country: 'UK', homepage: 'https://www.sportbusiness.com/news/', feeds: [], manualReason: 'paywalled; feed returns 403', paywalled: true, articleFetch: false, termsReviewed: false },
  { id: 'stadiumbusiness', name: 'The Stadium Business', country: 'UK', homepage: 'https://www.thestadiumbusiness.com/', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'insidersport', name: 'Insider Sport', country: 'UK', homepage: 'https://insidersport.com/', feeds: [], manualReason: 'robots.txt returns 403 to automated clients', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'thecricketer', name: 'The Cricketer', country: 'UK', homepage: 'https://www.thecricketer.com/', feeds: [], manualReason: 'feed returns 403 to automated clients', paywalled: true, articleFetch: false, termsReviewed: false },
  { id: 'premierleague', name: 'Premier League news', country: 'UK', homepage: 'https://www.premierleague.com/en/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'efl', name: 'EFL news', country: 'UK', homepage: 'https://www.efl.com/news/', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'wsl', name: 'WSL Football news', country: 'UK', homepage: 'https://womensleagues.co.uk/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'ecb', name: 'ECB news', country: 'UK', homepage: 'https://www.ecb.co.uk/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
  { id: 'spfl', name: 'SPFL news', country: 'UK', homepage: 'https://spfl.co.uk/news', feeds: [], manualReason: 'official site, no feed', paywalled: false, articleFetch: false, termsReviewed: false },
];

export function sourceForUrl(url: string): SourceConfig | undefined {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
  return SOURCES.find((s) => new URL(s.homepage).hostname.replace(/^www\./, '') === host);
}
