'use server';

import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { freeDays, getSubscription, grantsAccess } from '@/lib/billing/access';
import { createCashfreeOrder, indiaPlans, normalizeIndianMobile } from '@/lib/billing/cashfree';
import { createCheckoutUrl, customerPortalUrl } from '@/lib/billing/dodo';
import { PLANS, productIdFor } from '@/lib/billing/plans';
import { trialEligible } from '@/lib/billing/trial';
import { billingConfigured, cashfreeConfigured, cashfreeEnvironment } from '@/lib/env';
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
      // Subscribing during the free days keeps the ones left: Dodo charges when they end.
      trialDays: (await freeDays(user.id, current))?.daysLeft ?? 0,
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

/**
 * Rupee checkout for readers in India (Cashfree, any method it offers):
 * creates one payment, ₹99 for a month or ₹999 for a year, on the server and
 * returns its session, which the browser hands to Cashfree's checkout.
 * Cashfree asks for a mobile number with every payment. A reader whose
 * rupee payment still runs may pay for more time (it is added after the date
 * already paid for); one still covered by a card subscription may not.
 */
export async function startUpiCheckout(_prev, formData) {
  const user = await getCurrentUser();
  const plan = String(formData.get('plan') || 'monthly');
  if (!user) redirect(`/signup?next=${encodeURIComponent('/subscribe?pay=upi')}`);
  if (!cashfreeConfigured() || !indiaPlans().some((p) => p.key === plan)) return NOT_READY;
  const phone = normalizeIndianMobile(formData.get('phone'));
  if (!phone) return { ok: false, error: 'Enter your 10-digit mobile number. Cashfree needs it for the payment.' };
  if (!(await rateLimit(`checkout:${user.id}`, { windowSeconds: 600, max: 10 }))) {
    return { ok: false, error: 'Too many attempts. Please wait a few minutes.' };
  }
  const current = await getSubscription(user.id);
  // Still covered by a card subscription: paying in rupees too would charge twice.
  if (current && current.provider !== 'cashfree' && grantsAccess(current.status, current.current_period_end)) redirect('/account/billing');
  try {
    const made = await createCashfreeOrder({ user, phone, plan, bonus: trialEligible(current), fromApp: formData.get('app') === '1' });
    return { ok: true, checkout: { id: made.id, sessionId: made.sessionId, mode: cashfreeEnvironment() } };
  } catch (err) {
    log.error('billing.cashfree_checkout_failed', { error: err, user: user.id, plan, code: err?.code ?? null });
    return { ok: false, error: 'Could not open the payment page. Please try again in a minute.' };
  }
}
