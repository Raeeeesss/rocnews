import Link from 'next/link';
import { newsAgo } from '@/lib/format';
import { CATEGORY_LABELS } from '@/lib/sections';
import Icon from '@/components/ui/Icon';

/**
 * "Just in" at the top of the front page: the stories RocNews added since the
 * reader last looked (in their topics), each marked NEW, newest first. Shown
 * once: the next look at the front page starts from now, so a refresh that
 * brings nothing new shows nothing here. Text only, like a news site's
 * "Just In" rail: no picture is better than a borrowed one.
 */
export default function JustIn({ stories = [], total = 0, personal = false }) {
  if (!stories.length) return null;
  const n = Math.max(total, stories.length);
  return (
    <section aria-labelledby="just-in" className="mb-7 border-t-[3px] border-red pt-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="just-in" className="flex items-center gap-2 font-display text-[22px] font-black leading-none text-red">
          <span className="live-dot" aria-hidden /> Just in
        </h2>
        <p className="text-[13px] text-muted">
          {n} new {n === 1 ? 'story' : 'stories'} since you last looked{personal ? ', in your topics' : ''}
        </p>
        {n > stories.length && (
          <Link href="/latest" className="ml-auto inline-flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.06em] text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
            All {n} in Latest <Icon name="chevron" size={14} strokeWidth={2.5} />
          </Link>
        )}
      </div>
      <ol className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {stories.map((s) => (
          <li key={s.id} className="relative border-b border-line py-3">
            <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] font-bold uppercase tracking-[0.05em]">
              <span className="bg-red px-1.5 py-px text-[10.5px] tracking-[0.08em] text-white">New</span>
              <time dateTime={new Date(s.first_published_at).toISOString()} className="text-red">
                {newsAgo(s.first_published_at)}
              </time>
              {CATEGORY_LABELS[s.category] && <span className="text-muted">{CATEGORY_LABELS[s.category]}</span>}
            </div>
            <Link href={`/story/${s.slug}`} className="headline mt-1 block text-[16.5px] leading-snug after:absolute after:inset-0 hover:underline">
              {s.headline}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
