import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { grantsAccess } from './access.js';
import { getCashfreeOrder, getCashfreeOrderPayments, orderOutcome, paidUntil, parseCashfreeId, rowFromOrder } from './cashfree.js';

/**
 * Writes one paid Cashfree payment to the reader's subscriptions row. Called
 * from the webhook and when the reader comes back from Cashfree's page, with
 * the state fetched from Cashfree itself, so it can run any number of times
 * and in any order: each payment is counted once (a marker row in
 * billing_events, "cf_paid_<id>").
 *
 * A payment made while an earlier rupee payment still runs starts where that
 * one ends (paying early loses no day); otherwise it starts at the order's
 * time. A subscription that still gives access through Dodo (card) is never
 * replaced: that reader is sent to Account → Billing before paying.
 * @param {object} row  from rowFromOrder
 * @param {{id:string,type:string,payload:object}|null} event  webhook to record in billing_events
 */
export async function applyCashfreeRow(sql, row, event = null) {
  return sql.begin(async (tx) => {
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
    const covered = Boolean(current && grantsAccess(current.status, current.current_period_end));
    if (covered && current.provider !== 'cashfree') {
      // Paid in rupees while a card subscription still runs (the payment step sends such readers to Billing first).
      log.error('billing.cashfree_paid_not_counted', { ref: row.subscription_id, provider: current.provider });
      return { result: 'superseded', status: row.status };
    }

    const [fresh] = await tx`
      insert into billing_events (id, type, user_id, payload)
      values (${`cf_paid_${row.subscription_id}`}, 'cashfree.payment_counted', ${row.userId}, ${tx.json({ ref: row.subscription_id, plan: row.plan })})
      on conflict (id) do nothing
      returning id`;
    // Counted before (or it is the payment already on the row, from before these markers).
    if (!fresh || current?.subscription_id === row.subscription_id) return { result: 'updated', status: current?.status ?? row.status };

    const runningEnd = covered && current.current_period_end ? new Date(current.current_period_end) : null;
    const end = runningEnd && runningEnd > row.paid_at ? paidUntil(row.plan, runningEnd, { bonus: row.bonus }) : row.current_period_end;
    // Paid so long ago that its time is already over (a very late event): nothing to give.
    if (!grantsAccess(row.status, end)) return { result: 'not_started', status: row.status };
    await tx`
      insert into subscriptions (user_id, provider, customer_id, subscription_id, product_id, plan, status,
        cancel_at_period_end, current_period_end, last_event_at)
      values (${row.userId}, 'cashfree', null, ${row.subscription_id}, ${row.product_id}, ${row.plan}, ${row.status},
        ${row.cancel_at_period_end}, ${end}, now())
      on conflict (user_id) do update set
        provider = 'cashfree', customer_id = null, subscription_id = excluded.subscription_id,
        product_id = excluded.product_id, plan = excluded.plan, status = excluded.status,
        cancel_at_period_end = excluded.cancel_at_period_end, current_period_end = excluded.current_period_end,
        last_event_at = excluded.last_event_at`;
    return { result: runningEnd ? 'extended' : 'applied', status: row.status, until: end };
  });
}

/**
 * Cashfree's state of one of our payments: the row to apply (null when there
 * is nothing to apply yet) and the outcome for the reader ('paid', 'failed'
 * or 'waiting').
 */
export async function checkCashfreeCheckout(ref) {
  const o = await getCashfreeOrder(ref.id);
  const row = rowFromOrder(o);
  if (row) return { row, outcome: 'paid' };
  const payments = await getCashfreeOrderPayments(ref.id).catch(() => []);
  return { row: null, outcome: orderOutcome(o, payments) };
}

/**
 * Asks Cashfree about one of the signed-in reader's own payments and applies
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

/**
 * Where one of the reader's own payments stands: 'paid' once it is counted
 * on their row, else Cashfree's answer ('paid', 'failed' or 'waiting');
 * null for an id that is not theirs. Asked while the reader waits, so a
 * reader who can already read (paying for more time) is not sent on before
 * this payment itself is through.
 */
export async function paymentState(user, id) {
  const ref = parseCashfreeId(id);
  if (!user || !ref || ref.userId !== user.id) return null;
  const [counted] = await getSql()`select 1 from billing_events where id = ${`cf_paid_${ref.id}`}`;
  if (counted) return 'paid';
  return (await syncCashfreeCheckout(user, ref.id)).outcome;
}
