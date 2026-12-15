/**
 * "Continue with Google" inside the iPhone Home Screen app.
 *
 * In a Home Screen app, iOS opens Google's page in a separate browser window
 * (a sheet over the app) that keeps its own cookies, and the way back from
 * Google stays in that window. So the usual return (/auth/confirm exchanging
 * the code with the PKCE verifier cookie) cannot sign the app in: the sheet
 * has no verifier, and whatever it signs in is not the app.
 *
 * The hand-off: the app starts the sign-in as usual, so the PKCE verifier
 * cookie is in the app, and keeps the code challenge in a short-lived cookie
 * of its own. Google returns the sheet to /auth/app-google, which only says
 * "go back to the app". Meanwhile the app asks /api/auth/app-google every few
 * seconds: once Supabase has recorded who signed in for that challenge
 * (auth.flow_state), the app exchanges the code itself, with its own verifier,
 * and is signed in. The code never leaves the server, and only the browser
 * holding the verifier can use it.
 */

export const APP_GOOGLE_COOKIE = 'rn_app_google';
/** How long a started Google sign-in in the app can take. */
export const APP_GOOGLE_MAX_MS = 10 * 60 * 1000;

/** The PKCE code challenge in Supabase's authorize URL, or null. */
export function codeChallengeFromUrl(url) {
  try {
    const u = new URL(url);
    const c = u.searchParams.get('code_challenge');
    return c && /^[A-Za-z0-9_-]{43,128}$/.test(c) ? c : null;
  } catch {
    return null;
  }
}

export function appGoogleCookieValue({ challenge, next, at = Date.now() }) {
  return JSON.stringify({ c: challenge, n: next, t: at });
}

/** The started sign-in from the cookie, or null when missing, malformed or too old. */
export function readAppGoogleCookie(value, now = Date.now()) {
  if (!value) return null;
  try {
    const v = JSON.parse(value);
    if (typeof v?.c !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(v.c)) return null;
    if (typeof v.t !== 'number' || now - v.t > APP_GOOGLE_MAX_MS || v.t > now + 60_000) return null;
    return { challenge: v.c, next: typeof v.n === 'string' ? v.n : '/', at: v.t };
  } catch {
    return null;
  }
}
