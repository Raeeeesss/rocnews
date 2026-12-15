'use client';

import { useInstalledApp } from '@/components/pwa/AppRefresh';

/**
 * On the return from a payment started in the Home Screen app, when this
 * page opened in a browser window over the app (not in the app itself):
 * say how to get back. Shown only outside the app.
 */
export default function BackToApp() {
  const app = useInstalledApp();
  if (app) return null;
  return (
    <div role="note" className="mb-6 border-l-[3px] border-ink py-1 pl-3">
      <p className="text-[16px] font-bold text-ink">Go back to the RocNews app</p>
      <p className="mt-1 text-[14.5px] leading-snug text-ink-2">
        Close this window: tap <b>Done</b> or <b>✕</b> at the top. The app moves on to the next step by itself.
      </p>
    </div>
  );
}
