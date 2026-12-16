import { createHmac, timingSafeEqual } from 'node:crypto';
import { cashfreeConfigured, cashfreeEnvironment, cashfreePlanKeys, siteUrl } from '../env.js';
import { INDIA_PLANS } from './plans.js';
import { TRIAL_DAYS } from './trial.js';

/**
 * UPI payments for readers in India through Cashfree Payments (owner,
 * 16 Dec 2026). Readers elsewhere pay by card through Dodo.
 *
 *  - Monthly ₹99: a UPI AutoPay subscription. Cashfree takes each month's
 *    payment by itself (the bank tells the reader 24 hours before). With the
 *    free trial, setting up AutoPay takes ₹1, which Cashfree gives back, and
 *    the first ₹99 is taken when the trial ends.
 *  - Yearly ₹999: one UPI payment (a Cashfree order). Nothing renews by
 *    itself: the row is stored as ending on its paid-until date, so reading
 *    stops then without any job having to switch it off.
 *
 * Amounts (INDIA_PLANS in plans.js) are fixed on the server; the browser only sends a plan key.
 * Our ids carry the RocNews user id, so every payment can be traced back to
 * its account without trusting anything the browser says.
 */

/** India plans a reader can buy right now: none until the Cashfree keys are set. */
export function indiaPlans() {
  if (!cashfreeConfigured()) return [];
  return cashfreePlanKeys().map((k) => INDIA_PLANS[k]);
}

const DAY = 24 * 60 * 60 * 1000;
export const YEAR_DAYS = 365;

// ── Our ids ─────────────────────────────────────────────────────────────────
// rnm_<user>_<time>: monthly AutoPay subscription
// rny_<user>_<time>: yearly payment; rnyt_…: yearly payment with the 7 free days added
const KINDS = {
  rnm: { object: 'subscription', plan: 'monthly', bonus: false },
  rny: { object: 'order', plan: 'yearly', bonus: false },
  rnyt: { object: 'order', plan: 'yearly', bonus: true },
};
const ID = /^(rnm|rnyt|rny)_([0-9a-f]{32})_([0-9a-z]{1,10})$/;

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

const IST_MS = 5.5 * 60 * 60 * 1000;

/** Midnight in India at the start of the day after `from`. */
export function nextIndiaMidnight(from) {
  const ist = new Date(new Date(from).getTime() + IST_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1) - IST_MS);
}

/**
 * When AutoPay takes the first ₹99. Cashfree charges by date (India time: a
 * time sent for 23 Dec becomes 23 Dec 00:00), so the date used is the day
 * after the trial (or the month) ends: the reader always gets the full 7
 * days (or month), never a few hours less.
 */
export function firstChargeTime(now = new Date(), trial = false) {
  return nextIndiaMidnight(trial ? addDays(now, TRIAL_DAYS) : addMonths(now, 1));
}

const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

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
 * Monthly ₹99 by UPI AutoPay. `trial`: AutoPay is set up with ₹1 (given back)
 * and the first ₹99 is taken after TRIAL_DAYS; otherwise ₹99 is paid now and
 * the next payment is a month later (see firstChargeTime).
 * @returns {Promise<{id:string, sessionId:string}>} the session opens Cashfree's checkout in the browser
 */
export async function createMonthlySubscription({ user, phone, trial = false, fromApp = false, now = new Date() }) {
  const plan = INDIA_PLANS.monthly;
  const id = makeCashfreeId('rnm', user.id, now);
  const firstCharge = firstChargeTime(now, trial);
  const s = await call(
    'POST',
    '/subscriptions',
    {
      subscription_id: id,
      customer_details: { customer_name: customerName(user), customer_email: user.email, customer_phone: phone },
      plan_details: {
        plan_name: 'RocNews Monthly',
        plan_type: 'PERIODIC',
        plan_currency: 'INR',
        plan_amount: plan.amount,
        plan_max_amount: plan.amount,
        plan_intervals: 1,
        plan_interval_type: 'MONTH',
      },
      authorization_details: {
        authorization_amount: trial ? 1 : plan.amount,
        authorization_amount_refund: Boolean(trial),
        // AutoPay by UPI or card mandate; a bank mandate (eNACH) only with the trial:
        // Cashfree takes nothing to set one up, so it cannot take the first ₹99 now.
        payment_methods: trial ? ['upi', 'card', 'enach'] : ['upi', 'card'],
      },
      subscription_meta: { return_url: returnUrl(id, { fromApp, trial }) },
      subscription_first_charge_time: iso(firstCharge),
      subscription_note: trial ? `RocNews: ${TRIAL_DAYS} days free, then ₹99 a month` : 'RocNews: ₹99 a month',
      subscription_tags: { user_id: user.id, plan: 'monthly', trial: trial ? 'yes' : 'no' },
    },
    { idempotencyKey: id },
  );
  if (!s?.subscription_session_id) throw new CashfreeError('Cashfree did not return a subscription session');
  return { id, sessionId: s.subscription_session_id };
}

/**
 * Yearly ₹999 in one UPI payment. `bonus`: a first subscription, so the free
 * trial's days are added to the year. The order expires after an hour, so the
 * year counted from the order's time is the year the reader paid for.
 */
export async function createYearlyOrder({ user, phone, bonus = false, fromApp = false, now = new Date() }) {
  const plan = INDIA_PLANS.yearly;
  const id = makeCashfreeId(bonus ? 'rnyt' : 'rny', user.id, now);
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
      order_note: 'RocNews Yearly',
      order_tags: { user_id: user.id, plan: 'yearly' },
    },
    { idempotencyKey: id },
  );
  if (!o?.payment_session_id) throw new CashfreeError('Cashfree did not return a payment session');
  return { id, sessionId: o.payment_session_id };
}

export const getCashfreeSubscription = (id) => call('GET', `/subscriptions/${encodeURIComponent(id)}`);
export const getCashfreeOrder = (id) => call('GET', `/orders/${encodeURIComponent(id)}`);
export const getCashfreeOrderPayments = (id) => call('GET', `/orders/${encodeURIComponent(id)}/payments`);
/** Stops UPI AutoPay: no further payments are taken. */
export const cancelCashfreeSubscription = (id) => call('POST', `/subscriptions/${encodeURIComponent(id)}/manage`, { subscription_id: id, action: 'CANCEL' });

// ── Cashfree's answer → our subscriptions row ───────────────────────────────

const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  INITIALIZED: 'pending',
  BANK_APPROVAL_PENDING: 'pending',
  ON_HOLD: 'on_hold',
  PAUSED: 'paused',
  CUSTOMER_PAUSED: 'paused',
  CANCELLED: 'cancelled',
  CUSTOMER_CANCELLED: 'cancelled',
  COMPLETED: 'expired',
  EXPIRED: 'expired',
  CARD_EXPIRED: 'expired',
  LINK_EXPIRED: 'failed',
};

export function mapSubscriptionStatus(status) {
  return SUBSCRIPTION_STATUS[String(status || '').toUpperCase()] || null;
}

/**
 * A Cashfree subscription (GET /subscriptions/{id}) as our row, or null when
 * it is not one of ours or not our ₹99 plan. current_period_end: the next
 * payment date (the end of the trial, at first); null when Cashfree gives none,
 * and the stored date is then kept (after a cancel, the date paid up to).
 */
export function rowFromSubscription(s, now = new Date()) {
  const ref = parseCashfreeId(s?.subscription_id);
  if (!ref || ref.object !== 'subscription') return null;
  const status = mapSubscriptionStatus(s.subscription_status);
  if (!status) return null;
  const plan = s.plan_details || {};
  if (plan.plan_currency && plan.plan_currency !== 'INR') return null;
  const amount = Number(plan.plan_amount ?? plan.plan_recurring_amount);
  if (Number.isFinite(amount) && amount > 0 && amount < INDIA_PLANS.monthly.amount) return null;
  const next = toDate(s.next_schedule_date);
  const first = toDate(s.subscription_first_charge_time);
  return {
    userId: ref.userId,
    subscription_id: ref.id,
    plan: 'monthly',
    product_id: 'cashfree_upi_monthly',
    status,
    cancel_at_period_end: false,
    current_period_end: next || (first && first > now ? first : null),
  };
}

/**
 * A paid Cashfree order (GET /orders/{id}) as our row: a year (plus the free
 * days when the id says so) from the order's time, stored as ending then.
 * Null until it is paid in full, in rupees.
 */
export function rowFromOrder(o) {
  const ref = parseCashfreeId(o?.order_id);
  if (!ref || ref.object !== 'order') return null;
  if (String(o.order_status || '').toUpperCase() !== 'PAID') return null;
  if (o.order_currency !== 'INR' || !(Number(o.order_amount) >= INDIA_PLANS.yearly.amount)) return null;
  return {
    userId: ref.userId,
    subscription_id: ref.id,
    plan: 'yearly',
    product_id: 'cashfree_upi_yearly',
    status: 'cancelled',
    cancel_at_period_end: true,
    current_period_end: addDays(ref.createdAt, YEAR_DAYS + (ref.bonus ? TRIAL_DAYS : 0)),
  };
}

const upper = (v) => String(v || '').toUpperCase();

/**
 * What became of an AutoPay set-up the reader came back from: 'paid'
 * (running), 'failed' (not approved or the link ran out: nothing to wait for)
 * or 'waiting'. A failed set-up stays INITIALIZED at Cashfree, with the
 * authorisation marked FAILED (seen in the sandbox, 16 Dec 2026).
 */
export function subscriptionOutcome(s) {
  const status = upper(s?.subscription_status);
  if (status === 'ACTIVE') return 'paid';
  if (['LINK_EXPIRED', 'EXPIRED', 'CANCELLED', 'CUSTOMER_CANCELLED'].includes(status)) return 'failed';
  return upper(s?.authorization_details?.authorization_status) === 'FAILED' ? 'failed' : 'waiting';
}

/** The same for a yearly payment: failed when the order ran out, or every attempt failed or was abandoned. */
export function orderOutcome(o, payments = []) {
  const status = upper(o?.order_status);
  if (status === 'PAID') return 'paid';
  if (['EXPIRED', 'TERMINATED', 'TERMINATION_REQUESTED'].includes(status)) return 'failed';
  const states = (Array.isArray(payments) ? payments : []).map((p) => upper(p.payment_status));
  if (!states.length || states.some((x) => ['SUCCESS', 'PENDING', 'NOT_ATTEMPTED'].includes(x))) return 'waiting';
  return 'failed';
}

/** Cashfree's current state of one of our ids, as a row (null: nothing to apply yet, e.g. not paid). */
export async function fetchCashfreeRow(ref) {
  if (ref.object === 'subscription') return rowFromSubscription(await getCashfreeSubscription(ref.id));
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

/** Which of our subscriptions or orders an event is about, or null (not ours, or no id). */
export function referenceFromEvent(event) {
  const d = event?.data || {};
  const type = String(event?.type || '');
  if (type.startsWith('SUBSCRIPTION_')) {
    const ref = parseCashfreeId(d.subscription_details?.subscription_id ?? d.subscription_id);
    return ref?.object === 'subscription' ? ref : null;
  }
  const ref = parseCashfreeId(d.order?.order_id);
  return ref?.object === 'order' ? ref : null;
}
