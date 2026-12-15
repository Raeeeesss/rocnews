import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getOpportunityForEdit } from '@/lib/data/admin';
import { formatDateTime } from '@/lib/format';
import OpportunityEditor from '@/components/admin/OpportunityEditor';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { Notice } from '@/components/ui/Primitives';

export const metadata = { title: 'Edit opportunity' };

export default async function EditOpportunityPage({ params }) {
  await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const { id } = await params;
  if (id === 'new') {
    return (
      <div className="max-w-4xl space-y-4">
        <h1 className="text-[24px] font-extrabold tracking-tight">New opportunity</h1>
        <Notice tone="info">Only publish after checking every field on the official page. Never publish an assumed deadline or status.</Notice>
        <OpportunityEditor o={null} />
      </div>
    );
  }
  if (!z.uuid().safeParse(id).success) notFound();
  const o = await getOpportunityForEdit(id);
  if (!o) notFound();
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-extrabold tracking-tight">{o.name}</h1>
          <StatusPill status={o.status} />
          <Link href={`/opportunities/${o.slug}`} className="btn-ghost text-[12.5px]">Preview</Link>
        </div>
        {o.needs_review && <Notice tone="warn"><strong>Needs review:</strong> {o.review_reason}. Check the official page, update the fields, and tick “I verified this” to clear the flag.</Notice>}
        <OpportunityEditor o={o} />
      </div>
      <aside className="space-y-6 text-[13px]">
        <section className="card p-4">
          <h2 className="mb-2 text-[14px] font-bold">Status history</h2>
          <ul className="space-y-2">
            {o.history.map((h, i) => (
              <li key={i}>
                <div>{h.from_status || '—'} → <strong>{h.to_status}</strong></div>
                <div className="text-[12px] text-muted">{formatDateTime(h.changed_at)}{h.reason ? ` · ${h.reason}` : ''}</div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-4">
          <h2 className="mb-2 text-[14px] font-bold">Official page checks</h2>
          {o.snapshots.length ? (
            <ul className="space-y-2">
              {o.snapshots.map((s, i) => (
                <li key={i}>
                  <div>{formatDateTime(s.fetched_at)} · HTTP {s.http_status ?? '—'}</div>
                  <div className="break-all text-[11.5px] text-muted">{s.hash?.slice(0, 16)}{s.signals?.length ? ` · signals: ${s.signals.join(', ')}` : ''}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Not checked yet.</p>
          )}
          {o.page_check_error && <p className="mt-2 text-red">{o.page_check_error}</p>}
        </section>
      </aside>
    </div>
  );
}
