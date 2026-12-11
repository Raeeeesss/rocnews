import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { listStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import StoryCard from './StoryCard';
import { EmptyState, PageHeader, Pagination, pageNumber } from '@/components/ui/Primitives';

const PER_PAGE = 24;

/** Shared template for section pages (World, India, AI, …): Top/Latest toggle + pagination. */
export default async function SectionFeed({ section, basePath, searchParams, aside = null, before = null }) {
  const sp = await searchParams;
  const page = pageNumber(sp);
  const sort = section.sort === 'latest' ? 'latest' : sp?.sort === 'latest' ? 'latest' : 'hot';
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
  const user = await getCurrentUser();
  const state = await userItemState(user?.id, { storyIds: list.map((s) => s.id) });
  const saved = (id) => state.bookmarks.has(`story:${id}`);
  const [lead, ...rest] = page === 1 && sort === 'hot' ? list : [null, ...list];

  return (
    <>
      <PageHeader kicker={section.kicker || 'Section'} title={section.title} description={section.description}>
        {section.sort !== 'latest' && (
          <div className="inline-flex rounded-full border border-line bg-card p-1 text-[13px] font-semibold" role="tablist" aria-label="Sort">
            <Link role="tab" aria-selected={sort === 'hot'} href={basePath} className={`rounded-full px-3 py-1 ${sort === 'hot' ? 'bg-ink text-paper' : 'text-ink-2'}`}>
              Most important
            </Link>
            <Link role="tab" aria-selected={sort === 'latest'} href={`${basePath}?sort=latest`} className={`rounded-full px-3 py-1 ${sort === 'latest' ? 'bg-ink text-paper' : 'text-ink-2'}`}>
              Latest
            </Link>
          </div>
        )}
      </PageHeader>
      <div className="container-page py-6">
        {before}
        <div className={aside ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]' : ''}>
          <div className="min-w-0">
            {!list.length ? (
              <EmptyState title="No stories here yet">Sources for this section are checked every 15–60 minutes. Try the Latest view or come back soon.</EmptyState>
            ) : (
              <>
                {lead && <StoryCard story={lead} variant="lead" saved={saved(lead.id)} />}
                {lead && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {rest.slice(0, 4).map((s) => (
                      <StoryCard key={s.id} story={s} saved={saved(s.id)} />
                    ))}
                  </div>
                )}
                <div className="mt-2">
                  {(lead ? rest.slice(4) : rest).map((s) => (
                    <StoryCard key={s.id} story={s} variant="row" saved={saved(s.id)} />
                  ))}
                </div>
                <Pagination page={page} hasNext={hasNext} basePath={basePath} params={sort === 'latest' && section.sort !== 'latest' ? { sort: 'latest' } : {}} />
              </>
            )}
          </div>
          {aside && <aside className="space-y-8">{aside}</aside>}
        </div>
      </div>
    </>
  );
}
