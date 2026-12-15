'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import Icon from '@/components/ui/Icon';

const EVERY_MS = 30_000;
// "At the top of the page": new stories come in by themselves without moving what the reader is reading.
const TOP_PX = 160;

const atTop = () => window.scrollY < TOP_PX;
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

/**
 * Checks for new stories every 30 seconds while the page is open and visible.
 * At the top of the page they come in by themselves ("Just in", marked NEW);
 * further down a bar offers them, as live news pages do, so the story being
 * read does not jump; scrolling back to the top brings them in too. `since` is
 * the moment the page was made; `topics` limits the count to the reader's
 * topics (the same rule as "Just in", so what is counted is what appears).
 */
export default function LiveUpdates({ since, topics = null }) {
  const router = useRouter();
  const [found, setFound] = useState({ n: 0, breaking: 0 });
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const query = `since=${encodeURIComponent(since)}${topics?.length ? `&c=${encodeURIComponent(topics.join(','))}` : ''}`;

  useEffect(() => {
    if (!since) return undefined;
    let stop = false;
    const check = async () => {
      if (document.hidden || busy.current) return;
      try {
        const res = await fetch(`/api/live?${query}`, { cache: 'no-store' });
        if (!res.ok || stop) return;
        const r = await res.json();
        if (!r.n) return;
        if (atTop() && !typing()) {
          busy.current = true;
          start(() => router.refresh());
        } else setFound({ n: r.n || 0, breaking: r.breaking || 0 });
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
  }, [since, query, router]);

  // A refresh that finished (or failed) lets the next check run.
  useEffect(() => {
    if (!pending) busy.current = false;
  }, [pending]);

  // Back at the top with new stories waiting: bring them in.
  useEffect(() => {
    if (!found.n) return undefined;
    const onScroll = () => {
      if (atTop() && !busy.current) {
        busy.current = true;
        start(() => router.refresh());
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [found.n, router]);

  if (!found.n) return null;

  function show() {
    busy.current = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    start(() => router.refresh());
  }

  return (
    <div className="sticky top-2 z-30 flex justify-center" role="status">
      <button
        type="button"
        onClick={show}
        disabled={pending}
        className={`inline-flex h-10 items-center gap-2 px-4 text-[14px] font-bold text-white shadow-lg ${found.breaking ? 'bg-red' : 'bg-ink'}`}
      >
        <Icon name="refresh" size={16} className={pending ? 'animate-spin' : ''} />
        {found.breaking ? 'Breaking: ' : ''}
        {found.n} new {found.n === 1 ? 'story' : 'stories'} · Show
      </button>
    </div>
  );
}
