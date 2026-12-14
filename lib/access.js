import { redirect } from 'next/navigation';
import { getSession, redirectForDevice, safeNext } from './auth/index.js';
import { readingAccess } from './billing/access.js';
import { paywallEnabled, signInRequired } from './env.js';
import { setupState } from './setup.js';

/**
 * Gate for every news page. Device problems are resolved first (signed in
 * elsewhere → sign in again; no device yet → claim this one). Signed-out
 * visitors go to sign in (to pricing once the paywall is on), and with the
 * paywall on, members without an active subscription go to billing. Call it at the top of the page, next to the data it protects.
 * Pass { signedIn: true } for pages that only make sense with an account.
 * @returns {Promise<{user: object|null, access: {ok:boolean, reason:string}}>}
 */
export async function requireReader(next = '/', { signedIn = false } = {}) {
  const target = encodeURIComponent(safeNext(next));
  const user = redirectForDevice(await getSession(), next);
  if (signedIn && !user) redirect(`/signin?next=${target}`);
  // Every reader finishes the set-up first: topics and alerts, Home Screen, notifications on.
  if (user && !(await setupState(user)).done) redirect(`/onboarding?next=${target}`);
  if (!paywallEnabled()) {
    if (!user && signInRequired()) redirect(`/signin?next=${target}`);
    return { user, access: { ok: true, reason: 'open' } };
  }
  if (!user) redirect(`/pricing?next=${target}`);
  const access = await readingAccess(user);
  if (!access.ok) redirect(`/account/billing?next=${target}`);
  return { user, access };
}

/** The same rule for API routes: returns a reason instead of redirecting. */
export async function readerAccessForApi() {
  const session = await getSession();
  const usable = session.user && (session.device === 'ok' || session.device === 'exempt') ? session.user : null;
  if (!paywallEnabled()) {
    if (!usable && signInRequired()) return { ok: false, status: 401, error: session.user ? 'This account is active on another device.' : 'Sign in to continue.' };
    return { ok: true, user: usable };
  }
  if (!usable) return { ok: false, status: 401, error: session.user ? 'This account is active on another device.' : 'Sign in to continue.' };
  const access = await readingAccess(usable);
  return access.ok ? { ok: true, user: usable } : { ok: false, status: 402, error: 'A RocNews subscription is required.' };
}
