import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listStories, listStoriesUncached } from '@/lib/data/stories';
import { getPreferences, userItemState } from '@/lib/data/user';
import { CATEGORY_SLUGS } from '@/lib/sections';
import StoryCard from './StoryCard';
import LiveUpdates from './LiveUpdates';
import { EmptyState, LiveBadge, PageHeader, Pagination, pageNumber } from '@/components/ui/Primitives';
import { pictureFirst } from '@/lib/story-image';

const PER_PAGE = 30;

/**
 * Shared template for section pages (AI, Apps, India…).
 * Page 1 of "Most important" opens like a newspaper section front: a lead story with a
 * big picture and two pictured stories beside it, then a list of stories with
 * thumbnails on the right. "Newest" is a plain time-ordered list.
 *
 * Latest (section.sort === 'latest'): every story, newest first, in the
 * reader's topics (the set-up promises news only from them; "All topics" shows
 * the rest too). It updates itself: every 30 seconds it asks whether new stories
 * came in; at the top of the page they appear by themselves, further down a bar
 * offers them (LiveUpdates, the same as Home).
 */
export default async function SectionFeed({ section, basePath, searchParams, aside = null, before = null }) {
  const sp = await searchParams;
  const { user } = await requireReader(basePath);
  const page = pageNumber(sp);
  const live = section.sort === 'latest';
  const sort = live ? 'latest' : sp?.sort === 'latest' ? 'latest' : 'hot';
  const renderedAt = new Date().toISOString();
  // Latest follows the reader's topics (all topics ticked = no filter), unless they asked for all.
  const prefs = live && user ? await getPreferences(user.id) : null;
  const chosen = (prefs?.interests || []).filter((c) => CATEGORY_SLUGS.includes(c));
  const mine = chosen.length && chosen.length < CATEGORY_SLUGS.length ? chosen : null;
  const everything = sp?.all === '1';
  const topics = live && mine && !everything ? mine : null;
  // Latest's first page reads the database directly: the shared cache can be a few seconds
  // behind while a fetch job runs, and a refresh for a story counted as new must show it.
  const read = live && page === 1 ? listStoriesUncached : listStories;
  const stories = await read({
    categories: section.categories || topics,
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
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <LiveBadge label="Updates by itself" />
            {mine && (
              <nav className="flex items-center gap-5" aria-label="Which stories">
                <Link href={basePath} className="chip" aria-current={!everything ? 'page' : undefined}>
                  Your topics
                </Link>
                <Link href={`${basePath}?all=1`} className="chip" aria-current={everything ? 'page' : undefined}>
                  All topics
                </Link>
              </nav>
            )}
          </div>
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
        {live && page === 1 && <LiveUpdates key={renderedAt} since={renderedAt} topics={topics} />}
        {before}
        {!list.length ? (
          live ? (
          <EmptyState title="No stories here yet">
            {topics ? 'Nothing new in your topics in the last 7 days. See All topics, or come back soon.' : 'New stories appear here the moment RocNews has them.'}
          </EmptyState>
        ) : (
          <EmptyState title="No stories here yet">Sources for this section are checked every 10–30 minutes. Try the Newest view or come back soon.</EmptyState>
        )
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
                <Pagination page={page} hasNext={hasNext} basePath={basePath} params={sort === 'latest' && !live ? { sort: 'latest' } : everything ? { all: '1' } : {}} />
              </div>
              {aside && <aside className="hidden space-y-8 pt-4 lg:block">{aside}</aside>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
