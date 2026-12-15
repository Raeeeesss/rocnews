'use client';

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';

/**
 * Refresh for the Home Screen app. Opened from the Home Screen, RocNews has no
 * browser around it, so no reload button and (on iPhone) no pull-to-refresh.
 * This brings both back: pull the page down from the top, or tap the refresh
 * button in the header; tapping the tab you are already on refreshes too.
 * A refresh asks the server for the page again (fresh news) without closing
 * the app or losing your place in it.
 */

const REFRESH_EVENT = 'rocnews:refresh';
const PULL_TO_ARM = 70; // px of (damped) pull that triggers a refresh
const PULL_MAX = 110;

// ── Shared state: is a refresh running? (the header button spins with it) ──
let refreshing = false;
const listeners = new Set();
function setRefreshing(value) {
  refreshing = value;
  for (const l of listeners) l();
}
function subscribeRefreshing(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useRefreshing() {
  return useSyncExternalStore(subscribeRefreshing, () => refreshing, () => false);
}

/** Ask for a refresh from anywhere (button, tab bar). */
export function requestRefresh() {
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

// ── Opened from the Home Screen (or installed on a computer)? ──
const QUERIES = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
function subscribeDisplay(cb) {
  const lists = QUERIES.map((q) => window.matchMedia(q));
  for (const m of lists) m.addEventListener?.('change', cb);
  return () => {
    for (const m of lists) m.removeEventListener?.('change', cb);
  };
}
function isApp() {
  return QUERIES.some((q) => window.matchMedia(q).matches) || window.navigator.standalone === true;
}
export function useInstalledApp() {
  return useSyncExternalStore(subscribeDisplay, isApp, () => false);
}

/** Header button, shown only in the Home Screen app. */
export function RefreshButton() {
  const app = useInstalledApp();
  const busy = useRefreshing();
  if (!app) return null;
  return (
    <button type="button" onClick={requestRefresh} disabled={busy} className="btn-ghost h-10 w-10 !p-0" aria-label="Refresh" title="Refresh">
      <Icon name="refresh" size={20} className={busy ? 'icon-spin' : ''} />
    </button>
  );
}

/** Draws the pull indicator at `y` px of pull, straight on the element (no React render per frame). */
function paintIndicator(el, arrowEl, y, { armed = false, animate = false } = {}) {
  if (!el) return;
  el.style.transition = animate ? 'transform 180ms ease-out, opacity 180ms ease-out' : 'none';
  el.style.transform = `translate3d(-50%, ${Math.round(y - 52)}px, 0)`;
  el.style.opacity = String(Math.min(1, y / PULL_TO_ARM));
  if (arrowEl) arrowEl.style.transform = `rotate(${armed ? 180 : Math.round((y / PULL_TO_ARM) * 150)}deg)`;
}

/** Is the touch inside something that scrolls on its own and is not at its top? */
function insideScrolled(node) {
  for (let el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return false;
}

/**
 * Mounted once (in the root layout): runs every refresh, draws the pull
 * indicator, and listens for the pull gesture inside the Home Screen app.
 */
export function PullToRefresh() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const app = useInstalledApp();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState(null); // null | 'busy' | 'done' | 'offline'
  const box = useRef(null);
  const arrow = useRef(null);
  const running = useRef(false);

  const paint = (y, opts) => paintIndicator(box.current, arrow.current, y, opts);

  const run = () => {
    if (running.current) return;
    if (navigator.onLine === false) {
      setStatus('offline');
      paint(PULL_TO_ARM, { animate: true });
      setTimeout(() => {
        setStatus(null);
        paint(0, { animate: true });
      }, 1600);
      return;
    }
    running.current = true;
    setRefreshing(true);
    setStatus('busy');
    paint(PULL_TO_ARM, { animate: true });
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    startTransition(() => router.refresh());
  };
  const trigger = useEffectEvent(run);
  const hide = useEffectEvent(() => paint(0, { animate: true }));

  // Finished: a short "Updated", then the indicator slides away.
  useEffect(() => {
    if (pending || !running.current) return undefined;
    running.current = false;
    setRefreshing(false);
    setStatus('done');
    const t = setTimeout(() => {
      setStatus(null);
      hide();
    }, 700);
    return () => clearTimeout(t);
  }, [pending]);

  // Button and tab-bar requests.
  useEffect(() => {
    const onRequest = () => trigger();
    window.addEventListener(REFRESH_EVENT, onRequest);
    return () => window.removeEventListener(REFRESH_EVENT, onRequest);
  }, []);

  // The pull gesture, only in the app (browsers have their own).
  useEffect(() => {
    if (!app || pathname.startsWith('/admin')) return undefined;
    const root = document.documentElement;
    root.classList.add('app-pull');
    let startY = null;
    let startX = 0;
    let pulled = 0;
    let pulling = false;

    const blocked = (target) =>
      running.current ||
      window.scrollY > 0 ||
      document.querySelector('[aria-modal="true"]') ||
      target?.closest?.('input, textarea, select, [contenteditable="true"], [data-no-pull]') ||
      insideScrolled(target);

    const onStart = (e) => {
      startY = null;
      if (e.touches.length !== 1 || blocked(e.target)) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pulled = 0;
      pulling = false;
    };
    const onMove = (e) => {
      if (startY == null) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (!pulling) {
        // Only a clear downward pull counts; sideways swipes (section bar, carousels) don't.
        if (dy > 10 && dy > dx * 1.5 && window.scrollY <= 0) pulling = true;
        else if (dy < 0 || dx > 14) startY = null;
        return;
      }
      pulled = Math.min(PULL_MAX, (dy - 10) * 0.55);
      paintIndicator(box.current, arrow.current, pulled, { armed: pulled >= PULL_TO_ARM });
    };
    const onEnd = () => {
      if (startY == null) return;
      startY = null;
      if (pulling && pulled >= PULL_TO_ARM) trigger();
      else paintIndicator(box.current, arrow.current, 0, { animate: true });
      pulling = false;
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      root.classList.remove('app-pull');
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [app, pathname]);

  return (
    <div
      ref={box}
      aria-hidden={!status}
      role="status"
      className="pointer-events-none fixed left-1/2 top-[env(safe-area-inset-top)] z-[70] flex h-10 items-center gap-2 border border-line bg-card px-3 text-[13.5px] font-semibold text-ink shadow-[0_4px_14px_rgb(0_0_0/0.12)]"
      style={{ transform: 'translate3d(-50%, -52px, 0)', opacity: 0 }}
    >
      {status === 'busy' ? (
        <>
          <Icon name="refresh" size={18} className="icon-spin" /> Refreshing…
        </>
      ) : status === 'done' ? (
        <>
          <Icon name="check" size={18} className="text-green" /> Updated
        </>
      ) : status === 'offline' ? (
        <>
          <Icon name="info" size={18} /> You’re offline
        </>
      ) : (
        <span ref={arrow} className="inline-flex" style={{ transition: 'transform 120ms linear' }}>
          <Icon name="arrow-right" size={18} className="rotate-90" />
        </span>
      )}
    </div>
  );
}
