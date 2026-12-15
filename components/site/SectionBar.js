'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import { TOP_NAV, isActive } from './nav';
import { isFlowPath } from './flow';

/** The row of sections under the masthead. Scrolls sideways on phones. */
export default function SectionBar() {
  const pathname = usePathname() || '/';
  if (pathname.startsWith('/admin') || isFlowPath(pathname)) return null;
  return (
    <nav aria-label="Sections" className="border-b border-line">
      <ul className="scrollbar-none mx-auto flex max-w-[1840px] items-stretch gap-5 overflow-x-auto px-4 sm:px-6 lg:justify-center lg:gap-7 lg:px-8 2xl:gap-9 2xl:px-12">
        {TOP_NAV.map((i) => {
          const active = isActive(pathname, i.href);
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? 'page' : undefined}
                className={`block border-b-[3px] pb-2.5 pt-3 font-serif text-[15px] font-bold whitespace-nowrap transition-colors lg:text-[16px] ${
                  active ? 'border-red text-ink' : 'border-transparent text-ink-2 hover:border-line-2 hover:text-ink'
                } ${i.href === '/opportunities' ? 'text-green' : ''}`}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
