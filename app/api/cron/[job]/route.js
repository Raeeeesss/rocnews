import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { JOBS, runDueJobs, runJob } from '@/lib/jobs/registry';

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
 */
async function handle(request, { params }) {
  if (!authorised(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { job } = await params;
  if (job === 'tick') {
    const results = await runDueJobs({ trigger: 'cron', budgetMs: 240_000 });
    return NextResponse.json({ ok: !results.some((r) => r.status === 'failed'), results: results.map(({ stats, ...r }) => ({ ...r, summary: stats ? Object.fromEntries(Object.entries(stats).filter(([k]) => k !== 'per_source')) : undefined })) });
  }
  if (!JOBS[job]) return NextResponse.json({ error: 'Unknown job' }, { status: 404 });
  const res = await runJob(job, { trigger: 'cron' });
  if (res.stats?.per_source) delete res.stats.per_source;
  return NextResponse.json(res, { status: res.status === 'failed' ? 500 : 200 });
}

export const GET = handle;
export const POST = handle;
