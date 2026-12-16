import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  CashfreeError,
  addMonths,
  createCashfreeOrder,
  indiaPlans,
  makeCashfreeId,
  normalizeIndianMobile,
  orderOutcome,
  paidUntil,
  parseCashfreeId,
  referenceFromEvent,
  rowFromOrder,
  verifyCashfreeWebhook,
} from '../../lib/billing/cashfree.js';
import { INDIA_PLANS, isPaidAhead, planDetails } from '../../lib/billing/plans.js';
import { renewalReminder } from '../../lib/billing/renewal-reminders.js';
import { cashfreeConfigured } from '../../lib/env.js';
import { upiFaq } from '../../lib/billing/upi-faq.js';

const USER = '7d0f4b8e-2c55-4b4e-9a53-2f7f1f0c6a11';
const NOW = new Date('2026-12-16T10:00:00Z');

describe('our Cashfree ids', () => {
  it('carry the user and the time, and fit Cashfree’s 45-character order id', () => {
    for (const kind of ['rnp', 'rnpt', 'rny', 'rnyt']) {
      const id = makeCashfreeId(kind, USER, NOW);
      expect(id.length).toBeLessThanOrEqual(45);
      expect(id).toMatch(/^[a-z0-9_]+$/);
      const ref = parseCashfreeId(id);
      expect(ref.userId).toBe(USER);
      expect(ref.createdAt.toISOString()).toBe(NOW.toISOString());
    }
  });

  it('say what they are for', () => {
    expect(parseCashfreeId(makeCashfreeId('rnp', USER, NOW))).toMatchObject({ plan: 'monthly', bonus: false });
    expect(parseCashfreeId(makeCashfreeId('rnpt', USER, NOW))).toMatchObject({ plan: 'monthly', bonus: true });
    expect(parseCashfreeId(makeCashfreeId('rny', USER, NOW))).toMatchObject({ plan: 'yearly', bonus: false });
    expect(parseCashfreeId(makeCashfreeId('rnyt', USER, NOW))).toMatchObject({ plan: 'yearly', bonus: true });
  });

  it('refuse anything else (another product on the same account, or the AutoPay ids never used)', () => {
    for (const id of ['order_123', 'rnp_123_abc', 'rnx_7d0f4b8e2c554b4e9a532f7f1f0c6a11_abc', 'rnm_7d0f4b8e2c554b4e9a532f7f1f0c6a11_abc', '', null, `rnp_${'g'.repeat(32)}_abc`]) {
      expect(parseCashfreeId(id)).toBeNull();
    }
    expect(() => makeCashfreeId('rnp', 'not-a-user', NOW)).toThrow();
    expect(() => makeCashfreeId('rnm', USER, NOW)).toThrow();
  });
});

describe('normalizeIndianMobile', () => {
  it.each([
    ['9876543210', '9876543210'],
    ['+91 98765 43210', '9876543210'],
    ['919876543210', '9876543210'],
    ['09876543210', '9876543210'],
    ['0091-9876543210', '9876543210'],
    ['(987) 654-3210', '9876543210'],
  ])('%s → %s', (input, out) => expect(normalizeIndianMobile(input)).toBe(out));

  it.each(['', '12345', '5876543210', '98765432101', 'abcdefghij', null])('refuses %s', (input) => {
    expect(normalizeIndianMobile(input)).toBeNull();
  });
});

describe('addMonths', () => {
  it('keeps the day, or the month’s last day', () => {
    expect(addMonths(new Date('2026-12-16T10:00:00Z'), 1).toISOString()).toBe('2027-01-16T10:00:00.000Z');
    expect(addMonths(new Date('2027-01-31T10:00:00Z'), 1).toISOString()).toBe('2027-02-28T10:00:00.000Z');
  });
});

describe('paidUntil', () => {
  it('a month, a year, and the free days on a first subscription', () => {
    expect(paidUntil('monthly', NOW).toISOString()).toBe('2027-01-16T10:00:00.000Z');
    expect(paidUntil('monthly', NOW, { bonus: true }).toISOString()).toBe('2027-01-23T10:00:00.000Z');
    expect(paidUntil('yearly', NOW).toISOString()).toBe('2027-12-16T10:00:00.000Z');
    expect(paidUntil('yearly', NOW, { bonus: true }).toISOString()).toBe('2027-12-23T10:00:00.000Z');
  });
});

describe('Cashfree order → our row', () => {
  const order = (over = {}) => ({ order_id: makeCashfreeId('rny', USER, NOW), order_status: 'PAID', order_amount: 999, order_currency: 'INR', ...over });

  it('a paid year ends 365 days after the order, and nothing renews', () => {
    const row = rowFromOrder(order());
    expect(row).toMatchObject({ userId: USER, plan: 'yearly', status: 'cancelled', cancel_at_period_end: true, product_id: 'cashfree_upi_yearly', bonus: false });
    expect(row.paid_at.toISOString()).toBe(NOW.toISOString());
    expect(row.current_period_end.toISOString()).toBe('2027-12-16T10:00:00.000Z');
  });

  it('a paid month ends the same day next month, and nothing renews', () => {
    const row = rowFromOrder(order({ order_id: makeCashfreeId('rnp', USER, NOW), order_amount: 99 }));
    expect(row).toMatchObject({ plan: 'monthly', status: 'cancelled', cancel_at_period_end: true, product_id: 'cashfree_upi_monthly' });
    expect(row.current_period_end.toISOString()).toBe('2027-01-16T10:00:00.000Z');
    expect(rowFromOrder(order({ order_id: makeCashfreeId('rnpt', USER, NOW), order_amount: 99 })).current_period_end.toISOString()).toBe('2027-01-23T10:00:00.000Z');
  });

  it('a first subscription gets the 7 free days on top', () => {
    expect(rowFromOrder(order({ order_id: makeCashfreeId('rnyt', USER, NOW) })).current_period_end.toISOString()).toBe('2027-12-23T10:00:00.000Z');
  });

  it('nothing until it is paid in full, in rupees', () => {
    expect(rowFromOrder(order({ order_status: 'ACTIVE' }))).toBeNull();
    expect(rowFromOrder(order({ order_status: 'EXPIRED' }))).toBeNull();
    expect(rowFromOrder(order({ order_amount: 99 }))).toBeNull();
    expect(rowFromOrder(order({ order_currency: 'USD' }))).toBeNull();
    expect(rowFromOrder(order({ order_id: 'order_123' }))).toBeNull();
    expect(rowFromOrder(order({ order_id: makeCashfreeId('rnp', USER, NOW), order_amount: 50 }))).toBeNull();
  });

  it('shows as paid ahead, in rupees', () => {
    expect(isPaidAhead({ provider: 'cashfree', plan: 'yearly' })).toBe(true);
    expect(isPaidAhead({ provider: 'cashfree', plan: 'monthly' })).toBe(true);
    expect(planDetails({ provider: 'cashfree', plan: 'yearly' })).toBe(INDIA_PLANS.yearly);
    expect(planDetails({ provider: 'cashfree', plan: 'monthly' }).price).toBe('₹99');
    expect(planDetails({ provider: 'dodo', plan: 'yearly' }).price).toBe('$10');
    expect(isPaidAhead({ provider: 'dodo', plan: 'yearly' })).toBe(false);
  });
});

describe('did the payment go through?', () => {
  it('paid, ran out, every try failed, or still open', () => {
    expect(orderOutcome({ order_status: 'PAID' })).toBe('paid');
    expect(orderOutcome({ order_status: 'EXPIRED' })).toBe('failed');
    expect(orderOutcome({ order_status: 'ACTIVE' }, [{ payment_status: 'FAILED' }, { payment_status: 'USER_DROPPED' }])).toBe('failed');
    expect(orderOutcome({ order_status: 'ACTIVE' }, [{ payment_status: 'FAILED' }, { payment_status: 'PENDING' }])).toBe('waiting');
    expect(orderOutcome({ order_status: 'ACTIVE' }, [])).toBe('waiting');
    expect(orderOutcome({ order_status: 'ACTIVE' })).toBe('waiting');
  });
});

describe('verifyCashfreeWebhook', () => {
  const secret = 'cf_test_secret';
  const body = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: 'x' } } });
  const signed = (ts, raw = body, key = secret) => new Headers({ 'x-webhook-timestamp': String(ts), 'x-webhook-signature': createHmac('sha256', key).update(String(ts) + raw).digest('base64') });
  const now = NOW.getTime();

  it('accepts a correctly signed event (millisecond or second timestamps)', () => {
    expect(verifyCashfreeWebhook(body, signed(now), { secret, now }).type).toBe('PAYMENT_SUCCESS_WEBHOOK');
    expect(verifyCashfreeWebhook(body, signed(Math.floor(now / 1000)), { secret, now }).type).toBe('PAYMENT_SUCCESS_WEBHOOK');
  });

  it('refuses a changed body, the wrong key, missing headers or an old timestamp', () => {
    expect(() => verifyCashfreeWebhook(body.replace('x', 'y'), signed(now), { secret, now })).toThrow();
    expect(() => verifyCashfreeWebhook(body, signed(now, body, 'other'), { secret, now })).toThrow();
    expect(() => verifyCashfreeWebhook(body, new Headers(), { secret, now })).toThrow();
    expect(() => verifyCashfreeWebhook(body, signed(now - 2 * 24 * 60 * 60 * 1000), { secret, now })).toThrow();
    expect(() => verifyCashfreeWebhook(body, signed(now), { secret: '', now })).toThrow();
  });
});

describe('referenceFromEvent', () => {
  const monthId = makeCashfreeId('rnp', USER, NOW);
  const yearId = makeCashfreeId('rny', USER, NOW);
  it('finds our payment', () => {
    expect(referenceFromEvent({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: monthId } } }).id).toBe(monthId);
    expect(referenceFromEvent({ type: 'PAYMENT_FAILED_WEBHOOK', data: { order: { order_id: yearId } } }).id).toBe(yearId);
  });
  it('ignores other ids and subscription events', () => {
    expect(referenceFromEvent({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: 'order_1' } } })).toBeNull();
    expect(referenceFromEvent({ type: 'SUBSCRIPTION_STATUS_CHANGED', data: { order: { order_id: monthId } } })).toBeNull();
    expect(referenceFromEvent({})).toBeNull();
  });
});

describe('when UPI is open', () => {
  afterEach(() => vi.unstubAllEnvs());
  const keys = () => {
    vi.stubEnv('CASHFREE_APP_ID', 'app');
    vi.stubEnv('CASHFREE_SECRET_KEY', 'secret');
  };

  it('only with both keys', () => {
    vi.stubEnv('CASHFREE_APP_ID', '');
    vi.stubEnv('CASHFREE_SECRET_KEY', '');
    expect(cashfreeConfigured()).toBe(false);
    expect(indiaPlans()).toEqual([]);
    keys();
    expect(cashfreeConfigured()).toBe(true);
    expect(indiaPlans().map((p) => p.key)).toEqual(['monthly', 'yearly']);
  });

  it('never with sandbox keys on the production site, unless a test is allowed', () => {
    keys();
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('CASHFREE_ENV', 'sandbox');
    expect(cashfreeConfigured()).toBe(false);
    vi.stubEnv('CASHFREE_ALLOW_TEST_PAYMENTS', 'true');
    expect(cashfreeConfigured()).toBe(true);
    vi.stubEnv('CASHFREE_ALLOW_TEST_PAYMENTS', '');
    vi.stubEnv('CASHFREE_ENV', 'production');
    expect(cashfreeConfigured()).toBe(true);
  });

  it('both plans, whatever the old CASHFREE_PLANS switch still says', () => {
    keys();
    vi.stubEnv('CASHFREE_PLANS', 'yearly');
    expect(indiaPlans().map((p) => p.key)).toEqual(['monthly', 'yearly']);
  });
});

describe('what RocNews sends to Cashfree', () => {
  const sent = [];
  const user = { id: USER, email: 'reader@example.test', displayName: 'Reader' };
  beforeEach(() => {
    sent.length = 0;
    vi.stubEnv('CASHFREE_APP_ID', 'app-id');
    vi.stubEnv('CASHFREE_SECRET_KEY', 'secret-key');
    vi.stubEnv('CASHFREE_ENV', 'sandbox');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.rocnews.org');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init) => {
        sent.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
        return new Response(JSON.stringify({ payment_session_id: 'pay_session_1' }), { status: 200 });
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('a month: one payment of ₹99 that expires in an hour, with the way back and the webhook address', async () => {
    const made = await createCashfreeOrder({ user, phone: '9876543210', plan: 'monthly', bonus: true, fromApp: true, now: NOW });
    expect(made.sessionId).toBe('pay_session_1');
    const { url, init, body } = sent[0];
    expect(url).toBe('https://sandbox.cashfree.com/pg/orders');
    expect(init.headers['x-client-id']).toBe('app-id');
    expect(init.headers['x-api-version']).toBeTruthy();
    expect(init.headers['x-idempotency-key']).toBe(made.id);
    expect(parseCashfreeId(made.id)).toMatchObject({ kind: 'rnpt', plan: 'monthly', bonus: true, userId: USER });
    expect(body).toMatchObject({ order_id: made.id, order_amount: 99, order_currency: 'INR', order_note: 'RocNews Monthly', order_tags: { user_id: USER, plan: 'monthly' } });
    expect(body.customer_details).toEqual({ customer_id: USER.replace(/-/g, ''), customer_email: 'reader@example.test', customer_phone: '9876543210', customer_name: 'Reader' });
    // Every method switched on for the account (UPI, cards, net banking, wallets).
    expect(body.order_meta).not.toHaveProperty('payment_methods');
    expect(body.order_meta.notify_url).toBe('https://www.rocnews.org/api/billing/cashfree');
    const back = new URL(body.order_meta.return_url);
    expect(back.origin + back.pathname).toBe('https://www.rocnews.org/api/billing/cashfree/return');
    expect(Object.fromEntries(back.searchParams)).toEqual({ cf: made.id, app: '1' });
    expect(body.order_expiry_time).toBe('2026-12-16T11:00:00Z');
  });

  it('a year: one payment of ₹999; the free days only on a first subscription', async () => {
    const made = await createCashfreeOrder({ user, phone: '9876543210', plan: 'yearly', now: NOW });
    expect(parseCashfreeId(made.id)).toMatchObject({ kind: 'rny', bonus: false });
    expect(sent[0].body).toMatchObject({ order_amount: 999, order_note: 'RocNews Yearly', order_tags: { plan: 'yearly' } });
    await expect(createCashfreeOrder({ user, phone: '9876543210', plan: 'weekly', now: NOW })).rejects.toThrow();
  });

  it('production keys go to Cashfree’s production address', async () => {
    vi.stubEnv('CASHFREE_ENV', 'production');
    await createCashfreeOrder({ user, phone: '9876543210', plan: 'yearly', now: NOW });
    expect(sent[0].url).toBe('https://api.cashfree.com/pg/orders');
  });

  it('a refusal from Cashfree becomes a CashfreeError with its code', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'bad phone', code: 'customer_phone_invalid', type: 'invalid_request_error' }), { status: 400 })));
    const err = await createCashfreeOrder({ user, phone: '9876543210', plan: 'monthly', now: NOW }).catch((e) => e);
    expect(err).toBeInstanceOf(CashfreeError);
    expect(err).toMatchObject({ status: 400, code: 'customer_phone_invalid', message: 'bad phone' });
  });
});

describe('the way back from Cashfree', () => {
  it('turns Cashfree’s POST into a GET of the payment step (so the sign-in cookie is sent)', async () => {
    const { GET, POST } = await import('../../app/api/billing/cashfree/return/route.js');
    const id = makeCashfreeId('rnp', USER, NOW);
    for (const handler of [POST, GET]) {
      const res = await handler(new Request(`https://www.rocnews.org/api/billing/cashfree/return?cf=${id}&app=1&trial=1`, { method: handler === POST ? 'POST' : 'GET' }));
      expect(res.status).toBe(303);
      expect(res.headers.get('location')).toBe(`/subscribe?checkout=done&cf=${id}&app=1&trial=1`);
    }
  });

  it('passes on only our own ids and flags', async () => {
    const { POST } = await import('../../app/api/billing/cashfree/return/route.js');
    const res = await POST(new Request('https://www.rocnews.org/api/billing/cashfree/return?cf=https://evil.example&next=//evil.example&app=2', { method: 'POST' }));
    expect(res.headers.get('location')).toBe('/subscribe?checkout=done');
  });
});

describe('the webhook address: which key signed it', () => {
  const keys = { CASHFREE_APP_ID: 'app', CASHFREE_SECRET_KEY: 'api-secret', CASHFREE_ENV: 'sandbox', DATABASE_URL: 'postgres://unused' };
  const saved = {};
  beforeEach(() => {
    for (const k of [...Object.keys(keys), 'CASHFREE_WEBHOOK_SECRET']) saved[k] = process.env[k];
    Object.assign(process.env, keys);
    delete process.env.CASHFREE_WEBHOOK_SECRET;
  });
  afterEach(() => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  // A test event from the dashboard: about no RocNews checkout, so nothing is fetched or stored.
  const body = JSON.stringify({ type: 'WEBHOOK', data: { test_object: { test: 'yes' } } });
  const send = async (key) => {
    const { POST } = await import('../../app/api/billing/cashfree/route.js');
    const ts = String(Date.now());
    const sig = createHmac('sha256', key).update(ts + body).digest('base64');
    return POST(new Request('https://www.rocnews.org/api/billing/cashfree', { method: 'POST', body, headers: { 'x-webhook-timestamp': ts, 'x-webhook-signature': sig } }));
  };

  it('accepts the API secret key (Cashfree’s docs)', async () => {
    expect((await send('api-secret')).status).toBe(200);
  });

  it('accepts the endpoint’s own secret once it is set, and nothing else', async () => {
    expect((await send('endpoint-secret')).status).toBe(401);
    process.env.CASHFREE_WEBHOOK_SECRET = 'endpoint-secret';
    expect((await send('endpoint-secret')).status).toBe(200);
    expect((await send('api-secret')).status).toBe(200);
    expect((await send('someone-else')).status).toBe(401);
  });
});

describe('the rupee question on the FAQ', () => {
  it('says the payment is ahead, with a reminder, and is off without rupees', () => {
    expect(upiFaq([])).toBeNull();
    const answer = upiFaq(['monthly', 'yearly'])[1];
    expect(answer).toContain('₹99 for a month or ₹999 for a year');
    expect(answer).toContain('Nothing is taken by itself');
    expect(answer).toContain('reminder');
    expect(answer).not.toContain('AutoPay');
  });
});

describe('renewalReminder', () => {
  const month = { subscription_id: makeCashfreeId('rnp', USER, NOW), plan: 'monthly', current_period_end: '2026-12-19T09:00:00Z' };

  it('3 days before the end, then on the last day, each once per payment', () => {
    const early = renewalReminder(month, NOW);
    expect(early.dedupeKey).toBe(`renew:${month.subscription_id}:3d`);
    expect(early.title).toBe('Your RocNews month ends on 19 Dec 2026');
    expect(early.body).toBe('Pay ₹99 for another month, or ₹999 for a year, to keep reading. Nothing is taken by itself.');
    expect(early.url).toBe('/subscribe?pay=upi&renew=1');
    const last = renewalReminder(month, new Date('2026-12-18T12:00:00Z'));
    expect(last.dedupeKey).toBe(`renew:${month.subscription_id}:1d`);
    expect(last.title).toBe('Your RocNews time ends tomorrow');
  });

  it('nothing before the last 3 days or after the end', () => {
    expect(renewalReminder(month, new Date('2026-12-15T00:00:00Z'))).toBeNull();
    expect(renewalReminder(month, new Date('2026-12-19T09:00:01Z'))).toBeNull();
  });

  it('a year names the yearly price first', () => {
    const year = { ...month, plan: 'yearly' };
    expect(renewalReminder(year, NOW).title).toBe('Your RocNews year ends on 19 Dec 2026');
    expect(renewalReminder(year, NOW).body).toMatch(/^Pay ₹999 for another year, or ₹99 for a month/);
  });
});
