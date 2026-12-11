'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const PRIMARY_NAV = [
  { href: '/', label: 'Top' },
  { href: '/latest', label: 'Latest' },
  { href: '/opportunities', label: 'Opportunities', accent: true },
  { href: '/world', label: 'World' },
  { href: '/india', label: 'India' },
  { href: '/kerala', label: 'Kerala' },
  { href: '/ai', label: 'AI' },
  { href: '/technology', label: 'Tech' },
  { href: '/startups', label: 'Startups' },
  { href: '/business', label: 'Business' },
  { href: '/tools', label: 'Tools' },
  { href: '/research', label: 'Research' },
  { href: '/sports', label: 'Sports' },
];

export default function NavLinks() {
  const pathname = usePathname() || '/';
  return (
    <nav aria-label="Sections" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {PRIMARY_NAV.map((item) => {
        const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13.5px] font-semibold transition-colors ${
              active ? 'bg-ink text-paper' : item.accent ? 'text-green hover:bg-green-soft' : 'text-ink-2 hover:bg-paper-2'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
