'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';

const ORDER = ['system', 'light', 'dark'];
const META = { system: { icon: 'monitor', label: 'Theme: system' }, light: { icon: 'sun', label: 'Theme: light' }, dark: { icon: 'moon', label: 'Theme: dark' } };

/** Cycles system → light → dark. Stored in a cookie so the server renders the right theme (no flash). */
export default function ThemeToggle({ initial = 'system' }) {
  const [theme, setTheme] = useState(ORDER.includes(initial) ? initial : 'system');
  function cycle() {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    setTheme(next);
    const root = document.documentElement;
    if (next === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', next);
    document.cookie = `rn_theme=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  }
  const m = META[theme];
  return (
    <button type="button" onClick={cycle} className="btn-ghost h-9 w-9 !p-0" aria-label={`${m.label}. Change theme`} title={m.label}>
      <Icon key={theme} name={m.icon} size={18} className="icon-pop" />
    </button>
  );
}
