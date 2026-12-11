import Link from 'next/link';
import { dashboardStats } from '@/lib/data/admin';
import { aiEnabled, emailEnabled } from '@/lib/env';
import { sportsProvidersConfigured } from '@/lib/sports/sync';
import { timeAgo } from '@/lib/format';

export const metadata = { title: 'Dashboard' };

function Stat({ label, value, href, tone }) {
  const body = (
    <div className={`card p-4 ${tone === 'warn' && value > 0 ? 'border-amber/40 bg-amber-soft/40' : ''}`}>
      <div className="text-[26px] font-extrabold tabular-nums">{value ?? '—'}</div>
      <div className="text-[12.5px] font-semibold text-muted">{label}</div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export default async function AdminDashboard() {
  const s = await dashboardStats();
  const sports = sportsProvidersConfigured();
  const integrations = [
    ['AI summaries & Ask (Anthropic)', aiEnabled()],
    ['Football data (football-data.org)', sports.football],
    ['Cricket data (CricketData.org)', sports.cricket],
    ['Email digests (Resend)', emailEnabled()],
    ['GitHub API token (higher rate limit)', Boolean(process.env.GITHUB_TOKEN)],
  ];
  return (
    <div className="space-y-8">
      <h1 className="text-[26px] font-extrabold tracking-tight">Dashboard</h1>
      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Stories (24 h)" value={s.stories.last24} />
        <Stat label="Published stories" value={s.stories.published} />
        <Stat label="Draft stories" value={s.stories.drafts} href="/admin/editorial?view=drafts" tone="warn" />
        <Stat label="Active sources" value={`${s.sources.active}/${s.sources.total}`} href="/admin/sources" />
        <Stat label="Failing sources" value={s.sources.failing} href="/admin/sources" tone="warn" />
        <Stat label="Open reports" value={s.reports.open} href="/admin/reports" tone="warn" />
        <Stat label="Published opportunities" value={s.opps.published} href="/admin/opportunities" />
        <Stat label="Opportunity drafts" value={s.opps.drafts} href="/admin/opportunities" tone="warn" />
        <Stat label="Need review (page changed)" value={s.opps.needs_review} href="/admin/opportunities" tone="warn" />
        <Stat label="Stale verification (45 d+)" value={s.opps.stale} href="/admin/opportunities" tone="warn" />
        <Stat label="New opportunity signals" value={s.opps.candidates} href="/admin/opportunities#candidates" tone="warn" />
        <Stat label="Stories awaiting AI summary" value={s.ai.pending} />
      </section>

      <section>
        <h2 className="mb-2 text-[16px] font-extrabold">Integrations</h2>
        <ul className="card divide-y divide-line text-[14px]">
          {integrations.map(([label, ok]) => (
            <li key={label} className="flex items-center justify-between px-4 py-2.5">
              <span>{label}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${ok ? 'bg-green-soft text-green' : 'bg-paper-2 text-muted'}`}>{ok ? 'Configured' : 'Not configured'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] text-muted">“Configured” means the credential is present; see Jobs for whether the last run succeeded.</p>
      </section>

      <section>
        <h2 className="mb-2 text-[16px] font-extrabold">Latest job runs</h2>
        <ul className="card divide-y divide-line text-[13.5px]">
          {s.jobs.map((j) => (
            <li key={j.job} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="font-semibold">{j.job}</span>
              <span className="text-muted">{timeAgo(j.started_at)}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${j.status === 'succeeded' ? 'bg-green-soft text-green' : j.status === 'failed' ? 'bg-red-soft text-red' : 'bg-paper-2 text-muted'}`}>{j.status}</span>
            </li>
          ))}
          {!s.jobs.length && <li className="px-4 py-3 text-muted">No jobs have run yet.</li>}
        </ul>
        <p className="mt-2 text-[12px] text-muted">Last successful fetch: {s.sources.last_success ? timeAgo(s.sources.last_success) : 'never'}.</p>
      </section>
    </div>
  );
}
