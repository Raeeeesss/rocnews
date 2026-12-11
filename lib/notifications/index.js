import { getSql } from '../db/index.js';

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

/**
 * Story-driven notifications for recently published stories:
 *  - followed entities (companies, topics, teams)
 *  - breaking news (users who opted in)
 */
export async function runStoryNotifications({ windowMinutes = 90 } = {}) {
  const sql = getSql();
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
      and s.created_at > now() - make_interval(mins => ${windowMinutes})
      and coalesce((p.notify ->> 'followed_entity')::boolean, true)
    order by f.user_id, s.id, se.salience desc
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  const breaking = await sql`
    insert into notifications (user_id, kind, title, body, url, dedupe_key)
    select p.user_id, 'breaking', s.headline,
      'Breaking: covered by ' || s.publisher_count || ' publishers', '/story/' || s.slug, 'breaking:' || s.id
    from stories s
    cross join user_preferences p
    where s.status = 'published' and s.is_breaking
      and s.updated_at > now() - make_interval(mins => ${windowMinutes})
      and coalesce((p.notify ->> 'breaking')::boolean, true)
      and p.notification_frequency <> 'off'
    on conflict (user_id, dedupe_key) do nothing
    returning id`;

  return { followed_entity: followed.length, breaking: breaking.length };
}

export async function unreadCount(tx, userId) {
  const [r] = await tx`select count(*)::int as n from notifications where user_id = ${userId} and read_at is null`;
  return r?.n ?? 0;
}
