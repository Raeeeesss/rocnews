import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db, ensureCategories, hasTestDb } from './helpers.js';

// Only the network adapter is replaced; normalisation, dedupe, classification,
// clustering, scoring and storage are the real pipeline.
const { feeds, sitemapPages } = vi.hoisted(() => ({ feeds: new Map(), sitemapPages: [] }));
vi.mock('../../lib/ingestion/adapters.js', async (importOriginal) => {
  const orig = await importOriginal();
  return {
    ...orig,
    runAdapter: vi.fn(async (source, opts = {}) => {
      if (source.kind !== 'sitemap') return { status: 200, durationMs: 1, items: feeds.get(source.slug) || [] };
      // Mirrors the real sitemap adapter's contract: only unseen pages are fetched and reported as checked.
      const unseen = await opts.unseen(sitemapPages.map((p) => ({ loc: p.url, lastmod: p.lastmod })));
      const fetched = sitemapPages.filter((p) => unseen.some((u) => u.loc === p.url));
      return { status: 200, durationMs: 1, items: fetched.map((p) => ({ guid: p.url, ...p })), checked: unseen };
    }),
  };
});

describe.skipIf(!hasTestDb)('ingestion pipeline (integration)', () => {
  let sql, closeDb, withUser, ingestSource, buildEntityMatcher;
  const tag = randomUUID().slice(0, 8);
  const sources = {};
  const now = new Date();

  const ctx = () => ({ matchEntities: buildEntityMatcher([]), candidates: [] });
  const storiesFor = (ids) => sql`
    select distinct s.* from stories s join story_sources ss on ss.story_id = s.id where ss.source_id = any(${ids}) order by s.headline`;

  beforeAll(async () => {
    const m = await db();
    sql = m.getSql();
    closeDb = m.closeDb;
    withUser = m.withUser;
    ({ ingestSource } = await import('../../lib/ingestion/pipeline.js'));
    ({ buildEntityMatcher } = await import('../../lib/ingestion/entities.js'));
    await ensureCategories(sql);
    for (const [key, tier, publisher, kind] of [['a', 2, 'Pub A', 'rss'], ['b', 2, 'Pub B', 'rss'], ['c', 4, 'Pub C', 'rss'], ['d', 1, 'Lab D', 'sitemap']]) {
      const [row] = await sql`
        insert into sources (slug, name, publisher, kind, feed_url, tier, default_category, region)
        values (${`itest-${tag}-${key}`}, ${`Source ${key}`}, ${publisher}, ${kind}, ${`https://${key}.example/feed`}, ${tier}, 'industry', 'global')
        returning *`;
      sources[key] = row;
    }
    feeds.set(sources.a.slug, [
      { guid: 'a1', url: 'https://a.example/fed-1', title: 'Microsoft fixes Outlook outage affecting millions of users', summary: 'Service was restored after four hours.', publishedAt: new Date(now - 3600000) },
      { guid: 'a-deal', url: 'https://a.example/deal', title: 'Best Black Friday laptop deals: 40% off', publishedAt: now },
      { guid: 'a-old', url: 'https://a.example/old', title: 'An item from last week', publishedAt: new Date(now - 10 * 86400000) },
      { guid: 'a-bad', url: 'javascript:alert(1)', title: 'Hostile link', publishedAt: now },
    ]);
    feeds.set(sources.b.slug, [
      { guid: 'b1', url: 'https://b.example/fed?utm_source=rss', title: 'Outlook outage affecting millions fixed, Microsoft says', summary: 'The company blamed a configuration change.', publishedAt: new Date(now - 1800000) },
    ]);
    feeds.set(sources.c.slug, [
      { guid: 'c1', url: 'https://c.example/claim', title: 'Viral post claims a secret iPhone 19 launch next week', publishedAt: now },
    ]);
  });

  afterAll(async () => {
    if (!sql) return;
    const ids = Object.values(sources).map((s) => s.id);
    if (ids.length) {
      await sql`delete from stories where id in (select story_id from story_sources where source_id = any(${ids}))`;
      await sql`delete from sources where id = any(${ids})`;
    }
    await closeDb();
  });

  it('creates, clusters and labels stories from fixture feeds', async () => {
    const c = ctx();
    const a = await ingestSource(sql, sources.a, c);
    const b = await ingestSource(sql, sources.b, c);
    const cc = await ingestSource(sql, sources.c, c);
    expect(a).toMatchObject({ new: 1, stories_created: 1, skipped: { too_old: 1, invalid_url_or_title: 1, noise: 1 } });
    expect(b).toMatchObject({ new: 1, stories_created: 0, stories_updated: 1 });
    expect(cc).toMatchObject({ new: 1, stories_created: 1 });

    const stories = await storiesFor(Object.values(sources).map((s) => s.id));
    expect(stories).toHaveLength(2);
    const fed = stories.find((s) => /Outlook outage/.test(s.headline));
    expect(fed).toMatchObject({ status: 'published', source_count: 2, publisher_count: 2, verification_status: 'corroborated', best_tier: 2 });
    expect(Number(fed.importance)).toBeGreaterThan(0);
    const viral = stories.find((s) => /Viral post/.test(s.headline));
    expect(viral).toMatchObject({ status: 'draft', best_tier: 4, verification_status: 'unverified' });

    // Tier-4 drafts are invisible to readers (any signed-in non-staff user).
    const visible = await withUser(randomUUID(), (tx) => tx`select id from stories where id = ${viral.id}`);
    expect(visible).toHaveLength(0);
  });

  it('is idempotent: re-running the same feeds creates nothing new', async () => {
    const before = await storiesFor(Object.values(sources).map((s) => s.id));
    const [{ count: rawBefore }] = await sql`select count(*)::int from raw_items where source_id = any(${Object.values(sources).map((s) => s.id)})`;
    for (const s of [sources.a, sources.b, sources.c]) {
      const r = await ingestSource(sql, s, ctx());
      expect(r.new).toBe(0);
      expect(r.stories_created + r.stories_updated).toBe(0);
    }
    const after = await storiesFor(Object.values(sources).map((s) => s.id));
    const [{ count: rawAfter }] = await sql`select count(*)::int from raw_items where source_id = any(${Object.values(sources).map((s) => s.id)})`;
    expect(after.map((s) => s.id)).toEqual(before.map((s) => s.id));
    expect(rawAfter).toBe(rawBefore);
  });

  it('dedupes the same article across sources by canonical URL (tracking params, www, fragments)', async () => {
    feeds.set(sources.b.slug, [{ guid: 'b-dup', url: 'http://www.a.example/fed-1/?utm_campaign=x#top', title: 'Microsoft fixes Outlook outage (syndicated)', publishedAt: now }]);
    const r = await ingestSource(sql, sources.b, ctx());
    expect(r.new).toBe(0);
  });

  it('keeps shopping posts out of stories, as discarded raw items', async () => {
    const [raw] = await sql`select status, discard_reason, story_id from raw_items where source_id = ${sources.a.id} and guid = 'a-deal'`;
    expect(raw).toMatchObject({ status: 'discarded', discard_reason: 'noise', story_id: null });
  });

  it('sitemap sources fetch each page once per edit', async () => {
    const lastmod = new Date(now - 600000);
    sitemapPages.push({ url: 'https://d.example/news/free-credits', title: 'Lab D offers startups free API credits', summary: 'Apply by 31 January.', publishedAt: lastmod, lastmod });
    const first = await ingestSource(sql, sources.d, ctx());
    expect(first).toMatchObject({ new: 1, stories_created: 1 });
    const second = await ingestSource(sql, sources.d, ctx());
    expect(second).toMatchObject({ found: 0, new: 0 });
    // An edit (newer lastmod) makes the page eligible again; the URL itself is still deduped.
    sitemapPages[0].lastmod = new Date();
    const third = await ingestSource(sql, sources.d, ctx());
    expect(third).toMatchObject({ found: 1, new: 0 });
    const [story] = await sql`select s.signals, s.category from stories s join story_sources ss on ss.story_id = s.id where ss.source_id = ${sources.d.id}`;
    expect(story.signals).toEqual(expect.arrayContaining(['credits', 'official', 'actionable']));
  });

  it('records source health on every run', async () => {
    const [s] = await sql`select last_success_at, consecutive_failures, next_fetch_at from sources where id = ${sources.a.id}`;
    expect(s.last_success_at).toBeTruthy();
    expect(s.consecutive_failures).toBe(0);
    expect(new Date(s.next_fetch_at).getTime()).toBeGreaterThan(Date.now());
  });
});
