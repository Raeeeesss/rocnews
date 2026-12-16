'use client';

import Link from '@/components/ui/Link';
import { useEffect, useRef, useState } from 'react';
import { signOutAction } from '@/app/actions/auth';
import Icon from '@/components/ui/Icon';

const LINKS = [
  { href: '/for-you', label: 'For You' },
  { href: '/bookmarks', label: 'Bookmarks' },
  { href: '/collections', label: 'Collections' },
  { href: '/opportunities/tracker', label: 'Opportunity tracker' },
  { href: '/following', label: 'Following' },
  { href: '/preferences', label: 'Notifications & topics' },
  { href: '/account', label: 'Account' },
];

export default function AccountMenu({ name, staff }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="ml-1 inline-flex h-9 w-9 items-center justify-center bg-ink text-sm font-bold text-white"
        aria-label="Account menu"
      >
        {initial}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 overflow-hidden border border-line-2 bg-paper p-1.5 text-sm shadow-(--shadow-pop)">
          <div className="truncate px-3 py-2 text-xs text-muted">{name}</div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} role="menuitem" onClick={() => setOpen(false)} className="block px-3 py-2 font-medium text-ink-2 hover:bg-paper-2">
              {l.label}
            </Link>
          ))}
          {staff && (
            <Link href="/admin" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 font-semibold text-green hover:bg-paper-2">
              <Icon name="shield" size={16} /> Admin
            </Link>
          )}
          <form action={signOutAction} className="border-t border-line pt-1.5 mt-1.5">
            <button type="submit" role="menuitem" className="block w-full px-3 py-2 text-left font-medium text-ink-2 hover:bg-paper-2">
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
