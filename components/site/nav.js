/** Navigation model shared by the sidebar, the mobile tab bar and section chips. */
import { CATEGORY_SECTIONS } from '@/lib/sections';

export const MAIN_NAV = [
  { href: '/', label: 'Top stories', short: 'Home', icon: 'home' },
  { href: '/latest', label: 'Live', short: 'Live', icon: 'live' },
  { href: '/opportunities', label: 'Act now', short: 'Act now', icon: 'bolt' },
  { href: '/for-you', label: 'For you', short: 'For you', icon: 'star' },
];

export const SECTION_NAV = [
  ...Object.entries(CATEGORY_SECTIONS).map(([slug, s]) => ({ href: `/${slug}`, label: s.short, icon: slug })),
  { href: '/india', label: 'India', icon: 'india' },
];

export const MORE_NAV = [
  { href: '/brief', label: 'Daily brief', icon: 'brief' },
  { href: '/ask', label: 'Ask RocNews', icon: 'ask' },
  { href: '/topics', label: 'Companies & topics', icon: 'layers' },
  { href: '/bookmarks', label: 'Saved', icon: 'bookmark' },
];

export function isActive(pathname, href) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}
