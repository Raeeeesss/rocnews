'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { THEMES } from '@/lib/seasons';

/**
 * The seasonal layer. The server picks today's theme from the date
 * (lib/seasons.js); the drawing code (components/site/seasonal/) loads only in
 * the browser and only when a theme is shown. It never takes clicks, pauses
 * while the tab is hidden, and stays off for readers who ask for less motion or
 * turn it off in the footer.
 */

const Scene = dynamic(() => import('./seasonal/Scene'), { ssr: false });

export const EFFECTS_KEY = 'rocnews:effects';
export const EFFECTS_EVENT = 'rocnews:effects';

let memoryOff = false; // used when the browser keeps no storage (private mode)

/** Whether the reader has turned seasonal effects off (footer button). */
export function effectsOff() {
  try {
    return localStorage.getItem(EFFECTS_KEY) === 'off';
  } catch {
    return memoryOff;
  }
}

/** Remember the reader's choice on this device and tell the page. */
export function setEffectsOff(off) {
  memoryOff = off;
  try {
    if (off) localStorage.setItem(EFFECTS_KEY, 'off');
    else localStorage.removeItem(EFFECTS_KEY);
  } catch {
    // No storage: the choice lasts for this page.
  }
  window.dispatchEvent(new Event(EFFECTS_EVENT));
}

const REDUCED = '(prefers-reduced-motion: reduce)';

export function subscribeEffects(onChange) {
  const motion = window.matchMedia(REDUCED);
  window.addEventListener(EFFECTS_EVENT, onChange);
  window.addEventListener('storage', onChange);
  motion.addEventListener?.('change', onChange);
  return () => {
    window.removeEventListener(EFFECTS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
    motion.removeEventListener?.('change', onChange);
  };
}

export const prefersLessMotion = () => window.matchMedia(REDUCED).matches;

/** The theme to draw: today's, unless the reader turned effects off or asks for less motion. */
function chosen(theme) {
  if (prefersLessMotion() || effectsOff()) return null;
  return THEMES[theme] ? theme : null;
}

export default function SeasonalEffects({ theme }) {
  const pathname = usePathname();
  // Decided in the browser only (the server always renders nothing here).
  const active = useSyncExternalStore(subscribeEffects, () => chosen(theme), () => null);

  if (!active || pathname?.startsWith('/admin')) return null;
  return <Scene theme={active} pathname={pathname} />;
}
