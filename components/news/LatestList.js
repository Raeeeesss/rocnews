import Link from '@/components/ui/Link';
import { newsAgo } from '@/lib/format';
import Icon from '@/components/ui/Icon';

/**
 * "Newest" with red times, as in the right rail of The Hindu's front page.
 * There is no separate Latest page (the newest news is on Home), so the rail
 * links to Home only when `moreHref` is given.
 */
export default function LatestList({ stories = [], excludeId = null, className = '', moreHref = null, moreLabel = 'More news on Home' }) {
  const list = stories.filter((s) => s.id !== excludeId);
  if (!list.length) return null;
  return (
    <div className={className}>
      <h3 className="flex items-center gap-2 font-display text-[22px] font-black text-red">
        {moreHref ? (
          <Link href={moreHref} className="group inline-flex items-center gap-1.5 hover:underline">
            Newest <Icon name="chevron" size={17} strokeWidth={2.5} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : (
          'Newest'
        )}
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
      {moreHref && (
        <Link href={moreHref} className="mt-1 inline-block text-[12px] font-bold uppercase tracking-[0.06em] text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
          {moreLabel}
        </Link>
      )}
    </div>
  );
}
