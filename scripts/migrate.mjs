#!/usr/bin/env node
/**
 * Applies SQL migrations in db/migrations in lexical order, once each.
 * On a standalone Postgres (no Supabase `auth` schema) it first applies
 * db/bootstrap/standalone.sql so the same migrations run everywhere.
 *
 *   npm run db:migrate                 # uses DATABASE_URL_DIRECT or DATABASE_URL
 *   node scripts/migrate.mjs --url postgres://…
 */
import postgres from 'postgres';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv } from './load-env.mjs';

loadEnv();

export async function migrate(url, { log = console.log } = {}) {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const [{ exists: hasAuth }] = await sql`
      select exists (select 1 from information_schema.tables where table_schema = 'auth' and table_name = 'users') as exists`;
    if (!hasAuth) {
      log('[migrate] standalone Postgres detected: applying db/bootstrap/standalone.sql');
      await sql.unsafe(readFileSync(path.resolve('db/bootstrap/standalone.sql'), 'utf8'));
    }

    await sql`create table if not exists public.schema_migrations (
      version text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`;

    const dir = path.resolve('db/migrations');
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const applied = new Map((await sql`select version, checksum from public.schema_migrations`).map((r) => [r.version, r.checksum]));

    let count = 0;
    for (const file of files) {
      const body = readFileSync(path.join(dir, file), 'utf8');
      const checksum = createHash('sha256').update(body).digest('hex');
      if (applied.has(file)) {
        if (applied.get(file) !== checksum) {
          log(`[migrate] WARNING: ${file} changed after being applied. Create a new migration instead of editing it.`);
        }
        continue;
      }
      log(`[migrate] applying ${file}`);
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`insert into public.schema_migrations (version, checksum) values (${file}, ${checksum})`;
      });
      count++;
    }
    log(`[migrate] done (${count} applied, ${files.length - count} already up to date)`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const flag = process.argv.indexOf('--url');
  const url = flag > -1 ? process.argv[flag + 1] : process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
  if (!url) {
    console.error('[migrate] DATABASE_URL is not set');
    process.exit(1);
  }
  migrate(url).catch((err) => {
    console.error('[migrate] failed:', err.message);
    process.exit(1);
  });
}
