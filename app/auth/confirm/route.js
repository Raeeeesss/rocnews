import { NextResponse } from 'next/server';
import { safeNext, supabaseConfigured, supabaseServer } from '@/lib/auth';

/**
 * Supabase email links (signup confirmation, password recovery) land here.
 * Supports both the token_hash (verifyOtp) and PKCE code flows.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'), '/');
  const fail = NextResponse.redirect(new URL('/signin?error=link', url.origin));
  if (!supabaseConfigured()) return fail;
  const supabase = await supabaseServer();
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const code = url.searchParams.get('code');
  let error = null;
  if (tokenHash && type) ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  else if (code) ({ error } = await supabase.auth.exchangeCodeForSession(code));
  else return fail;
  if (error) return fail;
  return NextResponse.redirect(new URL(next, url.origin));
}
