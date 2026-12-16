/** Centralised, typed access to environment configuration. */

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function authProvider() {
  return process.env.AUTH_PROVIDER === 'supabase' ? 'supabase' : 'local';
}

export function adminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Which AI writes explainers and Ask RocNews answers: 'gemini' (Google) or
 * 'anthropic' (Claude). AI_PROVIDER picks one; without it, whichever key is set
 * (Gemini first). Null when no AI is configured.
 */
export function aiProvider() {
  const chosen = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (chosen === 'gemini' || chosen === 'anthropic') return chosen;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

export function aiEnabled() {
  const provider = aiProvider();
  if (provider === 'gemini') return Boolean(process.env.GEMINI_API_KEY);
  if (provider === 'anthropic') return Boolean(process.env.ANTHROPIC_API_KEY);
  return false;
}

// Free Gemini models, best first. Google's free daily limit is per model (20
// requests a day for each of these on 2026-12-13), so when one is used up for
// the day the next one writes the story.
const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'];
// Fast models, kept for a reader who is waiting on a story page: they answer in
// seconds, and the background job never uses them, so their free daily limit
// is still there when a reader opens a story nobody has written up yet.
const GEMINI_FAST_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

/**
 * GEMINI_MODEL: one model or a comma-separated list, tried in order (used for
 * everything when set). Without it: the best models, or with `fast` (a reader
 * waiting) the fast models first and the best ones after them.
 */
export function geminiModels({ fast = false } = {}) {
  const list = (process.env.GEMINI_MODEL || '').split(',').map((m) => m.trim().replace(/^models\//, '')).filter(Boolean);
  if (list.length) return list;
  return fast ? [...GEMINI_FAST_MODELS, ...GEMINI_MODELS] : GEMINI_MODELS;
}

export function aiModel() {
  if (aiProvider() === 'anthropic') return process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
  return geminiModels()[0];
}

/** Name shown to readers and staff, e.g. on the privacy page. */
export function aiProviderName() {
  return aiProvider() === 'anthropic' ? 'Anthropic Claude' : 'Google Gemini';
}

/** The setting that switches AI on, for "not configured" notes. */
export function aiKeyName() {
  return aiProvider() === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GEMINI_API_KEY';
}

export function briefTimezone() {
  return process.env.BRIEF_TIMEZONE || 'Asia/Kolkata';
}

/** Pictures found with the news (publishers' and companies' own). On unless SHOW_PUBLISHER_IMAGES=false (owner, 2026-12-13). */
export function showPublisherImages() {
  return process.env.SHOW_PUBLISHER_IMAGES !== 'false';
}

export function emailEnabled() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Crawler identity. The contact link points at RocNews's own crawler policy page. */
export function botUserAgent() {
  return `RocNewsBot/0.1 (+${siteUrl()}/about#crawler)`;
}
export const BOT_NAME = 'RocNewsBot';

/** Supabase public client key: the new publishable key (sb_publishable_…) or the legacy anon key. */
export function supabasePublicKey() {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
}

// ── Billing (Dodo Payments, merchant of record; rupees in India below) ─────────

/** Subscription required to read. Keep off until Dodo keys and products exist, or nobody can get in. */
export function paywallEnabled() {
  return process.env.PAYWALL_ENABLED === 'true';
}

/**
 * News is for signed-in readers only. While the paywall is off any account can
 * read; OPEN_READING=true lets signed-out visitors read too (ignored once the
 * paywall is on).
 */
export function signInRequired() {
  return paywallEnabled() || process.env.OPEN_READING !== 'true';
}

/** 'test_mode' unless explicitly switched to live. */
export function dodoEnvironment() {
  return process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode';
}

/**
 * Checkout is open and Dodo events are applied. Test-mode payments are not real
 * money (anyone can pay with a published test card), so on the production
 * deployment they never open checkout or unlock reading: production waits for
 * DODO_PAYMENTS_ENVIRONMENT=live_mode. DODO_ALLOW_TEST_PAYMENTS=true overrides
 * this for a deliberate test purchase; remove it straight after.
 */
export function billingConfigured() {
  if (!(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PAYMENTS_WEBHOOK_KEY && process.env.DODO_PRODUCT_MONTHLY)) return false;
  const testOnProduction = process.env.VERCEL_ENV === 'production' && dodoEnvironment() !== 'live_mode';
  return !testOnProduction || process.env.DODO_ALLOW_TEST_PAYMENTS === 'true';
}

// ── Rupees in India (Cashfree Payments) ───────────────────────────────────────

/** 'production' only when explicitly set; anything else is Cashfree's sandbox (test money). */
export function cashfreeEnvironment() {
  return process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
}

/**
 * The rupee checkout for readers in India is open and Cashfree events are applied.
 * Like billingConfigured(): sandbox payments are not real money, so the
 * production deployment ignores them unless CASHFREE_ALLOW_TEST_PAYMENTS=true
 * (a deliberate test; remove it straight after).
 */
export function cashfreeConfigured() {
  if (!(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY)) return false;
  const testOnProduction = process.env.VERCEL_ENV === 'production' && cashfreeEnvironment() !== 'production';
  return !testOnProduction || process.env.CASHFREE_ALLOW_TEST_PAYMENTS === 'true';
}

/**
 * India plans offered (CASHFREE_PLANS, comma-separated; default both). UPI
 * AutoPay (monthly) has to be switched on by Cashfree for the account, so
 * until it is, CASHFREE_PLANS=yearly offers only the one-time yearly payment.
 */
export function cashfreePlanKeys() {
  const raw = (process.env.CASHFREE_PLANS || 'monthly,yearly').split(',').map((s) => s.trim().toLowerCase());
  return ['monthly', 'yearly'].filter((k) => raw.includes(k));
}

// ── News fetching ──────────────────────────────────────────────────────────

/**
 * Least minutes between two fetches of one source (MIN_FETCH_MINUTES), whatever
 * its own interval. Fetching costs server CPU and Vercel Hobby pauses the site
 * after 4 CPU-hours a month, so the default is 60: each source about once an hour,
 * spread through the hour. On Vercel Pro set 0 to use each source's own interval
 * (10 minutes for the fastest), for news within minutes.
 */
export function minFetchMinutes() {
  const raw = process.env.MIN_FETCH_MINUTES;
  const n = raw === undefined || raw === '' ? 60 : Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 60;
}

// ── Web push (VAPID) ───────────────────────────────────────────────────────

export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}
