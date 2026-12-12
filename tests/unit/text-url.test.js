import { describe, expect, it } from 'vitest';
import { decodeEntities, firstSentences, normalizeTitle, properNouns, slugify, stripHtml, titleTokens, truncate } from '@/lib/text.js';
import { canonicalizeUrl, hostOf, isSafeHttpUrl } from '@/lib/url.js';

describe('text', () => {
  it('decodes named and numeric entities, drops invalid code points', () => {
    expect(decodeEntities('Tom &amp; Jerry &#8212; &#x20B9;5 &rupee; &bogus;')).toBe('Tom & Jerry — ₹5 ₹ &bogus;');
    expect(decodeEntities('&#0;&#x110000;')).toBe('');
  });

  it('strips markup, scripts and entity-encoded markup to plain text', () => {
    const html = '<p>Hello <b>world</b></p><script>alert(1)</script>&lt;img src=x onerror=alert(1)&gt; <![CDATA[ok]]>';
    const out = stripHtml(html);
    expect(out).toBe('Hello world ok');
    expect(out).not.toMatch(/[<>]/);
  });

  it('truncates on a word boundary with an ellipsis', () => {
    expect(truncate('short', 10)).toBe('short');
    const t = truncate('The quick brown fox jumps over the lazy dog', 20);
    expect(t.length).toBeLessThanOrEqual(20);
    expect(t.endsWith('…')).toBe(true);
    expect(t).toBe('The quick brown fox…');
  });

  it('returns the first sentences', () => {
    expect(firstSentences('One. Two! Three? Four.', 2)).toBe('One. Two!');
    expect(firstSentences('Up to 44% faster than SGLang on Kimi K2.7 Code. Now, we are open-sourcing it. More.', 2)).toBe(
      'Up to 44% faster than SGLang on Kimi K2.7 Code. Now, we are open-sourcing it.',
    );
    expect(firstSentences('Wait... what? Yes', 3)).toBe('Wait... what? Yes');
  });

  it('slugifies with diacritics and apostrophes removed', () => {
    expect(slugify('Café’s “Best” Ideas — 2026!')).toBe('cafes-best-ideas-2026');
    expect(slugify('')).toBe('item');
    expect(slugify('a'.repeat(50) + ' ' + 'b'.repeat(50), 60).length).toBeLessThanOrEqual(60);
  });

  it('normalises titles and extracts tokens / proper nouns', () => {
    expect(normalizeTitle('  Nvidia’s <b>Q3</b> Results: Beat! ')).toBe('nvidias q3 results beat');
    expect(titleTokens('The latest news: Nvidia reports record revenue')).toEqual(['nvidia', 'record', 'revenue']);
    expect([...properNouns('Japan quake: Tokyo and Osaka shaken')]).toEqual(['tokyo', 'osaka']);
  });
});

describe('url', () => {
  it('only accepts http(s) URLs', () => {
    expect(isSafeHttpUrl('https://example.com/a')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://x.y', 'not a url', '', null]) {
      expect(isSafeHttpUrl(bad)).toBe(false);
    }
  });

  it('canonicalises for dedupe: host, tracking params, order, fragments, amp, trailing slash', () => {
    const a = canonicalizeUrl('http://WWW.Example.com/news/story/?utm_source=x&b=2&a=1&fbclid=z#top');
    const b = canonicalizeUrl('https://example.com/news/story?a=1&b=2');
    expect(a).toBe('https://example.com/news/story?a=1&b=2');
    expect(a).toBe(b);
    expect(canonicalizeUrl('https://amp.example.com/x/amp/')).toBe('https://example.com/x');
    expect(canonicalizeUrl('https://example.com/')).toBe('https://example.com');
    expect(canonicalizeUrl('javascript:alert(1)')).toBeNull();
  });

  it('extracts hosts', () => {
    expect(hostOf('https://www.bbc.co.uk/news')).toBe('bbc.co.uk');
    expect(hostOf('nope')).toBe('');
  });
});
