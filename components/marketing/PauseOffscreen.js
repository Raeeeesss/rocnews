'use client';

import { useEffect, useRef } from 'react';

/**
 * Marks the landing page's sections that are out of sight (data-offscreen), so
 * their looping demos stand still until the reader scrolls to them
 * (landing.css). Without it a phone runs well over a hundred animations at once.
 */
export default function PauseOffscreen() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current?.closest('.lp');
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) delete e.target.dataset.offscreen;
          else e.target.dataset.offscreen = '';
        }
      },
      { rootMargin: '150px 0px' },
    );
    const parts = root.querySelectorAll(':scope > section, :scope > div > section');
    parts.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
