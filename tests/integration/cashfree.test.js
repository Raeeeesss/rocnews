import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createUser, db, deleteUsers, hasTestDb } from './helpers.js';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
  headers: async () => new Headers(),
}));

const env = { PAYWALL_ENABLED: 'true', CASHFREE_APP_ID: 'app-id', CASHFREE_SECRET_KEY: 'secret-key', CASHFREE_ENV: 'sandbox' };
const DAY = 86400000;

describe.skipIf(!hasTestDb)('payments in rupees in India: Cashfree (integration)', () => {
  let sql, closeDb, applyCashfreeRow, syncCashfreeCheckout, paymentState, readingAccess, runRenewalReminders, cf;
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
    ({ applyCashfreeRow, syncCashfreeCheckout, paymentState } = await import('../../lib/billing/cashfree-sync.js'));
    ({ readingAccess } = await import('../../lib/billing/access.js'));
    ({ runRenewalReminders } = await import('../../lib/billing/renewal-reminders.js'));
    cf = await import('../../lib/billing/cashfree.js');
  });

  afterAll(async () => {
    await sql`delete from billing_events where id like ${`cf_${tag}%`}`;
    await sql`delete from billing_events where user_id = any(${users})`;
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
  // A distinct payment each time (the id's time part is in seconds), made `ago` ms before now.
  const paid = (u, kind = 'rnp', ago = 0) => {
    const id = cf.makeCashfreeId(kind, u, new Date(Date.now() - ago - ++seq * 1000));
    return cf.rowFromOrder({ order_id: id, order_status: 'PAID', order_amount: kind.startsWith('rny') ? 999 : 99, order_currency: 'INR' });
  };
  const reader = (id) => ({ id, role: 'reader' });
  const endOf = async (u) => new Date((await sql`select current_period_end from subscriptions where user_id = ${u}`)[0].current_period_end);
  const daysFromNow = (d) => (d.getTime() - Date.now()) / DAY;

  it('a month paid opens reading for a month, then it ends by itself', async () => {
    const u = await newUser();
    const row = paid(u);
    const ev = { id: `cf_${tag}_${u}_1`, type: 'PAYMENT_SUCCESS_WEBHOOK', payload: { ref: row.subscription_id, order_status: 'PAID' } };
    expect(await applyCashfreeRow(sql, row, ev)).toMatchObject({ result: 'applied', status: 'cancelled' });
    const access = await readingAccess(reader(u));
    expect(access.reason).toBe('subscribed');
    expect(access.subscription).toMatchObject({ provider: 'cashfree', plan: 'monthly', status: 'cancelled', cancel_at_period_end: true, customer_id: null });
    expect(daysFromNow(await endOf(u))).toBeGreaterThan(27);
    expect(daysFromNow(await endOf(u))).toBeLessThan(32);
    const [logged] = await sql`select type, user_id, payload from billing_events where id = ${ev.id}`;
    expect(logged).toMatchObject({ type: 'PAYMENT_SUCCESS_WEBHOOK', user_id: u });
  });

  it('the same payment, from the webhook and from the way back, counts once', async () => {
    const u = await newUser();
    const row = paid(u, 'rnpt');
    expect((await applyCashfreeRow(sql, row)).result).toBe('applied');
    const end = await endOf(u);
    expect(daysFromNow(end)).toBeGreaterThan(34); // a month and the 7 free days
    for (let i = 0; i < 3; i += 1) expect((await applyCashfreeRow(sql, row)).result).toBe('updated');
    expect((await endOf(u)).getTime()).toBe(end.getTime());
  });

  it('paying again while still reading adds the new time after the end, so no day is lost', async () => {
    const u = await newUser();
    await applyCashfreeRow(sql, paid(u, 'rnp', 20 * DAY)); // a month paid 20 days ago: about 10 days left
    const first = await endOf(u);
    expect(daysFromNow(first)).toBeLessThan(12);
    expect(await applyCashfreeRow(sql, paid(u, 'rnp'))).toMatchObject({ result: 'extended' });
    const second = await endOf(u);
    expect(second.getTime()).toBe(cf.addMonths(first, 1).getTime());
    // A year on top: 365 more days after that.
    await applyCashfreeRow(sql, paid(u, 'rny'));
    expect((await endOf(u)).getTime()).toBe(second.getTime() + 365 * DAY);
    const [row] = await sql`select plan from subscriptions where user_id = ${u}`;
    expect(row.plan).toBe('yearly');
  });

  it('after the paid time ended, a new payment counts from when it was made', async () => {
    const u = await newUser();
    await sql`insert into subscriptions (user_id, provider, subscription_id, product_id, plan, status, cancel_at_period_end, current_period_end)
              values (${u}, 'cashfree', ${cf.makeCashfreeId('rnp', u, new Date(Date.now() - 40 * DAY))}, 'cashfree_upi_monthly', 'monthly', 'cancelled', true, ${new Date(Date.now() - 9 * DAY)})`;
    expect((await readingAccess(reader(u))).reason).toBe('lapsed');
    expect(await applyCashfreeRow(sql, paid(u, 'rnp'))).toMatchObject({ result: 'applied' });
    expect(daysFromNow(await endOf(u))).toBeGreaterThan(27);
    expect(daysFromNow(await endOf(u))).toBeLessThan(32);
  });

  it('a payment whose time is already over writes nothing', async () => {
    const u = await newUser();
    expect(await applyCashfreeRow(sql, paid(u, 'rny', 400 * DAY))).toMatchObject({ result: 'not_started' });
    expect((await readingAccess(reader(u))).reason).toBe('no_subscription');
  });

  it('a card subscription that still gives access is never replaced', async () => {
    const u = await newUser();
    await sql`insert into subscriptions (user_id, provider, customer_id, subscription_id, product_id, plan, status, current_period_end)
              values (${u}, 'dodo', 'cus_1', ${`sub_${tag}`}, 'prod_1', 'monthly', 'active', ${new Date(Date.now() + 20 * DAY)})`;
    expect(await applyCashfreeRow(sql, paid(u))).toMatchObject({ result: 'superseded' });
    const [row] = await sql`select provider, subscription_id from subscriptions where user_id = ${u}`;
    expect(row).toEqual({ provider: 'dodo', subscription_id: `sub_${tag}` });
  });

  it('back from Cashfree: checks the reader’s own payment, and never another account’s', async () => {
    const u = await newUser();
    const other = await newUser();
    const id = cf.makeCashfreeId('rnp', u);
    const fetched = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        fetched.push(url);
        return new Response(JSON.stringify({ order_id: id, order_status: 'PAID', order_amount: 99, order_currency: 'INR' }), { status: 200 });
      }),
    );
    expect(await syncCashfreeCheckout(reader(other), id)).toEqual({ result: 'not_yours', outcome: null });
    expect(await paymentState(reader(other), id)).toBeNull();
    expect(fetched).toEqual([]);
    expect(await syncCashfreeCheckout(reader(u), id)).toMatchObject({ result: 'applied', outcome: 'paid' });
    expect(fetched).toEqual([`https://sandbox.cashfree.com/pg/orders/${id}`]);
    expect((await readingAccess(reader(u))).reason).toBe('subscribed');
    expect((await readingAccess(reader(other))).reason).toBe('no_subscription');
    // Counted: asking again needs no call to Cashfree.
    expect(await paymentState(reader(u), id)).toBe('paid');
    expect(fetched).toHaveLength(1);
  });

  it('paying for more time: the reader can read already, but this payment is "waiting" until it is through', async () => {
    const u = await newUser();
    await applyCashfreeRow(sql, paid(u));
    const id = cf.makeCashfreeId('rnp', u);
    const answers = {
      [`/orders/${id}`]: { order_id: id, order_status: 'ACTIVE', order_amount: 99, order_currency: 'INR' },
      [`/orders/${id}/payments`]: [],
    };
    vi.stubGlobal('fetch', vi.fn(async (url) => new Response(JSON.stringify(answers[new URL(url).pathname.replace(/^\/pg/, '')]), { status: 200 })));
    expect(await paymentState(reader(u), id)).toBe('waiting');
    answers[`/orders/${id}`].order_status = 'PAID';
    expect(await paymentState(reader(u), id)).toBe('paid');
    expect(daysFromNow(await endOf(u))).toBeGreaterThan(56);
  });

  it('back from an unpaid checkout: failed only when every try failed', async () => {
    const u = await newUser();
    const id = cf.makeCashfreeId('rny', u);
    const answers = {
      [`/orders/${id}`]: { order_id: id, order_status: 'ACTIVE', order_amount: 999, order_currency: 'INR' },
      [`/orders/${id}/payments`]: [{ payment_status: 'USER_DROPPED' }, { payment_status: 'FAILED' }],
    };
    vi.stubGlobal('fetch', vi.fn(async (url) => new Response(JSON.stringify(answers[new URL(url).pathname.replace(/^\/pg/, '')]), { status: 200 })));
    expect(await syncCashfreeCheckout(reader(u), id)).toEqual({ result: 'not_paid', outcome: 'failed' });
    answers[`/orders/${id}/payments`] = [{ payment_status: 'PENDING' }];
    expect(await syncCashfreeCheckout(reader(u), id)).toEqual({ result: 'not_paid', outcome: 'waiting' });
    expect(await sql`select 1 from subscriptions where user_id = ${u}`).toHaveLength(0);
  });

  it('a payment for an account that no longer exists is logged without a row', async () => {
    const row = paid(randomUUID());
    const ev = { id: `cf_${tag}_gone`, type: 'PAYMENT_SUCCESS_WEBHOOK', payload: { ref: row.subscription_id } };
    expect(await applyCashfreeRow(sql, row, ev)).toEqual({ result: 'unmatched' });
    const [logged] = await sql`select user_id from billing_events where id = ${ev.id}`;
    expect(logged.user_id).toBeNull();
  });

  it('reminds a reader whose paid time ends within 3 days, once, and not one with time left', async () => {
    const soon = await newUser();
    const later = await newUser();
    await applyCashfreeRow(sql, paid(soon, 'rnp', 29 * DAY)); // ends in about 1–2 days
    await applyCashfreeRow(sql, paid(later));
    await runRenewalReminders();
    await runRenewalReminders();
    const notes = await sql`select user_id, kind, title, url, dedupe_key from notifications where user_id = any(${[soon, later]})`;
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ user_id: soon, kind: 'system', url: '/subscribe?pay=upi&renew=1' });
    expect(notes[0].dedupe_key).toMatch(/^renew:rnp_/);
  });
});
