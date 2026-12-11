import { NextResponse } from 'next/server';
import { z } from 'zod';
import { askRocNews } from '@/lib/ai/ask';
import { readerAccessForApi } from '@/lib/access';
import { getSql } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';
import { log } from '@/lib/log';

export const maxDuration = 60;

const Body = z.object({ question: z.string().trim().min(3, 'Ask a slightly longer question.').max(500, 'Keep questions under 500 characters.') });

export async function POST(request) {
  let body;
  try {
    body = Body.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 });

  const reader = await readerAccessForApi();
  if (!reader.ok) return NextResponse.json({ error: reader.error }, { status: reader.status });
  const { user } = reader;
  const key = user ? `ask:user:${user.id}` : `ask:ip:${await clientIp()}`;
  if (!(await rateLimit(key, { windowSeconds: 3600, max: user ? 30 : 8 }))) {
    return NextResponse.json({ error: user ? 'Hourly question limit reached. Try again later.' : 'Hourly limit reached. Sign in for a higher limit.' }, { status: 429 });
  }
  try {
    const res = await askRocNews(getSql(), body.data.question);
    return NextResponse.json({
      mode: res.mode,
      model: res.model ?? null,
      answer: res.answer,
      aiError: res.aiError ?? null,
      intent: res.intent,
      retrievedAt: res.retrievedAt,
      sources: res.sources.map((s) => ({ n: s.n, type: s.type, title: s.title, href: s.href, sourceUrl: s.sourceUrl, publisher: s.publisher, date: s.date, status: s.status ?? null })),
    });
  } catch (err) {
    log.error('ask.failed', { error: err });
    return NextResponse.json({ error: 'Something went wrong answering that. Please try again.' }, { status: 500 });
  }
}
