'use client';

import { useEffect } from 'react';
import { SEEN_COOKIE } from '@/lib/seen';

function current() {
  const m = document.cookie.match(new RegExp(`(?:^|; )${SEEN_COOKIE}=([^;]*)`));
  const t = m ? Date.parse(decodeURIComponent(m[1])) : NaN;
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Remembers that the reader has now seen the front page as it was made at
 * `at`, so the next look marks only stories after it as NEW. Never moves
 * back in time (an older copy of the page shown by Back does not count).
 */
export default function SeenMark({ at }) {
  useEffect(() => {
    const t = Date.parse(at);
    if (Number.isNaN(t) || t <= current()) return;
    const secure = location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${SEEN_COOKIE}=${encodeURIComponent(new Date(t).toISOString())}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax${secure}`;
  }, [at]);
  return null;
}
