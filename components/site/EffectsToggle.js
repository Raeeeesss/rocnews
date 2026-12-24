'use client';

import { useSyncExternalStore } from 'react';
import { effectsOff, prefersLessMotion, setEffectsOff, subscribeEffects } from './seasonal/settings';

// Readers who ask for less motion never see the effects, so they get no switch.
const snapshot = () => (prefersLessMotion() ? 'none' : effectsOff() ? 'off' : 'on');

/** Footer switch for the seasonal snow/petals layer; remembered on this device. */
export default function EffectsToggle() {
  const state = useSyncExternalStore(subscribeEffects, snapshot, () => 'none');
  if (state === 'none') return null;
  return (
    <button type="button" onClick={() => setEffectsOff(state === 'on')} className="underline hover:text-ink" aria-pressed={state === 'on'}>
      {state === 'on' ? 'Turn off seasonal effects and sounds' : 'Turn on seasonal effects and sounds'}
    </button>
  );
}
