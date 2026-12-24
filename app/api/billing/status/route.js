import { getCurrentUser } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { parseCashfreeId } from '@/lib/billing/cashfree';
import { paymentState } from '@/lib/billing/cashfree-sync';
import { cashfreeConfigured } from '@/lib/env';
import { log } from '@/lib/log';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'no-store' };

/**
 * Has the signed-in reader's payment been confirmed yet? Asked by the payment
 * step (PlanPicker, UpiPlanPicker) after the reader went to pay, so the page
 * can move on by itself. Only yes or no for the reader's own account.
 * `?cf=<id>`: one Cashfree payment of the reader's own: yes once that payment
 * itself is through (checked with Cashfree directly instead of waiting for
 * its webhook), even when the reader can already read (paying for more time);
 * `failed: true` when it did not go through (nothing more to wait for).
 */
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  const cf = new URL(request.url).searchParams.get('cf');
  if (cf && cashfreeConfigured() && parseCashfreeId(cf)?.userId === user.id) {
    let state = 'waiting';
    try {
      state = await paymentState(user, cf);
    } catch (err) {
      log.warn('billing.cashfree_sync_failed', { error: err, ref: cf });
    }
    return Response.json({ ok: state === 'paid', ...(state === 'failed' ? { failed: true } : {}) }, { headers: NO_STORE });
  }
  const access = await readingAccess(user);
  return Response.json({ ok: Boolean(access.ok) && access.reason !== 'trial' }, { headers: NO_STORE });
}
