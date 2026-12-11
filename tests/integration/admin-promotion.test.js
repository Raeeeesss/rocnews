import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db, deleteUsers, hasTestDb } from './helpers.js';

/** ADMIN_EMAILS must only ever promote an email the auth system has verified. */
describe.skipIf(!hasTestDb)('ADMIN_EMAILS promotion', () => {
  let sql, closeDb, loadProfile;
  const email = `itest-admin-${randomUUID().slice(0, 8)}@example.test`;
  let id;

  beforeAll(async () => {
    const m = await db();
    sql = m.getSql();
    closeDb = m.closeDb;
    process.env.ADMIN_EMAILS = `someone@example.test, ${email.toUpperCase()}`;
    ({ loadProfile } = await import('../../lib/auth/index.js'));
    [{ id }] = await sql`insert into auth.users (email, email_confirmed_at) values (${email}, null) returning id`;
  });

  afterAll(async () => {
    delete process.env.ADMIN_EMAILS;
    if (!sql) return;
    await sql`delete from audit_logs where target_id = ${id}`;
    await deleteUsers(sql, [id].filter(Boolean));
    await closeDb();
  });

  it('does not promote a listed but unverified email (e.g. an unclaimed address registered by someone else)', async () => {
    const p = await loadProfile(id, email);
    expect(p.role).toBe('reader');
    const [row] = await sql`select role from profiles where id = ${id}`;
    expect(row.role).toBe('reader');
  });

  it('ignores a claimed email that differs from the account email', async () => {
    const [other] = await sql`insert into auth.users (email, email_confirmed_at) values (${`itest-${randomUUID()}@example.test`}, now()) returning id`;
    const p = await loadProfile(other.id, email); // forged/mismatched claim
    expect(p.role).toBe('reader');
    await deleteUsers(sql, [other.id]);
  });

  it('promotes once the email is verified, case-insensitively, and audit-logs it', async () => {
    await sql`update auth.users set email_confirmed_at = now() where id = ${id}`;
    const p = await loadProfile(id, email);
    expect(p.role).toBe('admin');
    const logs = await sql`select action, details from audit_logs where target_id = ${id}`;
    expect(logs).toEqual([{ action: 'user.promoted_admin', details: { via: 'ADMIN_EMAILS' } }]);
  });
});
