import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { truncate } from '../text.js';
import { politeFetch } from './fetcher.js';
import { mapLimit } from './adapters.js';
import { extractPageImage, isGenericImage, sweepGenericImages } from './images.js';

// The share image sits in <head>, so the first part of the page is enough.
const HEAD_BYTES = 400_000;

/**
 * Stories whose feed item had no picture: read the publisher's article page
 * (robots.txt honoured, first 400 KB only) and use its share image
 * (og:image / twitter:image), credited to the publisher. The most
 * authoritative source is tried first; each story is looked up once.
 */
/** Read a story's best sources until one has a share image. Returns {image, publisher, tier} or null. */
async function findPageImage(sql, storyId, stats, fetchImpl) {
  const sources = await sql`
    select url, publisher, tier from story_sources
    where story_id = ${storyId}
    order by tier asc, published_at asc nulls last
    limit 3`;
  for (const src of sources) {
    try {
      const page = await politeFetch(src.url, {
        timeoutMs: 8000, retries: 0, maxBytes: HEAD_BYTES, truncate: true,
        headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      const image = extractPageImage(page.body, src.url);
      if (image && !(await isGenericImage(sql, image, storyId))) return { image, publisher: src.publisher, tier: src.tier };
    } catch (err) {
      stats.failed++;
      log.warn('images.page_failed', { story: storyId, url: src.url, error: err.message });
    }
  }
  return null;
}

async function lookupOne(sql, storyId, stats, fetchImpl) {
  const picked = await findPageImage(sql, storyId, stats, fetchImpl);
  if (picked) {
    stats.found++;
    await sql`
      update stories set image_url = ${picked.image}, image_credit = ${truncate(picked.publisher, 120)},
        image_kind = 'page', image_tier = ${picked.tier}, image_checked_at = now()
      where id = ${storyId} and image_url is null`;
  } else {
    await sql`update stories set image_checked_at = now() where id = ${storyId}`;
  }
  return picked;
}

export async function runImageLookup({ limit = 30, concurrency = 4, fetchImpl } = {}) {
  const sql = getSql();
  const generic = await sweepGenericImages(sql);
  const stories = await sql`
    select id from stories
    where status = 'published' and image_url is null and image_checked_at is null
      and first_published_at > now() - interval '72 hours'
    order by importance desc, first_published_at desc
    limit ${limit}`;
  const stats = { checked: stories.length, found: 0, failed: 0, generic };
  await mapLimit(stories, concurrency, ({ id }) => lookupOne(sql, id, stats, fetchImpl));
  return stats;
}

/**
 * Look a single story's picture up again now (Admin → Editorial → "Find picture again").
 * A picture an editor set is never replaced: remove it first.
 * @returns {Promise<{found: boolean, image?: string, publisher?: string}>}
 */
export async function relookupStoryImage(storyId, { fetchImpl } = {}) {
  const sql = getSql();
  const [s] = await sql`select image_kind from stories where id = ${storyId}`;
  if (!s || s.image_kind === 'editor') return { found: false };
  await sql`update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null, image_checked_at = null where id = ${storyId}`;
  const picked = await lookupOne(sql, storyId, { checked: 1, found: 0, failed: 0 }, fetchImpl);
  return picked ? { found: true, image: picked.image, publisher: picked.publisher } : { found: false };
}
