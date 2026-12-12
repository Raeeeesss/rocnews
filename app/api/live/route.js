import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';

/**
 * How many stories RocNews added after a given time (the moment the page was
 * made). The front page asks every 30 seconds and offers "N new stories".
 * Counted by when RocNews saved the story, not the publisher's own time stamp,
 * so a story from a slow feed that arrives late still counts. Counts only: no
 * headlines, so it is safe without sign-in.
 */
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const since = new Date(request.nextUrl.searchParams.get('since') || '');
  if (Number.isNaN(since.getTime())) return NextResponse.json({ error: 'since must be a date' }, { status: 400 });
  const sql = getSql();
  const [r] = await sql`
    select count(*)::int as n, max(first_published_at) as latest,
           count(*) filter (where is_breaking)::int as breaking
    from stories where status = 'published' and created_at > ${since}`;
  return NextResponse.json(r, { headers: { 'cache-control': 'no-store' } });
}
