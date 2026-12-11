/**
 * E2E global setup, LOCAL database only (never runs against E2E_BASE_URL or a
 * non-local DATABASE_URL):
 *  - clears rate-limit counters so repeated runs from 127.0.0.1 don't trip the
 *    sign-up limiter (5/hour/IP);
 *  - provisions the admin test account directly in the database, the same way an
 *    operator would with `npm run admin:grant` (ADMIN_EMAILS only promotes
 *    verified emails, and local sign-ups are unverified by design).
 */
import postgres from 'postgres';
import { loadEnv } from '../../scripts/load-env.mjs';
import { hashPassword } from '../../lib/auth/password.js';

export const E2E_ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@rocnews.local';
export const E2E_ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'local-admin-password-123';

export default async function globalSetup() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url || process.env.E2E_BASE_URL) return;
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) return;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`delete from rate_limits`;
    const hash = await hashPassword(E2E_ADMIN_PASSWORD);
    await sql`
      insert into auth.users (email, encrypted_password) values (${E2E_ADMIN_EMAIL}, ${hash})
      on conflict (email) do update set encrypted_password = excluded.encrypted_password`;
    await sql`update profiles set role = 'admin', onboarded = true where lower(email) = ${E2E_ADMIN_EMAIL.toLowerCase()}`;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
