'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import Icon from '@/components/ui/Icon';

const EVERY_MS = 30_000;

/**
 * Checks for new stories every 30 seconds while the page is open and visible,
 * and shows a bar to load them, the way live news sites do. `since` is the
 * newest story time the page was rendered with.
 */
export default function LiveUpdates({ since }) {
  const router = useRouter();
  const [found, setFound] = useState({ n: 0, breaking: 0 });
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!since) return undefined;
    let stop = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/live?since=${encodeURIComponent(since)}`, { cache: 'no-store' });
        if (res.ok && !stop) {
          const r = await res.json();
          setFound({ n: r.n || 0, breaking: r.breaking || 0 });
        }
      } catch {
        /* offline: try again next time */
      }
    };
    const t = setInterval(check, EVERY_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, [since]);

  if (!found.n) return null;
  return (
    <div className="sticky top-2 z-30 flex justify-center" role="status">
      <button
        type="button"
        onClick={() => start(() => router.refresh())}
        className={`inline-flex h-10 items-center gap-2 px-4 text-[14px] font-bold text-white shadow-lg ${found.breaking ? 'bg-red' : 'bg-ink'}`}
      >
        <Icon name="refresh" size={16} className={pending ? 'animate-spin' : ''} />
        {found.breaking ? 'Breaking: ' : ''}
        {found.n} new {found.n === 1 ? 'story' : 'stories'} · Show
      </button>
    </div>
  );
}
