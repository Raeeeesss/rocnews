import { politeFetch } from './fetcher.js';
import { collapseWhitespace, decodeEntities } from '../text.js';

/**
 * Readable text of an article page, for the AI that writes RocNews's own
 * explainer of a story. The text is passed to the model as source material and
 * then dropped: it is never stored or shown to readers. Pages are fetched only
 * where the publisher's robots.txt allows RocNewsBot (politeFetch checks).
 */

const DROP = /<(script|style|noscript|svg|nav|header|footer|aside|form|figure|figcaption|iframe|button|select|template)\b[\s\S]*?<\/\1>/gi;
const BLOCK = /<(p|li|h2|h3|h4|blockquote|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;

/** The part of the page most likely to be the article: <article>, else <main>, else the body. */
function articleRegion(html) {
  const pick = (tag) => {
    const parts = [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => m[1]);
    return parts.sort((a, b) => b.length - a.length)[0];
  };
  return pick('article') || pick('main') || html;
}

function clean(fragment) {
  return collapseWhitespace(decodeEntities(fragment.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')));
}

/**
 * @param {string} html
 * @param {number} [maxChars]
 * @returns {string} paragraphs separated by blank lines, at most maxChars
 */
export function extractArticleText(html, maxChars = 9000) {
  if (!html) return '';
  const region = articleRegion(String(html).replace(/<!--[\s\S]*?-->/g, '').replace(DROP, ' '));
  const out = [];
  let size = 0;
  const seen = new Set();
  for (const m of region.matchAll(BLOCK)) {
    const text = clean(m[2]);
    // Skip menus, bylines, share buttons and cookie notes: real paragraphs have a few words.
    if (text.length < 40 || text.split(' ').length < 7 || seen.has(text)) continue;
    if (/^(advertisement|read more|related|subscribe|sign up|share this|follow us)/i.test(text)) continue;
    seen.add(text);
    out.push(text);
    size += text.length + 2;
    if (size >= maxChars) break;
  }
  return out.join('\n\n').slice(0, maxChars);
}

/** Fetch and extract one article. Returns '' when the page is blocked, missing or not HTML. */
export async function fetchArticleText(url, { fetchImpl, maxChars = 9000 } = {}) {
  try {
    const res = await politeFetch(url, {
      fetchImpl,
      retries: 1,
      timeoutMs: 12000,
      maxBytes: 3_000_000,
      truncate: true,
      headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
    });
    return extractArticleText(res.body || '', maxChars);
  } catch {
    return '';
  }
}
