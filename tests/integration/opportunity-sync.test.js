import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, hasTestDb } from './helpers.js';
import { OPPORTUNITIES, VERIFIED_AT } from '../../db/seed/opportunities.js';

describe.skipIf(!hasTestDb)('built-in programmes added by a deploy (integration)', () => {
  let sql, closeDb, syncNewOpportunities, insertOpportunity;
  const later = OPPORTUNITIES.filter((o) => o.verified_at && o.verified_at > VERIFIED_AT);
  const original = OPPORTUNITIES.find((o) => !o.verified_at && !o.draft);
  const slugs = [...later.map((o) => o.slug), original.slug];
  let saved = [];

  beforeAll(async () => {
    const mod = await db();
    sql = mod.getSql();
    closeDb = mod.closeDb;
    ({ syncNewOpportunities, insertOpportunity } = await import('../../lib/opportunities/seed-sync.js'));
    saved = await sql`select slug from opportunities where slug = any(${slugs})`;
  });
  afterAll(async () => {
    // Leave the database as it was: the programmes that were there come back.
    await sql`delete from opportunities where slug = any(${slugs})`;
    await sql.begin(async (tx) => {
      for (const o of OPPORTUNITIES.filter((x) => saved.some((r) => r.slug === x.slug))) await insertOpportunity(tx, o);
    });
    await closeDb?.();
  });

  it('adds a programme added after the first seed, published and verified; once only', async () => {
    expect(later.map((o) => o.slug)).toContain('openai-codex-for-open-source');
    await sql`delete from opportunities where slug = any(${slugs})`;

    expect(await syncNewOpportunities(sql)).toBe(later.length);
    const [row] = await sql`select name, organisation, editorial_status, manual_status, last_verified_at, application_url
      from opportunities where slug = 'openai-codex-for-open-source'`;
    expect(row).toMatchObject({ name: 'Codex for Open Source', organisation: 'OpenAI', editorial_status: 'published', manual_status: 'OPEN', application_url: 'https://openai.com/form/codex-for-oss/' });
    expect(row.last_verified_at.toISOString()).toBe('2026-12-22T14:00:00.000Z');
    const [{ n }] = await sql`select count(*)::int as n from opportunity_status_history h join opportunities o on o.id = h.opportunity_id where o.slug = 'openai-codex-for-open-source'`;
    expect(n).toBe(1);

    expect(await syncNewOpportunities(sql)).toBe(0);
  });

  it('does not bring back an original programme an editor removed', async () => {
    const [gone] = await sql`select count(*)::int as n from opportunities where slug = ${original.slug}`;
    expect(gone.n).toBe(0);
  });
});
