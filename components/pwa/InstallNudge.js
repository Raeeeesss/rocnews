'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { InstallSteps, promptInstall, useCanPrompt, usePlatform } from './install';

/** sessionStorage: closed for this visit. The reminder comes back on the next visit (owner, 15 Dec 2026). */
const CLOSED = 'rn-home-screen-closed';
/** localStorage: this browser added RocNews (or the reader said so on iPhone, where it cannot be seen). */
const ADDED = 'rn-home-screen-added';
const SHOW_AFTER_MS = 4000;
const PHONES = new Set(['ios-safari', 'ios-other', 'android', 'inapp']);
/** Pages where a reminder would get in the way. */
const QUIET = ['/signin', '/signup', '/forgot-password', '/reset-password', '/auth', '/admin', '/offline', '/device', '/pricing', '/account/billing', '/onboarding', '/subscribe'];

function stored(store, key, value) {
  try {
    if (value === undefined) return store().getItem(key);
    store().setItem(key, value);
  } catch {}
  return null;
}
const session = () => sessionStorage;
const local = () => localStorage;

/**
 * Reminds readers on a phone or tablet, on every visit in the browser, to add
 * RocNews to the Home Screen: it opens like an app, and on iPhone alerts work
 * only from there. "Not now" closes it for this visit only. Readers who have
 * added it but opened the browser again are told to open the app instead.
 * Never shown inside the installed app.
 */
export default function InstallNudge() {
  const pathname = usePathname() || '/';
  const platform = usePlatform();
  const canPrompt = useCanPrompt();
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!PHONES.has(platform) || stored(session, CLOSED)) return;
    const timer = setTimeout(() => {
      setAdded(stored(local, ADDED) === '1');
      setOpen(true);
    }, SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [platform]);

  const close = () => {
    stored(session, CLOSED, '1');
    setOpen(false);
    setSteps(false);
  };
  const markAdded = () => {
    stored(local, ADDED, '1');
    close();
  };

  if (!open || !PHONES.has(platform) || QUIET.some((p) => pathname.startsWith(p))) return null;

  async function add() {
    if (canPrompt) {
      if (await promptInstall()) markAdded();
      else close();
    } else if (steps) markAdded();
    else setSteps(true);
  }

  return (
    <div
      // Above the seasonal decorations (z-index up to 47), below the header menus (50).
      role="dialog"
      aria-label="Add RocNews to your Home Screen"
      className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-[48] border-t-[3px] border-ink bg-card px-4 pb-4 pt-3.5 shadow-[0_-10px_28px_rgba(0,0,0,0.14)] lg:hidden"
    >
      <div className="mx-auto max-w-lg">
        <div className="flex items-start gap-3">
          <Image src="/icons/icon-192.png" width={48} height={48} alt="" unoptimized loading="eager" className="h-12 w-12 shrink-0 border border-line" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[18px] font-black leading-tight">{added && !steps ? 'Open RocNews from your Home Screen' : 'Add RocNews to your Home Screen'}</p>
            <p className="mt-1 text-[13.5px] leading-snug text-muted">
              {added && !steps
                ? 'You are reading in the browser. The RocNews app on your Home Screen opens full screen and gets your alerts.'
                : 'It opens like an app, full screen, and alerts reach you reliably. On iPhone, alerts work only from the Home Screen.'}
            </p>
          </div>
          <button type="button" onClick={close} className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-ink" aria-label="Close">
            <Icon name="x" size={20} />
          </button>
        </div>
        {steps && (
          <div className="mt-3 border-t border-line pt-3">
            <InstallSteps platform={platform} />
          </div>
        )}
        {added && !steps ? (
          <div className="mt-3.5 flex gap-2">
            <button type="button" onClick={close} className="btn-primary flex-1">
              OK
            </button>
            <button type="button" onClick={() => setSteps(true)} className="btn-secondary">
              Add it again
            </button>
          </div>
        ) : (
          <div className="mt-3.5 flex gap-2">
            <button type="button" onClick={add} className="btn-primary flex-1">
              {canPrompt ? (
                <>
                  <Icon name="download" size={16} /> Add to Home Screen
                </>
              ) : steps ? (
                'Done'
              ) : (
                'Show me how'
              )}
            </button>
            <button type="button" onClick={close} className="btn-secondary">
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
