'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BrowserFrame } from './Frames';

const STEP_MS = 6500;
const REDUCE = '(prefers-reduced-motion: reduce)';
const watchMotion = (cb) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

/**
 * A tour of real RocNews screens: a numbered list on the left, the screen in a
 * browser frame on the right. It moves to the next screen every few seconds
 * while it is on screen, and stops when the visitor points at it, chooses a
 * screen or asks for reduced motion.
 */
export default function ProductTour({ items, captured }) {
  const [on, setOn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const still = useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCE).matches, () => false);
  const root = useRef(null);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = visible && !paused && !still;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setOn((i) => (i + 1) % items.length), STEP_MS);
    return () => clearTimeout(t);
  }, [running, on, items.length]);

  const active = items[on];
  return (
    <div
      ref={root}
      className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-12"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      data-paused={running ? undefined : ''}
    >
      <ol className="order-2 border-t border-ink lg:order-1 lg:col-span-4" aria-label="Screens">
        {items.map((it, i) => (
          <li key={it.key} className="border-b border-line">
            <button
              type="button"
              onClick={() => {
                setOn(i);
                setPaused(true);
              }}
              aria-current={on === i ? 'true' : undefined}
              className="group block w-full py-3.5 text-left"
            >
              <span className="flex items-baseline gap-3">
                <span className={`mono text-[12px] font-bold ${on === i ? 'text-red' : 'text-faint'}`}>{String(i + 1).padStart(2, '0')}</span>
                <span className={`font-sans text-[19px] font-extrabold tracking-[-0.025em] ${on === i ? 'text-ink' : 'text-muted group-hover:text-ink'}`}>
                  {it.title}
                </span>
              </span>
              {on === i && <span className="mt-1.5 block pl-8 text-[14px] leading-relaxed text-muted">{it.text}</span>}
              <span className="mt-3 block h-[2px] bg-line" aria-hidden>
                {on === i && <span key={`${on}-${running}`} className="lp-progress" style={{ '--t': `${STEP_MS}ms` }} />}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <figure className="order-1 lg:order-2 lg:col-span-8 lg:sticky lg:top-6">
        <BrowserFrame label={`RocNews · ${active.title}`}>
          <div className="relative" style={{ aspectRatio: `${items[0].shot.w} / ${items[0].shot.h}` }}>
            {items.map((it, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={it.key}
                src={it.shot.src}
                alt={on === i ? `RocNews ${it.title.toLowerCase()} screen` : ''}
                aria-hidden={on === i ? undefined : true}
                loading="lazy"
                decoding="async"
                className="lp-shot h-full w-full object-cover object-top"
                data-on={on === i ? '' : undefined}
              />
            ))}
          </div>
        </BrowserFrame>
        <figcaption className="mt-2 text-[12px] text-muted">
          Real RocNews screens, {captured}. Headlines change all day; reading them needs an account.
        </figcaption>
      </figure>
    </div>
  );
}
