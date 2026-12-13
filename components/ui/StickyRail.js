'use client';

import { useEffect, useRef } from 'react';

const GAP = 16;

/**
 * A side column that stays beside the text while the reader scrolls, like the
 * right rail on The Hindu's story pages. When it is taller than the window it
 * first scrolls with the page, then stops with its bottom in view, so nothing
 * in it is ever cut off and it needs no scrollbar of its own.
 */
export default function StickyRail({ children, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const place = () => {
      el.style.top = `${Math.min(GAP, window.innerHeight - el.offsetHeight - GAP)}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el, { box: 'border-box' }); // also when its bottom space for the seasonal characters changes
    window.addEventListener('resize', place);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', place);
    };
  }, []);

  return (
    <div ref={ref} className={`sticky-rail lg:sticky lg:top-4 ${className}`}>
      {children}
    </div>
  );
}
