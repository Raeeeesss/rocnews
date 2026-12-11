import { requireAdmin } from '@/lib/auth';
import { auditLog } from '@/lib/data/admin';
import { formatDateTime } from '@/lib/format';

export const metadata = { title: 'Audit log' };

export default async function AuditPage() {
  await requireAdmin();
  const rows = await auditLog({ limit: 200 });
  return (
    <div className="space-y-4">
      <h1 className="text-[26px] font-extrabold tracking-tight">Audit log</h1>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[12.5px]">
          <thead className="border-b border-line bg-paper-2/60 uppercase tracking-wide text-muted">
            <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Who</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Target</th><th className="px-3 py-2">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap px-3 py-2">{formatDateTime(r.created_at)}</td>
                <td className="px-3 py-2">{r.actor_email || (r.actor_id ? r.actor_id.slice(0, 8) : 'system')}</td>
                <td className="px-3 py-2 font-semibold">{r.action}</td>
                <td className="px-3 py-2 text-muted">{r.target_type} {r.target_id?.slice(0, 12)}</td>
                <td className="max-w-sm px-3 py-2 text-muted"><span className="line-clamp-2 break-all">{JSON.stringify(r.details)}</span></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="px-3 py-6 text-muted">No entries yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
