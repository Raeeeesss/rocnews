/* Square-cornered device frames for real RocNews screens on the front page. */

/** A browser window: a thin bar with three squares, then the screen. */
export function BrowserFrame({ label = 'RocNews', className = '', children }) {
  return (
    <div className={`border border-ink bg-paper ${className}`}>
      <div className="lp-frame-bar flex items-center gap-1.5 border-b border-line px-3 py-2" aria-hidden>
        <i />
        <i />
        <i />
        <span className="ml-3 text-[11px] font-semibold text-faint">{label}</span>
      </div>
      <div className="relative overflow-hidden">{children}</div>
    </div>
  );
}

/** A phone: a black edge around the screen. */
export function PhoneFrame({ className = '', children }) {
  return <div className={`border-[7px] border-ink bg-ink ${className}`}>{children}</div>;
}

/** A screen picture at its natural ratio. */
export function Screen({ shot, alt, priority = false, className = '' }) {
  if (!shot) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={shot.src}
      width={shot.w}
      height={shot.h}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={`block h-auto w-full ${className}`}
    />
  );
}
