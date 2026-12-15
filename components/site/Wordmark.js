import Link from '@/components/ui/Link';

/**
 * RocNews masthead: the name set in the masthead face (Playfair Display),
 * with the line under it on wide screens, as Indian papers print theirs.
 * Deliberately NOT a Rocduert logo (none was supplied; it must never be approximated).
 */
export default function Wordmark({ size = 'lg', tagline = false }) {
  return (
    <Link href="/" className="inline-flex shrink-0 flex-col items-center" aria-label="RocNews home">
      <span
        className={`font-display font-black leading-[0.9] tracking-[-0.025em] text-ink ${
          size === 'lg' ? 'text-[30px] sm:text-[40px] lg:text-[52px]' : 'text-[26px]'
        }`}
      >
        Roc<span className="text-red">News</span>
      </span>
      {tagline && (
        <span className="mt-1.5 hidden font-serif text-[10.5px] uppercase tracking-[0.22em] text-ink-2 lg:block" aria-hidden>
          Tech news before you miss it
        </span>
      )}
    </Link>
  );
}
