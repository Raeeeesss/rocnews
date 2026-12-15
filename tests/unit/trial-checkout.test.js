import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRIAL_DAYS, trialEligible, trialEndsAt } from '../../lib/billing/trial.js';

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

describe('free trial', () => {
  it('is 7 days for an account that never had a subscription', () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(trialEligible(null)).toBe(true);
    expect(trialEligible(undefined)).toBe(true);
  });

  it('is not given again after a subscription (cancelled, lapsed or active)', () => {
    for (const status of ['cancelled', 'expired', 'on_hold', 'active']) expect(trialEligible({ status })).toBe(false);
  });

  it('ends 7 days after it starts (the first payment date)', () => {
    expect(trialEndsAt(new Date('2026-12-16T10:00:00Z')).toISOString()).toBe('2026-12-23T10:00:00.000Z');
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
