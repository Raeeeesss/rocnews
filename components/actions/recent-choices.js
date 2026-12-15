/**
 * Bookmark and follow choices made during this visit. Their actions no longer
 * re-render the page, so a page brought back by Back (from the phone's copy)
 * could show the old state; the buttons read the latest choice from here first.
 * Filled only by taps in the browser: on the server it stays empty.
 */
const choices = new Map();

export function recentChoice(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  return choices.has(key) ? choices.get(key) : fallback;
}

export function rememberChoice(key, value) {
  if (typeof window !== 'undefined') choices.set(key, value);
}
