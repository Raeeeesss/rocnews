#!/usr/bin/env node
/**
 * Grant a staff role to an existing account. Requires direct database access,
 * so only operators can run it. The change is audit-logged.
 *
 *   npm run admin:grant -- --email you@example.com              # admin
 *   npm run admin:grant -- --email editor@example.com --role editor
 *   npm run admin:grant -- --email old@example.com --role reader  # revoke
 *
 * Uses DATABASE_URL_DIRECT, else DATABASE_URL (or --url <connection string>).
 */
import postgres from 'postgres';
import { loadEnv } from './load-env.mjs';

loadEnv();
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
if (args.includes('--help') || !opt('email')) {
  console.log('Usage: npm run admin:grant -- --email <address> [--role admin|editor|reader] [--url <postgres url>]');
  process.exit(args.includes('--help') ? 0 : 1);
}
const email = opt('email').trim().toLowerCase();
const role = opt('role') || 'admin';
if (!['admin', 'editor', 'reader'].includes(role)) {
  console.error(`Invalid role "${role}". Use admin, editor or reader.`);
  process.exit(1);
}
const url = opt('url') || process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set (or pass --url).');
  process.exit(1);
}

const pooled = url === process.env.DATABASE_URL && process.env.DATABASE_POOLER === 'true';
// Behind a transaction pooler: no prepared statements and no pipelining (see lib/db connectionOptions).
const sql = postgres(url, { max: 1, prepare: !pooled, ...(pooled ? { max_pipeline: 1 } : {}), onnotice: () => {} });
try {
  const [p] = await sql`select id, role from profiles where lower(email) = ${email}`;
  if (!p) {
    console.error(`No account for ${email}. The person must sign up first.`);
    process.exitCode = 1;
  } else if (p.role === role) {
    console.log(`${email} already has role "${role}".`);
  } else {
    await sql.begin(async (tx) => {
      await tx`update profiles set role = ${role} where id = ${p.id}`;
      await tx`insert into audit_logs (actor_id, action, target_type, target_id, details)
        values (null, 'user.role_set_cli', 'profile', ${p.id}, ${tx.json({ from: p.role, to: role })})`;
    });
    console.log(`${email}: ${p.role} → ${role}`);
  }
} finally {
  await sql.end({ timeout: 5 });
}
