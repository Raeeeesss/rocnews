import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getCollection } from '@/lib/data/user';
import { formatDate } from '@/lib/format';
import { CollectionItemRemove, DeleteCollectionButton } from '@/components/actions/CollectionControls';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Collection', robots: { index: false } };

export default async function CollectionPage({ params }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { user } = await requireReader(`/collections/${id}`, { signedIn: true });
  const c = await getCollection(user.id, id); // RLS: someone else's collection returns nothing
  if (!c) notFound();
  return (
    <>
      <PageHeader kicker="Collection" title={c.name} description={c.description}>
        <DeleteCollectionButton collectionId={c.id} />
      </PageHeader>
      <div className="container-page py-6">
        {!c.items.length ? (
          <EmptyState title="This collection is empty" action={<Link href="/bookmarks" className="btn-secondary">Go to bookmarks</Link>}>
            Add items from your bookmarks with “Add to collection”.
          </EmptyState>
        ) : (
          <ul className="card divide-y divide-line">
            {c.items.map((i) => {
              const href = i.item_type === 'story' ? `/story/${i.slug}` : i.item_type === 'opportunity' ? `/opportunities/${i.slug}` : i.external_url;
              return (
                <li key={`${i.item_type}:${i.item_id}`} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-wide text-muted">
                      {i.item_type} {i.opp_status && <StatusPill status={i.opp_status} />}
                    </div>
                    {i.title ? (
                      i.item_type === 'discovery' ? (
                        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-[15px] font-semibold hover:text-green">{i.title}</a>
                      ) : (
                        <Link href={href} className="text-[15px] font-semibold hover:text-green">{i.title}</Link>
                      )
                    ) : (
                      <span className="text-muted">This item is no longer available.</span>
                    )}
                    <div className="text-[12px] text-muted">Added {formatDate(i.added_at)}</div>
                  </div>
                  <CollectionItemRemove collectionId={c.id} itemType={i.item_type} itemId={i.item_id} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
