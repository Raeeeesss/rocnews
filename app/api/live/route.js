import { NextResponse } from 'next/server';
import { countNewStoriesSince } from '@/lib/data/stories';
import { CATEGORY_SLUGS } from '@/lib/sections';

/**
 * How many stories RocNews added after a given time (the moment the page was
 * made). The front page asks every 30 seconds and offers "N new stories".
 * Counted by when RocNews saved the story, not the publisher's own time stamp,
 * so a story from a slow feed that arrives late still counts. `c` limits the
 * count to the reader's topics (comma-separated section slugs), the same rule
 * the front page's "Just in" list uses. Counts only: no headlines, so it is
 * safe without sign-in.
 */
export const dynamic = 'force-dynamic';

export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const since = new Date(params.get('since') || '');
  if (Number.isNaN(since.getTime())) return NextResponse.json({ error: 'since must be a date' }, { status: 400 });
  const topics = (params.get('c') || '').split(',').filter((c) => CATEGORY_SLUGS.includes(c));
  const r = await countNewStoriesSince(since, topics.length ? topics : null);
  return NextResponse.json(r, { headers: { 'cache-control': 'no-store' } });
}
