import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { search } from '@/lib/data/misc';
import { CATEGORY_LABELS } from '@/lib/sections';
import { timeAgo } from '@/lib/format';
import { VerificationBadge } from '@/components/news/Badges';
import { StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Search', robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }) {
  const sp = await searchParams;
  await requireReader('/search');
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 200) : '';
  const results = q.length >= 2 ? await search(q) : null;
  const total = results ? results.stories.length + results.opportunities.length + results.discoveries.length + results.entities.length : 0;
  return (
    <>
      <PageHeader kicker="Search" title={q ? `Results for “${q}”` : 'Search RocNews'}>
        <form action="/search" role="search" className="flex w-full gap-2 sm:w-[420px]">
          <input type="search" name="q" defaultValue={q} placeholder="Stories, opportunities, companies, tools…" className="min-w-0 flex-1" aria-label="Search" autoFocus={!q} />
          <button className="btn-primary">Search</button>
        </form>
      </PageHeader>
      <div className="container-page py-6">
        {!results ? (
          <div className="flex flex-wrap gap-2 text-[13.5px]">
            <span className="text-muted">Try:</span>
            {['Claude', 'free credits', 'WhatsApp beta', 'Nvidia', 'AI regulation', 'grants India'].map((t) => (
              <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="rounded-full border border-line bg-card px-3 py-1 font-semibold text-ink-2 hover:text-green">{t}</Link>
            ))}
          </div>
        ) : total === 0 ? (
          <EmptyState title="No results">Try fewer or different words. You can also <Link href={`/ask?q=${encodeURIComponent(q)}`} className="link">ask RocNews</Link>.</EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <SectionHeader title={`Stories (${results.stories.length})`} />
              {results.stories.length ? (
                <ul>
                  {results.stories.map((s) => (
                    <li key={s.id} className="border-b border-line py-3 last:border-0">
                      <Link href={`/story/${s.slug}`} className="text-[15.5px] font-semibold hover:text-green">{s.headline}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                        <span className="font-semibold text-ink-2">{CATEGORY_LABELS[s.category]}</span>· {timeAgo(s.first_published_at)}
                        <VerificationBadge status={s.verification_status} count={s.publisher_count} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-[13.5px] text-muted">No matching stories.</p>
              )}
            </div>
            <aside className="space-y-8">
              {results.entities.length > 0 && (
                <section>
                  <SectionHeader title="Topics & companies" />
                  <div className="flex flex-wrap gap-2">
                    {results.entities.map((e) => (
                      <Link key={e.id} href={`/topics/${e.slug}`} className="rounded-full border border-line bg-card px-3 py-1 text-[13px] font-semibold hover:text-green">{e.name}</Link>
                    ))}
                  </div>
                </section>
              )}
              <section>
                <SectionHeader title={`Opportunities (${results.opportunities.length})`} />
                {results.opportunities.length ? (
                  <ul className="space-y-2">
                    {results.opportunities.map((o) => (
                      <li key={o.id}>
                        <Link href={`/opportunities/${o.slug}`} className="text-[14px] font-semibold hover:text-green">{o.name}</Link>
                        <div className="mt-0.5"><StatusPill status={o.status} /></div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">None.</p>
                )}
              </section>
              <section>
                <SectionHeader title={`Tools & papers (${results.discoveries.length})`} />
                {results.discoveries.length ? (
                  <ul className="space-y-2">
                    {results.discoveries.map((d) => (
                      <li key={d.id}>
                        <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[14px] font-semibold hover:text-green">{d.title}</a>
                        <div className="text-[12px] capitalize text-muted">{d.kind}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">None.</p>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
