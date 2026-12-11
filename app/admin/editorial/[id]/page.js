import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getStoryForEdit } from '@/lib/data/admin';
import { editStory, mergeStory } from '@/app/actions/admin';
import { CATEGORY_LABELS } from '@/lib/sections';
import { formatDateTime } from '@/lib/format';
import { StoryStatusButtons } from '@/components/admin/AdminButtons';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

export const metadata = { title: 'Edit story' };

function Area({ name, label, value, rows = 3, help }) {
  return (
    <label className="flex flex-col gap-1">
      {label}
      <textarea name={name} defaultValue={value || ''} rows={rows} />
      {help && <span className="text-[12px] font-normal text-muted">{help}</span>}
    </label>
  );
}

export default async function EditStoryPage({ params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await getStoryForEdit(id);
  if (!s) notFound();
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[22px] font-extrabold tracking-tight">Edit story</h1>
          <div className="flex items-center gap-2">
            <StoryStatusButtons storyId={s.id} status={s.status} />
            {s.status === 'published' && <Link href={`/story/${s.slug}`} className="btn-ghost text-[12.5px]">View</Link>}
          </div>
        </div>
        <p className="text-[12.5px] text-muted">Status: <strong>{s.status}</strong> · summary: {s.summary_method}{s.ai_model ? ` (${s.ai_model})` : ''} · importance {Number(s.importance).toFixed(1)}</p>
        <ActionForm action={editStory.bind(null, s.id)}>
          <label className="flex flex-col gap-1">Headline<input name="headline" defaultValue={s.headline} maxLength={300} required /></label>
          <Area name="dek" label="Dek (one-sentence summary)" value={s.dek} rows={2} />
          <label className="flex flex-col gap-1">Category
            <select name="category" defaultValue={s.category}>
              {Object.entries(CATEGORY_LABELS).map(([k, l]) => <option key={k} value={k}>{l} ({k})</option>)}
            </select>
          </label>
          <Area name="what_happened" label="What happened" value={s.what_happened} />
          <Area name="why_it_matters" label="Why it matters" value={s.why_it_matters} />
          <Area name="who_affected" label="Who is affected" value={s.who_affected} rows={2} />
          <Area name="whats_next" label="What happens next" value={s.whats_next} rows={2} />
          <Area name="limitations" label="What we don’t know yet" value={s.limitations} rows={2} />
          <Area name="correction_note" label="Correction note (optional)" rows={2} help="Filling this publishes a correction: the story is marked Corrected and listed on /corrections." />
          <SubmitButton>Save (marks summary as editor-written)</SubmitButton>
        </ActionForm>
      </div>
      <aside className="space-y-6">
        <section className="card p-4">
          <h2 className="mb-2 text-[14.5px] font-bold">Sources ({s.sources.length})</h2>
          <ul className="space-y-2 text-[13px]">
            {s.sources.map((src) => (
              <li key={src.url}>
                <a href={src.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold hover:text-green">{src.title}</a>
                <div className="text-[12px] text-muted">{src.publisher} · T{src.tier} · {formatDateTime(src.published_at)}</div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-4">
          <h2 className="mb-2 text-[14.5px] font-bold">Merge into another story</h2>
          <ActionForm action={mergeStory.bind(null, s.id)} className="space-y-2">
            <input name="target" placeholder="Target story slug or URL" required />
            <SubmitButton className="btn-secondary" pendingLabel="Merging…">Merge</SubmitButton>
          </ActionForm>
          <p className="mt-2 text-[12px] text-muted">Moves all sources to the target; this story then redirects there.</p>
        </section>
        {s.score_breakdown?.reasons && (
          <section className="text-[12.5px] text-muted">
            <h2 className="mb-1 font-bold text-ink-2">Score breakdown</h2>
            <pre className="whitespace-pre-wrap break-words rounded-lg bg-paper-2 p-3 text-[11.5px]">{JSON.stringify(s.score_breakdown, null, 2)}</pre>
          </section>
        )}
      </aside>
    </div>
  );
}
