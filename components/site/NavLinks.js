'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const PRIMARY_NAV = [
  { href: '/', label: 'Top' },
  { href: '/latest', label: 'Live' },
  { href: '/opportunities', label: 'Act now', accent: true },
  { href: '/ai', label: 'AI' },
  { href: '/apps', label: 'Apps' },
  { href: '/developers', label: 'Developers' },
  { href: '/devices', label: 'Devices' },
  { href: '/security', label: 'Security' },
  { href: '/startups', label: 'Startups' },
  { href: '/tools', label: 'Launches' },
  { href: '/india', label: 'India' },
  { href: '/research', label: 'Research' },
  { href: '/industry', label: 'Industry' },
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
