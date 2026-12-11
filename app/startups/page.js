import SectionFeed from '@/components/news/SectionFeed';
import { DeadlinesAside, OpportunitiesAside } from '@/components/news/Asides';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.startups;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/startups' } };

export default function Page({ searchParams }) {
  return (
    <SectionFeed
      section={section}
      basePath="/startups"
      searchParams={searchParams}
      aside={
        <>
          <OpportunitiesAside title="Programmes open now" />
          <DeadlinesAside />
        </>
      }
    />
  );
}
