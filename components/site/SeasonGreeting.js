'use client';

import { useSyncExternalStore } from 'react';
import { greetingFor } from '@/lib/seasons';
import { previewTheme } from './SeasonalEffects';

const noSubscription = () => () => {};

/**
 * The festival greeting under the date ("Happy Onam"). The server passes
 * today's; a ?season= test link shows that theme's greeting instead.
 */
export default function SeasonGreeting({ greeting = null, lineBreak = false, dot = false }) {
  const shown = useSyncExternalStore(
    noSubscription,
    () => {
      const preview = previewTheme();
      if (preview === 'off') return greeting;
      return preview ? greetingFor(preview) : greeting;
    },
    () => greeting,
  );
  if (!shown) return null;
  return (
    <>
      {lineBreak && <br />}
      <span className="font-display italic text-red">
        {dot && <span className="text-faint"> · </span>}
        {shown}
      </span>
    </>
  );
}
