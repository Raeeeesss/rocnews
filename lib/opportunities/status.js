/**
 * Opportunity status logic. MUST stay in sync with the SQL function
 * public.opportunity_effective_status (db/migrations/0002_functions.sql);
 * tests/integration/opportunity-status.test.js asserts they agree.
 */

export const STATUSES = ['OPEN', 'UPCOMING', 'LIMITED', 'DEADLINE SOON', 'PAUSED', 'FULL', 'CLOSED', 'UNKNOWN'];
export const MANUAL_STATUSES = ['OPEN', 'UPCOMING', 'LIMITED', 'PAUSED', 'FULL', 'CLOSED', 'UNKNOWN'];
const DAY = 86400000;

/**
 * @param {{manual:string, opensAt?:Date|string|null, nextDeadline?:Date|string|null, lastDeadline?:Date|string|null, rolling?:boolean, now?:Date}} p
 */
export function effectiveStatus({ manual, opensAt = null, nextDeadline = null, lastDeadline = null, rolling = false, now = new Date() }) {
  const t = now.getTime();
  const opens = opensAt ? new Date(opensAt).getTime() : null;
  const next = nextDeadline ? new Date(nextDeadline).getTime() : null;
  const last = lastDeadline ? new Date(lastDeadline).getTime() : null;

  if (manual === 'CLOSED' || manual === 'PAUSED' || manual === 'FULL') return manual;
  if (last !== null && last <= t && (next === null || next <= t) && !rolling) return 'CLOSED';
  if (opens !== null && opens > t) return 'UPCOMING';
  if (manual === 'UPCOMING' && opens === null) return 'UPCOMING';
  if (next !== null && next > t && next <= t + 7 * DAY) return 'DEADLINE SOON';
  if (manual === 'LIMITED') return 'LIMITED';
  if (manual === 'OPEN' || manual === 'UPCOMING' || rolling) return 'OPEN';
  return 'UNKNOWN';
}

/** Statuses under which a user can currently apply. */
export function isActionable(status) {
  return status === 'OPEN' || status === 'DEADLINE SOON' || status === 'LIMITED';
}

export const STATUS_META = {
  OPEN: { label: 'Open', tone: 'open', help: 'Accepting applications.' },
  'DEADLINE SOON': { label: 'Deadline soon', tone: 'urgent', help: 'Closes within 7 days.' },
  LIMITED: { label: 'Limited', tone: 'warn', help: 'Restricted availability (e.g. late applications, limited places).' },
  UPCOMING: { label: 'Upcoming', tone: 'info', help: 'Not open yet.' },
  PAUSED: { label: 'Paused', tone: 'muted', help: 'Temporarily not accepting applications.' },
  FULL: { label: 'Full', tone: 'muted', help: 'Current cohort or allocation is full.' },
  CLOSED: { label: 'Closed', tone: 'closed', help: 'No longer accepting applications.' },
  UNKNOWN: { label: 'Status unknown', tone: 'unknown', help: 'We could not confirm the current status.' },
};

export const TYPE_LABELS = {
  accelerator: 'Accelerator', incubator: 'Incubator', grant: 'Grant', government_funding: 'Government funding',
  fellowship: 'Fellowship', competition: 'Competition', hackathon: 'Hackathon', cloud_credits: 'Cloud credits',
  ai_credits: 'AI credits', saas_credits: 'SaaS credits', discount: 'Discount', university: 'University programme',
  research_grant: 'Research grant', corporate_program: 'Corporate programme', scholarship: 'Scholarship',
  internship: 'Internship', other: 'Other',
};

export const INDIA_ELIGIBILITY_LABELS = {
  yes: 'Open to Indian applicants',
  partial: 'Conditionally open to Indian applicants',
  no: 'Not open to Indian applicants',
  unknown: 'India eligibility not stated',
};

export function daysUntil(date, now = new Date()) {
  if (!date) return null;
  return Math.ceil((new Date(date).getTime() - now.getTime()) / DAY);
}
