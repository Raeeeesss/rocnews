'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { SECTION_NAV, isActive } from './nav';

/** Horizontal section switcher for phones and tablets (the sidebar takes over on desktop). */
export default function SectionChips({ className = '' }) {
  const pathname = usePathname() || '/';
  const items = [{ href: '/', label: 'Top', icon: 'home' }, { href: '/latest', label: 'Live', icon: 'live' }, ...SECTION_NAV];
  return (
    <nav aria-label="Sections" className={`scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden ${className}`}>
      {items.map((i) => {
        const active = isActive(pathname, i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? 'page' : undefined} className="chip !py-1.5">
            <Icon name={i.icon} size={15} />
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
