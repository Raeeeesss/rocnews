'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CHECK_MS = 4000;
/** Stop asking after this long (a payment page left open and forgotten). */
const GIVE_UP_MS = 20 * 60 * 1000;

/**
 * After the reader goes to a payment page. In the Home Screen app the
 * payment page opens in a browser window over the app, and this page stays
 * as it was. So, once `start()` is called, it asks the status URL every few
 * seconds and whenever the reader comes back, and opens `doneHref` by itself
 * as soon as the payment is confirmed. In a browser, Back can bring this
 * page back from the cache: it is loaded fresh instead.
 * @returns {{ start: (statusUrl?: string) => void, stop: () => void, back: boolean, failed: boolean }}
 *   back: the reader came back and the payment is not confirmed yet;
 *   failed: the status URL says the payment did not go through (it stops asking)
 */
export function usePaymentWatch(doneHref) {
  const started = useRef(0); // when the reader went to pay (0: not yet)
  const statusUrl = useRef('/api/billing/status');
  const [back, setBack] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const check = async () => {
      if (!started.current || document.visibilityState !== 'visible') return;
      if (Date.now() - started.current > GIVE_UP_MS) return;
      try {
        const res = await fetch(statusUrl.current, { cache: 'no-store' });
        const answer = res.ok ? await res.json() : null;
        if (answer?.ok) {
          started.current = 0;
          window.location.replace(doneHref);
        } else if (answer?.failed) {
          started.current = 0;
          setFailed(true);
        }
      } catch {
        /* offline for a moment: asked again shortly */
      }
    };
    const returned = () => {
      if (!started.current || document.visibilityState !== 'visible') return;
      setBack(true);
      check();
    };
    const restored = (e) => {
      if (e.persisted) window.location.reload();
    };
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', returned);
    window.addEventListener('focus', returned);
    window.addEventListener('pageshow', restored);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', returned);
      window.removeEventListener('focus', returned);
      window.removeEventListener('pageshow', restored);
    };
  }, [doneHref]);

  const start = useCallback((url = '/api/billing/status') => {
    statusUrl.current = url;
    started.current = Date.now();
    setFailed(false);
  }, []);
  const stop = useCallback(() => {
    started.current = 0;
  }, []);
  return useMemo(() => ({ start, stop, back, failed }), [start, stop, back, failed]);
}
