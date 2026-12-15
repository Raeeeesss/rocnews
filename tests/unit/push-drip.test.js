import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATCH_UP_EVERY, IMPORTANT_MIN, STORIES_PER_RUN, pickStories } from '../../lib/push/alerts.js';
import { nextFetchSeconds } from '../../lib/ingestion/pipeline.js';
import { JOBS } from '../../lib/jobs/registry.js';

const at = (min) => new Date(Date.UTC(2026, 11, 15, 12, min));
const row = (min, extra = {}) => ({ id: `s${min}`, created_at: at(min), importance: 40, publisher_count: 1, is_breaking: false, ...extra });

describe('pickStories: new stories reach the phone one by one', () => {
  it('sends one story per run and holds the rest, cursor just before the first held', () => {
    const rows = [row(1), row(2), row(3)];
    const first = pickStories(rows, 'everything');
    expect(STORIES_PER_RUN).toBe(1);
    expect(first.stories.map((s) => s.id)).toEqual(['s1']);
    expect(first.cursor).toEqual(at(1));
    expect(first.held).toBe(2);

    const second = pickStories(rows.filter((s) => s.created_at > first.cursor), 'everything');
    expect(second.stories.map((s) => s.id)).toEqual(['s2']);
    const third = pickStories([row(3)], 'everything');
    expect(third.stories.map((s) => s.id)).toEqual(['s3']);
    expect(third.held).toBe(0);
  });

  it('skips past stories the reader does not get, so the cursor still moves', () => {
    const rows = [row(1), row(2, { importance: IMPORTANT_MIN + 5 }), row(3), row(4, { importance: IMPORTANT_MIN + 9 })];
    const r = pickStories(rows, 'important');
    expect(r.stories.map((s) => s.id)).toEqual(['s2']);
    expect(r.cursor).toEqual(at(3)); // s3 is passed over, s4 waits for the next run
    expect(r.held).toBe(1);
    const none = pickStories([row(5), row(6)], 'important');
    expect(none.stories).toEqual([]);
    expect(none.cursor).toEqual(at(6));
    expect(none.held).toBe(0);
  });

  it('catches up when many are waiting, so a busy hour never falls behind', () => {
    const rows = Array.from({ length: 1 + CATCH_UP_EVERY * 2 }, (_, i) => row(i));
    expect(pickStories(rows, 'everything').stories).toHaveLength(3);
    expect(pickStories(rows.slice(0, CATCH_UP_EVERY), 'everything').stories).toHaveLength(1);
  });

  it('after a long gap (hourly timer, or a stop) everything waiting goes at once', () => {
    const rows = [row(1), row(2), row(3)];
    const r = pickStories(rows, 'everything', { all: true });
    expect(r.stories.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
    expect(r.cursor).toEqual(at(3));
    expect(r.held).toBe(0);
  });

  it('nothing new: no stories and no cursor', () => {
    expect(pickStories([], 'everything')).toEqual({ stories: [], cursor: null, held: 0 });
  });
});

describe('nextFetchSeconds: sources spread through the hour', () => {
  afterEach(() => vi.unstubAllEnvs());
  const own = { floorMinutes: 0 }; // each source's own interval (Vercel Pro)

  it('a working source comes back after its interval, give or take 15%', () => {
    expect(nextFetchSeconds(60, { ...own, random: () => 0 })).toBe(Math.round(60 * 60 * 0.85));
    expect(nextFetchSeconds(60, { ...own, random: () => 0.5 })).toBe(60 * 60);
    expect(nextFetchSeconds(60, { ...own, random: () => 1 })).toBe(Math.round(60 * 60 * 1.15));
  });
  it('never sooner than five minutes, and a missing interval means 30 minutes', () => {
    expect(nextFetchSeconds(1, { ...own, random: () => 0.5 })).toBe(5 * 60);
    expect(nextFetchSeconds(null, { ...own, random: () => 0.5 })).toBe(30 * 60);
  });
  it('a failing source backs off, up to a day', () => {
    expect(nextFetchSeconds(15, { ...own, ok: false, failures: 1 })).toBe(30 * 60);
    expect(nextFetchSeconds(15, { ...own, ok: false, failures: 3 })).toBe(120 * 60);
    expect(nextFetchSeconds(60, { ...own, ok: false, failures: 9 })).toBe(24 * 60 * 60);
  });
  it('by default no source is fetched more than about once an hour (MIN_FETCH_MINUTES)', () => {
    vi.stubEnv('MIN_FETCH_MINUTES', '');
    expect(nextFetchSeconds(10, { random: () => 0.5 })).toBe(60 * 60);
    expect(nextFetchSeconds(120, { random: () => 0.5 })).toBe(120 * 60);
    vi.stubEnv('MIN_FETCH_MINUTES', '0');
    expect(nextFetchSeconds(10, { random: () => 0.5 })).toBe(10 * 60);
    vi.stubEnv('MIN_FETCH_MINUTES', '30');
    expect(nextFetchSeconds(10, { random: () => 0.5 })).toBe(30 * 60);
    vi.stubEnv('MIN_FETCH_MINUTES', 'abc');
    expect(nextFetchSeconds(10, { random: () => 0.5 })).toBe(60 * 60);
  });
});

describe('job schedule', () => {
  it('fetching, alerts and push run on every minute tick; the AI write-ups do not', () => {
    expect(JOBS.ingest.everyMinutes).toBe(1);
    expect(JOBS.notifications.everyMinutes).toBe(1);
    expect(JOBS.push.everyMinutes).toBe(1);
    expect(JOBS.enrich.everyMinutes).toBeGreaterThanOrEqual(5);
    expect(Object.keys(JOBS).at(-1)).toBe('enrich');
    const order = Object.keys(JOBS);
    expect(order.indexOf('ingest')).toBeLessThan(order.indexOf('notifications'));
    expect(order.indexOf('notifications')).toBeLessThan(order.indexOf('push'));
  });
});
