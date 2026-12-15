import Link from '@/components/ui/Link';

/**
 * Frame for the account, payment and set-up pages: one centred column with
 * room at the sides, the step bar, a title, then the step itself. Phones get
 * the same layout as computers, only narrower; nothing sits beside the form.
 */
export default function FlowPage({ steps = null, title, subtitle = null, wide = false, children }) {
  return (
    <div className={`mx-auto w-full px-4 pb-14 pt-6 sm:px-6 sm:pt-10 ${wide ? 'max-w-[680px]' : 'max-w-[480px]'}`}>
      {steps}
      {title && <h1 className="font-serif text-[27px] font-bold leading-[1.15] tracking-[-0.01em] text-ink sm:text-[32px]">{title}</h1>}
      {subtitle && <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">{subtitle}</p>}
      <div className={title ? 'mt-6' : ''}>{children}</div>
      <p className="mt-12 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-[13px] text-muted">
        <Link href="/terms" className="hover:text-ink hover:underline">Terms</Link>
        <Link href="/privacy" className="hover:text-ink hover:underline">Privacy</Link>
        <Link href="/refunds" className="hover:text-ink hover:underline">Refunds</Link>
        <Link href="/contact" className="hover:text-ink hover:underline">Help</Link>
      </p>
    </div>
  );
}
