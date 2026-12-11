import { getSql } from '../db/index.js';
import { briefTimezone } from '../env.js';
import { HOT_RANK_SQL } from '../ingestion/score.js';

/**
 * Daily Intelligence Brief. Rules-based assembly from verified RocNews data,
 * regenerated idempotently through the day (upsert per date + edition).
 * Stories that appeared in the previous brief are excluded unless they gained
 * new sources since (a meaningful update).
 */

export function briefDate(now = new Date(), tz = briefTimezone()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

const storyFields = (sql) => sql`
  s.id, s.slug, s.headline, s.dek, s.why_it_matters, s.category, s.regions, s.first_published_at, s.last_source_at,
  s.publisher_count, s.verification_status, s.summary_method,
  (select string_agg(distinct ss.publisher, ', ') from story_sources ss where ss.story_id = s.id) as publishers`;

export async function buildBrief(sql, { edition = 'global', now = new Date() } = {}) {
  const date = briefDate(now);
  const [prev] = await sql`select story_ids, generated_at from daily_briefs where edition = ${edition} and brief_date < ${date} order by brief_date desc limit 1`;
  const exclude = prev?.story_ids || [];
  const prevAt = prev?.generated_at || new Date(0);
  const used = new Set();

  const pick = async (where, limit) => {
    const rows = await sql`
      select ${storyFields(sql)}
      from stories s
      where s.status = 'published' and s.first_published_at > now() - interval '36 hours'
        and (not (s.id = any(${exclude}::uuid[])) or s.last_source_at > ${prevAt})
        and ${where}
      order by ${sql.unsafe(HOT_RANK_SQL)} desc
      limit ${limit + 10}`;
    const out = [];
    for (const r of rows) {
      if (used.has(r.id)) continue;
      used.add(r.id);
      out.push(r);
      if (out.length >= limit) break;
    }
    return out;
  };

  const top = await pick(sql`s.category not in ('sports','football','cricket','motorsport','tennis','more-sports')`, 5);
  const global = await pick(sql`s.category in ('world','policy','health','climate') and 'global' = any(s.regions)`, 5);
  const tech = await pick(sql`s.category in ('technology','ai','security','research')`, 6);
  const business = await pick(sql`s.category in ('business','startups')`, 5);
  const sports = await pick(sql`s.category in ('sports','football','cricket','motorsport','tennis','more-sports')`, 6);
  const india = await pick(sql`s.regions && array['india','kerala']::text[] and s.category not in ('sports','football','cricket','motorsport','tennis','more-sports')`, 6);

  const opportunities = await sql`
    select v.id, v.slug, v.name, v.organisation, v.status, v.benefit_value_text, v.next_deadline_at, v.india_eligible,
           v.last_verified_at, v.updated_at
    from opportunity_view v
    where v.editorial_status = 'published' and v.status in ('OPEN', 'DEADLINE SOON', 'LIMITED', 'UPCOMING')
    order by case v.status when 'DEADLINE SOON' then 0 when 'OPEN' then 1 when 'UPCOMING' then 2 else 3 end,
             v.updated_at desc
    limit 6`;
  const deadlines = await sql`
    select v.id, v.slug, v.name, v.organisation, v.status, v.next_deadline_at, v.next_deadline_label
    from opportunity_view v
    where v.editorial_status = 'published' and v.next_deadline_at is not null
      and v.next_deadline_at > now() and v.next_deadline_at <= now() + interval '60 days'
      and v.status not in ('CLOSED', 'PAUSED', 'FULL')
    order by v.next_deadline_at asc limit 8`;
  const statusChanges = await sql`
    select h.to_status, h.from_status, h.reason, h.changed_at, o.slug, o.name
    from opportunity_status_history h join opportunities o on o.id = h.opportunity_id
    where o.editorial_status = 'published' and h.from_status is not null and h.changed_at > now() - interval '3 days'
    order by h.changed_at desc limit 5`;
  const tools = await sql`
    select id, kind, title, url, description, license, maturity, metrics
    from discoveries where status = 'published' and kind in ('repo', 'model', 'product') and first_seen_at > now() - interval '3 days'
    order by score desc limit 6`;
  const fixtures = await sql`
    select f.home_name, f.away_name, f.starts_at, f.status, c.name as competition
    from fixtures f left join competitions c on c.id = f.competition_id
    where f.starts_at between now() and now() + interval '48 hours' order by f.starts_at limit 6`;
  const watchStories = await pick(sql`s.whats_next is not null and s.whats_next not ilike 'No next steps%'`, 4);

  const sections = {
    whatMatters: top,
    global,
    technology: tech,
    opportunities,
    tools,
    business,
    sports,
    india,
    deadlines,
    watch: { stories: watchStories, fixtures, statusChanges, upcoming: deadlines.slice(0, 3) },
  };
  const storyIds = [...used];
  return { date, edition, sections, storyIds };
}

export async function runDailyBrief({ edition = 'global' } = {}) {
  const sql = getSql();
  const { date, sections, storyIds } = await buildBrief(sql, { edition });
  await sql`
    insert into daily_briefs (brief_date, edition, sections, story_ids, method)
    values (${date}, ${edition}, ${sql.json(sections)}, ${storyIds}, 'rules')
    on conflict (brief_date, edition) do update set sections = excluded.sections, story_ids = excluded.story_ids,
      generated_at = now(), method = excluded.method`;
  return { date, edition, stories: storyIds.length };
}
