'use server';

import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSubscription, grantsAccess } from '@/lib/billing/access';
import { createCheckoutUrl, customerPortalUrl } from '@/lib/billing/dodo';
import { PLANS, productIdFor } from '@/lib/billing/plans';
import { TRIAL_DAYS, trialEligible } from '@/lib/billing/trial';
import { billingConfigured } from '@/lib/env';
import { log } from '@/lib/log';
import { rateLimit } from '@/lib/security/rate-limit';

const NOT_READY = { ok: false, error: 'Payments are not switched on yet. Please check back soon.' };

/** Sends a signed-in reader to Dodo's hosted checkout for the chosen plan. */
export async function startCheckout(_prev, formData) {
  const user = await getCurrentUser();
  const plan = String(formData.get('plan') || 'monthly');
  if (!user) redirect(`/signup?next=${encodeURIComponent(`/subscribe?plan=${plan}`)}`);
  if (!billingConfigured() || !Object.hasOwn(PLANS, plan) || !productIdFor(plan)) return NOT_READY;
  if (!(await rateLimit(`checkout:${user.id}`, { windowSeconds: 600, max: 10 }))) {
    return { ok: false, error: 'Too many attempts. Please wait a few minutes.' };
  }
  const current = await getSubscription(user.id);
  // Still covered (even if cancelling): a second checkout would charge twice.
  if (current && grantsAccess(current.status, current.current_period_end)) redirect('/account/billing');
  let url;
  try {
    url = await createCheckoutUrl({
      user,
      plan,
      existingCustomerId: current?.customer_id || null,
      fromApp: formData.get('app') === '1',
      // First subscription on this account: free for TRIAL_DAYS, then Dodo charges.
      trialDays: trialEligible(current) ? TRIAL_DAYS : 0,
    });
  } catch (err) {
    log.error('billing.checkout_failed', { error: err, user: user.id });
    return { ok: false, error: 'Could not open the payment page. Please try again in a minute.' };
  }
  redirect(url);
}

/** Opens Dodo's customer portal (card, invoices, cancellation). */
export async function openBillingPortal() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin?next=/account/billing');
  const sub = await getSubscription(user.id);
  if (!sub?.customer_id || !billingConfigured()) return { ok: false, error: 'No billing account found yet.' };
  let url;
  try {
    url = await customerPortalUrl(sub.customer_id);
  } catch (err) {
    log.error('billing.portal_failed', { error: err, user: user.id });
    return { ok: false, error: 'Could not open the billing portal. Please try again.' };
  }
  redirect(url);
}
