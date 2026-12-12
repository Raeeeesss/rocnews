import { log } from '../log.js';
import { runDueJobs } from './registry.js';

const KEY = Symbol.for('rocnews.scheduler');

/**
 * Built-in timer for servers that stay running (your own computer, a VPS or a
 * Docker container): every minute it runs the same "which jobs are due" check
 * as /api/cron/tick, so news keeps arriving without an outside timer. Each job
 * still runs only as often as its own interval in registry.js, under the same
 * database lock, so this is safe next to pg_cron or the GitHub workflow.
 *
 * Not for Vercel: its functions sleep between requests, so a timer inside them
 * never fires reliably. There, Supabase pg_cron or the GitHub workflow calls
 * /api/cron/tick instead.
 *
 * The next check starts only after the previous one has finished, so slow
 * fetches never pile up. Returns a handle with stop(), or null when skipped.
 */
export function startScheduler({ everyMs = 60_000, firstMs = 10_000, run = runDueJobs } = {}) {
  if (globalThis[KEY]) return globalThis[KEY];
  if (process.env.VERCEL) {
    log.warn('scheduler.skipped', { reason: 'Vercel functions sleep between requests; use pg_cron or the GitHub workflow' });
    return null;
  }

  let timer = null;
  let stopped = false;
  const schedule = (ms) => {
    if (stopped) return;
    timer = setTimeout(tick, ms);
    timer.unref?.();
  };
  async function tick() {
    try {
      const results = await run({ trigger: 'scheduler' });
      if (results.length) log.info('scheduler.tick', { jobs: results.map((r) => `${r.job}:${r.status}`) });
    } catch (err) {
      // The database may be briefly unreachable; try again next minute.
      log.error('scheduler.failed', { error: err });
    } finally {
      schedule(everyMs);
    }
  }

  const handle = {
    stop() {
      stopped = true;
      clearTimeout(timer);
      if (globalThis[KEY] === handle) delete globalThis[KEY];
    },
  };
  globalThis[KEY] = handle;
  schedule(firstMs);
  log.info('scheduler.started', { every_seconds: Math.round(everyMs / 1000) });
  return handle;
}
