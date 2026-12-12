import { getSql, isDatabaseConfigured } from '@/lib/db';
import { billingConfigured } from '@/lib/env';
import { handleWebhook, verifyWebhook } from '@/lib/billing/webhook';
import { log } from '@/lib/log';

export const dynamic = 'force-dynamic';

/**
 * Dodo Payments webhook endpoint. Register https://<domain>/api/billing/webhook
 * in the Dodo dashboard and put its signing key in DODO_PAYMENTS_WEBHOOK_KEY.
 * Unsigned or tampered requests get 401; processing errors get 500 so Dodo retries.
 */
export async function POST(request) {
  // Also refuses test-mode events on the production site (see billingConfigured).
  if (!billingConfigured() || !isDatabaseConfigured()) {
    return Response.json({ ok: false, error: 'Billing is not configured' }, { status: 503 });
  }
  const raw = await request.text();
  if (raw.length > 512 * 1024) return Response.json({ ok: false, error: 'Payload too large' }, { status: 413 });
  let verified;
  try {
    verified = verifyWebhook(raw, request.headers);
  } catch {
    return Response.json({ ok: false, error: 'Invalid signature' }, { status: 401 });
  }
  try {
    const result = await handleWebhook(getSql(), verified);
    return Response.json({ ok: true, ...result });
  } catch (err) {
    log.error('billing.webhook_failed', { error: err, id: verified.id, type: verified.event?.type });
    return Response.json({ ok: false, error: 'Processing failed' }, { status: 500 });
  }
}
