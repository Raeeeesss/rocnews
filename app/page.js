import Link from '@/components/ui/Link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { isVisitor, requireReader } from '@/lib/access';
import { paywallEnabled, siteUrl } from '@/lib/env';
import { siteJsonLd } from '@/lib/structured-data';
import { indiaPlans } from '@/lib/billing/cashfree';
import { availablePlans } from '@/lib/billing/plans';
import { readingAccess } from '@/lib/billing/access';
import { breakingStories, forYouStories, homepageSections, listStories, newStoriesSince, storyCountsSince } from '@/lib/data/stories';
import { CATEGORY_SLUGS } from '@/lib/sections';
import { SEEN_COOKIE, parseSeen } from '@/lib/seen';
import { listOpportunities, opportunityStatusCounts, upcomingDeadlines } from '@/lib/data/opportunities';
import { activePublishers, listDiscoveries, trendingEntities } from '@/lib/data/misc';
import { getPreferences, userItemState } from '@/lib/data/user';
import { formatDate, formatDateTime, newsAgo } from '@/lib/format';
import StoryCard from '@/components/news/StoryCard';
import FrontHero from '@/components/news/FrontHero';
import Launches from '@/components/news/Launches';
import LiveUpdates from '@/components/news/LiveUpdates';
import JustIn from '@/components/news/JustIn';
import AllNews from '@/components/news/AllNews';
import SeenMark from '@/components/news/SeenMark';
import VideoStrip from '@/components/news/VideoStrip';
import { latestVideos } from '@/lib/data/videos';
import { DeadlineText, StatusPill } from '@/components/opportunities/OpportunityCard';
import DiscoveryCard from '@/components/discoveries/DiscoveryCard';
import Landing from '@/components/marketing/Landing';
import { EmptyState, LiveBadge, SectionHeader } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';
import { hasPicture, pictureFirst } from '@/lib/story-image';
import { TRIAL_DAYS } from '@/lib/billing/trial';

export const metadata = { alternates: { canonical: '/' } };

// How many stories "All news" shows before "Show more news".
const ALL_NEWS = 12;

// Programme statuses that count as open to apply for (same as listOpportunities({ status: 'open' })).
const OPEN_STATUSES = ['OPEN', 'DEADLINE SOON', 'LIMITED'];

export default async function HomePage({ searchParams }) {
  const session = await getSession();
  // Visitors who are not signed in see the front door, not the news.
  const moved = session.device === 'revoked';
  if (isVisitor(session)) {
    // The Home Screen app opens here (manifest start_url). Signed out there means a reader
    // who has to sign in again (an iPhone Home Screen app keeps its own sign-in): no prices.
    if ((await searchParams)?.source === 'pwa') redirect(moved ? '/signin?reason=device&app=1' : '/signin?app=1');
    const [stats, publishers, programmes, top, latest, offers] = await Promise.all([
      storyCountsSince(24),
      activePublishers(),
      opportunityStatusCounts(),
      listStories({ limit: 12, days: 2 }),
      listStories({ sort: 'latest', limit: 8, days: 1 }),
      listOpportunities({ status: 'open', sort: 'value', limit: 3 }),
    ]);
    const openProgrammes = programmes.filter((r) => OPEN_STATUSES.includes(r.status)).reduce((n, r) => n + r.n, 0);
    // Today's real front page: headlines and pictures; reading a story needs an account.
    const [lead, ...rest] = pictureFirst(top);
    const front = { lead, left: rest.slice(0, 5), under: rest.slice(5, 11), latest };
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd(siteUrl()) }} />
        <Landing stats={stats} publishers={publishers} openProgrammes={openProgrammes} plans={availablePlans()} upiPlans={indiaPlans()} paywall={paywallEnabled()} front={front} offers={offers} moved={moved} />
      </>
    );
  }

  const { user, access } = await requireReader('/');
  // This look at the front page: the live bar counts from here, and the next look's "Just in" starts here.
  const renderedAt = new Date();
  const seenAt = parseSeen((await cookies()).get(SEEN_COOKIE)?.value, renderedAt);
  const [sections, breaking, stats, opps, deadlines, tools, trending, prefs, membership, videos, launched] = await Promise.all([
    homepageSections(),
    breakingStories(2),
    storyCountsSince(24),
    listOpportunities({ status: 'open', limit: 4 }),
    upcomingDeadlines({ days: 45, limit: 5 }),
    listDiscoveries({ kinds: ['repo', 'model', 'product'], limit: 4, days: 4 }),
    trendingEntities(10),
    user ? getPreferences(user.id) : null,
    user && access.reason === 'open' ? readingAccess(user) : access,
    latestVideos({ limit: 8 }),
    listDiscoveries({ kinds: ['product'], limit: 6, days: 3 }),
  ]);
  // New since the last look, in the reader's topics (all topics ticked = no filter).
  const chosen = (prefs?.interests || []).filter((c) => CATEGORY_SLUGS.includes(c));
  const topics = chosen.length && chosen.length < CATEGORY_SLUGS.length ? chosen : null;
  const [forYouAll, justIn, newest] = await Promise.all([
    user ? forYouStories(user.id, prefs, { limit: 12 }) : [],
    seenAt ? newStoriesSince(seenAt, { until: renderedAt, categories: topics, limit: 8 }) : { stories: [], total: 0 },
    listStories({ sort: 'latest', categories: topics, days: 2, limit: 40 }),
  ]);
  // Each story appears once on the page: Just in first (Breaking is shown above it), then the front page,
  // All news (newest first), For you, Act now and the section blocks.
  const breakingIds = new Set(breaking.map((b) => b.id));
  const newOnes = justIn.stories.filter((s) => !breakingIds.has(s.id));
  const newIds = new Set(newOnes.map((s) => s.id));
  const top = sections.top.filter((s) => !newIds.has(s.id));
  // Front: lead in the centre (a story with its own picture), five down the left, six under
  // the lead; then a row of four pictures (the next stories that have one).
  const [lead, ...rest] = pictureFirst(top);
  const left = rest.slice(0, 5);
  const under = rest.slice(5, 11);
  const after = rest.slice(11);
  const row = [...after.filter(hasPicture), ...after.filter((s) => !hasPicture(s))].slice(0, 4);
  const shown = new Set([...newIds, ...[lead, ...left, ...under, ...row].filter(Boolean).map((s) => s.id)]);
  const fresh = (list, n = 4) => list.filter((s) => !shown.has(s.id) && shown.add(s.id)).slice(0, n);
  const allNews = fresh(newest.filter((s) => !breakingIds.has(s.id)), ALL_NEWS);
  const personalised = Boolean(prefs?.interests?.length || prefs?.regions?.some((r) => r !== 'global'));
  const forYou = fresh(forYouAll, 4).filter((s) => personalised || s.followed?.length);
  const actNow = fresh(sections.actionable, 4);
  const launches = fresh(sections.launches, 4);
  const blocks = {};
  for (const k of ['ai', 'world', 'markets', 'apps', 'security', 'developers', 'startups', 'industry', 'india']) blocks[k] = fresh(sections[k], 4);
  const all = [...Object.values(sections).flat(), ...breaking, ...forYou, ...newOnes, ...allNews];
  const state = await userItemState(user?.id, {
    storyIds: [...new Set(all.map((s) => s.id))],
    opportunityIds: opps.map((o) => o.id),
    discoveryIds: tools.map((d) => d.id),
  });
  const saved = (type, id) => state.bookmarks.has(`${type}:${id}`);
  const plans = availablePlans();
  const showSubscribe = plans.length > 0 && !['subscribed', 'staff'].includes(membership?.reason);

  return (
    <div className="container-page pb-6 pt-4 sm:pt-5">
      <LiveUpdates key={renderedAt.toISOString()} since={renderedAt.toISOString()} topics={topics} />
      <SeenMark at={renderedAt.toISOString()} />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line pb-3">
        <h1 className="sr-only">RocNews: top tech stories</h1>
        <p className="text-[13.5px] font-bold text-ink lg:hidden">{formatDate(new Date(), { extra: { weekday: 'long' } })}</p>
        <LiveBadge label={stats.latest ? `Updated ${newsAgo(stats.latest).toLowerCase()}` : 'Live'} />
        <span className="ml-auto text-[12.5px] text-muted">
          {stats.stories} stories in 24 hours from {stats.sources} sources
        </span>
      </div>

      {breaking.length > 0 && (
        <div className="mb-5 space-y-2">
          {breaking.map((b) => (
            <Link key={b.id} href={`/story/${b.slug}`} className="group flex items-baseline gap-3 border-l-4 border-red py-1 pl-3">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[0.08em] text-red">
                <span className="live-dot" aria-hidden /> Breaking
              </span>
              <span className="headline line-clamp-2 text-[17px] group-hover:underline sm:line-clamp-1">{b.headline}</span>
              <span className="ml-auto hidden whitespace-nowrap text-[12px] text-muted sm:inline">{newsAgo(b.last_source_at)}</span>
            </Link>
          ))}
        </div>
      )}

      <JustIn stories={newOnes} total={justIn.total - (justIn.stories.length - newOnes.length)} personal={Boolean(topics)} />

      {!lead ? (
        <EmptyState title="No stories yet">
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
        <>
          <FrontHero
            lead={lead}
            left={left}
            under={under}
            saved={saved}
            aside={
              opps.length > 0 && (
                <div className="mt-6 border-t-[3px] border-ink pt-3">
                  <h3 className="flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-[0.07em] text-green">
                    <Icon name="bolt" size={15} /> Act now
                  </h3>
                  <ul>
                    {opps.slice(0, 3).map((o) => (
                      <li key={o.id} className="border-b border-line py-2.5 last:border-0">
                        <Link href={`/opportunities/${o.slug}`} className="headline text-[15px] leading-snug hover:underline">
                          {o.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px]">
                          <StatusPill status={o.status} />
                          {o.next_deadline_at && <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            }
          />

          {row.length > 0 && (
            <section aria-label="More top stories" className="mt-10 grid gap-6 border-t-[3px] border-ink pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {row.map((s) => (
                <StoryCard key={s.id} story={s} variant="card" saved={saved('story', s.id)} />
              ))}
            </section>
          )}

          <AllNews stories={allNews} topics={topics} saved={saved} />

          <Launches stories={launches} products={launched} saved={saved} />

          <VideoStrip videos={videos} />

          {(actNow.length > 0 || opps.length > 0) && (
            <section aria-labelledby="act-now" className="mt-10">
              <SectionHeader title="Act now" href="/opportunities" linkLabel="All programmes" description="Free credits, betas, early access and programmes you can apply for." />
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="grid gap-6 sm:grid-cols-2 lg:col-span-8">
                  {actNow.map((s) => (
                    <StoryCard key={s.id} story={s} variant="card" showCategory={false} saved={saved('story', s.id)} />
                  ))}
                </div>
                <div className="lg:col-span-4 lg:border-l lg:border-line lg:pl-6">
                  <h3 className="mb-1 text-[12.5px] font-bold uppercase tracking-[0.06em] text-ink">Open programmes</h3>
                  {opps.length ? (
                    <ul>
                      {opps.map((o) => (
                        <li key={o.id} className="border-b border-line py-3 last:border-0">
                          <Link href={`/opportunities/${o.slug}`} className="headline text-[16px] leading-snug hover:underline">
                            {o.name}
                          </Link>
                          {o.benefit_value_text && <p className="mt-0.5 line-clamp-1 text-[13.5px] text-ink-2">{o.benefit_value_text}</p>}
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px]">
                            <StatusPill status={o.status} />
                            {o.next_deadline_at ? <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact /> : <span className="text-muted">{o.is_rolling ? 'Rolling applications' : o.organisation}</span>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-3 text-[14px] text-muted">No programmes are open right now.</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {showSubscribe && <SubscribeStrip signedIn={Boolean(user)} trial={membership?.trial} />}

          {user && forYou.length > 0 && (
            <section className="mt-10">
              <SectionHeader title="For you" href="/for-you" description="Ranked by importance, boosted by your interests and follows." />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {forYou.map((s) => (
                  <StoryCard key={s.id} story={s} variant="card" saved={saved('story', s.id)} reasons={s.reasons} />
                ))}
              </div>
            </section>
          )}

          <div className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            <FeedBlock title="AI" href="/ai" stories={blocks.ai} saved={saved} />
            <FeedBlock title="World" href="/world" stories={blocks.world} saved={saved} />
            <FeedBlock title="Markets" href="/markets" stories={blocks.markets} saved={saved} />
            <FeedBlock title="Apps & devices" href="/apps" stories={blocks.apps} saved={saved} />
            <FeedBlock title="Security" href="/security" stories={blocks.security} saved={saved} />
            <FeedBlock title="Developers" href="/developers" stories={blocks.developers} saved={saved} />
          </div>

          <div className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            <FeedBlock title="Startups" href="/startups" stories={blocks.startups} saved={saved} />
            <FeedBlock title="Industry" href="/industry" stories={blocks.industry} saved={saved} />
            <FeedBlock title="India tech" href="/india" stories={blocks.india} saved={saved} />
          </div>

          <div className="mt-10 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            <section>
              <SectionHeader title="Deadlines" href="/opportunities?sort=deadline" />
              {deadlines.length ? (
                <ul>
                  {deadlines.map((o) => (
                    <li key={o.id} className="border-b border-line py-3 last:border-0">
                      <Link href={`/opportunities/${o.slug}`} className="headline text-[16px] leading-snug hover:underline">
                        {o.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px]">
                        <StatusPill status={o.status} />
                        <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
                      </div>
                      <div className="mt-0.5 text-[12px] text-faint">{formatDateTime(o.next_deadline_at)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[14px] text-muted">No verified deadlines in the next 45 days.</p>
              )}
            </section>

            <section>
              <SectionHeader title="New tools, models & repos" href="/tools" />
              {tools.length ? (
                <div>
                  {tools.map((d) => (
                    <DiscoveryCard key={d.id} d={d} saved={saved('discovery', d.id)} />
                  ))}
                </div>
              ) : (
                <p className="text-[14px] text-muted">Discovery sources are checked every few hours.</p>
              )}
            </section>

            <section>
              <SectionHeader title="Trending companies" href="/topics" />
              {trending.length > 0 && (
                <ol className="columns-2 gap-6 text-[14.5px]">
                  {trending.map((t) => (
                    <li key={t.slug} className="break-inside-avoid border-b border-line py-2">
                      <Link href={`/topics/${t.slug}`} className="font-semibold text-ink hover:underline">
                        {t.name}
                      </Link>{' '}
                      <span className="text-[12px] text-faint">{t.n}</span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-5 space-y-3 border-t-[3px] border-ink pt-3">
                <TextLink href="/brief" title="Today’s brief" text="The ten things worth knowing, in five minutes." />
                <TextLink href="/ask" title="Ask RocNews" text="“Which AI credit programmes are open right now?” Answers cite RocNews sources." />
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function SubscribeStrip({ signedIn, trial = null }) {
  return (
    <section className="mt-10 flex flex-col items-start gap-3 border-y border-ink py-5 sm:flex-row sm:items-center">
      <div className="flex-1">
        <div className="headline text-[22px]">{trial ? `${trial.daysLeft} free ${trial.daysLeft === 1 ? 'day' : 'days'} left` : 'Get alerts the moment it happens'}</div>
        <p className="mt-1 text-[14.5px] text-muted">{trial ? 'Subscribe to keep your credits feed, deadline reminders and alerts.' : `Push alerts for credits, betas and big launches on your phone or computer. ${TRIAL_DAYS} days free, no card needed.`}</p>
      </div>
      <Link href={signedIn ? '/subscribe' : '/signup'} className="btn-primary h-11 !px-6">
        Subscribe
      </Link>
    </section>
  );
}

/** A section block: picture story on top, then three headlines. */
function FeedBlock({ title, href, stories, saved }) {
  const [first, ...others] = stories;
  return (
    <section>
      <SectionHeader title={title} href={href} />
      {first ? (
        <>
          <StoryCard story={first} variant="card" showCategory={false} saved={saved('story', first.id)} />
          <div className="mt-2">
            {others.map((s) => (
              <StoryCard key={s.id} story={s} variant="compact" saved={saved('story', s.id)} />
            ))}
          </div>
        </>
      ) : (
        <p className="py-3 text-[14px] text-muted">Nothing new here yet.</p>
      )}
    </section>
  );
}

function TextLink({ href, title, text }) {
  return (
    <Link href={href} className="group block">
      <span className="headline block text-[17px] group-hover:underline">{title}</span>
      <span className="block text-[13.5px] text-muted">{text}</span>
    </Link>
  );
}
