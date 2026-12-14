'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** Longest the bar waits for a page before it gives up (offline, server error). */
const GIVE_UP_MS = 8_000;

/**
 * The link a click is about to follow inside RocNews, or null. (Next.js's Link
 * has already cancelled the browser's own navigation by now, so
 * defaultPrevented says nothing here; no RocNews link cancels a click.)
 */
function internalTarget(event) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const a = event.target?.closest?.('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.noProgress !== undefined) return null;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  // Same page (or only #section): nothing loads.
  if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
  if (/^\/(api|auth)\//.test(url.pathname)) return null;
  return url;
}

/**
 * Answers a tap at once: a thin bar runs along the top and the page dims a
 * little while the next page is on its way (pages are made on the server for
 * each reader, so a tap otherwise shows nothing until it arrives). The
 * seasonal scene pauses meanwhile (html[data-navigating]).
 */
export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() || '';
  const [state, setState] = useState('idle'); // idle | loading | done
  const timer = useRef(0);

  useEffect(() => {
    function onClick(event) {
      if (!internalTarget(event)) return;
      clearTimeout(timer.current);
      document.documentElement.dataset.navigating = '1';
      setState('loading');
      timer.current = setTimeout(() => {
        delete document.documentElement.dataset.navigating;
        setState('idle');
      }, GIVE_UP_MS);
    }
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      clearTimeout(timer.current);
    };
  }, []);

  // The new page is here.
  useEffect(() => {
    if (!document.documentElement.dataset.navigating) return undefined;
    delete document.documentElement.dataset.navigating;
    clearTimeout(timer.current);
    const show = setTimeout(() => setState('done'), 0);
    timer.current = setTimeout(() => setState('idle'), 350);
    return () => clearTimeout(show);
  }, [pathname, search]);

  if (state === 'idle') return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]" role="progressbar" aria-label="Opening page" aria-busy={state === 'loading'}>
      <div className={`nav-progress h-full bg-red ${state === 'done' ? 'nav-progress-done' : ''}`} />
    </div>
  );
}
