import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { breakingStories, forYouStories, homepageSections, storyCountsSince } from '@/lib/data/stories';
import { listOpportunities, upcomingDeadlines } from '@/lib/data/opportunities';
import { listDiscoveries, trendingEntities } from '@/lib/data/misc';
import { getPreferences, userItemState } from '@/lib/data/user';
import { formatDate, formatDateTime, timeAgo } from '@/lib/format';
import StoryCard from '@/components/news/StoryCard';
import OpportunityCard, { DeadlineText, StatusPill } from '@/components/opportunities/OpportunityCard';
import DiscoveryCard from '@/components/discoveries/DiscoveryCard';
import { EmptyState, SectionHeader } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';

export const metadata = { alternates: { canonical: '/' } };

export default async function HomePage() {
  const user = await getCurrentUser();
  const [sections, breaking, stats, opps, deadlines, tools, trending, prefs] = await Promise.all([
    homepageSections(),
    breakingStories(2),
    storyCountsSince(24),
    listOpportunities({ status: 'open', limit: 4 }),
    upcomingDeadlines({ days: 45, limit: 5 }),
    listDiscoveries({ kinds: ['repo', 'model', 'product'], limit: 4, days: 4 }),
    trendingEntities(10),
    user ? getPreferences(user.id) : null,
  ]);
  const forYou = user ? await forYouStories(user.id, prefs, { limit: 4 }) : [];
  const all = [...Object.values(sections).flat(), ...breaking, ...forYou];
  const state = await userItemState(user?.id, {
    storyIds: [...new Set(all.map((s) => s.id))],
    opportunityIds: opps.map((o) => o.id),
    discoveryIds: tools.map((d) => d.id),
  });
  const saved = (type, id) => state.bookmarks.has(`${type}:${id}`);
  const [lead, ...rest] = sections.top;
  const now = new Date();

  return (
    <div className="container-page py-6">
      {/* Masthead line */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
        <span className="font-semibold text-ink-2">{formatDate(now, { extra: { weekday: 'long' } })}</span>
        <span>
          {stats.stories} stories in the last 24 h · {stats.verified} independently verified · {stats.sources} sources monitored
          {stats.latest ? ` · updated ${timeAgo(stats.latest)}` : ''}
        </span>
      </div>

      {breaking.length > 0 && (
        <div className="mb-5 space-y-2">
          {breaking.map((b) => (
            <Link key={b.id} href={`/story/${b.slug}`} className="flex items-center gap-3 rounded-xl border border-red/20 bg-red-soft px-4 py-2.5 text-[14px] font-semibold text-ink hover:border-red/40">
              <span className="rounded bg-red px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white">Breaking</span>
              <span className="line-clamp-1">{b.headline}</span>
              <span className="ml-auto hidden whitespace-nowrap text-[12px] font-medium text-muted sm:inline">{b.publisher_count} publishers</span>
            </Link>
          ))}
        </div>
      )}

      {!lead ? (
        <EmptyState title="No stories yet">
          The ingestion job has not run on this deployment yet. An administrator can start it from <Link className="link" href="/admin/jobs">Admin → Jobs</Link>.
        </EmptyState>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            <section aria-labelledby="top-heading">
              <h2 id="top-heading" className="sr-only">Top stories</h2>
              <StoryCard story={lead} variant="lead" saved={saved('story', lead.id)} />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {rest.slice(0, 4).map((s) => (
                  <StoryCard key={s.id} story={s} saved={saved('story', s.id)} />
                ))}
              </div>
              <div className="mt-2">
                {rest.slice(4).map((s) => (
                  <StoryCard key={s.id} story={s} variant="row" saved={saved('story', s.id)} />
                ))}
              </div>
            </section>

            {user && forYou.length > 0 && (
              <section>
                <SectionHeader title="For you" href="/for-you" description="Ranked by importance, boosted by your interests and follows." />
                <div className="grid gap-4 sm:grid-cols-2">
                  {forYou.map((s) => (
                    <StoryCard key={s.id} story={s} saved={saved('story', s.id)} reasons={s.reasons} />
                  ))}
                </div>
              </section>
            )}
            {!user && (
              <div className="card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <div className="text-[15px] font-bold">Make RocNews yours</div>
                  <p className="text-[13.5px] text-muted">Follow companies and topics, track opportunity deadlines, and get a personalised feed — with the reasons for every recommendation.</p>
                </div>
                <Link href="/signup" className="btn-primary">Create a free account</Link>
              </div>
            )}

            <div className="grid gap-8 md:grid-cols-2">
              <FeedBlock title="Act now" href="/latest" stories={sections.actionable} saved={saved} empty="Nothing time-sensitive this week." />
              <FeedBlock title="AI" href="/ai" stories={sections.ai} saved={saved} />
              <FeedBlock title="Apps & devices" href="/apps" stories={sections.apps} saved={saved} />
              <FeedBlock title="Developers" href="/developers" stories={sections.developers} saved={saved} />
              <FeedBlock title="Security" href="/security" stories={sections.security} saved={saved} />
              <FeedBlock title="Startups" href="/startups" stories={sections.startups} saved={saved} />
              <FeedBlock title="India tech" href="/india" stories={sections.india} saved={saved} />
            </div>

            <section>
              <SectionHeader title="New tools, models & repos" href="/tools" description="Trending on GitHub, Hugging Face and Product Hunt — with licence and maturity." />
              {tools.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {tools.map((d) => (
                    <DiscoveryCard key={d.id} d={d} saved={saved('discovery', d.id)} />
                  ))}
                </div>
              ) : (
                <EmptyState title="Nothing new yet">Discovery sources are checked every few hours.</EmptyState>
              )}
            </section>
          </div>

          <aside className="space-y-8">
            <section>
              <SectionHeader title="Opportunities open now" href="/opportunities" />
              <div className="space-y-3">
                {opps.length ? opps.map((o) => <OpportunityCard key={o.id} o={o} saved={saved('opportunity', o.id)} />) : <EmptyState title="No open programmes right now" />}
              </div>
            </section>

            <section>
              <SectionHeader title="Upcoming deadlines" href="/opportunities?sort=deadline" />
              {deadlines.length ? (
                <ul className="card divide-y divide-line">
                  {deadlines.map((o) => (
                    <li key={o.id} className="p-3">
                      <Link href={`/opportunities/${o.slug}`} className="text-[14px] font-semibold hover:text-green">
                        {o.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px]">
                        <StatusPill status={o.status} />
                        <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-muted">{formatDateTime(o.next_deadline_at)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13.5px] text-muted">No verified deadlines in the next 45 days.</p>
              )}
            </section>

            <Link href="/brief" className="card flex items-center gap-3 p-4 hover:border-green/40">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-soft text-green">
                <Icon name="brief" />
              </span>
              <span>
                <span className="block text-[14.5px] font-bold">Today’s Intelligence Brief</span>
                <span className="block text-[12.5px] text-muted">The ten things worth knowing, in five minutes.</span>
              </span>
            </Link>

            {trending.length > 0 && (
              <section>
                <SectionHeader title="Trending topics" href="/topics" />
                <div className="flex flex-wrap gap-2">
                  {trending.map((t) => (
                    <Link key={t.slug} href={`/topics/${t.slug}`} className="rounded-full border border-line bg-card px-3 py-1 text-[13px] font-semibold text-ink-2 hover:border-green/40 hover:text-green">
                      {t.name} <span className="text-faint">{t.n}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <Link href="/ask" className="card block p-4 hover:border-green/40">
              <div className="flex items-center gap-2 text-[14.5px] font-bold">
                <Icon name="ask" /> Ask RocNews
              </div>
              <p className="mt-1 text-[12.5px] text-muted">“Which startup programmes are open to Indian founders right now?” — answers cite RocNews sources and separate facts from inference.</p>
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}

function FeedBlock({ title, href, stories, saved, empty = 'Nothing new here yet.' }) {
  return (
    <section>
      <SectionHeader title={title} href={href} />
      {stories.length ? stories.map((s) => <StoryCard key={s.id} story={s} variant="row" saved={saved('story', s.id)} showCategory={false} />) : <p className="py-3 text-[13.5px] text-muted">{empty}</p>}
    </section>
  );
}
