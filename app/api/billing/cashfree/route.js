import { createHash } from 'node:crypto';
import { getSql, isDatabaseConfigured } from '@/lib/db';
import { cashfreeConfigured } from '@/lib/env';
import { fetchCashfreeRow, referenceFromEvent, verifyCashfreeWebhook } from '@/lib/billing/cashfree';
import { applyCashfreeRow } from '@/lib/billing/cashfree-sync';
import { log } from '@/lib/log';

export const dynamic = 'force-dynamic';

/** What is kept of an event: ids, statuses and amounts, never the payer's name, email or phone number. */
function eventSummary(event, ref) {
  const d = event?.data || {};
  const payment = d.payment || d;
  return {
    type: event?.type ?? null,
    event_time: event?.event_time ?? null,
    ref: ref.id,
    subscription_status: d.subscription_details?.subscription_status ?? null,
    order_status: d.order?.order_status ?? null,
    payment_status: payment.payment_status ?? null,
    payment_amount: payment.payment_amount ?? d.order?.order_amount ?? null,
    cf_payment_id: payment.cf_payment_id ?? null,
  };
}

/**
 * Cashfree webhook endpoint (payments in rupees in India). In the Cashfree
 * dashboard, add https://<domain>/api/billing/cashfree for payment and
 * subscription events. Each signed event only says "something changed": the
 * subscription or payment is then fetched from Cashfree and applied.
 * Unsigned or tampered requests get 401; errors get 500 so Cashfree retries.
 * Cashfree's docs sign payment webhooks with the API secret key; the
 * dashboard also shows a secret for each endpoint, accepted as well when set
 * as CASHFREE_WEBHOOK_SECRET. The logs say which one matched ("api" or
 * "endpoint"), never the keys.
 */
export async function POST(request) {
  // Also refuses sandbox events on the production site (see cashfreeConfigured).
  if (!cashfreeConfigured() || !isDatabaseConfigured()) {
    return Response.json({ ok: false, error: 'Payments in rupees are not configured' }, { status: 503 });
  }
  const raw = await request.text();
  if (raw.length > 512 * 1024) return Response.json({ ok: false, error: 'Payload too large' }, { status: 413 });
  let event;
  let signedWith = null;
  let problem = 'no key set';
  for (const [name, secret] of [
    ['api', process.env.CASHFREE_SECRET_KEY],
    ['endpoint', process.env.CASHFREE_WEBHOOK_SECRET],
  ]) {
    if (!secret) continue;
    try {
      event = verifyCashfreeWebhook(raw, request.headers, { secret });
      signedWith = name;
      break;
    } catch (err) {
      problem = err.message;
    }
  }
  if (!signedWith) {
    log.warn('billing.cashfree_refused', { reason: problem, signed: Boolean(request.headers.get('x-webhook-signature')) });
    return Response.json({ ok: false, error: 'Invalid signature' }, { status: 401 });
  }
  const type = String(event?.type || 'unknown');
  const ref = referenceFromEvent(event);
  if (!ref) {
    // Not about a RocNews checkout (a test event, or another product on the same account).
    log.info('billing.cashfree', { type, result: 'ignored', signedWith });
    return Response.json({ ok: true, result: 'ignored' });
  }
  const key = (request.headers.get('x-idempotency-key') || '').replace(/[^\w.-]/g, '').slice(0, 100);
  const id = `cf_${key || createHash('sha256').update(raw).digest('hex').slice(0, 40)}`;
  try {
    const row = await fetchCashfreeRow(ref);
    const result = row ? await applyCashfreeRow(getSql(), row, { id, type, payload: eventSummary(event, ref) }) : { result: 'not_paid' };
    // One line per event in the Vercel logs (no names, emails or phone numbers).
    log.info('billing.cashfree', { id, type, ref: ref.id, plan: ref.plan, result: result.result, status: result.status ?? null, signedWith });
    return Response.json({ ok: true, result: result.result });
  } catch (err) {
    log.error('billing.cashfree_failed', { error: err, id, type, ref: ref.id });
    return Response.json({ ok: false, error: 'Processing failed' }, { status: 500 });
  }
}
