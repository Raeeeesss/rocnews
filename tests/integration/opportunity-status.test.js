import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, hasTestDb } from './helpers.js';
import { MANUAL_STATUSES, effectiveStatus } from '../../lib/opportunities/status.js';

/** The JS status function and the SQL function used by opportunity_view must agree. */
describe.skipIf(!hasTestDb)('opportunity status: SQL ↔ JS parity', () => {
  let sql, closeDb;
  beforeAll(async () => {
    const m = await db();
    sql = m.getSql();
    closeDb = m.closeDb;
  });
  afterAll(async () => closeDb?.());

  it('agrees on every combination, including 7-day and "now" boundaries', async () => {
    const now = new Date('2026-12-11T12:00:00.000Z');
    const at = (days) => (days === null ? null : new Date(now.getTime() + days * 86400000));
    const offsets = [null, -30, -1, 0, 0.5, 7, 7.001, 30];
    const cases = [];
    for (const manual of MANUAL_STATUSES)
      for (const opens of [null, -5, 0, 3])
        for (const next of offsets)
          for (const last of offsets)
            for (const rolling of [false, true]) {
              // Realistic data only: next is the earliest future deadline, last is the latest deadline overall.
              if (next !== null && (next <= 0 || last === null || last < next)) continue;
              if (next === null && last !== null && last > 0) continue;
              cases.push({ manual, opensAt: at(opens), nextDeadline: at(next), lastDeadline: at(last), rolling });
            }
    expect(cases.length).toBeGreaterThan(300);

    const rows = await sql`
      select i, public.opportunity_effective_status(c.manual, c.opens, c.next, c.last, c.rolling, ${now}) as status
      from jsonb_to_recordset(${sql.json(cases.map((c, i) => ({ i, manual: c.manual, opens: c.opensAt, next: c.nextDeadline, last: c.lastDeadline, rolling: c.rolling })))})
        as c(i int, manual text, opens timestamptz, next timestamptz, last timestamptz, rolling boolean)
      order by i`;
    const mismatches = rows
      .map((r) => ({ c: cases[r.i], sql: r.status, js: effectiveStatus({ ...cases[r.i], now }) }))
      .filter((x) => x.sql !== x.js);
    expect(mismatches).toEqual([]);
  });
});
