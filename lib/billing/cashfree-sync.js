import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { grantsAccess } from './access.js';
import {
  cancelCashfreeSubscription,
  getCashfreeOrder,
  getCashfreeOrderPayments,
  getCashfreeSubscription,
  orderOutcome,
  parseCashfreeId,
  rowFromOrder,
  rowFromSubscription,
  subscriptionOutcome,
} from './cashfree.js';

/**
 * Writes Cashfree's state of one subscription or yearly payment to the
 * reader's subscriptions row. Called from the webhook and when the reader
 * comes back from Cashfree's page, with the state fetched from Cashfree
 * itself, so it can run any number of times and in any order.
 *
 * A new subscription takes the row only once it gives access (paid, or its
 * free trial has begun): a checkout left unfinished never uses up the free
 * trial or replaces a subscription that still works.
 * @param {object} row  from rowFromSubscription / rowFromOrder
 * @param {{id:string,type:string,payload:object}|null} event  webhook to record in billing_events
 */
export async function applyCashfreeRow(sql, row, event = null) {
  const outcome = await sql.begin(async (tx) => {
    const [profile] = await tx`select id from profiles where id = ${row.userId}`;
    if (event) {
      await tx`
        insert into billing_events (id, type, user_id, payload)
        values (${event.id}, ${String(event.type || 'unknown').slice(0, 100)}, ${profile ? row.userId : null}, ${tx.json(event.payload ?? {})})
        on conflict (id) do nothing`;
    }
    if (!profile) return { result: 'unmatched' };

    const [current] = await tx`
      select provider, subscription_id, status, current_period_end from subscriptions where user_id = ${row.userId} for update`;
    if (current?.subscription_id === row.subscription_id) {
      await tx`
        update subscriptions set
          status = ${row.status}, cancel_at_period_end = ${row.cancel_at_period_end},
          current_period_end = coalesce(${row.current_period_end}, current_period_end), last_event_at = now()
        where user_id = ${row.userId}`;
      return { result: 'updated', status: row.status };
    }

    if (!grantsAccess(row.status, row.current_period_end)) return { result: 'not_started', status: row.status };
    // A subscription that still gives access is replaced only by one that is running now.
    if (current && grantsAccess(current.status, current.current_period_end) && row.status !== 'active') {
      return { result: 'superseded', status: row.status };
    }
    await tx`
      insert into subscriptions (user_id, provider, customer_id, subscription_id, product_id, plan, status,
        cancel_at_period_end, current_period_end, last_event_at)
      values (${row.userId}, 'cashfree', null, ${row.subscription_id}, ${row.product_id}, ${row.plan}, ${row.status},
        ${row.cancel_at_period_end}, ${row.current_period_end}, now())
      on conflict (user_id) do update set
        provider = 'cashfree', customer_id = null, subscription_id = excluded.subscription_id,
        product_id = excluded.product_id, plan = excluded.plan, status = excluded.status,
        cancel_at_period_end = excluded.cancel_at_period_end, current_period_end = excluded.current_period_end,
        last_event_at = excluded.last_event_at`;
    // Two AutoPay subscriptions running at once (two checkouts finished side by side) would take ₹99 twice.
    const replaced =
      current?.provider === 'cashfree' && current.status === 'active' && parseCashfreeId(current.subscription_id)?.object === 'subscription'
        ? current.subscription_id
        : null;
    return { result: 'applied', status: row.status, replaced };
  });

  if (outcome.replaced) {
    try {
      await cancelCashfreeSubscription(outcome.replaced);
      log.info('billing.cashfree_duplicate_cancelled', { subscription: outcome.replaced, kept: row.subscription_id });
    } catch (err) {
      log.error('billing.cashfree_duplicate_cancel_failed', { error: err, subscription: outcome.replaced });
    }
  }
  return outcome;
}

/**
 * Cashfree's state of one of our checkouts: the row to apply (null when
 * there is nothing to apply yet) and the outcome for the reader ('paid',
 * 'failed' or 'waiting').
 */
export async function checkCashfreeCheckout(ref) {
  if (ref.object === 'subscription') {
    const s = await getCashfreeSubscription(ref.id);
    return { row: rowFromSubscription(s), outcome: subscriptionOutcome(s) };
  }
  const o = await getCashfreeOrder(ref.id);
  const row = rowFromOrder(o);
  if (row) return { row, outcome: 'paid' };
  const payments = await getCashfreeOrderPayments(ref.id).catch(() => []);
  return { row: null, outcome: orderOutcome(o, payments) };
}

/**
 * Asks Cashfree about one of the signed-in reader's own checkouts and applies
 * the answer, so the payment step can move on without waiting for the
 * webhook. Ids that belong to another account are refused.
 * @returns {Promise<{result:string, status?:string, outcome:'paid'|'failed'|'waiting'|null}>}
 */
export async function syncCashfreeCheckout(user, id) {
  const ref = parseCashfreeId(id);
  if (!user || !ref || ref.userId !== user.id) return { result: 'not_yours', outcome: null };
  const { row, outcome } = await checkCashfreeCheckout(ref);
  if (!row) return { result: 'not_paid', outcome };
  return { ...(await applyCashfreeRow(getSql(), row)), outcome };
}
