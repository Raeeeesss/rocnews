import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getStoryForEdit } from '@/lib/data/admin';
import { editStory, mergeStory, setStoryImage } from '@/app/actions/admin';
import { CATEGORY_LABELS } from '@/lib/sections';
import { formatDateTime } from '@/lib/format';
import { StoryStatusButtons } from '@/components/admin/AdminButtons';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import StoryImage from '@/components/news/StoryImage';
import { storyImage } from '@/lib/story-image';
import { showPublisherImages } from '@/lib/env';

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
  await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await getStoryForEdit(id);
  if (!s) notFound();
  const img = storyImage(s);
  const KIND = { feed: 'from the publisher’s feed', page: 'from a report or the company’s own page', editor: 'set by an editor' };
  const hiddenPublisher = s.image_url && s.image_kind !== 'editor' && !showPublisherImages();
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
          <h2 className="mb-2 text-[14.5px] font-bold">Picture</h2>
          {img && <StoryImage key={img.src} src={img.src} ratio="16 / 9" />}
          <p className="mt-2 text-[12px] leading-snug text-muted">
            {img ? `Showing a picture ${KIND[s.image_kind] || ''}. ${img.credit}` : 'No picture of its own yet: the story shows without a picture.'}
            {hiddenPublisher && (
              <>
                {' '}
                A publisher picture was found ({KIND[s.image_kind]}) but publisher pictures are switched off (SHOW_PUBLISHER_IMAGES).{' '}
                <a href={s.image_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">See it</a>.
              </>
            )}
          </p>
          <ActionForm action={setStoryImage.bind(null, s.id)} className="mt-3 space-y-2">
            <input type="hidden" name="intent" value="set" />
            <label className="flex flex-col gap-1 text-[13px]">Picture address (https://…)
              <input name="image_url" type="url" defaultValue={s.image_kind === 'editor' ? s.image_url : ''} placeholder="https://…/photo.jpg" required />
            </label>
            <label className="flex flex-col gap-1 text-[13px]">Credit
              <input name="image_credit" defaultValue={s.image_kind === 'editor' ? s.image_credit || '' : ''} maxLength={120} placeholder="Apple / Photo: Jane Doe, CC BY 4.0" required />
            </label>
            <SubmitButton className="btn-primary w-full" pendingLabel="Saving…">Use this picture</SubmitButton>
          </ActionForm>
          <div className="mt-2 space-y-2">
            <ActionForm action={setStoryImage.bind(null, s.id)} className="space-y-1">
              <input type="hidden" name="intent" value="lookup" />
              <SubmitButton className="btn-secondary w-full text-[12.5px]" pendingLabel="Looking…">Find picture again</SubmitButton>
            </ActionForm>
            <ActionForm action={setStoryImage.bind(null, s.id)} className="space-y-1">
              <input type="hidden" name="intent" value="remove" />
              <SubmitButton className="btn-ghost w-full text-[12.5px]" pendingLabel="Removing…">Remove picture</SubmitButton>
            </ActionForm>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-muted">Only use a picture you have the right to use, and credit its owner.</p>
        </section>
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
            <pre className="whitespace-pre-wrap break-words bg-paper-2 p-3 text-[11.5px]">{JSON.stringify(s.score_breakdown, null, 2)}</pre>
          </section>
        )}
      </aside>
    </div>
  );
}
