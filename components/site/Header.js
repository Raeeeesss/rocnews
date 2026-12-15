import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import { formatDate } from '@/lib/format';
import Wordmark from './Wordmark';
import AccountMenu from './AccountMenu';
import BellLink from './BellLink';
import MenuButton from './MenuButton';
import SectionBar from './SectionBar';
import FlowHide from './FlowHide';
import { RefreshButton } from '@/components/pwa/AppRefresh';
import SeasonGreeting from './SeasonGreeting';

/**
 * Masthead, laid out like The Hindu and The Indian Express: menu, search and
 * today's date on the left, the name in the centre, sign-in and Subscribe on
 * the right, the sections underneath. Signed-out visitors get the same
 * masthead without the menu; sections ask them to sign in.
 */
export default function Header({ user, staff = false, unread = 0, subscribed = true, visitor = false, paywall = false, greeting = null }) {
  const today = formatDate(new Date(), { extra: { weekday: 'long', month: 'long' } });
  return (
    <header className="relative z-40 bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="border-b border-line shadow-[0_2px_6px_rgb(0_0_0/0.04)]">
        <div className="mx-auto grid min-h-[60px] w-full max-w-[1840px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 sm:min-h-[76px] sm:px-6 lg:min-h-[112px] lg:px-8 lg:py-4 2xl:px-12">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <div className="flex items-center gap-0.5">
              {/* Sign-up, payment and set-up pages keep only the name and the account menu. */}
              <FlowHide>
                {!visitor && <MenuButton />}
                {/* Phones: Login on the left and Subscribe on the right keep the name in the middle. */}
                {!user && (
                  <Link href="/signin" className="inline-flex h-10 items-center px-2 text-ink hover:text-red sm:hidden" aria-label="Login">
                    <Icon name="user" size={19} />
                  </Link>
                )}
                {!visitor && (
                  <Link href="/search" className="btn-ghost hidden h-10 !px-2.5 md:inline-flex" aria-label="Search">
                    <Icon name="search" size={19} />
                    <span className="text-[14px]">Search</span>
                  </Link>
                )}
              </FlowHide>
              {/* Home Screen app only: it has no browser reload button. */}
              <RefreshButton />
            </div>
            <FlowHide>
            <p className="hidden pl-1 text-[13px] leading-snug lg:block">
              <span className="font-semibold text-ink">{today}</span>
              {!visitor && (
                <>
                  <br />
                  <Link href="/brief" className="font-bold text-red hover:underline">
                    Today’s brief
                  </Link>
                </>
              )}
              <SeasonGreeting greeting={greeting} lineBreak={visitor} dot={!visitor} />
            </p>
            </FlowHide>
          </div>
          <Wordmark tagline />
          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
            {user ? (
              <>
                <FlowHide>
                  {!visitor && (
                    <Link href="/search" className="btn-ghost h-10 w-10 !p-0 md:hidden" aria-label="Search">
                      <Icon name="search" size={20} />
                    </Link>
                  )}
                  <BellLink unread={unread} />
                  {paywall && !subscribed && (
                    <Link href="/subscribe" className="btn hidden h-9 bg-red !px-4 text-[13px] font-bold uppercase tracking-[0.04em] text-white hover:bg-[#9e1016] sm:inline-flex">
                      Subscribe
                    </Link>
                  )}
                </FlowHide>
                <AccountMenu name={user.displayName || user.email} staff={staff} />
              </>
            ) : (
              <FlowHide>
                <Link href="/signin" className="hidden h-9 items-center gap-1.5 px-2 text-[12.5px] font-bold uppercase tracking-[0.05em] text-ink hover:text-red sm:inline-flex" aria-label="Login">
                  <span className="hidden sm:inline">Login</span> <Icon name="user" size={17} />
                </Link>
                <Link
                  href="/signup"
                  className="btn h-9 whitespace-nowrap bg-red !px-3 text-[12px] font-bold uppercase tracking-[0.04em] text-white hover:bg-[#9e1016] sm:!px-4 sm:text-[12.5px]"
                >
                  {paywall ? 'Subscribe' : 'Join'}
                </Link>
              </FlowHide>
            )}
          </div>
        </div>
      </div>
      <SectionBar />
    </header>
  );
}
