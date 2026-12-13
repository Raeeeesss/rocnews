'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A story picture in a fixed-ratio frame with square corners. If the picture
 * fails to load (moved, blocked, removed), the frame is taken away, with its
 * caption: the story shows no picture rather than an empty box or an unrelated one.
 */
export default function StoryImage({ src, alt = '', ratio = '16 / 9', priority = false, className = '', caption = null, captionClassName = '', figureClassName = '' }) {
  const [failed, setFailed] = useState(!src);
  const ref = useRef(null);
  // A picture that failed before React attached onError (e.g. while hydrating).
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return null;
  const pic = (
    <span className={`pic ${className}`} style={{ aspectRatio: ratio }}>
      {/* Publisher pictures come from many sites; Next's optimiser would need every host listed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    </span>
  );
  if (!caption) return pic;
  return (
    <figure className={figureClassName}>
      {pic}
      <figcaption className={captionClassName}>{caption}</figcaption>
    </figure>
  );
}
