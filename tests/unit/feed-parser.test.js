import { describe, expect, it } from 'vitest';
import { parseDate, parseFeed } from '@/lib/ingestion/feed-parser.js';

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
<channel><title>Example &amp; Co</title>
<item>
  <title><![CDATA[Fed holds rates <b>steady</b>]]></title>
  <link>https://example.com/fed?utm_source=rss</link>
  <guid isPermaLink="false">fed-1</guid>
  <description>&lt;p&gt;The Federal Reserve kept rates unchanged.&lt;/p&gt;&lt;script&gt;x()&lt;/script&gt;</description>
  <dc:creator>Jane Doe</dc:creator>
  <pubDate>Thu, 10 Dec 2026 18:22:05 +0530</pubDate>
  <category>Economy</category><category>US</category>
  <media:content url="https://img.example.com/fed.jpg" medium="image"/>
</item>
<item><title>Second</title><link>https://example.com/2</link></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom Example</title>
<entry>
  <id>tag:example.com,2026:1</id><title type="html">New model &lt;em&gt;released&lt;/em&gt;</title>
  <link rel="alternate" href="https://example.com/model"/><link rel="enclosure" href="https://example.com/a.mp3"/>
  <updated>2026-12-10T10:00:00Z</updated><summary>Weights are available.</summary>
  <author><name>A</name></author><author><name>B</name></author>
  <category term="ai"/>
</entry></feed>`;

const RDF = `<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel rdf:about="https://arxiv.example/"><title>arXiv</title></channel>
<item rdf:about="https://arxiv.example/abs/1"><title>A paper</title><link>https://arxiv.example/abs/1</link>
<description>Abstract.</description><dc:creator>X, Y</dc:creator><dc:date>2026-12-09</dc:date></item>
</rdf:RDF>`;

describe('feed parser', () => {
  it('parses RSS 2.0 into plain text with dates, categories and images', () => {
    const f = parseFeed(RSS);
    expect(f.title).toBe('Example & Co');
    expect(f.items).toHaveLength(2);
    const [a, b] = f.items;
    expect(a.title).toBe('Fed holds rates steady');
    expect(a.summary).toBe('The Federal Reserve kept rates unchanged.');
    expect(a.url).toBe('https://example.com/fed?utm_source=rss');
    expect(a.guid).toBe('fed-1');
    expect(a.author).toBe('Jane Doe');
    expect(a.publishedAt.toISOString()).toBe('2026-12-10T12:52:05.000Z');
    expect(a.categories).toEqual(['Economy', 'US']);
    expect(a.image).toBe('https://img.example.com/fed.jpg');
    expect(b.publishedAt).toBeNull();
    expect(b.guid).toBe('https://example.com/2');
  });

  it('parses Atom (alternate link, multiple authors, html titles)', () => {
    const [e] = parseFeed(ATOM).items;
    expect(e.url).toBe('https://example.com/model');
    expect(e.title).toBe('New model released');
    expect(e.author).toBe('A, B');
    expect(e.categories).toEqual(['ai']);
    expect(e.publishedAt.toISOString()).toBe('2026-12-10T10:00:00.000Z');
  });

  it('parses RSS 1.0 / RDF', () => {
    const [it0] = parseFeed(RDF).items;
    expect(it0).toMatchObject({ url: 'https://arxiv.example/abs/1', title: 'A paper', author: 'X, Y' });
  });

  it('rejects non-XML and unknown formats', () => {
    expect(() => parseFeed('')).toThrow();
    expect(() => parseFeed('{"json":true}')).toThrow(/not XML/);
    expect(() => parseFeed('<html><body>hi</body></html>')).toThrow(/Unrecognised/);
  });

  it('parses dates with trailing zone names and rejects garbage', () => {
    expect(parseDate('Wed, 10 Dec 2026 18:22:05 +0530 IST')?.toISOString()).toBe('2026-12-10T12:52:05.000Z');
    expect(parseDate('not a date')).toBeNull();
    expect(parseDate(null)).toBeNull();
  });
});
