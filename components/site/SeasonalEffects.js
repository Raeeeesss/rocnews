'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { THEMES } from '@/lib/seasons';
import { isFlowPath } from './flow';

/**
 * The seasonal layer. The server picks today's theme from the date
 * (lib/seasons.js); the drawing code (components/site/seasonal/) loads only in
 * the browser and only when a theme is shown. It never takes clicks, pauses
 * while the tab is hidden, and stays off for readers who ask for less motion or
 * turn it off in the footer.
 *
 * Test links (temporary, for the owner to see the redone festival themes):
 * ?season=<theme> shows any theme (it stays while you click around in that
 * tab), ?season=off hides it, ?season=auto goes back to today's. They stop
 * working by themselves after PREVIEW_UNTIL; remove this code after that.
 */

const Scene = dynamic(() => import('./seasonal/Scene'), { ssr: false });

export const EFFECTS_KEY = 'rocnews:effects';
export const EFFECTS_EVENT = 'rocnews:effects';
const PREVIEW_KEY = 'rocnews:season-preview';
const PREVIEW_UNTIL = Date.parse('2026-12-21T00:00:00+05:30');
const previewOpen = () => Date.now() < PREVIEW_UNTIL;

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

/** The theme asked for by a test link: from the address, or kept from an earlier one in this tab. */
export function previewTheme() {
  if (!previewOpen()) return null;
  const asked = new URLSearchParams(window.location.search).get('season');
  if (asked === 'auto') return null;
  if (asked === 'off' || THEMES[asked]) return asked;
  try {
    const kept = sessionStorage.getItem(PREVIEW_KEY);
    return kept === 'off' || THEMES[kept] ? kept : null;
  } catch {
    return null;
  }
}

/** Keep (or forget) a test link's theme for this tab, so it stays while clicking around. */
function rememberPreview() {
  const asked = new URLSearchParams(window.location.search).get('season');
  if (!asked || !previewOpen()) return;
  try {
    if (asked === 'auto') sessionStorage.removeItem(PREVIEW_KEY);
    else if (asked === 'off' || THEMES[asked]) sessionStorage.setItem(PREVIEW_KEY, asked);
  } catch {
    // No storage: the preview lasts for this page.
  }
}

/** The theme to draw: test link first, then the reader's choice and motion setting. */
function chosen(theme) {
  if (prefersLessMotion()) return null;
  const preview = previewTheme();
  if (preview === 'off') return null;
  if (preview) return preview;
  if (effectsOff()) return null;
  return THEMES[theme] ? theme : null;
}

export default function SeasonalEffects({ theme }) {
  const pathname = usePathname();
  // Decided in the browser only (the server always renders nothing here).
  const active = useSyncExternalStore(subscribeEffects, () => chosen(theme), () => null);

  useEffect(rememberPreview, [pathname]);

  // Off on the account, payment and set-up pages: nothing may cover their text.
  if (!active || pathname?.startsWith('/admin') || isFlowPath(pathname || '') || /^\/(pricing|account)(\/|$)/.test(pathname || '')) return null;
  return <Scene theme={active} pathname={pathname} />;
}
