import postgres from 'postgres';

/**
 * Database access.
 *
 * - `sql`: the privileged server connection (table owner / service role).
 *   Used for public content reads (always filtered to published rows in SQL),
 *   ingestion jobs and staff operations guarded by `requireRole`.
 * - `withUser(userId, fn)`: runs `fn` in a transaction as Postgres role
 *   `authenticated` with JWT claims set, so Row Level Security policies are
 *   ENFORCED by the database for all user-owned data.
 * - `asAnon(fn)`: same, as role `anon` (used in tests and for defence in depth).
 */

const g = globalThis;

export function getSql() {
  if (!g.__rocnewsSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set. See .env.example.');
    g.__rocnewsSql = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX || (process.env.VERCEL ? 3 : 10)),
      // Transaction poolers (Supabase Supavisor port 6543) don't support prepared statements.
      prepare: process.env.DATABASE_POOLER !== 'true',
      idle_timeout: 20,
      connect_timeout: 10,
      transform: { undefined: null },
      onnotice: () => {},
    });
  }
  return g.__rocnewsSql;
}

/** Tagged-template proxy so modules can `import { sql }` without connecting at import time. */
export const sql = new Proxy(function rocnewsSql() {}, {
  apply(_target, _this, args) {
    return getSql()(...args);
  },
  get(_target, prop) {
    const real = getSql();
    const value = real[prop];
    return typeof value === 'function' ? value.bind(real) : value;
  },
});

export async function withUser(userId, fn) {
  if (!userId) throw new Error('withUser requires a user id');
  return getSql().begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: 'authenticated' })}, true)`;
    await tx.unsafe('set local role authenticated');
    return fn(tx);
  });
}

export async function asAnon(fn) {
  return getSql().begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ role: 'anon' })}, true)`;
    await tx.unsafe('set local role anon');
    return fn(tx);
  });
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function closeDb() {
  if (g.__rocnewsSql) {
    await g.__rocnewsSql.end({ timeout: 5 });
    g.__rocnewsSql = undefined;
  }
}
