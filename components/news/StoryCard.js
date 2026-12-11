import Link from 'next/link';
import { CATEGORY_LABELS } from '@/lib/sections';
import { timeAgo } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import { SignalChips, VerificationBadge } from './Badges';

function Meta({ story, showCategory = true }) {
  const pubs = story.publishers || [];
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
      {showCategory && <span className="font-semibold text-ink-2">{CATEGORY_LABELS[story.category] || story.category}</span>}
      {showCategory && <span aria-hidden>·</span>}
      <time dateTime={new Date(story.last_source_at || story.first_published_at).toISOString()}>{timeAgo(story.first_published_at)}</time>
      {pubs.length > 0 && (
        <>
          <span aria-hidden>·</span>
          <span className="truncate">
            {pubs.slice(0, 2).join(', ')}
            {pubs.length > 2 ? ` +${pubs.length - 2}` : ''}
          </span>
        </>
      )}
    </div>
  );
}

/**
 * variant: 'lead' (large), 'standard' (card), 'row' (compact list row).
 * `reasons` (optional) explain why a personalised item was recommended.
 */
export default function StoryCard({ story, variant = 'standard', saved = false, reasons = null, showCategory = true }) {
  const href = `/story/${story.slug}`;
  if (variant === 'row') {
    return (
      <article className="group flex items-start gap-3 border-b border-line py-3 last:border-0">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <SignalChips signals={story.signals} isBreaking={story.is_breaking} max={2} />
          </div>
          <h3 className="text-[15.5px] font-semibold leading-snug text-ink">
            <Link href={href} className="hover:text-green">
              {story.headline}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Meta story={story} showCategory={showCategory} />
            <VerificationBadge status={story.verification_status} count={story.publisher_count} />
          </div>
          {reasons?.length ? <p className="mt-1 text-[12px] font-medium text-green">Why you’re seeing this: {reasons.join(' · ')}</p> : null}
        </div>
        <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />
      </article>
    );
  }
  if (variant === 'lead') {
    return (
      <article className="card group p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <SignalChips signals={story.signals} isBreaking={story.is_breaking} />
          <VerificationBadge status={story.verification_status} count={story.publisher_count} />
        </div>
        <h2 className="text-[24px] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-[30px]">
          <Link href={href} className="hover:text-green">
            {story.headline}
          </Link>
        </h2>
        {story.dek && <p className="mt-3 line-clamp-3 text-[15.5px] leading-relaxed text-ink-2">{story.dek}</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <Meta story={story} showCategory={showCategory} />
          <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} />
        </div>
        {reasons?.length ? <p className="mt-2 text-[12px] font-medium text-green">Why you’re seeing this: {reasons.join(' · ')}</p> : null}
      </article>
    );
  }
  return (
    <article className="card group flex h-full flex-col p-4">
      <div className="mb-2 flex min-h-5 flex-wrap items-center gap-2">
        <SignalChips signals={story.signals} isBreaking={story.is_breaking} max={2} />
      </div>
      <h3 className="text-[16.5px] font-bold leading-snug text-ink">
        <Link href={href} className="hover:text-green">
          {story.headline}
        </Link>
      </h3>
      {story.dek && <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-muted">{story.dek}</p>}
      <div className="mt-auto pt-3">
        <div className="flex items-center justify-between gap-2">
          <VerificationBadge status={story.verification_status} count={story.publisher_count} />
          <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />
        </div>
        <div className="mt-2">
          <Meta story={story} showCategory={showCategory} />
        </div>
        {reasons?.length ? <p className="mt-1.5 text-[12px] font-medium text-green">{reasons.join(' · ')}</p> : null}
      </div>
    </article>
  );
}
