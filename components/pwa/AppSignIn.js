'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useInstalledApp } from './AppRefresh';

/** Where a signed-out Home Screen app goes instead of the visitors' front door. */
export const APP_SIGN_IN = '/signin?app=1';

/**
 * Rendered on the visitors' front door. Inside the Home Screen app a reader
 * who is signed out (an iPhone Home Screen app keeps its own sign-in) is a
 * subscriber, not a visitor: no prices and plans, straight to sign in.
 * (The app normally opens at /?source=pwa, which the server already sends to
 * sign-in; this catches apps added before that.)
 */
export default function AppSignIn() {
  const app = useInstalledApp();
  const router = useRouter();
  useEffect(() => {
    // Phones only: on a computer the front page always shows, with Login at the top.
    if (app && window.matchMedia('(pointer: coarse)').matches) router.replace(APP_SIGN_IN);
  }, [app, router]);
  return null;
}
