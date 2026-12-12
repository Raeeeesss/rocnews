import { botUserAgent, BOT_NAME } from '../env.js';
import { isAllowedByRobots } from './robots.js';

export class FetchError extends Error {
  constructor(message, { status = null, retryable = false } = {}) {
    super(message);
    this.name = 'FetchError';
    this.status = status;
    this.retryable = retryable;
  }
}

const MAX_BYTES = 5 * 1024 * 1024;

async function readCapped(res, maxBytes, truncate = false) {
  const reader = res.body?.getReader();
  if (!reader) return await res.text();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      // Callers that only need the start of a page (its <head>) keep what arrived.
      if (truncate) {
        chunks.push(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))));
        break;
      }
      throw new FetchError(`Response exceeds ${maxBytes} bytes`);
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8').decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

/**
 * Polite HTTP GET: identifies as RocNewsBot, honours robots.txt, supports
 * conditional requests (ETag / Last-Modified), caps response size, times out,
 * and retries transient failures with exponential backoff.
 *
 * @returns {Promise<{status:number, notModified:boolean, body:string|null, etag:string|null, lastModified:string|null, durationMs:number}>}
 */
export async function politeFetch(url, { etag, lastModified, timeoutMs = 15000, retries = 2, headers = {}, checkRobots = true, fetchImpl = fetch, maxBytes = MAX_BYTES, truncate = false } = {}) {
  const userAgent = botUserAgent();
  if (checkRobots && !(await isAllowedByRobots(url, { botName: BOT_NAME, userAgent, fetchImpl }))) {
    throw new FetchError('Disallowed by robots.txt (or robots.txt unreachable)', { retryable: false });
  }
  const started = Date.now();
  let attempt = 0;
  for (;;) {
    try {
      const res = await fetchImpl(url, {
        headers: {
          'user-agent': userAgent,
          accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, text/html;q=0.8, */*;q=0.5',
          ...(etag ? { 'if-none-match': etag } : {}),
          ...(lastModified ? { 'if-modified-since': lastModified } : {}),
          ...headers,
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 304) {
        return { status: 304, notModified: true, body: null, etag: etag ?? null, lastModified: lastModified ?? null, durationMs: Date.now() - started };
      }
      if (res.status === 429 || res.status >= 500) {
        throw new FetchError(`HTTP ${res.status}`, { status: res.status, retryable: true });
      }
      if (!res.ok) throw new FetchError(`HTTP ${res.status}`, { status: res.status, retryable: false });
      const body = await readCapped(res, maxBytes, truncate);
      return {
        status: res.status,
        notModified: false,
        body,
        etag: res.headers.get('etag'),
        lastModified: res.headers.get('last-modified'),
        durationMs: Date.now() - started,
      };
    } catch (err) {
      const retryable = err instanceof FetchError ? err.retryable : err?.name === 'TimeoutError' || err?.name === 'TypeError';
      if (!retryable || attempt >= retries) {
        if (err instanceof FetchError) throw err;
        throw new FetchError(err?.name === 'TimeoutError' ? `Timed out after ${timeoutMs}ms` : String(err?.message || err), { retryable });
      }
      attempt++;
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 250));
    }
  }
}

export async function fetchJson(url, opts = {}) {
  const res = await politeFetch(url, { ...opts, headers: { accept: 'application/json', ...(opts.headers || {}) } });
  if (res.notModified) return { ...res, json: null };
  try {
    return { ...res, json: JSON.parse(res.body) };
  } catch {
    throw new FetchError('Invalid JSON response');
  }
}
