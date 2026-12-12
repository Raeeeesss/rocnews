import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, hasTestDb } from './helpers.js';
import { SOURCES } from '../../db/seed/sources.js';

describe.skipIf(!hasTestDb)('built-in source registry sync (integration)', () => {
  let sql, closeDb, upsertRegistry;
  const extra = `itest-extra-${Date.now()}`;

  beforeAll(async () => {
    const mod = await db();
    sql = mod.getSql();
    closeDb = mod.closeDb;
    ({ upsertRegistry } = await import('../../lib/sources/registry-sync.js'));
  });
  afterAll(async () => {
    await sql`delete from sources where slug = ${extra}`;
    await closeDb?.();
  });

  it('adds missing sources, keeps sources that are not in the registry, and is repeatable', async () => {
    const victim = SOURCES.find((s) => s.isActive !== false) ?? SOURCES[0];
    await sql.begin((tx) => upsertRegistry(tx)); // make sure everything is there first
    await sql`insert into sources (slug, name, publisher, kind, feed_url, homepage_url, tier, default_category, region)
      values (${extra}, 'Extra', 'Extra', 'rss', 'https://example.test/feed', 'https://example.test', 3, ${victim.category}, 'global')`;
    await sql`delete from sources where slug = ${victim.slug}`;

    const first = await sql.begin((tx) => upsertRegistry(tx));
    expect(first).toMatchObject({ added: 1, total: SOURCES.length, updated: SOURCES.length - 1 });
    const [{ n }] = await sql`select count(*)::int as n from sources where slug = any(${[victim.slug, extra]})`;
    expect(n).toBe(2); // the missing one is back; the one outside the registry is not deleted

    const again = await sql.begin((tx) => upsertRegistry(tx));
    expect(again.added).toBe(0);
  });
});
