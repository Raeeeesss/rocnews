import { afterEach, describe, expect, it } from 'vitest';
import { clearRobotsCache, isAllowedByRobots, isPathAllowed, parseRobots } from '@/lib/ingestion/robots.js';

const ROBOTS = `
# comment
User-agent: *
Disallow: /private
Allow: /private/press
Disallow: /*.pdf$

User-agent: GPTBot
User-agent: RocNewsBot
Disallow: /
Allow: /news/
`;

describe('robots.txt', () => {
  afterEach(() => clearRobotsCache());

  it('uses the specific group for our bot (grouped user-agents)', () => {
    const rules = parseRobots(ROBOTS, 'RocNewsBot');
    expect(isPathAllowed(rules, '/news/a')).toBe(true);
    expect(isPathAllowed(rules, '/other')).toBe(false);
  });

  it('falls back to * with longest-match precedence and wildcards', () => {
    const rules = parseRobots(ROBOTS, 'SomeOtherBot');
    expect(isPathAllowed(rules, '/private/x')).toBe(false);
    expect(isPathAllowed(rules, '/private/press/release')).toBe(true);
    expect(isPathAllowed(rules, '/files/report.pdf')).toBe(false);
    expect(isPathAllowed(rules, '/files/report.pdf?x=1')).toBe(true);
    expect(isPathAllowed(rules, '/public')).toBe(true);
  });

  it('treats an empty Disallow as allow-all and a missing file (404) as allow', async () => {
    expect(isPathAllowed(parseRobots('User-agent: *\nDisallow:', 'RocNewsBot'), '/anything')).toBe(true);
    const fetch404 = async () => new Response('', { status: 404 });
    expect(await isAllowedByRobots('https://a.example/x', { botName: 'RocNewsBot', userAgent: 'test', fetchImpl: fetch404 })).toBe(true);
  });

  it('disallows conservatively when robots.txt is unreachable (5xx / network error)', async () => {
    const fetch503 = async () => new Response('', { status: 503 });
    expect(await isAllowedByRobots('https://b.example/x', { botName: 'RocNewsBot', userAgent: 'test', fetchImpl: fetch503 })).toBe(false);
    const boom = async () => { throw new Error('ECONNRESET'); };
    expect(await isAllowedByRobots('https://c.example/x', { botName: 'RocNewsBot', userAgent: 'test', fetchImpl: boom })).toBe(false);
  });

  it('honours a default-deny robots.txt (e.g. allow-listed crawlers only)', async () => {
    const body = 'User-agent: Googlebot\nAllow: /\n\nUser-agent: *\nDisallow: /';
    const f = async () => new Response(body, { status: 200 });
    expect(await isAllowedByRobots('https://d.example/story', { botName: 'RocNewsBot', userAgent: 'test', fetchImpl: f })).toBe(false);
  });
});
