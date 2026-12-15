import StoryCard from './StoryCard';
import MoreNews from './MoreNews';

/**
 * "All news" on the front page: every story, newest first, each with its own
 * picture when it has one, in the reader's topics. This is where the newest
 * news lives: there is no separate Latest page (owner, 16 Dec 2026). Stories
 * already shown higher up are left out; "Show more news" adds older ones here.
 */
export default function AllNews({ stories = [], topics = null, more = true, saved = () => false }) {
  if (!stories.length) return null;
  const last = stories.at(-1);
  return (
    <section id="all-news" aria-labelledby="all-news-title" className="mt-10 scroll-mt-4">
      <div className="mb-1 border-b border-line pb-2.5">
        <h2 id="all-news-title" className="section-title flex items-center gap-2.5">
          All news <span className="live-dot" aria-hidden />
        </h2>
        <p className="mt-1.5 text-[13.5px] text-muted">
          Newest first{topics ? ', in your topics' : ''}. New stories come in at the top of the page by themselves.
        </p>
      </div>
      <div className="xl:grid xl:grid-cols-2 xl:gap-x-10">
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} variant="row" saved={saved('story', s.id)} />
        ))}
      </div>
      <MoreNews before={new Date(last.first_published_at).toISOString()} topics={topics} initialMore={more} />
    </section>
  );
}
