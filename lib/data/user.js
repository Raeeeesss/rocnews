import { withUser } from '../db/index.js';

/** User-scoped reads run as the user (RLS enforced). */

export async function getPreferences(userId) {
  return withUser(userId, async (tx) => {
    const [p] = await tx`select * from user_preferences where user_id = ${userId}`;
    return p || null;
  });
}

export async function getProfile(userId) {
  return withUser(userId, async (tx) => {
    const [p] = await tx`select id, email, display_name, role, country, region, language, career, industry, startup_stage, onboarded, created_at from profiles where id = ${userId}`;
    return p || null;
  });
}

/** Which of the given items the user has bookmarked / follows / tracks (for button state). */
export async function userItemState(userId, { storyIds = [], opportunityIds = [], discoveryIds = [], entityIds = [] } = {}) {
  if (!userId) return { bookmarks: new Set(), follows: new Set(), tracking: new Map() };
  return withUser(userId, async (tx) => {
    const ids = [...storyIds, ...opportunityIds, ...discoveryIds];
    const [bm, fo, tr] = await Promise.all([
      ids.length ? tx`select item_type, item_id from bookmarks where user_id = ${userId} and item_id = any(${ids}::uuid[])` : [],
      entityIds.length ? tx`select entity_id from follows where user_id = ${userId} and entity_id = any(${entityIds}::uuid[])` : [],
      opportunityIds.length ? tx`select opportunity_id, stage from opportunity_tracking where user_id = ${userId} and opportunity_id = any(${opportunityIds}::uuid[])` : [],
    ]);
    return {
      bookmarks: new Set(bm.map((b) => `${b.item_type}:${b.item_id}`)),
      follows: new Set(fo.map((f) => f.entity_id)),
      tracking: new Map(tr.map((t) => [t.opportunity_id, t.stage])),
    };
  });
}

export async function listBookmarks(userId) {
  return withUser(userId, (tx) => tx`
    select b.item_type, b.item_id, b.note, b.created_at,
      coalesce(s.headline, o.name, d.title) as title,
      coalesce(s.slug, o.slug) as slug,
      d.url as external_url,
      coalesce(s.category, o.type, d.kind) as subtype,
      o.status as opp_status, o.next_deadline_at,
      s.first_published_at, s.verification_status, s.id as story_id, s.category as story_category, s.image_url, s.image_credit, s.image_kind
    from bookmarks b
    left join stories s on b.item_type = 'story' and s.id = b.item_id and s.status = 'published'
    left join opportunity_view o on b.item_type = 'opportunity' and o.id = b.item_id and o.editorial_status = 'published'
    left join discoveries d on b.item_type = 'discovery' and d.id = b.item_id and d.status = 'published'
    where b.user_id = ${userId}
    order by b.created_at desc limit 500`);
}

export async function listCollections(userId) {
  return withUser(userId, (tx) => tx`
    select c.id, c.name, c.description, c.created_at,
      (select count(*)::int from collection_items ci where ci.collection_id = c.id) as items
    from collections c where c.user_id = ${userId} order by c.created_at desc`);
}

export async function getCollection(userId, collectionId) {
  return withUser(userId, async (tx) => {
    const [c] = await tx`select id, name, description, created_at from collections where id = ${collectionId}`;
    if (!c) return null;
    const items = await tx`
      select ci.item_type, ci.item_id, ci.added_at,
        coalesce(s.headline, o.name, d.title) as title, coalesce(s.slug, o.slug) as slug, d.url as external_url,
        o.status as opp_status
      from collection_items ci
      left join stories s on ci.item_type = 'story' and s.id = ci.item_id
      left join opportunity_view o on ci.item_type = 'opportunity' and o.id = ci.item_id
      left join discoveries d on ci.item_type = 'discovery' and d.id = ci.item_id
      where ci.collection_id = ${collectionId} order by ci.added_at desc`;
    return { ...c, items };
  });
}

export async function listTracking(userId) {
  return withUser(userId, (tx) => tx`
    select t.stage, t.notes, t.updated_at, t.reminder_days,
      o.id, o.slug, o.name, o.organisation, o.status, o.next_deadline_at, o.next_deadline_label, o.official_url, o.application_url
    from opportunity_tracking t join opportunity_view o on o.id = t.opportunity_id
    where t.user_id = ${userId}
    order by case t.stage when 'preparing' then 0 when 'interested' then 1 when 'applied' then 2 else 3 end, o.next_deadline_at asc nulls last`);
}

export async function listFollows(userId) {
  return withUser(userId, (tx) => tx`
    select e.id, e.slug, e.name, e.kind, f.created_at from follows f join entities e on e.id = f.entity_id
    where f.user_id = ${userId} order by e.name`);
}

export async function listNotifications(userId, { limit = 100 } = {}) {
  return withUser(userId, (tx) => tx`
    select id, kind, title, body, url, read_at, created_at from notifications
    where user_id = ${userId} order by created_at desc limit ${limit}`);
}

export async function unreadNotificationCount(userId) {
  return withUser(userId, async (tx) => {
    const [{ n }] = await tx`select count(*)::int as n from notifications where user_id = ${userId} and read_at is null`;
    return n;
  });
}
