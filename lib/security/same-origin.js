/**
 * CSRF guard for cookie-authenticated JSON routes (Server Actions have their
 * own). Browsers send Sec-Fetch-Site on every request; older ones send Origin.
 */
export function isSameOrigin(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
