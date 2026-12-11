import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { politeFetch } from '../ingestion/fetcher.js';
import { stripHtml } from '../text.js';
import { sha256 } from '../url.js';
import { notifyOpportunityFollowers } from '../notifications/index.js';

/**
 * Lifecycle job: compares each published opportunity's computed status with
 * the last one we recorded. Transitions (deadline passed, opened, closing
 * soon…) are written to status history and pushed to followers.
 */
export async function runOpportunityStatus() {
  const sql = getSql();
  const rows = await sql`
    select id, slug, name, status, last_effective_status, next_deadline_at
    from opportunity_view where editorial_status = 'published'`;
  let changed = 0;
  let notified = 0;
  for (const o of rows) {
    if (o.status === o.last_effective_status) continue;
    await sql.begin(async (tx) => {
      await tx`update opportunities set last_effective_status = ${o.status} where id = ${o.id}`;
      if (o.last_effective_status === null) return; // first observation: baseline only
      await tx`
        insert into opportunity_status_history (opportunity_id, from_status, to_status, reason)
        values (${o.id}, ${o.last_effective_status}, ${o.status}, ${transitionReason(o.last_effective_status, o.status)})`;
      changed++;
      const kind = notificationKind(o.last_effective_status, o.status);
      notified += await notifyOpportunityFollowers(tx, {
        opportunityId: o.id,
        kind,
        title: `${o.name}: now ${o.status.toLowerCase()}`,
        body: transitionReason(o.last_effective_status, o.status),
        url: `/opportunities/${o.slug}`,
        dedupeKey: `opp-status:${o.id}:${o.status}:${new Date().toISOString().slice(0, 10)}`,
      });
    });
  }
  return { checked: rows.length, changed, notified };
}

function transitionReason(from, to) {
  if (to === 'CLOSED') return 'The application deadline has passed.';
  if (to === 'DEADLINE SOON') return 'Applications close within 7 days.';
  if (to === 'OPEN' && ['CLOSED', 'PAUSED', 'FULL'].includes(from)) return 'Applications have reopened.';
  if (to === 'OPEN' && from === 'UPCOMING') return 'Applications are now open.';
  return `Status changed from ${from} to ${to}.`;
}

function notificationKind(from, to) {
  if (to === 'OPEN' && ['CLOSED', 'PAUSED', 'FULL'].includes(from)) return 'reopened';
  if ((to === 'OPEN' || to === 'DEADLINE SOON') && from === 'UPCOMING') return 'opportunity_open';
  if (to === 'DEADLINE SOON') return 'deadline';
  return 'status_change';
}

/** Deadline reminders for tracked and bookmarked opportunities. */
export async function runDeadlineReminders() {
  const sql = getSql();
  const rows = await sql`
    with audience as (
      select t.user_id, t.opportunity_id, t.reminder_days as days
      from opportunity_tracking t where t.stage in ('interested', 'preparing')
      union
      select b.user_id, b.item_id as opportunity_id, coalesce(p.deadline_reminder_days, '{7,1}') as days
      from bookmarks b left join user_preferences p on p.user_id = b.user_id
      where b.item_type = 'opportunity'
    )
    select a.user_id, a.days, v.id, v.slug, v.name, v.next_deadline_at, v.next_deadline_label
    from audience a
    join opportunity_view v on v.id = a.opportunity_id
    where v.editorial_status = 'published' and v.next_deadline_at is not null
      and v.next_deadline_at > now() and v.next_deadline_at <= now() + interval '31 days'`;
  let created = 0;
  for (const r of rows) {
    const daysLeft = Math.ceil((new Date(r.next_deadline_at) - Date.now()) / 86400000);
    // The smallest configured threshold that has been reached.
    const threshold = (r.days || []).filter((d) => daysLeft <= d).sort((a, b) => a - b)[0];
    if (threshold === undefined) continue;
    const ins = await sql`
      insert into notifications (user_id, kind, title, body, url, dedupe_key)
      select ${r.user_id}, 'deadline', ${`${r.name}: ${daysLeft <= 1 ? 'closes within a day' : `${daysLeft} days left`}`},
        ${`${r.next_deadline_label || 'Deadline'}: ${new Date(r.next_deadline_at).toUTCString()}`}, ${`/opportunities/${r.slug}`},
        ${`deadline:${r.id}:${new Date(r.next_deadline_at).toISOString().slice(0, 10)}:${threshold}`}
      where coalesce((select (notify ->> 'deadline')::boolean from user_preferences where user_id = ${r.user_id}), true)
      on conflict (user_id, dedupe_key) do nothing returning id`;
    created += ins.length;
  }
  return { candidates: rows.length, created };
}

const LIFECYCLE_PHRASES = {
  closed: /\b(applications? (are|is|have) (now )?closed|no longer accepting|not accepting (new )?applications|applications have closed)\b/i,
  paused: /\b(temporarily paused|applications? (are|is) paused|on hold)\b/i,
  full: /\b(cohort is (now )?full|at capacity|fully subscribed|waitlist)\b/i,
  open: /\b(applications? (are|is) (now )?open|now accepting applications)\b/i,
  extended: /\b(deadline (has been )?extended|extended (the )?deadline)\b/i,
  discontinued: /\b(discontinued|no longer available|has ended)\b/i,
};

export function detectLifecycleSignals(previousText, currentText) {
  const signals = [];
  for (const [name, rx] of Object.entries(LIFECYCLE_PHRASES)) {
    if (rx.test(currentText) && !rx.test(previousText || '')) signals.push(name);
  }
  return signals;
}

/** Normalised page text used for change detection. */
export function pageFingerprintText(html) {
  return stripHtml(html).replace(/\s+/g, ' ').trim().slice(0, 200000);
}

/**
 * Monitors official programme pages. A changed page is flagged for editorial
 * re-verification; followers are notified only when lifecycle language
 * (closed / paused / full / reopened / extended) newly appears.
 */
export async function runOpportunityMonitor({ limit = 25 } = {}) {
  const sql = getSql();
  const rows = await sql`
    select id, slug, name, official_url, page_hash, editorial_status
    from opportunities
    where editorial_status in ('published', 'draft')
      and (page_checked_at is null or page_checked_at < now() - interval '20 hours')
    order by page_checked_at nulls first
    limit ${limit}`;
  const stats = { checked: 0, changed: 0, errors: 0, flagged: 0 };
  for (const o of rows) {
    stats.checked++;
    try {
      const res = await politeFetch(o.official_url, { timeoutMs: 20000, retries: 1 });
      const text = pageFingerprintText(res.body || '');
      const hash = sha256(text);
      const [prev] = await sql`select text_excerpt from opportunity_page_snapshots where opportunity_id = ${o.id} order by fetched_at desc limit 1`;
      const changed = Boolean(o.page_hash) && o.page_hash !== hash;
      const signals = changed ? detectLifecycleSignals(prev?.text_excerpt, text) : [];
      if (!o.page_hash || changed) {
        await sql`insert into opportunity_page_snapshots (opportunity_id, http_status, hash, text_excerpt, signals)
                  values (${o.id}, ${res.status}, ${hash}, ${text.slice(0, 20000)}, ${signals})`;
      }
      await sql`
        update opportunities set page_hash = ${hash}, page_checked_at = now(), page_check_error = null,
          page_changed_at = case when ${changed} then now() else page_changed_at end,
          needs_review = needs_review or ${changed},
          review_reason = case when ${changed} then ${`Official page changed${signals.length ? ` (detected: ${signals.join(', ')})` : ''}; re-verify terms and status.`} else review_reason end
        where id = ${o.id}`;
      if (changed) {
        stats.changed++;
        if (signals.length && o.editorial_status === 'published') {
          stats.flagged++;
          await notifyOpportunityFollowers(sql, {
            opportunityId: o.id,
            kind: 'status_change',
            title: `${o.name}: the official page changed`,
            body: `Detected: ${signals.join(', ')}. RocNews is re-verifying. Check the official page before applying.`,
            url: `/opportunities/${o.slug}`,
            dedupeKey: `opp-page:${o.id}:${hash.slice(0, 16)}`,
          });
        }
      }
    } catch (err) {
      stats.errors++;
      await sql`update opportunities set page_checked_at = now(), page_check_error = ${String(err.message).slice(0, 300)} where id = ${o.id}`;
      log.warn('opportunity.monitor_failed', { slug: o.slug, error: err.message });
    }
  }
  return stats;
}
