import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { getSql } from '../db/index.js';
import { log } from '../log.js';

/**
 * One active device per account. Signing in on a new device signs the
 * previous one out; an account can add at most DEVICE_SWITCH_LIMIT devices in
 * any rolling 30 days (staff are exempt). The device is identified by a
 * signed, httpOnly cookie bound to the user id.
 */

export const DEVICE_COOKIE = 'rn_device';
export const DEVICE_SWITCH_LIMIT = 5;
export const DEVICE_WINDOW_DAYS = 30;
const COOKIE_DAYS = 365;
const STAFF = new Set(['editor', 'admin']);

/** Device binding needs SESSION_SECRET to sign the cookie; DEVICE_LIMIT=off disables it (development only). */
export function deviceBindingEnabled() {
  return process.env.DEVICE_LIMIT !== 'off' && Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32);
}

function key() {
  return new TextEncoder().encode(`device:${process.env.SESSION_SECRET}`);
}

/** "Chrome on Windows", "Safari on iPhone"… for the device list. */
export function deviceLabel(userAgent = '') {
  const ua = String(userAgent);
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown system';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${browser} on ${os}`;
}

async function readDeviceCookie() {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'], issuer: 'rocnews-device' });
    return typeof payload.sub === 'string' && typeof payload.did === 'string' ? { userId: payload.sub, deviceId: payload.did } : null;
  } catch {
    return null;
  }
}

async function writeDeviceCookie(userId, deviceId) {
  const token = await new SignJWT({ did: deviceId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer('rocnews-device')
    .setIssuedAt()
    .setExpirationTime(`${COOKIE_DAYS}d`)
    .sign(key());
  (await cookies()).set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_DAYS * 86400,
  });
}

/**
 * State of this browser for a signed-in user (read-only, safe in Server Components).
 * @returns {Promise<'ok'|'missing'|'revoked'|'exempt'>}
 */
export async function deviceState(user) {
  if (!user || !deviceBindingEnabled()) return 'exempt';
  if (STAFF.has(user.role)) return 'exempt';
  const c = await readDeviceCookie();
  if (!c || c.userId !== user.id) return 'missing';
  const sql = getSql();
  const [d] = await sql`select revoked_at, last_seen_at from user_devices where id = ${c.deviceId} and user_id = ${user.id}`;
  if (!d) return 'missing';
  if (d.revoked_at) return 'revoked';
  if (Date.now() - new Date(d.last_seen_at).getTime() > 15 * 60000) {
    await sql`update user_devices set last_seen_at = now() where id = ${c.deviceId}`.catch(() => {});
  }
  return 'ok';
}

/** When the next device can be added, or null if one can be added now. */
export async function nextDeviceSlot(sql, userId, now = new Date()) {
  const rows = await sql`
    select created_at from user_devices
    where user_id = ${userId} and created_at > ${new Date(now.getTime() - DEVICE_WINDOW_DAYS * 86400000)}
    order by created_at asc`;
  if (rows.length < DEVICE_SWITCH_LIMIT) return null;
  return new Date(new Date(rows[rows.length - DEVICE_SWITCH_LIMIT].created_at).getTime() + DEVICE_WINDOW_DAYS * 86400000);
}

/**
 * Makes this browser the account's active device (call only where cookies can
 * be written: Server Actions and Route Handlers). Signs every other device out.
 * @returns {Promise<{ok:true, deviceId:string|null, replaced:number} | {ok:false, error:'limit', nextAt:Date}>}
 */
export async function registerDevice(userId, { userAgent = '' } = {}) {
  if (!deviceBindingEnabled()) return { ok: true, deviceId: null, replaced: 0 };
  const sql = getSql();
  const [profile] = await sql`select role from profiles where id = ${userId}`;
  if (STAFF.has(profile?.role)) return { ok: true, deviceId: null, replaced: 0 };

  const c = await readDeviceCookie();
  const result = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${`device:${userId}`}))`;
    if (c?.userId === userId) {
      // Already this account's device, or the same browser signing back in after signing out
      // with no other device used since: not a switch.
      const [latest] = await tx`select id, revoked_at, revoked_reason from user_devices where user_id = ${userId} order by created_at desc limit 1`;
      if (latest?.id === c.deviceId && (!latest.revoked_at || latest.revoked_reason === 'signed_out')) {
        if (latest.revoked_at) await tx`update user_devices set revoked_at = null, revoked_reason = null, last_seen_at = now() where id = ${latest.id}`;
        return { ok: true, deviceId: latest.id, replaced: 0, kept: true };
      }
    }
    const nextAt = await nextDeviceSlot(tx, userId);
    if (nextAt) return { ok: false, error: 'limit', nextAt };
    const revoked = await tx`
      update user_devices set revoked_at = now(), revoked_reason = 'new_device'
      where user_id = ${userId} and revoked_at is null returning id`;
    if (revoked.length) await tx`delete from push_subscriptions where device_id = any(${revoked.map((r) => r.id)}::uuid[])`;
    const [d] = await tx`insert into user_devices (user_id, label) values (${userId}, ${deviceLabel(userAgent)}) returning id`;
    return { ok: true, deviceId: d.id, replaced: revoked.length };
  });
  if (result.ok && !result.kept) {
    await writeDeviceCookie(userId, result.deviceId);
    if (result.replaced) log.info('auth.device_switched', { user: userId, replaced: result.replaced });
  }
  return result;
}

/**
 * Signing out releases this device (its push subscription goes with it). The
 * signed cookie stays, so signing back in on this browser is not a new device.
 */
export async function releaseDevice(userId) {
  const c = await readDeviceCookie();
  if (!c || c.userId !== userId) return;
  const sql = getSql();
  await sql`delete from push_subscriptions where device_id = ${c.deviceId}`;
  await sql`update user_devices set revoked_at = now(), revoked_reason = 'signed_out' where id = ${c.deviceId} and revoked_at is null`;
}

/** The active device id for this browser (for push subscriptions), or null. */
export async function currentDeviceId(userId) {
  const c = await readDeviceCookie();
  if (!c || c.userId !== userId) return null;
  const sql = getSql();
  const [d] = await sql`select id from user_devices where id = ${c.deviceId} and user_id = ${userId} and revoked_at is null`;
  return d?.id ?? null;
}

export async function listDevices(userId) {
  const sql = getSql();
  return sql`
    select id, label, created_at, last_seen_at, revoked_at, revoked_reason from user_devices
    where user_id = ${userId} order by created_at desc limit 12`;
}

/** Devices plus how many switches remain in the rolling window (account and /device pages). */
export async function deviceSummary(userId, now = new Date()) {
  const sql = getSql();
  const [devices, nextAt] = await Promise.all([listDevices(userId), nextDeviceSlot(sql, userId, now)]);
  const since = now.getTime() - DEVICE_WINDOW_DAYS * 86400000;
  const used = Math.min(DEVICE_SWITCH_LIMIT, devices.filter((d) => new Date(d.created_at).getTime() > since).length);
  return { devices, active: devices.find((d) => !d.revoked_at) || null, used, left: DEVICE_SWITCH_LIMIT - used, nextAt };
}
