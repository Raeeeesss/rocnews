import DodoPayments from 'dodopayments';
import { dodoEnvironment, siteUrl } from '../env.js';
import { productIdFor } from './plans.js';

let client;
function dodo() {
  if (!process.env.DODO_PAYMENTS_API_KEY) throw new Error('DODO_PAYMENTS_API_KEY is not set');
  client ??= new DodoPayments({ bearerToken: process.env.DODO_PAYMENTS_API_KEY, environment: dodoEnvironment() });
  return client;
}

/**
 * Hosted checkout for a subscription plan. The RocNews user id travels in
 * metadata so the webhook can attach the subscription to the right account.
 * `fromApp`: started in the Home Screen app, where the checkout opens in a
 * browser window over the app; the return page then says to close it.
 * `trialDays`: free days before the first payment (0: pay now). Always sent,
 * so a trial set on the product in the Dodo dashboard never applies by accident.
 * @returns {Promise<string>} checkout URL (single use, expires after 24 h)
 */
export async function createCheckoutUrl({ user, plan, existingCustomerId = null, fromApp = false, trialDays = 0 }) {
  const productId = productIdFor(plan);
  if (!productId) throw new Error(`No Dodo product configured for plan "${plan}"`);
  const session = await dodo().checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity: 1 }],
    customer: existingCustomerId ? { customer_id: existingCustomerId } : { email: user.email, name: user.displayName || undefined },
    metadata: { user_id: user.id, plan },
    // The price comes only from the product above. No discount-code box at checkout.
    feature_flags: { allow_discount_code: false },
    subscription_data: { trial_period_days: trialDays },
    // Back to the payment step: it waits for the webhook, then opens the set-up.
    return_url: `${siteUrl()}/subscribe?checkout=done${fromApp ? '&app=1' : ''}${trialDays ? '&trial=1' : ''}`,
    cancel_url: `${siteUrl()}/subscribe?checkout=cancelled`,
  });
  if (!session.checkout_url) throw new Error('Dodo did not return a checkout URL');
  return session.checkout_url;
}

/** Link to Dodo's customer portal (update card, invoices, cancel). */
export async function customerPortalUrl(customerId) {
  const portal = await dodo().customers.customerPortal.create(customerId, { return_url: `${siteUrl()}/account/billing` });
  return portal.link;
}
