import { sourceDirectory } from '@/lib/data/misc';
import { CATEGORY_LABELS } from '@/lib/sections';
import { hostname, timeAgo } from '@/lib/format';
import { PageHeader } from '@/components/ui/Primitives';

export const metadata = { title: 'Source directory', description: 'Every publisher, feed and API RocNews monitors, with its tier and status.', alternates: { canonical: '/sources' } };

const TIER = { 1: 'Primary', 2: 'Established', 3: 'Specialist / regional', 4: 'Unverified' };

export default async function SourcesPage() {
  const sources = await sourceDirectory();
  const active = sources.filter((s) => s.is_active).length;
  return (
    <>
      <PageHeader kicker="Trust" title="Source directory" description={`${active} active sources out of ${sources.length} configured. Inactive sources are disabled because a feed broke, a licence is required, or robots.txt disallows us.`} />
      <div className="container-page py-6">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13.5px]">
            <thead className="border-b border-line bg-paper-2/60 text-[12px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Tier</th>
                <th className="px-4 py-2.5">Section</th>
                <th className="px-4 py-2.5">Region</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sources.map((s) => (
                <tr key={s.slug} className={s.is_active ? '' : 'text-muted'}>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-ink">{s.name}</div>
                    {s.homepage_url && <a href={s.homepage_url} target="_blank" rel="noopener noreferrer nofollow" className="text-[12px] text-green hover:underline">{hostname(s.homepage_url)}</a>}
                    {s.attribution && <div className="text-[11.5px] text-muted">{s.attribution}</div>}
                  </td>
                  <td className="px-4 py-2.5">{s.tier} · {TIER[s.tier]}</td>
                  <td className="px-4 py-2.5">{CATEGORY_LABELS[s.default_category] || s.default_category}</td>
                  <td className="px-4 py-2.5 capitalize">{s.region}</td>
                  <td className="px-4 py-2.5">{s.kind.startsWith('api') ? 'API' : 'Feed'}</td>
                  <td className="px-4 py-2.5">{s.is_active ? (s.last_success_at ? `Active · ${timeAgo(s.last_success_at)}` : 'Active') : 'Inactive'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
