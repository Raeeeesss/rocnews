import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { getSql, isDatabaseConfigured } from '../db/index.js';
import { authProvider, adminEmails, siteUrl, supabasePublicKey } from '../env.js';
import { log } from '../log.js';
import { hashPassword, verifyPassword } from './password.js';
import { deviceState } from './devices.js';

/**
 * Authentication with two interchangeable providers:
 *  - "supabase": Supabase Auth via @supabase/ssr (production). Session cookies
 *    are refreshed in proxy.js; identity is verified with auth.getClaims().
 *  - "local": a self-contained provider for standalone Postgres (development,
 *    self-hosting): scrypt password hashes in auth.users and an HS256-signed,
 *    httpOnly session cookie. No email verification or password-reset email.
 * Either way, user data access goes through withUser() so Postgres RLS is enforced.
 */

export const SESSION_COOKIE = 'rn_session';
const SESSION_DAYS = 30;

function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be set (32+ characters) for AUTH_PROVIDER=local');
  return new TextEncoder().encode(secret);
}

export function supabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && supabasePublicKey());
}

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, supabasePublicKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there; proxy.js refreshes them.
        }
      },
    },
  });
}

/**
 * For sending password-reset emails: a link that works in any browser or on
 * another device. (The cookie client uses PKCE, whose link only works in the
 * browser that asked for it.) The link brings the session in the address after
 * "#"; /auth/finish reads it.
 */
export function supabaseLinkClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, supabasePublicKey(), {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Only same-origin relative paths are allowed as post-login destinations. */
export function safeNext(next, fallback = '/') {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next.slice(0, 500);
}

export async function loadProfile(id, email) {
  const sql = getSql();
  let [p] = await sql`select id, email, display_name, role, onboarded from profiles where id = ${id}`;
  if (!p) {
    // Defensive: the auth trigger normally creates this row.
    await sql`insert into profiles (id, email, display_name) values (${id}, ${email}, ${email?.split('@')[0] ?? null}) on conflict (id) do nothing`;
    await sql`insert into user_preferences (user_id) values (${id}) on conflict (user_id) do nothing`;
    [p] = await sql`select id, email, display_name, role, onboarded from profiles where id = ${id}`;
  }
  // ADMIN_EMAILS promotion trusts only an email the auth system has VERIFIED
  // (auth.users.email_confirmed_at), never the address a visitor merely typed;
  // otherwise anyone could register a listed-but-unclaimed address. Local sign-ups
  // are unverified, so with AUTH_PROVIDER=local use `npm run admin:grant` instead.
  if (p && email && p.role !== 'admin' && adminEmails().includes(email.toLowerCase())) {
    const [u] = await sql`select lower(email) as email, email_confirmed_at from auth.users where id = ${id}`;
    if (u?.email_confirmed_at && adminEmails().includes(u.email)) {
      await sql`update profiles set role = 'admin' where id = ${id}`;
      await sql`insert into audit_logs (actor_id, action, target_type, target_id, details)
        values (${id}, 'user.promoted_admin', 'profile', ${id}, ${sql.json({ via: 'ADMIN_EMAILS' })})`;
      p.role = 'admin';
    }
  }
  return p ? { id: p.id, email: p.email, displayName: p.display_name, role: p.role, onboarded: p.onboarded } : null;
}

/** The authenticated user from the auth provider, before the device check. */
async function authenticatedUser() {
  if (!isDatabaseConfigured()) return null;
  try {
    if (authProvider() === 'supabase') {
      if (!supabaseConfigured()) return null;
      const supabase = await supabaseServer();
      const { data, error } = await supabase.auth.getClaims();
      const claims = data?.claims;
      if (error || !claims?.sub) return null;
      return await loadProfile(claims.sub, claims.email);
    }
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, sessionKey(), { algorithms: ['HS256'], issuer: 'rocnews' });
    const sql = getSql();
    const [u] = await sql`select id, email, updated_at from auth.users where id = ${payload.sub}`;
    // Tokens issued before a password change (updated_at) are rejected.
    if (!u || (payload.pv && Number(payload.pv) < Math.floor(new Date(u.updated_at).getTime() / 1000))) return null;
    return await loadProfile(u.id, u.email);
  } catch (err) {
    if (err?.code !== 'ERR_JWT_EXPIRED' && err?.code !== 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED') {
      log.warn('auth.current_user_failed', { error: err?.message });
    }
    return null;
  }
}

/**
 * Auth session plus this browser's device state, memoised per request.
 * device: 'ok' | 'exempt' (staff, or binding off) | 'missing' (no device cookie yet) | 'revoked' (signed in elsewhere).
 */
export const getSession = cache(async () => {
  const user = await authenticatedUser();
  if (!user) return { user: null, device: 'none' };
  let device = 'exempt';
  try {
    device = await deviceState(user);
  } catch (err) {
    log.warn('auth.device_state_failed', { error: err?.message });
  }
  return { user, device };
});

/** The signed-in user on an active device (or null), memoised per request. */
export const getCurrentUser = cache(async () => {
  const { user, device } = await getSession();
  return user && (device === 'ok' || device === 'exempt') ? user : null;
});

/** Redirects a session that is not usable on this browser; returns the user otherwise. */
export function redirectForDevice(session, next) {
  const n = encodeURIComponent(safeNext(next));
  if (session.user && session.device === 'revoked') redirect(`/signin?reason=device&next=${n}`);
  if (session.user && session.device === 'missing') redirect(`/device?next=${n}`);
  return session.user && session.device !== 'none' ? session.user : null;
}

export async function requireUser(next = '/') {
  const user = redirectForDevice(await getSession(), next);
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

export const isStaff = (user) => user?.role === 'editor' || user?.role === 'admin';

/** Staff areas 404 for everyone else (do not reveal that they exist). */
export async function requireStaff() {
  const user = await getCurrentUser();
  if (!isStaff(user)) notFound();
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') notFound();
  return user;
}

// ── Local provider operations ───────────────────────────────────────────────

async function issueLocalSession(user) {
  const pv = Math.floor(new Date(user.updated_at).getTime() / 1000);
  const token = await new SignJWT({ email: user.email, pv })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer('rocnews')
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(sessionKey());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function localSignUp({ email, password, displayName }) {
  const sql = getSql();
  const hash = await hashPassword(password);
  const rows = await sql`
    insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data)
    values (${email}, ${hash}, null, ${sql.json({ display_name: displayName || null })})
    on conflict (email) do nothing
    returning id, email, updated_at`;
  if (!rows.length) return { ok: false, error: 'An account with this email already exists. Sign in instead.' };
  await issueLocalSession(rows[0]);
  return { ok: true, userId: rows[0].id };
}

export async function localSignIn({ email, password }) {
  const sql = getSql();
  const [u] = await sql`select id, email, encrypted_password, updated_at from auth.users where email = ${email}`;
  // Verify against a dummy hash when the user is missing to keep timing uniform.
  const ok = await verifyPassword(password, u?.encrypted_password || 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
  if (!u || !ok) return { ok: false, error: 'Email or password is incorrect.' };
  await sql`update auth.users set last_sign_in_at = now() where id = ${u.id}`;
  await issueLocalSession(u);
  return { ok: true, userId: u.id };
}

export async function localChangePassword(userId, current, next) {
  const sql = getSql();
  const [u] = await sql`select encrypted_password from auth.users where id = ${userId}`;
  if (!u || !(await verifyPassword(current, u.encrypted_password))) return { ok: false, error: 'Current password is incorrect.' };
  // updated_at moves forward → all older sessions become invalid; re-issue this one.
  const [updated] = await sql`
    update auth.users set encrypted_password = ${await hashPassword(next)}, updated_at = now() + interval '1 second'
    where id = ${userId} returning id, email, updated_at`;
  await issueLocalSession(updated);
  return { ok: true };
}

export async function signOutCurrent() {
  if (authProvider() === 'supabase') {
    if (supabaseConfigured()) await (await supabaseServer()).auth.signOut();
    return;
  }
  (await cookies()).delete(SESSION_COOKIE);
}

export function authCallbackUrl(next = '/') {
  return `${siteUrl()}/auth/confirm?next=${encodeURIComponent(safeNext(next))}`;
}
