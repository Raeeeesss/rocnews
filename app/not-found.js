import Link from '@/components/ui/Link';

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-start gap-3 py-20">
      <div className="kicker">404</div>
      <h1 className="text-[30px] font-extrabold tracking-tight">We couldn’t find that page.</h1>
      <p className="text-muted">It may have been merged into another story, removed, or the link is mistyped.</p>
      <div className="flex gap-2">
        <Link href="/" className="btn-primary">Top stories</Link>
        <Link href="/search" className="btn-secondary">Search</Link>
      </div>
    </div>
  );
}
