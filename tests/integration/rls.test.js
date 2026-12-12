import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createUser, db, deleteUsers, ensureCategories, hasTestDb } from './helpers.js';

describe.skipIf(!hasTestDb)('Row Level Security (enforced by Postgres)', () => {
  let sql, withUser, asAnon, closeDb;
  let alice, bob, editor;
  let aliceCollection, draftStoryId, publishedStoryId, sourceId;

  beforeAll(async () => {
    ({ getSql: sql, withUser, asAnon, closeDb } = await db());
    sql = sql();
    await ensureCategories(sql);
    alice = await createUser(sql);
    bob = await createUser(sql);
    editor = await createUser(sql, 'editor');

    [{ id: aliceCollection }] = await withUser(alice, (tx) => tx`insert into collections (user_id, name) values (${alice}, 'Alice private') returning id`);
    await withUser(alice, (tx) => tx`insert into bookmarks (user_id, item_type, item_id, note) values (${alice}, 'story', ${randomUUID()}, 'secret note')`);
    await sql`insert into notifications (user_id, kind, title, dedupe_key) values (${alice}, 'system', 'For Alice only', ${`itest-${randomUUID()}`})`;

    [{ id: sourceId }] = await sql`insert into sources (slug, name, publisher, kind, tier, default_category)
      values (${`itest-rls-${randomUUID().slice(0, 8)}`}, 'RLS test', 'RLS Pub', 'manual', 2, 'industry') returning id`;
    const mk = async (status) => {
      const [s] = await sql`insert into stories (slug, headline, title_norm, category, first_published_at, last_source_at, status)
        values (${`itest-${randomUUID()}`}, ${`Story ${status}`}, 'story', 'industry', now(), now(), ${status}) returning id`;
      return s.id;
    };
    draftStoryId = await mk('draft');
    publishedStoryId = await mk('published');
  });

  afterAll(async () => {
    if (!sql) return;
    await sql`delete from stories where id = any(${[draftStoryId, publishedStoryId].filter(Boolean)})`;
    if (sourceId) await sql`delete from sources where id = ${sourceId}`;
    await sql`delete from corrections_reports where message like 'itest:%'`;
    await deleteUsers(sql, [alice, bob, editor].filter(Boolean));
    await closeDb();
  });

  it('a user sees only their own collections, bookmarks, preferences and profile', async () => {
    const r = await withUser(bob, async (tx) => ({
      collections: await tx`select id from collections where id = ${aliceCollection}`,
      allCollections: await tx`select id from collections`,
      bookmarks: await tx`select * from bookmarks`,
      prefs: await tx`select user_id from user_preferences`,
      profiles: await tx`select id from profiles`,
      notifications: await tx`select id from notifications`,
    }));
    expect(r.collections).toHaveLength(0);
    expect(r.allCollections).toHaveLength(0);
    expect(r.bookmarks).toHaveLength(0);
    expect(r.prefs.map((p) => p.user_id)).toEqual([bob]);
    expect(r.profiles.map((p) => p.id)).toEqual([bob]);
    expect(r.notifications).toHaveLength(0);

    const mine = await withUser(alice, (tx) => tx`select id from collections`);
    expect(mine.map((c) => c.id)).toEqual([aliceCollection]);
  });

  it("another user cannot modify or delete someone else's rows", async () => {
    const upd = await withUser(bob, (tx) => tx`update collections set name = 'pwned' where id = ${aliceCollection}`);
    const del = await withUser(bob, (tx) => tx`delete from collections where id = ${aliceCollection}`);
    expect(upd.count).toBe(0);
    expect(del.count).toBe(0);
    const [c] = await sql`select name from collections where id = ${aliceCollection}`;
    expect(c.name).toBe('Alice private');
  });

  it("inserting rows owned by someone else, or into their collection, is rejected", async () => {
    await expect(withUser(bob, (tx) => tx`insert into collections (user_id, name) values (${alice}, 'forged')`)).rejects.toThrow(/row-level security/);
    await expect(
      withUser(bob, (tx) => tx`insert into collection_items (collection_id, item_type, item_id) values (${aliceCollection}, 'story', ${randomUUID()})`)
    ).rejects.toThrow(/row-level security/);
    await expect(withUser(bob, (tx) => tx`insert into notifications (user_id, kind, title, dedupe_key) values (${bob}, 'system', 'x', 'x')`)).rejects.toThrow(/permission denied/);
  });

  it('users cannot grant themselves a role', async () => {
    await expect(withUser(bob, (tx) => tx`update profiles set role = 'admin' where id = ${bob}`)).rejects.toThrow(/permission denied/);
    const ok = await withUser(bob, (tx) => tx`update profiles set display_name = 'Bob' where id = ${bob}`);
    expect(ok.count).toBe(1);
  });

  it('the public key reads nothing; users cannot read drafts; staff can', async () => {
    await expect(asAnon((tx) => tx`select id from stories where id = ${publishedStoryId}`)).rejects.toThrow(/permission denied/);
    const published = await withUser(bob, (tx) => tx`select id from stories where id = any(${[draftStoryId, publishedStoryId]})`);
    expect(published.map((s) => s.id)).toEqual([publishedStoryId]);
    const user = await withUser(bob, (tx) => tx`select id from stories where id = ${draftStoryId}`);
    expect(user).toHaveLength(0);
    const staff = await withUser(editor, (tx) => tx`select id from stories where id = ${draftStoryId}`);
    expect(staff).toHaveLength(1);
  });

  it('internal tables are inaccessible to anon and authenticated roles', async () => {
    for (const table of ['raw_items', 'audit_logs', 'rate_limits', 'job_runs', 'opportunity_candidates', 'corrections_reports']) {
      await expect(asAnon((tx) => tx`select 1 from ${tx(table)} limit 1`)).rejects.toThrow(/permission denied/);
      await expect(withUser(bob, (tx) => tx`select 1 from ${tx(table)} limit 1`)).rejects.toThrow(/permission denied/);
    }
    await expect(asAnon((tx) => tx`select etag, last_error from sources limit 1`)).rejects.toThrow(/permission denied/);
    await expect(asAnon((tx) => tx`select public.hit_rate_limit('k', 60, 1)`)).rejects.toThrow(/permission denied/);
  });

  it('members can file a correction report, but cannot pre-resolve it or impersonate a user', async () => {
    const ok = await withUser(bob, (tx) => tx`insert into corrections_reports (kind, message, user_id) values ('general', 'itest: member report body', ${bob})`);
    expect(ok.count).toBe(1);
    await expect(
      withUser(bob, (tx) => tx`insert into corrections_reports (kind, message, user_id) values ('general', 'itest: impersonation', ${alice})`)
    ).rejects.toThrow(/row-level security/);
    await expect(
      withUser(bob, (tx) => tx`insert into corrections_reports (kind, message, status) values ('general', 'itest: pre-resolved', 'resolved')`)
    ).rejects.toThrow(/permission denied/);
    // The public key cannot write either: signed-out reports go through the server (app/actions/feedback.js).
    await expect(asAnon((tx) => tx`insert into corrections_reports (kind, message) values ('general', 'itest: anon report body')`)).rejects.toThrow(/permission denied/);
  });
});
