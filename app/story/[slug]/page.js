import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { notFound, permanentRedirect } from 'next/navigation';
import { isStaff } from '@/lib/auth';
import { getStoryBySlug, relatedStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import { CATEGORY_HREF, CATEGORY_LABELS } from '@/lib/sections';
import { formatDateTime, hostname, timeAgo } from '@/lib/format';
import { siteUrl } from '@/lib/env';
import BookmarkButton from '@/components/actions/BookmarkButton';
import FollowButton from '@/components/actions/FollowButton';
import StoryCard from '@/components/news/StoryCard';
import { AiBadge, MaturityBadge, SignalChips, VERIFICATION_META, VerificationBadge } from '@/components/news/Badges';
import { Notice, SectionHeader } from '@/components/ui/Primitives';
import Icon, { CategoryGlyph } from '@/components/ui/Icon';

const TIER = { 1: 'Primary source', 2: 'Established publisher', 3: 'Specialist / regional', 4: 'Unverified source' };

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
    openGraph: { type: 'article', title: story.headline, publishedTime: new Date(story.first_published_at).toISOString() },
  };
}

function Block({ title, children }) {
  if (!children) return null;
  return (
    <div>
      <h3 className="kicker mb-1.5 !text-ink-2">{title}</h3>
      <p className="text-[15.5px] leading-relaxed text-ink">{children}</p>
    </div>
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
  const related = story.status === 'published' ? await relatedStories(story, 6) : [];
  const state = await userItemState(user?.id, { storyIds: [story.id, ...related.map((r) => r.id)], entityIds: story.entities.map((e) => e.id) });
  const synthesised = story.summary_method === 'ai' || story.summary_method === 'editor';
  const reasons = story.score_breakdown?.reasons || [];
  const lead = story.sources[0];
  const v = VERIFICATION_META[story.verification_status] || VERIFICATION_META.single_source;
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
    <article className="container-page py-6">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 max-w-[720px]">
          <nav className="mb-4 flex items-center gap-1 text-[13px] font-semibold text-muted" aria-label="Breadcrumb">
            <Link href={CATEGORY_HREF[story.category] || '/latest'} className="inline-flex items-center gap-2 hover:text-green">
              <CategoryGlyph category={story.category} size={24} />
              {CATEGORY_LABELS[story.category] || story.category}
            </Link>
            {story.regions.filter((r) => r !== 'global').map((r) => (
              <span key={r}>
                {' · '}
                <Link href={`/${r}`} className="capitalize hover:text-green">
                  {r}
                </Link>
              </span>
            ))}
          </nav>

          {story.status === 'retracted' && (
            <div className="mb-4">
              <Notice tone="error">This story has been retracted by RocNews editors{story.correction_note ? `: ${story.correction_note}` : '.'}</Notice>
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <SignalChips signals={story.signals} isBreaking={story.breaking_now} max={4} />
            <VerificationBadge status={story.verification_status} count={story.publisher_count} />
            <MaturityBadge maturity={story.maturity} />
            <AiBadge method={story.summary_method} />
          </div>
          <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight sm:text-[36px]">{story.headline}</h1>

          <div className="mono mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
            <span>
              First reported <time dateTime={new Date(story.first_published_at).toISOString()}>{formatDateTime(story.first_published_at)}</time>
            </span>
            {new Date(story.last_source_at) - new Date(story.first_published_at) > 30 * 60000 && <span>· Updated {timeAgo(story.last_source_at)}</span>}
            <span>
              · {story.source_count} report{story.source_count === 1 ? '' : 's'} from {story.publisher_count} publisher{story.publisher_count === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {lead && (
              <a href={lead.url} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Read at {lead.publisher} <Icon name="external" size={14} />
              </a>
            )}
            <BookmarkButton itemType="story" itemId={story.id} initialSaved={state.bookmarks.has(`story:${story.id}`)} />
            <Link href={`/contact?kind=correction&item=story:${story.id}&page=${encodeURIComponent(`/story/${story.slug}`)}`} className="btn-ghost text-[12.5px]">
              Report an error
            </Link>
            {isStaff(user) && (
              <Link href={`/admin/editorial/${story.id}`} className="btn-ghost text-[12.5px] text-green">
                Edit
              </Link>
            )}
          </div>

          {story.correction_note && story.status !== 'retracted' && (
            <div className="mt-5">
              <Notice tone="info">
                <strong>Correction{story.corrected_at ? ` (${formatDateTime(story.corrected_at)})` : ''}:</strong> {story.correction_note}
              </Notice>
            </div>
          )}

          <section className="mt-6 space-y-5 border-t border-line pt-6">
            {synthesised ? (
              <>
                <Block title="What happened">{story.what_happened || story.dek}</Block>
                <Block title="Why it matters">{story.why_it_matters}</Block>
                <Block title="Who is affected">{story.who_affected}</Block>
                <Block title="What happens next">{story.whats_next}</Block>
                {story.limitations && (
                  <div className="rounded-xl bg-paper-2 p-4">
                    <h3 className="kicker mb-1 !text-ink-2">What we don’t know yet</h3>
                    <p className="text-[14px] leading-relaxed text-ink-2">{story.limitations}</p>
                  </div>
                )}
                {story.summary_method === 'ai' && (
                  <p className="text-[12px] text-muted">
                    Summary generated by AI ({story.ai_model || 'Claude'}) from the reports listed below, then checked automatically for citations. It may contain errors — the original reporting is authoritative.
                  </p>
                )}
              </>
            ) : (
              <>
                {story.excerpt || story.dek ? (
                  <blockquote className="border-l-4 border-line-2 pl-4">
                    <p className="text-[16px] leading-relaxed text-ink-2">{story.excerpt || story.dek}</p>
                    <footer className="mt-2 text-[12.5px] text-muted">— Excerpt from {story.excerpt_publisher || lead?.publisher || 'the original report'}</footer>
                  </blockquote>
                ) : (
                  <p className="text-[15px] text-muted">The publisher did not provide a summary. Read the original reporting below.</p>
                )}
                <p className="text-[12.5px] text-muted">RocNews shows a short attributed excerpt and links to the full reporting. A structured summary (what happened, why it matters, what’s next) is produced for the most important stories.</p>
              </>
            )}
          </section>

          <section className="mt-8">
            <SectionHeader title="Sources" icon="layers" description="Every report we matched to this story, best source first." />
            <ol className="card divide-y divide-line">
              {story.sources.map((s, i) => (
                <li key={s.url} className="flex items-start gap-3 p-3.5">
                  <span className="mono mt-0.5 w-5 shrink-0 text-[12px] font-bold text-faint">{String(i + 1).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[14.5px] font-semibold leading-snug hover:text-green">
                      {s.title}
                    </a>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                      <span className="font-semibold text-ink-2">{s.publisher}</span>
                      <span>· {hostname(s.url)}</span>
                      {s.published_at && <span>· {timeAgo(s.published_at)}</span>}
                      <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${s.tier === 1 ? 'bg-green-soft text-green' : s.tier >= 4 ? 'bg-amber-soft text-amber' : 'bg-paper-2 text-ink-2'}`}>{TIER[s.tier]}</span>
                    </div>
                    {s.attribution && <div className="mt-1 text-[11.5px] text-muted">{s.attribution}</div>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {story.versions.length > 0 && (
            <section className="mt-8">
              <SectionHeader title="Update history" />
              <ul className="space-y-1 text-[13px] text-muted">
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
          <section className="card p-4">
            <h2 className="flex items-center gap-2 text-[14.5px] font-bold">
              <Icon name="shield" size={16} className="text-green" /> How verified is this?
            </h2>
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
            <Link href="/methodology" className="mt-3 inline-block text-[12.5px] font-semibold text-green hover:underline">
              How RocNews verifies and ranks →
            </Link>
          </section>

          {story.entities.length > 0 && (
            <section>
              <SectionHeader title="In this story" />
              <ul className="space-y-2">
                {story.entities.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <Link href={`/topics/${e.slug}`} className="text-[14px] font-semibold hover:text-green">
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
                <StoryCard key={r.id} story={r} variant="compact" saved={state.bookmarks.has(`story:${r.id}`)} />
              ))}
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
