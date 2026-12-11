import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { requireReader } from '@/lib/access';
import { paywallEnabled } from '@/lib/env';
import { availablePlans } from '@/lib/billing/plans';
import { readingAccess } from '@/lib/billing/access';
import { breakingStories, forYouStories, homepageSections, listStories, storyCountsSince } from '@/lib/data/stories';
import { listOpportunities, upcomingDeadlines } from '@/lib/data/opportunities';
import { listDiscoveries, trendingEntities } from '@/lib/data/misc';
import { getPreferences, userItemState } from '@/lib/data/user';
import { formatDate, formatDateTime, shortAgo } from '@/lib/format';
import StoryCard from '@/components/news/StoryCard';
import { SignalChips } from '@/components/news/Badges';
import { DeadlineText, StatusPill } from '@/components/opportunities/OpportunityCard';
import DiscoveryCard from '@/components/discoveries/DiscoveryCard';
import Landing from '@/components/marketing/Landing';
import { EmptyState, LiveBadge, SectionHeader } from '@/components/ui/Primitives';
import Icon, { CategoryGlyph } from '@/components/ui/Icon';

export const metadata = { alternates: { canonical: '/' } };

export default async function HomePage() {
  const session = await getSession();
  if (paywallEnabled() && !session.user) {
    const [stats, latest, actionable] = await Promise.all([
      storyCountsSince(24),
      listStories({ sort: 'latest', limit: 6, days: 1 }),
      listStories({ signal: 'actionable', limit: 4, days: 7 }),
    ]);
    return <Landing stats={stats} latest={latest} actionable={actionable} plans={availablePlans()} />;
  }

  const { user, access } = await requireReader('/');
  const [sections, breaking, stats, opps, deadlines, tools, trending, prefs, membership] = await Promise.all([
    homepageSections(),
    breakingStories(2),
    storyCountsSince(24),
    listOpportunities({ status: 'open', limit: 4 }),
    upcomingDeadlines({ days: 45, limit: 5 }),
    listDiscoveries({ kinds: ['repo', 'model', 'product'], limit: 4, days: 4 }),
    trendingEntities(10),
    user ? getPreferences(user.id) : null,
    user && access.reason === 'open' ? readingAccess(user) : access,
  ]);
  // Each story appears once on the page: top stories first, then For you, then the section blocks.
  const shown = new Set(sections.top.map((s) => s.id));
  const fresh = (list, n = 5) => list.filter((s) => !shown.has(s.id) && shown.add(s.id)).slice(0, n);
  const personalised = Boolean(prefs?.interests?.length || prefs?.regions?.some((r) => r !== 'global'));
  const forYou = user ? fresh(await forYouStories(user.id, prefs, { limit: 12 }), 4).filter((s) => personalised || s.followed?.length) : [];
  const blocks = {};
  for (const k of ['ai', 'apps', 'developers', 'security', 'startups', 'india']) blocks[k] = fresh(sections[k]);
  const all = [...Object.values(sections).flat(), ...breaking, ...forYou];
  const state = await userItemState(user?.id, {
    storyIds: [...new Set(all.map((s) => s.id))],
    opportunityIds: opps.map((o) => o.id),
    discoveryIds: tools.map((d) => d.id),
  });
  const saved = (type, id) => state.bookmarks.has(`${type}:${id}`);
  const [lead, ...rest] = sections.top;
  const plans = availablePlans();
  const showSubscribe = plans.length > 0 && !['subscribed', 'staff'].includes(membership?.reason);

  return (
    <div className="container-page py-6">
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-[22px] font-bold tracking-tight">{formatDate(new Date(), { extra: { weekday: 'long' } })}</h1>
        <LiveBadge label={stats.latest ? `Updated ${shortAgo(stats.latest)} ago` : 'Live'} />
        <span className="mono ml-auto text-[12px] text-muted">
          {stats.stories} stories · 24 h · {stats.sources} sources
        </span>
      </div>

      {breaking.length > 0 && (
        <div className="mb-5 space-y-2">
          {breaking.map((b) => (
            <Link key={b.id} href={`/story/${b.slug}`} className="rise flex items-center gap-3 rounded-xl border border-red/25 bg-red-soft px-4 py-2.5 text-[14.5px] font-semibold text-ink hover:border-red/50">
              <span className="inline-flex items-center gap-1 rounded-md bg-red px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-paper">
                <Icon name="breaking" size={12} /> Breaking
              </span>
              <span className="line-clamp-1">{b.headline}</span>
              <span className="mono ml-auto hidden whitespace-nowrap text-[11.5px] font-medium text-muted sm:inline">{shortAgo(b.last_source_at)}</span>
            </Link>
          ))}
        </div>
      )}

      <ActNow stories={sections.actionable} opps={opps} />

      {!lead ? (
        <EmptyState title="No stories yet" icon="live">
          The collector has not run on this deployment yet.{' '}
          {user?.role === 'admin' ? (
            <>
              Start it from <Link className="link" href="/admin/jobs">Admin → Jobs</Link>.
            </>
          ) : (
            'Check back in a few minutes.'
          )}
        </EmptyState>
      ) : (
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_290px]">
          <div className="min-w-0 space-y-9">
            <section>
              <SectionHeader title="Top stories" icon="live" href="/latest" linkLabel="Live feed" />
              <StoryCard story={lead} variant="lead" saved={saved('story', lead.id)} />
              <div className="mt-3">
                {rest.map((s) => (
                  <StoryCard key={s.id} story={s} saved={saved('story', s.id)} />
                ))}
              </div>
            </section>

            {showSubscribe && <SubscribeStrip signedIn={Boolean(user)} />}

            {user && forYou.length > 0 && (
              <section>
                <SectionHeader title="For you" icon="sparkles" href="/for-you" description="Ranked by importance, boosted by your interests and follows." />
                {forYou.map((s) => (
                  <StoryCard key={s.id} story={s} saved={saved('story', s.id)} reasons={s.reasons} />
                ))}
              </section>
            )}

            <div className="grid gap-x-8 gap-y-9 md:grid-cols-2">
              <FeedBlock title="AI" category="ai" href="/ai" stories={blocks.ai} saved={saved} />
              <FeedBlock title="Apps & devices" category="apps" href="/apps" stories={blocks.apps} saved={saved} />
              <FeedBlock title="Developers" category="developers" href="/developers" stories={blocks.developers} saved={saved} />
              <FeedBlock title="Security" category="security" href="/security" stories={blocks.security} saved={saved} />
              <FeedBlock title="Startups" category="startups" href="/startups" stories={blocks.startups} saved={saved} />
              <FeedBlock title="India tech" category="india" href="/india" stories={blocks.india} saved={saved} />
            </div>

            <section>
              <SectionHeader title="New tools, models & repos" icon="tools" href="/tools" description="Trending on GitHub, Hugging Face and Product Hunt, with licence and maturity." />
              {tools.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {tools.map((d) => (
                    <DiscoveryCard key={d.id} d={d} saved={saved('discovery', d.id)} />
                  ))}
                </div>
              ) : (
                <EmptyState title="Nothing new yet" icon="tools">Discovery sources are checked every few hours.</EmptyState>
              )}
            </section>
          </div>

          <aside className="space-y-8">
            <section>
              <SectionHeader title="Deadlines" icon="hourglass" href="/opportunities?sort=deadline" />
              {deadlines.length ? (
                <ul className="card divide-y divide-line">
                  {deadlines.map((o) => (
                    <li key={o.id} className="p-3.5">
                      <Link href={`/opportunities/${o.slug}`} className="text-[14px] font-semibold leading-snug hover:text-green">
                        {o.name}
                      </Link>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
                        <StatusPill status={o.status} />
                        <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
                      </div>
                      <div className="mono mt-1 text-[11px] text-faint">{formatDateTime(o.next_deadline_at)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13.5px] text-muted">No verified deadlines in the next 45 days.</p>
              )}
            </section>

            <AsideLink href="/brief" icon="brief" title="Today’s brief" text="The ten things worth knowing, in five minutes." />

            {trending.length > 0 && (
              <section>
                <SectionHeader title="Trending" icon="rollout" href="/topics" />
                <div className="flex flex-wrap gap-1.5">
                  {trending.map((t) => (
                    <Link key={t.slug} href={`/topics/${t.slug}`} className="chip">
                      {t.name} <span className="mono text-[11px] text-faint">{t.n}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <AsideLink href="/ask" icon="ask" title="Ask RocNews" text="“Which AI credit programmes are open right now?” Answers cite RocNews sources." />
          </aside>
        </div>
      )}
    </div>
  );
}

/** Horizontal rail of things a reader can act on: offers, betas, open programmes. */
function ActNow({ stories, opps }) {
  if (!stories.length && !opps.length) return null;
  return (
    <section aria-labelledby="act-now" className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="act-now" className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-soft text-amber">
            <Icon name="bolt" size={16} className="icon-pop" />
          </span>
          Act now
        </h2>
        <Link href="/opportunities" className="text-[13px] font-semibold text-green hover:underline">
          All programmes
        </Link>
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:px-0">
        {stories.map((s) => (
          <Link key={s.id} href={`/story/${s.slug}`} className="card hover-lift flex w-[260px] shrink-0 snap-start flex-col p-4">
            <SignalChips signals={s.signals} max={2} />
            <span className="mt-2 line-clamp-3 text-[14.5px] font-semibold leading-snug">{s.headline}</span>
            <span className="mt-auto pt-3 text-[12px] text-muted">
              {s.lead_publisher} · <time dateTime={new Date(s.first_published_at).toISOString()}>{shortAgo(s.first_published_at)}</time>
            </span>
          </Link>
        ))}
        {opps.map((o) => (
          <Link key={o.id} href={`/opportunities/${o.slug}`} className="card hover-lift flex w-[260px] shrink-0 snap-start flex-col p-4">
            <span className="flex items-center gap-1.5">
              <StatusPill status={o.status} />
              <span className="text-[11.5px] font-semibold text-muted">Programme</span>
            </span>
            <span className="mt-2 line-clamp-2 text-[14.5px] font-semibold leading-snug">{o.name}</span>
            {o.benefit_value_text && <span className="mt-1 line-clamp-1 text-[13px] text-ink-2">{o.benefit_value_text}</span>}
            <span className="mt-auto pt-3 text-[12px]">
              {o.next_deadline_at ? <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact /> : <span className="text-muted">{o.is_rolling ? 'Rolling applications' : o.organisation}</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function SubscribeStrip({ signedIn }) {
  return (
    <div className="card flex flex-col items-start gap-3 border-green/30 p-5 sm:flex-row sm:items-center">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-soft text-green">
        <Icon name="bell" size={20} />
      </span>
      <div className="flex-1">
        <div className="text-[15px] font-bold">Get alerts the moment it happens</div>
        <p className="text-[13.5px] text-muted">Push alerts for credits, betas and big launches on your phone or computer. $1 a month, cancel any time.</p>
      </div>
      <Link href={signedIn ? '/pricing' : '/signup?next=%2Fpricing'} className="btn-primary">
        Subscribe
      </Link>
    </div>
  );
}

function FeedBlock({ title, category, href, stories, saved }) {
  return (
    <section>
      <div className="mb-1 flex items-center justify-between border-b border-line pb-2.5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold tracking-tight">
          <CategoryGlyph category={category} size={26} />
          {title}
        </h2>
        <Link href={href} className="text-[12.5px] font-semibold text-muted hover:text-green" aria-label={`More ${title}`}>
          More
        </Link>
      </div>
      {stories.length ? (
        stories.map((s) => <StoryCard key={s.id} story={s} variant="compact" saved={saved('story', s.id)} />)
      ) : (
        <p className="py-3 text-[13.5px] text-muted">Nothing new here yet.</p>
      )}
    </section>
  );
}

function AsideLink({ href, icon, title, text }) {
  return (
    <Link href={href} className="card hover-lift flex items-center gap-3 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-soft text-green">
        <Icon name={icon} size={20} />
      </span>
      <span>
        <span className="block text-[14.5px] font-bold">{title}</span>
        <span className="block text-[12.5px] text-muted">{text}</span>
      </span>
    </Link>
  );
}
