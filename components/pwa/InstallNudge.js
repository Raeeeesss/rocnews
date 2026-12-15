'use client';

import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { InstallSteps, promptInstall, useCanPrompt, usePlatform } from './install';

const KEY = 'rn-home-screen-reminder';
const DAY = 24 * 60 * 60 * 1000;
/** "Not now" asks again after this long; "Done" (iPhone, where adding cannot be seen) after a week. */
const NOT_NOW = 2 * DAY;
const DONE = 7 * DAY;
const SHOW_AFTER_MS = 5000;
const PHONES = new Set(['ios-safari', 'ios-other', 'android', 'inapp']);
/** Pages where a reminder would get in the way. */
const QUIET = ['/signin', '/signup', '/forgot-password', '/reset-password', '/auth', '/admin', '/offline', '/device', '/pricing', '/account/billing', '/onboarding', '/subscribe'];

function snoozedUntil() {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

/**
 * Reminds readers on a phone or tablet, now and then, to add RocNews to the
 * Home Screen: it opens like an app, and on iPhone alerts work only from there.
 * Never shown once RocNews runs as an installed app.
 */
export default function InstallNudge() {
  const pathname = usePathname() || '/';
  const platform = usePlatform();
  const canPrompt = useCanPrompt();
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (!PHONES.has(platform) || snoozedUntil() > Date.now()) return;
    const timer = setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [platform]);

  const close = (wait) => {
    try {
      localStorage.setItem(KEY, String(Date.now() + wait));
    } catch {}
    setOpen(false);
    setSteps(false);
  };

  if (!open || !PHONES.has(platform) || QUIET.some((p) => pathname.startsWith(p))) return null;

  async function add() {
    if (canPrompt) {
      const added = await promptInstall();
      close(added ? 365 * DAY : NOT_NOW);
    } else if (steps) close(DONE);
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
            <p className="font-display text-[18px] font-black leading-tight">Add RocNews to your Home Screen</p>
            <p className="mt-1 text-[13.5px] leading-snug text-muted">
              It opens like an app, full screen, and alerts reach you reliably. On iPhone, alerts work only from the Home Screen.
            </p>
          </div>
          <button type="button" onClick={() => close(NOT_NOW)} className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-ink" aria-label="Close">
            <Icon name="x" size={20} />
          </button>
        </div>
        {steps && (
          <div className="mt-3 border-t border-line pt-3">
            <InstallSteps platform={platform} />
          </div>
        )}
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
          <button type="button" onClick={() => close(NOT_NOW)} className="btn-secondary">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
