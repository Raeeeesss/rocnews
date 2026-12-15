'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useFormStatus } from 'react-dom';
import { signInWithGoogleAction } from '@/app/actions/auth';
import { useInstalledApp } from '@/components/pwa/AppRefresh';
import { isIos } from '@/components/pwa/PushToggle';

/** Google's "G" mark, as in Google's own sign-in buttons. */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-12 w-full items-center justify-center gap-3 border border-[#747775] bg-white text-[15.5px] font-semibold text-[#1f1f1f] transition-colors hover:bg-[#f6f6f6] disabled:opacity-60"
    >
      <GoogleG /> {pending ? 'Opening Google…' : 'Continue with Google'}
    </button>
  );
}

/** A Google sign-in started in the iPhone app (sessionStorage): when, so a reload keeps waiting. */
const STARTED_KEY = 'rn-app-google';
const WAIT_MS = 10 * 60 * 1000;
const EVERY_MS = 2500;

/**
 * In the iPhone Home Screen app Google opens in a window of its own; this page
 * waits and signs itself in once that sign-in has finished (lib/auth/app-google.js).
 */
const noSubscribe = () => () => {};
const recentlyStarted = () => {
  const at = Number(sessionStorage.getItem(STARTED_KEY) || 0);
  return Boolean(at && Date.now() - at < WAIT_MS);
};

function useAppGoogle(enabled) {
  const [started, setStarted] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [problem, setProblem] = useState(null);
  // Started before this page was (re)loaded: keep waiting.
  const resumed = useSyncExternalStore(noSubscribe, recentlyStarted, () => false);
  const waiting = enabled && (started || (resumed && !cleared));

  useEffect(() => {
    if (!enabled || !waiting) return undefined;
    let stop = false;
    let busy = false;
    const done = (msg) => {
      sessionStorage.removeItem(STARTED_KEY);
      setStarted(false);
      setCleared(true);
      setProblem(msg);
    };
    const ask = async () => {
      if (stop || busy || document.hidden) return;
      const at = Number(sessionStorage.getItem(STARTED_KEY) || 0);
      if (!at || Date.now() - at > WAIT_MS) return done('Google sign-in took too long. Please try again.');
      busy = true;
      try {
        const r = await (await fetch('/api/auth/app-google', { method: 'POST', cache: 'no-store' })).json();
        if (stop) return;
        if (r.state === 'signed_in') {
          sessionStorage.removeItem(STARTED_KEY);
          window.location.replace(r.next || '/');
        } else if (r.state === 'device_limit') {
          sessionStorage.removeItem(STARTED_KEY);
          window.location.replace('/signin?error=device_limit&app=1');
        } else if (r.state === 'expired' && Date.now() - at > 20_000) {
          done('Google sign-in did not finish. Please try again.');
        } else if (r.state === 'failed' || r.state === 'unavailable') {
          done('Signing in with Google did not work. Please try again, or use your email and password.');
        }
      } catch {
        /* offline for a moment: ask again */
      } finally {
        busy = false;
      }
    };
    const t = setInterval(ask, EVERY_MS);
    const now = () => ask();
    document.addEventListener('visibilitychange', now);
    window.addEventListener('focus', now);
    window.addEventListener('pageshow', now);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', now);
      window.removeEventListener('focus', now);
      window.removeEventListener('pageshow', now);
    };
  }, [enabled, waiting]);

  const start = () => {
    sessionStorage.setItem(STARTED_KEY, String(Date.now()));
    setProblem(null);
    setCleared(false);
    setStarted(true);
  };
  const reset = () => {
    sessionStorage.removeItem(STARTED_KEY);
    setStarted(false);
    setCleared(true);
  };
  return { waiting, problem, start, reset };
}

/**
 * "Continue with Google" above the email form (rendered only when Google is
 * switched on in Supabase, see lib/auth/google.js). In the iPhone Home Screen
 * app Google's page opens in a separate window; this page then waits and signs
 * the app in by itself when the reader comes back.
 */
export default function GoogleSignIn({ next = '/' }) {
  const app = useInstalledApp();
  const iosApp = Boolean(app && isIos());
  const { waiting, problem, start, reset } = useAppGoogle(iosApp);
  return (
    <>
      {waiting && (
        <div role="status" className="border-2 border-ink p-4">
          <p className="flex items-center gap-2 text-[16px] font-bold text-ink">
            <span className="live-dot" aria-hidden /> Finish in the Google window
          </p>
          <p className="mt-1.5 text-[14.5px] leading-snug text-ink-2">
            Choose your Google account there, then tap <b>Done</b> at the top to come back. The app signs you in by itself.
          </p>
          <button type="button" onClick={reset} className="mt-3 text-[13.5px] font-semibold text-ink underline underline-offset-4">
            Start again
          </button>
        </div>
      )}
      {/* Stays mounted while waiting: the sign-in it started is still on its way to Google. */}
      <form action={signInWithGoogleAction} onSubmit={iosApp ? start : undefined} hidden={waiting}>
        <input type="hidden" name="next" value={next} />
        {iosApp && <input type="hidden" name="app" value="ios" />}
        <GoogleButton />
      </form>
      {problem && (
        <p role="alert" className="mt-3 text-[14px] text-red">
          {problem}
        </p>
      )}
      <div className="my-6 flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted" role="separator">
        <span className="h-px flex-1 bg-line" /> or with your email <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}
