import Link from '@/components/ui/Link';
import Icon from './Icon';

export function PageHeader({ kicker, title, description, children, chips = null }) {
  return (
    <div className="container-page pt-6 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div className="max-w-3xl">
          {kicker && <div className="kicker mb-1.5">{kicker}</div>}
          <h1 className="headline text-[32px] leading-[1.1] sm:text-[40px]">{title}</h1>
          {description && <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{description}</p>}
        </div>
        {children}
      </div>
      {chips && <div className="mt-3">{chips}</div>}
    </div>
  );
}

/** Section heading on a news page: heavy black rule, title in capitals, "More" link. */
export function SectionHeader({ title, href, linkLabel = 'More', description }) {
  // A red title in the masthead face with an arrow, as The Hindu sets "Top News →".
  return (
    <div className="mb-4 flex items-end justify-between gap-3 border-b border-line pb-2.5">
      <div>
        <h2 className="section-title">
          {href ? (
            <Link href={href} className="group inline-flex items-center gap-2 hover:underline decoration-2 underline-offset-4">
              {title}
              <Icon name="chevron" size={18} strokeWidth={2.5} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            title
          )}
        </h2>
        {description && <p className="mt-1.5 text-[13.5px] text-muted">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="whitespace-nowrap pb-0.5 text-[12px] font-bold uppercase tracking-[0.06em] text-ink-2 hover:text-red">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="flex flex-col items-start gap-2 border-y border-line py-8">
      <h3 className="headline text-[20px]">{title}</h3>
      {children && <div className="max-w-xl text-[15px] leading-relaxed text-muted">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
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
  info: { cls: 'border-ink text-ink-2', icon: 'info' },
  warn: { cls: 'border-amber text-ink-2', icon: 'alert' },
  ok: { cls: 'border-green text-ink-2', icon: 'check' },
  error: { cls: 'border-red text-red', icon: 'alert' },
};

/** A short notice: a coloured rule on the left, plain text (no filled box). */
export function Notice({ tone = 'info', children }) {
  const n = NOTICE[tone] || NOTICE.info;
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`flex gap-2.5 border-l-[3px] py-1 pl-3.5 text-[14px] leading-relaxed ${n.cls}`}>
      <Icon name={n.icon} size={17} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** "Updated 3 min ago" with a small red live dot. */
export function LiveBadge({ label = 'Live' }) {
  return (
    <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-2">
      <span className="live-dot" aria-hidden />
      {label}
    </span>
  );
}

export function pageNumber(searchParams) {
  const n = Number(searchParams?.page);
  return Number.isInteger(n) && n > 0 && n <= 100 ? n : 1;
}
