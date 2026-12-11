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

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function aiModel() {
  return process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
}

export function briefTimezone() {
  return process.env.BRIEF_TIMEZONE || 'Asia/Kolkata';
}

export function showPublisherImages() {
  return process.env.SHOW_PUBLISHER_IMAGES === 'true';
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

// ── Billing (Dodo Payments, merchant of record) ─────────────────────────────

/** Subscription required to read. Keep off until Dodo keys and products exist, or nobody can get in. */
export function paywallEnabled() {
  return process.env.PAYWALL_ENABLED === 'true';
}

/** 'test_mode' unless explicitly switched to live. */
export function dodoEnvironment() {
  return process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode';
}

export function billingConfigured() {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PAYMENTS_WEBHOOK_KEY && process.env.DODO_PRODUCT_MONTHLY);
}

// ── Web push (VAPID) ───────────────────────────────────────────────────────

export function pushConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}
