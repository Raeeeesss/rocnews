import { getSql } from '../db/index.js';
import { emailEnabled, siteUrl } from '../env.js';
import { log } from '../log.js';

/** Data retention (documented in docs/SECURITY.md → Retention). */
export async function runMaintenance() {
  const sql = getSql();
  const r = {};
  // Sources are fetched every few minutes (Admin shows the last 24 hours), so a week is plenty.
  r.health_checks = (await sql`delete from source_health_checks where checked_at < now() - interval '7 days'`).count;
  r.job_runs = (await sql`delete from job_runs where started_at < now() - interval '60 days'`).count;
  // The every-minute jobs (and runs skipped because one was still going) write a row a minute: a week of them.
  r.frequent_job_runs = (await sql`
    delete from job_runs where started_at < now() - interval '7 days'
      and (job in ('ingest', 'notifications', 'push') or status = 'skipped')`).count;
  r.rate_limits = (await sql`delete from rate_limits where window_start < now() - interval '2 days'`).count;
  r.read_notifications = (await sql`delete from notifications where read_at is not null and read_at < now() - interval '180 days'`).count;
  // Raw items never attached to a story (or discarded) are kept 30 days for audit/debugging.
  r.raw_items = (await sql`delete from raw_items where story_id is null and fetched_at < now() - interval '30 days'`).count;
  // Keep the 5 most recent page snapshots per opportunity.
  r.page_snapshots = (await sql`
    delete from opportunity_page_snapshots p using (
      select id, row_number() over (partition by opportunity_id order by fetched_at desc) as rn from opportunity_page_snapshots
    ) x where p.id = x.id and x.rn > 5`).count;
  r.stale_discoveries = (await sql`delete from discoveries where last_seen_at < now() - interval '90 days'`).count;
  r.job_locks = (await sql`delete from job_locks where locked_until < now() - interval '1 day'`).count;
  // Webhook payloads hold the payer's name and email: strip them after 90 days, drop the rows after a year
  // (Dodo Payments, as merchant of record, keeps the invoices and tax records).
  r.billing_payloads = (await sql`update billing_events set payload = '{}'::jsonb where received_at < now() - interval '90 days' and payload <> '{}'::jsonb`).count;
  r.billing_events = (await sql`delete from billing_events where received_at < now() - interval '1 year'`).count;
  // Signed-out devices are kept 30 days (the switch limit counts them), then removed.
  r.old_devices = (await sql`delete from user_devices where revoked_at is not null and created_at < now() - interval '45 days'`).count;
  return r;
}

/**
 * Email digest of unread notifications (Resend REST API). Runs only when
 * RESEND_API_KEY and EMAIL_FROM are configured. Untested without credentials.
 */
export async function runEmailDigest() {
  if (!emailEnabled()) return { skipped: 'RESEND_API_KEY / EMAIL_FROM not configured' };
  const sql = getSql();
  const hour = new Date().getUTCHours();
  if (hour !== 1 && hour !== 2) return { skipped: 'outside digest window (01:00–02:59 UTC)' };
  const users = await sql`
    select p.id, p.email, pr.notification_frequency
    from profiles p join user_preferences pr on pr.user_id = p.id
    where pr.email_digest and p.email is not null and pr.notification_frequency in ('daily', 'weekly', 'realtime')
      and (pr.notification_frequency <> 'weekly' or extract(dow from now()) = 1)`;
  let sent = 0;
  for (const u of users) {
    const items = await sql`
      select id, title, body, url from notifications
      where user_id = ${u.id} and read_at is null and emailed_at is null order by created_at desc limit 20`;
    if (!items.length) continue;
    const base = siteUrl();
    const html = `<div style="font-family:system-ui,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px">Your RocNews updates</h2>
      ${items.map((n) => `<p style="margin:0 0 12px"><a href="${base}${escapeAttr(n.url || '/notifications')}">${escapeHtml(n.title)}</a><br><span style="color:#555">${escapeHtml(n.body || '')}</span></p>`).join('')}
      <p style="color:#777;font-size:12px">Manage email preferences at ${base}/preferences</p></div>`;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [u.email], subject: `RocNews: ${items.length} update${items.length > 1 ? 's' : ''}`, html }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
      await sql`update notifications set emailed_at = now() where id = any(${items.map((i) => i.id)}::uuid[])`;
      sent++;
    } catch (err) {
      log.warn('email.digest_failed', { user: u.id, error: err.message });
    }
  }
  return { users: users.length, sent };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function escapeAttr(s) {
  return String(s).startsWith('/') ? escapeHtml(s) : '/notifications';
}
