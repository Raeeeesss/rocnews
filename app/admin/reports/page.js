import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';
import { listReports } from '@/lib/data/admin';
import { resolveReport } from '@/app/actions/admin';
import { formatDateTime } from '@/lib/format';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

export const metadata = { title: 'Reports' };

const TABS = ['new', 'triaged', 'resolved', 'rejected', 'all'];

export default async function ReportsPage({ searchParams }) {
  await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const sp = await searchParams;
  const status = TABS.includes(sp.status) ? sp.status : 'new';
  const reports = await listReports({ status });
  return (
    <div className="space-y-4">
      <h1 className="text-[26px] font-extrabold tracking-tight">Corrections & reports</h1>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t} href={`/admin/reports?status=${t}`} className={`rounded-full border px-3 py-1 text-[13px] font-semibold capitalize ${status === t ? 'border-ink bg-ink text-paper' : 'border-line bg-card'}`}>{t}</Link>
        ))}
      </div>
      <ul className="space-y-3">
        {reports.map((r) => (
          <li key={r.id} className="card p-4 text-[13.5px]">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
              <span className="rounded bg-paper-2 px-1.5 py-0.5 font-bold uppercase text-ink-2">{r.kind.replace('_', ' ')}</span>
              <span>{formatDateTime(r.created_at)}</span>
              <span className="capitalize">· {r.status}</span>
              {r.page_url && <Link href={r.page_url} className="font-semibold text-green hover:underline">{r.page_url}</Link>}
              {r.item_type === 'story' && r.item_id && <Link href={`/admin/editorial/${r.item_id}`} className="font-semibold text-green hover:underline">edit story</Link>}
              {r.item_type === 'opportunity' && r.item_id && <Link href={`/admin/opportunities/${r.item_id}`} className="font-semibold text-green hover:underline">edit opportunity</Link>}
            </div>
            <p className="mt-2 whitespace-pre-line text-ink">{r.message}</p>
            {(r.name || r.email) && <p className="mt-1 text-[12px] text-muted">From {r.name || 'anonymous'}{r.email ? ` <${r.email}>` : ''}</p>}
            {r.resolution_note && <p className="mt-1 text-[12px] text-muted">Resolution: {r.resolution_note}</p>}
            <ActionForm action={resolveReport.bind(null, r.id)} className="mt-3 flex flex-wrap items-center gap-2">
              <select name="status" defaultValue={r.status === 'new' ? 'triaged' : r.status} aria-label="Status">
                <option value="triaged">Triaged</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
              <input name="resolution_note" placeholder="Resolution note (internal)" className="min-w-0 flex-1" defaultValue={r.resolution_note || ''} />
              <SubmitButton className="btn-secondary !py-1">Update</SubmitButton>
            </ActionForm>
          </li>
        ))}
        {!reports.length && <li className="card px-4 py-6 text-muted">No reports.</li>}
      </ul>
    </div>
  );
}
