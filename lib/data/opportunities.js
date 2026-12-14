import { getSql } from '../db/index.js';
import { shared } from './cache.js';

/**
 * Opportunity queries read opportunity_view, whose `status` is computed at
 * read time from manual status + dates — an expired programme can never be
 * shown as open just because nobody updated it.
 */

const listColumns = (sql) => sql`
  v.id, v.slug, v.name, v.organisation, v.type, v.summary, v.benefit_value_text, v.benefit_value_usd,
  v.status, v.manual_status, v.next_deadline_at, v.next_deadline_label, v.last_deadline_at, v.opens_at, v.is_rolling,
  v.india_eligible, v.kerala_specific, v.geographic_eligibility, v.last_verified_at, v.verification_stale,
  v.confidence, v.official_url, v.application_url, v.tags, v.is_sponsored, v.updated_at`;

const STATUS_ORDER = (sql) => sql`case v.status when 'DEADLINE SOON' then 0 when 'OPEN' then 1 when 'LIMITED' then 2
  when 'UPCOMING' then 3 when 'UNKNOWN' then 4 when 'PAUSED' then 5 when 'FULL' then 6 else 7 end`;

async function listOpportunitiesNow({ status = null, type = null, india = false, kerala = false, q = null, sort = 'relevance', includeClosed = true, limit = 60 } = {}) {
  const sql = getSql();
  const statuses = status === 'open' ? ['OPEN', 'DEADLINE SOON', 'LIMITED'] : status ? [status] : null;
  return sql`
    select ${listColumns(sql)}
    from opportunity_view v
    where v.editorial_status = 'published'
      ${statuses ? sql`and v.status = any(${statuses})` : sql``}
      ${!includeClosed && !statuses ? sql`and v.status <> 'CLOSED'` : sql``}
      ${type ? sql`and v.type = ${type}` : sql``}
      ${india ? sql`and v.india_eligible in ('yes', 'partial')` : sql``}
      ${kerala ? sql`and v.kerala_specific` : sql``}
      ${q ? sql`and v.search_tsv @@ websearch_to_tsquery('english', ${q})` : sql``}
    order by ${
      sort === 'deadline'
        ? sql`v.next_deadline_at asc nulls last, ${STATUS_ORDER(sql)}`
        : sort === 'value'
          ? sql`v.benefit_value_usd desc nulls last, ${STATUS_ORDER(sql)}`
          : sort === 'verified'
            ? sql`v.last_verified_at desc nulls last`
            : sql`${STATUS_ORDER(sql)}, v.next_deadline_at asc nulls last, v.updated_at desc`
    }
    limit ${limit}`;
}

async function opportunityStatusCountsNow() {
  const sql = getSql();
  return sql`select v.status, count(*)::int as n from opportunity_view v where v.editorial_status = 'published' group by 1`;
}

export async function getOpportunityBySlug(slug, { includeDraft = false } = {}) {
  const sql = getSql();
  const [o] = await sql`
    select v.* from opportunity_view v
    where v.slug = ${slug} and (v.editorial_status = 'published' ${includeDraft ? sql`or true` : sql``})`;
  if (!o) return null;
  const [deadlines, history, versions, news] = await Promise.all([
    sql`select label, due_at, timezone, notes from opportunity_deadlines where opportunity_id = ${o.id} order by due_at`,
    sql`select from_status, to_status, reason, source_url, changed_at from opportunity_status_history where opportunity_id = ${o.id} order by changed_at desc limit 20`,
    sql`select version, change_summary, created_at from opportunity_versions where opportunity_id = ${o.id} order by version desc limit 10`,
    sql`
      select s.slug, s.headline, s.first_published_at
      from stories s
      where s.status = 'published' and s.search_tsv @@ websearch_to_tsquery('english', ${`"${o.organisation.replace(/"/g, '')}"`})
        and s.first_published_at > now() - interval '90 days'
      order by s.first_published_at desc limit 5`,
  ]);
  return { ...o, deadlines, history, versions, news };
}

async function upcomingDeadlinesNow({ days = 60, limit = 8 } = {}) {
  const sql = getSql();
  return sql`
    select ${listColumns(sql)} from opportunity_view v
    where v.editorial_status = 'published' and v.next_deadline_at between now() and now() + make_interval(days => ${days})
      and v.status not in ('CLOSED', 'PAUSED', 'FULL')
    order by v.next_deadline_at asc limit ${limit}`;
}

export async function recentStatusChanges({ days = 30, limit = 8 } = {}) {
  const sql = getSql();
  return sql`
    select h.from_status, h.to_status, h.reason, h.changed_at, o.slug, o.name, o.organisation
    from opportunity_status_history h join opportunities o on o.id = h.opportunity_id
    where o.editorial_status = 'published' and h.from_status is not null and h.changed_at > now() - make_interval(days => ${days})
    order by h.changed_at desc limit ${limit}`;
}

/** Opportunities matching a user's preferences (types, India eligibility). */
export async function opportunitiesForUser(prefs, { limit = 6 } = {}) {
  const sql = getSql();
  const types = prefs?.opportunity_types?.length ? prefs.opportunity_types : null;
  return sql`
    select ${listColumns(sql)} from opportunity_view v
    where v.editorial_status = 'published' and v.status in ('OPEN', 'DEADLINE SOON', 'LIMITED', 'UPCOMING')
      ${types ? sql`and v.type = any(${types})` : sql``}
      ${prefs?.india_eligible_only ? sql`and v.india_eligible in ('yes', 'partial')` : sql``}
    order by ${STATUS_ORDER(sql)}, v.next_deadline_at asc nulls last
    limit ${limit}`;
}

// Shared between readers (./cache.js): the same for everyone, a few seconds old at most.
export const listOpportunities = shared(listOpportunitiesNow, 'listOpportunities');
export const opportunityStatusCounts = shared(opportunityStatusCountsNow, 'opportunityStatusCounts');
export const upcomingDeadlines = shared(upcomingDeadlinesNow, 'upcomingDeadlines');
