import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { truncate } from '../text.js';
import { politeFetch } from './fetcher.js';
import { mapLimit } from './adapters.js';
import { articleImages, imageAvailable, officialLinks, sharePageImages, siteHost, sweepSharedImages } from './images.js';

// The share image sits in <head> and the first photos near the top of the article.
const HEAD_BYTES = 400_000;
// Pages read for one story at most (its reports, and the company's own announcement).
const MAX_PAGES = 4;
// The job stops starting new stories after this long; the rest wait for the next run.
const RUN_BUDGET_MS = 150_000;
// Stories already searched before the search also looked inside articles and at the
// company's own announcement are searched once more (2026-12-13).
const SEARCH_V2_SINCE = '2026-12-13T13:00:00Z';

/**
 * Every story gets a picture of its own news, used on no other story:
 *  1. the company's own picture: its announcement page when it is one of the
 *     story's sources, or the announcement a report links to (a report on Claude
 *     linking to anthropic.com/news/…), credited to the company;
 *  2. the share picture of the story's reports, most authoritative first;
 *  3. a large photo inside one of those articles.
 * A picture already on another story is skipped (see imageAvailable). A story
 * with nothing of its own shows no picture rather than an unrelated one.
 * Pages are read politely (robots.txt honoured, first 400 KB only).
 */

/** The story's companies and their own sites (from the taxonomy and their official sources). */
async function companySites(sql, storyId) {
  const rows = await sql`
    select e.name, e.homepage_url,
      array(select s.homepage_url from sources s
            where s.tier = 1 and s.homepage_url is not null and lower(s.publisher) = lower(e.name)) as more
    from story_entities se join entities e on e.id = se.entity_id
    where se.story_id = ${storyId} and e.kind in ('company', 'organisation', 'product')
    order by se.salience desc nulls last
    limit 5`;
  const sites = [];
  for (const r of rows) {
    for (const url of [r.homepage_url, ...(r.more || [])]) {
      const host = url && siteHost(url);
      if (host && !sites.some((s) => s.host === host)) sites.push({ host, name: r.name });
    }
  }
  return sites;
}

async function readPage(url, stats, storyId, fetchImpl) {
  try {
    const page = await politeFetch(url, {
      timeoutMs: 8000, retries: 0, maxBytes: HEAD_BYTES, truncate: true,
      headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
      ...(fetchImpl ? { fetchImpl } : {}),
    });
    return page.body || '';
  } catch (err) {
    stats.failed++;
    log.warn('images.page_failed', { story: storyId, url, error: err.message });
    return null;
  }
}

/** Find a picture for one story. Returns {image, publisher, tier} or null. */
async function findPageImage(sql, storyId, stats, fetchImpl) {
  const sources = await sql`
    select url, publisher, tier from story_sources
    where story_id = ${storyId}
    order by tier asc, published_at asc nulls last
    limit 5`;
  const sites = await companySites(sql, storyId);
  const companyAt = (url) => {
    const host = siteHost(url);
    return host ? sites.find((s) => host === s.host || host.endsWith(`.${s.host}`)) : null;
  };
  const tryImages = async (images, publisher, tier) => {
    for (const image of images) {
      if (await imageAvailable(sql, image, { storyId, publisher })) return { image, publisher, tier };
    }
    return null;
  };

  let pages = 0;
  const later = []; // the reports' own photos, tried after every share picture
  const visited = new Set();
  for (const src of sources) {
    if (pages >= MAX_PAGES) break;
    pages++;
    visited.add(src.url);
    const html = await readPage(src.url, stats, storyId, fetchImpl);
    if (html == null) continue;
    const company = companyAt(src.url);
    // 1. The company's own announcement linked from this report.
    if (!company) {
      for (const link of officialLinks(html, src.url, sites.map((s) => s.host), 1)) {
        if (pages >= MAX_PAGES || visited.has(link)) continue;
        pages++;
        visited.add(link);
        const official = await readPage(link, stats, storyId, fetchImpl);
        const owner = companyAt(link);
        const hit = official && (await tryImages(sharePageImages(official, link), owner?.name || src.publisher, 1));
        if (hit) return hit;
      }
    }
    // 2. The report's own share picture.
    const hit = await tryImages(sharePageImages(html, src.url), company?.name || src.publisher, company ? 1 : src.tier);
    if (hit) return hit;
    later.push({ images: articleImages(html, src.url), publisher: company?.name || src.publisher, tier: company ? 1 : src.tier });
  }
  // 3. A photo inside one of the articles.
  for (const l of later) {
    const hit = await tryImages(l.images, l.publisher, l.tier);
    if (hit) return hit;
  }
  return null;
}

async function lookupOne(sql, storyId, stats, fetchImpl) {
  const picked = await findPageImage(sql, storyId, stats, fetchImpl);
  if (picked) {
    stats.found++;
    await sql`
      update stories set image_url = ${picked.image}, image_credit = ${truncate(picked.publisher, 120)},
        image_kind = 'page', image_tier = ${picked.tier}, image_checked_at = now()
      where id = ${storyId} and image_url is null`;
  } else {
    await sql`update stories set image_checked_at = now() where id = ${storyId}`;
  }
  return picked;
}

export async function runImageLookup({ limit = 30, concurrency = 4, fetchImpl } = {}) {
  const sql = getSql();
  const shared = await sweepSharedImages(sql);
  await sql`
    update stories set image_checked_at = null
    where image_url is null and image_checked_at < ${SEARCH_V2_SINCE}::timestamptz
      and status = 'published' and first_published_at > now() - interval '72 hours'`;
  const stories = await sql`
    select id from stories
    where status = 'published' and image_url is null and image_checked_at is null
      and first_published_at > now() - interval '72 hours'
    order by importance desc, first_published_at desc
    limit ${limit}`;
  const stats = { checked: 0, found: 0, failed: 0, shared };
  const stopAt = Date.now() + RUN_BUDGET_MS;
  await mapLimit(stories, concurrency, async ({ id }) => {
    if (Date.now() > stopAt) return null;
    stats.checked++;
    return lookupOne(sql, id, stats, fetchImpl);
  });
  return stats;
}

/**
 * Look a single story's picture up again now (Admin → Editorial → "Find picture again").
 * A picture an editor set is never replaced: remove it first.
 * @returns {Promise<{found: boolean, image?: string, publisher?: string}>}
 */
export async function relookupStoryImage(storyId, { fetchImpl } = {}) {
  const sql = getSql();
  const [s] = await sql`select image_kind from stories where id = ${storyId}`;
  if (!s || s.image_kind === 'editor') return { found: false };
  await sql`update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null, image_checked_at = null where id = ${storyId}`;
  const picked = await lookupOne(sql, storyId, { checked: 1, found: 0, failed: 0 }, fetchImpl);
  return picked ? { found: true, image: picked.image, publisher: picked.publisher } : { found: false };
}
