'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { greetingFor } from '@/lib/seasons';
import { SPECIAL_DAY_IDS } from '@/lib/special-days';
import { isFlowPath } from '../flow';
import { SceneCanvas } from './Masthead';
import { askedTheme, effectsOff, prefersLessMotion } from './settings';
import { skyCss } from './skies';
import css from './masthead.module.css';

const SHOWN_KEY = 'rocnews:opening';
const STAYS_MS = 3600;

/** Which card to open with, or null: a test link, a tap on the day's greeting, or the first visit of the day. */
function cardFor(day, signedIn) {
  if (effectsOff() || prefersLessMotion()) return null;
  const asked = askedTheme();
  if (asked) return greetingFor(asked) ? asked : null;
  const wish = new URLSearchParams(window.location.search).get('wish');
  if (SPECIAL_DAY_IDS.includes(wish) && greetingFor(wish)) return wish;
  if (!day || !signedIn || !greetingFor(day.id)) return null;
  const today = `${day.id}:${day.year}`;
  try {
    if (localStorage.getItem(SHOWN_KEY) === today) return null;
    localStorage.setItem(SHOWN_KEY, today);
  } catch {
    return null; // no storage: it would come back on every page
  }
  return day.id;
}

/**
 * On a festival itself, RocNews opens with the scene filling the screen, the
 * name lighting up and the wish, for a few seconds, once a day. A tap closes
 * it. Only for signed-in readers, so newcomers meet the page itself.
 */
export default function OpeningCard({ day = null, signedIn = false }) {
  const pathname = usePathname() || '/';
  const [id, setId] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const plain = isFlowPath(pathname);

  useEffect(() => {
    if (plain) return undefined;
    // Read now: SpecialDayTune takes ?wish= out of the address right after this.
    const card = cardFor(day, signedIn);
    // Shown after the first paint, so the page itself is never held up.
    const t = setTimeout(() => setId(card), 0);
    return () => clearTimeout(t);
    // once per opening of the app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!id) return undefined;
    const t = setTimeout(() => setLeaving(true), leaving ? 0 : STAYS_MS);
    const end = leaving ? setTimeout(() => setId(null), 700) : 0;
    const key = (e) => e.key === 'Escape' && setLeaving(true);
    document.addEventListener('keydown', key);
    return () => {
      clearTimeout(t);
      clearTimeout(end);
      document.removeEventListener('keydown', key);
    };
  }, [id, leaving]);

  if (!id || plain) return null;
  return (
    <button type="button" onClick={() => setLeaving(true)} className={css.card} data-season={id} data-leaving={leaving || undefined} aria-label={`${greetingFor(id)}. Continue to RocNews`} style={{ background: skyCss(id) }}>
      <SceneCanvas id={id} big />
      <span className={css.cardText}>
        <span className={`${css.name} ${css.cardName}`}>
          Roc<span>News</span>
        </span>
        <span className={css.cardWish}>{greetingFor(id)}</span>
      </span>
    </button>
  );
}
