import Link from 'next/link';
import { newsAgo } from '@/lib/format';
import Icon from '@/components/ui/Icon';

/** "Latest News ›" with red times, as in the right rail of The Hindu's front page. */
export default function LatestList({ stories = [], excludeId = null, className = '' }) {
  const list = stories.filter((s) => s.id !== excludeId);
  if (!list.length) return null;
  return (
    <div className={className}>
      <h3 className="flex items-center gap-2 font-display text-[22px] font-black text-red">
        <Link href="/latest" className="group inline-flex items-center gap-1.5 hover:underline">
          Latest News <Icon name="chevron" size={17} strokeWidth={2.5} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
        <span className="live-dot ml-auto" aria-hidden />
      </h3>
      <ol className="mt-2">
        {list.map((s) => (
          <li key={s.id} className="relative border-b border-line py-2.5 last:border-0">
            <time dateTime={new Date(s.first_published_at).toISOString()} className="block text-[11.5px] font-bold uppercase tracking-[0.05em] text-red">
              {newsAgo(s.first_published_at)}
            </time>
            <Link href={`/story/${s.slug}`} className="headline mt-0.5 block text-[15px] leading-snug after:absolute after:inset-0 hover:underline">
              {s.headline}
            </Link>
          </li>
        ))}
      </ol>
      <Link href="/latest" className="mt-1 inline-block text-[12px] font-bold uppercase tracking-[0.06em] text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
        Read more stories
      </Link>
    </div>
  );
}
