import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';
import { getSql } from '../db/index.js';
import { log } from '../log.js';

/** Best-effort client IP (Vercel sets x-forwarded-for; first hop is the client). */
export async function clientIp() {
  const h = await headers();
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (h.get('x-real-ip') || 'unknown').slice(0, 64);
}

/**
 * Fixed-window rate limit backed by Postgres (works across serverless
 * instances). Returns true when the request is ALLOWED. Fails open on database
 * errors so an outage of the limiter does not lock everyone out (logged).
 */
export async function rateLimit(key, { windowSeconds = 60, max = 10 } = {}) {
  try {
    const sql = getSql();
    // Keys contain IPs/emails: store only a keyed hash (prefix kept for debugging).
    const [prefix] = key.split(':');
    const hashed = `${prefix}:${createHmac('sha256', process.env.SESSION_SECRET || 'rocnews-rate-limit').update(key).digest('hex').slice(0, 32)}`;
    const [row] = await sql`select public.hit_rate_limit(${hashed}, ${windowSeconds}, ${max}) as allowed`;
    return Boolean(row?.allowed);
  } catch (err) {
    log.warn('rate_limit.error', { key, error: err.message });
    return true;
  }
}
