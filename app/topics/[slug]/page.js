import { notFound } from 'next/navigation';
import { requireReader } from '@/lib/access';
import { getEntity } from '@/lib/data/misc';
import { listStories } from '@/lib/data/stories';
import { userItemState } from '@/lib/data/user';
import FollowButton from '@/components/actions/FollowButton';
import StoryCard from '@/components/news/StoryCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const e = await getEntity(slug);
  return e ? { title: e.name, description: `Latest verified news about ${e.name} on RocNews.`, alternates: { canonical: `/topics/${e.slug}` } } : { title: 'Topic' };
}

export default async function TopicPage({ params }) {
  const { slug } = await params;
  const e = await getEntity(slug);
  if (!e) notFound();
  const stories = await listStories({ entityId: e.id, sort: 'latest', days: 30, limit: 40 });
  const { user } = await requireReader(`/topics/${slug}`);
  const state = await userItemState(user?.id, { storyIds: stories.map((s) => s.id), entityIds: [e.id] });
  return (
    <>
      <PageHeader kicker={e.kind} title={e.name} description={e.description || `Stories mentioning ${e.name} from the last 30 days.`}>
        <div className="flex items-center gap-2">
          {e.homepage_url && (
            <a href={e.homepage_url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
              Website <Icon name="external" size={14} />
            </a>
          )}
          <FollowButton entityId={e.id} name={e.name} initialFollowing={state.follows.has(e.id)} />
        </div>
      </PageHeader>
      <div className="container-page *:max-w-4xl py-6">
        {stories.length ? stories.map((s) => <StoryCard key={s.id} story={s} variant="row" saved={state.bookmarks.has(`story:${s.id}`)} />) : <EmptyState title="No recent stories">Follow {e.name} to be alerted when it is in important news.</EmptyState>}
      </div>
    </>
  );
}
