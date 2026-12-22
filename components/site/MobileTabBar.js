'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/Icon';
import { isActive } from './nav';
import { isFlowPath } from './flow';
import { requestRefresh } from '@/components/pwa/AppRefresh';

const TABS = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/latest', label: 'Latest', icon: 'live' },
  { href: '/opportunities', label: 'Act now', icon: 'bolt' },
  { href: '/notifications', label: 'Alerts', icon: 'bell' },
  { href: '/account', label: 'You', icon: 'user' },
];

/**
 * Tapping the tab you are on, as in phone apps: back to the top, and at the
 * top it refreshes the page (fresh news).
 */
function onSameTab(e) {
  e.preventDefault();
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
  else requestRefresh();
}

/** App-style bottom navigation on phones (the installed PWA's main navigation). */
export default function MobileTabBar({ unread = 0 }) {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/admin') || isFlowPath(pathname)) return null;
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line-2 bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map((t) => {
          const active = isActive(pathname, t.href) || (t.href === '/account' && ['/preferences', '/following', '/bookmarks'].some((p) => pathname.startsWith(p)));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? 'page' : undefined}
                onClick={pathname === t.href ? onSameTab : undefined}
                className={`relative flex flex-col items-center gap-0.5 border-t-[3px] pb-1.5 pt-1.5 text-[10.5px] font-semibold ${active ? 'border-ink text-ink' : 'border-transparent text-muted'}`}
              >
                <Icon name={t.icon} size={22} strokeWidth={active ? 2.1 : 1.75} className="tab-icon" filled={false} />
                {t.label}
                {t.href === '/notifications' && unread > 0 && (
                  <span className="absolute left-1/2 top-1.5 ml-2 min-w-4 bg-red px-1 text-center text-[9.5px] font-bold leading-4 text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
