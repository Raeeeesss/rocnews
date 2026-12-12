import Link from 'next/link';
import { after } from 'next/server';
import { requireReader } from '@/lib/access';
import { notFound, permanentRedirect } from 'next/navigation';
import { isStaff } from '@/lib/auth';
import { getStoryBySlug, listStories, relatedStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import { CATEGORY_HREF, CATEGORY_LABELS } from '@/lib/sections';
import { formatDateTime, hostname, timeAgo } from '@/lib/format';
import { aiEnabled, aiKeyName, showPublisherImages, siteUrl } from '@/lib/env';
import { requestExplainer } from '@/lib/ai/enrich';
import Explainer, { StorySoFar } from '@/components/news/Explainer';
import VideoEmbed from '@/components/news/VideoEmbed';
import { videosForStory } from '@/lib/data/videos';
import BookmarkButton from '@/components/actions/BookmarkButton';
import FollowButton from '@/components/actions/FollowButton';
import LatestList from '@/components/news/LatestList';
import StoryCard from '@/components/news/StoryCard';
import StoryImage from '@/components/news/StoryImage';
import { AiBadge, MaturityBadge, SignalChips, VERIFICATION_META, VerificationBadge } from '@/components/news/Badges';
import { Notice, SectionHeader } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';
import { storyImage } from '@/lib/story-image';

// Writing a missing explainer after the page is sent can take the model a minute or two.
export const maxDuration = 300;

const TIER = {
  1: 'Primary source',
  2: 'Established publisher',
  3: 'Specialist / regional',
  4: 'Unverified source',
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story || story.redirectTo !== undefined) return { title: 'Story' };
  const synthesised = story.summary_method === 'ai' || story.summary_method === 'editor';
  return {
    title: story.headline,
    description: (story.why_it_matters || story.dek || '').slice(0, 200) || undefined,
    alternates: { canonical: `/story/${story.slug}` },
    // Extractive pages are mostly third-party excerpts: keep them out of search indexes.
    robots: synthesised && story.status === 'published' ? undefined : { index: false, follow: true },
    openGraph: {
      type: 'article',
      title: story.headline,
      publishedTime: new Date(story.first_published_at).toISOString(),
    },
    twitter: { card: 'summary_large_image' },
  };
}

function Block({ title, children }) {
  if (!children) return null;
  return (
    <>
      <h2>{title}</h2>
      <p>{children}</p>
    </>
  );
}

export default async function StoryPage({ params }) {
  const { slug } = await params;
  const story = await getStoryBySlug(slug);
  if (!story) notFound();
  if (story.redirectTo !== undefined) {
    if (story.redirectTo) permanentRedirect(`/story/${story.redirectTo}`);
    notFound();
  }
  const { user } = await requireReader(`/story/${slug}`);
  const [related, videos, latest] =
    story.status === 'published'
      ? await Promise.all([relatedStories(story, 6), videosForStory(story.id), listStories({ sort: 'latest', limit: 9, days: 1 })])
      : [[], [], []];
  const state = await userItemState(user?.id, {
    storyIds: [story.id, ...related.map((r) => r.id)],
    entityIds: story.entities.map((e) => e.id),
  });
  const synthesised = story.summary_method === 'ai' || story.summary_method === 'editor';
  const reasons = story.score_breakdown?.reasons || [];
  const lead = story.sources[0];
  const v = VERIFICATION_META[story.verification_status] || VERIFICATION_META.single_source;
  const img = storyImage(story);
  // No explainer yet: ask for one now, after this page is sent (written once, shown on the next visit).
  if (!story.explainer && story.status === 'published' && story.summary_method !== 'editor' && aiEnabled()) after(() => requestExplainer(story.id));
  // More pictures from the reports (publishers' own), when publisher images are shown.
  const gallery = showPublisherImages()
    ? [...new Map(story.sources.filter((s) => s.image_url && s.image_url !== story.image_url).map((s) => [s.image_url, s])).values()].slice(0, 3)
    : [];
  const jsonLd = synthesised
    ? {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: story.headline.slice(0, 110),
        datePublished: new Date(story.first_published_at).toISOString(),
        dateModified: new Date(story.updated_at).toISOString(),
        mainEntityOfPage: `${siteUrl()}/story/${story.slug}`,
        publisher: { '@type': 'Organization', name: 'RocNews' },
        isBasedOn: story.sources.slice(0, 5).map((s) => s.url),
      }
    : null;

  return (
    <article className="container-page pb-10 pt-6 sm:pt-8">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {/* Two columns; on wide screens three, like a newspaper story page: Latest | story | verification and related. */}
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[270px_minmax(0,1fr)_330px]">
        <div className="min-w-0 2xl:mx-auto 2xl:w-full 2xl:max-w-[900px]">
          <nav className="mb-3 flex flex-wrap items-center gap-x-2 text-[12.5px] font-bold uppercase tracking-[0.06em]" aria-label="Breadcrumb">
            <Link href={CATEGORY_HREF[story.category] || '/latest'} className="text-green hover:underline">
              {CATEGORY_LABELS[story.category] || story.category}
            </Link>
            {story.regions
              .filter((r) => r !== 'global')
              .map((r) => (
                <span key={r} className="inline-flex items-center gap-2">
                  <span className="text-line-2" aria-hidden>
                    |
                  </span>
                  <Link href={`/${r}`} className="text-green hover:underline">
                    {r}
                  </Link>
                </span>
              ))}
          </nav>

          {story.status === 'retracted' && (
            <div className="mb-4">
              <Notice tone="error">
                This story has been retracted by RocNews editors
                {story.correction_note ? `: ${story.correction_note}` : '.'}
              </Notice>
            </div>
          )}

          <h1 className="headline max-w-[820px] text-[32px] leading-[1.1] sm:text-[44px]">{story.headline}</h1>
          {synthesised && story.dek && <p className="mt-3 max-w-[760px] font-serif text-[20px] leading-[1.45] text-muted">{story.dek}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SignalChips signals={story.signals} isBreaking={story.breaking_now} max={4} />
            <VerificationBadge status={story.verification_status} count={story.publisher_count} />
            <MaturityBadge maturity={story.maturity} />
            <AiBadge method={story.summary_method} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line py-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted">
              <span>
                <time dateTime={new Date(story.first_published_at).toISOString()}>{formatDateTime(story.first_published_at)}</time>
              </span>
              {new Date(story.last_source_at) - new Date(story.first_published_at) > 30 * 60000 && (
                <>
                  <span className="text-line-2" aria-hidden>
                    |
                  </span>
                  <span>Updated {timeAgo(story.last_source_at)}</span>
                </>
              )}
              <span className="text-line-2" aria-hidden>
                |
              </span>
              <span>
                {story.source_count} report{story.source_count === 1 ? '' : 's'} from {story.publisher_count} publisher
                {story.publisher_count === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[13px]">
              <BookmarkButton itemType="story" itemId={story.id} initialSaved={state.bookmarks.has(`story:${story.id}`)} />
              <Link href={`/contact?kind=correction&item=story:${story.id}&page=${encodeURIComponent(`/story/${story.slug}`)}`} className="font-semibold text-muted hover:text-ink">
                Report an error
              </Link>
              {isStaff(user) && (
                <Link href={`/admin/editorial/${story.id}`} className="font-semibold text-green hover:underline">
                  Edit
                </Link>
              )}
            </div>
          </div>

          <figure className="mt-5">
            <StoryImage key={img.src} src={img.src} fallback={img.fallback} alt={img.representative ? '' : story.headline} ratio="16 / 9" priority />
            <figcaption className="mt-1.5 text-[12.5px] leading-snug text-muted">
              {img.representative ? (
                <>
                  Representative image.{' '}
                  <a href={img.photo.source} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                    Photo: {img.photo.author} / Wikimedia Commons
                  </a>
                  {', '}
                  {img.photo.licenseUrl ? (
                    <a href={img.photo.licenseUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                      {img.photo.license}
                    </a>
                  ) : (
                    img.photo.license
                  )}
                </>
              ) : (
                img.credit
              )}
            </figcaption>
          </figure>

          {story.correction_note && story.status !== 'retracted' && (
            <div className="mt-6">
              <Notice tone="info">
                <strong>
                  Correction
                  {story.corrected_at ? ` (${formatDateTime(story.corrected_at)})` : ''}:
                </strong>{' '}
                {story.correction_note}
              </Notice>
            </div>
          )}

          <div className="mt-7">
            {story.explainer ? (
              <Explainer x={story.explainer} model={story.ai_model} />
            ) : synthesised ? (
              <section className="prose-rn max-w-[680px]">
                <Block title="What happened">{story.what_happened || story.dek}</Block>
                <Block title="Why it matters">{story.why_it_matters}</Block>
                <Block title="Who is affected">{story.who_affected}</Block>
                <Block title="What happens next">{story.whats_next}</Block>
                {story.limitations && <Block title="What we don’t know yet">{story.limitations}</Block>}
                {story.summary_method === 'ai' && (
                  <p className="!font-sans !text-[13px] !text-muted">
                    Summary generated by AI ({story.ai_model || 'Claude'}) from the reports listed below. It may contain errors; the original reporting is authoritative.
                  </p>
                )}
              </section>
            ) : (
              <StorySoFar
                sources={story.sources}
                fallback={
                  <section className="prose-rn max-w-[680px]">
                    {story.excerpt || story.dek ? (
                      <blockquote className="border-l-[3px] border-ink pl-5">
                        <p className="!mb-2">{story.excerpt || story.dek}</p>
                        <footer className="text-[13px] text-muted">Excerpt from {story.excerpt_publisher || lead?.publisher || 'the original report'}</footer>
                      </blockquote>
                    ) : (
                      <p>The publisher did not provide a summary. Read the original reporting below.</p>
                    )}
                  </section>
                }
              />
            )}
            {!story.explainer && isStaff(user) && !aiEnabled() && (
              <p className="mt-5 max-w-[760px] border border-amber bg-amber-soft px-4 py-3 text-[13.5px] text-ink-2">
                Staff note: full A-to-Z explainers are switched off because no AI key is set ({aiKeyName()}).
              </p>
            )}
          </div>

          {videos.length > 0 && (
            <section aria-labelledby="watch" className="mt-10 max-w-[760px]">
              <h2 id="watch" className="mb-3 flex items-center gap-2 font-display text-[22px] font-black text-ink">
                <span className="grid h-8 w-8 place-items-center bg-red text-white" aria-hidden>
                  <Icon name="video" size={17} />
                </span>
                Watch
              </h2>
              {videos.map((v) => (
                <figure key={v.id} className="mb-5">
                  <VideoEmbed videoId={v.video_id} title={v.title} channel={v.channel} />
                  <figcaption className="mt-1.5 text-[13px] text-muted">
                    <span className="font-semibold text-ink">{v.title}</span> · Video: {v.channel} on YouTube
                  </figcaption>
                </figure>
              ))}
            </section>
          )}

          {gallery.length > 0 && (
            <section aria-labelledby="pictures" className="mt-10 max-w-[760px]">
              <h2 id="pictures" className="mb-3 flex items-center gap-2 font-display text-[22px] font-black text-ink">
                <Icon name="eye" size={18} className="text-red" /> Pictures from the reports
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {gallery.map((g) => (
                  <figure key={g.image_url}>
                    <StoryImage src={g.image_url} fallback={img.fallback} alt="" ratio="4 / 3" />
                    <figcaption className="mt-1 text-[11.5px] text-muted">Image: {g.publisher}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {lead && (
            <div className="mt-10 flex max-w-[760px] flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-4">
              <span className="text-[14px] text-muted">Want even more detail?</span>
              <a href={lead.url} target="_blank" rel="noopener noreferrer" className="btn-secondary h-10 !px-4 text-[14px]">
                Read the original at {lead.publisher} <Icon name="external" size={14} />
              </a>
            </div>
          )}

          <section className="mt-10 max-w-[760px]">
            <SectionHeader title="Sources" description="Every report we matched to this story, best source first." />
            <ol>
              {story.sources.map((s, i) => (
                <li key={s.url} className="flex items-start gap-3 border-b border-line py-3 last:border-0">
                  <span className="mt-0.5 w-6 shrink-0 text-[13px] font-bold text-faint">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="headline text-[16.5px] leading-snug hover:underline">
                      {s.title}
                    </a>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                      <span className="font-semibold text-ink-2">{s.publisher}</span>
                      <span className="text-line-2" aria-hidden>
                        |
                      </span>
                      <span>{hostname(s.url)}</span>
                      {s.published_at && (
                        <>
                          <span className="text-line-2" aria-hidden>
                            |
                          </span>
                          <span>{timeAgo(s.published_at)}</span>
                        </>
                      )}
                      <span className="text-line-2" aria-hidden>
                        |
                      </span>
                      <span className={`font-bold uppercase tracking-[0.05em] ${s.tier === 1 ? 'text-green' : s.tier >= 4 ? 'text-amber' : 'text-ink-2'}`}>{TIER[s.tier]}</span>
                    </div>
                    {s.attribution && <div className="mt-1 text-[12px] text-muted">{s.attribution}</div>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {story.versions.length > 0 && (
            <section className="mt-8 max-w-[760px]">
              <SectionHeader title="Update history" />
              <ul className="space-y-1 text-[13.5px] text-muted">
                {story.versions.map((ver) => (
                  <li key={ver.version}>
                    {formatDateTime(ver.created_at)} — {ver.change_note || 'Edited'}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="section-rule">
            <h2 className="text-[15px] font-extrabold uppercase tracking-[0.05em]">How verified is this?</h2>
            <div className="mt-2">
              <VerificationBadge status={story.verification_status} count={story.publisher_count} />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{v.help}</p>
            {reasons.length > 0 && (
              <>
                <h3 className="mt-4 text-[13px] font-bold">Why it’s ranked here</h3>
                <ul className="mt-1.5 space-y-1 text-[13px] text-ink-2">
                  {reasons.map((r) => (
                    <li key={r} className="flex gap-2">
                      <Icon name="check" size={14} className="mt-0.5 shrink-0 text-green" />
                      {r}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href="/methodology" className="mt-3 inline-block text-[13px] font-semibold text-green hover:underline">
              How RocNews verifies and ranks →
            </Link>
          </section>

          {story.entities.length > 0 && (
            <section>
              <SectionHeader title="In this story" />
              <ul className="space-y-2">
                {story.entities.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <Link href={`/topics/${e.slug}`} className="text-[15px] font-semibold hover:underline">
                      {e.name}
                    </Link>
                    <FollowButton entityId={e.id} name={e.name} initialFollowing={state.follows.has(e.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {related.length > 0 && (
            <section>
              <SectionHeader title="Related" />
              {related.map((r) => (
                <StoryCard key={r.id} story={r} variant="thumb" saved={state.bookmarks.has(`story:${r.id}`)} />
              ))}
            </section>
          )}
        </aside>

        {latest.length > 0 && (
          <aside className="hidden 2xl:order-first 2xl:block" aria-label="Latest news">
            <LatestList stories={latest} excludeId={story.id} className="sticky top-4" />
          </aside>
        )}
      </div>
    </article>
  );
}
