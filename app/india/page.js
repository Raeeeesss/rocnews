import SectionFeed from '@/components/news/SectionFeed';
import { OpportunitiesAside } from '@/components/news/Asides';
import { SECTIONS } from '@/lib/sections';

const section = SECTIONS.india;

export const metadata = { title: section.title, description: section.description, alternates: { canonical: '/india' } };

export default function Page({ searchParams }) {
  return (
    <SectionFeed
      section={section}
      basePath="/india"
      searchParams={searchParams}
      aside={<OpportunitiesAside title="Open to Indian founders" india />}
    />
  );
}
