import { getSql } from '../db/index.js';
import { paywallEnabled } from '../env.js';

/**
 * Whether a subscription in this state still lets its owner read.
 * MUST match public.subscription_grants_access() in migration 0005:
 * active subscriptions, plus cancelled / past-due / on-hold ones until the
 * end of the period already paid for.
 */
export function grantsAccess(status, periodEnd, now = new Date()) {
  if (status === 'active') return true;
  if (!['cancelled', 'past_due', 'on_hold'].includes(status)) return false;
  const end = periodEnd ? new Date(periodEnd) : null;
  return Boolean(end && !Number.isNaN(end.getTime()) && end.getTime() > now.getTime());
}

export async function getSubscription(userId) {
  if (!userId) return null;
  const sql = getSql();
  const [s] = await sql`
    select user_id, provider, customer_id, subscription_id, product_id, plan, status, cancel_at_period_end,
           current_period_end, created_at, updated_at
    from subscriptions where user_id = ${userId}`;
  return s || null;
}

const STAFF = new Set(['editor', 'admin']);

/**
 * Reading access for a signed-in user. Staff always; everyone while the
 * paywall is off; otherwise only with a subscription that grants access.
 * @returns {Promise<{ok:boolean, reason:'staff'|'open'|'subscribed'|'no_subscription'|'lapsed', subscription:object|null}>}
 */
export async function readingAccess(user) {
  if (user && STAFF.has(user.role)) return { ok: true, reason: 'staff', subscription: null };
  if (!paywallEnabled()) return { ok: true, reason: 'open', subscription: null };
  if (!user) return { ok: false, reason: 'no_subscription', subscription: null };
  const subscription = await getSubscription(user.id);
  if (!subscription) return { ok: false, reason: 'no_subscription', subscription: null };
  return grantsAccess(subscription.status, subscription.current_period_end)
    ? { ok: true, reason: 'subscribed', subscription }
    : { ok: false, reason: 'lapsed', subscription };
}
