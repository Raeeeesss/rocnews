import { getSql } from '../db/index.js';
import { paywallEnabled } from '../env.js';
import { FREE_DAYS_SINCE, TRIAL_DAYS, freeDaysLeft, trialEligible, trialEndsAt } from './trial.js';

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

/** The free days of a reader who has not subscribed yet: { endsAt, daysLeft }, or null. */
export async function freeDays(userId, subscription = null) {
  if (!userId || !trialEligible(subscription)) return null;
  const sql = getSql();
  const [p] = await sql`select created_at from profiles where id = ${userId}`;
  return p ? { endsAt: trialEndsAt(p.created_at), daysLeft: freeDaysLeft(p.created_at) } : null;
}

/** The same rule in SQL, for alert queries that join profiles as pr and subscriptions as sb. */
export const freeDaysSql = (sql) => sql`(
  ${TRIAL_DAYS}::int > 0 and (sb.user_id is null or sb.status in ('pending', 'failed'))
  and greatest(pr.created_at, ${FREE_DAYS_SINCE}::timestamptz) + make_interval(days => ${TRIAL_DAYS}::int) > now())`;

const STAFF = new Set(['editor', 'admin']);

/**
 * Reading access for a signed-in user. Staff always; everyone while the
 * paywall is off; otherwise during the free days, or with a subscription that grants access.
 * @returns {Promise<{ok:boolean, reason:'staff'|'open'|'subscribed'|'trial'|'no_subscription'|'lapsed', subscription:object|null, trial?:{endsAt:Date, daysLeft:number}}>}
 */
export async function readingAccess(user) {
  if (user && STAFF.has(user.role)) return { ok: true, reason: 'staff', subscription: null };
  if (!paywallEnabled()) return { ok: true, reason: 'open', subscription: null };
  if (!user) return { ok: false, reason: 'no_subscription', subscription: null };
  const subscription = await getSubscription(user.id);
  if (subscription && grantsAccess(subscription.status, subscription.current_period_end)) return { ok: true, reason: 'subscribed', subscription };
  const trial = await freeDays(user.id, subscription);
  if (trial?.daysLeft > 0) return { ok: true, reason: 'trial', subscription, trial };
  return { ok: false, reason: subscription ? 'lapsed' : 'no_subscription', subscription };
}
