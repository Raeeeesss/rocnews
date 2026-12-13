'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { authProvider } from '@/lib/env';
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
      options: { data: { display_name: displayName || null }, emailRedirectTo: authCallbackUrl('/onboarding') },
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
  redirect(dest === '/' ? '/onboarding' : dest);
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
  // A link that works on any device (see supabaseLinkClient); it lands on /auth/finish.
  const { error } = await supabaseLinkClient().auth.resetPasswordForEmail(parsed.data.email, { redirectTo: authCallbackUrl('/account/password') });
  // Supabase could not send the email (its mail settings): recorded for the owner, not shown (see below).
  if (error) log.error('auth.reset_email_failed', { status: error.status, code: error.code, error: error.message });
  // Same response whether or not the address exists (no account enumeration).
  return { ok: true, message: 'If an account exists for that address, a reset link is on its way.' };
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
