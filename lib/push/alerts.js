import { getSql } from '../db/index.js';
import { paywallEnabled, pushConfigured } from '../env.js';
import { CATEGORY_LABELS } from '../sections.js';
import { pushToUser } from './webpush.js';

/** Importance (0–100) that counts as "important": roughly the top tenth of stories. */
export const IMPORTANT_MIN = 57;
/** A reader who never chose gets every story (the owner's rule, 2026-12-14). */
export const DEFAULT_ALERT_LEVEL = 'everything';
/** Most notifications one reader gets as separate alerts per run; the rest arrive folded into one. */
export const MAX_SEPARATE = 6;
/** Alerts older than this are not pushed (they stay in Notifications). */
const FRESH_HOURS = 3;

const PRIORITY = { keyword: 0, actionable: 1, breaking: 2, deadline: 3, opportunity_open: 4, reopened: 5, followed_entity: 6, product_launch: 7, status_change: 8, system: 9, story: 10 };
const URGENT = new Set(['keyword', 'actionable', 'breaking', 'deadline', 'opportunity_open', 'reopened']);

const clip = (text, n) => (text && text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text || '');
const localUrl = (url) => (url && url.startsWith('/') && !url.startsWith('//') ? url : '/notifications');

/** Categories that drive story pushes: alert categories, else interests; null means all. */
export function pushCategories(prefs) {
  if (prefs.alert_categories?.length) return prefs.alert_categories;
  if (prefs.interests?.length) return prefs.interests;
  return null;
}

/** Whether a new story earns its own push at this alert level. */
export function storyQualifies(level, story) {
  if (level === 'everything') return true;
  if (level === 'important') return Boolean(story.is_breaking) || Number(story.importance) >= IMPORTANT_MIN || Number(story.publisher_count) >= 3;
  return false;
}

/**
 * Turns a batch of alert items into the notifications to send: each story or
 * alert gets its own notification (items pointing at the same page count once),
 * the most urgent and important first. Past MAX_SEPARATE, the rest are folded
 * into one last "N more new stories" notification, so a busy hour does not
 * bury the phone.
 * @returns {Array<{title:string, body:string, url:string, tag:string, ts:number, urgent:boolean, count:number}>}
 */
export function planPushes(items, now = Date.now()) {
  const seen = new Set();
  const list = [...items]
    .sort((a, b) => (PRIORITY[a.kind] ?? 9) - (PRIORITY[b.kind] ?? 9) || (Number(b.importance) || 0) - (Number(a.importance) || 0))
    .filter((i) => (i.url && seen.has(i.url) ? false : (seen.add(i.url), true)));
  if (!list.length) return [];
  const separate = list.length <= MAX_SEPARATE + 1 ? list : list.slice(0, MAX_SEPARATE);
  const rest = list.slice(separate.length);
  const out = separate.map((i) => {
    const url = localUrl(i.url);
    return { title: clip(i.title, 120), body: clip(i.body, 100), url, tag: `rn:${url}`.slice(0, 200), ts: now, urgent: URGENT.has(i.kind), count: 1 };
  });
  if (rest.length) {
    out.push({
      title: `${rest.length} more new ${rest.length === 1 ? 'story' : 'stories'} on RocNews`,
      body: clip(rest.slice(0, 2).map((i) => i.title).join(' · '), 140),
      url: '/latest',
      tag: 'rn:more',
      ts: now,
      urgent: rest.some((i) => URGENT.has(i.kind)),
      count: rest.length,
    });
  }
  return out;
}

/**
 * Sends push alerts to readers who turned them on, after the notification job:
 *  - every unpushed alert from Notifications (already filtered by the reader's
 *    alert types), for every level except "off";
 *  - plus new stories in the reader's categories: all of them for "everything"
 *    (the default), top stories only for "important".
 * Each story and alert is its own notification (see planPushes).
 */
export async function runPushAlerts({ now = new Date(), maxReaders = 500 } = {}) {
  if (!pushConfigured()) return { skipped: 'VAPID keys not configured' };
  const sql = getSql();
  const fresh = new Date(now.getTime() - FRESH_HOURS * 3600_000);
  const readers = await sql`
    select ps.user_id, coalesce(p.alert_level, ${DEFAULT_ALERT_LEVEL}) as alert_level, p.alert_categories, p.interests,
           st.story_cursor, st.last_push_at, min(ps.created_at) as subscribed_at
    from push_subscriptions ps
    join profiles pr on pr.id = ps.user_id
    left join user_preferences p on p.user_id = ps.user_id
    left join push_state st on st.user_id = ps.user_id
    left join subscriptions sb on sb.user_id = ps.user_id
    where coalesce(p.alert_level, ${DEFAULT_ALERT_LEVEL}) <> 'off'
      ${paywallEnabled() ? sql`and (pr.role in ('editor', 'admin') or public.subscription_grants_access(sb.status, sb.current_period_end))` : sql``}
    group by ps.user_id, p.alert_level, p.alert_categories, p.interests, st.story_cursor, st.last_push_at
    order by st.last_push_at asc nulls first
    limit ${maxReaders}`;

  const stats = { readers: readers.length, pushed: 0, notifications: 0, devices: 0, removed: 0, failed: 0 };
  for (const r of readers) {
    const level = r.alert_level;
    const since = new Date(Math.max(fresh.getTime(), new Date(r.subscribed_at).getTime()));
    const notes = await sql`
      select id, kind, title, body, url from notifications
      where user_id = ${r.user_id} and pushed_at is null and created_at > ${since}
      order by created_at desc limit 30`;

    let stories = [];
    let cursor = r.story_cursor;
    if (level === 'important' || level === 'everything') {
      const floor = new Date(Math.max(fresh.getTime(), new Date(r.subscribed_at).getTime(), r.story_cursor ? new Date(r.story_cursor).getTime() : 0));
      const cats = pushCategories(r);
      const rows = await sql`
        select s.id, s.slug, s.headline, s.category, s.importance, s.is_breaking, s.publisher_count, s.created_at,
               (select ss.publisher from story_sources ss where ss.story_id = s.id order by ss.tier, ss.published_at nulls last limit 1) as publisher
        from stories s
        where s.status = 'published' and s.created_at > ${floor}
          ${cats ? sql`and s.category = any(${cats})` : sql``}
        order by s.created_at asc limit 200`;
      if (rows.length) cursor = rows[rows.length - 1].created_at;
      else if (!cursor) cursor = now;
      stories = rows.filter((s) => storyQualifies(level, s));
    }

    const plan = planPushes([
      ...notes.map((n) => ({ kind: n.kind, title: n.title, body: n.body, url: n.url })),
      ...stories.map((s) => ({
        kind: 'story',
        title: s.headline,
        body: [CATEGORY_LABELS[s.category], s.publisher].filter(Boolean).join(' · '),
        url: `/story/${s.slug}`,
        importance: s.importance,
      })),
    ], now.getTime());

    let pushedAt = null;
    // Least important first, so the most important ends up on top of the phone's list.
    for (const { urgent, ...message } of [...plan].reverse()) {
      const res = await pushToUser(sql, r.user_id, message, { urgency: urgent ? 'high' : 'normal' });
      stats.devices += res.sent;
      stats.removed += res.removed;
      stats.failed += res.failed;
      if (res.sent) {
        stats.notifications += 1;
        pushedAt = now;
      }
      if (!res.sent && !res.failed) break; // no devices left
    }
    if (pushedAt) stats.pushed += 1;
    if (notes.length) await sql`update notifications set pushed_at = now() where id = any(${notes.map((n) => n.id)}::uuid[])`;
    await sql`
      insert into push_state (user_id, story_cursor, last_push_at) values (${r.user_id}, ${cursor}, ${pushedAt})
      on conflict (user_id) do update set story_cursor = excluded.story_cursor,
        last_push_at = coalesce(excluded.last_push_at, push_state.last_push_at)`;
  }
  return stats;
}
