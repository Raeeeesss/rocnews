import { billingConfigured } from '../env.js';

/**
 * Plans offered at checkout. Prices are display copy only: the amount charged
 * is whatever the Dodo product (DODO_PRODUCT_*) is set to, so keep them in step.
 * The yearly plan appears only when DODO_PRODUCT_YEARLY is set.
 */
export const PLANS = {
  monthly: { key: 'monthly', label: 'Monthly', price: '$1', per: 'month', note: 'Billed every month. Cancel any time.', productEnv: 'DODO_PRODUCT_MONTHLY' },
  yearly: { key: 'yearly', label: 'Yearly', price: '$10', per: 'year', note: 'Two months free. Billed once a year.', productEnv: 'DODO_PRODUCT_YEARLY' },
};

export function productIdFor(plan) {
  const p = PLANS[plan];
  return p ? process.env[p.productEnv] || null : null;
}

/** Plans a reader can buy right now: none until the Dodo keys are configured. */
export function availablePlans() {
  if (!billingConfigured()) return [];
  return Object.values(PLANS).filter((p) => Boolean(process.env[p.productEnv]));
}

/** Plan key for a Dodo product id (webhooks), or null for an unknown product. */
export function planForProduct(productId) {
  if (!productId) return null;
  return Object.values(PLANS).find((p) => process.env[p.productEnv] === productId)?.key ?? null;
}
