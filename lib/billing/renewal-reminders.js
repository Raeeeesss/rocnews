import { getSql } from '../db/index.js';
import { cashfreeConfigured } from '../env.js';
import { formatDate } from '../format.js';
import { notifyUser } from '../notifications/index.js';
import { INDIA_PLANS } from './plans.js';

const DAY = 24 * 60 * 60 * 1000;
/** Reminders go out this many days before paid-ahead time ends, and once more on the last day. */
export const REMIND_DAYS = 3;

/**
 * The reminder due now for a reader who paid ahead in rupees (Cashfree), or
 * null: one 3 days before the end, one on the last day. Its key names the
 * payment, so paying again (a new payment on the row) starts afresh and a
 * job that runs twice sends nothing twice.
 * @param {{subscription_id:string, plan:string, current_period_end:Date|string}} sub
 */
export function renewalReminder(sub, now = new Date()) {
  const end = new Date(sub.current_period_end);
  const left = end.getTime() - now.getTime();
  if (!(left > 0) || left > REMIND_DAYS * DAY) return null;
  const lastDay = left <= DAY;
  const yearly = sub.plan === 'yearly';
  const { monthly, yearly: year } = INDIA_PLANS;
  return {
    dedupeKey: `renew:${sub.subscription_id}:${lastDay ? '1d' : `${REMIND_DAYS}d`}`,
    title: lastDay ? 'Your RocNews time ends tomorrow' : `Your RocNews ${yearly ? 'year' : 'month'} ends on ${formatDate(end)}`,
    body: `${yearly ? `Pay ${year.price} for another year, or ${monthly.price} for a month` : `Pay ${monthly.price} for another month, or ${year.price} for a year`}, to keep reading. Nothing is taken by itself.`,
    url: '/subscribe?pay=upi&renew=1',
  };
}

/**
 * Scheduled: reminds readers whose rupee payment is about to run out (it
 * never renews by itself). The reminder is an in-app notification, which the
 * push job then sends to their phone.
 */
export async function runRenewalReminders({ now = new Date() } = {}) {
  if (!cashfreeConfigured()) return { skipped: 'Cashfree not configured' };
  const sql = getSql();
  const rows = await sql`
    select user_id, subscription_id, plan, current_period_end from subscriptions
    where provider = 'cashfree' and status = 'cancelled'
      and current_period_end > ${now} and current_period_end <= ${new Date(now.getTime() + REMIND_DAYS * DAY)}`;
  let sent = 0;
  for (const r of rows) {
    const reminder = renewalReminder(r, now);
    if (reminder) sent += await notifyUser(sql, { userId: r.user_id, kind: 'system', ...reminder });
  }
  return { due: rows.length, sent };
}
