import { requireReader } from '@/lib/access';
import { latestVideos } from '@/lib/data/videos';
import { newsAgo } from '@/lib/format';
import Link from '@/components/ui/Link';
import VideoEmbed from '@/components/news/VideoEmbed';
import { EmptyState } from '@/components/ui/Primitives';
import Icon from '@/components/ui/Icon';

export const metadata = { title: 'Videos', alternates: { canonical: '/videos' } };

/** The latest videos from the official channels RocNews follows. */
export default async function VideosPage() {
  await requireReader('/videos');
  const videos = await latestVideos({ limit: 36, days: 30 });
  return (
    <div className="container-page pb-12 pt-6 sm:pt-8">
      <header className="mb-6 border-b border-line pb-4">
        <h1 className="flex items-center gap-3 font-display text-[34px] font-black text-ink sm:text-[42px]">
          <span className="grid h-10 w-10 place-items-center bg-red text-white" aria-hidden>
            <Icon name="video" size={22} />
          </span>
          Videos
        </h1>
        <p className="mt-2 max-w-[680px] text-[15px] text-muted">
          Announcements, demos and keynotes from the official YouTube channels of OpenAI, Anthropic, Google, Apple, NVIDIA, Microsoft and other companies RocNews follows,
          newest first. Each video plays here; where RocNews has the story, it is linked.
        </p>
      </header>
      {videos.length ? (
        <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {videos.map((v) => (
            <li key={v.id}>
              <VideoEmbed videoId={v.video_id} title={v.title} channel={v.channel} />
              <p className="mt-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-red">
                {v.channel} · {newsAgo(v.published_at)}
              </p>
              <h2 className="headline mt-1 text-[17px] leading-snug">{v.title}</h2>
              {v.story_slug && (
                <Link href={`/story/${v.story_slug}`} className="mt-1 inline-block text-[13px] font-semibold text-green hover:underline">
                  Read the story →
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No videos yet">Videos appear here within minutes of being posted on the companies’ official channels.</EmptyState>
      )}
    </div>
  );
}
