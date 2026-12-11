import { NextResponse } from 'next/server';
import { getSql, isDatabaseConfigured } from '@/lib/db';

/** Liveness + basic freshness. No secrets or internals are exposed. */
export async function GET() {
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, db: 'not_configured' }, { status: 503 });
  try {
    const sql = getSql();
    const [r] = await sql`select now() as now, (select max(last_success_at) from sources) as last_ingest, (select max(finished_at) from job_runs where status = 'succeeded') as last_job`;
    const stale = !r.last_ingest || Date.now() - new Date(r.last_ingest).getTime() > 3 * 3600 * 1000;
    return NextResponse.json({ ok: true, db: 'ok', last_ingest: r.last_ingest, last_job: r.last_job, ingest_stale: stale }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false, db: 'error' }, { status: 503 });
  }
}
