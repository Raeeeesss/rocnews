import { NextResponse } from 'next/server';
import { readerAccessForApi } from '@/lib/access';
import { listStoriesUncached } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import { CATEGORY_SLUGS } from '@/lib/sections';
import { storyImage } from '@/lib/story-image';

/**
 * The next stories for "All news" on the front page, newest first, published
 * before `before` (the last one the reader has). `c` = the reader's topics
 * (comma-separated section slugs), the same rule as the rest of the front page.
 * Headlines are for subscribers, so this needs the same access as the page.
 */
export const dynamic = 'force-dynamic';

const PAGE = 15;

export async function GET(request) {
  const access = await readerAccessForApi();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status, headers: { 'cache-control': 'no-store' } });
  const params = request.nextUrl.searchParams;
  const before = new Date(params.get('before') || '');
  if (Number.isNaN(before.getTime())) return NextResponse.json({ error: 'before must be a date' }, { status: 400 });
  const topics = (params.get('c') || '').split(',').filter((c) => CATEGORY_SLUGS.includes(c));
  const rows = await listStoriesUncached({ sort: 'latest', categories: topics.length ? topics : null, days: 7, before, limit: PAGE + 1 });
  const stories = rows.slice(0, PAGE);
  const state = await userItemState(access.user?.id, { storyIds: stories.map((s) => s.id) });
  return NextResponse.json(
    { stories: stories.map((s) => ({ ...s, image_url: storyImage(s) ? s.image_url : null, saved: state.bookmarks.has(`story:${s.id}`) })), more: rows.length > PAGE },
    { headers: { 'cache-control': 'private, no-store' } },
  );
}
