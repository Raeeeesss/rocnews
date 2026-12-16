import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  CashfreeError,
  addMonths,
  createMonthlySubscription,
  createYearlyOrder,
  firstChargeTime,
  indiaPlans,
  makeCashfreeId,
  mapSubscriptionStatus,
  normalizeIndianMobile,
  orderOutcome,
  parseCashfreeId,
  referenceFromEvent,
  rowFromOrder,
  rowFromSubscription,
  subscriptionOutcome,
  verifyCashfreeWebhook,
} from '../../lib/billing/cashfree.js';
import { INDIA_PLANS, isPrepaidYear, planDetails } from '../../lib/billing/plans.js';
import { cashfreeConfigured } from '../../lib/env.js';
import { upiFaq } from '../../lib/billing/upi-faq.js';

const USER = '7d0f4b8e-2c55-4b4e-9a53-2f7f1f0c6a11';
const NOW = new Date('2026-12-16T10:00:00Z');

describe('our Cashfree ids', () => {
  it('carry the user and the time, and fit Cashfree’s 45-character order id', () => {
    for (const kind of ['rnm', 'rny', 'rnyt']) {
      const id = makeCashfreeId(kind, USER, NOW);
      expect(id.length).toBeLessThanOrEqual(45);
      expect(id).toMatch(/^[a-z0-9_]+$/);
      const ref = parseCashfreeId(id);
      expect(ref.userId).toBe(USER);
      expect(ref.createdAt.toISOString()).toBe(NOW.toISOString());
    }
  });

  it('say what they are for', () => {
    expect(parseCashfreeId(makeCashfreeId('rnm', USER, NOW))).toMatchObject({ object: 'subscription', plan: 'monthly' });
    expect(parseCashfreeId(makeCashfreeId('rny', USER, NOW))).toMatchObject({ object: 'order', plan: 'yearly', bonus: false });
    expect(parseCashfreeId(makeCashfreeId('rnyt', USER, NOW))).toMatchObject({ object: 'order', plan: 'yearly', bonus: true });
  });

  it('refuse anything else (another product on the same account)', () => {
    for (const id of ['order_123', 'rnm_123_abc', 'rnx_7d0f4b8e2c554b4e9a532f7f1f0c6a11_abc', '', null, `rnm_${'g'.repeat(32)}_abc`]) {
      expect(parseCashfreeId(id)).toBeNull();
    }
    expect(() => makeCashfreeId('rnm', 'not-a-user', NOW)).toThrow();
    expect(() => makeCashfreeId('zzz', USER, NOW)).toThrow();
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

describe('firstChargeTime', () => {
  it('is India midnight after the trial or month ends, so no day is cut short', () => {
    expect(firstChargeTime(new Date('2026-12-16T10:00:00Z'), true).toISOString()).toBe('2026-12-23T18:30:00.000Z');
    // Late evening in India (already the next day there): still a full 7 days.
    expect(firstChargeTime(new Date('2026-12-16T20:00:00Z'), true).toISOString()).toBe('2026-12-24T18:30:00.000Z');
    expect(firstChargeTime(new Date('2026-12-16T10:00:00Z'), false).toISOString()).toBe('2027-01-16T18:30:00.000Z');
    for (const start of ['2026-12-16T00:00:00Z', '2026-12-16T18:29:00Z', '2026-12-16T18:31:00Z']) {
      const days = (firstChargeTime(new Date(start), true) - new Date(start)) / 86400000;
      expect(days).toBeGreaterThanOrEqual(7);
      expect(days).toBeLessThan(8);
    }
  });
});

describe('addMonths', () => {
  it('keeps the day, or the month’s last day', () => {
    expect(addMonths(new Date('2026-12-16T10:00:00Z'), 1).toISOString()).toBe('2027-01-16T10:00:00.000Z');
    expect(addMonths(new Date('2027-01-31T10:00:00Z'), 1).toISOString()).toBe('2027-02-28T10:00:00.000Z');
  });
});

describe('Cashfree subscription → our row', () => {
  const sub = (over = {}) => ({
    subscription_id: makeCashfreeId('rnm', USER, NOW),
    subscription_status: 'ACTIVE',
    next_schedule_date: '2026-12-23T10:00:00Z',
    subscription_first_charge_time: '2026-12-23T10:00:00Z',
    plan_details: { plan_currency: 'INR', plan_amount: 99, plan_type: 'PERIODIC' },
    ...over,
  });

  it('active: runs to the next payment date', () => {
    const row = rowFromSubscription(sub(), NOW);
    expect(row).toMatchObject({ userId: USER, plan: 'monthly', status: 'active', product_id: 'cashfree_upi_monthly' });
    expect(row.current_period_end.toISOString()).toBe('2026-12-23T10:00:00.000Z');
  });

  it('without a next date: the first payment date while it is ahead, else none (the stored date is kept)', () => {
    expect(rowFromSubscription(sub({ next_schedule_date: null }), NOW).current_period_end.toISOString()).toBe('2026-12-23T10:00:00.000Z');
    expect(rowFromSubscription(sub({ next_schedule_date: null }), new Date('2027-01-01T00:00:00Z')).current_period_end).toBeNull();
  });

  it('maps every status', () => {
    expect(mapSubscriptionStatus('ACTIVE')).toBe('active');
    expect(mapSubscriptionStatus('INITIALIZED')).toBe('pending');
    expect(mapSubscriptionStatus('BANK_APPROVAL_PENDING')).toBe('pending');
    expect(mapSubscriptionStatus('ON_HOLD')).toBe('on_hold');
    expect(mapSubscriptionStatus('CUSTOMER_PAUSED')).toBe('paused');
    expect(mapSubscriptionStatus('CUSTOMER_CANCELLED')).toBe('cancelled');
    expect(mapSubscriptionStatus('CANCELLED')).toBe('cancelled');
    expect(mapSubscriptionStatus('EXPIRED')).toBe('expired');
    expect(mapSubscriptionStatus('COMPLETED')).toBe('expired');
    expect(mapSubscriptionStatus('LINK_EXPIRED')).toBe('failed');
    expect(mapSubscriptionStatus('SOMETHING_NEW')).toBeNull();
    expect(rowFromSubscription(sub({ subscription_status: 'SOMETHING_NEW' }), NOW)).toBeNull();
  });

  it('ignores ids, currencies and amounts that are not ours', () => {
    expect(rowFromSubscription(sub({ subscription_id: 'sub_other' }), NOW)).toBeNull();
    expect(rowFromSubscription(sub({ subscription_id: makeCashfreeId('rny', USER, NOW) }), NOW)).toBeNull();
    expect(rowFromSubscription(sub({ plan_details: { plan_currency: 'USD', plan_amount: 99 } }), NOW)).toBeNull();
    expect(rowFromSubscription(sub({ plan_details: { plan_currency: 'INR', plan_amount: 1 } }), NOW)).toBeNull();
  });
});

describe('Cashfree order → our row', () => {
  const order = (over = {}) => ({ order_id: makeCashfreeId('rny', USER, NOW), order_status: 'PAID', order_amount: 999, order_currency: 'INR', ...over });

  it('a paid year ends 365 days after the order, and nothing renews', () => {
    const row = rowFromOrder(order());
    expect(row).toMatchObject({ userId: USER, plan: 'yearly', status: 'cancelled', cancel_at_period_end: true, product_id: 'cashfree_upi_yearly' });
    expect(row.current_period_end.toISOString()).toBe('2027-12-16T10:00:00.000Z');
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
    expect(rowFromOrder(order({ order_id: makeCashfreeId('rnm', USER, NOW) }))).toBeNull();
  });

  it('shows as a paid year, in rupees', () => {
    const stored = { provider: 'cashfree', plan: 'yearly' };
    expect(isPrepaidYear(stored)).toBe(true);
    expect(planDetails(stored)).toBe(INDIA_PLANS.yearly);
    expect(planDetails({ provider: 'dodo', plan: 'yearly' }).price).toBe('$10');
    expect(isPrepaidYear({ provider: 'dodo', plan: 'yearly' })).toBe(false);
  });
});

describe('did the payment go through?', () => {
  it('AutoPay: running, refused (as the sandbox reports it) or still open', () => {
    expect(subscriptionOutcome({ subscription_status: 'ACTIVE' })).toBe('paid');
    // A refused approval stays INITIALIZED, with the authorisation marked FAILED.
    expect(
      subscriptionOutcome({ subscription_status: 'INITIALIZED', authorization_details: { authorization_status: 'FAILED' } }),
    ).toBe('failed');
    expect(subscriptionOutcome({ subscription_status: 'LINK_EXPIRED' })).toBe('failed');
    expect(subscriptionOutcome({ subscription_status: 'INITIALIZED', authorization_details: { authorization_status: 'PENDING' } })).toBe(
      'waiting',
    );
    expect(subscriptionOutcome({ subscription_status: 'INITIALIZED' })).toBe('waiting');
    expect(subscriptionOutcome(null)).toBe('waiting');
  });

  it('yearly: paid, ran out, every try failed, or still open', () => {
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
  const subId = makeCashfreeId('rnm', USER, NOW);
  const orderId = makeCashfreeId('rny', USER, NOW);
  it('finds our subscription or order', () => {
    expect(referenceFromEvent({ type: 'SUBSCRIPTION_STATUS_CHANGED', data: { subscription_details: { subscription_id: subId } } }).id).toBe(subId);
    expect(referenceFromEvent({ type: 'SUBSCRIPTION_PAYMENT_SUCCESS', data: { subscription_id: subId } }).id).toBe(subId);
    expect(referenceFromEvent({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: orderId } } }).id).toBe(orderId);
  });
  it('ignores other ids and mismatched kinds', () => {
    expect(referenceFromEvent({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: 'order_1' } } })).toBeNull();
    expect(referenceFromEvent({ type: 'SUBSCRIPTION_STATUS_CHANGED', data: { subscription_details: { subscription_id: orderId } } })).toBeNull();
    expect(referenceFromEvent({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: subId } } })).toBeNull();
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

  it('CASHFREE_PLANS=yearly offers only the yearly payment (before AutoPay is approved)', () => {
    keys();
    vi.stubEnv('CASHFREE_PLANS', 'yearly');
    expect(indiaPlans().map((p) => p.key)).toEqual(['yearly']);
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
        const reply = url.endsWith('/subscriptions') ? { subscription_session_id: 'sub_session_1' } : { payment_session_id: 'pay_session_1' };
        return new Response(JSON.stringify(reply), { status: 200 });
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('monthly with the trial: ₹1 AutoPay set-up, given back, first ₹99 after 7 days', async () => {
    const made = await createMonthlySubscription({ user, phone: '9876543210', trial: true, fromApp: true, now: NOW });
    expect(made.sessionId).toBe('sub_session_1');
    const { url, init, body } = sent[0];
    expect(url).toBe('https://sandbox.cashfree.com/pg/subscriptions');
    expect(init.headers['x-client-id']).toBe('app-id');
    expect(init.headers['x-api-version']).toBeTruthy();
    expect(body.subscription_id).toBe(made.id);
    expect(parseCashfreeId(made.id).userId).toBe(USER);
    expect(body.plan_details).toMatchObject({ plan_type: 'PERIODIC', plan_currency: 'INR', plan_amount: 99, plan_max_amount: 99, plan_interval_type: 'MONTH', plan_intervals: 1 });
    expect(body.authorization_details).toEqual({ authorization_amount: 1, authorization_amount_refund: true, payment_methods: ['upi', 'card', 'enach'] });
    // 16 Dec 15:30 India time + 7 days = 23 Dec 15:30; Cashfree charges by date, so from 24 Dec 00:00 India time.
    expect(body.subscription_first_charge_time).toBe('2026-12-23T18:30:00Z');
    expect(body.customer_details).toEqual({ customer_name: 'Reader', customer_email: 'reader@example.test', customer_phone: '9876543210' });
    const back = new URL(body.subscription_meta.return_url);
    expect(back.origin + back.pathname).toBe('https://www.rocnews.org/api/billing/cashfree/return');
    expect(Object.fromEntries(back.searchParams)).toEqual({ cf: made.id, app: '1', trial: '1' });
  });

  it('monthly without the trial: ₹99 now, the next a month later', async () => {
    await createMonthlySubscription({ user, phone: '9876543210', trial: false, now: NOW });
    const { body } = sent[0];
    expect(body.authorization_details).toEqual({ authorization_amount: 99, authorization_amount_refund: false, payment_methods: ['upi', 'card'] });
    expect(body.subscription_first_charge_time).toBe('2027-01-16T18:30:00Z');
    expect(new URL(body.subscription_meta.return_url).searchParams.get('trial')).toBeNull();
  });

  it('yearly: one UPI payment of ₹999 that expires in an hour, with the webhook address', async () => {
    const made = await createYearlyOrder({ user, phone: '9876543210', bonus: true, now: NOW });
    expect(made.sessionId).toBe('pay_session_1');
    const { url, body } = sent[0];
    expect(url).toBe('https://sandbox.cashfree.com/pg/orders');
    expect(parseCashfreeId(made.id)).toMatchObject({ kind: 'rnyt', bonus: true, userId: USER });
    expect(body).toMatchObject({ order_id: made.id, order_amount: 999, order_currency: 'INR' });
    expect(body.customer_details.customer_id).toBe(USER.replace(/-/g, ''));
    // Every method switched on for the account (UPI, cards, net banking, wallets).
    expect(body.order_meta).not.toHaveProperty('payment_methods');
    expect(body.order_meta.notify_url).toBe('https://www.rocnews.org/api/billing/cashfree');
    expect(body.order_expiry_time).toBe('2026-12-16T11:00:00Z');
  });

  it('production keys go to Cashfree’s production address', async () => {
    vi.stubEnv('CASHFREE_ENV', 'production');
    await createYearlyOrder({ user, phone: '9876543210', now: NOW });
    expect(sent[0].url).toBe('https://api.cashfree.com/pg/orders');
  });

  it('a refusal from Cashfree becomes a CashfreeError with its code', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'bad phone', code: 'customer_phone_invalid', type: 'invalid_request_error' }), { status: 400 })));
    const err = await createYearlyOrder({ user, phone: '9876543210', now: NOW }).catch((e) => e);
    expect(err).toBeInstanceOf(CashfreeError);
    expect(err).toMatchObject({ status: 400, code: 'customer_phone_invalid', message: 'bad phone' });
  });
});

describe('the way back from Cashfree', () => {
  it('turns Cashfree’s POST into a GET of the payment step (so the sign-in cookie is sent)', async () => {
    const { GET, POST } = await import('../../app/api/billing/cashfree/return/route.js');
    const id = makeCashfreeId('rnm', USER, NOW);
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
  it('names only the plans in rupees that are open', () => {
    expect(upiFaq([])).toBeNull();
    const both = upiFaq(['monthly', 'yearly'])[1];
    expect(both).toContain('₹99 a month by AutoPay');
    expect(both).toContain('₹999 a year');
    const yearly = upiFaq(['yearly'])[1];
    expect(yearly).toContain('₹999 a year in one payment');
    expect(yearly).not.toContain('₹99 a month');
    expect(yearly).toContain('monthly in rupees (AutoPay) is not open yet');
    expect(upiFaq(['monthly'])[1]).not.toContain('₹999');
  });
});
