/**
 * Free trial for new subscribers (owner, 16 Dec 2026): this many days free,
 * then Dodo takes the first payment by itself. 0 turns the trial off.
 * No imports, so client components (FlowSteps) can read it too.
 */
export const TRIAL_DAYS = 7;

/** A trial is for accounts that have never had a subscription (cancelled and lapsed ones pay from day one). */
export function trialEligible(subscription) {
  return TRIAL_DAYS > 0 && !subscription;
}

/** When a trial started now ends: the first payment date. */
export function trialEndsAt(from = new Date()) {
  return new Date(from.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
}
