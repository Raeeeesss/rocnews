'use client';

import { useEffect, useState } from 'react';
import { useInstalledApp } from '@/components/pwa/AppRefresh';

/**
 * The return from Google for a sign-in started in the iPhone Home Screen app.
 * In the separate window over the app: how to go back (the app signs itself
 * in). In the app itself: finish signing in here.
 */
export default function AppGoogleFinish({ cancelled = false }) {
  const app = useInstalledApp();
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    if (!app || cancelled) return undefined;
    let stop = false;
    let tries = 0;
    const ask = async () => {
      if (stop) return;
      tries += 1;
      try {
        const r = await (await fetch('/api/auth/app-google', { method: 'POST', cache: 'no-store' })).json();
        if (r.state === 'signed_in') return window.location.replace(r.next || '/');
        if (r.state === 'device_limit') return window.location.replace('/signin?error=device_limit&app=1');
        if (r.state !== 'waiting' || tries >= 12) return setProblem(true);
      } catch {
        if (tries >= 12) return setProblem(true);
      }
      setTimeout(ask, 1500);
    };
    ask();
    return () => {
      stop = true;
    };
  }, [app, cancelled]);

  if (app && !cancelled && !problem) {
    return <p className="text-[16px] text-ink-2">Signing you in…</p>;
  }
  if (app) {
    return (
      <p className="text-[15.5px] leading-relaxed text-ink-2">
        Please try again from{' '}
        <a className="link" href="/signin?app=1">
          Sign in
        </a>
        .
      </p>
    );
  }
  return (
    <div role="note" className={`border-l-[3px] py-1 pl-3 ${cancelled ? 'border-line-2' : 'border-green'}`}>
      <p className="text-[17px] font-bold text-ink">Go back to the RocNews app</p>
      <p className="mt-1 text-[15px] leading-snug text-ink-2">
        Close this window: tap <b>Done</b> or <b>✕</b> at the top.{' '}
        {cancelled ? 'Then tap Continue with Google again, or sign in with your email.' : 'The app signs you in by itself.'}
      </p>
    </div>
  );
}
