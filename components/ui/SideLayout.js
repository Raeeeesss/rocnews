/**
 * Three-column page body, the way news sites set account and policy pages:
 * a menu of related pages on the left, the page in the middle, and help or
 * "On this page" on the right. Columns appear as the screen widens (menu from
 * 1024 px, right column from 1280 px), so wide screens are filled and phones
 * get one clean column with the menu as tabs on top.
 */
export default function SideLayout({ nav, aside, children }) {
  const cols = nav
    ? aside
      ? 'lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_280px] 2xl:grid-cols-[230px_minmax(0,1fr)_320px]'
      : 'lg:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[230px_minmax(0,1fr)]'
    : 'lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]';
  return (
    <div className={`container-page grid gap-x-10 gap-y-6 pb-10 pt-6 2xl:gap-x-12 ${cols}`}>
      {nav && <div className="min-w-0">{nav}</div>}
      <div data-toc className="min-w-0">
        {children}
      </div>
      {aside && (
        <aside className={`min-w-0 ${nav ? 'hidden xl:block' : ''}`}>
          <div className="space-y-8 lg:sticky lg:top-4">{aside}</div>
        </aside>
      )}
    </div>
  );
}

/** A plain box for the right column: small red label, short text, optional links. */
export function AsideBox({ title, children, dark = false }) {
  return (
    <section className={dark ? 'bg-ink p-5 text-white' : 'border-t-2 border-ink pt-3'}>
      <h2 className={`mb-2 text-[12px] font-bold uppercase tracking-[0.1em] ${dark ? 'text-white/70' : 'text-red'}`}>{title}</h2>
      <div className={`space-y-2 text-[13.5px] leading-relaxed ${dark ? 'text-white/85' : 'text-ink-2'}`}>{children}</div>
    </section>
  );
}
