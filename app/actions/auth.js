'use server';

import { TRIAL_DAYS } from '@/lib/billing/trial';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { authProvider, paywallEnabled, siteUrl } from '@/lib/env';
import {
  authCallbackUrl,
  getCurrentUser,
  getSession,
  localChangePassword,
  localSignIn,
  localSignUp,
  safeNext,
  signOutCurrent,
  supabaseConfigured,
  supabaseLinkClient,
  supabaseServer,
} from '@/lib/auth';
import { passwordProblem } from '@/lib/auth/password';
import { googleLoginEnabled } from '@/lib/auth/google';
import { APP_GOOGLE_COOKIE, APP_GOOGLE_MAX_MS, appGoogleCookieValue, codeChallengeFromUrl } from '@/lib/auth/app-google';
import { DEVICE_SWITCH_LIMIT, registerDevice, releaseDevice } from '@/lib/auth/devices';
import { formatDate } from '@/lib/format';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { log } from '@/lib/log';

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(200);
const TOO_MANY = { ok: false, error: 'Too many attempts. Please wait a few minutes and try again.' };

function deviceLimitMessage(nextAt) {
  return `This account has been signed in on ${DEVICE_SWITCH_LIMIT} new devices in the last 30 days, which is the limit. You can add another device from ${formatDate(nextAt)}. Until then, keep using the device you signed in on most recently.`;
}

/**
 * Makes this browser the account's only active device. On the limit, the new
 * session is ended again and the reader is told when a switch is next possible.
 */
async function claimThisDevice(userId) {
  const userAgent = (await headers()).get('user-agent') || '';
  const res = await registerDevice(userId, { userAgent });
  if (!res.ok) {
    await signOutCurrent();
    return { ok: false, error: deviceLimitMessage(res.nextAt) };
  }
  if (res.replaced && authProvider() === 'supabase' && supabaseConfigured()) {
    // End the other devices' Supabase sessions too, not just their RocNews device binding.
    await (await supabaseServer()).auth.signOut({ scope: 'others' }).catch(() => {});
  }
  return { ok: true };
}

function notConfigured() {
  return { ok: false, error: 'Sign-in is not configured on this deployment yet (Supabase credentials missing).' };
}

export async function signUpAction(_prev, formData) {
  const parsed = z
    .object({ email, password: z.string(), displayName: z.string().trim().max(80).optional(), next: z.string().optional() })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { password, displayName, next } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };
  if (!(await rateLimit(`signup:${await clientIp()}`, { windowSeconds: 3600, max: 5 }))) return TOO_MANY;

  if (authProvider() === 'supabase') {
    if (!supabaseConfigured()) return notConfigured();
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password,
      options: { data: { display_name: displayName || null }, emailRedirectTo: authCallbackUrl(firstStep()) },
    });
    if (error) {
      log.warn('auth.signup_failed', { error: error.message });
      return { ok: false, error: 'Could not create the account. If you already have one, sign in instead.' };
    }
    if (!data.session) return { ok: true, message: 'Check your inbox to confirm your email, then sign in.' };
    const claimed = await claimThisDevice(data.user.id);
    if (!claimed.ok) return claimed;
  } else {
    const res = await localSignUp({ email: parsed.data.email, password, displayName });
    if (!res.ok) return res;
    const claimed = await claimThisDevice(res.userId);
    if (!claimed.ok) return claimed;
  }
  const dest = safeNext(next, '/');
  redirect(dest === '/' ? firstStep() : dest);
}

/** After a new account: straight to the set-up. The free days need no payment page. */
function firstStep() {
  return paywallEnabled() && !TRIAL_DAYS ? '/subscribe' : '/onboarding';
}

export async function signInAction(_prev, formData) {
  const parsed = z.object({ email, password: z.string().min(1, 'Enter your password.').max(200), next: z.string().optional() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const ip = await clientIp();
  const allowed =
    (await rateLimit(`signin:ip:${ip}`, { windowSeconds: 600, max: 30 })) &&
    (await rateLimit(`signin:email:${parsed.data.email}`, { windowSeconds: 600, max: 10 }));
  if (!allowed) return TOO_MANY;

  if (authProvider() === 'supabase') {
    if (!supabaseConfigured()) return notConfigured();
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
    if (error) return { ok: false, error: error.code === 'email_not_confirmed' ? 'Confirm your email first (check your inbox).' : 'Email or password is incorrect.' };
    const claimed = await claimThisDevice(data.user.id);
    if (!claimed.ok) return claimed;
  } else {
    const res = await localSignIn(parsed.data);
    if (!res.ok) return res;
    const claimed = await claimThisDevice(res.userId);
    if (!claimed.ok) return claimed;
  }
  redirect(safeNext(parsed.data.next, '/'));
}

/**
 * "Continue with Google": to Google through Supabase, back to /auth/confirm
 * (which signs this browser in and makes it the account's device), then
 * `next`. A new account then goes the usual way: free trial, then set-up.
 * From the iPhone Home Screen app (`app=ios`) Google opens in a window of its
 * own, so the way back is /auth/app-google and the app signs itself in
 * (lib/auth/app-google.js).
 */
export async function signInWithGoogleAction(formData) {
  const next = safeNext(String(formData.get('next') || '/'), '/');
  const failed = `/signin?error=google&next=${encodeURIComponent(next)}`;
  if (authProvider() !== 'supabase' || !supabaseConfigured() || !(await googleLoginEnabled())) redirect(failed);
  if (!(await rateLimit(`google:${await clientIp()}`, { windowSeconds: 600, max: 30 }))) redirect(failed);
  const inApp = formData.get('app') === 'ios';
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: inApp ? `${siteUrl()}/auth/app-google` : authCallbackUrl(next), queryParams: { prompt: 'select_account' } },
  });
  const challenge = inApp ? codeChallengeFromUrl(data?.url) : null;
  if (error || !data?.url || (inApp && !challenge)) {
    log.warn('auth.google_failed', { error: error?.message || (data?.url ? 'no code challenge' : 'no url'), app: inApp });
    redirect(failed);
  }
  if (inApp) {
    (await cookies()).set(APP_GOOGLE_COOKIE, appGoogleCookieValue({ challenge, next }), {
      httpOnly: true,
      secure: siteUrl().startsWith('https:'),
      sameSite: 'lax',
      path: '/',
      maxAge: Math.round(APP_GOOGLE_MAX_MS / 1000),
    });
  }
  redirect(data.url);
}

export async function signOutAction() {
  const user = await getCurrentUser();
  if (user) await releaseDevice(user.id).catch(() => {});
  await signOutCurrent();
  redirect('/');
}

/** "Continue on this device": used when a signed-in session has no device yet. */
export async function claimDeviceAction(_prev, formData) {
  const session = await getSession();
  if (!session.user) redirect('/signin');
  const res = await claimThisDevice(session.user.id);
  if (!res.ok) return res;
  redirect(safeNext(String(formData.get('next') || '/'), '/'));
}

export async function forgotPasswordAction(_prev, formData) {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (authProvider() !== 'supabase') {
    return { ok: false, error: 'Password reset by email is available when RocNews runs on Supabase Auth. On this local deployment, ask an administrator.' };
  }
  if (!supabaseConfigured()) return notConfigured();
  if (!(await rateLimit(`reset:${await clientIp()}`, { windowSeconds: 3600, max: 5 }))) return TOO_MANY;
  // The email carries a code to type on this page and a link that works on any
  // device (see supabaseLinkClient and the reset template in docs/operations).
  const { error } = await supabaseLinkClient().auth.resetPasswordForEmail(parsed.data.email, { redirectTo: authCallbackUrl('/account/password') });
  // Not sent (mail settings, or asked again within a minute, when the earlier email still counts): recorded, not shown.
  if (error) log.error('auth.reset_email_failed', { status: error.status, code: error.code, error: error.message });
  // Same response whether or not the address exists (no account enumeration).
  return {
    ok: true,
    email: parsed.data.email,
    sentAt: Date.now(),
    message: `If ${parsed.data.email} has a RocNews account, an email with a code is on its way. It can take a minute or two.`,
  };
}

const RESET_CODE = /^\d{6,10}$/;
const TOKEN_HASH = /^[A-Za-z0-9_-]{16,256}$/;
const CODE_REJECTED = 'That code is not right, or it is no longer valid. Each email’s code works once, and only the newest email’s code works. Check the code, or send a new email below.';
const LINK_REJECTED = 'This link has already been used, or a newer email has replaced it. Only the newest email works.';

/**
 * Sets a new password with the code or the link from the reset email. The new
 * password is checked first, so a typo in it does not use the code up. Opening
 * the link only shows this form: nothing is used until the reader presses
 * Save, so a mail scanner that opens links cannot spend it.
 */
export async function resetPasswordWithCodeAction(_prev, formData) {
  if (authProvider() !== 'supabase') return { ok: false, error: 'Password reset by email is available when RocNews runs on Supabase Auth.' };
  if (!supabaseConfigured()) return notConfigured();
  const password = String(formData.get('password') || '');
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };
  if (password !== String(formData.get('confirm') || '')) return { ok: false, error: 'The two passwords do not match.' };

  const tokenHash = String(formData.get('token_hash') || '');
  let proof;
  if (tokenHash) {
    if (!TOKEN_HASH.test(tokenHash)) return { ok: false, error: LINK_REJECTED };
    proof = { type: 'recovery', token_hash: tokenHash };
  } else {
    const addr = email.safeParse(String(formData.get('email') || ''));
    if (!addr.success) return { ok: false, error: 'Enter the email address the code was sent to.' };
    const code = String(formData.get('code') || '').replace(/\s+/g, '');
    if (!RESET_CODE.test(code)) return { ok: false, error: 'Enter the 6-digit code from the email.' };
    proof = { type: 'recovery', email: addr.data, token: code };
  }
  const allowed =
    (await rateLimit(`resetcode:ip:${await clientIp()}`, { windowSeconds: 3600, max: 20 })) &&
    (!proof.email || (await rateLimit(`resetcode:email:${proof.email}`, { windowSeconds: 3600, max: 10 })));
  if (!allowed) return TOO_MANY;

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp(proof);
  if (error || !data?.user) {
    log.info('auth.reset_code_rejected', { via: tokenHash ? 'link' : 'code', code: error?.code });
    return { ok: false, error: tokenHash ? LINK_REJECTED : CODE_REJECTED };
  }
  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) {
    // Signed in by the code already: the reader picks another password there.
    log.warn('auth.reset_update_failed', { code: updateError.code });
    const claimed = await claimThisDevice(data.user.id);
    if (!claimed.ok) return claimed;
    redirect(`/account/password?problem=${updateError.code === 'same_password' ? 'same' : 'other'}`);
  }
  const claimed = await claimThisDevice(data.user.id);
  if (!claimed.ok) return { ok: true, done: true, message: `Your password is changed. ${claimed.error}` };
  return { ok: true, done: true, message: 'Your password is changed, and you are signed in.' };
}

export async function changePasswordAction(_prev, formData) {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const next = String(formData.get('password') || '');
  const problem = passwordProblem(next);
  if (problem) return { ok: false, error: problem };
  if (next !== String(formData.get('confirm') || '')) return { ok: false, error: 'The two passwords do not match.' };
  if (!(await rateLimit(`pwchange:${user.id}`, { windowSeconds: 3600, max: 10 }))) return TOO_MANY;

  if (authProvider() === 'supabase') {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return { ok: false, error: 'Could not update the password. Use the reset link again if it has expired.' };
    return { ok: true, message: 'Password updated.' };
  }
  const res = await localChangePassword(user.id, String(formData.get('current') || ''), next);
  return res.ok ? { ok: true, message: 'Password updated. Other sessions have been signed out.' } : res;
}
