import { Manrope } from 'next/font/google';
import Header from '@/components/site/Header';
import Footer from '@/components/site/Footer';
import MobileTabBar from '@/components/site/MobileTabBar';
import { siteUrl } from '@/lib/env';
import './globals.css';

// Pages are session-aware and read live data: render per request (no build-time DB access).
export const dynamic = 'force-dynamic';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: 'RocNews — Know What Matters. Before You Miss It.', template: '%s · RocNews' },
  description:
    'Verified world news, AI and technology, India and Kerala, sports, and startup opportunities you can act on — ranked by importance, with every source shown.',
  applicationName: 'RocNews',
  openGraph: { type: 'website', siteName: 'RocNews', locale: 'en_IN' },
  twitter: { card: 'summary' },
};

export const viewport = {
  themeColor: '#faf8f3',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="min-h-screen font-sans">
        <Header />
        <main id="main" className="min-h-[60vh]">
          {children}
        </main>
        <Footer />
        <MobileTabBar />
      </body>
    </html>
  );
}
