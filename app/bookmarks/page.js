import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { listBookmarks, listCollections } from '@/lib/data/user';
import { formatDate } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import AddToCollection from '@/components/actions/AddToCollection';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';
import StoryImage from '@/components/news/StoryImage';
import { storyImage } from '@/lib/story-image';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Bookmarks', robots: { index: false } };

const TABS = [
  ['', 'All'],
  ['story', 'Stories'],
  ['opportunity', 'Opportunities'],
  ['discovery', 'Tools & papers'],
];

export default async function BookmarksPage({ searchParams }) {
  const { user } = await requireReader('/bookmarks', { signedIn: true });
  const sp = await searchParams;
  const type = TABS.some(([v]) => v === sp.type) ? sp.type : '';
  const [all, collections] = await Promise.all([listBookmarks(user.id), listCollections(user.id)]);
  const items = type ? all.filter((b) => b.item_type === type) : all;
  return (
    <>
      <PageHeader kicker="Your library" title="Bookmarks" description="Everything you have saved. Organise items into collections.">
        <Link href="/collections" className="btn-secondary">Collections</Link>
      </PageHeader>
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="Keep things organised">
            <p>Group saved stories, programmes and tools into collections, for example “Apply this month” or “AI tools to try”.</p>
            <p>
              <Link href="/collections" className="link">Your collections</Link>
            </p>
          </AsideBox>
        }
      >
        <nav className="scrollbar-none mb-2 flex gap-5 overflow-x-auto border-b border-line" aria-label="Type">
          {TABS.map(([v, l]) => (
            <Link key={l} href={v ? `/bookmarks?type=${v}` : '/bookmarks'} aria-current={type === v ? 'page' : undefined} className="chip -mb-px">
              {l} <span className="font-normal text-faint">{v ? all.filter((b) => b.item_type === v).length : all.length}</span>
            </Link>
          ))}
        </nav>
        {!items.length ? (
          <EmptyState title="No bookmarks yet">Use the bookmark icon on any story, opportunity, tool or paper to save it here.</EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((b) => {
              const href = b.item_type === 'story' ? `/story/${b.slug}` : b.item_type === 'opportunity' ? `/opportunities/${b.slug}` : b.external_url;
              const gone = !b.title;
              return (
                <li key={`${b.item_type}:${b.item_id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  {b.item_type === 'story' && !gone && (() => {
                    const img = storyImage({ id: b.story_id, category: b.story_category, image_url: b.image_url, image_credit: b.image_credit, image_kind: b.image_kind });
                    return <StoryImage key={img.src} src={img.src} fallback={img.fallback} ratio="3 / 2" className="w-[96px] shrink-0 sm:w-[132px]" />;
                  })()}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-green">
                      {b.item_type === 'discovery' ? b.subtype : b.item_type}
                      {b.opp_status && <StatusPill status={b.opp_status} />}
                    </div>
                    {gone ? (
                      <span className="text-[15px] text-muted">This item is no longer available.</span>
                    ) : b.item_type === 'discovery' ? (
                      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="headline text-[18px] leading-snug hover:underline">{b.title}</a>
                    ) : (
                      <Link href={href} className="headline text-[18px] leading-snug hover:underline">{b.title}</Link>
                    )}
                    <div className="mt-0.5 text-[12px] text-muted">Saved {formatDate(b.created_at)}</div>
                  </div>
                  {!gone && <AddToCollection collections={collections} itemType={b.item_type} itemId={b.item_id} />}
                  <BookmarkButton itemType={b.item_type} itemId={b.item_id} initialSaved compact />
                </li>
              );
            })}
          </ul>
        )}
      </SideLayout>
    </>
  );
}
