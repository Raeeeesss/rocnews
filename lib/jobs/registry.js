import { randomUUID } from 'node:crypto';
import { getSql } from '../db/index.js';
import { log } from '../log.js';
import { runIngest, runStoryRechecks } from '../ingestion/pipeline.js';
import { runImageLookup } from '../ingestion/page-images.js';
import { runEnrichment } from '../ai/enrich.js';
import { runSpecialDayGreeting, runStoryNotifications } from '../notifications/index.js';
import { runPushAlerts } from '../push/alerts.js';
import { runOpportunityStatus, runDeadlineReminders, runOpportunityMonitor } from '../opportunities/jobs.js';
import { runDailyBrief } from '../brief/generate.js';
import { runRenewalReminders } from '../billing/renewal-reminders.js';
import { runMaintenance, runEmailDigest } from './maintenance.js';

/**
 * Scheduled job registry. `everyMinutes` drives the /api/cron/tick scheduler:
 * an external trigger (Supabase pg_cron) calls tick every minute and each due
 * job runs once, under a lock. Fetching, alerts and push run on every tick, so
 * each new story reaches readers' phones within a minute or two, one at a time.
 */
export const JOBS = {
  ingest: { run: (p) => runIngest(p), everyMinutes: 1, lockSeconds: 280, description: 'Fetch due sources, dedupe, cluster, score' },
  images: { run: (p) => runImageLookup({ limit: Math.min(Number(p?.limit) || 30, 500) }), everyMinutes: 10, lockSeconds: 240, description: 'Find a picture for new stories whose feed item had none (publisher share image)' },
  notifications: { run: async () => ({ ...(await runStoryNotifications()), greeting: await runSpecialDayGreeting() }), everyMinutes: 1, lockSeconds: 120, description: 'Keyword, act-now, followed-entity, launch and breaking alerts; the greeting on special days' },
  push: { run: () => runPushAlerts({ skipWhenQuiet: true }), everyMinutes: 1, lockSeconds: 240, description: 'Push alerts to readers’ devices (needs VAPID keys)' },
  renewal_reminders: { run: () => runRenewalReminders(), everyMinutes: 60, lockSeconds: 120, description: 'Remind readers who paid ahead in rupees, 3 days and 1 day before their time ends' },
  opportunity_status: { run: () => runOpportunityStatus(), everyMinutes: 60, lockSeconds: 300, description: 'Recompute opportunity lifecycle; notify followers' },
  deadline_reminders: { run: () => runDeadlineReminders(), everyMinutes: 360, lockSeconds: 300, description: 'Deadline reminders for tracked/bookmarked opportunities' },
  opportunity_monitor: { run: () => runOpportunityMonitor(), everyMinutes: 720, lockSeconds: 900, description: 'Detect changes on official programme pages' },
  daily_brief: { run: () => runDailyBrief(), everyMinutes: 120, lockSeconds: 300, description: 'Assemble the Daily Intelligence Brief' },
  email_digest: { run: () => runEmailDigest(), everyMinutes: 60, lockSeconds: 600, description: 'Email digest (needs RESEND_API_KEY)' },
  maintenance: { run: () => runMaintenance(), everyMinutes: 1440, lockSeconds: 600, description: 'Retention and cleanup' },
  recheck: { run: () => runStoryRechecks(), everyMinutes: 60, lockSeconds: 120, description: 'Re-check older stories once (technology check, World tag); stops by itself' },
  // Last, with a time limit: a slow or rate-limited AI must not hold up the jobs above.
  enrich: { run: () => runEnrichment({ budgetMs: 100_000 }), everyMinutes: 5, lockSeconds: 600, description: 'Full stories in RocNews’s own words for new important stories (needs GEMINI_API_KEY or ANTHROPIC_API_KEY)' },
};

async function acquireLock(sql, job, seconds, owner) {
  const rows = await sql`
    insert into job_locks (job, locked_until, owner) values (${job}, now() + make_interval(secs => ${seconds}), ${owner})
    on conflict (job) do update set locked_until = excluded.locked_until, owner = excluded.owner
      where job_locks.locked_until < now()
    returning job`;
  return rows.length > 0;
}

export async function runJob(name, { trigger = 'manual', params = {} } = {}) {
  const def = JOBS[name];
  if (!def) throw new Error(`Unknown job: ${name}`);
  const sql = getSql();
  const owner = randomUUID();
  if (!(await acquireLock(sql, name, def.lockSeconds, owner))) {
    await sql`insert into job_runs (job, status, trigger, finished_at, stats) values (${name}, 'skipped', ${trigger}, now(), ${sql.json({ reason: 'locked' })})`;
    return { job: name, status: 'skipped', reason: 'already running' };
  }
  const [run] = await sql`insert into job_runs (job, status, trigger) values (${name}, 'running', ${trigger}) returning id`;
  const started = Date.now();
  try {
    const stats = (await def.run(params)) ?? {};
    await sql`update job_runs set status = 'succeeded', finished_at = now(), stats = ${sql.json(stats)} where id = ${run.id}`;
    log.info('job.succeeded', { job: name, run: run.id, ms: Date.now() - started });
    return { job: name, status: 'succeeded', ms: Date.now() - started, stats };
  } catch (err) {
    await sql`update job_runs set status = 'failed', finished_at = now(), error = ${String(err?.stack || err).slice(0, 4000)} where id = ${run.id}`;
    log.error('job.failed', { job: name, run: run.id, error: err });
    return { job: name, status: 'failed', ms: Date.now() - started, error: String(err?.message || err) };
  } finally {
    await sql`delete from job_locks where job = ${name} and owner = ${owner}`;
  }
}

/** Run every job whose interval has elapsed since its last successful run. */
export async function runDueJobs({ trigger = 'cron', budgetMs = 240_000 } = {}) {
  const sql = getSql();
  // One index lookup per job (job_runs grows by a few rows a minute).
  const last = await sql`
    select j.job, (select r.started_at from job_runs r where r.job = j.job and r.status = 'succeeded'
                   order by r.started_at desc limit 1) as at
    from unnest(${Object.keys(JOBS)}::text[]) as j(job)`;
  const lastMap = new Map(last.filter((r) => r.at).map((r) => [r.job, new Date(r.at).getTime()]));
  const started = Date.now();
  const results = [];
  for (const [name, def] of Object.entries(JOBS)) {
    if (Date.now() - started > budgetMs) {
      results.push({ job: name, status: 'deferred', reason: 'time budget exhausted' });
      continue;
    }
    const lastAt = lastMap.get(name) ?? 0;
    // 1-minute grace so a 15-minute job runs on the 15th minute's tick; 1-minute jobs run on every tick.
    if (Date.now() - lastAt < (def.everyMinutes - 1) * 60_000) continue;
    results.push(await runJob(name, { trigger }));
  }
  return results;
}
