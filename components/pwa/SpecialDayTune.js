'use client';

import { useEffect } from 'react';
import { SPECIAL_DAY_IDS } from '@/lib/special-days';
import { playTune } from '@/lib/tunes';
import { effectsOff, prefersLessMotion } from '@/components/site/seasonal/settings';

/** On a busy day alerts come every minute: the tune plays at most this often. */
const GAP_MS = 5 * 60_000;
const LAST_KEY = 'rocnews:tune-at';

// Kept across pages: every tapped alert opens a new one.
function lastPlayed() {
  try {
    return Number(localStorage.getItem(LAST_KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * Plays a special day's tune while RocNews is open: when an alert arrives
 * or is tapped (public/sw.js sends a message, or opens the page with
 * ?tune=<day>) and after a tap on the day's greeting (/?wish=<day>).
 * Both work on any date, so they can be tried. Browsers allow sound only
 * after a touch, so a tune that cannot start yet waits for the first one.
 * Quiet for readers who turned seasonal effects off or ask for less motion.
 */
export default function SpecialDayTune() {
  useEffect(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return undefined;
    let ctx = null;
    let waiting = null;
    let lastAt = 0;

    const start = (id) => {
      waiting = null;
      lastAt = Date.now();
      try {
        localStorage.setItem(LAST_KEY, String(lastAt));
      } catch {
        // No storage: the gap lasts for this page.
      }
      playTune(ctx, id);
    };
    const ask = async (id, { wait = false } = {}) => {
      if (!SPECIAL_DAY_IDS.includes(id) || effectsOff() || prefersLessMotion()) return;
      if (!wait && Date.now() - lastAt < GAP_MS) return;
      ctx ||= new AudioCtx();
      if (wait) waiting = id;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (ctx.state === 'running') start(id);
    };
    // The first touch unlocks sound for alerts that arrive later, and plays a greeting's waiting tune.
    const onTouch = async () => {
      if (!ctx && !navigator.serviceWorker?.controller) return;
      ctx ||= new AudioCtx();
      try {
        if (ctx.state !== 'running') await ctx.resume();
      } catch {
        return;
      }
      if (waiting && ctx.state === 'running') start(waiting);
    };
    const onMessage = (event) => {
      if (event.data?.type === 'rocnews:tune') ask(event.data.tune, { wait: event.data.tapped && Date.now() - lastPlayed() >= GAP_MS });
    };

    const url = new URL(window.location.href);
    const wish = url.searchParams.get('wish');
    const tapped = url.searchParams.get('tune');
    if (wish || tapped) {
      if (wish || Date.now() - lastPlayed() >= GAP_MS) ask(wish || tapped, { wait: true });
      // Once per tap: a reload stays quiet.
      url.searchParams.delete('wish');
      url.searchParams.delete('tune');
      window.history.replaceState(window.history.state, '', url);
    }
    window.addEventListener('pointerup', onTouch);
    window.addEventListener('keydown', onTouch);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('pointerup', onTouch);
      window.removeEventListener('keydown', onTouch);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
      ctx?.close().catch(() => {});
    };
  }, []);
  return null;
}
