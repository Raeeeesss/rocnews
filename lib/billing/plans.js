import { billingConfigured } from '../env.js';

/**
 * Plans offered at checkout. Prices are display copy only: the amount charged
 * is whatever the Dodo product (DODO_PRODUCT_*) is set to, so keep them in step.
 * The browser only ever sends a plan key; the product, and so the price, is
 * chosen here on the server. The yearly plan appears only when
 * DODO_PRODUCT_YEARLY is set.
 *
 * DODO_PRODUCT_* may list older product ids after the first, separated by
 * commas, so subscribers on a replaced product keep their access. Checkout
 * always uses the first id. A subscription to any other product in the Dodo
 * account never unlocks RocNews.
 */
export const PLANS = {
  monthly: { key: 'monthly', label: 'Monthly', price: '$1', per: 'month', note: 'Billed every month. Cancel any time.', productEnv: 'DODO_PRODUCT_MONTHLY' },
  yearly: { key: 'yearly', label: 'Yearly', price: '$10', per: 'year', note: 'Two months free. Billed once a year.', productEnv: 'DODO_PRODUCT_YEARLY' },
};

const productIds = (plan) => String(process.env[plan.productEnv] || '').split(',').map((s) => s.trim()).filter(Boolean);

export function productIdFor(plan) {
  const p = Object.hasOwn(PLANS, plan) ? PLANS[plan] : null;
  return p ? productIds(p)[0] || null : null;
}

/** Plans a reader can buy right now: none until the Dodo keys are configured. */
export function availablePlans() {
  if (!billingConfigured()) return [];
  return Object.values(PLANS).filter((p) => productIds(p).length > 0);
}

/** Plan key for a Dodo product id (webhooks), or null when it is not a RocNews product. */
export function planForProduct(productId) {
  if (!productId) return null;
  return Object.values(PLANS).find((p) => productIds(p).includes(String(productId)))?.key ?? null;
}

/**
 * Rupee plans for readers in India (Cashfree; owner, 16 Dec 2026). Here the
 * amount IS what is charged: lib/billing/cashfree.js sends it to Cashfree.
 */
export const INDIA_PLANS = {
  monthly: { key: 'monthly', label: 'Monthly', price: '₹99', amount: 99, per: 'month', note: 'AutoPay pays it every month. Cancel any time.' },
  yearly: { key: 'yearly', label: 'Yearly', price: '₹999', amount: 999, per: 'year', note: 'One payment for the whole year. Nothing renews by itself.' },
};

/** Display details of a stored subscription's plan: rupees for Cashfree, dollars for Dodo. */
export function planDetails(sub) {
  if (!sub?.plan) return null;
  const table = sub.provider === 'cashfree' ? INDIA_PLANS : PLANS;
  return Object.hasOwn(table, sub.plan) ? table[sub.plan] : null;
}

/** A yearly payment in rupees (Cashfree): paid once, ends on its date, nothing renews. */
export function isPrepaidYear(sub) {
  return sub?.provider === 'cashfree' && sub.plan === 'yearly';
}
