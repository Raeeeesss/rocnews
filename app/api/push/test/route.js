import { NextResponse } from 'next/server';
import { readerAccessForApi } from '@/lib/access';
import { getSql } from '@/lib/db';
import { pushConfigured } from '@/lib/env';
import { pushToUser } from '@/lib/push/webpush';
import { isSameOrigin } from '@/lib/security/same-origin';
import { rateLimit } from '@/lib/security/rate-limit';

/** Sends a test alert to the reader's own device. */
export async function POST(request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  if (!pushConfigured()) return NextResponse.json({ error: 'Push alerts are not switched on yet.' }, { status: 503 });
  const reader = await readerAccessForApi();
  if (!reader.ok || !reader.user) return NextResponse.json({ error: reader.error || 'Sign in first.' }, { status: reader.status || 401 });
  if (!(await rateLimit(`push-test:${reader.user.id}`, { windowSeconds: 600, max: 5 }))) {
    return NextResponse.json({ error: 'Test limit reached. Try again in a few minutes.' }, { status: 429 });
  }
  const res = await pushToUser(getSql(), reader.user.id, {
    title: 'RocNews alerts are on',
    body: 'This is a test. Real alerts arrive here the moment a story matches your settings.',
    url: '/preferences#device-alerts',
    tag: 'rocnews-test',
    ts: Date.now(),
  }, { urgency: 'high', ttl: 600 });
  if (!res.sent) return NextResponse.json({ error: 'Could not reach this device. Turn alerts off and on again.' }, { status: 502 });
  return NextResponse.json({ ok: true });
}
