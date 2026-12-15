import Link from '@/components/ui/Link';
import { newsAgo } from '@/lib/format';
import Icon from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/Primitives';
import StoryCard from './StoryCard';

const SIGNAL_LABEL = { free: 'Free offer', funding: 'Funding', early_access: 'Early access', launch: 'Launch' };

/**
 * New companies, products, funding and free offers: launch stories with
 * pictures on the left; on the right, products just launched on Hacker News
 * and Product Hunt with a bar for how fast the community picked them up.
 */
export default function Launches({ stories = [], products = [], saved = () => false }) {
  if (!stories.length && !products.length) return null;
  const max = Math.max(1, ...products.map((p) => Number(p.metrics?.hn_points) || 0));
  return (
    <section className="mt-12" aria-labelledby="launches">
      <SectionHeader title="New launches & rising startups" href="/tools" linkLabel="All launches" description="New companies, products, funding rounds and free offers, as soon as they appear." />
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-12">
        <div className="grid gap-6 sm:grid-cols-2 lg:col-span-8">
          {stories.map((s) => {
            const tag = ['free', 'funding', 'early_access', 'launch'].find((k) => s.signals?.includes(k));
            return (
              <div key={s.id} className="relative">
                {tag && (
                  <span className={`absolute left-0 top-0 z-10 px-2 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-white ${tag === 'free' ? 'bg-green' : tag === 'funding' ? 'bg-blue' : 'bg-red'}`}>
                    {SIGNAL_LABEL[tag]}
                  </span>
                )}
                <StoryCard story={s} variant="card" saved={saved('story', s.id)} />
              </div>
            );
          })}
        </div>
        {products.length > 0 && (
          <div className="lg:col-span-4 lg:border-l lg:border-line lg:pl-6">
            <h3 className="flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-[0.07em] text-ink">
              <Icon name="rocket" size={15} className="text-red" /> Just launched
            </h3>
            <ol className="mt-1">
              {products.map((p) => {
                const pts = Number(p.metrics?.hn_points) || 0;
                return (
                  <li key={p.id} className="border-b border-line py-3 last:border-0">
                    <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="headline text-[15.5px] leading-snug hover:underline">
                      {p.title}
                    </a>
                    {p.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">{p.description}</p>}
                    <div className="mt-1.5 flex items-center gap-2 text-[11.5px] text-faint">
                      {pts > 0 && (
                        <span className="flex flex-1 items-center gap-2" title={`${pts} upvotes on Hacker News`}>
                          <span className="h-1.5 bg-red" style={{ width: `${Math.max(8, (pts / max) * 100)}%` }} aria-hidden />
                          <span className="whitespace-nowrap font-bold text-ink">{pts} pts</span>
                        </span>
                      )}
                      <span className="whitespace-nowrap">
                        {p.tags?.includes('launch-hn') ? 'YC launch' : p.tags?.includes('show-hn') ? 'Show HN' : p.source_name?.replace(/ —.*/, '')}
                        {p.published_at ? ` · ${newsAgo(p.published_at)}` : ''}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <Link href="/tools" className="mt-2 inline-block text-[12px] font-bold uppercase tracking-[0.06em] text-ink underline decoration-line-2 underline-offset-4 hover:decoration-ink">
              More new tools
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
