import Link from 'next/link';
import { requireReader } from '@/lib/access';
import { listEntities } from '@/lib/data/misc';
import { PageHeader, SectionHeader } from '@/components/ui/Primitives';

export const metadata = {
  title: 'Topics & companies',
  description: 'Follow companies, organisations, teams and topics to get the stories that matter about them.',
  alternates: { canonical: '/topics' },
};

const GROUPS = [
  ['company', 'Companies'],
  ['organisation', 'Organisations & institutions'],
  ['topic', 'Topics'],
  ['team', 'Teams'],
  ['competition', 'Competitions & leagues'],
];

export default async function TopicsPage({ searchParams }) {
  const sp = await searchParams;
  await requireReader('/topics');
  const only = GROUPS.some(([k]) => k === sp.kind) ? sp.kind : null;
  const entities = await listEntities({ kinds: only ? [only] : null });
  return (
    <>
      <PageHeader kicker="Follow" title={only === 'company' ? 'Companies' : 'Topics & companies'} description="Open any page to see its latest verified stories and follow it for alerts.">
        <div className="flex flex-wrap gap-2">
          <Link href="/topics" className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${!only ? 'border-ink bg-ink text-paper' : 'border-line bg-card'}`}>All</Link>
          {GROUPS.map(([k, l]) => (
            <Link key={k} href={`/topics?kind=${k}`} className={`rounded-full border px-3 py-1 text-[13px] font-semibold ${only === k ? 'border-ink bg-ink text-paper' : 'border-line bg-card'}`}>{l}</Link>
          ))}
        </div>
      </PageHeader>
      <div className="container-page space-y-8 py-6">
        {GROUPS.filter(([k]) => !only || k === only).map(([kind, label]) => {
          const list = entities.filter((e) => e.kind === kind);
          if (!list.length) return null;
          return (
            <section key={kind}>
              <SectionHeader title={label} />
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {list.map((e) => (
                  <li key={e.id}>
                    <Link href={`/topics/${e.slug}`} className="card flex items-center justify-between gap-2 px-3 py-2.5 hover:border-green/40">
                      <span className="truncate text-[14px] font-semibold">{e.name}</span>
                      {e.recent > 0 && <span className="shrink-0 rounded-full bg-paper-2 px-2 text-[11.5px] font-semibold text-muted">{e.recent}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
