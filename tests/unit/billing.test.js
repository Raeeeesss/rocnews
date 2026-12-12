import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { Webhook } from 'standardwebhooks';
import { grantsAccess } from '../../lib/billing/access.js';
import { availablePlans, planForProduct, productIdFor } from '../../lib/billing/plans.js';
import { subscriptionFromEvent, verifyWebhook } from '../../lib/billing/webhook.js';
import { billingConfigured } from '../../lib/env.js';

const NOW = new Date('2026-12-11T12:00:00Z');
const FUTURE = '2027-01-11T12:00:00Z';
const PAST = '2026-12-01T12:00:00Z';

describe('grantsAccess (must match subscription_grants_access in SQL)', () => {
  it('active always grants', () => expect(grantsAccess('active', null, NOW)).toBe(true));
  it.each(['cancelled', 'past_due', 'on_hold'])('%s grants until the period end', (status) => {
    expect(grantsAccess(status, FUTURE, NOW)).toBe(true);
    expect(grantsAccess(status, PAST, NOW)).toBe(false);
    expect(grantsAccess(status, null, NOW)).toBe(false);
  });
  it.each(['pending', 'paused', 'failed', 'expired', 'unknown', null])('%s never grants', (status) => {
    expect(grantsAccess(status, FUTURE, NOW)).toBe(false);
  });
});

const event = (type, data, timestamp = '2026-12-11T10:00:00Z') => ({ type, timestamp, business_id: 'bus_1', data });
const base = {
  subscription_id: 'sub_123',
  status: 'active',
  product_id: 'pdt_monthly',
  next_billing_date: FUTURE,
  cancel_at_next_billing_date: false,
  customer: { customer_id: 'cus_9', email: 'Reader@Example.TEST', name: 'R' },
  metadata: { user_id: '7d0f4b8e-2c55-4b4e-9a53-2f7f1f0c6a11', plan: 'monthly' },
  payment_frequency_interval: 'Month',
};

describe('subscriptionFromEvent', () => {
  beforeEach(() => {
    vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_monthly');
    vi.stubEnv('DODO_PRODUCT_YEARLY', 'pdt_yearly');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('maps an active subscription', () => {
    const s = subscriptionFromEvent(event('subscription.active', base));
    expect(s).toMatchObject({
      subscription_id: 'sub_123',
      customer_id: 'cus_9',
      email: 'reader@example.test',
      status: 'active',
      cancel_at_period_end: false,
      user_hint: base.metadata.user_id,
      plan: 'monthly',
    });
    expect(s.current_period_end.toISOString()).toBe(new Date(FUTURE).toISOString());
    expect(s.event_at.toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });

  it('uses the grace-period end while past due', () => {
    const s = subscriptionFromEvent(event('subscription.past_due', { ...base, status: 'past_due', past_due_ends_at: '2026-12-15T00:00:00Z' }));
    expect(s.current_period_end.toISOString()).toBe('2026-12-15T00:00:00.000Z');
  });

  it('records a scheduled cancellation', () => {
    expect(subscriptionFromEvent(event('subscription.updated', { ...base, cancel_at_next_billing_date: true })).cancel_at_period_end).toBe(true);
  });

  it('maps the yearly product', () => {
    expect(subscriptionFromEvent(event('subscription.active', { ...base, product_id: 'pdt_yearly', payment_frequency_interval: 'Year' })).plan).toBe('yearly');
  });

  it('gives no plan to a product that is not RocNews (never unlocks access)', () => {
    expect(subscriptionFromEvent(event('subscription.active', { ...base, product_id: 'pdt_other', payment_frequency_interval: 'Year' })).plan).toBeNull();
    expect(subscriptionFromEvent(event('subscription.active', { ...base, product_id: undefined })).plan).toBeNull();
  });

  it('ignores a user hint that is not a UUID (metadata is untrusted)', () => {
    expect(subscriptionFromEvent(event('subscription.active', { ...base, metadata: { user_id: "x' or 1=1" } })).user_hint).toBeNull();
  });

  it('returns null for non-subscription events and unknown statuses', () => {
    expect(subscriptionFromEvent(event('payment.succeeded', { payment_id: 'pay_1' }))).toBeNull();
    expect(subscriptionFromEvent(event('subscription.active', { ...base, status: 'weird' }))).toBeNull();
    expect(subscriptionFromEvent(event('subscription.active', { ...base, subscription_id: undefined }))).toBeNull();
  });
});

describe('verifyWebhook', () => {
  const key = `whsec_${randomBytes(24).toString('base64')}`;
  const body = JSON.stringify(event('subscription.active', base));
  const headersFor = (id, ts, sig) => new Headers({ 'webhook-id': id, 'webhook-timestamp': String(Math.floor(ts.getTime() / 1000)), 'webhook-signature': sig });

  it('accepts a correctly signed, fresh event', () => {
    const ts = new Date();
    const sig = new Webhook(key).sign('msg_1', ts, body);
    const res = verifyWebhook(body, headersFor('msg_1', ts, sig), key);
    expect(res.id).toBe('msg_1');
    expect(res.event.data.subscription_id).toBe('sub_123');
  });

  it('rejects a tampered body', () => {
    const ts = new Date();
    const sig = new Webhook(key).sign('msg_2', ts, body);
    expect(() => verifyWebhook(body.replace('sub_123', 'sub_999'), headersFor('msg_2', ts, sig), key)).toThrow();
  });

  it('rejects a signature from another key', () => {
    const ts = new Date();
    const sig = new Webhook(`whsec_${randomBytes(24).toString('base64')}`).sign('msg_3', ts, body);
    expect(() => verifyWebhook(body, headersFor('msg_3', ts, sig), key)).toThrow();
  });

  it('rejects old timestamps (replay)', () => {
    const ts = new Date(Date.now() - 20 * 60_000);
    const sig = new Webhook(key).sign('msg_4', ts, body);
    expect(() => verifyWebhook(body, headersFor('msg_4', ts, sig), key)).toThrow();
  });

  it('rejects missing headers and a missing key', () => {
    expect(() => verifyWebhook(body, new Headers(), key)).toThrow();
    expect(() => verifyWebhook(body, new Headers(), '')).toThrow();
  });
});

describe('plans: the server picks the product', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the first product id for checkout and accepts older ids in webhooks', () => {
    vi.stubEnv('DODO_PRODUCT_MONTHLY', ' pdt_new , pdt_old ');
    expect(productIdFor('monthly')).toBe('pdt_new');
    expect(planForProduct('pdt_old')).toBe('monthly');
    expect(planForProduct('pdt_new')).toBe('monthly');
    expect(planForProduct('pdt_unknown')).toBeNull();
  });

  it('refuses plan names that are not ours, including object keys', () => {
    vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_new');
    for (const plan of ['__proto__', 'constructor', 'toString', 'lifetime', '']) expect(productIdFor(plan)).toBeNull();
  });

  it('offers no plans until billing keys and a product are set', () => {
    vi.stubEnv('DODO_PAYMENTS_API_KEY', '');
    vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_new');
    expect(availablePlans()).toEqual([]);
  });

  it('never opens test-mode checkout on the production site (test cards are public)', () => {
    vi.stubEnv('DODO_PAYMENTS_API_KEY', 'k');
    vi.stubEnv('DODO_PAYMENTS_WEBHOOK_KEY', 'w');
    vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_new');
    vi.stubEnv('DODO_ALLOW_TEST_PAYMENTS', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('DODO_PAYMENTS_ENVIRONMENT', 'test_mode');
    expect(billingConfigured()).toBe(false);
    expect(availablePlans()).toEqual([]);
    vi.stubEnv('DODO_PAYMENTS_ENVIRONMENT', 'live_mode');
    expect(availablePlans().map((p) => p.key)).toEqual(['monthly']);
    vi.stubEnv('DODO_PAYMENTS_ENVIRONMENT', 'test_mode');
    vi.stubEnv('DODO_ALLOW_TEST_PAYMENTS', 'true');
    expect(billingConfigured()).toBe(true);
    vi.stubEnv('DODO_ALLOW_TEST_PAYMENTS', '');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(billingConfigured()).toBe(true);
  });
});
