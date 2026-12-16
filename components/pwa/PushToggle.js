'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';
import { SettingsItem } from '@/components/ui/Settings';

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const noop = () => () => {};

function b64urlToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

/**
 * What this browser can do, before asking anything: computed on the client only.
 * 'ready' | 'denied' | 'unsupported' | 'ios-install' | 'unconfigured'
 */
export function pushSupport() {
  if (!KEY) return 'unconfigured';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported';
  }
  return Notification.permission === 'denied' ? 'denied' : 'ready';
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (!existing) await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

/** This browser's push subscription, if it has one. */
export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration('/');
  return reg ? reg.pushManager.getSubscription() : null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Subscribe with the browser's push service. Its "Registration failed - push
 * service error" is often a first-time hiccup, so it is tried once more; an old
 * subscription made with another key is replaced.
 */
async function subscribe(reg) {
  const options = { userVisibleOnly: true, applicationServerKey: b64urlToBytes(KEY) };
  try {
    return await reg.pushManager.subscribe(options);
  } catch (err) {
    if (err?.name === 'InvalidStateError') {
      const old = await reg.pushManager.getSubscription();
      if (old) await old.unsubscribe().catch(() => {});
    } else if (err?.name !== 'AbortError') {
      throw err;
    }
    await wait(1500);
    return reg.pushManager.subscribe(options);
  }
}

/** What to tell the reader when the browser's push service refused. */
async function pushServiceHelp() {
  const brave = await navigator.brave?.isBrave?.().catch(() => false);
  if (brave) {
    return 'Brave keeps push alerts off until you allow them: open Settings → Privacy and security, turn on “Use Google services for push messaging”, restart Brave, then try again.';
  }
  return 'This browser’s notification service didn’t answer. Check that you are online, turn off any VPN or ad blocker for a moment, and try again. If it still fails, use Chrome, Edge or Firefox, or the RocNews app on your phone.';
}

export const PUSH_HELP = {
  unconfigured: 'Push alerts are being set up and will be available soon. Alerts still appear in Notifications.',
  unsupported: 'This browser can’t receive push notifications. Chrome, Edge, Firefox and Safari can.',
  'ios-install': 'On iPhone and iPad, alerts work once RocNews is on your Home Screen: tap Share, then “Add to Home Screen”, then open RocNews from there.',
  denied: 'Notifications are blocked for RocNews in this browser. Allow them in the browser’s site settings, then reload this page.',
};

/**
 * Asks for permission (only if not given yet) and subscribes this browser with
 * its push service. Nothing is saved on RocNews yet: see saveSubscription.
 * @returns {Promise<{ok:true, sub:PushSubscription} | {ok:false, kind:'denied'|'dismissed'|'service', error:string}>}
 */
export async function subscribeThisBrowser() {
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') {
    return permission === 'denied'
      ? { ok: false, kind: 'denied', error: PUSH_HELP.denied }
      : { ok: false, kind: 'dismissed', error: 'Tap “Allow” when your phone or browser asks, to get alerts.' };
  }
  const reg = await registration();
  try {
    return { ok: true, sub: (await reg.pushManager.getSubscription()) || (await subscribe(reg)) };
  } catch (err) {
    if (err?.name === 'AbortError' || /push service/i.test(err?.message || '')) return { ok: false, kind: 'service', error: await pushServiceHelp() };
    return { ok: false, kind: 'service', error: err?.message || 'Could not turn on alerts.' };
  }
}

/**
 * Saves this browser's subscription for the signed-in reader's device.
 * kind 'signin': not signed in here, or this is not the account's active device.
 * @returns {Promise<{ok:true} | {ok:false, kind:'signin'|'server', error:string}>}
 */
export async function saveSubscription(sub) {
  const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
  if (res.ok) return { ok: true };
  const data = await res.json().catch(() => ({}));
  return {
    ok: false,
    kind: res.status === 401 || res.status === 409 ? 'signin' : 'server',
    error: data.error || 'Could not turn on alerts. Please try again.',
  };
}

/**
 * Asks for permission, subscribes with the browser's push service and saves the
 * subscription for this reader's device.
 * @returns {Promise<{ok:true} | {ok:false, kind:'denied'|'dismissed'|'service'|'server', error:string}>}
 */
export async function turnOnPush() {
  const s = await subscribeThisBrowser();
  if (!s.ok) return s;
  const saved = await saveSubscription(s.sub);
  if (saved.ok) return saved;
  await s.sub.unsubscribe().catch(() => {});
  return { ok: false, kind: 'server', error: saved.error };
}

/**
 * Settings row: whether notifications are on for this browser (this reader’s
 * one device), with a button to turn them on. Fewer notifications = a lower
 * choice under “How many notifications”, not switching them off here.
 */
export default function PushToggle() {
  const base = useSyncExternalStore(noop, pushSupport, () => 'loading');
  const [subscribed, setSubscribed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (base !== 'ready') return undefined;
    let alive = true;
    currentSubscription()
      .then((s) => alive && setSubscribed(Boolean(s)))
      .catch(() => alive && setSubscribed(false));
    return () => {
      alive = false;
    };
  }, [base]);

  async function enable() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await turnOnPush();
      if (!res.ok) {
        setMsg({ error: res.error });
        return;
      }
      setSubscribed(true);
    } catch (err) {
      setMsg({ error: err?.message || 'Could not turn on alerts.' });
    } finally {
      setBusy(false);
    }
  }

  const loading = base === 'loading' || (base === 'ready' && subscribed === null);
  let help = '\u00a0';
  if (!loading) {
    if (base !== 'ready') help = PUSH_HELP[base];
    else help = subscribed ? 'On. Stories in your topics reach this device the moment RocNews has them.' : 'Off. Turn on to get each story in your topics as it breaks.';
  }
  let control = null;
  if (loading) control = <span className='block h-9 w-20 animate-pulse bg-paper-2' aria-hidden='true' />;
  else if (base === 'ready' && subscribed) {
    control = (
      <span className='inline-flex items-center gap-1 text-[13px] font-bold uppercase tracking-[0.05em] text-green'>
        <Icon name='check' size={16} strokeWidth={2.5} /> On
      </span>
    );
  } else if (base === 'ready') {
    control = (
      <button type='button' onClick={enable} disabled={busy} className='btn-primary'>
        <Icon name={busy ? 'refresh' : 'bell'} size={16} className={busy ? 'icon-spin' : ''} />
        {busy ? 'Turning on…' : 'Turn on'}
      </button>
    );
  }
  return (
    <SettingsItem
      icon='notifications'
      color='red'
      title='Notifications on this device'
      help={help}
      note={msg?.error && <p role='alert' className='text-[13px] font-medium text-red'>{msg.error}</p>}
    >
      {control}
    </SettingsItem>
  );
}
