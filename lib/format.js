/** Display formatting helpers (server + client safe). */

export function timeAgo(date, now = new Date()) {
  if (!date) return '';
  const d = new Date(date);
  const s = Math.round((now - d) / 1000);
  if (s < 0) return 'just now';
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return formatDate(d);
}

export function formatDate(date, opts = {}) {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: opts.timeZone || 'Asia/Kolkata', ...opts.extra }).format(new Date(date));
}

export function formatDateTime(date, timeZone = 'Asia/Kolkata') {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone, timeZoneName: 'short' }).format(new Date(date));
}

export function formatTime(date, timeZone = 'Asia/Kolkata') {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(date));
}

export function formatNumber(n) {
  if (n == null) return '';
  return new Intl.NumberFormat('en', { notation: Number(n) >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(Number(n));
}

export function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function pluralize(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Compact relative time for dense lists: "now", "4m", "2h", "3d", then a date. */
export function shortAgo(date, now = new Date()) {
  if (!date) return '';
  const s = Math.round((now - new Date(date)) / 1000);
  if (s < 60) return 'now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(date));
}

/** Newspaper-style age: "Just now", "5 mins ago", "1 hr ago", "3 days ago", then the date. */
export function newsAgo(date, now = new Date()) {
  if (!date) return '';
  const s = Math.round((now - new Date(date)) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(date));
}
