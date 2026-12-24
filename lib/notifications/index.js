import { freeDaysSql } from '../billing/access.js';
import { getSql } from '../db/index.js';
import { paywallEnabled } from '../env.js';
import { greetingHours, greetingUrl, specialDay } from '../special-days.js';

/**
 * In-app notifications. Every notification has a dedupe key, so jobs can run
 * repeatedly (idempotency) without spamming users. Users' per-kind
 * preferences (user_preferences.notify) are honoured at creation time.
 */

/** Insert one notification for one user if they allow this kind. */
export async function notifyUser(sql, { userId, kind, title, body = null, url = null, dedupeKey }) {
  const rows = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select ${userId}, ${kind}, ${title}, ${body}, ${url}, ${dedupeKey}
    where coalesce((select (notify ->> ${kind})::boolean from user_preferences where user_id = ${userId}), true)
    on conflict (user_id, dedupe_key) do nothing
    returning id`;
  return rows.length;
}

/** Fan out to every user who tracks or bookmarked an opportunity. */
export async function notifyOpportunityFollowers(sql, { opportunityId, kind, title, body, url, dedupeKey }) {
  const rows = await sql`
    with audience as (
      select user_id from opportunity_tracking where opportunity_id = ${opportunityId} and stage not in ('withdrawn', 'rejected')
      union
      select user_id from bookmarks where item_type = 'opportunity' and item_id = ${opportunityId}
    )
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select a.user_id, ${kind}, ${title}, ${body}, ${url}, ${dedupeKey}
    from audience a
    left join user_preferences p on p.user_id = a.user_id
    where coalesce((p.notify ->> ${kind})::boolean, true)
    on conflict (user_id, dedupe_key) do nothing
    returning id`;
  return rows.length;
}

/** Readers who should get story alerts: everyone while the paywall is off, else staff and subscribers. */
function audience(sql) {
  return paywallEnabled()
    ? sql`select pr.id as user_id from profiles pr left join subscriptions sb on sb.user_id = pr.id
          where pr.role in ('editor', 'admin') or public.subscription_grants_access(sb.status, sb.current_period_end) or ${freeDaysSql(sql)}`
    : sql`select id as user_id from profiles`;
}

/** Story categories a reader wants alerts for (alert categories, else interests); empty = all. */
const categoryMatch = (sql) => sql`(
  coalesce(cardinality(p.alert_categories), 0) + coalesce(cardinality(p.interests), 0) = 0
  or s.category = any(coalesce(nullif(p.alert_categories, '{}'), p.interests)))`;

const ACTION_LABEL = `case
  when 'credits' = any(s.signals) then 'Free credits'
  when 'free' = any(s.signals) then 'Free'
  when 'early_access' = any(s.signals) then 'Early access'
  when 'beta' = any(s.signals) then 'Beta'
  when 'opportunity' = any(s.signals) then 'Applications open'
  when 'deadline' = any(s.signals) then 'Deadline'
  else 'Act now' end`;

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** Whole-word pattern; word boundaries only on edges that are letters or digits ("C++" matches "C++26"). */
function keywordPattern(keyword) {
  const k = keyword.trim();
  const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const start = WORD_CHAR.test(k[0]) ? '(?<![\\p{L}\\p{N}])' : '';
  const end = WORD_CHAR.test(k.at(-1)) ? '(?![\\p{L}\\p{N}])' : '';
  return new RegExp(`${start}${escaped}${end}`, 'iu');
}

/** First of a reader's alert keywords found in the text as a whole word or phrase, or null. */
export function matchKeyword(keywords, text) {
  if (!text) return null;
  for (const k of keywords || []) {
    if (k && k.trim().length >= 2 && keywordPattern(k).test(text)) return k;
  }
  return null;
}

/**
 * How far back the alert checks look: since this job last ran, plus five minutes,
 * at least 10 and at most 90. It runs every minute, so it rereads only the newest
 * stories; after a pause it still covers the gap (up to 90 minutes).
 */
async function lookBackMinutes(sql) {
  const [last] = await sql`
    select started_at from job_runs where job = 'notifications' and status = 'succeeded'
    order by started_at desc limit 1`;
  if (!last) return 90;
  const minutes = Math.ceil((Date.now() - new Date(last.started_at).getTime()) / 60_000) + 5;
  return Math.min(90, Math.max(10, minutes));
}

/**
 * Story-driven notifications for recently published stories. One per story
 * per reader (shared dedupe key), in order of how explicit the reader's ask was:
 *  - alert keywords, then act-now stories (credits, early access, betas…),
 *    then followed entities, then product launches;
 *  - breaking news separately.
 * Every story alert stays inside the reader's topics (alert categories, else
 * interests): the owner's rule, 2026-12-17. Only alert keywords, words the
 * reader typed, match stories in any topic.
 */
export async function runStoryNotifications({ windowMinutes } = {}) {
  const sql = getSql();
  const minutes = windowMinutes ?? (await lookBackMinutes(sql));
  const window = sql`now() - make_interval(mins => ${minutes})`;

  let keyword = 0;
  const kwReaders = await sql`
    select p.user_id, p.alert_keywords from user_preferences p
    where cardinality(p.alert_keywords) > 0 and coalesce((p.notify ->> 'keyword')::boolean, true)
      and p.user_id in (${audience(sql)})`;
  if (kwReaders.length) {
    const recent = await sql`select id, slug, headline, dek from stories where status = 'published' and created_at > ${window}`;
    const rows = [];
    for (const r of kwReaders) {
      for (const st of recent) {
        const k = matchKeyword(r.alert_keywords, `${st.headline} ${st.dek || ''}`);
        if (k) rows.push({ user_id: r.user_id, kind: 'keyword', title: st.headline, body: `Matches “${k}”`, url: `/story/${st.slug}`, dedupe_key: `story:${st.id}` });
      }
    }
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      keyword += (await sql`
        insert into notifications ${sql(chunk, 'user_id', 'kind', 'title', 'body', 'url', 'dedupe_key')}
        on conflict (user_id, dedupe_key) do nothing returning id`).length;
    }
  }

  const actionable = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select a.user_id, 'actionable', s.headline, ${sql.unsafe(ACTION_LABEL)}, '/story/' || s.slug, 'story:' || s.id
    from stories s
    cross join (${audience(sql)}) a
    left join user_preferences p on p.user_id = a.user_id
    where s.status = 'published' and 'actionable' = any(s.signals) and s.created_at > ${window}
      and coalesce((p.notify ->> 'actionable')::boolean, true)
      and ${categoryMatch(sql)}
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  const followed = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select distinct on (f.user_id, s.id)
      f.user_id, 'followed_entity', s.headline, 'New story about ' || e.name, '/story/' || s.slug, 'story:' || s.id
    from stories s
    join story_entities se on se.story_id = s.id
    join follows f on f.entity_id = se.entity_id
    join entities e on e.id = se.entity_id
    left join user_preferences p on p.user_id = f.user_id
    where s.status = 'published'
      and s.created_at > ${window}
      and coalesce((p.notify ->> 'followed_entity')::boolean, true)
      and ${categoryMatch(sql)}
      and f.user_id in (${audience(sql)})
    order by f.user_id, s.id, se.salience desc
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  const launches = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select a.user_id, 'product_launch', s.headline, 'Launch', '/story/' || s.slug, 'story:' || s.id
    from stories s
    cross join (${audience(sql)}) a
    left join user_preferences p on p.user_id = a.user_id
    where s.status = 'published' and 'launch' = any(s.signals) and s.created_at > ${window}
      and coalesce((p.notify ->> 'product_launch')::boolean, true)
      and ${categoryMatch(sql)}
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  const breaking = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select a.user_id, 'breaking', s.headline,
      'Breaking: covered by ' || s.publisher_count || ' publishers', '/story/' || s.slug, 'breaking:' || s.id
    from stories s
    cross join (${audience(sql)}) a
    left join user_preferences p on p.user_id = a.user_id
    where s.status = 'published' and s.is_breaking
      and s.updated_at > ${window}
      and coalesce((p.notify ->> 'breaking')::boolean, true)
      and coalesce(p.notification_frequency, 'realtime') <> 'off'
      and ${categoryMatch(sql)}
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  return { keyword, actionable: actionable.length, followed_entity: followed.length, product_launch: launches.length, breaking: breaking.length };
}

/**
 * One greeting on a special day (lib/special-days.js) for every reader who gets
 * alerts, once a year per day; the push job sends it on. Between 9:00 and 21:00 IST.
 */
export async function runSpecialDayGreeting({ now = new Date() } = {}) {
  const day = specialDay(now);
  if (!day || !greetingHours(now)) return 0;
  const sql = getSql();
  const rows = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select a.user_id, 'system', ${`${day.emoji} ${day.wish}`}, ${day.body}, ${greetingUrl(day.id)}, ${`day:${day.id}:${day.year}`}
    from (${audience(sql)}) a
    left join user_preferences p on p.user_id = a.user_id
    where coalesce((p.notify ->> 'system')::boolean, true)
      and not exists (select 1 from notifications n where n.user_id = a.user_id and n.dedupe_key = ${`day:${day.id}:${day.year}`})
    on conflict (user_id, dedupe_key) do nothing
    returning id`;
  return rows.length;
}

export async function unreadCount(tx, userId) {
  const [r] = await tx`select count(*)::int as n from notifications where user_id = ${userId} and read_at is null`;
  return r?.n ?? 0;
}
