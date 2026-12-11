import { Geist_Mono, Manrope } from 'next/font/google';
import { cookies } from 'next/headers';
import Header from '@/components/site/Header';
import Footer from '@/components/site/Footer';
import Sidebar from '@/components/site/Sidebar';
import MobileTabBar from '@/components/site/MobileTabBar';
import ServiceWorker from '@/components/pwa/ServiceWorker';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { unreadNotificationCount } from '@/lib/data/user';
import { paywallEnabled, siteUrl } from '@/lib/env';
import './globals.css';

// Pages are session-aware and read live data: render per request (no build-time DB access).
export const dynamic = 'force-dynamic';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'RocNews — Tech news before you miss it', template: '%s · RocNews' },
  description:
    'Every important AI, app, developer and security story the moment it breaks, plus the free credits, betas and startup programmes you can act on. Sources shown, ranked by importance.',
  applicationName: 'RocNews',
  appleWebApp: { capable: true, title: 'RocNews', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: { type: 'website', siteName: 'RocNews', locale: 'en_IN' },
  twitter: { card: 'summary' },
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f6f1' },
    { media: '(prefers-color-scheme: dark)', color: '#121310' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }) {
  const store = await cookies();
  const themeCookie = store.get('rn_theme')?.value;
  const theme = themeCookie === 'light' || themeCookie === 'dark' ? themeCookie : 'system';
  const user = await getCurrentUser();
  const [unread, access] = user
    ? await Promise.all([unreadNotificationCount(user.id).catch(() => 0), readingAccess(user).catch(() => ({ ok: true }))])
    : [0, { ok: false }];
  // Visitors on a paywalled site see marketing pages: no news navigation.
  const visitor = paywallEnabled() && !user;

  return (
    <html lang="en" className={`${manrope.variable} ${geistMono.variable}`} data-theme={theme === 'system' ? undefined : theme} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        <Header user={user} staff={isStaff(user)} unread={unread} theme={theme} subscribed={access.ok} />
        <div className="mx-auto flex w-full max-w-[1280px] lg:px-6">
          {!visitor && <Sidebar />}
          <div className="min-w-0 flex-1">
            <main id="main" className="min-h-[60vh]">
              {children}
            </main>
            <Footer compact={visitor} />
          </div>
        </div>
        {!visitor && <MobileTabBar unread={unread} />}
        <ServiceWorker />
      </body>
    </html>
  );
}
