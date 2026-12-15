import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';
import { editorialQueue } from '@/lib/data/admin';
import { CATEGORY_LABELS } from '@/lib/sections';
import { timeAgo } from '@/lib/format';
import { StoryStatusButtons } from '@/components/admin/AdminButtons';
import { SignalChips, VerificationBadge } from '@/components/news/Badges';

export const metadata = { title: 'Editorial' };

const VIEWS = [
  ['review', 'Review queue', 'Top-ranked single-source, rumour and breaking stories from the last 48 h.'],
  ['drafts', 'Drafts', 'Held back (e.g. tier-4 sources). Publish only after checking.'],
  ['hidden', 'Hidden & retracted', 'Removed from public view.'],
];

export default async function EditorialPage({ searchParams }) {
  await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const sp = await searchParams;
  const view = VIEWS.some(([v]) => v === sp.view) ? sp.view : 'review';
  const items = await editorialQueue({ view });
  return (
    <div className="space-y-4">
      <h1 className="text-[26px] font-extrabold tracking-tight">Editorial</h1>
      <div className="flex flex-wrap gap-2">
        {VIEWS.map(([v, l]) => (
          <Link key={v} href={`/admin/editorial?view=${v}`} className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${view === v ? 'border-ink bg-ink text-paper' : 'border-line bg-card'}`}>{l}</Link>
        ))}
      </div>
      <p className="text-[13px] text-muted">{VIEWS.find(([v]) => v === view)[2]}</p>
      <ul className="card divide-y divide-line">
        {items.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] text-muted">
                <span className="font-semibold text-ink-2">{CATEGORY_LABELS[s.category]}</span>
                <span>T{s.best_tier}</span>
                <span>{timeAgo(s.first_published_at)}</span>
                <VerificationBadge status={s.verification_status} count={s.publisher_count} />
                <SignalChips signals={s.signals} />
                {s.status !== 'published' && <span className="font-bold uppercase">{s.status}</span>}
              </div>
              <Link href={`/admin/editorial/${s.id}`} className="text-[14.5px] font-semibold hover:text-green">{s.headline}</Link>
            </div>
            <StoryStatusButtons storyId={s.id} status={s.status} />
          </li>
        ))}
        {!items.length && <li className="px-4 py-6 text-[14px] text-muted">Nothing here.</li>}
      </ul>
    </div>
  );
}
