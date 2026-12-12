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
 * - `asAnon(fn)`: same, as role `anon`. Tests only: since migration 0008 the
 *   public role can touch nothing, so the app never uses it.
 */

const g = globalThis;

/**
 * postgres.js options for the current environment.
 *
 * Behind a transaction pooler (Supabase Supavisor, port 6543; DATABASE_POOLER=true):
 * - no prepared statements (the pooler hands each transaction to any backend);
 * - no query pipelining. postgres.js normally sends queued queries down one
 *   connection without waiting for replies; Supavisor answers only the first,
 *   the rest never resolve, and every request sharing the pool hangs. Measured
 *   on Supabase: 30 concurrent queries on 3 connections, 3 completed and 27
 *   hung; with max_pipeline 1 all 30 completed in about a second.
 */
export function connectionOptions(env = process.env) {
  const pooled = env.DATABASE_POOLER === 'true';
  return {
    max: Number(env.DATABASE_POOL_MAX || (env.VERCEL ? 3 : 10)),
    prepare: !pooled,
    ...(pooled ? { max_pipeline: 1 } : {}),
    idle_timeout: 20,
    connect_timeout: 10,
    transform: { undefined: null },
    onnotice: () => {},
  };
}

export function getSql() {
  if (!g.__rocnewsSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set. See .env.example.');
    g.__rocnewsSql = postgres(url, connectionOptions());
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
