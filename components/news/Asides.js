import Link from '@/components/ui/Link';
import { listOpportunities, upcomingDeadlines } from '@/lib/data/opportunities';
import { listDiscoveries } from '@/lib/data/misc';
import { SectionHeader } from '@/components/ui/Primitives';
import { DeadlineText, StatusPill } from '@/components/opportunities/OpportunityCard';
import { formatNumber, timeAgo } from '@/lib/format';

/** Sidebar widgets shared by section pages. */

export async function OpportunitiesAside({ title = 'Open opportunities', india = false, kerala = false, limit = 5 }) {
  const items = await listOpportunities({ status: kerala ? null : 'open', india, kerala, includeClosed: false, limit });
  return (
    <section>
      <SectionHeader title={title} href="/opportunities" />
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((o) => (
            <li key={o.id} className="py-3 first:pt-0">
              <Link href={`/opportunities/${o.slug}`} className="headline text-[16px] leading-snug hover:underline">
                {o.name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                <StatusPill status={o.status} />
                {o.next_deadline_at && <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />}
              </div>
              {o.benefit_value_text && <div className="mt-1 text-[12.5px] text-muted">{o.benefit_value_text}</div>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-muted">
          No verified programmes match right now. <Link href="/contact?kind=opportunity_update" className="link">Suggest one</Link>.
        </p>
      )}
    </section>
  );
}

export async function DeadlinesAside() {
  const items = await upcomingDeadlines({ days: 60, limit: 6 });
  if (!items.length) return null;
  return (
    <section>
      <SectionHeader title="Deadlines" href="/opportunities?sort=deadline" />
      <ul className="divide-y divide-line">
        {items.map((o) => (
          <li key={o.id} className="py-2.5 first:pt-0">
            <Link href={`/opportunities/${o.slug}`} className="headline text-[15.5px] leading-snug hover:underline">
              {o.name}
            </Link>
            <div className="text-[12px]">
              <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function DiscoveriesAside({ title, kinds, href = '/tools', limit = 6 }) {
  const items = await listDiscoveries({ kinds, limit, days: 7 });
  return (
    <section>
      <SectionHeader title={title} href={href} />
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((d) => (
            <li key={d.id} className="py-2.5 first:pt-0">
              <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" className="headline text-[15.5px] leading-snug hover:underline">
                {d.title}
              </a>
              <div className="mt-0.5 text-[12px] text-muted">
                {d.kind === 'paper' ? 'Paper' : d.kind === 'model' ? 'Model' : d.kind === 'repo' ? 'Repo' : 'Product'}
                {d.metrics?.stars != null ? ` · ★ ${formatNumber(d.metrics.stars)}` : ''}
                {d.metrics?.likes != null ? ` · ♥ ${formatNumber(d.metrics.likes)}` : ''}
                {d.metrics?.upvotes != null ? ` · ▲ ${formatNumber(d.metrics.upvotes)}` : ''}
                {d.license ? ` · ${d.license}` : ''} · {timeAgo(d.first_seen_at)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-muted">Nothing new in the last week.</p>
      )}
    </section>
  );
}
