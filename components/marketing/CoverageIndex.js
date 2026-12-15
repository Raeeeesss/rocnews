'use client';

import Link from '@/components/ui/Link';
import { useState } from 'react';
import Icon from '@/components/ui/Icon';

/**
 * "What we cover": the sections as a big numbered index. Pointing at (or
 * tabbing to) a row wipes its section photo into the frame on the right; on
 * phones each row carries a small square photo instead. Rows link to the
 * section, which asks visitors to sign in first.
 */
export default function CoverageIndex({ items }) {
  const [on, setOn] = useState(0);
  const active = items[on] || items[0];
  return (
    <div className="grid gap-x-12 lg:grid-cols-12">
      <ol className="border-t border-ink lg:col-span-7">
        {items.map((it, i) => (
          <li key={it.key} className="border-b border-line">
            <Link
              href={it.href}
              data-on={on === i ? '' : undefined}
              onMouseEnter={() => setOn(i)}
              onFocus={() => setOn(i)}
              className="lp-cover-row grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 py-4 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:py-5"
            >
              <span className="mono self-start pt-1.5 text-[12px] font-bold text-faint sm:pt-3">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0">
                <span className="lp-cover-title block font-sans text-[28px] font-extrabold leading-none tracking-[-0.035em] text-ink sm:text-[42px]">
                  {it.title}
                </span>
                <span className="mt-2 block text-[14px] leading-snug text-muted">{it.description}</span>
              </span>
              <span className="pic h-16 w-16 sm:h-20 sm:w-20 lg:hidden" aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.photo.src} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="lp-arrow hidden text-ink lg:inline-flex" aria-hidden>
                <Icon name="arrow-right" size={26} />
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="hidden lg:col-span-5 lg:block">
        <figure className="sticky top-6">
          <div className="relative aspect-[4/5] overflow-hidden bg-paper-2">
            {items.map((it, i) => (
              <span key={it.key} className="lp-cover-pic" data-on={on === i ? '' : undefined} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.photo.src} alt="" loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
              </span>
            ))}
          </div>
          <figcaption className="mt-2 flex items-baseline justify-between gap-4 text-[12px] text-muted">
            <span className="font-bold uppercase tracking-[0.06em] text-ink">{active.title}</span>
            <span className="text-right">
              Photo: {active.photo.author} / Wikimedia Commons, {active.photo.license}
            </span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
