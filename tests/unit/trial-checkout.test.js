import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRIAL_DAYS, freeDaysLeft, trialEligible, trialEndsAt } from '../../lib/billing/trial.js';

// The Dodo SDK is replaced: the test reads what RocNews would send to Dodo.
const created = [];
vi.mock('dodopayments', () => ({
  default: class {
    checkoutSessions = {
      create: async (body) => {
        created.push(body);
        return { checkout_url: 'https://checkout.example.test/s/1' };
      },
    };
  },
}));

describe('free days', () => {
  it('are 7, for an account without a subscription that went through', () => {
    expect(TRIAL_DAYS).toBe(7);
    for (const sub of [null, undefined, { status: 'pending' }, { status: 'failed' }]) expect(trialEligible(sub)).toBe(true);
  });

  it('are not given again after a subscription (cancelled, lapsed or active)', () => {
    for (const status of ['cancelled', 'expired', 'on_hold', 'active']) expect(trialEligible({ status })).toBe(false);
  });

  it('run from the moment the account is made; older accounts get them from the change', () => {
    expect(trialEndsAt('2027-01-10T10:00:00Z').toISOString()).toBe('2027-01-17T10:00:00.000Z');
    expect(trialEndsAt('2026-12-12T10:00:00Z').toISOString()).toBe('2026-12-31T00:00:00.000Z');
  });

  it('count down to zero', () => {
    const made = '2027-01-10T10:00:00Z';
    expect(freeDaysLeft(made, new Date('2027-01-10T10:00:01Z'))).toBe(7);
    expect(freeDaysLeft(made, new Date('2027-01-17T09:00:00Z'))).toBe(1);
    expect(freeDaysLeft(made, new Date('2027-01-17T10:00:00Z'))).toBe(0);
    expect(freeDaysLeft(null)).toBe(0);
  });
});

describe('checkout sent to Dodo', () => {
  afterEach(() => {
    created.length = 0;
    vi.unstubAllEnvs();
  });

  async function checkout(opts) {
    vi.stubEnv('DODO_PAYMENTS_API_KEY', 'test-key');
    vi.stubEnv('DODO_PRODUCT_MONTHLY', 'pdt_monthly');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.rocnews.org');
    const { createCheckoutUrl } = await import('../../lib/billing/dodo.js');
    await createCheckoutUrl({ user: { id: 'u1', email: 'reader@example.test' }, plan: 'monthly', ...opts });
    return created.at(-1);
  }

  it('asks Dodo for the 7-day trial and says so on the way back', async () => {
    const body = await checkout({ trialDays: TRIAL_DAYS });
    expect(body.subscription_data).toEqual({ trial_period_days: 7 });
    expect(body.return_url).toContain('checkout=done');
    expect(body.return_url).toContain('trial=1');
  });

  it('pays from day one otherwise, even if the product in Dodo has a trial set', async () => {
    const body = await checkout({ trialDays: 0 });
    expect(body.subscription_data).toEqual({ trial_period_days: 0 });
    expect(body.return_url).not.toContain('trial=1');
  });

  it('marks a checkout started in the Home Screen app', async () => {
    const body = await checkout({ trialDays: 0, fromApp: true });
    expect(body.return_url).toContain('app=1');
  });
});
