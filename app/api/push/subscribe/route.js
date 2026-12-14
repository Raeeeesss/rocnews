import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { currentDeviceId, deviceBindingEnabled } from '@/lib/auth/devices';
import { getSql } from '@/lib/db';
import { pushConfigured } from '@/lib/env';
import { validPushEndpoint } from '@/lib/push/webpush';
import { isSameOrigin } from '@/lib/security/same-origin';
import { rateLimit } from '@/lib/security/rate-limit';

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;
const Body = z.object({
  endpoint: z.string().max(1000).refine(validPushEndpoint, 'Invalid push endpoint.'),
  keys: z.object({
    p256dh: z.string().min(40).max(200).regex(B64URL),
    auth: z.string().min(10).max(100).regex(B64URL),
  }),
});

async function usableUser() {
  const session = await getSession();
  if (!session.user) return { ok: false, error: 'Sign in to turn on alerts.' };
  if (session.device !== 'ok' && session.device !== 'exempt') return { ok: false, error: 'This account is active on another device.' };
  return { ok: true, user: session.user };
}

async function guard(request) {
  if (!isSameOrigin(request)) return { res: NextResponse.json({ error: 'Forbidden.' }, { status: 403 }) };
  if (!pushConfigured()) return { res: NextResponse.json({ error: 'Push alerts are not switched on yet.' }, { status: 503 }) };
  // Any signed-in reader on their active device may turn alerts on, also during the
  // set-up right after sign-up, before paying: the alert job only sends to readers
  // with access (lib/push/alerts.js).
  const user = await usableUser();
  if (!user.ok) return { res: NextResponse.json({ error: user.error }, { status: 401 }) };
  if (!(await rateLimit(`push:${user.user.id}`, { windowSeconds: 600, max: 30 }))) {
    return { res: NextResponse.json({ error: 'Too many requests. Try again in a few minutes.' }, { status: 429 }) };
  }
  return { user: user.user };
}

/** Saves this browser's push subscription for the reader's active device. */
export async function POST(request) {
  const g = await guard(request);
  if (g.res) return g.res;
  let parsed;
  try {
    parsed = Body.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { endpoint, keys } = parsed.data;
  const deviceId = await currentDeviceId(g.user.id);
  if (deviceBindingEnabled() && !deviceId && g.user.role === 'reader') {
    return NextResponse.json({ error: 'This device is not your active RocNews device.' }, { status: 409 });
  }
  const ua = (request.headers.get('user-agent') || '').slice(0, 300);
  const sql = getSql();
  await sql.begin(async (tx) => {
    // One device per account: alerts follow the active device only.
    if (deviceId) await tx`delete from push_subscriptions where user_id = ${g.user.id} and endpoint <> ${endpoint}`;
    await tx`
      insert into push_subscriptions (user_id, device_id, endpoint, p256dh, auth, user_agent)
      values (${g.user.id}, ${deviceId}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${ua})
      on conflict (endpoint) do update set user_id = excluded.user_id, device_id = excluded.device_id,
        p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent, failures = 0`;
  });
  return NextResponse.json({ ok: true });
}

/** Removes this browser's push subscription. */
export async function DELETE(request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const reader = await usableUser();
  if (!reader.ok) return NextResponse.json({ ok: true });
  let endpoint = '';
  try {
    endpoint = String((await request.json())?.endpoint || '');
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!validPushEndpoint(endpoint)) return NextResponse.json({ error: 'Invalid push endpoint.' }, { status: 400 });
  await getSql()`delete from push_subscriptions where user_id = ${reader.user.id} and endpoint = ${endpoint}`;
  return NextResponse.json({ ok: true });
}
