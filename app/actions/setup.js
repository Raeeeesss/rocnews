'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { withUser } from '@/lib/db';
import { INTEREST_OPTIONS, NOTIFY_KEYS, parseKeywords } from '@/lib/personalization/options';
import { rateLimit } from '@/lib/security/rate-limit';
import { NO_PUSH_COOKIE } from '@/lib/setup';

const INTERESTS = INTEREST_OPTIONS.map(([k]) => k);
const SETUP_LEVELS = ['everything', 'important', 'actionable'];

/**
 * Step 1 of the set-up: topics and which notifications to get. Every alert
 * type is switched on; the level decides how many stories reach the phone.
 */
export async function saveSetupChoices(_prev, formData) {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in again to continue.' };
  if (!(await rateLimit(`setup:${user.id}`, { windowSeconds: 600, max: 30 }))) return { ok: false, error: 'Too many tries. Please wait a minute.' };
  const interests = formData.getAll('interests').map(String).filter((v) => INTERESTS.includes(v));
  if (!interests.length) return { ok: false, error: 'Pick at least one topic.' };
  const level = String(formData.get('alert_level') || '');
  const alertLevel = SETUP_LEVELS.includes(level) ? level : 'everything';
  const keywords = parseKeywords(formData.get('alert_keywords'));
  const notify = Object.fromEntries(NOTIFY_KEYS.map((k) => [k, true]));
  await withUser(user.id, async (tx) => {
    await tx`
      insert into user_preferences (user_id, interests, alert_categories, alert_level, alert_keywords, notify, notification_frequency)
      values (${user.id}, ${interests}, ${interests}, ${alertLevel}, ${keywords}, ${tx.json(notify)}, 'realtime')
      on conflict (user_id) do update set interests = excluded.interests, alert_categories = excluded.alert_categories,
        alert_level = excluded.alert_level, alert_keywords = excluded.alert_keywords, notify = excluded.notify,
        notification_frequency = excluded.notification_frequency, updated_at = now()`;
    await tx`update profiles set onboarded = true where id = ${user.id}`;
  });
  revalidatePath('/', 'layout');
  return { ok: true };
}

/**
 * Finishes the set-up on a browser that cannot show notifications at all (an old
 * iPhone, a browser without push) or whose notification service failed: without
 * this, such a reader could never get past the set-up.
 */
export async function finishWithoutPush() {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'Sign in again to continue.' };
  (await cookies()).set(NO_PUSH_COOKIE, '1', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 180 * 86400,
  });
  return { ok: true };
}
