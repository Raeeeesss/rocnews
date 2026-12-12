'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';

/**
 * A YouTube video that loads only when played: the video's own picture and a
 * play button first, then YouTube's privacy-enhanced player (no cookies until
 * the reader presses play).
 */
export default function VideoEmbed({ videoId, title, channel, className = '' }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-ink ${className}`}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 block h-full w-full text-left" aria-label={`Play video: ${title}${channel ? `, from ${channel}` : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden />
          <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center bg-red text-white shadow-lg transition-transform group-hover:scale-110" aria-hidden>
            <Icon name="play" size={24} filled />
          </span>
        </button>
      )}
    </div>
  );
}
