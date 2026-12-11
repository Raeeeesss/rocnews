import { politeFetch, fetchJson, FetchError } from './fetcher.js';
import { parseFeed, parseDate } from './feed-parser.js';
import { stripHtml, truncate, collapseWhitespace } from '../text.js';

/**
 * Source adapters. Each returns { items } (news → stories pipeline) and/or
 * { discoveries } (repos, models, papers, products), plus HTTP metadata.
 *
 * Documented public APIs are called without robots.txt checks (their API
 * terms govern access; e.g. api.github.com's robots.txt targets crawlers).
 * Feeds and web pages always honour robots.txt.
 */

const DISCOVERY_FEEDS = new Set(['producthunt']);

export async function runAdapter(source, { since } = {}) {
  switch (source.kind) {
    case 'rss':
    case 'atom':
      return DISCOVERY_FEEDS.has(source.slug) ? productFeed(source) : feed(source);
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
    default:
      throw new FetchError(`No adapter for kind ${source.kind}`);
  }
}

async function feed(source) {
  const res = await politeFetch(source.feed_url, { etag: source.etag, lastModified: source.last_modified });
  if (res.notModified) return { ...meta(res), items: [] };
  const parsed = parseFeed(res.body);
  return { ...meta(res), items: parsed.items };
}

async function productFeed(source) {
  const res = await politeFetch(source.feed_url, { etag: source.etag, lastModified: source.last_modified });
  if (res.notModified) return { ...meta(res), discoveries: [] };
  const parsed = parseFeed(res.body);
  return {
    ...meta(res),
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
    const isShow = /^Show HN:/i.test(it.title || '');
    if (isShow && (it.score || 0) >= 50) {
      discoveries.push({
        kind: 'product',
        external_id: `hn-${it.id}`,
        title: collapseWhitespace(String(it.title).replace(/^Show HN:\s*/i, '')),
        url: it.url || hnUrl,
        description: it.text ? truncate(stripHtml(it.text), 280) : null,
        authors: null,
        license: null,
        maturity: 'unknown',
        metrics: { hn_points: it.score, hn_comments: it.descendants ?? 0, hn_url: hnUrl },
        tags: ['show-hn'],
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
