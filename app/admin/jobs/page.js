import { requireStaff } from '@/lib/auth';
import { jobOverview } from '@/lib/data/admin';
import { JOBS } from '@/lib/jobs/registry';
import { formatDateTime, timeAgo } from '@/lib/format';
import { RunJobButton } from '@/components/admin/AdminButtons';

export const metadata = { title: 'Jobs' };

export default async function JobsPage() {
  const user = await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const runs = await jobOverview();
  const last = new Map();
  for (const r of runs) if (!last.has(r.job)) last.set(r.job, r);
  return (
    <div className="space-y-6">
      <h1 className="text-[26px] font-extrabold tracking-tight">Jobs</h1>
      <p className="text-[13.5px] text-muted">An external scheduler calls <code>/api/cron/tick</code> (with the CRON_SECRET bearer token) every 15 minutes; each job below runs when its interval has elapsed, under a lock so runs never overlap.</p>
      <ul className="card divide-y divide-line">
        {Object.entries(JOBS).map(([name, def]) => {
          const r = last.get(name);
          return (
            <li key={name} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13.5px]">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{name} <span className="font-normal text-muted">· every {def.everyMinutes} min</span></div>
                <div className="text-[12.5px] text-muted">{def.description}</div>
              </div>
              <span className="text-[12.5px] text-muted">{r ? `${r.status} ${timeAgo(r.started_at)}` : 'never run'}</span>
              {user?.role === 'admin' && <RunJobButton job={name} />}
            </li>
          );
        })}
      </ul>
      <h2 className="text-[17px] font-extrabold">Recent runs</h2>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[12.5px]">
          <thead className="border-b border-line bg-paper-2/60 uppercase tracking-wide text-muted">
            <tr><th className="px-3 py-2">Job</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Trigger</th><th className="px-3 py-2">Started</th><th className="px-3 py-2">Duration</th><th className="px-3 py-2">Result</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {runs.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="px-3 py-2 font-semibold">{r.job}</td>
                <td className={`px-3 py-2 font-semibold ${r.status === 'failed' ? 'text-red' : r.status === 'succeeded' ? 'text-green' : 'text-muted'}`}>{r.status}</td>
                <td className="px-3 py-2 text-muted">{String(r.trigger).startsWith('admin:') ? 'admin' : r.trigger}</td>
                <td className="px-3 py-2">{formatDateTime(r.started_at)}</td>
                <td className="px-3 py-2">{r.finished_at ? `${((new Date(r.finished_at) - new Date(r.started_at)) / 1000).toFixed(1)} s` : '—'}</td>
                <td className="max-w-md px-3 py-2 text-muted">
                  <span className="line-clamp-2 break-all">{r.error ? r.error.split('\n')[0] : JSON.stringify(Object.fromEntries(Object.entries(r.stats || {}).filter(([k]) => k !== 'per_source')))}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
