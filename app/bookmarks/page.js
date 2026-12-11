import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { listBookmarks, listCollections } from '@/lib/data/user';
import { formatDate } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import AddToCollection from '@/components/actions/AddToCollection';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';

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
      <div className="container-page py-6">
        <div className="mb-5 flex gap-2">
          {TABS.map(([v, l]) => (
            <Link key={l} href={v ? `/bookmarks?type=${v}` : '/bookmarks'} className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${type === v ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink-2'}`}>
              {l} <span className="opacity-60">{v ? all.filter((b) => b.item_type === v).length : all.length}</span>
            </Link>
          ))}
        </div>
        {!items.length ? (
          <EmptyState title="No bookmarks yet">Use the bookmark icon on any story, opportunity, tool or paper to save it here.</EmptyState>
        ) : (
          <ul className="card divide-y divide-line">
            {items.map((b) => {
              const href = b.item_type === 'story' ? `/story/${b.slug}` : b.item_type === 'opportunity' ? `/opportunities/${b.slug}` : b.external_url;
              const gone = !b.title;
              return (
                <li key={`${b.item_type}:${b.item_id}`} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-wide text-muted">
                      {b.item_type === 'discovery' ? b.subtype : b.item_type}
                      {b.opp_status && <StatusPill status={b.opp_status} />}
                    </div>
                    {gone ? (
                      <span className="text-[15px] text-muted">This item is no longer available.</span>
                    ) : b.item_type === 'discovery' ? (
                      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-[15px] font-semibold hover:text-green">{b.title}</a>
                    ) : (
                      <Link href={href} className="text-[15px] font-semibold hover:text-green">{b.title}</Link>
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
      </div>
    </>
  );
}
