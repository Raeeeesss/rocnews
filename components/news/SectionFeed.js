import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import StoryCard from './StoryCard';
import { EmptyState, LiveBadge, PageHeader, Pagination, pageNumber } from '@/components/ui/Primitives';
import { pictureFirst } from '@/lib/story-image';

const PER_PAGE = 30;

/**
 * Shared template for section pages (AI, Apps, India…).
 * Page 1 of "Most important" opens like a newspaper section front: a lead story with a
 * big picture and two pictured stories beside it, then a list of stories with
 * thumbnails on the right. "Newest" is a plain time-ordered list.
 */
export default async function SectionFeed({ section, basePath, searchParams, aside = null, before = null }) {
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
  const front = page === 1 && sort === 'hot' && list.length >= 4;
  const [lead, second, third, ...rest] = front ? pictureFirst(list) : [null, null, null, ...list];
  const single = section.categories?.length === 1;

  return (
    <>
      <PageHeader kicker={live ? null : section.kicker || 'Section'} title={section.title} description={section.description}>
        {live ? (
          <LiveBadge label="Updating every few minutes" />
        ) : (
          <nav className="flex items-center gap-5" aria-label="Sort stories">
            <Link href={basePath} className="chip" aria-current={sort === 'hot' ? 'page' : undefined}>
              Most important
            </Link>
            <Link href={`${basePath}?sort=latest`} className="chip" aria-current={sort === 'latest' ? 'page' : undefined}>
              Newest
            </Link>
          </nav>
        )}
      </PageHeader>
      <div className="container-page py-6">
        {before}
        {!list.length ? (
          <EmptyState title="No stories here yet">Sources for this section are checked every 10–30 minutes. Try the Newest view or come back soon.</EmptyState>
        ) : (
          <>
            {front && (
              <div className="grid gap-x-8 gap-y-6 border-b border-line pb-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <StoryCard story={lead} variant="lead" saved={saved(lead.id)} showCategory={!single} priority />
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:border-l lg:border-line lg:pl-8">
                  <StoryCard story={second} variant="card" saved={saved(second.id)} showCategory={!single} />
                  <StoryCard story={third} variant="card" saved={saved(third.id)} showCategory={!single} />
                </div>
              </div>
            )}
            <div className={aside ? 'grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]' : 'max-w-[860px] xl:max-w-none'}>
              <div className="min-w-0">
                <div className={aside ? '2xl:grid 2xl:grid-cols-2 2xl:gap-x-10' : 'xl:grid xl:grid-cols-2 xl:gap-x-10'}>
                  {rest.map((s) => (
                    <StoryCard key={s.id} story={s} variant="row" saved={saved(s.id)} showCategory={!single} />
                  ))}
                </div>
                <Pagination page={page} hasNext={hasNext} basePath={basePath} params={sort === 'latest' && !live ? { sort: 'latest' } : {}} />
              </div>
              {aside && <aside className="hidden space-y-8 pt-4 lg:block">{aside}</aside>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
