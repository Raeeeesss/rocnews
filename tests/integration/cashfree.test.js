import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createUser, db, deleteUsers, hasTestDb } from './helpers.js';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
  headers: async () => new Headers(),
}));

const env = { PAYWALL_ENABLED: 'true', CASHFREE_APP_ID: 'app-id', CASHFREE_SECRET_KEY: 'secret-key', CASHFREE_ENV: 'sandbox' };
const DAY = 86400000;

describe.skipIf(!hasTestDb)('UPI payments in India: Cashfree (integration)', () => {
  let sql, closeDb, applyCashfreeRow, syncCashfreeCheckout, readingAccess, cf;
  const users = [];
  const saved = {};
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    for (const [k, v] of Object.entries(env)) {
      saved[k] = process.env[k];
      process.env[k] = v;
    }
    const mod = await db();
    sql = mod.getSql();
    closeDb = mod.closeDb;
    ({ applyCashfreeRow, syncCashfreeCheckout } = await import('../../lib/billing/cashfree-sync.js'));
    ({ readingAccess } = await import('../../lib/billing/access.js'));
    cf = await import('../../lib/billing/cashfree.js');
  });

  afterAll(async () => {
    await sql`delete from billing_events where id like ${`cf_${tag}%`}`;
    await deleteUsers(sql, users);
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await closeDb?.();
  });

  afterEach(() => vi.unstubAllGlobals());

  const newUser = async () => {
    const id = await createUser(sql);
    users.push(id);
    return id;
  };
  let seq = 0;
  // A distinct id each time (the time part is in seconds).
  const subId = (u) => cf.makeCashfreeId('rnm', u, new Date(Date.now() - ++seq * 1000));
  const monthly = (id, status, end) =>
    cf.rowFromSubscription({
      subscription_id: id,
      subscription_status: status,
      next_schedule_date: end ? new Date(end).toISOString() : null,
      plan_details: { plan_currency: 'INR', plan_amount: 99 },
    });
  const reader = (id) => ({ id, role: 'reader' });

  it('an unfinished checkout writes nothing, so the free trial is still there', async () => {
    const u = await newUser();
    expect(await applyCashfreeRow(sql, monthly(subId(u), 'INITIALIZED', null))).toMatchObject({ result: 'not_started' });
    expect(await applyCashfreeRow(sql, monthly(subId(u), 'LINK_EXPIRED', null))).toMatchObject({ result: 'not_started' });
    const [{ n }] = await sql`select count(*)::int as n from subscriptions where user_id = ${u}`;
    expect(n).toBe(0);
    expect((await readingAccess(reader(u))).reason).toBe('no_subscription');
  });

  it('AutoPay approved: reading opens; cancelled: reading carries on to the date paid for', async () => {
    const u = await newUser();
    const id = subId(u);
    const trialEnd = Date.now() + 7 * DAY;
    const ev = { id: `cf_${tag}_${u}_1`, type: 'SUBSCRIPTION_STATUS_CHANGED', payload: { ref: id, subscription_status: 'ACTIVE' } };
    expect(await applyCashfreeRow(sql, monthly(id, 'ACTIVE', trialEnd), ev)).toMatchObject({ result: 'applied', status: 'active' });
    const access = await readingAccess(reader(u));
    expect(access.reason).toBe('subscribed');
    expect(access.subscription).toMatchObject({ provider: 'cashfree', plan: 'monthly', status: 'active', customer_id: null });

    const [logged] = await sql`select type, user_id, payload from billing_events where id = ${ev.id}`;
    expect(logged).toMatchObject({ type: 'SUBSCRIPTION_STATUS_CHANGED', user_id: u });
    expect(logged.payload).toEqual(ev.payload);

    // Cashfree gives no next date once cancelled: the stored one (end of the trial) is kept.
    expect(await applyCashfreeRow(sql, monthly(id, 'CUSTOMER_CANCELLED', null))).toMatchObject({ result: 'updated', status: 'cancelled' });
    const after = await readingAccess(reader(u));
    expect(after.ok).toBe(true);
    expect(after.subscription.status).toBe('cancelled');
    expect(Math.abs(new Date(after.subscription.current_period_end).getTime() - trialEnd)).toBeLessThan(1000);
  });

  it('a yearly UPI payment opens reading until its date, then ends by itself', async () => {
    const u = await newUser();
    const order = (over) => ({ order_id: cf.makeCashfreeId('rnyt', u), order_status: 'PAID', order_amount: 999, order_currency: 'INR', ...over });
    expect(await applyCashfreeRow(sql, cf.rowFromOrder(order()))).toMatchObject({ result: 'applied' });
    const access = await readingAccess(reader(u));
    expect(access.reason).toBe('subscribed');
    expect(access.subscription).toMatchObject({ provider: 'cashfree', plan: 'yearly', status: 'cancelled', cancel_at_period_end: true });
    const days = (new Date(access.subscription.current_period_end).getTime() - Date.now()) / DAY;
    expect(days).toBeGreaterThan(371);
    expect(days).toBeLessThan(373);

    // A year paid long ago has ended.
    const u2 = await newUser();
    const old = cf.makeCashfreeId('rny', u2, new Date(Date.now() - 400 * DAY));
    expect(await applyCashfreeRow(sql, cf.rowFromOrder(order({ order_id: old })))).toMatchObject({ result: 'not_started' });
    expect((await readingAccess(reader(u2))).reason).toBe('no_subscription');
  });

  it('an old subscription never replaces one that still gives access', async () => {
    const u = await newUser();
    const running = subId(u);
    await applyCashfreeRow(sql, monthly(running, 'ACTIVE', Date.now() + 20 * DAY));
    // An older one that was cancelled but still has days left.
    expect(await applyCashfreeRow(sql, monthly(subId(u), 'CANCELLED', Date.now() + 5 * DAY))).toMatchObject({ result: 'superseded' });
    const [row] = await sql`select subscription_id, status from subscriptions where user_id = ${u}`;
    expect(row).toEqual({ subscription_id: running, status: 'active' });
  });

  it('two AutoPay subscriptions running at once: the older one is cancelled at Cashfree', async () => {
    const calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init) => {
        calls.push({ url, body: init.body ? JSON.parse(init.body) : null });
        return new Response('{}', { status: 200 });
      }),
    );
    const u = await newUser();
    const first = subId(u);
    const second = subId(u);
    await applyCashfreeRow(sql, monthly(first, 'ACTIVE', Date.now() + 7 * DAY));
    expect(await applyCashfreeRow(sql, monthly(second, 'ACTIVE', Date.now() + 7 * DAY))).toMatchObject({ result: 'applied', replaced: first });
    expect(calls).toEqual([{ url: `https://sandbox.cashfree.com/pg/subscriptions/${first}/manage`, body: { subscription_id: first, action: 'CANCEL' } }]);
    const [row] = await sql`select subscription_id from subscriptions where user_id = ${u}`;
    expect(row.subscription_id).toBe(second);
  });

  it('back from Cashfree: checks the reader’s own checkout, and never another account’s', async () => {
    const u = await newUser();
    const other = await newUser();
    const id = subId(u);
    const fetched = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        fetched.push(url);
        return new Response(
          JSON.stringify({ subscription_id: id, subscription_status: 'ACTIVE', next_schedule_date: new Date(Date.now() + 7 * DAY).toISOString(), plan_details: { plan_currency: 'INR', plan_amount: 99 } }),
          { status: 200 },
        );
      }),
    );
    expect(await syncCashfreeCheckout(reader(other), id)).toEqual({ result: 'not_yours', outcome: null });
    expect(fetched).toEqual([]);
    expect(await syncCashfreeCheckout(reader(u), id)).toMatchObject({ result: 'applied', status: 'active', outcome: 'paid' });
    expect(fetched).toEqual([`https://sandbox.cashfree.com/pg/subscriptions/${id}`]);
    expect((await readingAccess(reader(u))).reason).toBe('subscribed');
    expect((await readingAccess(reader(other))).reason).toBe('no_subscription');
  });

  it('back from a refused AutoPay approval: says it failed and writes nothing', async () => {
    const u = await newUser();
    const id = subId(u);
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              subscription_id: id,
              subscription_status: 'INITIALIZED',
              authorization_details: { authorization_status: 'FAILED' },
              plan_details: { plan_currency: 'INR', plan_recurring_amount: 99 },
            }),
            { status: 200 },
          ),
      ),
    );
    expect(await syncCashfreeCheckout(reader(u), id)).toMatchObject({ result: 'not_started', outcome: 'failed' });
    expect(await sql`select 1 from subscriptions where user_id = ${u}`).toHaveLength(0);
  });

  it('back from an unpaid yearly checkout: failed only when every try failed', async () => {
    const u = await newUser();
    const id = cf.makeCashfreeId('rny', u);
    const answers = {
      [`/orders/${id}`]: { order_id: id, order_status: 'ACTIVE', order_amount: 999, order_currency: 'INR' },
      [`/orders/${id}/payments`]: [{ payment_status: 'USER_DROPPED' }, { payment_status: 'FAILED' }],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => new Response(JSON.stringify(answers[new URL(url).pathname.replace(/^\/pg/, '')]), { status: 200 })),
    );
    expect(await syncCashfreeCheckout(reader(u), id)).toEqual({ result: 'not_paid', outcome: 'failed' });
    answers[`/orders/${id}/payments`] = [{ payment_status: 'PENDING' }];
    expect(await syncCashfreeCheckout(reader(u), id)).toEqual({ result: 'not_paid', outcome: 'waiting' });
    expect(await sql`select 1 from subscriptions where user_id = ${u}`).toHaveLength(0);
  });

  it('a payment for an account that no longer exists is logged without a row', async () => {
    const gone = randomUUID();
    const row = monthly(cf.makeCashfreeId('rnm', gone), 'ACTIVE', Date.now() + 7 * DAY);
    const ev = { id: `cf_${tag}_gone`, type: 'SUBSCRIPTION_STATUS_CHANGED', payload: { ref: row.subscription_id } };
    expect(await applyCashfreeRow(sql, row, ev)).toEqual({ result: 'unmatched' });
    const [logged] = await sql`select user_id from billing_events where id = ${ev.id}`;
    expect(logged.user_id).toBeNull();
  });
});
