'use client';

import { THEMES } from '@/lib/seasons';

/**
 * Whether and which seasonal scene this browser shows.
 *
 * Test links (temporary, for the owner to see every theme): ?season=<theme>
 * shows any theme (it stays while you click around in that tab), ?season=off
 * hides it, ?season=auto goes back to today's. They stop working by
 * themselves after PREVIEW_UNTIL; remove this code after that.
 */
export const EFFECTS_KEY = 'rocnews:effects';
export const EFFECTS_EVENT = 'rocnews:effects';
const PREVIEW_KEY = 'rocnews:season-preview';
const PREVIEW_UNTIL = Date.parse('2027-01-10T00:00:00+05:30');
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

/** The theme asked for by the address itself (?season=…), or null. */
export function askedTheme() {
  if (!previewOpen()) return null;
  const asked = new URLSearchParams(window.location.search).get('season');
  return THEMES[asked] ? asked : null;
}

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
export function rememberPreview() {
  const asked = new URLSearchParams(window.location.search).get('season');
  if (!asked || !previewOpen()) return;
  try {
    if (asked === 'auto') sessionStorage.removeItem(PREVIEW_KEY);
    else if (asked === 'off' || THEMES[asked]) sessionStorage.setItem(PREVIEW_KEY, asked);
  } catch {
    // No storage: the preview lasts for this page.
  }
}
