/**
 * Minimal robots.txt support (RFC 9309 subset): groups by user-agent,
 * Allow/Disallow with longest-match precedence, `*` and `$` wildcards.
 * Results are cached per origin for 24h. If robots.txt is unreachable
 * (network error / 5xx) we conservatively DISALLOW for this run; a 4xx means
 * "no robots file" and allows crawling, per the RFC.
 */

const cache = new Map(); // origin -> { rules, expires }
const TTL_MS = 24 * 60 * 60 * 1000;

export function parseRobots(text, botName) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === 'allow' || key === 'disallow') && current) {
      current.rules.push({ allow: key === 'allow', path: value });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  const name = botName.toLowerCase();
  const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && name.includes(a)));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes('*'));
  return chosen.flatMap((g) => g.rules).filter((r) => r.path !== '' || r.allow === false);
}

function patternToRegex(path) {
  const escaped = path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp('^' + (escaped.endsWith('$') ? escaped : escaped + ''));
}

export function isPathAllowed(rules, pathWithQuery) {
  let best = null;
  for (const r of rules) {
    if (r.path === '') continue; // "Disallow:" (empty) allows everything
    if (patternToRegex(r.path).test(pathWithQuery)) {
      const len = r.path.replace(/\*/g, '').length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow };
    }
  }
  return best ? best.allow : true;
}

export async function isAllowedByRobots(url, { botName, userAgent, fetchImpl = fetch } = {}) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const origin = u.origin;
  const now = Date.now();
  let entry = cache.get(origin);
  if (!entry || entry.expires < now) {
    let rules = [];
    let reachable = true;
    try {
      const res = await fetchImpl(`${origin}/robots.txt`, {
        headers: { 'user-agent': userAgent },
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      });
      if (res.ok) rules = parseRobots(await res.text(), botName);
      else if (res.status >= 500) reachable = false;
    } catch {
      reachable = false;
    }
    entry = { rules: reachable ? rules : null, expires: now + (reachable ? TTL_MS : 10 * 60 * 1000) };
    cache.set(origin, entry);
  }
  if (entry.rules === null) return false;
  return isPathAllowed(entry.rules, u.pathname + u.search);
}

export function clearRobotsCache() {
  cache.clear();
}
