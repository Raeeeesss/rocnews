/** Navigation model shared by the header section bar, the menu and the mobile tab bar. */
import { CATEGORY_SECTIONS } from '@/lib/sections';

/** The section bar under the masthead, in newspaper order. */
export const TOP_NAV = [
  { href: '/', label: 'Home' },
  { href: '/latest', label: 'Latest' },
  { href: '/world', label: 'World' },
  ...Object.entries(CATEGORY_SECTIONS).map(([slug, s]) => ({ href: `/${slug}`, label: s.short })),
  { href: '/india', label: 'India' },
  { href: '/opportunities', label: 'Act now' },
];

export const MAIN_NAV = [
  { href: '/', label: 'Top stories', short: 'Home', icon: 'home' },
  { href: '/latest', label: 'Latest', short: 'Latest', icon: 'live' },
  { href: '/opportunities', label: 'Act now', short: 'Act now', icon: 'bolt' },
  { href: '/for-you', label: 'For you', short: 'For you', icon: 'star' },
];

export const SECTION_NAV = [
  ...Object.entries(CATEGORY_SECTIONS).map(([slug, s]) => ({ href: `/${slug}`, label: s.title, icon: slug })),
  { href: '/world', label: 'World', icon: 'world' },
  { href: '/india', label: 'India Tech', icon: 'india' },
];

export const MORE_NAV = [
  { href: '/brief', label: 'Daily brief', icon: 'brief' },
  { href: '/videos', label: 'Videos', icon: 'video' },
  { href: '/ask', label: 'Ask RocNews', icon: 'ask' },
  { href: '/topics', label: 'Companies & topics', icon: 'layers' },
  { href: '/bookmarks', label: 'Saved stories', icon: 'bookmark' },
  { href: '/search', label: 'Search', icon: 'search' },
];

export function isActive(pathname, href) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}
