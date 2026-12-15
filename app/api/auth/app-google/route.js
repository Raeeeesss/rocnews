import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { safeNext, supabaseConfigured, supabaseServer } from '@/lib/auth';
import { APP_GOOGLE_COOKIE, readAppGoogleCookie } from '@/lib/auth/app-google';
import { claimLinkDevice } from '@/lib/auth/link-session';
import { getSql } from '@/lib/db';
import { authProvider } from '@/lib/env';
import { log } from '@/lib/log';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

/**
 * The iPhone Home Screen app asks here, every few seconds, whether the Google
 * sign-in it started (in a separate window) has finished; when it has, the app
 * exchanges the code itself and is signed in (see lib/auth/app-google.js).
 * Answers { state: 'waiting' | 'signed_in' | 'expired' | 'failed' | 'device_limit' | 'unavailable' }.
 */
export const dynamic = 'force-dynamic';

const json = (body, status = 200) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request) {
  if (authProvider() !== 'supabase' || !supabaseConfigured()) return json({ state: 'unavailable' }, 404);
  if (!(await rateLimit(`appgoogle:${await clientIp()}`, { windowSeconds: 600, max: 400 }))) return json({ state: 'waiting' }, 429);
  const store = await cookies();
  const started = readAppGoogleCookie(store.get(APP_GOOGLE_COOKIE)?.value);
  if (!started) return json({ state: 'expired' });

  // Supabase records who signed in against the code challenge when Google sends
  // the reader back; the code is then waiting to be exchanged (for a few minutes).
  let row;
  try {
    [row] = await getSql()`
      select auth_code from auth.flow_state
      where code_challenge = ${started.challenge} and user_id is not null and auth_code is not null
        and created_at > now() - interval '10 minutes'
      order by created_at desc
      limit 1`;
  } catch (err) {
    log.warn('auth.app_google_lookup_failed', { error: err?.message });
    return json({ state: 'unavailable' });
  }
  if (!row) return json({ state: 'waiting' });

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(row.auth_code);
  store.delete(APP_GOOGLE_COOKIE);
  if (error) {
    log.warn('auth.app_google_exchange_failed', { error: error.message });
    return json({ state: 'failed' });
  }
  const device = await claimLinkDevice(supabase, request);
  if (!device.ok) return json({ state: device.reason === 'device_limit' ? 'device_limit' : 'failed' });
  log.info('auth.app_google_signed_in');
  return json({ state: 'signed_in', next: safeNext(started.next, '/') });
}
