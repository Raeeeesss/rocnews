import Link from '@/components/ui/Link';
import { CATEGORY_HREF, CATEGORY_LABELS } from '@/lib/sections';
import { newsAgo, timeAgo } from '@/lib/format';
import { storyImage } from '@/lib/story-image';
import BookmarkButton from '@/components/actions/BookmarkButton';
import StoryImage from './StoryImage';
import { SignalChips, VerificationBadge } from './Badges';

/** Small capitals above the headline: the section, then any signal (Breaking, Free credits…). */
export function Kicker({ story, showCategory = true, max = 2, size = 'sm' }) {
  const label = CATEGORY_LABELS[story.category] || story.category;
  const hasSignals = story.is_breaking || story.signals?.length > 0;
  if (!showCategory && !hasSignals) return null;
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {showCategory && (
        <Link href={CATEGORY_HREF[story.category] || '/'} className={`relative z-10 font-bold uppercase tracking-[0.07em] text-red hover:underline ${size === 'lg' ? 'text-[12.5px]' : 'text-[11.5px]'}`}>
          {label}
        </Link>
      )}
      {showCategory && hasSignals && <span className="text-[11px] text-line-2" aria-hidden>|</span>}
      {hasSignals && <SignalChips signals={story.signals} isBreaking={story.is_breaking} max={max} size={size} />}
    </div>
  );
}

/** "4h ago | The Verge +3 | Corroborated by 4" */
export function StoryMeta({ story, verification = true, className = '' }) {
  const at = story.first_published_at;
  const pubs = story.publishers || [];
  return (
    <div className={`meta flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 ${className}`}>
      <time dateTime={new Date(at).toISOString()} title={timeAgo(at)}>
        {newsAgo(at)}
      </time>
      {pubs.length > 0 && (
        <>
          <span className="text-line-2" aria-hidden>|</span>
          <span className="min-w-0 truncate">
            {pubs[0]}
            {pubs.length > 1 ? ` +${pubs.length - 1}` : ''}
          </span>
        </>
      )}
      {verification && story.verification_status && story.verification_status !== 'single_source' && (
        <>
          <span className="text-line-2" aria-hidden>|</span>
          <VerificationBadge status={story.verification_status} count={story.publisher_count} />
        </>
      )}
    </div>
  );
}

function Reasons({ reasons }) {
  if (!reasons?.length) return null;
  return <p className="mt-1.5 text-[12.5px] font-medium text-green">Why you’re seeing this: {reasons.join(' · ')}</p>;
}

/** The story's own picture, or nothing when it has none (never an unrelated one). */
function Picture({ story, ratio, priority, sizes, className = '' }) {
  const img = storyImage(story);
  if (!img) return null;
  return <StoryImage key={img.src} src={img.src} ratio={ratio} priority={priority} sizes={sizes} className={className} />;
}

/**
 * A story on a news page. Every variant except `compact`, `text` and `brief`
 * shows the story's own picture when it has one.
 *  lead    — top story: big picture, large serif headline, standfirst
 *  card    — picture on top, headline under it (grids)
 *  row     — headline and standfirst on the left, picture on the right (lists)
 *  thumb   — small picture on the left, headline on the right (side columns)
 *  text    — headline and standfirst, no picture
 *  compact — headline and time only
 *  front   — front-page centre: headline, standfirst, then a big picture
 *  side    — front-page side column: label and headline (picture on small screens)
 *  brief   — label and headline only, for the row under the lead
 */
export default function StoryCard({ story, variant = 'row', saved = false, reasons = null, showCategory = true, priority = false, showSave = true }) {
  const href = `/story/${story.slug}`;
  const title = (cls) => (
    <Link href={href} className={`after:absolute after:inset-0 hover:underline decoration-1 underline-offset-[3px] ${cls || ''}`}>
      {story.headline}
    </Link>
  );

  if (variant === 'compact') {
    return (
      <article className="relative border-b border-line py-3 last:border-0">
        <h3 className="headline text-[16.5px] leading-snug">{title()}</h3>
        <StoryMeta story={story} verification={false} className="mt-1" />
      </article>
    );
  }

  if (variant === 'text') {
    return (
      <article className="relative">
        <Kicker story={story} showCategory={showCategory} />
        <h3 className="headline text-[22px] leading-[1.2] sm:text-[24px]">{title()}</h3>
        {story.dek && <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-muted">{story.dek}</p>}
        <StoryMeta story={story} className="mt-2" />
      </article>
    );
  }

  // Front page centre, as The Indian Express sets it: headline and standfirst first, then a big picture.
  if (variant === 'front') {
    return (
      <article className="relative">
        <Kicker story={story} showCategory={showCategory} size="lg" />
        <h2 className="headline text-[27px] leading-[1.18] sm:text-[34px] lg:text-[36px]">{title()}</h2>
        {story.dek && <p className="mt-2.5 line-clamp-3 font-sans text-[16px] leading-relaxed text-ink-2">{story.dek}</p>}
        <Picture story={story} ratio="16 / 9" priority={priority} sizes="(min-width: 1024px) 46vw, 100vw" className="mt-4" />
        <div className="relative z-10 mt-2.5 flex items-center justify-between gap-3">
          <StoryMeta story={story} />
          {showSave && <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />}
        </div>
      </article>
    );
  }

  // Side column of the front page: label and headline; a small picture on phones and tablets.
  if (variant === 'side') {
    return (
      <article className="relative flex gap-3 border-b border-line py-3.5 first:pt-0 last:border-0">
        <div className="min-w-0 flex-1">
          <Kicker story={story} showCategory={showCategory} max={1} />
          <h3 className="headline text-[17px] leading-[1.35]">{title()}</h3>
          <StoryMeta story={story} verification={false} className="mt-1.5" />
        </div>
        <Picture story={story} ratio="4 / 3" sizes="120px" className="w-[96px] shrink-0 self-start sm:w-[120px] lg:hidden 2xl:block 2xl:w-[104px]" />
      </article>
    );
  }

  // Small headline under the lead (three across on wide screens).
  if (variant === 'brief') {
    return (
      <article className="relative">
        <Kicker story={story} showCategory={showCategory} max={1} />
        <h3 className="headline text-[15.5px] leading-[1.38]">{title()}</h3>
      </article>
    );
  }

  if (variant === 'lead') {
    return (
      <article className="relative">
        <Picture story={story} ratio="16 / 9" priority={priority} sizes="(min-width: 1024px) 62vw, 100vw" />
        <div className="mt-3.5">
          <Kicker story={story} showCategory={showCategory} size="lg" />
          <h2 className="headline text-[28px] leading-[1.12] sm:text-[36px]">{title()}</h2>
          {story.dek && <p className="mt-2.5 line-clamp-3 text-[16.5px] leading-relaxed text-ink-2">{story.dek}</p>}
          <div className="relative z-10 mt-3 flex items-center justify-between gap-3">
            <StoryMeta story={story} />
            {showSave && <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />}
          </div>
          <Reasons reasons={reasons} />
        </div>
      </article>
    );
  }

  if (variant === 'card') {
    return (
      <article className="relative">
        <Picture story={story} ratio="16 / 9" priority={priority} sizes="(min-width: 1024px) 24vw, (min-width: 640px) 48vw, 100vw" />
        <div className="mt-2.5">
          <Kicker story={story} showCategory={showCategory} max={1} />
          <h3 className="headline text-[18px] leading-[1.25]">{title()}</h3>
          {story.dek && <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-muted">{story.dek}</p>}
          <StoryMeta story={story} verification={false} className="mt-2" />
          <Reasons reasons={reasons} />
        </div>
      </article>
    );
  }

  if (variant === 'thumb') {
    return (
      <article className="relative flex gap-3 border-b border-line py-3 last:border-0">
        <Picture story={story} ratio="4 / 3" sizes="112px" className="w-[96px] shrink-0 self-start sm:w-[112px]" />
        <div className="min-w-0 flex-1">
          <h3 className="headline text-[16px] leading-snug">{title()}</h3>
          <StoryMeta story={story} verification={false} className="mt-1" />
        </div>
      </article>
    );
  }

  // row
  return (
    <article className="relative flex gap-4 border-b border-line py-4 last:border-0 sm:gap-5">
      <div className="min-w-0 flex-1">
        <Kicker story={story} showCategory={showCategory} />
        <h3 className="headline text-[18px] leading-snug sm:text-[20px]">{title()}</h3>
        {story.dek && (
          <div className="hidden sm:block">
            <p className="mt-1.5 line-clamp-2 text-[14.5px] leading-relaxed text-muted">{story.dek}</p>
          </div>
        )}
        <div className="relative z-10 mt-2 flex items-center justify-between gap-3">
          <StoryMeta story={story} />
          {showSave && <BookmarkButton itemType="story" itemId={story.id} initialSaved={saved} compact />}
        </div>
        <Reasons reasons={reasons} />
      </div>
      <Picture story={story} ratio="3 / 2" sizes="(min-width: 640px) 200px, 112px" className="w-[112px] shrink-0 self-start sm:w-[200px]" />
    </article>
  );
}
