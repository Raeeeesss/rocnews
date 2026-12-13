import { NextResponse } from 'next/server';
import { safeNext, supabaseConfigured, supabaseServer } from '@/lib/auth';
import { claimLinkDevice } from '@/lib/auth/link-session';

/**
 * Supabase email links (signup confirmation, password recovery) land here.
 * Supports the token_hash (verifyOtp) and PKCE code flows; links that bring
 * the session after "#" (implicit flow) and expired links go on to /auth/finish.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'), '/');
  const fail = NextResponse.redirect(new URL('/signin?error=link', url.origin));
  if (!supabaseConfigured()) return fail;
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const code = url.searchParams.get('code');
  // An expired or used link, or one that brings the session after "#" (which only
  // the browser can read): /auth/finish takes it from here. A redirect keeps the "#" part.
  if (url.searchParams.get('error_code') || url.searchParams.get('error') || (!tokenHash && !code)) {
    const finish = new URL('/auth/finish', url.origin);
    for (const k of ['next', 'error', 'error_code', 'error_description']) {
      const v = url.searchParams.get(k);
      if (v) finish.searchParams.set(k, v.slice(0, 300));
    }
    return NextResponse.redirect(finish);
  }
  const supabase = await supabaseServer();
  let error = null;
  if (tokenHash && type) ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  else if (code) ({ error } = await supabase.auth.exchangeCodeForSession(code));
  else return fail;
  if (error) return fail;
  const device = await claimLinkDevice(supabase, request);
  if (!device.ok) return device.reason === 'device_limit' ? NextResponse.redirect(new URL('/signin?error=device_limit', url.origin)) : fail;
  return NextResponse.redirect(new URL(type === 'recovery' ? '/account/password' : next, url.origin));
}
