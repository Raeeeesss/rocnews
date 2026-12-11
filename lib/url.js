import { createHash } from 'node:crypto';

const TRACKING_PARAMS = /^(utm_[a-z_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref|ref_src|ref_url|cmpid|ito|ns_mchannel|ns_source|ns_campaign|ns_linkname|ns_fee|at_medium|at_campaign|ocid|smid|cid|source|xtor|taid|__twitter_impression)$/i;

/** Only http(s) URLs are ever rendered as links (blocks javascript:, data: etc.). */
export function isSafeHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return (u.protocol === 'https:' || u.protocol === 'http:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Canonical form used for deduplication: lowercase host, no "www.", no
 * fragment, tracking parameters removed, remaining params sorted, no
 * trailing slash. The ORIGINAL URL is still stored and linked.
 */
export function canonicalizeUrl(value) {
  try {
    const u = new URL(String(value).trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^amp\./, '');
    u.protocol = 'https:';
    if ((u.port === '443') || (u.port === '80')) u.port = '';
    const kept = [...u.searchParams.entries()].filter(([k]) => !TRACKING_PARAMS.test(k)).sort(([a], [b]) => a.localeCompare(b));
    u.search = '';
    for (const [k, v] of kept) u.searchParams.append(k, v);
    let path = u.pathname.replace(/\/amp\/?$/, '/').replace(/\/+$/, '');
    u.pathname = path || '/';
    let out = u.toString();
    if (out.endsWith('/') && u.pathname === '/' && !u.search) out = out.slice(0, -1);
    return out;
  } catch {
    return null;
  }
}

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function hostOf(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
