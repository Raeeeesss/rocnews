import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { forYouStories } from '@/lib/data/stories';
import { opportunitiesForUser } from '@/lib/data/opportunities';
import { getPreferences, userItemState } from '@/lib/data/user';
import StoryCard from '@/components/news/StoryCard';
import OpportunityCard from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'For You', robots: { index: false } };

export default async function ForYouPage() {
  const { user } = await requireReader('/for-you', { signedIn: true });
  if (!user) {
    return (
      <>
        <PageHeader kicker="Personalised" title="For You" description="A feed ranked by importance, boosted by what you follow — with the reason for every recommendation." />
        <div className="container-page py-6">
          <EmptyState title="Sign in to get your feed" action={<div className="flex gap-2"><Link href="/signup" className="btn-primary">Create account</Link><Link href="/signin?next=/for-you" className="btn-secondary">Sign in</Link></div>}>
            Choose a preset (Developer, Founder, AI or Security) or pick your own interests. Personalisation is optional and you can change it anytime.
          </EmptyState>
        </div>
      </>
    );
  }
  const prefs = await getPreferences(user.id);
  const [stories, opps] = await Promise.all([forYouStories(user.id, prefs, { limit: 40 }), opportunitiesForUser(prefs, { limit: 4 })]);
  const state = await userItemState(user.id, { storyIds: stories.map((s) => s.id), opportunityIds: opps.map((o) => o.id) });
  const hasPrefs = prefs && (prefs.interests?.length || prefs.regions?.length || prefs.preset);
  return (
    <>
      <PageHeader kicker="Personalised" title="For You" description="Ranked by importance first, then boosted by your interests, regions and follows. A few top stories outside your interests are always included.">
        <Link href="/preferences" className="btn-secondary">Tune my feed</Link>
      </PageHeader>
      <div className="container-page py-6">
        {!hasPrefs && (
          <div className="mb-6">
            <EmptyState title="Your feed is not personalised yet" action={<Link href="/preferences" className="btn-primary">Choose interests</Link>}>
              Right now you are seeing the most important stories overall.
            </EmptyState>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {stories.length ? stories.map((s) => <StoryCard key={s.id} story={s} variant="row" saved={state.bookmarks.has(`story:${s.id}`)} reasons={s.reasons} />) : <EmptyState title="Nothing yet">No recent stories match. Try broadening your interests.</EmptyState>}
          </div>
          <aside>
            <SectionHeader title="Opportunities for you" href="/opportunities" />
            <div className="space-y-3">
              {opps.length ? opps.map((o) => <OpportunityCard key={o.id} o={o} saved={state.bookmarks.has(`opportunity:${o.id}`)} />) : <p className="text-[13.5px] text-muted">No open programmes match your opportunity types right now.</p>}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
