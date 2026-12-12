import { describe, expect, it } from 'vitest';
import { cleanImageUrl, extractPageImage, firstImageInHtml } from '@/lib/ingestion/images.js';
import { parseFeed } from '@/lib/ingestion/feed-parser.js';
import { storyImage, topicPhoto } from '@/lib/story-image.js';
import { TOPIC_PHOTOS } from '@/lib/topic-photos.js';

describe('cleanImageUrl', () => {
  it('resolves relative addresses and upgrades http to https', () => {
    expect(cleanImageUrl('/img/a.jpg', 'https://news.example/story/1')).toBe('https://news.example/img/a.jpg');
    expect(cleanImageUrl('http://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
  });
  it('rejects things that are not news photos', () => {
    for (const bad of [
      'data:image/png;base64,AAAA',
      'javascript:alert(1)',
      'https://user:pw@cdn.example/a.jpg',
      'https://news.example/logo.png',
      'https://news.example/favicon.ico',
      'https://news.example/assets/icon-512.png',
      'https://news.example/pixel.gif',
      'https://news.example/a.svg',
      'https://news.example/a.jpg?w=100',
      'https://feeds.feedburner.com/~r/x/~4/abc',
      '',
      null,
    ]) {
      expect(cleanImageUrl(bad, 'https://news.example/')).toBeNull();
    }
  });
});

describe('firstImageInHtml', () => {
  it('takes the first picture that is big enough', () => {
    const html = '<p><img src="/t.gif" width="1" height="1"><img data-src="https://cdn.example/big.jpg" width="800" height="450"></p>';
    expect(firstImageInHtml(html, 'https://news.example/')).toBe('https://cdn.example/big.jpg');
  });
  it('returns null when there is no usable picture', () => {
    expect(firstImageInHtml('<p>No pictures</p>')).toBeNull();
  });
});

describe('extractPageImage', () => {
  it('prefers og:image, then twitter:image, then JSON-LD', () => {
    const og = '<meta property="og:image" content="https://cdn.example/og.jpg"><meta name="twitter:image" content="https://cdn.example/tw.jpg">';
    expect(extractPageImage(og, 'https://news.example/a')).toBe('https://cdn.example/og.jpg');
    const tw = '<meta name="twitter:image" content="/tw.jpg">';
    expect(extractPageImage(tw, 'https://news.example/a')).toBe('https://news.example/tw.jpg');
    const ld = '<script type="application/ld+json">{"@type":"NewsArticle","image":["https://cdn.example/ld.jpg"]}</script>';
    expect(extractPageImage(ld, 'https://news.example/a')).toBe('https://cdn.example/ld.jpg');
  });
  it('ignores a site logo given as the share image', () => {
    expect(extractPageImage('<meta property="og:image" content="https://news.example/static/logo.png">', 'https://news.example/a')).toBeNull();
  });
});

describe('feed images', () => {
  it('reads media:content, enclosures and inline pictures', () => {
    const rss = `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>T</title>
      <item><title>A</title><link>https://n.example/a</link>
        <media:group><media:content url="https://img.example/small.jpg" width="300"/><media:content url="https://img.example/large.jpg" width="1200"/></media:group></item>
      <item><title>B</title><link>https://n.example/b</link><enclosure url="https://img.example/b.jpg" type="image/jpeg" length="1"/></item>
      <item><title>C</title><link>https://n.example/c</link><description>&lt;img src="https://img.example/c.jpg" width="640"&gt; text</description></item>
      <item><title>D</title><link>https://n.example/d</link><enclosure url="https://n.example/d.mp3" type="audio/mpeg" length="1"/></item>
    </channel></rss>`;
    const images = parseFeed(rss).items.map((i) => i.image);
    expect(images).toEqual(['https://img.example/large.jpg', 'https://img.example/b.jpg', 'https://img.example/c.jpg', null]);
  });
});

describe('storyImage', () => {
  it('always gives a picture: a topic photo when the story has none', () => {
    const img = storyImage({ id: 'abc', category: 'security' });
    expect(img.representative).toBe(true);
    expect(TOPIC_PHOTOS.security.map((p) => p.src)).toContain(img.src);
    expect(img.credit).toMatch(/Representative image/);
  });
  it('picks the same topic photo for the same story every time', () => {
    expect(topicPhoto('ai', 'story-1')).toBe(topicPhoto('ai', 'story-1'));
  });
  it('shows an editor’s picture, and a publisher picture only when switched on', () => {
    const prev = process.env.SHOW_PUBLISHER_IMAGES;
    try {
      const story = { id: 'x', category: 'ai', image_url: 'https://cdn.example/p.jpg', image_credit: 'The Verge', image_kind: 'page' };
      process.env.SHOW_PUBLISHER_IMAGES = 'false';
      expect(storyImage(story).representative).toBe(true);
      expect(storyImage({ ...story, image_kind: 'editor' }).src).toBe('https://cdn.example/p.jpg');
      process.env.SHOW_PUBLISHER_IMAGES = 'true';
      const shown = storyImage(story);
      expect(shown.src).toBe('https://cdn.example/p.jpg');
      expect(shown.credit).toBe('Image: The Verge');
      expect(TOPIC_PHOTOS.ai.map((p) => p.src)).toContain(shown.fallback);
    } finally {
      if (prev === undefined) delete process.env.SHOW_PUBLISHER_IMAGES;
      else process.env.SHOW_PUBLISHER_IMAGES = prev;
    }
  });
  it('has a credit and a local file for every topic photo', async () => {
    const { existsSync } = await import('node:fs');
    for (const list of Object.values(TOPIC_PHOTOS)) {
      for (const p of list) {
        expect(p.author && p.license && p.source).toBeTruthy();
        expect(existsSync(`public${p.src}`)).toBe(true);
      }
    }
  });
});
