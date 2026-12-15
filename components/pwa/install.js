'use client';

import { useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';
import { isIos, isStandalone } from './PushToggle';

/*
 * One place that keeps the browser's install prompt (Chrome, Edge, Samsung
 * Internet on Android), so the Preferences button and the Home Screen
 * reminder share it: a prompt can be shown only once.
 */
let deferred = null;
let installedNow = false;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installedNow = true;
    deferred = null;
    emit();
  });
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** True while the browser offers its own install prompt. */
export function useCanPrompt() {
  return useSyncExternalStore(subscribe, () => Boolean(deferred), () => false);
}

/** Shows the browser's install prompt; resolves true when the reader installs. */
export async function promptInstall() {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  emit();
  e.prompt();
  const choice = await e.userChoice.catch(() => null);
  return choice?.outcome === 'accepted';
}

/**
 * Where RocNews is open: 'installed', 'ios-safari', 'ios-other' (Chrome, Edge,
 * Firefox on iPhone), 'android', 'inapp' (Instagram, WhatsApp… browsers,
 * which cannot install), 'desktop', or 'server' before the page runs.
 */
export function installPlatform() {
  if (typeof window === 'undefined') return 'server';
  if (installedNow || isStandalone()) return 'installed';
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|Instagram|Line\/|WhatsApp|; wv\)/.test(ua)) return 'inapp';
  if (isIos()) return /CriOS|EdgiOS|FxiOS|OPiOS/.test(ua) ? 'ios-other' : 'ios-safari';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export function usePlatform() {
  return useSyncExternalStore(subscribe, installPlatform, () => 'server');
}

const STEPS = {
  'ios-safari': [
    <>Tap the Share button <Icon name="share-ios" size={16} className="inline align-[-3px]" /> in the bar at the bottom. On iOS 26, tap <b>···</b> first, then <b>Share</b>.</>,
    <>Scroll down and tap <b>Add to Home Screen</b>.</>,
    <>Tap <b>Add</b>, then open RocNews from your Home Screen.</>,
  ],
  'ios-other': [
    <>Tap the Share button <Icon name="share-ios" size={16} className="inline align-[-3px]" /> next to the address bar (or in the menu).</>,
    <>Tap <b>Add to Home Screen</b>.</>,
    <>Tap <b>Add</b>, then open RocNews from your Home Screen.</>,
  ],
  android: [
    <>Tap the menu <Icon name="more" size={16} strokeWidth={2.2} className="inline align-[-3px]" /> at the top right of the browser.</>,
    <>Tap <b>Add to Home screen</b> or <b>Install app</b>.</>,
    <>Tap <b>Install</b>, then open RocNews from your Home Screen.</>,
  ],
  desktop: [
    <>Click the install icon at the right end of the address bar, or open the browser menu.</>,
    <>Choose <b>Install RocNews</b> (or <b>Add to dock</b> in Safari: File → Add to Dock).</>,
  ],
  inapp: [
    <>This app’s own browser cannot add RocNews. Open the menu <Icon name="more" size={16} strokeWidth={2.2} className="inline align-[-3px]" /> and choose <b>Open in browser</b> (Chrome or Safari).</>,
    <>Then add RocNews to your Home Screen from there.</>,
  ],
};

/** Numbered "how to add" steps for this browser. */
export function InstallSteps({ platform, large = false }) {
  const steps = STEPS[platform] || STEPS.android;
  return (
    <ol className={`list-decimal pl-5 text-ink-2 ${large ? 'space-y-2.5 text-[15.5px] leading-snug' : 'space-y-1.5 text-[14px] leading-snug'}`}>
      {steps.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  );
}
