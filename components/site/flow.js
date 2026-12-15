/**
 * Pages of the way in: account, payment and set-up. They show only what the
 * step needs (research on checkouts: menus, tab bars and decorations on these
 * pages pull people away and hide text), so the section bar, the tab bar,
 * the footer and the seasonal scene stay off here.
 */
export const FLOW_PATHS = ['/signup', '/signin', '/forgot-password', '/reset-password', '/auth', '/subscribe', '/onboarding'];

export function isFlowPath(pathname = '') {
  return FLOW_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
