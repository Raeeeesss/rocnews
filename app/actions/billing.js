'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { getSubscription, grantsAccess } from '@/lib/billing/access';
import { cancelCashfreeSubscription, createMonthlySubscription, createYearlyOrder, indiaPlans, normalizeIndianMobile, parseCashfreeId } from '@/lib/billing/cashfree';
import { syncCashfreeCheckout } from '@/lib/billing/cashfree-sync';
import { createCheckoutUrl, customerPortalUrl } from '@/lib/billing/dodo';
import { PLANS, productIdFor } from '@/lib/billing/plans';
import { TRIAL_DAYS, trialEligible } from '@/lib/billing/trial';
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

/**
 * Rupee checkout for readers in India (Cashfree, any method it offers). Creates the AutoPay
 * subscription (monthly) or the one-time payment (yearly) on the server and
 * returns its session, which the browser hands to Cashfree's checkout.
 * Cashfree asks for a mobile number with every payment.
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
  // Still covered (even if cancelling): a second payment would charge twice.
  if (current && grantsAccess(current.status, current.current_period_end)) redirect('/account/billing');
  const trial = trialEligible(current);
  const fromApp = formData.get('app') === '1';
  try {
    const made =
      plan === 'monthly'
        ? await createMonthlySubscription({ user, phone, trial, fromApp })
        : await createYearlyOrder({ user, phone, bonus: trial, fromApp });
    return {
      ok: true,
      checkout: { kind: plan === 'monthly' ? 'subscription' : 'order', id: made.id, sessionId: made.sessionId, mode: cashfreeEnvironment() },
    };
  } catch (err) {
    log.error('billing.cashfree_checkout_failed', { error: err, user: user.id, plan, code: err?.code ?? null });
    return { ok: false, error: 'Could not open the payment page. Please try again in a minute.' };
  }
}

/** Stops AutoPay (monthly, India, Cashfree). Reading carries on until the date already paid for. */
export async function cancelUpiAutopay() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin?next=/account/billing');
  const sub = await getSubscription(user.id);
  const ref = sub?.provider === 'cashfree' ? parseCashfreeId(sub.subscription_id) : null;
  if (!ref || ref.object !== 'subscription' || !cashfreeConfigured()) return { ok: false, error: 'No AutoPay found on this account.' };
  try {
    await cancelCashfreeSubscription(ref.id);
    await syncCashfreeCheckout(user, ref.id);
  } catch (err) {
    log.error('billing.cashfree_cancel_failed', { error: err, user: user.id, code: err?.code ?? null });
    return { ok: false, error: 'Could not cancel AutoPay just now. Please try again, or stop it in your UPI app or with your bank.' };
  }
  revalidatePath('/account/billing');
  return { ok: true };
}

