import { Suspense } from 'react';
import { Merriweather, Playfair_Display, Roboto } from 'next/font/google';
import Header from '@/components/site/Header';
import Footer from '@/components/site/Footer';
import MobileTabBar from '@/components/site/MobileTabBar';
import FlowHide from '@/components/site/FlowHide';
import ServiceWorker from '@/components/pwa/ServiceWorker';
import InstallNudge from '@/components/pwa/InstallNudge';
import AppAlertsPrompt from '@/components/pwa/AppAlertsPrompt';
import { PullToRefresh } from '@/components/pwa/AppRefresh';
import UpdateNotice from '@/components/pwa/UpdateNotice';
import SpecialDayTune from '@/components/pwa/SpecialDayTune';
import OpeningCard from '@/components/site/seasonal/OpeningCard';
import NavProgress from '@/components/site/NavProgress';
import { getCurrentUser, isStaff } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { unreadNotificationCount } from '@/lib/data/user';
import { paywallEnabled, signInRequired, siteUrl } from '@/lib/env';
import { currentTheme } from '@/lib/seasons';
import { specialDay } from '@/lib/special-days';
import AuthLinkCatcher from '@/components/auth/AuthLinkCatcher';
import './globals.css';

// Pages are session-aware and read live data: render per request (no build-time DB access).
export const dynamic = 'force-dynamic';

// The type of an Indian newspaper front page (The Hindu, Indian Express): Merriweather for
// headlines and article text, Playfair Display for the masthead and section titles,
// Roboto for labels and controls.
const merriweather = Merriweather({ subsets: ['latin'], variable: '--font-merriweather', display: 'swap', style: ['normal', 'italic'], axes: ['opsz'] });
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap', style: ['normal', 'italic'] });
const roboto = Roboto({ subsets: ['latin'], variable: '--font-roboto', display: 'swap' });

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'RocNews — Tech news before you miss it', template: '%s · RocNews' },
  description:
    'Every important AI, app, developer and security story the moment it breaks, plus the free credits, betas and startup programmes you can act on. Sources shown, ranked by importance.',
  applicationName: 'RocNews',
  appleWebApp: { capable: true, title: 'RocNews', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: { type: 'website', siteName: 'RocNews', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export const viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }) {
  const user = await getCurrentUser();
  const [unread, access] = user
    ? await Promise.all([unreadNotificationCount(user.id).catch(() => 0), readingAccess(user).catch(() => ({ ok: true }))])
    : [0, { ok: false }];
  // Signed-out visitors see the public pages only: no news navigation.
  const visitor = signInRequired() && !user;
  // Snow, petals, rain…: chosen from today's date in India, so it changes by itself.
  const season = currentTheme();
  // Festivals open with a card, on the day itself (lib/special-days.js).
  const today = specialDay();

  return (
    <html lang="en" className={`${merriweather.variable} ${playfair.variable} ${roboto.variable}`}>
      <body className="min-h-dvh bg-paper font-sans">
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <Header user={user} staff={isStaff(user)} unread={unread} subscribed={access.ok && access.reason !== 'trial'} visitor={visitor} paywall={paywallEnabled()} season={season.id} greeting={season.greeting} />
        <main id="main" className="min-h-[60vh]">
          {children}
        </main>
        <FlowHide>
          <Footer compact={visitor} />
        </FlowHide>
        <AuthLinkCatcher />
        {!visitor && <MobileTabBar unread={unread} />}
        {/* Readers only: alerts are for signed-in readers, and visitors meet Subscribe first. */}
        {user && !visitor && <InstallNudge />}
        {/* Opened from the Home Screen: notifications first, signed in or not. */}
        <AppAlertsPrompt signedIn={Boolean(user)} />
        {/* Pull down to refresh, header refresh button and same-tab refresh (Home Screen app). */}
        <PullToRefresh />
        {/* Home Screen app left open: a small bar when a newer RocNews is live. */}
        <UpdateNotice tabBar={!visitor} />
        <ServiceWorker />
        {/* Before SpecialDayTune: both read ?wish= from the address, and that one removes it. */}
        <OpeningCard day={today && { id: today.id, year: today.year }} signedIn={Boolean(user)} />
        <SpecialDayTune />
      </body>
    </html>
  );
}
