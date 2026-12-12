'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A story picture in a fixed-ratio frame with square corners. If the
 * publisher's image fails to load (moved, blocked, removed), the topic photo
 * is shown instead, so a story never has an empty frame.
 */
export default function StoryImage({ src, fallback, alt = '', ratio = '16 / 9', priority = false, className = '' }) {
  const [current, setCurrent] = useState(src || fallback);
  const ref = useRef(null);
  // An image that failed before React attached onError (e.g. while hydrating).
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && fallback && current !== fallback) setCurrent(fallback);
  }, [current, fallback]);
  return (
    <span className={`pic ${className}`} style={{ aspectRatio: ratio }}>
      {/* Publisher pictures come from many sites; Next's optimiser would need every host listed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={current}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (fallback && current !== fallback) setCurrent(fallback);
        }}
      />
    </span>
  );
}
