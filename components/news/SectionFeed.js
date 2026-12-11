import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { listStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import StoryCard from './StoryCard';
import SectionChips from '@/components/site/SectionChips';
import { CategoryGlyph } from '@/components/ui/Icon';
import { EmptyState, LiveBadge, PageHeader, Pagination, pageNumber } from '@/components/ui/Primitives';

const PER_PAGE = 30;

/** Shared template for section pages (Live, AI, Apps, India…): Top/Latest toggle + pagination. */
export default async function SectionFeed({ section, basePath, searchParams, aside = null, before = null, glyph = null }) {
  const sp = await searchParams;
  const { user } = await requireReader(basePath);
  const page = pageNumber(sp);
  const live = section.sort === 'latest';
  const sort = live ? 'latest' : sp?.sort === 'latest' ? 'latest' : 'hot';
  const stories = await listStories({
    categories: section.categories || null,
    excludeCategories: section.excludeCategories || null,
    region: section.region || null,
    sort,
    days: sort === 'latest' ? 7 : 4,
    limit: PER_PAGE + 1,
    offset: (page - 1) * PER_PAGE,
  });
  const hasNext = stories.length > PER_PAGE;
  const list = stories.slice(0, PER_PAGE);
  const state = await userItemState(user?.id, { storyIds: list.map((s) => s.id) });
  const saved = (id) => state.bookmarks.has(`story:${id}`);
  const [lead, ...rest] = page === 1 && sort === 'hot' ? list : [null, ...list];
  const single = section.categories?.length === 1;

  return (
    <>
      <PageHeader
        kicker={live ? null : section.kicker || 'Section'}
        title={section.title}
        description={section.description}
        chips={<SectionChips />}
        glyph={glyph || (single ? <CategoryGlyph category={section.categories[0]} size={44} className="hidden sm:inline-flex" /> : null)}
      >
        {live ? (
          <LiveBadge label="Updating every few minutes" />
        ) : (
          <div className="inline-flex rounded-full border border-line bg-card p-1 text-[13px] font-semibold" role="tablist" aria-label="Sort">
            <Link role="tab" aria-selected={sort === 'hot'} href={basePath} className={`rounded-full px-3 py-1 transition-colors ${sort === 'hot' ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'}`}>
              Most important
            </Link>
            <Link role="tab" aria-selected={sort === 'latest'} href={`${basePath}?sort=latest`} className={`rounded-full px-3 py-1 transition-colors ${sort === 'latest' ? 'bg-ink text-paper' : 'text-ink-2 hover:text-ink'}`}>
              Latest
            </Link>
          </div>
        )}
      </PageHeader>
      <div className="container-page py-5">
        {before}
        <div className={aside ? 'grid gap-8 xl:grid-cols-[minmax(0,1fr)_290px]' : ''}>
          <div className="min-w-0">
            {!list.length ? (
              <EmptyState title="No stories here yet" icon="live">
                Sources for this section are checked every 10–30 minutes. Try the Latest view or come back soon.
              </EmptyState>
            ) : (
              <>
                {lead && <StoryCard story={lead} variant="lead" saved={saved(lead.id)} showCategory={!single} />}
                <div className={lead ? 'mt-3' : ''}>
                  {rest.map((s) => (
                    <StoryCard key={s.id} story={s} saved={saved(s.id)} showCategory={!single} />
                  ))}
                </div>
                <Pagination page={page} hasNext={hasNext} basePath={basePath} params={sort === 'latest' && !live ? { sort: 'latest' } : {}} />
              </>
            )}
          </div>
          {aside && <aside className="hidden space-y-8 xl:block">{aside}</aside>}
        </div>
      </div>
    </>
  );
}
