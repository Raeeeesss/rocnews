import Link from '@/components/ui/Link';
import { newsAgo } from '@/lib/format';
import Icon from '@/components/ui/Icon';
import VideoEmbed from './VideoEmbed';

/** A row of the latest videos from official channels, swiped sideways on phones. */
export default function VideoStrip({ videos, title = 'Videos', href = '/videos' }) {
  if (!videos?.length) return null;
  return (
    <section aria-labelledby="videos-strip" className="mt-12 bg-ink px-4 py-7 text-white sm:px-6 lg:-mx-8 lg:px-8">
      <div className="mb-5 flex items-end justify-between gap-3 border-b border-white/20 pb-3">
        <h2 id="videos-strip" className="flex items-center gap-2.5 font-display text-[24px] font-black sm:text-[26px]">
          <span className="grid h-8 w-8 place-items-center bg-red" aria-hidden>
            <Icon name="video" size={17} />
          </span>
          <Link href={href} className="hover:underline">
            {title}
          </Link>
        </h2>
        <Link href={href} className="text-[12px] font-bold uppercase tracking-[0.06em] text-white/80 hover:text-white">
          All videos
        </Link>
      </div>
      <ul className="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
        {videos.map((v) => (
          <li key={v.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
            <VideoEmbed videoId={v.video_id} title={v.title} channel={v.channel} />
            <p className="mt-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-red-soft">
              {v.channel} · {newsAgo(v.published_at)}
            </p>
            <h3 className="mt-1 line-clamp-2 font-serif text-[15.5px] font-bold leading-snug">{v.title}</h3>
            {v.story_slug && (
              <Link href={`/story/${v.story_slug}`} className="mt-1 inline-block text-[12.5px] font-semibold text-white/80 underline underline-offset-2 hover:text-white">
                Read the story
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
