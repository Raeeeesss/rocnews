import { XMLParser } from 'fast-xml-parser';
import { stripHtml, collapseWhitespace } from '../text.js';
import { cleanImageUrl, firstImageInHtml } from './images.js';

/**
 * Parses RSS 2.0, RSS 1.0 (RDF) and Atom into a uniform item list.
 * Returns plain-text fields only.
 *
 * @returns {{title:string, items:Array<{guid:string,url:string,title:string,summary:string,author:string|null,publishedAt:Date|null,categories:string[],image:string|null}>}}
 */
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  cdataPropName: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: true,
  // Guard against entity-expansion attacks in hostile feeds.
  maxEntityCount: 1000,
  isArray: (name) => ['item', 'entry', 'link', 'category', 'media:content', 'media:thumbnail', 'media:group', 'enclosure'].includes(name),
});

const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

function text(v) {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') return text(v['#text'] ?? v['@_href'] ?? '');
  return '';
}

export function parseDate(value) {
  if (!value) return null;
  const s = String(value).trim();
  let d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    // Common non-RFC formats, e.g. "Wed, 10 Dec 2026 18:22:05 +0530 IST"
    d = new Date(s.replace(/\s+[A-Z]{2,5}$/, ''));
  }
  return Number.isNaN(d.getTime()) ? null : d;
}

function atomLink(links) {
  const arr = asArray(links);
  const alt = arr.find((l) => typeof l === 'object' && (l['@_rel'] === 'alternate' || !l['@_rel']) && l['@_href']);
  if (alt) return alt['@_href'];
  const first = arr.find((l) => typeof l === 'object' && l['@_href']);
  if (first) return first['@_href'];
  return text(arr[0]);
}

/**
 * The publisher's picture for an item: the largest media:content image
 * (also inside media:group), then media:thumbnail, an image enclosure,
 * itunes:image, an Atom enclosure link, and finally the first real <img>
 * in the item's HTML. Returns a clean https URL or null.
 */
function imageFrom(item, itemUrl) {
  const groups = asArray(item['media:group']);
  const contents = asArray(item['media:content']).concat(groups.flatMap((g) => asArray(g?.['media:content'])));
  const images = contents
    .filter((m) => m && m['@_url'] && (!m['@_medium'] || m['@_medium'] === 'image') && (!m['@_type'] || String(m['@_type']).startsWith('image')))
    .sort((a, b) => Number(b['@_width'] || 0) - Number(a['@_width'] || 0));
  const thumbs = asArray(item['media:thumbnail']).concat(groups.flatMap((g) => asArray(g?.['media:thumbnail'])));
  const enclosures = asArray(item.enclosure).filter((e) => e && String(e['@_type'] || '').startsWith('image'));
  const atomEnclosures = asArray(item.link).filter((l) => l && typeof l === 'object' && l['@_rel'] === 'enclosure' && String(l['@_type'] || '').startsWith('image'));
  const candidates = [
    ...images.map((m) => m['@_url']),
    ...thumbs.map((t) => t?.['@_url']),
    ...enclosures.map((e) => e['@_url']),
    item['itunes:image']?.['@_href'],
    ...atomEnclosures.map((l) => l['@_href']),
  ];
  for (const c of candidates) {
    const url = cleanImageUrl(c, itemUrl);
    if (url) return url;
  }
  return firstImageInHtml(text(item['content:encoded']) || text(item.content) || text(item.description) || text(item.summary), itemUrl);
}

export function parseFeed(xml) {
  if (!xml || typeof xml !== 'string') throw new Error('Empty feed body');
  const trimmed = xml.trimStart();
  if (!trimmed.startsWith('<')) throw new Error('Feed is not XML');
  const doc = parser.parse(trimmed);

  // RSS 2.0
  if (doc.rss?.channel) {
    const ch = Array.isArray(doc.rss.channel) ? doc.rss.channel[0] : doc.rss.channel;
    return {
      title: stripHtml(text(ch.title)),
      items: asArray(ch.item).map((it) => ({
        guid: text(it.guid) || text(it.link),
        url: text(it.link) || (text(it.guid).startsWith('http') ? text(it.guid) : ''),
        title: stripHtml(text(it.title)),
        summary: stripHtml(text(it.description) || text(it['content:encoded'])),
        author: collapseWhitespace(stripHtml(text(it['dc:creator']) || text(it.author))) || null,
        publishedAt: parseDate(text(it.pubDate) || text(it['dc:date'])),
        categories: asArray(it.category).map((c) => stripHtml(text(c))).filter(Boolean),
        image: imageFrom(it, text(it.link)),
      })),
    };
  }

  // Atom
  if (doc.feed) {
    return {
      title: stripHtml(text(doc.feed.title)),
      items: asArray(doc.feed.entry).map((e) => ({
        guid: text(e.id) || atomLink(e.link),
        url: atomLink(e.link),
        title: stripHtml(text(e.title)),
        summary: stripHtml(text(e.summary) || text(e.content)),
        author: collapseWhitespace(stripHtml(asArray(e.author).map((a) => text(a?.name ?? a)).filter(Boolean).slice(0, 6).join(', '))) || null,
        publishedAt: parseDate(text(e.published) || text(e.updated)),
        categories: asArray(e.category).map((c) => (typeof c === 'object' ? c['@_term'] || c['@_label'] : c)).filter(Boolean),
        image: imageFrom(e, atomLink(e.link)),
      })),
    };
  }

  // RSS 1.0 / RDF
  const rdf = doc['rdf:RDF'];
  if (rdf) {
    return {
      title: stripHtml(text(rdf.channel?.title)),
      items: asArray(rdf.item).map((it) => ({
        guid: text(it['@_rdf:about']) || text(it.link),
        url: text(it.link),
        title: stripHtml(text(it.title)),
        summary: stripHtml(text(it.description)),
        author: collapseWhitespace(stripHtml(text(it['dc:creator']))) || null,
        publishedAt: parseDate(text(it['dc:date'])),
        categories: asArray(it['dc:subject']).map((c) => stripHtml(text(c))).filter(Boolean),
        image: null,
      })),
    };
  }

  throw new Error('Unrecognised feed format');
}
