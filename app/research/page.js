import SectionFeed from '@/components/news/SectionFeed';
import { DiscoveriesAside } from '@/components/news/Asides';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.research;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/research' } };

export default function Page({ searchParams }) {
  return (
    <SectionFeed
      section={section}
      basePath="/research"
      searchParams={searchParams}
      aside={<DiscoveriesAside title="New AI papers" kinds={['paper']} href="/tools?kind=paper" limit={10} />}
    />
  );
}
