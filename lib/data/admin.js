import { getSql } from '../db/index.js';
import { HOT_RANK_SQL } from '../ingestion/score.js';

/** Staff-only reads (callers must have checked the role). */

export async function dashboardStats() {
  const sql = getSql();
  const [[stories], [sources], [opps], [reports], jobs, [ai]] = await Promise.all([
    sql`select count(*) filter (where first_published_at > now() - interval '24 hours')::int as last24,
               count(*) filter (where status = 'draft')::int as drafts,
               count(*) filter (where status = 'published')::int as published,
               count(*) filter (where summary_method = 'ai')::int as ai_summaries
        from stories`,
    sql`select count(*) filter (where is_active)::int as active, count(*)::int as total,
               count(*) filter (where is_active and consecutive_failures > 0)::int as failing,
               max(last_success_at) as last_success
        from sources`,
    sql`select count(*) filter (where editorial_status = 'published')::int as published,
               count(*) filter (where editorial_status = 'draft')::int as drafts,
               count(*) filter (where needs_review)::int as needs_review,
               count(*) filter (where verification_stale and editorial_status = 'published')::int as stale,
               (select count(*)::int from opportunity_candidates where status = 'new') as candidates
        from opportunity_view`,
    sql`select count(*) filter (where status = 'new')::int as open from corrections_reports`,
    sql`select distinct on (job) job, status, started_at, finished_at, error from job_runs order by job, started_at desc`,
    sql`select count(*)::int as pending from stories where status = 'published' and needs_enrichment and first_published_at > now() - interval '48 hours'`,
  ]);
  return { stories, sources, opps, reports, jobs, ai };
}

export async function sourceHealth() {
  const sql = getSql();
  return sql`
    select s.id, s.slug, s.name, s.publisher, s.kind, s.tier, s.default_category, s.region, s.region_scope, s.is_active,
           s.fetch_interval_minutes, s.last_fetched_at, s.last_success_at, s.last_error, s.consecutive_failures,
           s.next_fetch_at, s.notes, s.feed_url,
           (select count(*)::int from raw_items r where r.source_id = s.id and r.fetched_at > now() - interval '24 hours') as items_24h,
           (select round(avg(h.duration_ms))::int from source_health_checks h where h.source_id = s.id and h.checked_at > now() - interval '24 hours') as avg_ms
    from sources s order by s.is_active desc, s.consecutive_failures desc, s.publisher, s.name`;
}

export async function editorialQueue({ view = 'review', limit = 60 } = {}) {
  const sql = getSql();
  if (view === 'drafts') {
    return sql`select s.id, s.slug, s.headline, s.category, s.status, s.best_tier, s.publisher_count, s.verification_status, s.first_published_at, s.signals
      from stories s where s.status = 'draft' order by s.first_published_at desc limit ${limit}`;
  }
  if (view === 'hidden') {
    return sql`select s.id, s.slug, s.headline, s.category, s.status, s.best_tier, s.publisher_count, s.verification_status, s.first_published_at, s.signals
      from stories s where s.status in ('hidden', 'retracted') order by s.updated_at desc limit ${limit}`;
  }
  // Review: the highest-ranked published stories that are single-source or flagged sensitive.
  return sql`
    select s.id, s.slug, s.headline, s.category, s.status, s.best_tier, s.publisher_count, s.verification_status, s.first_published_at, s.signals
    from stories s
    where s.status = 'published' and s.last_source_at > now() - interval '48 hours'
      and (s.verification_status in ('single_source', 'unverified') or s.signals && array['rumour', 'transfer_rumour', 'breaking']::text[])
    order by ${sql.unsafe(HOT_RANK_SQL)} desc limit ${limit}`;
}

export async function getStoryForEdit(id) {
  const sql = getSql();
  const [s] = await sql`select * from stories where id = ${id}`;
  if (!s) return null;
  const sources = await sql`select url, title, publisher, tier, published_at from story_sources where story_id = ${id} order by tier, published_at`;
  return { ...s, sources };
}

export async function adminOpportunities() {
  const sql = getSql();
  const [items, candidates] = await Promise.all([
    sql`select v.id, v.slug, v.name, v.organisation, v.type, v.status, v.manual_status, v.editorial_status, v.needs_review, v.review_reason,
               v.last_verified_at, v.verification_stale, v.next_deadline_at, v.confidence, v.page_checked_at, v.page_check_error
        from opportunity_view v order by v.needs_review desc, v.editorial_status, v.name`,
    sql`select id, title, url, publisher, signals, extracted, created_at from opportunity_candidates where status = 'new' order by created_at desc limit 50`,
  ]);
  return { items, candidates };
}

export async function getOpportunityForEdit(id) {
  const sql = getSql();
  const [o] = await sql`select * from opportunity_view where id = ${id}`;
  if (!o) return null;
  const [deadlines, history, snapshots] = await Promise.all([
    sql`select label, due_at, timezone from opportunity_deadlines where opportunity_id = ${id} order by due_at`,
    sql`select from_status, to_status, reason, source_url, changed_at from opportunity_status_history where opportunity_id = ${id} order by changed_at desc limit 20`,
    sql`select fetched_at, http_status, hash, signals from opportunity_page_snapshots where opportunity_id = ${id} order by fetched_at desc limit 5`,
  ]);
  return { ...o, deadlines, history, snapshots };
}

export async function jobOverview() {
  const sql = getSql();
  return sql`select id, job, status, trigger, started_at, finished_at, stats, error from job_runs order by started_at desc limit 80`;
}

export async function listUsers({ q = null, limit = 100 } = {}) {
  const sql = getSql();
  return sql`
    select p.id, p.email, p.display_name, p.role, p.created_at, p.onboarded,
      (select count(*)::int from bookmarks b where b.user_id = p.id) as bookmarks
    from profiles p
    ${q ? sql`where p.email ilike ${'%' + q.replace(/[%_\\]/g, '') + '%'} or p.display_name ilike ${'%' + q.replace(/[%_\\]/g, '') + '%'}` : sql``}
    order by p.created_at desc limit ${limit}`;
}

export async function listReports({ status = 'new' } = {}) {
  const sql = getSql();
  return sql`select * from corrections_reports ${status === 'all' ? sql`` : sql`where status = ${status}`} order by created_at desc limit 100`;
}

export async function auditLog({ limit = 150 } = {}) {
  const sql = getSql();
  return sql`select a.*, p.email as actor_email from audit_logs a left join profiles p on p.id = a.actor_id order by a.created_at desc limit ${limit}`;
}
