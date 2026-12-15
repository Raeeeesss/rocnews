import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, ensureCategories, hasTestDb } from './helpers.js';

/**
 * "New since you last looked": the live bar's count and the front page's
 * "Just in" list use one rule, so the number on the bar is what appears.
 * The stories here are saved in 2099 so no other test's rows are counted.
 */
describe.skipIf(!hasTestDb)('new stories since the last look', () => {
  let sql;
  let data;
  const tag = randomUUID().slice(0, 8);
  const since = new Date('2099-01-01T00:00:00Z');
  const later = new Date('2099-01-02T00:00:00Z');
  const ids = {};

  beforeAll(async () => {
    sql = (await db()).getSql();
    data = await import('../../lib/data/stories.js');
    await ensureCategories(sql);
    const mk = async (key, { category = 'ai', created = '2099-01-01T00:01:00Z', published = 'now', status = 'published', breaking = false }) => {
      const [s] = await sql`
        insert into stories (slug, headline, title_norm, category, first_published_at, last_source_at, status, is_breaking, created_at)
        values (${`itest-new-${tag}-${key}`}, ${`New ${key}`}, ${`new ${key} ${tag}`}, ${category},
          ${published === 'now' ? sql`now()` : sql`now() - interval '30 hours'`}, now(), ${status}, ${breaking}, ${created})
        returning id`;
      ids[key] = s.id;
    };
    await mk('ai', {});
    await mk('security', { category: 'security' });
    await mk('breaking', { category: 'industry', breaking: true });
    await mk('before', { created: '2098-12-31T23:59:00Z' });
    await mk('old-news', { published: 'old' });
    await mk('draft', { status: 'draft' });
  });

  afterAll(async () => {
    if (sql) await sql`delete from stories where slug like ${`itest-new-${tag}-%`}`;
  });

  it('counts published stories saved after the last look and published in the last day', async () => {
    expect(await data.countNewStoriesSince(since)).toEqual({ n: 3, breaking: 1 });
  });

  it('keeps to the reader’s topics, but breaking news always counts', async () => {
    expect(await data.countNewStoriesSince(since, ['ai'])).toEqual({ n: 2, breaking: 1 });
  });

  it('lists the same stories the bar counted', async () => {
    const { stories, total } = await data.newStoriesSince(since, { until: later, categories: ['ai'] });
    expect(total).toBe(2);
    expect(new Set(stories.map((s) => s.id))).toEqual(new Set([ids.ai, ids.breaking]));
  });

  it('stops at the moment the page counts from next time', async () => {
    const { stories, total } = await data.newStoriesSince(since, { until: new Date('2099-01-01T00:00:30Z') });
    expect(stories).toEqual([]);
    expect(total).toBe(0);
  });

  it('shows at most `limit` and still says how many there are', async () => {
    const { stories, total } = await data.newStoriesSince(since, { until: later, limit: 1 });
    expect(stories).toHaveLength(1);
    expect(total).toBe(3);
  });
});
