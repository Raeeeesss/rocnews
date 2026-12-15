import { getCurrentUser } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'no-store' };

/**
 * Has the signed-in reader's payment been confirmed yet? Asked by the payment
 * step (PlanPicker) after the reader comes back from Dodo's page, so the page
 * can move on by itself. Only yes or no for the reader's own account.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false }, { status: 401, headers: NO_STORE });
  const access = await readingAccess(user);
  return Response.json({ ok: Boolean(access.ok) }, { headers: NO_STORE });
}
