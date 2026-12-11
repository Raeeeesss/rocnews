/**
 * Preference option lists shared by the preferences form (client) and the
 * server action that validates it. Values must match the DB checks in
 * migrations 0001 and 0005.
 */
import { CATEGORY_SECTIONS } from '../sections.js';

export const INTEREST_OPTIONS = Object.entries(CATEGORY_SECTIONS).map(([k, v]) => [k, v.title]);

export const REGION_OPTIONS = [['global', 'Global'], ['india', 'India']];

export const OPPORTUNITY_TYPE_OPTIONS = [
  ['ai_credits', 'AI credits'], ['cloud_credits', 'Cloud credits'], ['saas_credits', 'SaaS credits'], ['accelerator', 'Accelerators'],
  ['incubator', 'Incubators'], ['grant', 'Grants'], ['government_funding', 'Government funding'], ['hackathon', 'Hackathons'],
  ['competition', 'Competitions'], ['fellowship', 'Fellowships'], ['research_grant', 'Research grants'], ['corporate_program', 'Company programmes'],
];

/** In-app notification kinds the user can switch on or off. */
export const NOTIFY_OPTIONS = [
  ['actionable', 'Free offers, credits, early access and deadlines'],
  ['breaking', 'Breaking tech news'],
  ['followed_entity', 'News about companies and topics I follow'],
  ['keyword', 'Stories matching my alert keywords'],
  ['product_launch', 'Major product launches'],
  ['opportunity_open', 'A tracked programme opens'],
  ['deadline', 'Deadline reminders'],
  ['reopened', 'A programme reopens'],
  ['status_change', 'Other programme status changes'],
];
export const NOTIFY_KEYS = NOTIFY_OPTIONS.map(([k]) => k);
/** Defaults for kinds a reader has never set (must match the notification job's coalesce defaults). */
export const NOTIFY_DEFAULTS = Object.fromEntries(NOTIFY_KEYS.map((k) => [k, k !== 'product_launch']));

/** How much reaches the phone or desktop as a push notification. */
export const ALERT_LEVEL_OPTIONS = [
  ['actionable', 'Act-now only', 'Free credits, early access, betas, deadlines, breaking news, and anything you follow or match by keyword.'],
  ['important', 'Important', 'Act-now alerts plus the most important stories in your chosen categories.'],
  ['everything', 'Everything', 'Every new story in your chosen categories, grouped so you get at most one push every 10 minutes.'],
  ['off', 'Off', 'No push notifications. Alerts still appear in Notifications.'],
];
export const ALERT_LEVELS = ALERT_LEVEL_OPTIONS.map(([k]) => k);
export const MAX_ALERT_KEYWORDS = 20;

/** Splits a comma/newline-separated keyword field into clean, unique keywords. */
export function parseKeywords(input) {
  const seen = new Set();
  const out = [];
  for (const raw of String(input || '').split(/[,\n]/)) {
    const k = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (k.length < 2 || seen.has(k.toLowerCase())) continue;
    seen.add(k.toLowerCase());
    out.push(k);
    if (out.length >= MAX_ALERT_KEYWORDS) break;
  }
  return out;
}
