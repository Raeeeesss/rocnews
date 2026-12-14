'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';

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

async function currentSubscription() {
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
 * Asks for permission, subscribes with the browser's push service and saves the
 * subscription for this reader's device.
 * @returns {Promise<{ok:true} | {ok:false, kind:'denied'|'dismissed'|'service'|'server', error:string}>}
 */
export async function turnOnPush() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return permission === 'denied'
      ? { ok: false, kind: 'denied', error: PUSH_HELP.denied }
      : { ok: false, kind: 'dismissed', error: 'Tap “Allow” when your phone or browser asks, to get alerts.' };
  }
  const reg = await registration();
  let sub;
  try {
    sub = (await reg.pushManager.getSubscription()) || (await subscribe(reg));
  } catch (err) {
    if (err?.name === 'AbortError' || /push service/i.test(err?.message || '')) return { ok: false, kind: 'service', error: await pushServiceHelp() };
    return { ok: false, kind: 'service', error: err?.message || 'Could not turn on alerts.' };
  }
  const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    await sub.unsubscribe().catch(() => {});
    return { ok: false, kind: 'server', error: data.error || 'Could not turn on alerts. Please try again.' };
  }
  return { ok: true };
}

/** Turns push alerts on or off for this browser (this reader’s one device). */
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
      setMsg({ ok: 'Alerts are on for this device.' });
    } catch (err) {
      setMsg({ error: err?.message || 'Could not turn on alerts.' });
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMsg(null);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMsg({ ok: 'Alerts are off for this device.' });
    } catch {
      setMsg({ error: 'Could not turn alerts off. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (base === 'loading' || (base === 'ready' && subscribed === null)) {
    return <div className="h-10 w-56 animate-pulse bg-paper-2" aria-hidden />;
  }
  if (base !== 'ready') {
    return (
      <p className="flex items-start gap-2 text-[13.5px] leading-relaxed text-muted">
        <Icon name="info" size={16} className="mt-0.5 shrink-0" />
        {PUSH_HELP[base]}
      </p>
    );
  }
  return (
    <div className="space-y-2.5">
      {subscribed ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 pr-2 text-[13px] font-bold uppercase tracking-[0.05em] text-green">
            <Icon name="check" size={15} /> On for this device
          </span>
          <button type="button" onClick={disable} disabled={busy} className="btn-ghost h-9">
            Turn off
          </button>
        </div>
      ) : (
        <button type="button" onClick={enable} disabled={busy} className="btn-primary">
          <Icon name={busy ? 'refresh' : 'bell'} size={16} className={busy ? 'icon-spin' : ''} />
          {busy ? 'Turning on…' : 'Turn on alerts on this device'}
        </button>
      )}
      {msg?.ok && <p role="status" className="text-[13px] font-medium text-green">{msg.ok}</p>}
      {msg?.error && <p role="alert" className="text-[13px] font-medium text-red">{msg.error}</p>}
    </div>
  );
}
