import { describe, expect, it } from 'vitest';
import { isFlowPath } from '@/components/site/flow';
import { PLANS } from '@/lib/billing/plans';

describe('account, payment and set-up pages', () => {
  it('are recognised so the menus, tab bar, footer and seasonal scene stay off', () => {
    for (const p of ['/signup', '/signin', '/forgot-password', '/reset-password', '/auth/finish', '/subscribe', '/onboarding']) {
      expect(isFlowPath(p), p).toBe(true);
    }
  });

  it('do not swallow news or account pages', () => {
    for (const p of ['/', '/latest', '/pricing', '/account', '/account/billing', '/signups', '/subscriber-news', '/story/x']) {
      expect(isFlowPath(p), p).toBe(false);
    }
  });

  it('price both plans the way the payment step shows them', () => {
    expect(PLANS.monthly).toMatchObject({ price: '$1', per: 'month' });
    expect(PLANS.yearly).toMatchObject({ price: '$10', per: 'year' });
  });
});
