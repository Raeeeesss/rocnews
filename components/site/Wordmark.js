import Link from 'next/link';

/**
 * RocNews wordmark: a plain typographic mark with a small signal glyph.
 * It is deliberately NOT a Rocduert logo (none was supplied; it must never be approximated).
 */
export default function Wordmark({ compact = false }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2" aria-label="RocNews home">
      <span aria-hidden className="relative inline-flex h-6 w-6 items-center justify-center rounded-md bg-ink">
        <span className="h-2 w-2 rounded-full bg-green-2 transition-transform group-hover:scale-125" />
      </span>
      {!compact && (
        <span className="text-[19px] font-extrabold tracking-tight text-ink">
          Roc<span className="text-green">News</span>
        </span>
      )}
    </Link>
  );
}
