import Link from 'next/link';

/**
 * RocNews wordmark: type plus a small "live signal" glyph.
 * Deliberately NOT a Rocduert logo (none was supplied; it must never be approximated).
 */
export default function Wordmark({ compact = false }) {
  return (
    <Link href="/" className="group inline-flex shrink-0 items-center gap-2" aria-label="RocNews home">
      <span aria-hidden className="relative inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-ink">
        <span className="h-2.5 w-2.5 rounded-full bg-green-2 transition-transform duration-200 group-hover:scale-125" />
        <span className="absolute right-[5px] top-[5px] h-1 w-1 rounded-full bg-paper/70" />
      </span>
      {!compact && (
        <span className="text-[19px] font-extrabold tracking-tight text-ink">
          Roc<span className="text-green">News</span>
        </span>
      )}
    </Link>
  );
}
