'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { MAIN_NAV, MORE_NAV, SECTION_NAV } from './nav';

/** Full menu (all sections and features), opened from the masthead. */
export default function MenuButton() {
  // The menu remembers the page it was opened on, so moving to another page closes it.
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === pathname;
  const setOpen = (v) => setOpenOn(v ? pathname : null);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpenOn(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const col = (title, items) => (
    <div>
      <div className="mb-2 border-b border-line pb-1.5 text-[11.5px] font-bold uppercase tracking-[0.06em] text-muted">{title}</div>
      <ul className="space-y-0.5">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="block py-1.5 text-[15px] font-semibold text-ink hover:text-green">
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div ref={ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu" className="btn-ghost h-10 w-10 !p-0" aria-label={open ? 'Close menu' : 'Open menu'}>
        <Icon name={open ? 'x' : 'menu'} size={22} />
      </button>
      {open && (
        <div id="site-menu" className="absolute inset-x-0 top-full z-50 border-b border-line-2 bg-paper shadow-(--shadow-pop)">
          <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-6 sm:grid-cols-3 sm:px-6 lg:px-8">
            {col('News', MAIN_NAV)}
            {col('Sections', SECTION_NAV)}
            {col('More', MORE_NAV)}
          </div>
        </div>
      )}
    </div>
  );
}
