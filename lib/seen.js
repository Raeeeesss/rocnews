/**
 * The "rn_seen" cookie holds when the reader last looked at the front page
 * (set in the browser by components/news/SeenMark.js). Stories RocNews added
 * after it are NEW on the next look.
 */
export const SEEN_COOKIE = 'rn_seen';

/** The cookie's time as a Date, or null when missing or not a time; never later than now. */
export function parseSeen(value, now = new Date()) {
  if (!value) return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) return null;
  return new Date(Math.min(t, now.getTime()));
}
