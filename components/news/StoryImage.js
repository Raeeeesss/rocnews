'use client';

import { useEffect, useRef, useState } from 'react';
import { resizedImage, resizedSrcSet } from '@/lib/image-size';

/**
 * A story picture in a fixed-ratio frame with square corners, sent at the size
 * it is shown (lib/image-size.js; `sizes` says how wide it is on screen). If the
 * smaller copy fails, the original picture is tried; if that fails too (moved,
 * blocked, removed), the frame is taken away, with its caption: the story shows
 * no picture rather than an empty box or an unrelated one.
 */
export default function StoryImage({ src, alt = '', ratio = '16 / 9', priority = false, sizes = '(min-width: 1024px) 50vw, 100vw', className = '', caption = null, captionClassName = '', figureClassName = '' }) {
  const [failed, setFailed] = useState(!src);
  const [original, setOriginal] = useState(false);
  const ref = useRef(null);
  const resized = !original && resizedSrcSet(src);
  const onError = () => (resized ? setOriginal(true) : setFailed(true));
  // A picture that failed before React attached onError (e.g. while hydrating).
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) onError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [original]);
  if (failed) return null;
  const pic = (
    <span className={`pic ${className}`} style={{ aspectRatio: ratio }}>
      {/* Publisher pictures come from many sites; Next's optimiser would need every host listed (and is not free at this volume). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        key={resized ? 'resized' : 'original'}
        src={resized ? resizedImage(src, 720) : src}
        srcSet={resized || undefined}
        sizes={resized ? sizes : undefined}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={onError}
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
