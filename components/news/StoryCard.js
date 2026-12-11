import Link from 'next/link';
import { CATEGORY_LABELS } from '@/lib/sections';
import { shortAgo, timeAgo } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import { CategoryGlyph } from '@/components/ui/Icon';
import { SignalChips, VerificationBadge } from './Badges';

function Sources({ story }) {
  const pubs = story.publishers || [];
  if (!pubs.length) return null;
  return (
    <span className="min-w-0 truncate">
      {pubs[0]}
      {pubs.length > 1 ? <span className="text-faint"> +{pubs.length - 1}</span> : null}
    </span>
  );
}

function Meta({ story, showCategory }) {
  const at = story.first_published_at;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
      {showCategory && <span className="font-semibold text-ink-2">{CATEGORY_LABELS[story.category] || story.category}</span>}
      <Sources story={story} />
      <time dateTime={new Date(at).toISOString()} title={timeAgo(at)} className="text-[12px] text-faint">{shortAgo(at)}</time>
      <VerificationBadge status={story.verification_status} count={story.publisher_count} />
    </div>
  );
}

function Reasons({ reasons }) {
  if (!reasons?.length) return null;
  return <p className="mt-1.5 text-[12px] font-medium text-green">Why you’re seeing this: {reasons.join(' · ')}</p>;
}

/**
 * Story in a list. Text-first: a category glyph stands in for a thumbnail.
 * variant: 'row' (default list item), 'lead' (top story), 'card' (grid), 'compact' (asides).
 */
export default function StoryCard({ story, variant = 'row', saved = false, reasons = null, showCategory = true }) {
  const href = `/story/${story.slug}`;
  if (variant === 'compact') {
    return (
      <article className="border-b border-line py-2.5 last:border-0">
        <h3 className="text-[14.5px] font-semibold leading-snug">
          <Link href={href} className="hover:text-green">{story.headline}</Link>
        </h3>
        <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
          <Sources story={story} />
          <time dateTime={new Date(story.first_published_at).toISOString()} className="text-faint">{shortAgo(story.first_published_at)}</time>
        </div>
      </article>
    );
  }
  if (variant === 'lead') {
    return (
      <article className="card hover-lift relative p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CategoryGlyph category={story.category} size={28} />
          <SignalChips signals={story.signals} isBreaking={story.is_breaking} size="lg" />
        </div>
        <h2 className="text-[23px] font-bold leading-[1.2] tracking-tight sm:text-[28px]">
          <Link href={href} className="after:absolute after:inset-0 hover:text-green">{story.headline}</Link>
        </h2>
        {story.dek && <p className="mt-2.5 line-clamp-3 text-[15.5px] leading-relaxed text-ink-2">{story.dek}</p>}
        <div className="relative mt-4 flex items-center justify-between gap-3">
          <Meta story={story} showCategory={showCategory} />
          <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} />
        </div>
        <Reasons reasons={reasons} />
      </article>
    );
  }
  if (variant === 'card') {
    return (
      <article className="card hover-lift relative flex h-full flex-col p-4">
        <div className="mb-2.5 flex items-center gap-2">
          <CategoryGlyph category={story.category} size={26} />
          <SignalChips signals={story.signals} isBreaking={story.is_breaking} max={2} />
        </div>
        <h3 className="text-[16px] font-semibold leading-snug">
          <Link href={href} className="after:absolute after:inset-0 hover:text-green">{story.headline}</Link>
        </h3>
        {story.dek && <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-muted">{story.dek}</p>}
        <div className="relative mt-auto flex items-end justify-between gap-2 pt-3">
          <Meta story={story} showCategory={showCategory} />
          <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />
        </div>
        <Reasons reasons={reasons} />
      </article>
    );
  }
  return (
    <article className="group relative flex items-start gap-3 border-b border-line py-3.5 last:border-0">
      <CategoryGlyph category={story.category} className="mt-0.5 hidden sm:inline-flex" />
      <div className="min-w-0 flex-1">
        {(story.signals?.length > 0 || story.is_breaking) && (
          <div className="mb-1.5">
            <SignalChips signals={story.signals} isBreaking={story.is_breaking} max={3} />
          </div>
        )}
        <h3 className="text-[16.5px] font-semibold leading-snug text-ink">
          <Link href={href} className="hover:text-green">{story.headline}</Link>
        </h3>
        {story.dek && <p className="mt-1 line-clamp-1 text-[14px] text-muted">{story.dek}</p>}
        <div className="mt-1.5">
          <Meta story={story} showCategory={showCategory} />
        </div>
        <Reasons reasons={reasons} />
      </div>
      <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />
    </article>
  );
}
