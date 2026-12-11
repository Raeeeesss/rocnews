import Link from 'next/link';
import Icon from './Icon';

export function PageHeader({ kicker, title, description, children, glyph = null, chips = null }) {
  return (
    <div className="container-page pt-6 sm:pt-8">
      {chips && <div className="mb-5">{chips}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="flex max-w-3xl items-start gap-3.5">
          {glyph}
          <div>
            {kicker && <div className="kicker mb-1.5">{kicker}</div>}
            <h1 className="text-[26px] font-bold leading-tight tracking-tight sm:text-[30px]">{title}</h1>
            {description && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{description}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SectionHeader({ title, href, linkLabel = 'See all', description, icon = null }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-3 border-b border-line pb-2.5">
      <div className="flex items-center gap-2">
        {icon && <Icon name={icon} size={17} className="text-green" />}
        <div>
          <h2 className="text-[16px] font-bold tracking-tight">{title}</h2>
          {description && <p className="text-[13px] text-muted">{description}</p>}
        </div>
      </div>
      {href && (
        <Link href={href} className="group inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-semibold text-green">
          {linkLabel}
          <Icon name="arrow-right" size={14} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action, icon = 'layers' }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-line-2 p-6">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-paper-2 text-muted">
        <Icon name={icon} size={18} />
      </span>
      <h3 className="text-[15.5px] font-bold">{title}</h3>
      {children && <div className="text-[14px] leading-relaxed text-muted">{children}</div>}
      {action}
    </div>
  );
}

export function Pagination({ page, hasNext, basePath, params = {} }) {
  if (page <= 1 && !hasNext) return null;
  const href = (p) => {
    const q = new URLSearchParams({ ...params, ...(p > 1 ? { page: String(p) } : {}) });
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between">
      {page > 1 ? (
        <Link href={href(page - 1)} className="btn-secondary">
          <Icon name="chevron" size={15} className="rotate-180" /> Newer
        </Link>
      ) : (
        <span />
      )}
      <span className="mono text-[12.5px] text-muted">Page {page}</span>
      {hasNext ? (
        <Link href={href(page + 1)} className="btn-secondary">
          Older <Icon name="chevron" size={15} />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

const NOTICE = {
  info: { cls: 'border-blue/20 bg-blue-soft text-blue', icon: 'info' },
  warn: { cls: 'border-amber/30 bg-amber-soft text-amber', icon: 'alert' },
  ok: { cls: 'border-green/20 bg-green-soft text-green', icon: 'check' },
  error: { cls: 'border-red/20 bg-red-soft text-red', icon: 'alert' },
};

export function Notice({ tone = 'info', children }) {
  const n = NOTICE[tone] || NOTICE.info;
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`flex gap-2.5 rounded-xl border px-4 py-3 text-[13.5px] leading-relaxed ${n.cls}`}>
      <Icon name={n.icon} size={17} className="mt-0.5" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Small "live" indicator: a pulsing dot plus the last update time. */
export function LiveBadge({ label = 'Live' }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-green/25 bg-green-soft px-2.5 py-1 text-[12px] font-semibold text-green">
      <span className="live-dot" aria-hidden />
      {label}
    </span>
  );
}

export function pageNumber(searchParams) {
  const n = Number(searchParams?.page);
  return Number.isInteger(n) && n > 0 && n <= 100 ? n : 1;
}
