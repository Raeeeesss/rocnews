'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Icon from '@/components/ui/Icon';

/** Alerts bell: swings once when the unread count has gone up since the last page. */
export default function BellLink({ unread = 0 }) {
  const ref = useRef(null);
  useEffect(() => {
    const seen = Number(sessionStorage.getItem('rn_unread') || 0);
    sessionStorage.setItem('rn_unread', String(unread));
    const icon = ref.current?.querySelector('svg');
    if (!icon || unread <= seen) return undefined;
    icon.classList.add('icon-bell-ring');
    const t = setTimeout(() => icon.classList.remove('icon-bell-ring'), 1000);
    return () => clearTimeout(t);
  }, [unread]);
  return (
    <Link ref={ref} href="/notifications" className="btn-ghost relative hidden h-9 w-9 !p-0 lg:inline-flex" aria-label={`Alerts${unread ? ` (${unread} unread)` : ''}`}>
      <Icon name="bell" size={19} />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-green px-1 text-center text-[10px] font-bold leading-4 text-on-green">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
