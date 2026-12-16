import { getCurrentUser } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { parseCashfreeId } from '@/lib/billing/cashfree';
import { syncCashfreeCheckout } from '@/lib/billing/cashfree-sync';
import { cashfreeConfigured } from '@/lib/env';
import { log } from '@/lib/log';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'no-store' };

/**
 * Has the signed-in reader's payment been confirmed yet? Asked by the payment
 * step (PlanPicker, UpiPlanPicker) after the reader went to pay, so the page
 * can move on by itself. Only yes or no for the reader's own account.
 * `?cf=<id>`: a Cashfree checkout of the reader's own, checked with Cashfree
 * directly instead of waiting for its webhook; `failed: true` when that
 * payment did not go through (nothing more to wait for).
 */
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  let access = await readingAccess(user);
  let failed = false;
  const cf = new URL(request.url).searchParams.get('cf');
  if (!access.ok && cf && cashfreeConfigured() && parseCashfreeId(cf)?.userId === user.id) {
    try {
      failed = (await syncCashfreeCheckout(user, cf)).outcome === 'failed';
      access = await readingAccess(user);
    } catch (err) {
      log.warn('billing.cashfree_sync_failed', { error: err, ref: cf });
    }
  }
  return Response.json({ ok: Boolean(access.ok), ...(failed && !access.ok ? { failed: true } : {}) }, { headers: NO_STORE });
}
