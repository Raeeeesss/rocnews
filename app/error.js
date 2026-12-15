'use client';

import Link from '@/components/ui/Link';

export default function Error({ reset }) {
  return (
    <div className="container-page flex flex-col items-start gap-3 py-20">
      <div className="kicker">Something went wrong</div>
      <h1 className="text-[28px] font-extrabold tracking-tight">This page failed to load.</h1>
      <p className="text-muted">It’s on us. Please try again — if it keeps happening, let us know via the contact page.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => reset()} className="btn-primary">Try again</button>
        <Link href="/" className="btn-secondary">Go home</Link>
      </div>
    </div>
  );
}
