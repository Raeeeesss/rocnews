import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listCollections } from '@/lib/data/user';
import { createCollection } from '@/app/actions/user';
import { formatDate } from '@/lib/format';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Collections', robots: { index: false } };

export default async function CollectionsPage() {
  const { user } = await requireReader('/collections', { signedIn: true });
  const collections = await listCollections(user.id);
  return (
    <>
      <PageHeader kicker="Your library" title="Collections" description="Group saved stories, opportunities and tools — e.g. “Funding to apply for in Q1” or “AI agents research”." />
      <div className="container-page grid gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {!collections.length ? (
            <EmptyState title="No collections yet">Create one on the right, then add items from your bookmarks.</EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {collections.map((c) => (
                <li key={c.id}>
                  <Link href={`/collections/${c.id}`} className="card block p-4 hover:border-green/40">
                    <div className="text-[16px] font-bold">{c.name}</div>
                    {c.description && <p className="mt-1 line-clamp-2 text-[13.5px] text-muted">{c.description}</p>}
                    <div className="mt-2 text-[12px] text-muted">{c.items} item{c.items === 1 ? '' : 's'} · created {formatDate(c.created_at)}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="card h-fit p-4">
          <h2 className="mb-3 text-[15px] font-bold">New collection</h2>
          <ActionForm action={createCollection} resetOnSuccess>
            <div className="flex flex-col gap-1">
              <label htmlFor="name">Name</label>
              <input id="name" name="name" required maxLength={80} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="description">Description (optional)</label>
              <textarea id="description" name="description" rows={3} maxLength={500} />
            </div>
            <SubmitButton pendingLabel="Creating…">Create collection</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
