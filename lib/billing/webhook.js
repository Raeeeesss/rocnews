import { Webhook } from 'standardwebhooks';
import { log } from '../log.js';
import { grantsAccess } from './access.js';
import { planForProduct } from './plans.js';

/**
 * Dodo Payments webhooks (Standard Webhooks signing). Subscriptions are only
 * ever written from verified webhook events, never from the browser.
 */

const STATUSES = ['pending', 'active', 'past_due', 'on_hold', 'paused', 'cancelled', 'failed', 'expired'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Verifies the signature and timestamp (±5 min) and parses the body.
 * @param {string} rawBody  the request body exactly as received
 * @param {Headers} headers
 * @throws when the signature, timestamp or headers are invalid
 */
export function verifyWebhook(rawBody, headers, key = process.env.DODO_PAYMENTS_WEBHOOK_KEY) {
  if (!key) throw new Error('DODO_PAYMENTS_WEBHOOK_KEY is not set');
  const h = {
    'webhook-id': headers.get('webhook-id') || '',
    'webhook-signature': headers.get('webhook-signature') || '',
    'webhook-timestamp': headers.get('webhook-timestamp') || '',
  };
  new Webhook(key).verify(rawBody, h);
  const event = JSON.parse(rawBody);
  return { id: h['webhook-id'], event };
}

/** Maps a subscription.* event to our subscriptions row (pure; exported for tests). */
export function subscriptionFromEvent(event) {
  const d = event?.data;
  if (typeof event?.type !== 'string' || !event.type.startsWith('subscription.') || !d?.subscription_id) return null;
  if (!STATUSES.includes(d.status)) return null;
  // In a payment grace period the deadline is past_due_ends_at; otherwise access runs to the next billing date.
  const end = d.status === 'past_due' && d.past_due_ends_at ? d.past_due_ends_at : d.next_billing_date;
  const periodEnd = end ? new Date(end) : null;
  return {
    subscription_id: String(d.subscription_id),
    customer_id: d.customer?.customer_id ? String(d.customer.customer_id) : null,
    email: d.customer?.email ? String(d.customer.email).toLowerCase() : null,
    product_id: d.product_id ? String(d.product_id) : null,
    plan: planForProduct(d.product_id), // null: not a RocNews product, never applied
    status: d.status,
    cancel_at_period_end: Boolean(d.cancel_at_next_billing_date),
    current_period_end: periodEnd && !Number.isNaN(periodEnd.getTime()) ? periodEnd : null,
    user_hint: typeof d.metadata?.user_id === 'string' && UUID.test(d.metadata.user_id) ? d.metadata.user_id : null,
    event_at: event.timestamp && !Number.isNaN(new Date(event.timestamp).getTime()) ? new Date(event.timestamp) : new Date(),
  };
}

/** Our user for a subscription: checkout metadata, then a known customer/subscription id, then the email. */
async function resolveUser(tx, sub) {
  if (sub.user_hint) {
    const [p] = await tx`select id from profiles where id = ${sub.user_hint}`;
    if (p) return p.id;
  }
  const [known] = await tx`
    select user_id from subscriptions
    where subscription_id = ${sub.subscription_id} or (${sub.customer_id}::text is not null and customer_id = ${sub.customer_id})
    limit 1`;
  if (known) return known.user_id;
  if (sub.email) {
    const [p] = await tx`select id from profiles where lower(email) = ${sub.email} limit 1`;
    if (p) return p.id;
  }
  return null;
}

/**
 * Applies one verified event. Idempotent (the webhook-id is recorded once) and
 * order-safe (an event older than the last one applied is logged but ignored).
 */
export async function handleWebhook(sql, { id, event }) {
  if (!id) throw new Error('webhook-id missing');
  return sql.begin(async (tx) => {
    const sub = subscriptionFromEvent(event);
    const userId = sub ? await resolveUser(tx, sub) : null;
    const [logged] = await tx`
      insert into billing_events (id, type, user_id, payload)
      values (${id}, ${String(event?.type || 'unknown').slice(0, 100)}, ${userId}, ${tx.json(event ?? {})})
      on conflict (id) do nothing
      returning id`;
    if (!logged) return { result: 'duplicate' };
    if (!sub) return { result: 'ignored', type: event?.type };
    if (!sub.plan) {
      // Another product in the same Dodo account (or a cheaper test product) must not unlock RocNews.
      log.warn('billing.unknown_product', { subscription: sub.subscription_id, product: sub.product_id, type: event.type });
      return { result: 'unknown_product' };
    }
    if (!userId) {
      log.warn('billing.unmatched_subscription', { subscription: sub.subscription_id, type: event.type });
      return { result: 'unmatched' };
    }

    const [current] = await tx`select subscription_id, status, current_period_end, last_event_at from subscriptions where user_id = ${userId} for update`;
    if (current) {
      const sameSub = current.subscription_id === sub.subscription_id;
      if (sameSub && current.last_event_at && new Date(current.last_event_at) > sub.event_at) return { result: 'stale' };
      // A late event from an older subscription never replaces a newer one that still grants access.
      if (!sameSub && grantsAccess(current.status, current.current_period_end) && !grantsAccess(sub.status, sub.current_period_end)) {
        return { result: 'superseded' };
      }
    }
    await tx`
      insert into subscriptions (user_id, provider, customer_id, subscription_id, product_id, plan, status,
        cancel_at_period_end, current_period_end, last_event_at)
      values (${userId}, 'dodo', ${sub.customer_id}, ${sub.subscription_id}, ${sub.product_id}, ${sub.plan}, ${sub.status},
        ${sub.cancel_at_period_end}, ${sub.current_period_end}, ${sub.event_at})
      on conflict (user_id) do update set
        provider = 'dodo', customer_id = coalesce(excluded.customer_id, subscriptions.customer_id),
        subscription_id = excluded.subscription_id, product_id = excluded.product_id, plan = excluded.plan,
        status = excluded.status, cancel_at_period_end = excluded.cancel_at_period_end,
        current_period_end = excluded.current_period_end, last_event_at = excluded.last_event_at`;
    return { result: 'applied', status: sub.status };
  });
}
