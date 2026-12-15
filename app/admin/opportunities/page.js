import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';
import { adminOpportunities } from '@/lib/data/admin';
import { formatDate, timeAgo } from '@/lib/format';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { CandidateButtons } from '@/components/admin/AdminButtons';

export const metadata = { title: 'Opportunities' };

export default async function AdminOpportunities() {
  await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const { items, candidates } = await adminOpportunities();
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[26px] font-extrabold tracking-tight">Opportunities <span className="text-muted">{items.length}</span></h1>
        <Link href="/admin/opportunities/new" className="btn-primary">New opportunity</Link>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="border-b border-line bg-paper-2/60 text-[11.5px] uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2">Programme</th>
              <th className="px-3 py-2">Shown as</th>
              <th className="px-3 py-2">Manual</th>
              <th className="px-3 py-2">Listing</th>
              <th className="px-3 py-2">Verified</th>
              <th className="px-3 py-2">Page check</th>
              <th className="px-3 py-2">Next deadline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((o) => (
              <tr key={o.id} className={o.needs_review ? 'bg-amber-soft/50' : ''}>
                <td className="px-3 py-2">
                  <Link href={`/admin/opportunities/${o.id}`} className="font-semibold hover:text-green">{o.name}</Link>
                  <div className="text-[11.5px] text-muted">{o.organisation}</div>
                  {o.needs_review && <div className="text-[11.5px] font-semibold text-amber">Review: {o.review_reason}</div>}
                </td>
                <td className="px-3 py-2"><StatusPill status={o.status} /></td>
                <td className="px-3 py-2 text-muted">{o.manual_status}</td>
                <td className="px-3 py-2 capitalize">{o.editorial_status}</td>
                <td className={`px-3 py-2 ${o.verification_stale ? 'text-amber' : ''}`}>{o.last_verified_at ? formatDate(o.last_verified_at) : 'never'} · {o.confidence}</td>
                <td className="px-3 py-2 text-muted">{o.page_check_error ? <span className="text-red">{o.page_check_error.slice(0, 40)}</span> : o.page_checked_at ? timeAgo(o.page_checked_at) : '—'}</td>
                <td className="px-3 py-2">{o.next_deadline_at ? formatDate(o.next_deadline_at) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section id="candidates">
        <h2 className="mb-1 text-[18px] font-extrabold">Signals from the news <span className="text-muted">{candidates.length}</span></h2>
        <p className="mb-3 text-[13px] text-muted">Articles that look like they announce a programme, grant or deadline. Creating a draft never publishes anything: verify every field against the official page first.</p>
        <ul className="card divide-y divide-line">
          {candidates.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[14px] font-semibold hover:text-green">{c.title}</a>
                <div className="text-[12px] text-muted">
                  {c.publisher} · {timeAgo(c.created_at)} · signals: {c.signals.join(', ')}
                  {c.extracted?.deadline_guess ? ` · possible deadline ${String(c.extracted.deadline_guess).slice(0, 10)}` : ''}
                </div>
              </div>
              <CandidateButtons candidateId={c.id} />
            </li>
          ))}
          {!candidates.length && <li className="px-4 py-5 text-[13.5px] text-muted">No new signals.</li>}
        </ul>
      </section>
    </div>
  );
}
