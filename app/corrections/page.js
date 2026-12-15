import Link from '@/components/ui/Link';
import { getSql } from '@/lib/db';
import { formatDateTime } from '@/lib/format';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Corrections', description: 'Every correction and retraction RocNews has published.', alternates: { canonical: '/corrections' } };

export default async function CorrectionsPage() {
  const sql = getSql();
  const items = await sql`
    select slug, headline, status, correction_note, corrected_at, updated_at
    from stories where correction_note is not null and status in ('published', 'retracted')
    order by coalesce(corrected_at, updated_at) desc limit 200`;
  return (
    <>
      <PageHeader kicker="Trust" title="Corrections log" description="When we get something wrong, we correct it on the story and list it here.">
        <Link href="/contact?kind=correction" className="btn-secondary">Report an error</Link>
      </PageHeader>
      <div className="container-page *:max-w-3xl py-6">
        {!items.length ? (
          <EmptyState title="No corrections yet">Corrections and retractions will be listed here with their dates.</EmptyState>
        ) : (
          <ul className="card divide-y divide-line">
            {items.map((c) => (
              <li key={c.slug} className="p-4">
                <div className="text-[12px] font-bold uppercase tracking-wide text-muted">{c.status === 'retracted' ? 'Retraction' : 'Correction'} · {formatDateTime(c.corrected_at || c.updated_at)}</div>
                <Link href={`/story/${c.slug}`} className="text-[15px] font-semibold hover:text-green">{c.headline}</Link>
                <p className="mt-1 text-[14px] text-ink-2">{c.correction_note}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
