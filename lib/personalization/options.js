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
export const NOTIFY_DEFAULTS = Object.fromEntries(NOTIFY_KEYS.map((k) => [k, true]));

/**
 * Alert types in Settings → More settings, each switching one or more of the
 * kinds above. Keyword alerts follow the words a reader types (none = none).
 */
export const NOTIFY_GROUPS = [
  { key: 'actionable', label: 'Free credits, betas and early access', kinds: ['actionable'] },
  { key: 'breaking', label: 'Breaking news', kinds: ['breaking'] },
  { key: 'product_launch', label: 'Big product launches', kinds: ['product_launch'] },
  { key: 'followed_entity', label: 'Companies you follow', kinds: ['followed_entity'] },
  { key: 'programmes', label: 'Programmes you track: opening, deadlines and changes', kinds: ['opportunity_open', 'deadline', 'reopened', 'status_change'] },
];

/**
 * How much reaches the phone or desktop as a push notification. Every story
 * alert stays inside the reader's topics (the owner's rule, 2026-12-17); only
 * the words a reader types and programmes they track come from anywhere.
 */
export const ALERT_LEVEL_OPTIONS = [
  ['everything', 'Every story', 'A notification for every new story in your topics, the moment RocNews has it.'],
  ['important', 'Important stories', 'Top stories, breaking news and things you can act on, in your topics.'],
  ['actionable', 'Act-now only', 'Free credits, betas, early access and deadlines in your topics.'],
  ['off', 'Off', 'No notifications on your phone. They still appear under Alerts.'],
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
