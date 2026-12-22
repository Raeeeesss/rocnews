import { describe, expect, it } from 'vitest';
import { IMPORTANT_MIN, MAX_SEPARATE, planPushes, pushCategories, storyQualifies } from '../../lib/push/alerts.js';
import { validPushEndpoint } from '../../lib/push/webpush.js';
import { matchKeyword } from '../../lib/notifications/index.js';
import { ALERT_LEVELS, parseKeywords } from '../../lib/personalization/options.js';

describe('matchKeyword', () => {
  it('matches whole words and phrases, case-insensitively', () => {
    expect(matchKeyword(['AI'], 'New AI model from Anthropic')).toBe('AI');
    expect(matchKeyword(['whatsapp'], 'WhatsApp rolls out usernames')).toBe('whatsapp');
    expect(matchKeyword(['open source'], 'An open  source model')).toBe('open source');
  });
  it('does not match inside other words', () => {
    expect(matchKeyword(['AI'], 'He said the plan failed')).toBeNull();
    expect(matchKeyword(['Go'], 'Google ships a feature')).toBeNull();
  });
  it('treats regex characters literally', () => {
    expect(matchKeyword(['C++'], 'C++26 is final')).toBe('C++');
    expect(matchKeyword(['.NET'], 'What is new in .NET 11')).toBe('.NET');
    expect(matchKeyword(['a.c'], 'abc launches')).toBeNull();
  });
  it('handles empty input', () => {
    expect(matchKeyword([], 'anything')).toBeNull();
    expect(matchKeyword(['x'], 'x marks')).toBeNull(); // single characters are ignored
    expect(matchKeyword(['AI'], '')).toBeNull();
  });
});

describe('parseKeywords', () => {
  it('splits, trims, dedupes and caps', () => {
    expect(parseKeywords('Claude, claude ,\nWhatsApp,, a, GPT-6')).toEqual(['Claude', 'WhatsApp', 'GPT-6']);
    expect(parseKeywords(Array.from({ length: 30 }, (_, i) => `k${i}`).join(','))).toHaveLength(20);
  });
});

describe('alert levels', () => {
  it('lists the four levels the database accepts', () => {
    expect([...ALERT_LEVELS].sort()).toEqual(['actionable', 'everything', 'important', 'off']);
  });
  it('story pushes: everything takes all, important only top stories, others none', () => {
    const minor = { importance: IMPORTANT_MIN - 10, publisher_count: 1, is_breaking: false };
    const major = { importance: IMPORTANT_MIN + 1, publisher_count: 1, is_breaking: false };
    const wide = { importance: 10, publisher_count: 3, is_breaking: false };
    expect(storyQualifies('everything', minor)).toBe(true);
    expect(storyQualifies('important', minor)).toBe(false);
    expect(storyQualifies('important', major)).toBe(true);
    expect(storyQualifies('important', wide)).toBe(true);
    expect(storyQualifies('important', { ...minor, is_breaking: true })).toBe(true);
    expect(storyQualifies('actionable', major)).toBe(false);
  });
  it('uses alert categories, then interests, else everything', () => {
    expect(pushCategories({ alert_categories: ['ai'], interests: ['apps'] })).toEqual(['ai']);
    expect(pushCategories({ alert_categories: [], interests: ['apps'] })).toEqual(['apps']);
    expect(pushCategories({ alert_categories: [], interests: [] })).toBeNull();
  });
});

describe('planPushes', () => {
  const story = (n, extra = {}) => ({ kind: 'story', title: `Story ${n}`, body: 'AI · The Verge', url: `/story/s${n}`, importance: 50, ...extra });

  it('sends each story as its own notification, the most explicit alert first', () => {
    const p = planPushes(
      [
        { kind: 'story', title: 'Minor story', body: 'AI', url: '/story/minor', importance: 50 },
        { kind: 'keyword', title: 'Claude gets a new free tier', body: 'Matches “Claude”', url: '/story/claude' },
        { kind: 'breaking', title: 'Claude gets a new free tier', body: 'Breaking', url: '/story/claude' },
      ],
      1,
    );
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ title: 'Claude gets a new free tier', url: '/story/claude', urgent: true, count: 1, ts: 1 });
    expect(p[1]).toMatchObject({ title: 'Minor story', url: '/story/minor', urgent: false, count: 1 });
    expect(p[0].tag).not.toBe(p[1].tag);
  });
  it('folds a busy hour into one last summary', () => {
    const p = planPushes(Array.from({ length: MAX_SEPARATE + 4 }, (_, i) => story(i)));
    expect(p).toHaveLength(MAX_SEPARATE + 1);
    expect(p.at(-1)).toMatchObject({ title: '4 more new stories on RocNews', url: '/latest', count: 4 });
    // One item over the limit is sent on its own, not as a summary of one.
    expect(planPushes(Array.from({ length: MAX_SEPARATE + 1 }, (_, i) => story(i)))).toHaveLength(MAX_SEPARATE + 1);
  });
  it('orders stories by importance', () => {
    const p = planPushes([story(1, { importance: 20 }), story(2, { importance: 90 })]);
    expect(p.map((x) => x.url)).toEqual(['/story/s2', '/story/s1']);
  });
  it('never links off-site and returns nothing for nothing', () => {
    expect(planPushes([{ kind: 'system', title: 'x', url: 'https://evil.example' }])[0].url).toBe('/notifications');
    expect(planPushes([])).toEqual([]);
  });
  it('clips long titles', () => {
    expect(planPushes([{ kind: 'story', title: 'x'.repeat(300), url: '/s' }])[0].title.length).toBeLessThanOrEqual(120);
  });
});

describe('validPushEndpoint', () => {
  it('accepts https push service URLs only', () => {
    expect(validPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(validPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(validPushEndpoint('https://user:pass@example.com/x')).toBe(false);
    expect(validPushEndpoint('javascript:alert(1)')).toBe(false);
    expect(validPushEndpoint(`https://x.example/${'a'.repeat(1001)}`)).toBe(false);
  });
});
