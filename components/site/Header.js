import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import Wordmark from './Wordmark';
import AccountMenu from './AccountMenu';
import BellLink from './BellLink';
import ThemeToggle from './ThemeToggle';

/** 60 px app bar. Sections live in the sidebar (desktop) and the tab bar (phones). */
export default function Header({ user, staff = false, unread = 0, theme = 'system', subscribed = true }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md supports-[backdrop-filter]:bg-paper/75">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="mx-auto flex h-[60px] w-full max-w-[1280px] items-center gap-3 px-4 sm:px-6">
        <Wordmark />
        <Link
          href="/search"
          className="ml-4 hidden h-9 w-full max-w-[340px] items-center gap-2 rounded-full border border-line bg-card px-3.5 text-[14px] text-faint transition-colors hover:border-line-2 md:flex"
        >
          <Icon name="search" size={16} className="shrink-0" />
          <span className="truncate">Search tech news, companies, programmes…</span>
        </Link>
        <div className="ml-auto flex items-center gap-0.5">
          <Link href="/search" className="btn-ghost h-9 w-9 !p-0 md:hidden" aria-label="Search">
            <Icon name="search" size={19} />
          </Link>
          <Link href="/ask" className="btn-ghost hidden h-9 !px-3 lg:inline-flex">
            <Icon name="ask" size={17} /> Ask
          </Link>
          <ThemeToggle initial={theme} />
          {user ? (
            <>
              <BellLink unread={unread} />
              {!subscribed && (
                <Link href="/pricing" className="btn-primary ml-1 hidden h-9 !px-4 sm:inline-flex">
                  Subscribe
                </Link>
              )}
              <AccountMenu name={user.displayName || user.email} staff={staff} />
            </>
          ) : (
            <>
              <Link href="/signin" className="btn-ghost ml-1 h-9 !px-3.5">
                Sign in
              </Link>
              <Link href="/pricing" className="btn-primary hidden h-9 !px-4 sm:inline-flex">
                Get RocNews
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
