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
    <article id={`d-${d.id}`} className={`flex h-full flex-col border-b border-line py-3 last:border-0 ${highlight ? 'border-l-[3px] border-l-green pl-3' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
          <span className="font-bold uppercase tracking-[0.06em] text-green">{KIND[d.kind] || d.kind}</span>
          {d.maturity && <span className="text-line-2" aria-hidden>|</span>}
          <MaturityBadge maturity={d.maturity} />
          {d.license && <span className="text-line-2" aria-hidden>|</span>}
          {d.license && <span className="font-medium text-muted">{d.license}</span>}
        </div>
        <BookmarkButton itemType="discovery" itemId={d.id} initialSaved={saved} compact />
      </div>
      <h3 className="headline mt-1 break-words text-[16.5px] leading-snug">
        <a href={d.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-start gap-1 hover:underline">
          {d.title}
          <Icon name="external" size={13} className="mt-1 shrink-0 text-faint" />
        </a>
      </h3>
      {d.authors && <div className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{d.authors}</div>}
      {d.description && <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-ink-2">{d.description}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-2 pt-2 text-[12px] text-muted">
        <Metrics d={d} />
        <span aria-hidden>·</span>
        <span>{hostname(d.url)}</span>
        <span aria-hidden>·</span>
        <span>found {timeAgo(d.first_seen_at)}</span>
      </div>
    </article>
  );
}
