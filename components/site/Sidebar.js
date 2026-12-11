'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { MAIN_NAV, MORE_NAV, SECTION_NAV, isActive } from './nav';

function Item({ item, pathname }) {
  const active = isActive(pathname, item.href);
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[14px] font-semibold transition-colors ${
          active ? 'bg-card text-ink shadow-(--shadow-card) ring-1 ring-line' : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
        }`}
      >
        <Icon name={item.icon} size={18} className={`tab-icon ${active ? 'text-green' : 'text-muted group-hover:text-ink-2'}`} />
        {item.label}
      </Link>
    </li>
  );
}

/** Desktop navigation (≥1024 px). Hidden in the admin area, which has its own. */
export default function Sidebar() {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/admin')) return null;
  return (
    <nav aria-label="Sections" className="sticky top-[60px] hidden h-[calc(100dvh-60px)] w-[216px] shrink-0 overflow-y-auto py-5 pr-3 scrollbar-none lg:block">
      <ul className="space-y-0.5">
        {MAIN_NAV.map((i) => <Item key={i.href} item={i} pathname={pathname} />)}
      </ul>
      <div className="kicker mb-1.5 mt-6 px-2.5">Sections</div>
      <ul className="space-y-0.5">
        {SECTION_NAV.map((i) => <Item key={i.href} item={i} pathname={pathname} />)}
      </ul>
      <div className="kicker mb-1.5 mt-6 px-2.5">More</div>
      <ul className="space-y-0.5">
        {MORE_NAV.map((i) => <Item key={i.href} item={i} pathname={pathname} />)}
      </ul>
    </nav>
  );
}
