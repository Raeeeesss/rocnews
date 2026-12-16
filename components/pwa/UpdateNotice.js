'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { useInstalledApp } from './AppRefresh';

/**
 * "New update" bar for the Home Screen app. A phone keeps the app open in the
 * background for days, so a reader can still be running an older RocNews after
 * a deploy. When the app comes back on screen (and every 10 minutes while it is
 * open) it asks /api/version which release is live. If that is not the one
 * running, a small bar above the tab bar offers "Update", which reloads the
 * app; after the reload a short "Updated" line confirms it. "Later" hides the
 * bar until the app is opened again. A browser tab already gets the newest
 * release with every page it opens, so it shows no bar (the owner asked for
 * installed readers, 17 Dec 2026).
 */

const RUNNING = process.env.NEXT_PUBLIC_APP_VERSION || '';
const EVERY_MS = 10 * 60 * 1000;
const MIN_GAP_MS = 60 * 1000;
const FIRST_CHECK_MS = 4000;
const DONE_SHOWN_MS = 4000;
const DONE_KEY = 'rn_updated';

function readDone() {
  try {
    return sessionStorage.getItem(DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function UpdateNotice({ tabBar = true }) {
  const app = useInstalledApp();
  // null | 'ready' (a newer release is live) | 'updating' | 'done' (just updated)
  const [state, setState] = useState(() => (typeof window !== 'undefined' && readDone() ? 'done' : null));
  const [later, setLater] = useState(false);

  // "Updated" shows once after the reload, then goes away.
  useEffect(() => {
    if (state !== 'done') return undefined;
    try {
      sessionStorage.removeItem(DONE_KEY);
    } catch {}
    const timer = setTimeout(() => setState(null), DONE_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!app || !RUNNING) return undefined;
    let last = 0;
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== 'visible' || navigator.onLine === false) return;
      if (Date.now() - last < MIN_GAP_MS) return;
      last = Date.now();
      try {
        const res = await fetch('/api/version', { cache: 'no-store' });
        if (!res.ok) return;
        const { version } = await res.json();
        if (!stopped && typeof version === 'string' && version && version !== RUNNING) {
          setState((s) => (s === 'updating' ? s : 'ready'));
        }
      } catch {}
    };
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      setLater(false);
      check();
    };
    const first = setTimeout(check, FIRST_CHECK_MS);
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('online', check);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('online', check);
    };
  }, [app]);

  const update = async () => {
    setState('updating');
    try {
      sessionStorage.setItem(DONE_KEY, '1');
    } catch {}
    // Let the service worker pick up its new version too (at most 2.5 s).
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 2500))]);
    } catch {}
    window.location.reload();
  };

  if (!app || !state || (state === 'ready' && later)) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-0 z-[49] px-3 lg:bottom-6 lg:left-auto lg:right-6 lg:w-[420px] lg:px-0 ${
        tabBar ? 'bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.5rem)]' : 'bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]'
      }`}
    >
      <div className="flex min-h-14 items-center gap-2 bg-ink py-2 pl-4 pr-2 text-white shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
        {state === 'done' ? (
          <p className="flex flex-1 items-center gap-2 py-1.5 text-[14.5px] font-semibold">
            <Icon name="check" size={18} /> Updated. You have the latest RocNews.
          </p>
        ) : (
          <>
            <p className="min-w-0 flex-1 text-[14.5px] font-semibold leading-snug">New update available</p>
            <button
              type="button"
              onClick={update}
              disabled={state === 'updating'}
              className="h-10 shrink-0 bg-white px-4 text-[14px] font-bold text-ink disabled:opacity-70"
            >
              {state === 'updating' ? 'Updating…' : 'Update'}
            </button>
            <button
              type="button"
              onClick={() => setLater(true)}
              aria-label="Later"
              disabled={state === 'updating'}
              className="grid size-10 shrink-0 place-items-center text-white/75 hover:text-white"
            >
              <Icon name="x" size={18} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
