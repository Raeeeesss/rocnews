import { formatNumber, hostname, timeAgo } from '@/lib/format';
import BookmarkButton from '@/components/actions/BookmarkButton';
import Icon from '@/components/ui/Icon';
import { MaturityBadge } from '@/components/news/Badges';

const KIND = { repo: 'Repository', model: 'Model', space: 'Space', paper: 'Paper', product: 'Product', tool: 'Tool' };

function Metrics({ d }) {
  const m = d.metrics || {};
  const parts = [];
  if (m.stars != null) parts.push(`★ ${formatNumber(m.stars)}`);
  if (m.likes != null) parts.push(`♥ ${formatNumber(m.likes)}`);
  if (m.downloads != null) parts.push(`${formatNumber(m.downloads)} downloads`);
  if (m.upvotes != null) parts.push(`▲ ${formatNumber(m.upvotes)}`);
  if (m.hn_points != null) parts.push(`${formatNumber(m.hn_points)} HN points`);
  if (m.pipeline) parts.push(m.pipeline);
  if (m.language) parts.push(m.language);
  return parts.length ? <span>{parts.join(' · ')}</span> : null;
}

export default function DiscoveryCard({ d, saved = false, highlight = false }) {
  return (
    <article id={`d-${d.id}`} className={`card flex h-full flex-col p-4 ${highlight ? 'ring-2 ring-green/40' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-paper-2 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-2">{KIND[d.kind] || d.kind}</span>
          <MaturityBadge maturity={d.maturity} />
          {d.license && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-muted">{d.license}</span>}
        </div>
        <BookmarkButton itemType="discovery" itemId={d.id} initialSaved={saved} compact />
      </div>
      <h3 className="mt-2 break-words text-[15.5px] font-bold leading-snug">
        <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-start gap-1 hover:text-green">
          {d.title}
          <Icon name="external" size={13} className="mt-1 shrink-0 text-faint" />
        </a>
      </h3>
      {d.authors && <div className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{d.authors}</div>}
      {d.description && <p className="mt-2 line-clamp-3 text-[13.5px] leading-relaxed text-ink-2">{d.description}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 pt-3 text-[12px] text-muted">
        <Metrics d={d} />
        <span aria-hidden>·</span>
        <span>{hostname(d.url)}</span>
        <span aria-hidden>·</span>
        <span>found {timeAgo(d.first_seen_at)}</span>
      </div>
    </article>
  );
}
