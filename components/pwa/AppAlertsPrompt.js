'use client';

import Image from 'next/image';
import Link from '@/components/ui/Link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { currentSubscription, isIos, isStandalone, pushSupport, saveSubscription, subscribeThisBrowser } from './PushToggle';

/** Pages where the set-up or a sign-in link is already doing this job. */
const QUIET = ['/onboarding', '/auth', '/offline', '/reset-password', '/admin'];
/** sessionStorage: "Not now" after the push service failed, for this visit only. */
const LATER = 'rn-app-alerts-later';
/** sessionStorage: the subscription already saved during this visit. */
const SYNCED = 'rn-app-alerts-synced';

const DENIED_HELP = {
  ios: 'Open the iPhone Settings app → Notifications → RocNews and turn on “Allow Notifications”. Then come back here.',
  android: 'Touch and hold the RocNews icon → App info → Notifications and turn them on. Then come back here.',
  other: 'Allow notifications for RocNews in this app’s settings (the lock or menu next to the address, then Site settings). Then come back here.',
};

function remember(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    sessionStorage.setItem(key, value);
  } catch {}
  return null;
}

/**
 * RocNews opened from the Home Screen (or as an installed app): notifications
 * are asked for at once, in front of the page, until they are on. Signed out
 * (an iPhone Home Screen app keeps its own sign-in), the phone is subscribed
 * first and the reader is then sent to sign in; the set-up saves the
 * subscription for their device right after. Signed in, an existing
 * subscription is saved again quietly once a visit.
 */
export default function AppAlertsPrompt({ signedIn }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [view, setView] = useState(null); // null | 'ask' | 'denied' | 'signin'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [canLater, setCanLater] = useState(false);
  const button = useRef(null);
  const quiet = QUIET.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (quiet || !isStandalone() || remember(LATER)) return undefined;
    const support = pushSupport();
    if (support !== 'ready' && support !== 'denied') return undefined;
    let alive = true;
    (async () => {
      const sub = support === 'ready' && Notification.permission === 'granted' ? await currentSubscription().catch(() => null) : null;
      if (!alive) return;
      if (support === 'denied') return setView('denied');
      if (!sub) return setView('ask');
      // Notifications are on in this app. Saved for the account once a visit (no-op when already saved).
      if (!signedIn || remember(SYNCED) === sub.endpoint) return;
      const saved = await saveSubscription(sub).catch(() => null);
      if (saved?.ok) remember(SYNCED, sub.endpoint);
    })();
    return () => {
      alive = false;
    };
  }, [quiet, signedIn]);

  const open = view !== null && !quiet;

  useEffect(() => {
    if (!open) return undefined;
    button.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, view]);

  if (!open) return null;

  async function enable() {
    setBusy(true);
    setError(null);
    try {
      const s = await subscribeThisBrowser();
      if (!s.ok) {
        if (s.kind === 'denied') return setView('denied');
        setError(s.error);
        if (s.kind === 'service') setCanLater(true);
        return;
      }
      if (!signedIn) return setView('signin');
      const saved = await saveSubscription(s.sub);
      if (saved.ok) {
        remember(SYNCED, s.sub.endpoint);
        setView(null);
        router.refresh();
        return;
      }
      if (saved.kind === 'signin') return setView('signin');
      setError(saved.error);
      setCanLater(true);
    } catch (err) {
      setError(err?.message || 'Could not turn on notifications. Please try again.');
      setCanLater(true);
    } finally {
      setBusy(false);
    }
  }

  function later() {
    remember(LATER, '1');
    setView(null);
  }

  const ua = navigator.userAgent;
  const deniedHelp = isIos() ? DENIED_HELP.ios : /Android/.test(ua) ? DENIED_HELP.android : DENIED_HELP.other;
  const onAuthPage = pathname.startsWith('/signin') || pathname.startsWith('/signup');
  // After signing in: back to this page, or to the front page from Subscribe and the sign-in pages.
  const next = onAuthPage || pathname.startsWith('/pricing') || pathname.startsWith('/subscribe') ? '/' : pathname;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 sm:items-center" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-alerts-title"
        className="w-full max-w-md border-t-[3px] border-ink bg-card px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-10px_28px_rgba(0,0,0,0.18)] sm:border-[3px]"
      >
        <div className="flex items-start gap-3.5">
          <Image src="/icons/icon-192.png" width={56} height={56} alt="" unoptimized loading="eager" className="h-14 w-14 shrink-0 border border-line" />
          <div className="min-w-0">
            <h2 id="app-alerts-title" className="font-display text-[22px] font-black leading-tight">
              {view === 'signin' ? 'Notifications are on' : view === 'denied' ? 'Notifications are blocked' : 'Turn on notifications'}
            </h2>
            <p className="mt-1.5 text-[14.5px] leading-snug text-ink-2">
              {view === 'signin'
                ? signedIn
                  ? 'Sign in again on this phone to start getting your news here.'
                  : 'Now sign in with the same email you used for RocNews. Your news starts arriving right after.'
                : view === 'denied'
                  ? deniedHelp
                  : 'RocNews is on your Home Screen. Allow notifications to get every new tech story the moment it breaks.'}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {view === 'ask' && (
            <>
              <button ref={button} type="button" onClick={enable} disabled={busy} className="btn-primary w-full py-4 text-[17px]">
                <Icon name={busy ? 'refresh' : 'bell'} size={18} className={busy ? 'icon-spin' : ''} />
                {busy ? 'Turning on…' : 'Turn on notifications'}
              </button>
              {!error && <p className="text-center text-[13px] text-muted">Your phone will ask next: tap “Allow”.</p>}
            </>
          )}
          {view === 'denied' && (
            <button ref={button} type="button" onClick={() => window.location.reload()} className="btn-primary w-full py-3.5 text-[16px]">
              <Icon name="refresh" size={17} /> I’ve turned them on
            </button>
          )}
          {view === 'signin' &&
            (onAuthPage ? (
              <button ref={button} type="button" onClick={() => setView(null)} className="btn-primary w-full py-3.5 text-[16px]">
                Sign in below <Icon name="arrow-right" size={17} />
              </button>
            ) : (
              <>
                <Link ref={button} href={`/signin?next=${encodeURIComponent(next)}`} onClick={() => setView(null)} className="btn-primary w-full py-3.5 text-[16px]">
                  Sign in <Icon name="arrow-right" size={17} />
                </Link>
                {!signedIn && (
                  <Link href="/signup" onClick={() => setView(null)} className="btn-secondary w-full">
                    New to RocNews? Create an account
                  </Link>
                )}
              </>
            ))}
          {error && (
            <p role="alert" className="border-l-[3px] border-red py-1 pl-3 text-[14px] font-medium text-red">
              {error}
            </p>
          )}
          {canLater && view === 'ask' && (
            <button type="button" onClick={later} disabled={busy} className="btn-ghost w-full">
              Not now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
