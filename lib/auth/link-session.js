import { registerDevice } from './devices.js';

/**
 * After an email link signed a reader in: make this browser their one device
 * (signing out the old one), or sign out again when the monthly device switches
 * are used up.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase the cookie client that holds the new session
 * @param {Request} request
 * @returns {Promise<{ok: boolean, reason?: 'no_user'|'device_limit'}>}
 */
export async function claimLinkDevice(supabase, request) {
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return { ok: false, reason: 'no_user' };
  const device = await registerDevice(data.user.id, { userAgent: request.headers.get('user-agent') || '' });
  if (!device.ok) {
    await supabase.auth.signOut();
    return { ok: false, reason: 'device_limit' };
  }
  if (device.replaced) await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
  return { ok: true };
}
