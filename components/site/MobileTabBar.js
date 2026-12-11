'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/Icon';

const TABS = [
  { href: '/', label: 'Top', icon: 'home' },
  { href: '/opportunities', label: 'Opportunities', icon: 'compass' },
  { href: '/brief', label: 'Brief', icon: 'brief' },
  { href: '/ask', label: 'Ask', icon: 'ask' },
  { href: '/for-you', label: 'For You', icon: 'user' },
];

export default function MobileTabBar() {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/admin')) return null;
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${active ? 'text-green' : 'text-muted'}`}>
                <Icon name={t.icon} size={20} strokeWidth={active ? 2.1 : 1.75} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
