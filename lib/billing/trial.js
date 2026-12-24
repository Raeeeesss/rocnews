/**
 * Free days for new readers: this many days of full access from the moment the
 * account is made, everywhere, with no card and no payment page (24 Dec 2026;
 * before, a card was needed, and readers in India had to pay first). Nothing
 * is charged when they end: the reader is asked to subscribe. 0 turns it off.
 * No imports, so client components can read it too.
 */
export const TRIAL_DAYS = 7;

/** Accounts made before this get their free days from this moment, so earlier sign-ups that never paid can try it too. */
export const FREE_DAYS_SINCE = '2026-12-24T00:00:00Z';

const DAY = 24 * 60 * 60 * 1000;

/** No subscription yet, or only a checkout that never went through: the free days still count. */
export function trialEligible(subscription) {
  return TRIAL_DAYS > 0 && (!subscription || ['pending', 'failed'].includes(subscription.status));
}

/** When the free days of an account made at `createdAt` end. MUST match freeDaysSql() in access.js. */
export function trialEndsAt(createdAt) {
  return new Date(Math.max(new Date(createdAt).getTime(), new Date(FREE_DAYS_SINCE).getTime()) + TRIAL_DAYS * DAY);
}

/** Free days left, rounded up (0 when they are over). */
export function freeDaysLeft(createdAt, now = new Date()) {
  if (!createdAt || TRIAL_DAYS <= 0) return 0;
  return Math.min(TRIAL_DAYS, Math.max(0, Math.ceil((trialEndsAt(createdAt).getTime() - now.getTime()) / DAY)));
}
