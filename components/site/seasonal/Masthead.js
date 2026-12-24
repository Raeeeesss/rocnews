'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { effectsOff, prefersLessMotion, previewTheme, rememberPreview, subscribeEffects } from './settings';
import { THEMES, greetingFor } from '@/lib/seasons';
import { isFlowPath } from '../flow';
import { skyCss } from './skies';
import css from './masthead.module.css';

/** The theme to show in this browser: a test link first, then the reader's own choice. */
export function useTheme(theme) {
  return useSyncExternalStore(
    subscribeEffects,
    () => {
      const preview = previewTheme();
      if (preview) return preview === 'off' ? null : preview;
      return effectsOff() ? null : theme;
    },
    () => theme,
  );
}

/** A canvas running one scene; the drawing code is loaded only where it is shown. */
export function SceneCanvas({ id, big = false }) {
  const ref = useRef(null);
  useEffect(() => {
    let stop = null;
    let gone = false;
    import('./scenes').then(({ runScene }) => {
      if (!gone && ref.current) stop = runScene(ref.current, id, { big, calm: prefersLessMotion() });
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [id, big]);
  return <canvas ref={ref} aria-hidden="true" className={css.canvas} />;
}

/**
 * The strip that holds the RocNews name. In a season it becomes the scene:
 * a sky behind the name, the name lit up, and the page below left as it is.
 * Festivals get a taller strip and their greeting under the name; the quiet
 * seasons keep the usual height. Sign-up, payment and admin pages stay plain.
 */
export default function Masthead({ theme = null, greeting = null, children }) {
  const pathname = usePathname() || '/';
  const chosen = useTheme(theme);
  useEffect(rememberPreview, [pathname]);
  const id = THEMES[chosen] && !isFlowPath(pathname) && !/^\/(admin|pricing|account)(\/|$)/.test(pathname) ? chosen : null;
  const wish = id ? (id === theme ? greeting : greetingFor(id)) : null;
  if (!id) return <div className="border-b border-line shadow-[0_2px_6px_rgb(0_0_0/0.04)]">{children}</div>;
  return (
    <div className={css.mast} data-season={id} data-festival={THEMES[id].greeting ? '' : undefined}>
      <div className={css.scene} style={{ background: skyCss(id) }}>
        <SceneCanvas key={id} id={id} />
      </div>
      <div className={css.row}>
        {children}
        {wish && <p className={css.wish}>{wish}</p>}
      </div>
    </div>
  );
}
