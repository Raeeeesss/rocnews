import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { politeFetch, fetchJson, FetchError } from './fetcher.js';
import { parseFeed, parseDate } from './feed-parser.js';
import { extractPageImage } from './images.js';
import { stripHtml, truncate, collapseWhitespace, decodeEntities } from '../text.js';

/**
 * Source adapters. Each returns { items } (news → stories pipeline) and/or
 * { discoveries } (repos, models, papers, products), plus HTTP metadata.
 *
 * Documented public APIs are called without robots.txt checks (their API
 * terms govern access; e.g. api.github.com's robots.txt targets crawlers).
 * Feeds and web pages always honour robots.txt.
 */

const DISCOVERY_FEEDS = new Set(['producthunt']);

/**
 * Feeds are fetched every few minutes and many come back byte for byte the same
 * (no ETag support, or a static file that only changes on publish). Parsing is
 * most of a fetch's cost, so a warm server remembers each feed's last stored
 * body (by hash) and skips parsing an identical one: nothing in it can be new.
 * The pipeline calls rememberFeed only after the items were stored, so a run
 * that failed half-way parses the same body again next time.
 */
const storedFeeds = new Map();
const bodyHash = (body) => createHash('sha1').update(body).digest('base64');
const sameAsStored = (source, hash) => storedFeeds.get(source.id) === hash;

/** @param {string} sourceId  @param {string|undefined} hash  the bodyHash a feed adapter returned */
export function rememberFeed(sourceId, hash) {
  if (hash) storedFeeds.set(sourceId, hash);
}

/**
 * @param {object} source  sources row
 * @param {object} [opts]
 * @param {(entries: Array<{loc:string, lastmod:Date|null}>) => Promise<Array<{loc:string, lastmod:Date|null}>>} [opts.unseen]
 *   Sitemap sources: given candidate pages, returns those not yet checked at their current lastmod.
 */
export async function runAdapter(source, { since, unseen } = {}) {
  switch (source.kind) {
    case 'rss':
    case 'atom':
      // A web page of dated release notes, read like a feed (no new source kind needed in the database).
      if (source.config?.format === 'release_notes') return releaseNotes(source);
      return DISCOVERY_FEEDS.has(source.slug) ? productFeed(source) : feed(source);
    case 'sitemap':
      return sitemap(source, { unseen });
    case 'api_hn':
      return hackerNews(source);
    case 'api_github':
      return githubNewRepos(source, since);
    case 'api_hf_models':
      return hfModels(source);
    case 'api_hf_papers':
      return hfPapers(source);
    case 'api_arxiv':
      return arxiv(source);
    case 'youtube':
      return youtubeUploads(source);
    default:
      throw new FetchError(`No adapter for kind ${source.kind}`);
  }
}

async function feed(source) {
  const res = await politeFetch(source.feed_url, { etag: source.etag, lastModified: source.last_modified });
  if (res.notModified) return { ...meta(res), items: [] };
  const hash = bodyHash(res.body);
  if (sameAsStored(source, hash)) return { ...meta(res), items: [], unchanged: true };
  const parsed = parseFeed(res.body);
  return { ...meta(res), items: parsed.items, bodyHash: hash };
}

/**
 * A release-notes page that lists updates under dated headings, newest first
 * (OpenAI's ChatGPT release notes: <h1>December 18, 2026</h1><h2>Title</h2><p>…</p>).
 * Product changes, plan changes and offers often appear there and nowhere else.
 * Only the top of the page is read (the newest entries are first).
 */
async function releaseNotes(source) {
  const res = await politeFetch(source.feed_url, { maxBytes: 600 * 1024, truncate: true });
  const hash = bodyHash(res.body);
  if (sameAsStored(source, hash)) return { ...meta(res), items: [], unchanged: true };
  return { ...meta(res), items: parseReleaseNotes(res.body, source.feed_url), bodyHash: hash };
}

const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** "December 18, 2026" → { y, m, d }, else null. */
function releaseDate(text) {
  const m = /^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/i.exec(text.trim());
  const month = m ? MONTH_NAMES.indexOf(m[1].toLowerCase()) : -1;
  return month < 0 ? null : { y: Number(m[3]), m: month, d: Number(m[2]) };
}

const anchorFor = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);

/**
 * Each <h2> under a dated <h1> becomes one item. The page gives a date but no
 * time, so an entry counts as published at 17:00 UTC that day (morning in
 * California), or now if that is still ahead.
 * @returns {Array<{guid:string,url:string,title:string,summary:string,author:null,publishedAt:Date,categories:string[],image:null,meta:object}>}
 */
export function parseReleaseNotes(html, pageUrl, { now = Date.now(), limit = 25 } = {}) {
  const items = [];
  const base = String(pageUrl).split(/[?#]/)[0];
  for (const part of String(html).split(/<h1[^>]*>/i).slice(1)) {
    const end = part.search(/<\/h1>/i);
    if (end < 0) continue;
    const dateText = stripHtml(part.slice(0, end));
    const date = releaseDate(dateText);
    if (!date) continue;
    const publishedAt = new Date(Math.min(Date.UTC(date.y, date.m, date.d, 17), now));
    for (const entry of part.slice(end).split(/<h2[^>]*>/i).slice(1)) {
      const close = entry.search(/<\/h2>/i);
      if (close < 0) continue;
      const title = stripHtml(entry.slice(0, close));
      if (!title) continue;
      // A query, not a #fragment: links are compared without their fragment, so
      // every entry would look like the same page.
      const url = `${base}?entry=${anchorFor(`${dateText} ${title}`)}`;
      items.push({
        guid: url,
        url,
        title,
        summary: truncate(stripHtml(entry.slice(close)), 600),
        author: null,
        publishedAt,
        categories: [],
        image: null,
        meta: { via: 'release_notes' },
      });
      if (items.length >= limit) return items;
    }
  }
  return items;
}

const sitemapParser = new XMLParser({ ignoreAttributes: true, trimValues: true, processEntities: true, maxEntityCount: 1000, isArray: (n) => n === 'url' || n === 'sitemap' });

/** Parses a sitemap <urlset> into [{ loc, lastmod }]. A sitemap index yields no URLs (not followed). */
export function parseSitemap(xml) {
  const doc = sitemapParser.parse(String(xml || ''));
  return (doc?.urlset?.url || [])
    .map((u) => ({ loc: String(u?.loc || '').trim(), lastmod: parseDate(u?.lastmod) }))
    .filter((u) => u.loc);
}

function metaContent(html, attr, name) {
  const re = new RegExp(`<meta[^>]+${attr}=["']${name}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return content ? collapseWhitespace(decodeEntities(content)) : null;
}

/**
 * Title, description and publication date from an article page's metadata
 * (Open Graph, article:published_time, JSON-LD datePublished, <time datetime>).
 */
export function pageMeta(html) {
  const h = String(html || '');
  const title = metaContent(h, 'property', 'og:title') || metaContent(h, 'name', 'twitter:title') ||
    (h.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ? collapseWhitespace(decodeEntities(h.match(/<title[^>]*>([^<]*)<\/title>/i)[1])) : null);
  const description = metaContent(h, 'property', 'og:description') || metaContent(h, 'name', 'description');
  const published =
    metaContent(h, 'property', 'article:published_time') ||
    h.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1] ||
    h.match(/<time[^>]+datetime=["']([^"']+)["']/i)?.[1] ||
    null;
  return { title, description, publishedAt: parseDate(published) };
}

/**
 * Sites without a feed: read the sitemap, keep pages under config.include
 * edited within config.maxAgeHours, and read each new page's own metadata.
 * The page's publication date (not the sitemap lastmod, which changes on
 * every edit) decides whether it is news; pages without one are skipped.
 */
async function sitemap(source, { unseen } = {}) {
  const cfg = source.config || {};
  const include = Array.isArray(cfg.include) ? cfg.include : [];
  const maxAgeMs = (Number(cfg.maxAgeHours) || 72) * 3600000;
  // No conditional request: a page that failed last run must be retried even if the sitemap is unchanged.
  const res = await politeFetch(source.feed_url);

  const cutoff = Date.now() - maxAgeMs;
  let candidates = parseSitemap(res.body).filter((e) => {
    let path;
    try { path = new URL(e.loc).pathname; } catch { return false; }
    const prefix = include.find((p) => path.startsWith(p));
    if (include.length && !prefix) return false;
    if (prefix && path.slice(prefix.length).replace(/\/$/, '') === '') return false; // the section index itself
    return e.lastmod && e.lastmod.getTime() >= cutoff;
  });
  candidates.sort((a, b) => b.lastmod - a.lastmod);
  candidates = candidates.slice(0, 40);
  if (unseen) candidates = await unseen(candidates);
  candidates = candidates.slice(0, Number(cfg.maxPages) || 8);

  const genericDescription = cfg.genericDescription ? String(cfg.genericDescription) : null;
  const pages = await mapLimit(candidates, 3, async (c) => {
    try {
      const page = await politeFetch(c.loc, { retries: 1, timeoutMs: 12000, maxBytes: 3 * 1024 * 1024 });
      return { entry: c, meta: { ...pageMeta(page.body), image: extractPageImage(page.body, c.loc) } };
    } catch {
      return { entry: c, meta: null, failed: true };
    }
  });

  const items = [];
  for (const p of pages) {
    if (!p.meta?.title || !p.meta.publishedAt) continue;
    const description = p.meta.description && !(genericDescription && p.meta.description.startsWith(genericDescription)) ? p.meta.description : '';
    items.push({
      guid: p.entry.loc,
      url: p.entry.loc,
      title: p.meta.title,
      summary: truncate(description, 600),
      author: null,
      publishedAt: p.meta.publishedAt,
      categories: [],
      image: p.meta.image,
      meta: { via: 'sitemap' },
    });
  }
  // Pages that failed to load are not marked as checked, so they are retried next run.
  return { ...meta(res), items, checked: pages.filter((p) => !p.failed).map((p) => p.entry) };
}

async function productFeed(source) {
  const res = await politeFetch(source.feed_url, { etag: source.etag, lastModified: source.last_modified });
  if (res.notModified) return { ...meta(res), discoveries: [] };
  const hash = bodyHash(res.body);
  if (sameAsStored(source, hash)) return { ...meta(res), discoveries: [], unchanged: true };
  const parsed = parseFeed(res.body);
  return {
    ...meta(res),
    bodyHash: hash,
    discoveries: parsed.items.slice(0, 40).filter((i) => i.url).map((i) => ({
      kind: 'product',
      external_id: i.guid || i.url,
      title: i.title,
      url: i.url,
      description: truncate(i.summary.replace(/\s*Discussion\s*\|\s*Link\s*$/i, ''), 280),
      authors: i.author,
      license: null,
      maturity: 'unknown',
      metrics: {},
      tags: [],
      category: 'tools',
      published_at: i.publishedAt,
      score: 1,
    })),
  };
}

async function hackerNews(source) {
  const top = await fetchJson(source.feed_url, { checkRobots: false });
  const ids = (top.json || []).slice(0, 60);
  const results = await mapLimit(ids, 10, async (id) => {
    try {
      const r = await fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { checkRobots: false, retries: 1, timeoutMs: 8000 });
      return r.json;
    } catch {
      return null;
    }
  });
  const items = [];
  const discoveries = [];
  for (const it of results) {
    if (!it || it.type !== 'story' || it.dead || it.deleted) continue;
    const hnUrl = `https://news.ycombinator.com/item?id=${it.id}`;
    // Show HN: someone launching a product. Launch HN: a Y Combinator company launching.
    const isShow = /^Show HN:/i.test(it.title || '');
    const isLaunch = /^Launch HN:/i.test(it.title || '');
    const minPoints = isLaunch ? 10 : Number(source.config?.showMinPoints) || 50;
    if ((isShow || isLaunch) && (it.score || 0) >= minPoints) {
      discoveries.push({
        kind: 'product',
        external_id: `hn-${it.id}`,
        title: collapseWhitespace(String(it.title).replace(/^(Show|Launch) HN:\s*/i, '')),
        url: it.url || hnUrl,
        description: it.text ? truncate(stripHtml(it.text), 280) : null,
        authors: null,
        license: null,
        maturity: 'unknown',
        metrics: { hn_points: it.score, hn_comments: it.descendants ?? 0, hn_url: hnUrl },
        tags: [isLaunch ? 'launch-hn' : 'show-hn'],
        category: 'tools',
        published_at: new Date(it.time * 1000),
        score: Math.log10(1 + (it.score || 0)) * 10,
      });
      continue;
    }
    if ((it.score || 0) < 150 || !it.url) continue;
    items.push({
      guid: String(it.id),
      url: it.url,
      title: stripHtml(it.title),
      summary: '',
      author: null,
      publishedAt: new Date(it.time * 1000),
      categories: [],
      image: null,
      meta: { hn_points: it.score, hn_comments: it.descendants ?? 0, hn_url: hnUrl },
    });
  }
  return { status: top.status, durationMs: top.durationMs, items, discoveries };
}

/**
 * Latest uploads of an official YouTube channel, through the YouTube Data API
 * (playlistItems on the channel's uploads list: 1 quota unit per call). Needs
 * YOUTUBE_API_KEY; runIngest skips these sources when it is not set.
 */
async function youtubeUploads(source) {
  const key = process.env.YOUTUBE_API_KEY;
  const channelId = source.config?.channelId;
  if (!key) throw new FetchError('YOUTUBE_API_KEY is not set', { retryable: false });
  if (!/^UC[A-Za-z0-9_-]{22}$/.test(channelId || '')) throw new FetchError('Source has no valid channelId', { retryable: false });
  const params = new URLSearchParams({ part: 'snippet,contentDetails', maxResults: '12', playlistId: `UU${channelId.slice(2)}`, key });
  const res = await fetchJson(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`, { checkRobots: false, retries: 1 });
  const videos = (res.json?.items || [])
    .map((it) => {
      const sn = it.snippet || {};
      const id = it.contentDetails?.videoId || sn.resourceId?.videoId;
      const at = new Date(it.contentDetails?.videoPublishedAt || sn.publishedAt);
      if (!/^[A-Za-z0-9_-]{11}$/.test(id || '') || Number.isNaN(at.getTime())) return null;
      if (/^(private|deleted) video$/i.test(sn.title || '')) return null;
      return {
        video_id: id,
        title: truncate(collapseWhitespace(stripHtml(sn.title || '')), 300),
        description: truncate(collapseWhitespace(stripHtml(sn.description || '')), 600) || null,
        published_at: at,
      };
    })
    .filter(Boolean);
  return { status: res.status, durationMs: res.durationMs, videos };
}

async function githubNewRepos(source) {
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const q = encodeURIComponent(`created:>${since} stars:>40`);
  const url = `${source.feed_url}?q=${q}&sort=stars&order=desc&per_page=30`;
  const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetchJson(url, { checkRobots: false, headers });
  const repos = res.json?.items || [];
  return {
    status: res.status,
    durationMs: res.durationMs,
    discoveries: repos.map((r) => ({
      kind: 'repo',
      external_id: String(r.id),
      title: r.full_name,
      url: r.html_url,
      description: r.description ? truncate(r.description, 280) : null,
      authors: r.owner?.login ?? null,
      license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : null,
      maturity: r.archived ? 'unknown' : 'experimental',
      metrics: { stars: r.stargazers_count, forks: r.forks_count, language: r.language, open_issues: r.open_issues_count },
      tags: (r.topics || []).slice(0, 8),
      category: 'tools',
      published_at: r.created_at ? new Date(r.created_at) : null,
      score: Math.log10(1 + r.stargazers_count) * 10,
    })),
  };
}

async function hfModels(source) {
  const res = await fetchJson(`${source.feed_url}?sort=trendingScore&limit=30`, { checkRobots: false });
  const models = Array.isArray(res.json) ? res.json : [];
  return {
    status: res.status,
    durationMs: res.durationMs,
    discoveries: models.map((m) => {
      const tags = m.tags || [];
      const license = (tags.find((t) => t.startsWith('license:')) || '').replace('license:', '') || null;
      return {
        kind: 'model',
        external_id: m.id || m.modelId,
        title: m.id || m.modelId,
        url: `https://huggingface.co/${m.id || m.modelId}`,
        description: m.pipeline_tag ? `Pipeline: ${m.pipeline_tag}` : null,
        authors: String(m.id || '').split('/')[0] || null,
        license,
        maturity: 'available',
        metrics: { likes: m.likes ?? 0, downloads: m.downloads ?? 0, trending: m.trendingScore ?? null, pipeline: m.pipeline_tag ?? null },
        tags: tags.filter((t) => !t.includes(':')).slice(0, 8),
        category: 'ai',
        published_at: m.createdAt ? new Date(m.createdAt) : null,
        score: (m.trendingScore ?? 0) + Math.log10(1 + (m.likes ?? 0)) * 5,
      };
    }),
  };
}

async function hfPapers(source) {
  const res = await fetchJson(`${source.feed_url}?limit=30`, { checkRobots: false });
  const papers = Array.isArray(res.json) ? res.json : [];
  return {
    status: res.status,
    durationMs: res.durationMs,
    discoveries: papers
      .map((p) => p.paper ? { ...p.paper, upvotes: p.paper.upvotes ?? p.upvotes } : p)
      .filter((p) => p?.id && p?.title)
      .map((p) => ({
        kind: 'paper',
        external_id: String(p.id),
        title: collapseWhitespace(p.title),
        url: `https://arxiv.org/abs/${p.id}`,
        description: p.summary ? truncate(collapseWhitespace(p.summary), 400) : null,
        authors: (p.authors || []).slice(0, 6).map((a) => a.name).filter(Boolean).join(', ') || null,
        license: null,
        maturity: 'unknown',
        metrics: { upvotes: p.upvotes ?? 0, hf_url: `https://huggingface.co/papers/${p.id}` },
        tags: [],
        category: 'research',
        published_at: parseDate(p.publishedAt),
        score: Math.log10(1 + (p.upvotes ?? 0)) * 10 + 2,
      })),
  };
}

async function arxiv(source) {
  const query = 'cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG+OR+cat:cs.CV+OR+cat:cs.RO';
  const url = `${source.feed_url}?search_query=${query}&sortBy=submittedDate&sortOrder=descending&max_results=40`;
  const res = await politeFetch(url, { checkRobots: false, timeoutMs: 25000 });
  const parsed = parseFeed(res.body);
  return {
    status: res.status,
    durationMs: res.durationMs,
    discoveries: parsed.items.map((e) => {
      const id = String(e.guid || e.url).replace(/^https?:\/\/arxiv\.org\/abs\//, '').replace(/v\d+$/, '');
      return {
        kind: 'paper',
        external_id: id,
        title: collapseWhitespace(e.title),
        url: `https://arxiv.org/abs/${id}`,
        description: truncate(e.summary, 400),
        authors: e.author,
        license: null,
        maturity: 'unknown',
        metrics: { arxiv_categories: e.categories.slice(0, 4) },
        tags: e.categories.slice(0, 4),
        category: 'research',
        published_at: e.publishedAt,
        score: 1,
      };
    }),
  };
}

function meta(res) {
  return { status: res.status, durationMs: res.durationMs, etag: res.etag, lastModified: res.lastModified, notModified: res.notModified };
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}
