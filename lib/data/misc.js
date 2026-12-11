import { getSql } from '../db/index.js';
import { HOT_RANK_SQL } from '../ingestion/score.js';

// ── Discoveries (repos, models, papers, products) ─────────────────────────
export async function listDiscoveries({ kinds = null, limit = 24, days = 14 } = {}) {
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

// ── Sports ─────────────────────────────────────────────────────────────────
export async function sportsData(sport = null) {
  const sql = getSql();
  const [fixtures, results, competitions, providers] = await Promise.all([
    sql`
      select f.*, c.name as competition from fixtures f left join competitions c on c.id = f.competition_id
      where f.starts_at between now() - interval '3 hours' and now() + interval '7 days' and f.status in ('scheduled', 'live')
        ${sport ? sql`and f.sport = ${sport}` : sql``}
      order by (f.status = 'live') desc, f.starts_at asc limit 30`,
    sql`
      select f.*, c.name as competition from fixtures f left join competitions c on c.id = f.competition_id
      where f.status = 'finished' and f.starts_at > now() - interval '4 days' ${sport ? sql`and f.sport = ${sport}` : sql``}
      order by f.starts_at desc limit 20`,
    sql`select id, name, code, sport, provider from competitions ${sport ? sql`where sport = ${sport}` : sql``} order by name`,
    sql`select provider, max(last_synced_at) as last_synced from fixtures group by provider`,
  ]);
  return { fixtures, results, competitions, providers };
}

export async function standingsFor(competitionId) {
  const sql = getSql();
  return sql`
    select st.*, t.name as team, t.tla from standings st join teams t on t.id = st.team_id
    where st.competition_id = ${competitionId} order by st.position`;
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
             s.verification_status, s.signals, s.is_breaking, s.summary_method,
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

export async function trendingEntities(limit = 12) {
  const sql = getSql();
  return sql`
    select e.slug, e.name, e.kind, count(*)::int as n, sum(${sql.unsafe(HOT_RANK_SQL)}) as heat
    from story_entities se join stories s on s.id = se.story_id join entities e on e.id = se.entity_id
    where s.status = 'published' and s.last_source_at > now() - interval '48 hours'
    group by e.id order by heat desc limit ${limit}`;
}
