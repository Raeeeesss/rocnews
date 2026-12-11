import { aiEnabled } from '@/lib/env';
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
  return (
    <>
      <PageHeader
        kicker="Ask"
        title="Ask RocNews"
        description="Answers come only from stories, opportunities, tools and papers in RocNews — every claim is cited, and facts are kept apart from inference and uncertainty."
      />
      <div className="container-page *:max-w-3xl py-6">
        <AskClient initialQuestion={initial} aiAvailable={aiEnabled()} />
      </div>
    </>
  );
}
