import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { listDiscoveries } from '@/lib/data/misc';
import { listStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import DiscoveryCard from '@/components/discoveries/DiscoveryCard';
import StoryCard from '@/components/news/StoryCard';
import { EmptyState, PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Tools, models & repos',
  description: 'New and trending open-source repositories, AI models, papers and product launches — with licence, maturity and source.',
  alternates: { canonical: '/tools' },
};

const KINDS = [
  ['', 'All'],
  ['repo', 'Repositories'],
  ['model', 'Models'],
  ['paper', 'Papers'],
  ['product', 'Products'],
];

export default async function ToolsPage({ searchParams }) {
  const sp = await searchParams;
  const kind = KINDS.some(([k]) => k === sp.kind) ? sp.kind : '';
  const [items, launches] = await Promise.all([
    listDiscoveries({ kinds: kind ? [kind] : ['repo', 'model', 'product', 'paper'], limit: 60, days: 14 }),
    listStories({ categories: ['tools', 'ai', 'developers', 'apps'], signal: 'launch', limit: 8 }),
  ]);
  const { user } = await requireReader('/tools');
  const state = await userItemState(user?.id, { discoveryIds: items.map((d) => d.id), storyIds: launches.map((s) => s.id) });
  const highlight = typeof sp.highlight === 'string' ? sp.highlight : null;
  return (
    <>
      <PageHeader kicker="Build with it" title="Tools, models & repos" description="Discovered from GitHub, Hugging Face, arXiv and Product Hunt. Popularity is one signal, not the ranking: licence, maturity and source are always shown." />
      <div className="container-page py-6">
        <div className="mb-5 flex flex-wrap gap-2">
          {KINDS.map(([k, l]) => (
            <Link key={l} href={k ? `/tools?kind=${k}` : '/tools'} className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${kind === k ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink-2 hover:text-green'}`}>
              {l}
            </Link>
          ))}
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            {items.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {items.map((d) => (
                  <DiscoveryCard key={d.id} d={d} saved={state.bookmarks.has(`discovery:${d.id}`)} highlight={highlight === d.id} />
                ))}
              </div>
            ) : (
              <EmptyState title="Nothing discovered yet">Discovery sources run every few hours.</EmptyState>
            )}
          </div>
          <aside>
            <SectionHeader title="Launch news" />
            {launches.length ? launches.map((s) => <StoryCard key={s.id} story={s} variant="row" saved={state.bookmarks.has(`story:${s.id}`)} />) : <p className="text-[13.5px] text-muted">No launch stories this week.</p>}
            <p className="mt-6 text-[12px] leading-relaxed text-muted">
              Paper metadata from arXiv (thank you to arXiv for use of its open access interoperability) and Hugging Face. Repository data from the GitHub API. Licences are as declared by the project; check before use.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}
