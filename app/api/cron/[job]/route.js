import { timingSafeEqual } from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { JOBS, runDueJobs, runJob } from '@/lib/jobs/registry';
import { refreshNews } from '@/lib/data/cache';
import { log } from '@/lib/log';

// Long-running background work; Vercel Hobby caps functions at 60s, Pro at 300s+.
export const maxDuration = 300;

function authorised(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const header = request.headers.get('authorization') || '';
  const given = Buffer.from(header.replace(/^Bearer\s+/i, ''));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Scheduler endpoint. Vercel Cron sends `Authorization: Bearer $CRON_SECRET`
 * automatically; GitHub Actions / other schedulers must send the same header.
 * GET /api/cron/tick runs every due job; GET /api/cron/<job> runs one job.
 * GET /api/cron/tick?background=1 answers 202 at once and runs the due jobs
 * after the response, for schedulers with short request timeouts (Supabase
 * Cron's pg_net). Results are in Admin → Jobs.
 */
async function handle(request, { params }) {
  if (!authorised(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { job } = await params;
  if (job === 'tick' && new URL(request.url).searchParams.get('background') === '1') {
    after(async () => {
      try {
        await runDueJobs({ trigger: 'cron', budgetMs: 240_000 });
      } catch (err) {
        log.error('cron.background_failed', { error: err });
      }
      // New and updated stories reach every reader's next page at once.
      refreshNews();
    });
    return NextResponse.json({ ok: true, started: true }, { status: 202 });
  }
  if (job === 'tick') {
    const results = await runDueJobs({ trigger: 'cron', budgetMs: 240_000 });
    refreshNews();
    return NextResponse.json({ ok: !results.some((r) => r.status === 'failed'), results: results.map(({ stats, ...r }) => ({ ...r, summary: stats ? Object.fromEntries(Object.entries(stats).filter(([k]) => k !== 'per_source')) : undefined })) });
  }
  if (!JOBS[job]) return NextResponse.json({ error: 'Unknown job' }, { status: 404 });
  const res = await runJob(job, { trigger: 'cron' });
  refreshNews();
  if (res.stats?.per_source) delete res.stats.per_source;
  return NextResponse.json(res, { status: res.status === 'failed' ? 500 : 200 });
}

export const GET = handle;
export const POST = handle;
