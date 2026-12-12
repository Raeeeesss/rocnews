/**
 * Runs once when the Next.js server starts. With RUN_SCHEDULER=true (servers
 * that stay running: your own computer, a VPS, Docker), it starts the built-in
 * timer that fetches news and runs the other scheduled jobs every few minutes.
 * Off by default, and never on Vercel (see lib/jobs/scheduler.js).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.RUN_SCHEDULER !== 'true') return;
  const { startScheduler } = await import('./lib/jobs/scheduler.js');
  startScheduler();
}
