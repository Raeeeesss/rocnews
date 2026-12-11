import SectionFeed from '@/components/news/SectionFeed';
import { DiscoveriesAside, OpportunitiesAside } from '@/components/news/Asides';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.ai;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/ai' } };

export default function Page({ searchParams }) {
  return (
    <SectionFeed
      section={section}
      basePath="/ai"
      searchParams={searchParams}
      aside={
        <>
          <DiscoveriesAside title="Trending models" kinds={['model']} />
          <DiscoveriesAside title="New papers" kinds={['paper']} href="/research" limit={5} />
          <OpportunitiesAside title="AI credits & programmes" />
        </>
      }
    />
  );
}
