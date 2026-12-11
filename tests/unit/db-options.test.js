import { describe, expect, it } from 'vitest';
import { connectionOptions } from '@/lib/db/index.js';

describe('connectionOptions (postgres.js settings)', () => {
  it('behind a transaction pooler: no prepared statements and no pipelining', () => {
    // Supavisor answers only the first pipelined query; the rest hang forever.
    const o = connectionOptions({ DATABASE_POOLER: 'true', VERCEL: '1' });
    expect(o.prepare).toBe(false);
    expect(o.max_pipeline).toBe(1);
    expect(o.max).toBe(3);
  });

  it('direct connection: prepared statements and default pipelining', () => {
    const o = connectionOptions({});
    expect(o.prepare).toBe(true);
    expect(o.max_pipeline).toBeUndefined();
    expect(o.max).toBe(10);
  });

  it('DATABASE_POOL_MAX overrides the pool size', () => {
    expect(connectionOptions({ DATABASE_POOL_MAX: '7', VERCEL: '1' }).max).toBe(7);
  });
});
