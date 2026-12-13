import { describe, expect, it } from 'vitest';
import { articleImages, cleanImageUrl, extractPageImage, firstImageInHtml, fullSizeImage, imageKey, officialLinks, sharePageImages } from '@/lib/ingestion/images.js';
import { parseFeed } from '@/lib/ingestion/feed-parser.js';
import { pictureFirst, storyImage } from '@/lib/story-image.js';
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

describe('sharePageImages', () => {
  it('lists every share picture, best first, without repeats', () => {
    const html = '<meta property="og:image" content="https://cdn.example/a.jpg"><meta property="og:image" content="https://cdn.example/b.jpg"><meta name="twitter:image" content="https://cdn.example/a.jpg">';
    expect(sharePageImages(html, 'https://news.example/x')).toEqual(['https://cdn.example/a.jpg', 'https://cdn.example/b.jpg']);
  });
});

describe('articleImages', () => {
  it('takes captioned photos in the article and skips the writer, logos and other stories', () => {
    const html = `<header><figure><img src="https://cdn.example/masthead.jpg" width="900"><figcaption>x</figcaption></figure></header>
      <article>
        <img src="https://cdn.example/writer.jpg" width="600">
        <figure><img src="https://cdn.example/small.jpg" width="120" height="80"><figcaption>Small</figcaption></figure>
        <figure><img data-src="https://cdn.example/news-photo.jpg" width="1200" height="675" alt="The new chip"><figcaption>The chip. Photo: Maker</figcaption></figure>
        <figure><img src="https://cdn.example/other-story.jpg" width="800"></figure>
        <figure><img src="https://cdn.example/related/next.jpg" width="800"><figcaption>Read next</figcaption></figure>
        <figure><img src="https://cdn.example/second.jpg"><figcaption>Second</figcaption></figure>
      </article>`;
    expect(articleImages(html, 'https://news.example/x')).toEqual(['https://cdn.example/news-photo.jpg', 'https://cdn.example/second.jpg']);
  });
});

describe('officialLinks', () => {
  const html = `<nav><a href="https://www.anthropic.com/">Anthropic</a></nav><article>
    <p>Anthropic <a href="https://www.anthropic.com/careers">is hiring</a> and
    <a href="https://www.anthropic.com/report.pdf">PDF</a> <a href="https://www.anthropic.com/news/claude-new#top">announced</a> a model.
    <a href="https://www.youtube.com/watch?v=1">Video</a> <a href="/more">More</a></p></article>`;
  it('finds the company’s own announcement linked from a report', () => {
    expect(officialLinks(html, 'https://news.example/story', ['anthropic.com'])).toEqual(['https://www.anthropic.com/news/claude-new']);
  });
  it('ignores video and social sites and the report’s own site', () => {
    expect(officialLinks(html, 'https://news.example/story', ['youtube.com', 'news.example'])).toEqual([]);
  });
});

describe('imageKey', () => {
  it('treats other sizes of the same picture as the same picture', () => {
    expect(imageKey('https://cdn.example/2026/12/chip-1024x576.jpg?w=800')).toBe(imageKey('https://cdn.example/2026/12/chip.jpg'));
    expect(imageKey('https://cdn.example/a.jpg')).not.toBe(imageKey('https://cdn.example/b.jpg'));
  });
  it('asks BBC for the large picture instead of its 240 px feed size, and treats both as one picture', () => {
    const small = 'https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/346a/live/x.jpg';
    expect(fullSizeImage(small)).toBe('https://ichef.bbci.co.uk/ace/standard/976/cpsprodpb/346a/live/x.jpg');
    expect(cleanImageUrl(small)).toBe(fullSizeImage(small));
    expect(imageKey(small)).toBe(imageKey(fullSizeImage(small)));
    expect(fullSizeImage('https://cdn.example/240/a.jpg')).toBe('https://cdn.example/240/a.jpg');
  });
  it('keeps the query when the address has no file name (the query picks the picture)', () => {
    expect(imageKey('https://img.example/render?id=1')).not.toBe(imageKey('https://img.example/render?id=2'));
  });
});

describe('storyImage', () => {
  const story = { id: 'x', category: 'ai', image_url: 'https://cdn.example/p.jpg', image_credit: 'The Verge', image_kind: 'page' };
  const withSetting = (value, fn) => {
    const prev = process.env.SHOW_PUBLISHER_IMAGES;
    try {
      if (value === undefined) delete process.env.SHOW_PUBLISHER_IMAGES;
      else process.env.SHOW_PUBLISHER_IMAGES = value;
      fn();
    } finally {
      if (prev === undefined) delete process.env.SHOW_PUBLISHER_IMAGES;
      else process.env.SHOW_PUBLISHER_IMAGES = prev;
    }
  };
  it('shows no picture rather than an unrelated one when the story has none', () => {
    expect(storyImage({ id: 'abc', category: 'security' })).toBeNull();
  });
  it('shows the picture found with the news, credited, unless switched off', () => {
    withSetting(undefined, () => {
      expect(storyImage(story)).toEqual({ src: 'https://cdn.example/p.jpg', credit: 'Image: The Verge' });
    });
    withSetting('false', () => {
      expect(storyImage(story)).toBeNull();
      expect(storyImage({ ...story, image_kind: 'editor' }).src).toBe('https://cdn.example/p.jpg');
    });
  });
  it('puts a story with a picture in the lead spot, keeping the rest in order', () => {
    withSetting(undefined, () => {
      const a = { id: 'a' };
      const b = { id: 'b' };
      const c = { id: 'c', image_url: 'https://cdn.example/c.jpg', image_kind: 'feed' };
      expect(pictureFirst([a, b, c]).map((s) => s.id)).toEqual(['c', 'a', 'b']);
      expect(pictureFirst([c, a]).map((s) => s.id)).toEqual(['c', 'a']);
      expect(pictureFirst([a, b]).map((s) => s.id)).toEqual(['a', 'b']);
    });
  });
  it('has a credit and a local file for every section photo', async () => {
    const { existsSync } = await import('node:fs');
    for (const list of Object.values(TOPIC_PHOTOS)) {
      for (const p of list) {
        expect(p.author && p.license && p.source).toBeTruthy();
        expect(existsSync(`public${p.src}`)).toBe(true);
      }
    }
  });
});
