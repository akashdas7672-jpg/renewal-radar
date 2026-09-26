import { XMLParser } from 'fast-xml-parser';

export interface FeedItem {
  title: string;
  url: string;
  date: string | null;
  /** Title + summary/content as plain text. Held in memory for filtering/extraction only — never stored. */
  text: string;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text', cdataPropName: '#cdata' });

function str(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return str(v[0]);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return str(o['#cdata'] ?? o['#text'] ?? o['@_href'] ?? '');
  }
  return '';
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|nav|footer|header|aside)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p>|<\/h\d>|<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8377;/g, '₹')
    .replace(/&pound;/g, '£')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

export function toIsoDate(raw: string): string | null {
  if (!raw) return null;
  const t = Date.parse(raw);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString().slice(0, 10);
}

/** Parse RSS 2.0 or Atom into items. */
export function parseFeed(xml: string): FeedItem[] {
  const doc = parser.parse(xml) as Record<string, any>;
  const rssItems = doc?.rss?.channel?.item;
  const atomEntries = doc?.feed?.entry;
  const raw: any[] = rssItems ? [].concat(rssItems) : atomEntries ? [].concat(atomEntries) : [];
  return raw
    .map((it) => {
      const links = [].concat(it.link ?? []);
      const alt = links.find((l: any) => typeof l === 'object' && (l['@_rel'] ?? 'alternate') === 'alternate') ?? links[0];
      const title = htmlToText(str(it.title));
      const summary = htmlToText(str(it.description ?? it.summary ?? ''));
      const content = htmlToText(str(it['content:encoded'] ?? it.content ?? ''));
      return {
        title,
        url: str(alt).trim(),
        date: toIsoDate(str(it.pubDate ?? it.published ?? it.updated ?? it['dc:date'])),
        text: [title, summary, content].filter(Boolean).join('\n'),
      };
    })
    .filter((i) => i.title && /^https?:\/\//.test(i.url));
}
