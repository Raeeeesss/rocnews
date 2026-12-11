#!/usr/bin/env node
/**
 * Starts a local, persistent PostgreSQL 17 server (no Docker required) using
 * the embedded-postgres binaries. Data lives in ./.localdb (git-ignored).
 *
 *   npm run db:local          # start and keep running (Ctrl+C to stop)
 *
 * Creates databases `rocnews` (app) and `rocnews_test` (integration tests).
 * Development only. Production uses Supabase Postgres.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.LOCAL_DB_PORT || 54329);
const dataDir = path.resolve(process.cwd(), '.localdb');
const firstRun = !existsSync(path.join(dataDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
  // Force UTF-8 regardless of the OS locale (Windows defaults to WIN1252).
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
});

async function main() {
  if (firstRun) {
    console.log('[db:local] initialising data directory', dataDir);
    await pg.initialise();
  }
  await pg.start();
  for (const db of ['rocnews', 'rocnews_test']) {
    try {
      await pg.createDatabase(db);
      console.log(`[db:local] created database ${db}`);
    } catch (err) {
      if (!String(err?.message || err).includes('already exists')) throw err;
    }
  }
  console.log(`[db:local] PostgreSQL ready on postgres://postgres:postgres@127.0.0.1:${PORT}/rocnews`);
  console.log('[db:local] Press Ctrl+C to stop.');
}

async function shutdown() {
  console.log('\n[db:local] stopping…');
  try {
    await pg.stop();
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch(async (err) => {
  console.error('[db:local] failed:', err);
  try { await pg.stop(); } catch {}
  process.exit(1);
});

// Keep the process alive.
setInterval(() => {}, 1 << 30);
