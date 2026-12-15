import NextLink from 'next/link';

/**
 * next/link without preloading. Every RocNews page is built for one reader (it
 * reads their sign-in), so preloading a link gains nothing: the tap asks the
 * server anyway. Next.js would still preload each link as it scrolls into view,
 * and that cost grows with every reader: measured 16 Dec 2026, one reader
 * opening Home and scrolling it made 83 background requests and ~590 database
 * trips (only one request was the page). A link preloads only if it asks
 * (prefetch prop).
 */
export default function Link({ prefetch = false, ...props }) {
  return <NextLink prefetch={prefetch} {...props} />;
}
