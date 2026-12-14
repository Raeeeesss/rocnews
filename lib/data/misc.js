import { getSql } from '../db/index.js';
import { HOT_RANK_SQL } from '../ingestion/score.js';
import { shared } from './cache.js';

// ── Discoveries (repos, models, papers, products) ─────────────────────────
async function listDiscoveriesNow({ kinds = null, limit = 24, days = 14 } = {}) {
  const sql = getSql();
  return sql`
    select d.id, d.kind, d.title, d.url, d.description, d.authors, d.license, d.maturity, d.metrics, d.tags,
           d.published_at, d.first_seen_at, d.score, src.name as source_name, src.attribution
    from discoveries d left join sources src on src.id = d.source_id
    where d.status = 'published' and d.last_seen_at > now() - make_interval(days => ${days})
      ${kinds ? sql`and d.kind = any(${kinds})` : sql``}
    order by d.score desc, d.first_seen_at desc
    limit ${limit}`;
}

// ── Entities (topics & companies) ─────────────────────────────────────────
export async function listEntities({ kinds = null } = {}) {
  const sql = getSql();
  return sql`
    select e.id, e.slug, e.name, e.kind, e.description, e.is_featured,
      (select count(*)::int from story_entities se join stories s on s.id = se.story_id
        where se.entity_id = e.id and s.status = 'published' and s.last_source_at > now() - interval '14 days') as recent
    from entities e
    ${kinds ? sql`where e.kind = any(${kinds})` : sql``}
    order by recent desc, e.name asc`;
}

export async function getEntity(slug) {
  const sql = getSql();
  const [e] = await sql`select id, slug, name, kind, description, homepage_url, aliases from entities where slug = ${slug}`;
  return e || null;
}

// ── Daily brief ────────────────────────────────────────────────────────────
export async function latestBrief(edition = 'global', date = null) {
  const sql = getSql();
  const [b] = date
    ? await sql`select * from daily_briefs where edition = ${edition} and brief_date = ${date}`
    : await sql`select * from daily_briefs where edition = ${edition} order by brief_date desc limit 1`;
  return b || null;
}

export async function briefArchive(limit = 14) {
  const sql = getSql();
  return sql`select brief_date, generated_at, cardinality(story_ids) as stories from daily_briefs where edition = 'global' order by brief_date desc limit ${limit}`;
}

// ── Search ─────────────────────────────────────────────────────────────────
export async function search(q, { limit = 20 } = {}) {
  const sql = getSql();
  const query = String(q || '').trim().slice(0, 200);
  if (query.length < 2) return { stories: [], opportunities: [], discoveries: [], entities: [] };
  const tsq = sql`websearch_to_tsquery('english', ${query})`;
  const [stories, opportunities, discoveries, entities] = await Promise.all([
    sql`
      select s.id, s.slug, s.headline, s.dek, s.category, s.regions, s.first_published_at, s.last_source_at, s.publisher_count,
             s.verification_status, s.signals, (s.is_breaking and s.last_source_at > now() - interval '12 hours') as is_breaking, s.summary_method,
             s.image_url, s.image_credit, s.image_kind,
             ts_rank_cd(s.search_tsv, ${tsq}) * (0.4 + 0.6 * power(0.5, extract(epoch from now() - s.last_source_at) / 86400.0 / 7)) as rank
      from stories s
      where s.status = 'published' and s.search_tsv @@ ${tsq}
      order by rank desc limit ${limit}`,
    sql`
      select v.id, v.slug, v.name, v.organisation, v.type, v.status, v.next_deadline_at, v.india_eligible, v.summary
      from opportunity_view v
      where v.editorial_status = 'published' and v.search_tsv @@ ${tsq}
      order by ts_rank_cd(v.search_tsv, ${tsq}) desc limit 10`,
    sql`
      select d.id, d.kind, d.title, d.url, d.description, d.license, d.metrics, d.first_seen_at
      from discoveries d where d.status = 'published' and d.search_tsv @@ ${tsq}
      order by ts_rank_cd(d.search_tsv, ${tsq}) desc limit 10`,
    sql`
      select e.id, e.slug, e.name, e.kind from entities e
      where e.name ilike ${'%' + query.replace(/[%_\\]/g, '') + '%'} or ${query.toLowerCase()} = any(select lower(t) from unnest(e.match_terms) t)
      order by extensions.similarity(e.name, ${query}) desc limit 6`,
  ]);
  return { stories, opportunities, discoveries, entities };
}

// ── Public stats ───────────────────────────────────────────────────────────
export async function sourceDirectory() {
  const sql = getSql();
  return sql`
    select slug, name, publisher, kind, homepage_url, tier, default_category, region, is_active, attribution, last_success_at
    from sources order by tier, publisher, name`;
}

/** Publishers of the active sources, official newsrooms (tier 1) first: names only, for the front door. */
async function activePublishersNow() {
  const sql = getSql();
  return sql`
    select publisher, min(tier)::int as tier
    from sources where is_active and kind <> 'youtube'
    group by publisher order by min(tier), publisher`;
}

async function trendingEntitiesNow(limit = 12) {
  const sql = getSql();
  return sql`
    select e.slug, e.name, e.kind, count(*)::int as n, sum(${sql.unsafe(HOT_RANK_SQL)}) as heat
    from story_entities se join stories s on s.id = se.story_id join entities e on e.id = se.entity_id
    where s.status = 'published' and s.last_source_at > now() - interval '48 hours'
    group by e.id order by heat desc limit ${limit}`;
}

// Shared between readers (./cache.js): the same for everyone, a few seconds old at most.
export const listDiscoveries = shared(listDiscoveriesNow, 'listDiscoveries');
export const activePublishers = shared(activePublishersNow, 'activePublishers');
export const trendingEntities = shared(trendingEntitiesNow, 'trendingEntities');
