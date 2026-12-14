import { revalidateTag, unstable_cache } from 'next/cache';
import { log } from '../log.js';

/**
 * Shared, short-lived cache for news that is the same for every reader (front
 * page lists, section lists, story pages). With thousands of readers the
 * database then answers each list a few times a minute instead of on every
 * page view.
 *
 * Always fresh (the owner's rule): an entry is refreshed in the background
 * after REFRESH_SECONDS, an entry older than MAX_AGE_MS is never shown (the
 * database is asked directly), and the job runner clears everything the moment
 * a job has changed stories (refreshNews). Never put anything reader-specific
 * here: bookmarks, preferences and access stay per request.
 */
export const NEWS_TAG = 'news';
const REFRESH_SECONDS = 10;
const MAX_AGE_MS = 20_000;

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

/** Dates come back from the cache as text: turn them back into Date objects. */
export function revive(value) {
  if (typeof value === 'string') return ISO.test(value) ? new Date(value) : value;
  if (Array.isArray(value)) return value.map(revive);
  // A fresh result (not read back from the cache) still holds real Dates.
  if (value instanceof Date) return value;
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = revive(v);
    return out;
  }
  return value;
}

/**
 * Wraps a data function so its result is shared between requests.
 * Outside a Next.js request (tests, scripts) it simply calls the function.
 */
export function shared(fn, name) {
  const cached = unstable_cache(async (...args) => ({ at: Date.now(), value: await fn(...args) }), ['rocnews-news', name], {
    tags: [NEWS_TAG],
    revalidate: REFRESH_SECONDS,
  });
  return async (...args) => {
    let hit;
    try {
      hit = await cached(...args);
    } catch (err) {
      if (/incrementalCache missing|static generation store missing|workStore/i.test(err?.message || '')) return fn(...args);
      throw err;
    }
    if (!hit || typeof hit.at !== 'number' || Date.now() - hit.at > MAX_AGE_MS) return fn(...args);
    return revive(hit.value);
  };
}

/** After a job or an editor changed stories: every reader gets the new version on their next page. */
export function refreshNews() {
  try {
    revalidateTag(NEWS_TAG, { expire: 0 });
  } catch (err) {
    // Outside a request (scripts): nothing is cached there.
    log.debug?.('news.refresh_skipped', { error: err?.message });
  }
}
