import { NextResponse } from 'next/server';
import { supabaseConfigured, supabaseServer } from '@/lib/auth';
import { claimLinkDevice } from '@/lib/auth/link-session';
import { siteUrl } from '@/lib/env';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

/**
 * Finishes an email link that brought the session after "#" (password reset
 * and other Supabase links in the implicit flow). /auth/finish posts the
 * tokens here; Supabase checks them, and the session is stored in this
 * browser's cookies like a normal sign-in.
 * Only RocNews's own pages may call this (no signing a reader into another account).
 */
export async function POST(request) {
  const own = new URL(request.url).origin;
  const origin = request.headers.get('origin');
  if (!origin || (origin !== own && origin !== new URL(siteUrl()).origin)) {
    return NextResponse.json({ ok: false, error: 'Not allowed.' }, { status: 403 });
  }
  if (!supabaseConfigured()) return NextResponse.json({ ok: false, error: 'Sign-in is not available.' }, { status: 503 });
  if (!(await rateLimit(`link-session:${await clientIp()}`, { windowSeconds: 3600, max: 20 }))) {
    return NextResponse.json({ ok: false, error: 'Too many tries. Please wait a few minutes.' }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const accessToken = typeof body.access_token === 'string' ? body.access_token.slice(0, 4000) : '';
  const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token.slice(0, 1000) : '';
  if (!accessToken || !refreshToken) return NextResponse.json({ ok: false, error: 'This link is incomplete.' }, { status: 400 });

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) return NextResponse.json({ ok: false, error: 'expired' }, { status: 400 });
  const device = await claimLinkDevice(supabase, request);
  if (!device.ok) return NextResponse.json({ ok: false, error: device.reason || 'expired' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
