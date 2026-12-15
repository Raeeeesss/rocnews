import LatestList from './LatestList';
import StoryCard from './StoryCard';

/**
 * The top of the front page, laid out like The Indian Express and The Hindu:
 * a column of headlines on the left, the lead story in the centre (headline,
 * standfirst, big picture, six more headlines under it) and, on the right, the
 * newest headlines (`latest`, signed-out front page only: signed-in Home has
 * All news instead) and `aside` (Act now). On phones the lead comes first,
 * then the side column with small pictures, then the right column.
 */
export default function FrontHero({ lead, left = [], under = [], latest = [], saved = () => false, showSave = true, aside = null }) {
  if (!lead) return null;
  return (
    <section aria-labelledby="top-stories" className="grid gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-12">
      <h2 id="top-stories" className="sr-only">
        Top stories
      </h2>

      <div className="min-w-0 md:col-span-2 lg:order-2 lg:col-span-6 lg:border-x lg:border-line lg:px-6">
        <StoryCard story={lead} variant="front" saved={saved('story', lead.id)} showSave={showSave} priority />
        {under.length > 0 && (
          <div className="mt-6 grid gap-x-5 gap-y-4 border-t border-line pt-4 sm:grid-cols-3 sm:divide-x sm:divide-line [&>*]:sm:pl-5 [&>*:nth-child(3n+1)]:sm:pl-0">
            {under.map((s) => (
              <StoryCard key={s.id} story={s} variant="brief" />
            ))}
          </div>
        )}
      </div>

      <div className="min-w-0 lg:order-1 lg:col-span-3">
        {left.map((s) => (
          <StoryCard key={s.id} story={s} variant="side" />
        ))}
      </div>

      <div className="min-w-0 lg:order-3 lg:col-span-3">
        <LatestList stories={latest} />
        {aside}
      </div>
    </section>
  );
}
