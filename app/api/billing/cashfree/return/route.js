import { parseCashfreeId } from '@/lib/billing/cashfree';

export const dynamic = 'force-dynamic';

/**
 * Where Cashfree sends the reader back after paying (the return_url).
 * Cashfree comes back with a POST from its own site, and browsers do not
 * send sign-in cookies (SameSite=Lax) with a POST from another site, so the
 * payment step would see a signed-out reader. This answers with a 303: the
 * browser then opens the payment step with an ordinary GET, signed in, and
 * the payment step checks the payment with Cashfree. Nothing is read from
 * the body and nothing is changed here.
 */
function backToPaymentStep(request) {
  const from = new URL(request.url).searchParams;
  const q = new URLSearchParams({ checkout: 'done' });
  const cf = from.get('cf');
  if (parseCashfreeId(cf)) q.set('cf', cf);
  if (from.get('app') === '1') q.set('app', '1');
  if (from.get('trial') === '1') q.set('trial', '1');
  return new Response(null, { status: 303, headers: { location: `/subscribe?${q}`, 'cache-control': 'no-store' } });
}

export const GET = backToPaymentStep;
export const POST = backToPaymentStep;
