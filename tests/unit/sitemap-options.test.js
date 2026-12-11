import { describe, expect, it } from 'vitest';
import { pageMeta, parseSitemap } from '@/lib/ingestion/adapters.js';
import { parseKeywords, MAX_ALERT_KEYWORDS } from '@/lib/personalization/options.js';

describe('sitemap adapter helpers', () => {
  it('parses <urlset> entries with optional lastmod', () => {
    const xml = `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>https://example.com/news/a</loc><lastmod>2026-12-10T10:00:00Z</lastmod></url>
      <url><loc>https://example.com/news</loc></url></urlset>`;
    const out = parseSitemap(xml);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ loc: 'https://example.com/news/a', lastmod: new Date('2026-12-10T10:00:00Z') });
    expect(out[1].lastmod).toBeNull();
    expect(parseSitemap('<sitemapindex><sitemap><loc>https://x/s.xml</loc></sitemap></sitemapindex>')).toEqual([]);
  });

  it('reads title, description and publication date from page metadata', () => {
    const html = `<head><title>Fallback</title>
      <meta property="og:title" content="Claude for Startups: free credits &amp; support"/>
      <meta property="og:description" content="Apply by 31 Jan."/>
      <meta property="article:published_time" content="2026-10-14T00:00:00.000Z"/>
      <meta property="article:modified_time" content="2026-12-11T00:00:00.000Z"/></head>`;
    expect(pageMeta(html)).toEqual({
      title: 'Claude for Startups: free credits & support',
      description: 'Apply by 31 Jan.',
      publishedAt: new Date('2026-10-14T00:00:00.000Z'),
    });
  });

  it('falls back to JSON-LD and <time datetime>, and returns no date when there is none', () => {
    expect(pageMeta('<script>{"datePublished":"2026-12-01T08:00:00Z"}</script>').publishedAt).toEqual(new Date('2026-12-01T08:00:00Z'));
    expect(pageMeta('<time datetime="2026-12-02">Dec 2</time>').publishedAt).toEqual(new Date('2026-12-02'));
    expect(pageMeta('<title>Just a page</title>')).toEqual({ title: 'Just a page', description: null, publishedAt: null });
  });
});

describe('alert keywords', () => {
  it('splits, trims, dedupes case-insensitively and caps the list', () => {
    expect(parseKeywords('Claude, WhatsApp beta,\nclaude ,  free   credits, x')).toEqual(['Claude', 'WhatsApp beta', 'free credits']);
    const many = Array.from({ length: 30 }, (_, i) => `kw${i}`).join(',');
    expect(parseKeywords(many)).toHaveLength(MAX_ALERT_KEYWORDS);
    expect(parseKeywords(null)).toEqual([]);
  });
});
