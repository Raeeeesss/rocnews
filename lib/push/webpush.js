import { sendNotification } from 'web-push';
import { pushConfigured } from '../env.js';
import { log } from '../log.js';

const MAX_FAILURES = 5;

function vapidDetails() {
  return {
    subject: process.env.VAPID_SUBJECT,
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
  };
}

/** Endpoint check for browser push subscriptions: https only, sane length. */
export function validPushEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

/**
 * Sends one payload to every push subscription of a user and keeps the table
 * clean: gone subscriptions (404/410) are deleted, repeated failures removed.
 * @returns {Promise<{sent:number, failed:number, removed:number}>}
 */
export async function pushToUser(sql, userId, payload, { urgency = 'normal', ttl = 6 * 3600 } = {}) {
  const out = { sent: 0, failed: 0, removed: 0 };
  if (!pushConfigured()) return out;
  const subs = await sql`select id, endpoint, p256dh, auth, failures from push_subscriptions where user_id = ${userId}`;
  const body = JSON.stringify(payload);
  for (const s of subs) {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
        vapidDetails: vapidDetails(),
        TTL: ttl,
        urgency,
        timeout: 10_000,
      });
      await sql`update push_subscriptions set last_success_at = now(), failures = 0 where id = ${s.id}`;
      out.sent += 1;
    } catch (err) {
      const code = err?.statusCode;
      if (code === 404 || code === 410 || s.failures + 1 >= MAX_FAILURES) {
        await sql`delete from push_subscriptions where id = ${s.id}`;
        out.removed += 1;
      } else {
        await sql`update push_subscriptions set failures = failures + 1 where id = ${s.id}`;
        out.failed += 1;
      }
      if (code !== 404 && code !== 410) log.warn('push.send_failed', { status: code ?? null, error: err?.message?.slice(0, 200) });
    }
  }
  return out;
}
