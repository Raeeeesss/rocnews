import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, ensureCategories, hasTestDb } from './helpers.js';

/**
 * "All news" on the front page and its "Show more news": newest first, each
 * page starting after the last story the reader has, in the reader's topics.
 * The stories are dated in 2099 (ahead of every other test's rows).
 */
describe.skipIf(!hasTestDb)('All news paging', () => {
  let sql;
  let data;
  const tag = randomUUID().slice(0, 8);
  const at = (h) => new Date(Date.UTC(2099, 0, 1, h));

  beforeAll(async () => {
    sql = (await db()).getSql();
    data = await import('../../lib/data/stories.js');
    await ensureCategories(sql);
    for (const [h, category] of [[5, 'ai'], [4, 'security'], [3, 'ai'], [2, 'ai'], [1, 'apps']]) {
      await sql`
        insert into stories (slug, headline, title_norm, category, first_published_at, last_source_at, status)
        values (${`itest-page-${tag}-${h}`}, ${`Page ${h}`}, ${`page ${h} ${tag}`}, ${category}, ${at(h)}, ${at(h)}, 'published')`;
    }
  });

  afterAll(async () => {
    if (sql) await sql`delete from stories where slug like ${`itest-page-${tag}-%`}`;
  });

  const mine = (rows) => rows.filter((s) => s.slug.startsWith(`itest-page-${tag}-`)).map((s) => s.headline);

  it('gives the stories published before the cursor, newest first', async () => {
    const rows = await data.listStoriesUncached({ sort: 'latest', before: at(4), days: 36500, limit: 50 });
    expect(mine(rows)).toEqual(['Page 3', 'Page 2', 'Page 1']);
  });

  it('keeps to the reader’s topics', async () => {
    const rows = await data.listStoriesUncached({ sort: 'latest', categories: ['ai'], before: at(5), days: 36500, limit: 50 });
    expect(mine(rows)).toEqual(['Page 3', 'Page 2']);
  });
});
