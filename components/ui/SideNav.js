'use client';

import Link from '@/components/ui/Link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/Icon';

/**
 * Menu of related pages (account pages, About and policy pages). On phones a
 * row of tabs that scrolls sideways; from 1024 px a column on the left that
 * stays in view, with a red rule beside the current page.
 */
export default function SideNav({ title, links }) {
  const pathname = usePathname();
  return (
    <nav aria-label={title} className="lg:sticky lg:top-4">
      <div className="kicker mb-2 hidden lg:block">{title}</div>
      <ul className="-mx-4 flex gap-5 overflow-x-auto border-b border-line px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:border-b-0 lg:border-t lg:border-ink lg:px-0 lg:pt-2">
        {links.map((l) => {
          const current = pathname === l.href;
          return (
            <li key={l.href} className="shrink-0">
              <Link
                href={l.href}
                aria-current={current ? 'page' : undefined}
                className={`flex items-center gap-2.5 whitespace-nowrap border-b-2 py-2.5 text-[14px] lg:border-b-0 lg:border-l-2 lg:py-2 lg:pl-3 ${
                  current ? 'border-red font-bold text-ink' : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                {l.icon && <Icon name={l.icon} size={16} className={`hidden lg:block ${current ? 'text-red' : 'text-muted'}`} />}
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
