'use client';

import { useEffect, useState } from 'react';

const slug = (t) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

/**
 * "On this page": links to the page's section headings (h2 inside the
 * [data-toc] column), with the section being read marked in red. Shows
 * nothing on pages with fewer than three sections.
 */
export default function OnThisPage() {
  const [items, setItems] = useState([]);
  const [active, setActive] = useState('');

  useEffect(() => {
    const heads = [...document.querySelectorAll('[data-toc] h2')].filter((h) => h.textContent.trim());
    const used = new Set();
    const found = heads.map((h) => {
      if (!h.id) {
        let id = slug(h.textContent) || 'section';
        while (used.has(id) || document.getElementById(id)) id += '-x';
        h.id = id;
      }
      used.add(h.id);
      h.style.scrollMarginTop = '16px';
      return { id: h.id, text: h.textContent.trim() };
    });
    // Reading the page's own headings once it is on screen; nothing to subscribe to.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(found);
    if (!heads.length) return undefined;
    const seen = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: '0px 0px -70% 0px' }
    );
    heads.forEach((h) => seen.observe(h));
    return () => seen.disconnect();
  }, []);

  if (items.length < 3) return null;
  return (
    <nav aria-label="On this page">
      <div className="kicker mb-2">On this page</div>
      <ol className="space-y-0.5 border-t border-ink pt-2">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={`block border-l-2 py-1.5 pl-3 text-[13.5px] leading-snug ${active === it.id ? 'border-red font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
