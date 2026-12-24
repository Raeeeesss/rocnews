import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hasTestDb } from './helpers.js';

describe.skipIf(!hasTestDb)('taking wrong Apply now tags off older stories (integration)', () => {
  let sql, clearFalseOffers, source;
  const tag = `fo-${Date.now()}`;
  beforeAll(async () => {
    ({ clearFalseOffers } = await import('../../lib/ingestion/pipeline.js'));
    sql = (await import('../../lib/db/index.js')).getSql();
    [{ id: source }] = await sql`insert into sources (slug, name, publisher, kind, homepage_url, tier, default_category) values (${tag}, 'Test', 'BBC', 'rss', 'https://example.test', 2, 'industry') returning id`;
  });
  afterAll(async () => {
    await sql`delete from stories where slug like ${`${tag}%`}`;
    await sql`delete from sources where slug = ${tag}`;
  });

  it('fixes the truce, keeps the real programme, and stops', async () => {
    const add = async (slug, headline, signals) => {
      const [{ id }] = await sql`
      insert into stories (slug, headline, title_norm, category, first_published_at, last_source_at, status, signals, importance, created_at)
      values (${`${tag}-${slug}`}, ${headline}, ${`${tag} ${slug}`}, 'industry', now() - interval '1 day', now(), 'published', ${signals}, 90, '2026-12-24T01:00:00Z')
      returning id`;
      const url = `https://example.test/${tag}-${slug}`;
      const [raw] = await sql`insert into raw_items (source_id, guid, url, url_hash, title) values (${source}, ${url}, ${url}, ${`${tag}-${slug}`}, ${headline}) returning id`;
      await sql`insert into story_sources (story_id, raw_item_id, source_id, publisher, title, url, tier, published_at) values (${id}, ${raw.id}, ${source}, 'BBC', ${headline}, ${url}, 2, now() - interval '1 day')`;
    };
    await add('truce', 'US-China trade truce extended by six months', ['opportunity', 'deadline', 'actionable']);
    await add('real', 'Startup accelerator: applications close soon', ['opportunity', 'deadline', 'actionable']);
    expect(await clearFalseOffers(sql)).toBeGreaterThanOrEqual(1);
    const get = async (slug) => (await sql`select signals, importance, needs_enrichment from stories where slug = ${`${tag}-${slug}`}`)[0];
    expect((await get('truce')).signals).toEqual([]);
    expect(Number((await get('truce')).importance)).toBeLessThan(90);
    expect((await get('real')).signals).toContain('actionable');
    expect(await clearFalseOffers(sql)).toBe(0);
  });
});
