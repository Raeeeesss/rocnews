import { createHmac, timingSafeEqual } from 'node:crypto';
import { cashfreeConfigured, cashfreeEnvironment, siteUrl } from '../env.js';
import { INDIA_PLANS } from './plans.js';
import { TRIAL_DAYS } from './trial.js';

/**
 * Payments in rupees for readers in India through Cashfree Payments (owner,
 * 16 Dec 2026). Readers elsewhere pay by card through Dodo.
 *
 * Every rupee payment is paid ahead and renews only when the reader pays
 * again (owner, 16 Dec 2026, after Cashfree refused to switch on AutoPay
 * for the account): ₹99 for a month or ₹999 for a year, one Cashfree order
 * each, by UPI, card, net banking or wallet. The row is stored as ending on
 * its paid-until date, so reading stops then without any job having to
 * switch it off; a reminder goes out a few days before (renewal-reminders.js).
 * Paying again before the end adds the new month or year after the date
 * already paid for, so no day is lost.
 *
 * Amounts (INDIA_PLANS in plans.js) are fixed on the server; the browser only sends a plan key.
 * Our ids carry the RocNews user id, so every payment can be traced back to
 * its account without trusting anything the browser says.
 */

/** India plans a reader can buy right now: none until the Cashfree keys are set. */
export function indiaPlans() {
  if (!cashfreeConfigured()) return [];
  return [INDIA_PLANS.monthly, INDIA_PLANS.yearly];
}

const DAY = 24 * 60 * 60 * 1000;
export const YEAR_DAYS = 365;

// ── Our ids ─────────────────────────────────────────────────────────────────
// rnp_<user>_<time>: a month paid; rny_…: a year paid.
// rnpt_… / rnyt_…: the same on a first subscription, with the free trial's days added.
const KINDS = {
  rnp: { plan: 'monthly', bonus: false },
  rnpt: { plan: 'monthly', bonus: true },
  rny: { plan: 'yearly', bonus: false },
  rnyt: { plan: 'yearly', bonus: true },
};
const ID = /^(rnpt|rnp|rnyt|rny)_([0-9a-f]{32})_([0-9a-z]{1,10})$/;

/** A new id for a checkout (at most 44 characters; Cashfree allows 45 for orders). */
export function makeCashfreeId(kind, userId, now = new Date()) {
  if (!Object.hasOwn(KINDS, kind)) throw new Error(`Unknown Cashfree id kind "${kind}"`);
  const hex = String(userId || '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error('A RocNews user id is needed');
  return `${kind}_${hex}_${Math.floor(now.getTime() / 1000).toString(36)}`;
}

/** What one of our ids stands for, or null for anything else (another product on the same Cashfree account). */
export function parseCashfreeId(id) {
  const m = ID.exec(String(id ?? ''));
  if (!m) return null;
  const h = m[2];
  return {
    id: m[0],
    kind: m[1],
    ...KINDS[m[1]],
    userId: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`,
    createdAt: new Date(parseInt(m[3], 36) * 1000),
  };
}

/** A 10-digit Indian mobile number from what the reader typed (+91, 0 and spaces allowed), or null. */
export function normalizeIndianMobile(input) {
  let d = String(input ?? '').replace(/[\s().-]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.startsWith('0091')) d = d.slice(4);
  else if (/^91\d{10}$/.test(d)) d = d.slice(2);
  else if (/^0\d{10}$/.test(d)) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

// ── Dates ───────────────────────────────────────────────────────────────────

export function addDays(from, days) {
  return new Date(new Date(from).getTime() + days * DAY);
}

/** Same day next month (or the month's last day: 31 Jan → 28/29 Feb). */
export function addMonths(from, months) {
  const d = new Date(from);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/**
 * The end of what one payment buys, counted from `from`: a month (same day
 * next month) or YEAR_DAYS, plus the free trial's days on a first subscription.
 */
export function paidUntil(plan, from, { bonus = false } = {}) {
  const end = plan === 'yearly' ? addDays(from, YEAR_DAYS) : addMonths(from, 1);
  return bonus ? addDays(end, TRIAL_DAYS) : end;
}

const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

// ── Cashfree API ────────────────────────────────────────────────────────────

export class CashfreeError extends Error {
  constructor(message, { status = null, code = null, type = null } = {}) {
    super(message);
    this.name = 'CashfreeError';
    this.status = status;
    this.code = code;
    this.type = type;
  }
}

function apiBase() {
  return cashfreeEnvironment() === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
}

async function call(method, path, body, { idempotencyKey } = {}) {
  if (!process.env.CASHFREE_APP_ID || !process.env.CASHFREE_SECRET_KEY) throw new CashfreeError('Cashfree keys are not set');
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: {
      'x-client-id': process.env.CASHFREE_APP_ID,
      'x-client-secret': process.env.CASHFREE_SECRET_KEY,
      'x-api-version': process.env.CASHFREE_API_VERSION || '2025-01-01',
      accept: 'application/json',
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(idempotencyKey ? { 'x-idempotency-key': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) throw new CashfreeError(String(data?.message || `Cashfree answered ${res.status}`).slice(0, 300), { status: res.status, code: data?.code, type: data?.type });
  return data;
}

/**
 * Where Cashfree sends the reader back. Cashfree returns with a POST from its
 * own site, which carries no sign-in cookie, so it goes to a small route that
 * forwards to the payment step (/subscribe?checkout=done&cf=…) as a GET; the
 * payment step checks the payment with Cashfree and moves on.
 */
function returnUrl(id, { fromApp = false, trial = false } = {}) {
  const q = new URLSearchParams({ cf: id });
  if (fromApp) q.set('app', '1');
  if (trial) q.set('trial', '1');
  return `${siteUrl()}/api/billing/cashfree/return?${q}`;
}

const customerName = (user) => (user.displayName ? String(user.displayName).slice(0, 100) : undefined);

/**
 * One payment: ₹99 for a month or ₹999 for a year. `bonus`: a first
 * subscription, so the free trial's days are added. The order expires after
 * an hour, so the period counted from the order's time is the one the reader
 * paid for.
 * @returns {Promise<{id:string, sessionId:string}>} the session opens Cashfree's checkout in the browser
 */
export async function createCashfreeOrder({ user, phone, plan: key, bonus = false, fromApp = false, now = new Date() }) {
  if (!Object.hasOwn(INDIA_PLANS, key)) throw new Error(`Unknown plan "${key}"`);
  const plan = INDIA_PLANS[key];
  const kind = key === 'yearly' ? 'rny' : 'rnp';
  const id = makeCashfreeId(bonus ? `${kind}t` : kind, user.id, now);
  const notify = siteUrl().startsWith('https://') ? { notify_url: `${siteUrl()}/api/billing/cashfree` } : {};
  const o = await call(
    'POST',
    '/orders',
    {
      order_id: id,
      order_amount: plan.amount,
      order_currency: 'INR',
      customer_details: {
        customer_id: String(user.id).replace(/-/g, ''),
        customer_email: user.email,
        customer_phone: phone,
        customer_name: customerName(user),
      },
      // No payment_methods: Cashfree offers every method switched on for the account (UPI, cards, net banking, wallets).
      order_meta: { return_url: returnUrl(id, { fromApp }), ...notify },
      order_expiry_time: iso(new Date(now.getTime() + 60 * 60 * 1000)),
      order_note: `RocNews ${plan.label}`,
      order_tags: { user_id: user.id, plan: key },
    },
    { idempotencyKey: id },
  );
  if (!o?.payment_session_id) throw new CashfreeError('Cashfree did not return a payment session');
  return { id, sessionId: o.payment_session_id };
}

export const getCashfreeOrder = (id) => call('GET', `/orders/${encodeURIComponent(id)}`);
export const getCashfreeOrderPayments = (id) => call('GET', `/orders/${encodeURIComponent(id)}/payments`);

// ── Cashfree's answer → our subscriptions row ───────────────────────────────

/**
 * A paid Cashfree order (GET /orders/{id}) as our row, or null until it is
 * paid in full, in rupees. Stored as ending on its paid-until date
 * (status cancelled, nothing renews), counted here from the order's time;
 * applyCashfreeRow counts it from the end of a period still running instead.
 */
export function rowFromOrder(o) {
  const ref = parseCashfreeId(o?.order_id);
  if (!ref) return null;
  if (String(o.order_status || '').toUpperCase() !== 'PAID') return null;
  if (o.order_currency !== 'INR' || !(Number(o.order_amount) >= INDIA_PLANS[ref.plan].amount)) return null;
  return {
    userId: ref.userId,
    subscription_id: ref.id,
    plan: ref.plan,
    product_id: `cashfree_upi_${ref.plan}`,
    status: 'cancelled',
    cancel_at_period_end: true,
    paid_at: ref.createdAt,
    bonus: ref.bonus,
    current_period_end: paidUntil(ref.plan, ref.createdAt, { bonus: ref.bonus }),
  };
}

const upper = (v) => String(v || '').toUpperCase();

/** What became of a payment the reader went to make: 'paid', 'failed' (the order ran out, or every attempt failed or was abandoned) or 'waiting'. */
export function orderOutcome(o, payments = []) {
  const status = upper(o?.order_status);
  if (status === 'PAID') return 'paid';
  if (['EXPIRED', 'TERMINATED', 'TERMINATION_REQUESTED'].includes(status)) return 'failed';
  const states = (Array.isArray(payments) ? payments : []).map((p) => upper(p.payment_status));
  if (!states.length || states.some((x) => ['SUCCESS', 'PENDING', 'NOT_ATTEMPTED'].includes(x))) return 'waiting';
  return 'failed';
}

/** Cashfree's current state of one of our payments, as a row (null: nothing to apply yet, e.g. not paid). */
export async function fetchCashfreeRow(ref) {
  return rowFromOrder(await getCashfreeOrder(ref.id));
}

// ── Webhooks ────────────────────────────────────────────────────────────────

/**
 * Checks a webhook's signature: base64 HMAC-SHA256 of timestamp + raw body,
 * keyed with the secret key. The event itself is never trusted for the
 * payment state (that is fetched from Cashfree), so a replayed event can do
 * no harm; the age limit is wide so Cashfree's retries are not refused.
 * @throws when the signature or timestamp is missing, wrong or too old
 */
export function verifyCashfreeWebhook(rawBody, headers, { secret = process.env.CASHFREE_SECRET_KEY, now = Date.now(), maxAgeMs = DAY } = {}) {
  if (!secret) throw new Error('CASHFREE_SECRET_KEY is not set');
  const ts = headers.get('x-webhook-timestamp') || '';
  const sig = headers.get('x-webhook-signature') || '';
  if (!/^\d{9,16}$/.test(ts) || !sig) throw new Error('Signature headers missing');
  const expected = Buffer.from(createHmac('sha256', secret).update(ts + rawBody).digest('base64'));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error('Signature does not match');
  const ms = ts.length >= 13 ? Number(ts) : Number(ts) * 1000;
  if (Math.abs(now - ms) > maxAgeMs) throw new Error('Timestamp too old');
  return JSON.parse(rawBody);
}

/** Which of our payments an event is about, or null (not ours, no order id, or not a payment event). */
export function referenceFromEvent(event) {
  if (String(event?.type || '').startsWith('SUBSCRIPTION_')) return null;
  return parseCashfreeId(event?.data?.order?.order_id);
}
