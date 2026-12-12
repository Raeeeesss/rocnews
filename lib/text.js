/**
 * Text utilities. All external content is reduced to PLAIN TEXT here; RocNews
 * never renders HTML from sources (React escapes text nodes), which removes
 * a whole class of XSS risk.
 */

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™',
  eacute: 'é', egrave: 'è', aacute: 'á', agrave: 'à', oacute: 'ó', uacute: 'ú', iacute: 'í', ntilde: 'ñ',
  ouml: 'ö', uuml: 'ü', auml: 'ä', ccedil: 'ç', pound: '£', euro: '€', rupee: '₹', deg: '°', times: '×',
};

export function decodeEntities(input) {
  if (!input) return '';
  return String(input).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff) return '';
      try {
        return String.fromCodePoint(n);
      } catch {
        return '';
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Remove tags (and script/style contents), decode entities, collapse whitespace. */
export function stripHtml(input) {
  if (!input) return '';
  let s = String(input);
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = s.replace(/<(script|style|noscript|iframe|svg)[\s\S]*?<\/\1>/gi, ' ');
  s = s.replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|div|li|h\d)>/gi, ' ');
  s = s.replace(/<[^>]*>/g, ' ');
  // Second pass: entity-encoded markup inside feeds (e.g. &lt;p&gt;).
  s = decodeEntities(s);
  s = s.replace(/<[^>]*>/g, ' ');
  return collapseWhitespace(s);
}

export function collapseWhitespace(s) {
  return String(s || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
}

/** Truncate on a word boundary, appending an ellipsis when shortened. */
export function truncate(s, max) {
  const text = collapseWhitespace(s);
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  // If the next character is whitespace the cut already ends on a word boundary.
  const onBoundary = /\s/.test(text[max - 1]);
  const lastSpace = cut.lastIndexOf(' ');
  return (onBoundary || lastSpace <= max * 0.6 ? cut : cut.slice(0, lastSpace)).replace(/[\s,;:.–—-]+$/, '') + '…';
}

/** First n sentences, capped at max chars. */
export function firstSentences(s, n = 2, max = 320) {
  const text = collapseWhitespace(s);
  if (!text) return '';
  // A stop only ends a sentence before a space or the end: "K2.7", "v1.5" and "$2.5bn" stay whole.
  const parts = text.match(/(?:[^.!?]|[.!?](?=\S))+(?:[.!?]+(?=\s|$)|$)/g) || [text];
  return truncate(parts.slice(0, n).join(' ').trim(), max);
}

export function slugify(s, maxLen = 80) {
  const base = collapseWhitespace(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length <= maxLen) return base || 'item';
  return base.slice(0, maxLen).replace(/-[^-]*$/, '') || base.slice(0, maxLen);
}

export const STOPWORDS = new Set(
  ('a an and are as at be been but by for from has have he her his how i in into is it its new of on or our ' +
    'over says said she so than that the their them they this to up us was we were what when where which who ' +
    'why will with you your after amid about against all also after more most not no just can could would ' +
    'should may might first last year years day days week today live latest update updates news report reports ' +
    'video watch read here vs via why how out off one two three get gets got make makes made')
    .split(/\s+/)
);

function stem(token) {
  if (token.length <= 4) return token;
  return token.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '');
}

/** Normalised title used for clustering and trigram search. */
export function normalizeTitle(title) {
  return collapseWhitespace(stripHtml(title))
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9₹$€£% ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Significant tokens for similarity: lowercased, stopwords removed, light stemming. */
export function titleTokens(title) {
  const tokens = normalizeTitle(title)
    .split(' ')
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
  return [...new Set(tokens)];
}

/** Capitalised words in the original title, a cheap proper-noun signal. */
export function properNouns(title) {
  const words = collapseWhitespace(title).split(/\s+/).slice(1); // skip sentence-initial word
  return new Set(
    words
      .map((w) => w.replace(/[^A-Za-z0-9]/g, ''))
      .filter((w) => w.length > 1 && /^[A-Z]/.test(w))
      .map((w) => stem(w.toLowerCase()))
  );
}

export function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
