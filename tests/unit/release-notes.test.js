import { describe, expect, it } from 'vitest';
import { parseReleaseNotes } from '../../lib/ingestion/adapters.js';
import { canonicalizeUrl } from '../../lib/url.js';

const PAGE = 'https://help.openai.com/en/articles/6825453-chatgpt-release-notes';
const HTML = `<html><body>
<h1 class="heading-2xl">ChatGPT release notes</h1><p>Review the latest updates.</p>
<div class="prose"><h1>December 18, 2026</h1>
<h2>Live 1.2 in ChatGPT Voice</h2><p>We&rsquo;re rolling out Live 1.2.<br/>On Free and Go, audio only.</p>
<h2>Support for Intel-based Macs ends</h2><p>On January 15, 2027, support ends.</p>
<h1>December 17, 2026</h1><h2>Your dot on Apple Watch</h2><p>Reply from your wrist.</p>
<h2></h2><p>An empty heading is skipped.</p>
<h1>Related articles</h1><h2>Not a release note</h2></div></body></html>`;

describe('ChatGPT release notes page', () => {
  const now = Date.UTC(2026, 11, 22, 12);
  const items = parseReleaseNotes(HTML, `${PAGE}#top`, { now });

  it('turns each heading under a date into one item, newest first', () => {
    expect(items.map((i) => i.title)).toEqual(['Live 1.2 in ChatGPT Voice', 'Support for Intel-based Macs ends', 'Your dot on Apple Watch']);
    expect(items[0].summary).toBe('We’re rolling out Live 1.2. On Free and Go, audio only.');
    expect(items[0].publishedAt.toISOString()).toBe('2026-12-18T17:00:00.000Z');
    expect(items[2].publishedAt.toISOString()).toBe('2026-12-17T17:00:00.000Z');
  });

  it('gives every entry its own link, which survives duplicate checks', () => {
    expect(items[0].url).toBe(`${PAGE}?entry=december-18-2026-live-1-2-in-chatgpt-voice`);
    expect(items[0].guid).toBe(items[0].url);
    expect(new Set(items.map((i) => canonicalizeUrl(i.url))).size).toBe(items.length);
  });

  it('never dates an entry in the future, and stops at the limit', () => {
    const early = parseReleaseNotes(HTML, PAGE, { now: Date.UTC(2026, 11, 18, 9) });
    expect(early[0].publishedAt.toISOString()).toBe('2026-12-18T09:00:00.000Z');
    expect(parseReleaseNotes(HTML, PAGE, { now, limit: 2 })).toHaveLength(2);
    expect(parseReleaseNotes('<p>nothing here</p>', PAGE, { now })).toEqual([]);
  });
});
