import Link from 'next/link';

export function PageHeader({ kicker, title, description, children }) {
  return (
    <div className="border-b border-line bg-paper">
      <div className="container-page py-7 sm:py-9">
        {kicker && <div className="kicker mb-2">{kicker}</div>}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[36px]">{title}</h1>
            {description && <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{description}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({ title, href, linkLabel = 'See all', description }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 border-b-2 border-ink pb-2">
      <div>
        <h2 className="text-[17px] font-extrabold tracking-tight">{title}</h2>
        {description && <p className="text-[13px] text-muted">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="whitespace-nowrap text-[13px] font-semibold text-green hover:underline">
          {linkLabel} →
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="card flex flex-col items-start gap-2 p-6">
      <h3 className="text-[16px] font-bold">{title}</h3>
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
          ← Newer
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">Page {page}</span>
      {hasNext ? (
        <Link href={href(page + 1)} className="btn-secondary">
          Older →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function Notice({ tone = 'info', children }) {
  const cls = {
    info: 'border-blue/20 bg-blue-soft text-blue',
    warn: 'border-amber/30 bg-amber-soft text-amber',
    ok: 'border-green/20 bg-green-soft text-green',
    error: 'border-red/20 bg-red-soft text-red',
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-[13.5px] leading-relaxed ${cls}`}>{children}</div>;
}

export function pageNumber(searchParams) {
  const n = Number(searchParams?.page);
  return Number.isInteger(n) && n > 0 && n <= 100 ? n : 1;
}
