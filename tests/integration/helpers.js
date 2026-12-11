/**
 * Integration-test database helpers. Tests run ONLY against DATABASE_URL_TEST,
 * and only if its database name ends in "_test", so a misconfigured URL can never
 * touch development or production data.
 */
import { randomUUID } from 'node:crypto';
import { loadEnv } from '../../scripts/load-env.mjs';
import { CATEGORIES } from '../../db/seed/taxonomy.js';

loadEnv();
const testUrl = process.env.DATABASE_URL_TEST;
let safe = false;
try {
  safe = Boolean(testUrl) && new URL(testUrl).pathname.replace(/^\//, '').endsWith('_test');
} catch {
  safe = false;
}
export const hasTestDb = safe;
if (safe) process.env.DATABASE_URL = testUrl;

export async function db() {
  const mod = await import('../../lib/db/index.js');
  return mod;
}

export async function ensureCategories(sql) {
  const ordered = [...CATEGORIES].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
  for (const c of ordered) {
    await sql`insert into categories (slug, name, parent_slug, sort_order) values (${c.slug}, ${c.name}, ${c.parent ?? null}, ${c.sort})
      on conflict (slug) do nothing`;
  }
}

/** Creates an auth user; the on_auth_user_created trigger creates profile + preferences. */
export async function createUser(sql, role = 'reader') {
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${`itest-${id}@example.test`})`;
  if (role !== 'reader') await sql`update profiles set role = ${role} where id = ${id}`;
  return id;
}

export async function deleteUsers(sql, ids) {
  if (ids.length) await sql`delete from auth.users where id = any(${ids})`;
}
