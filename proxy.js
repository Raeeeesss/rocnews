import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Runs before matched routes. With AUTH_PROVIDER=supabase it refreshes the
 * Supabase session cookies once per navigation (the recommended @supabase/ssr
 * pattern). With the local provider it is a pass-through.
 */
export async function proxy(request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.AUTH_PROVIDER !== 'supabase' || !url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers || {})) response.headers.set(k, v);
      },
    },
  });
  // Validates (and if needed refreshes) the session. Do not add logic between
  // client creation and this call.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|icons/|sw.js|manifest.webmanifest|robots.txt|sitemap.xml|api/cron|api/health|api/version|api/billing/webhook|api/billing/cashfree|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
};
