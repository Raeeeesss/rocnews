import { redirect } from 'next/navigation';
import { requireUser, safeNext } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { getPreferences } from '@/lib/data/user';
import { CATEGORY_SECTIONS } from '@/lib/sections';
import { setupState } from '@/lib/setup';
import SetupWizard from '@/components/setup/SetupWizard';

export const metadata = { title: 'Set up RocNews', robots: { index: false } };

const LABELS = { markets: 'Markets & trading' };

/**
 * The set-up every reader finishes once: topics and notifications, Home Screen,
 * notifications on for this device. News pages send readers here until it is done.
 * While the paywall is on it comes after the payment (step 3 of 3).
 */
export default async function OnboardingPage({ searchParams }) {
  const sp = await searchParams;
  let next = safeNext(typeof sp?.next === 'string' ? sp.next : '/');
  if (next.startsWith('/onboarding') || next.startsWith('/subscribe')) next = '/';
  const user = await requireUser(`/onboarding?next=${encodeURIComponent(next)}`);
  // Payment first: the set-up is the last step.
  if (!(await readingAccess(user)).ok) redirect(`/subscribe?next=${encodeURIComponent(next)}`);
  const state = await setupState(user);
  if (state.done) redirect(next);

  const prefs = await getPreferences(user.id);
  const topics = Object.entries(CATEGORY_SECTIONS).map(([key, s]) => [key, LABELS[key] || s.title, s.description]);
  // Nothing is switched on for the reader: they pick (the owner's rule, 2026-12-17), so
  // notifications only come for what they chose. Topics a reader picked before stay on,
  // unless they are every topic (the old set-up ticked them all for everyone).
  const saved = (prefs?.interests || []).filter((k) => CATEGORY_SECTIONS[k]);
  const selected = saved.length && saved.length < topics.length ? saved : [];
  // A new reader starts on "Every story" (the database default is the old "actionable");
  // a reader asked again keeps the level they chose before.
  const level = user.onboarded && ['everything', 'important', 'actionable'].includes(prefs?.alert_level) ? prefs.alert_level : 'everything';

  return (
    <SetupWizard
      choose={state.choose}
      alerts={state.alerts}
      topics={topics}
      selected={selected}
      level={level}
      keywords={(prefs?.alert_keywords || []).join(', ')}
      next={next}
    />
  );
}
