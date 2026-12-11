import { XMLParser } from 'fast-xml-parser';
import { stripHtml, collapseWhitespace } from '../text.js';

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
  isArray: (name) => ['item', 'entry', 'link', 'category', 'media:content', 'media:thumbnail', 'enclosure'].includes(name),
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

function imageFrom(item) {
  const media = asArray(item['media:content']).concat(asArray(item['media:thumbnail']));
  const m = media.find((x) => x && x['@_url']);
  if (m) return m['@_url'];
  const enc = asArray(item.enclosure).find((e) => e && String(e['@_type'] || '').startsWith('image'));
  return enc ? enc['@_url'] : null;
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
        image: imageFrom(it),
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
        image: imageFrom(e),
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
