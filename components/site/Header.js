import Link from 'next/link';
import { connection } from 'next/server';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { unreadNotificationCount } from '@/lib/data/user';
import Icon from '@/components/ui/Icon';
import NavLinks from './NavLinks';
import Wordmark from './Wordmark';
import AccountMenu from './AccountMenu';

export default async function Header() {
  // Every page is personalised (session-aware header), so render per request.
  await connection();
  const user = await getCurrentUser();
  const unread = user ? await unreadNotificationCount(user.id).catch(() => 0) : 0;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/80">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="container-page flex h-14 items-center gap-3">
        <Wordmark />
        <span className="hidden text-[12px] font-medium text-muted lg:inline">Know what matters. Before you miss it.</span>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/search" className="btn-ghost h-9 w-9 !p-0" aria-label="Search">
            <Icon name="search" />
          </Link>
          <Link href="/ask" className="btn-ghost hidden h-9 !px-3 sm:inline-flex">
            <Icon name="ask" size={17} /> Ask
          </Link>
          <Link href="/brief" className="btn-ghost hidden h-9 !px-3 sm:inline-flex">
            <Icon name="brief" size={17} /> Brief
          </Link>
          {user ? (
            <>
              <Link href="/notifications" className="btn-ghost relative h-9 w-9 !p-0" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}>
                <Icon name="bell" />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 min-w-4 rounded-full bg-green px-1 text-center text-[10px] font-bold leading-4 text-white">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </Link>
              <AccountMenu name={user.displayName || user.email} staff={isStaff(user)} />
            </>
          ) : (
            <Link href="/signin" className="btn-primary ml-1 h-9 !px-4">
              Sign in
            </Link>
          )}
        </div>
      </div>
      <div className="container-page pb-2">
        <NavLinks />
      </div>
    </header>
  );
}
