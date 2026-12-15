import Link from '@/components/ui/Link';
import { newsAgo } from '@/lib/format';
import { CATEGORY_LABELS } from '@/lib/sections';
import { storyImage } from '@/lib/story-image';
import StoryImage from './StoryImage';

/**
 * "Just in" at the top of the front page: the stories RocNews added since the
 * reader last looked (in their topics), each marked NEW with its own picture,
 * newest first. Shown once: the next look at the front page starts from now, so
 * a refresh that brings nothing new shows nothing here. A story without its own
 * picture shows none (never a borrowed one).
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
          <a href="#all-news" className="ml-auto text-[12px] font-bold uppercase tracking-[0.06em] text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
            {n - stories.length} more below
          </a>
        )}
      </div>
      <ol className="mt-1 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {stories.map((s) => {
          const img = storyImage(s);
          return (
            <li key={s.id} className="relative flex gap-3 border-b border-line py-3">
              <div className="min-w-0 flex-1">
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
              </div>
              {img && <StoryImage key={img.src} src={img.src} ratio="4 / 3" sizes="112px" className="w-[96px] shrink-0 self-start sm:w-[112px]" />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
