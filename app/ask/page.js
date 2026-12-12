import { aiEnabled, aiProviderName } from '@/lib/env';
import { listStories } from '@/lib/data/stories';
import LatestList from '@/components/news/LatestList';
import StoryCard from '@/components/news/StoryCard';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import { requireReader } from '@/lib/access';
import AskClient from '@/components/ask/AskClient';
import { PageHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Ask RocNews',
  description: 'Ask questions answered only from RocNews’ verified sources, with citations — facts, inferences and uncertainty kept separate.',
  alternates: { canonical: '/ask' },
};

export default async function AskPage({ searchParams }) {
  const sp = await searchParams;
  await requireReader('/ask');
  const initial = typeof sp.q === 'string' ? sp.q.slice(0, 500) : '';
  const [top, latest] = await Promise.all([
    listStories({ sort: 'hot', limit: 6, days: 2 }),
    listStories({ sort: 'latest', limit: 6, days: 1 }),
  ]);
  const topIds = new Set(top.map((s) => s.id));
  return (
    <>
      <PageHeader
        kicker="Ask"
        title="Ask RocNews"
        description="Answers come only from stories, opportunities, tools and papers in RocNews — every claim is cited, and facts are kept apart from inference and uncertainty."
      />
      <SideLayout
        aside={
          <>
            <AsideBox title="How answers work">
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>RocNews searches its own stories, programmes, tools and papers for your question.</li>
                <li>The answer uses only those sources. Every fact links to its source; claims without one are dropped.</li>
                <li>Facts, inferences, uncertainty and missing information are shown separately.</li>
                <li>Answers are written by {aiProviderName()}. When the AI is unavailable you still get the matching sources.</li>
              </ol>
            </AsideBox>
            <LatestList stories={latest.filter((s) => !topIds.has(s.id)).slice(0, 5)} />
          </>
        }
      >
        <AskClient initialQuestion={initial} aiAvailable={aiEnabled()} />
        {top.length > 0 && (
          <section className="mt-12" aria-labelledby="ask-top">
            <h2 id="ask-top" className="border-b-2 border-ink pb-2 font-display text-[22px] font-black text-red">
              Top stories to ask about
            </h2>
            <div className="mt-5 grid gap-x-6 gap-y-8 sm:grid-cols-2 2xl:grid-cols-3">
              {top.map((s) => (
                <StoryCard key={s.id} story={s} variant="card" showSave={false} />
              ))}
            </div>
          </section>
        )}
      </SideLayout>
    </>
  );
}
