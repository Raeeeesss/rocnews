'use client';

/**
 * Puts one theme on the page, in three parts:
 *  - sky:    what falls (canvas, sky.js): snow in winter and at Christmas,
 *            confetti and fireworks at New Year
 *  - settle: what sits on the page itself — snow on the RocNews letters and
 *            on headlines and pictures, icicles, lights across the top; for
 *            each festival its own way of dressing the name, the masthead
 *            line and the pictures (festive.js), all placed over the real
 *            elements
 *  - cast:   characters at the bottom, only for winter, Christmas and New
 *            Year — the snowman, Santa, poppers and balloons
 * Festival themes never rain things down the page or put props in the corners.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import css from './scene.module.css';
import { pick, rnd, snowBokeh, snowClump, snowCrystal, startSky } from './sky';
import { Beads, Frost, Icicles, Sleigh, SnowDrift, SnowMound, StarLantern, Strand, rng } from './art';
import { BulbFrame, BulbText, Charm, ClayDiya, Filigree, Flypast, KasavuFrame, KasavuRule, KonnaBranch, Lantern, POOKALAM_RINGS, Pookalam, RainDrops, StarBand, TricolourFrame, TricolourRule } from './festive';
import { istDay, onamDay, ymd } from '@/lib/seasons';
import { SnowCap, capDepth, measureLine } from './snowcap';

const pic = (name) => `/seasonal/${name}.webp`;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** What each theme shows. */
const THEMES = {
  winter: { sky: 'snow', snow: true, icicles: true, cast: true },
  christmas: { sky: 'snow', snow: true, icicles: true, strand: 'lights', hang: 'stars', cast: true },
  newyear: { sky: 'confetti', fireworks: [2.2, 5], cast: true },
  republic: { bulbs: true, flypast: true },
  vishu: { hang: 'konna', pictures: 'konna' },
  eid: { hang: 'eid', pictures: 'filigree', rule: 'stars' },
  monsoon: { drops: true, beads: true },
  independence: { rule: 'tricolour', pictures: 'tricolour' },
  onam: { hang: 'pookalam', pictures: 'kasavu', rule: 'kasavu' },
  diwali: { hang: 'kandil', diyas: true, pictures: 'diyas' },
};

/* ------------------------------------------------------------------ sky */

const CONFETTI = [
  ['#e63946', '#a4161a'],
  ['#3a86ff', '#1d4ed8'],
  ['#2ec27e', '#15803d'],
  ['#ff70a6', '#c2185b'],
  ['#ffbe0b', '#c98a00'],
  ['#8338ec', '#5b21b6'],
];

function confettiPiece() {
  const metal = Math.random() < 0.3 ? pick(['212,175,55', '200,200,210']) : null;
  const [color, back] = pick(CONFETTI);
  return { confetti: true, w: rnd(4, 7), h: rnd(8, 13), color, back, metal, round: Math.random() < 0.15, flip: rnd(3, 8), vr: rnd(-3, 3), vy: rnd(45, 95), sway: rnd(10, 30), swayFreq: rnd(0.6, 1.4), alpha: 1 };
}

function buildSky(kind) {
  if (kind === 'snow') {
    const clumps = Array.from({ length: 10 }, snowClump);
    const crystals = Array.from({ length: 5 }, snowCrystal);
    const bokeh = snowBokeh();
    return {
      density: 7500,
      min: 50,
      max: 180,
      mode: 'fall',
      wind: 14,
      land: true,
      depthBias: 1.5,
      make(z) {
        if (z > 0.95) return { sprite: bokeh, size: rnd(20, 34), vy: rnd(70, 110), sway: rnd(10, 30), swayFreq: rnd(0.4, 0.9), alpha: rnd(0.35, 0.55) };
        if (z > 0.5 && Math.random() < 0.3)
          return { sprite: pick(crystals), size: lerp(10, 22, z), vy: lerp(26, 58, z) * rnd(0.85, 1.15), sway: rnd(10, 26), swayFreq: rnd(0.5, 1.2), vr: rnd(-0.8, 0.8), tumble: rnd(0.6, 1.5), alpha: lerp(0.8, 1, z) };
        return { sprite: pick(clumps), size: lerp(4, 17, z * z) * rnd(0.85, 1.2), vy: lerp(18, 62, z) * rnd(0.8, 1.2), sway: rnd(6, 22), swayFreq: rnd(0.4, 1.1), vr: rnd(-0.5, 0.5), alpha: lerp(0.55, 1, z) };
      },
    };
  }
  if (kind === 'confetti') {
    return { density: 16000, min: 18, max: 80, mode: 'fall', wind: 8, make: () => confettiPiece() };
  }
  return null;
}

/* --------------------------------------------------------------- settle */

function textNodes(el) {
  const out = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (walk.currentNode.nodeValue.trim()) out.push(walk.currentNode);
  return out;
}

/** The printed extent of a masthead column (text and controls, not the empty box). */
function inkExtent(el) {
  let left = Infinity;
  let right = -Infinity;
  const range = document.createRange();
  for (const node of textNodes(el)) {
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      left = Math.min(left, r.left);
      right = Math.max(right, r.right);
    }
  }
  for (const c of el.querySelectorAll('a, button, svg')) {
    const r = c.getBoundingClientRect();
    if (r.width < 1) continue;
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  }
  return { left, right };
}

function visible(el) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

/** Elements that move on their own (sticky boxes, side-scrolling rows) can't carry snow placed on the page. */
function movesOnItsOwn(el) {
  for (let p = el; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.position === 'sticky' || cs.position === 'fixed') return true;
    if (p !== el && (cs.overflowX === 'auto' || cs.overflowX === 'scroll')) return true;
  }
  return false;
}

/** A stable name for an element, so its snow keeps growing instead of starting over after a re-measure. */
const names = new WeakMap();
let nextName = 1;
function nameOf(el) {
  if (!names.has(el)) {
    names.set(el, nextName);
    nextName += 1;
  }
  return names.get(el);
}

/** How far the Onam pookalam has grown today: one more ring each day from Atham to Thiruvonam. */
function pookalamToday() {
  const day = istDay(new Date());
  const onam = onamDay(ymd(day).y);
  const n = onam == null ? 10 : 10 - (onam - day);
  // outside Onam (a test link) it is shown finished
  return POOKALAM_RINGS[n >= 1 && n <= 10 ? n - 1 : 9];
}

let flypast = null;
/** The Republic Day flypast happens once a visit, on the first page opened. */
function flypastThisVisit() {
  if (flypast === null) {
    try {
      flypast = !sessionStorage.getItem('rocnews:flypast');
      sessionStorage.setItem('rocnews:flypast', '1');
    } catch {
      flypast = true;
    }
  }
  return flypast;
}

/** Measure the page and list what should sit on it, in page coordinates. */
function measure(cfg) {
  const sx = window.scrollX;
  const sy = window.scrollY;
  const vh = window.innerHeight;
  const mobile = document.documentElement.clientWidth < 1024;
  const items = [];
  const surfaces = [];
  const seedFrom = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

  const header = document.querySelector('header');
  const mast = header?.querySelector(':scope > div');
  const mastRect = mast?.getBoundingClientRect();
  const limit = vh * 2.4;

  const drift = (k, layer, x, y, w, h, extra = {}) => {
    items.push({ t: 'drift', k, layer, x: x + sx, y: y + sy - h, w, h, seed: seedFrom(k), ...extra });
    surfaces.push({ x1: x + sx, x2: x + sx + w, y: y + sy - h * 0.55 });
  };

  // snow lying on the letters of a line of text
  const cap = (k, layer, el, grow, delay) => {
    const m = measureLine(el);
    if (!m || m.right - m.left < 20) return;
    const T = capDepth(m.size);
    const x0 = m.left - 4;
    const y0 = m.top - T - 4;
    const chars = m.chars.map((c) => ({ ...c, x: c.x - x0, base: c.base - y0 }));
    items.push({ t: 'cap', k, layer, x: x0 + sx, y: y0 + sy, w: m.right - m.left + 8, h: m.bottom - m.top + T + 4, size: m.size, chars, seed: seedFrom(k), grow, delay });
    surfaces.push({ x1: m.left + sx, x2: m.right + sx, y: m.top + sy + (m.bottom - m.top) * 0.3 });
  };

  if (cfg.snow) {
    const word = header?.querySelector('a[aria-label="RocNews home"] > span');
    if (word) cap('wordmark', 'top', word, 18, 0.5);
    if (mastRect) {
      drift('mast', 'top', mastRect.left, mastRect.bottom + 0.5, mastRect.width, mobile ? 5 : 8, { taper: 0.1, grow: '22s' });
      if (cfg.icicles) items.push({ t: 'icicles', k: 'ice', layer: 'top', x: mastRect.left + sx, y: mastRect.bottom + sy, w: mastRect.width, seed: 5, maxLen: mobile ? 9 : 13 });
    }
    const button = header?.querySelector('a.btn');
    if (button && visible(button)) {
      const r = button.getBoundingClientRect();
      drift('btn', 'top', r.left - 3, r.top + 1, r.width + 6, 7, { taper: 0.2, grow: '18s' });
    }
  }

  const main = document.querySelector('main');
  const near = (r) => r.top < limit && r.bottom > -vh * 1.2;
  const headings = main
    ? [...main.querySelectorAll('h1, h2, h3')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 90 && near(r) && visible(el) && !movesOnItsOwn(el);
        })
        .slice(0, 22)
    : [];
  const pictures = main
    ? [...main.querySelectorAll('img')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width >= 140 && r.height >= 70 && near(r) && !movesOnItsOwn(el);
        })
        .slice(0, 10)
    : [];

  if (cfg.snow) {
    headings.forEach((el) => {
      const n = nameOf(el);
      cap(`h${n}`, 'main', el, 20 + (n % 4) * 4, (n * 0.7) % 6);
    });
    pictures.forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      drift(`img${n}`, 'main', r.left - 3, r.top + 2, r.width + 6, clamp(r.width * 0.032, 7, 16), { taper: 0.15, drips: 1, grow: '24s', delay: `${((n % 6) * 0.8).toFixed(1)}s` });
      items.push({ t: 'frost', k: `fr${n}`, layer: 'main', x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, seed: 7 + n });
    });
  }

  if (cfg.beads) {
    pictures.forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      items.push({ t: 'beads', k: `bimg${n}`, layer: 'main', x: r.left + sx, y: r.top + sy - 11, w: r.width, seed: 19 + n });
      surfaces.push({ x1: r.left + sx, x2: r.right + sx, y: r.top + sy });
    });
  }

  // the name in the middle of the masthead: nothing hangs over it
  const nameRect = header?.querySelector('a[aria-label="RocNews home"]')?.getBoundingClientRect();

  // Christmas lights across the top of the page (smaller on phones, where the masthead is short)
  if (cfg.strand && mastRect) {
    const scale = mobile ? 0.62 : 1;
    items.push({ t: 'strand', k: 'strand', layer: 'top', x: mastRect.left + sx, y: mastRect.top + sy, w: mastRect.width / scale, scale });
  }

  // the line under the masthead, dressed for the day
  if (cfg.rule && mastRect) {
    const h = { tricolour: 14, kasavu: 10, stars: 14 }[cfg.rule];
    const mid = nameRect ? (nameRect.left + nameRect.width / 2 - mastRect.left) / mastRect.width : 0.5;
    items.push({ t: 'rule', k: 'rule', layer: 'top', kind: cfg.rule, x: mastRect.left + sx, y: mastRect.bottom + sy - h / 2, w: mastRect.width, mid });
  }

  // Republic Day: the name outlined in lights, and one flypast over the masthead
  if (cfg.bulbs) {
    const word = header?.querySelector('a[aria-label="RocNews home"] > span');
    const m = word && measureLine(word);
    if (m) {
      const x0 = m.left - 6;
      const y0 = m.top - 6;
      items.push({ t: 'bulbtext', k: 'bulbname', layer: 'top', x: x0 + sx, y: y0 + sy, w: m.right - m.left + 12, h: m.bottom - m.top + 12, size: m.size, chars: m.chars.map((c) => ({ ...c, x: c.x - x0, base: c.base - y0 })) });
    }
  }
  if (cfg.flypast && !mobile && mastRect && flypastThisVisit()) items.push({ t: 'flypast', k: 'flypast', layer: 'top', x: mastRect.left + sx, y: mastRect.top + sy + 3, w: mastRect.width });

  // the pictures, dressed for the day
  if (cfg.bulbs || cfg.pictures) {
    pictures.forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      const x = r.left + sx;
      const y = r.top + sy;
      if (cfg.bulbs) items.push({ t: 'bulbframe', k: `bf${n}`, layer: 'main', x, y, w: r.width, h: r.height, delay: 0.6 + (n % 5) * 0.35 });
      else if (cfg.pictures === 'tricolour') items.push({ t: 'triframe', k: `tf${n}`, layer: 'main', x, y, w: r.width, h: r.height, delay: (n % 5) * 0.2 });
      else if (cfg.pictures === 'kasavu') items.push({ t: 'kasavu', k: `kf${n}`, layer: 'main', x, y, w: r.width, h: r.height, delay: (n % 5) * 0.25 });
      else if (cfg.pictures === 'filigree') {
        const size = Math.round(clamp(Math.min(r.width, r.height) * 0.34, 38, 90));
        items.push({ t: 'filigree', k: `fa${n}`, layer: 'main', x, y, size, turn: 0, delay: (n % 4) * 0.4 });
        items.push({ t: 'filigree', k: `fb${n}`, layer: 'main', x: x + r.width - size, y: y + r.height - size, size, turn: 180, delay: 1 + (n % 4) * 0.4 });
      } else if (cfg.pictures === 'konna') {
        // a sprig of konna laid on the top edge, near the right-hand corner
        const w = Math.round(clamp(r.width * 0.4, 70, 150));
        const h = Math.round(clamp(r.height * 0.42, 40, 88));
        items.push({ t: 'konna', k: `kp${n}`, layer: 'main', x: x + r.width - w - 6, y: y - 4, w, h, seed: 41 + (n % 9) * 3 });
      } else if (cfg.pictures === 'diyas') {
        // clay lamps lined along the top edge, as along a parapet
        const dw = mobile ? 15 : 19;
        const dh = (dw / 62) * 64;
        const count = Math.round(clamp(r.width / 85, 2, 7));
        for (let i = 0; i < count; i += 1) {
          const u = (i + 0.5) / count;
          items.push({ t: 'diya', k: `dp${n}-${i}`, layer: 'main', x: x + r.width * u - dw / 2, y: y - dh * 0.97, w: dw, h: dh, delay: -(((n * 7 + i * 3) % 10) * 0.23).toFixed(2) });
        }
      }
    });
  }

  // rain drops gathering under the masthead rule
  if (cfg.drops && mastRect) items.push({ t: 'drops', k: 'drops', layer: 'top', x: mastRect.left + sx, y: mastRect.bottom + sy - 0.5, w: mastRect.width });

  // the empty spaces either side of the name, for what hangs or stands there
  if ((cfg.hang || cfg.diyas) && mastRect) {
    const row = mast.firstElementChild;
    const [left, mid, right] = row ? row.children : [];
    if (left && mid && right) {
      const a = inkExtent(left);
      const b = mid.getBoundingClientRect();
      const c = inkExtent(right);
      const top = mastRect.top + sy;
      const room = mastRect.height - (mobile ? 6 : 10);
      const gap = mobile ? 10 : 28;
      // a side with nothing printed on it (on phones) runs to the page margin
      const edge = mobile ? 12 : 24;
      const from = Number.isFinite(a.right) ? a.right : mastRect.left + edge - gap;
      const to = Number.isFinite(c.left) ? c.left : mastRect.right - edge + gap;
      const zones = [
        [from + gap, b.left - gap],
        [b.right + gap, to - gap],
      ].filter(([x1, x2]) => Number.isFinite(x1) && Number.isFinite(x2) && x2 - x1 > (mobile ? 34 : 60));
      zones.forEach(([x1, x2], zi) => {
        const zw = x2 - x1;
        const at = (u) => x1 + sx + zw * u;
        if ((cfg.hang === 'stars' || cfg.hang === 'kandil') && !mobile) {
          const palette = cfg.hang === 'kandil' ? 'orange' : 'red';
          const size = zi === 1 ? 62 : 50;
          const string = clamp(room - size * 1.32 - 4, 6, 40);
          items.push({ t: 'star', k: `st${zi}`, layer: 'top', x: at(zi === 1 ? 0.55 : 0.4) - size / 2, y: top, size, string, palette, scale: (room / ((size * (100 + string + 32)) / 100)).toFixed(3) });
        } else if (cfg.hang === 'eid') {
          const list = mobile ? [zi ? 'star' : 'crescent'] : zi === 0 ? ['lantern', 'crescent'] : ['star', 'lantern'];
          list.forEach((what, i) => items.push({ t: 'eid', k: `e${zi}${i}`, layer: 'top', what, x: at((i + 0.5) / list.length), y: top, room }));
        } else if (cfg.hang === 'konna') {
          items.push({ t: 'konna', k: `k${zi}`, layer: 'top', x: x1 + sx, y: top, w: zw, h: room, seed: 13 + zi * 5 });
        } else if (cfg.hang === 'pookalam') {
          const size = Math.round(clamp(Math.min(room * 0.8, zw * 0.62), 26, 92));
          const S = Math.round(size * 1.3);
          items.push({ t: 'pookalam', k: `pk${zi}`, layer: 'top', x: at(0.5) - S / 2, y: top + (mastRect.height - S) / 2, size, seed: 21 + zi * 4, grown: pookalamToday() });
        }
        if (cfg.diyas) {
          // clay lamps standing on the rule under the masthead
          const dw = mobile ? 20 : 30;
          const dh = (dw / 62) * 64;
          const spots = mobile || zw < 200 ? [zi ? 0.8 : 0.2] : [0.1, 0.9];
          spots.forEach((u, i) => items.push({ t: 'diya', k: `d${zi}${i}`, layer: 'top', x: at(u) - dw / 2, y: mastRect.bottom + sy - dh * 0.98, w: dw, delay: -((zi * 2 + i) * 0.37).toFixed(2) }));
        }
      });
    }
  }

  // Things on the masthead are drawn inside the header (so its menus still
  // cover them); give those positions relative to the header.
  const hr = header?.getBoundingClientRect();
  const ox = hr ? hr.left + sx : 0;
  const oy = hr ? hr.top + sy : 0;
  for (const it of items) {
    if (it.layer !== 'top') continue;
    it.x -= ox;
    it.y -= oy;
  }
  const bottom = items.reduce((mx, it) => (it.layer === 'main' ? Math.max(mx, it.y + (it.h || it.size || 20) + 8) : mx), 0);
  const sig = items.map((it) => `${it.k}:${Math.round(it.x)},${Math.round(it.y)},${Math.round(it.w || 0)}`).join('|');
  return { items, surfaces, height: bottom, sig };
}

function SettleItem({ it }) {
  const pos = { left: it.x, top: it.y };
  switch (it.t) {
    case 'cap':
      return <SnowCap k={it.k} chars={it.chars} w={it.w} h={it.h} size={it.size} seed={it.seed} grow={it.grow} delay={it.delay} style={pos} />;
    case 'drift':
      return <SnowDrift w={it.w} h={it.h} seed={it.seed} taper={it.taper} drips={it.drips} className={css.grow} style={{ ...pos, '--grow': it.grow || '22s', '--delay': it.delay || '0s' }} />;
    case 'icicles':
      return <Icicles w={it.w} seed={it.seed} maxLen={it.maxLen} className={css.hangGrow} dripClass={css.drip} style={{ ...pos, '--grow': '34s', '--delay': '3s' }} />;
    case 'frost':
      return <Frost w={it.w} h={it.h} seed={it.seed} className={css.fadeIn} style={{ ...pos, '--grow': '28s', '--delay': '2s' }} />;
    case 'beads':
      return <Beads w={it.w} seed={it.seed} runClass={css.run} className={css.fadeIn} style={{ ...pos, '--grow': '10s' }} />;
    case 'strand':
      return (
        <div style={{ ...pos, transform: `scale(${it.scale})`, transformOrigin: '0 0' }}>
          <Strand w={it.w} twinkleClass={css.twinkle} />
        </div>
      );
    case 'star':
      return (
        <div style={{ ...pos, transform: `scale(${Math.min(1, it.scale)})`, transformOrigin: '50% 0' }}>
          <div className={css.sway}>
            <StarLantern size={it.size} string={it.string} palette={it.palette} />
          </div>
        </div>
      );
    case 'rule':
      return (
        <div style={pos}>
          {it.kind === 'tricolour' && <TricolourRule w={it.w} chakraAt={it.mid} spinClass={css.spin} className={css.unfurl} />}
          {it.kind === 'kasavu' && <KasavuRule w={it.w} className={css.unfurl} />}
          {it.kind === 'stars' && <StarBand w={it.w} className={css.unfurl} />}
        </div>
      );
    case 'bulbtext':
      return (
        <div style={pos}>
          <BulbText chars={it.chars} w={it.w} h={it.h} size={it.size} onClass={css.lightOn} glowClass={css.breathe} />
        </div>
      );
    case 'bulbframe':
      return (
        <div style={pos}>
          <BulbFrame w={it.w} h={it.h} delay={it.delay} sweepClass={css.sweep} glowClass={css.breathe} />
        </div>
      );
    case 'flypast':
      return (
        <div style={pos}>
          <Flypast w={it.w} flyClass={css.jets} trailClass={css.smoke} fadeClass={css.smokeFade} />
        </div>
      );
    case 'triframe':
      return <TricolourFrame w={it.w} h={it.h} className={css.fadeIn} style={{ ...pos, '--grow': '1.6s', '--delay': `${it.delay}s` }} />;
    case 'kasavu':
      return <KasavuFrame w={it.w} h={it.h} className={css.fadeIn} style={{ ...pos, position: 'absolute', '--grow': '2.4s', '--delay': `${it.delay}s` }} />;
    case 'filigree':
      return (
        <div style={pos}>
          <Filigree size={it.size} turn={it.turn} delay={it.delay} drawClass={css.draw} popClass={css.pop} />
        </div>
      );
    case 'drops':
      return (
        <div style={pos}>
          <RainDrops w={it.w} dripClass={css.dropGrow} />
        </div>
      );
    case 'pookalam':
      return (
        <div style={pos}>
          <Pookalam size={it.size} seed={it.seed} grown={it.grown} />
        </div>
      );
    case 'konna':
      return (
        <div style={pos}>
          <KonnaBranch w={it.w} h={it.h} seed={it.seed} swayClass={css.swayStrand} />
        </div>
      );
    case 'diya':
      return (
        <div style={pos}>
          <ClayDiya w={it.w} delay={it.delay} flameClass={css.diyaFlame} haloClass={css.halo} />
        </div>
      );
    case 'eid': {
      if (it.what === 'lantern') {
        const w = Math.round(clamp(it.room * 0.32, 22, 36));
        const chain = Math.round(clamp(it.room - (w / 40) * 86 - 4, 6, 50));
        return (
          <div className={css.sway} style={{ ...pos, left: it.x - w / 2, animationDuration: '6.5s' }}>
            <Lantern w={w} chain={chain} glowClass={css.glow} />
          </div>
        );
      }
      const size = Math.round(it.what === 'crescent' ? clamp(it.room * 0.36, 22, 40) : clamp(it.room * 0.26, 16, 28));
      const string = Math.round(clamp(it.room * (it.what === 'crescent' ? 0.5 : 0.32) - size * 0.4, 4, it.room - size));
      return (
        <div className={css.sway} style={{ ...pos, left: it.x - size / 2, animationDuration: it.what === 'crescent' ? '5s' : '4.2s' }}>
          <Charm what={it.what} size={size} string={string} />
        </div>
      );
    }
    default:
      return null;
  }
}

function Settle({ cfg, theme, pathname, surfacesRef }) {
  const [state, setState] = useState(null);

  useEffect(() => {
    let raf = 0;
    let timer = 0;
    let sig = '';
    const run = () => {
      const m = measure(cfg);
      surfacesRef.current = m.surfaces;
      if (m.sig === sig) return;
      sig = m.sig;
      setState({ ...m, header: document.querySelector('header') });
    };
    // Phones: measuring takes a moment, so it waits until the reader has stopped
    // scrolling for a while and no finger is on the screen (scrolling stays smooth).
    const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    let touchedAt = 0;
    const onTouch = () => {
      touchedAt = performance.now();
    };
    const schedule = (wait = 160) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (coarse && performance.now() - touchedAt < 900) return schedule(600);
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(run);
      }, wait);
    };
    const soon = () => schedule();
    const onScroll = () => schedule(coarse ? 1500 : 350);
    schedule();
    document.fonts?.ready?.then(soon);
    const later = [900, 2500, 6000].map((ms) => setTimeout(soon, ms));
    window.addEventListener('resize', soon);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
    const main = document.querySelector('main');
    if (ro && main) ro.observe(main);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      later.forEach(clearTimeout);
      window.removeEventListener('resize', soon);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      ro?.disconnect();
      surfacesRef.current = [];
    };
  }, [cfg, theme, pathname, surfacesRef]);

  if (!state) return null;
  const list = (name) => state.items.filter((it) => it.layer === name).map((it) => <SettleItem key={`${it.t}-${it.k}`} it={it} />);
  // Snow on headlines and pictures sits under the header and the live-updates
  // bar; things on the masthead are drawn inside the header, under its menus.
  return (
    <>
      {createPortal(
        <div className={css.settle} style={{ height: state.height, zIndex: 29 }} data-settle="main" aria-hidden="true">
          {list('main')}
        </div>,
        document.body,
      )}
      {state.header?.isConnected &&
        createPortal(
          <div className={css.settleTop} data-settle="top" aria-hidden="true">
            {list('top')}
          </div>,
          state.header,
        )}
    </>
  );
}

/* ----------------------------------------------------------------- cast */

const narrowQuery = '(max-width: 1023px)';
const subscribeResize = (cb) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};
const subscribeNarrow = (cb) => {
  const m = window.matchMedia(narrowQuery);
  m.addEventListener?.('change', cb);
  return () => m.removeEventListener?.('change', cb);
};

function Img({ name, size, style, className }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={pic(name)} alt="" width={size} height={size} className={className} style={style} draggable={false} />;
}

function Cast({ theme, skyRef }) {
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(narrowQuery).matches, () => false);
  const vw = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1280);
  const s = narrow ? 0.52 : 1;
  // above the phone tab bar, when the page has one
  const tab = useSyncExternalStore(subscribeResize, () => document.querySelector('nav[aria-label="Primary"]')?.offsetHeight || 0, () => 0);
  const b = `${tab}px`;
  const at = (px) => `calc(${b} + ${Math.round(px * s)}px)`;
  const z = (px) => Math.round(px * s);

  // Side columns that follow the reader keep clear of the characters (globals.css).
  useEffect(() => {
    document.documentElement.classList.add('has-cast');
    return () => document.documentElement.classList.remove('has-cast');
  }, []);

  // New Year: party poppers fire confetti now and then (computers: phones have no poppers)
  useEffect(() => {
    if (theme !== 'newyear' || narrow) return undefined;
    const fire = () => {
      const sky = skyRef.current;
      if (!sky) return;
      // from the mouths of the two poppers in the bottom corners
      const k = narrow ? 0.52 : 1;
      const h = window.innerHeight - (document.querySelector('nav[aria-label="Primary"]')?.offsetHeight || 0) - 20;
      const w = window.innerWidth;
      sky.burst(60 * k, h - 60 * k, { angle: -Math.PI / 2 + 0.55, spread: 0.45, count: 70, make: confettiPiece });
      sky.burst(w - 60 * k, h - 60 * k, { angle: -Math.PI / 2 - 0.55, spread: 0.45, count: 70, make: confettiPiece });
    };
    const first = setTimeout(fire, 1200);
    const every = setInterval(fire, 22000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [theme, narrow, skyRef]);

  // Phones have no free margin: a character standing in the bottom corner sits on
  // the headlines and hides their words. There only the moving ones (sleigh,
  // balloons) show; computers keep the whole cast in the side margins.
  const snowman = !narrow && (
    <>
      <SnowMound key="m1" w={z(180)} h={z(36)} seed={3} style={{ left: z(-14), bottom: b }} />
      <Img key="sm" name="snowman" size={z(112)} style={{ left: z(22), bottom: at(18), filter: 'drop-shadow(0 3px 3px rgba(30,50,80,0.25))' }} />
    </>
  );
  const bank = !narrow && <SnowDrift key="bank" w={vw + 20} h={16} seed={17} taper={0.06} className={css.grow} style={{ left: -10, bottom: -3, '--grow': '30s' }} />;

  let content = null;
  if (theme === 'winter') {
    content = (
      <>
        {bank}
        {snowman}
        {!narrow && (
          <>
            <div className={css.waddle} style={{ bottom: at(8) }}>
              <Img name="penguin" size={z(56)} className={css.rock} style={{ display: 'block' }} />
            </div>
            <div className={css.ski} style={{ bottom: at(12) }}>
              <Img name="skier" size={z(64)} style={{ display: 'block' }} />
            </div>
          </>
        )}
      </>
    );
  } else if (theme === 'christmas') {
    content = (
      <>
        {bank}
        {snowman}
        {!narrow && (
          <>
            <div className={css.peek} style={{ right: z(128), bottom: at(10) }}>
              <Img name="santa" size={z(96)} style={{ display: 'block', filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.25))' }} />
            </div>
            <SnowMound w={z(250)} h={z(40)} seed={4} style={{ right: z(-14), bottom: b }} />
            <Img name="tree" size={z(124)} style={{ right: z(16), bottom: at(20), filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.2))' }} />
            <Img name="gift" size={z(44)} style={{ right: z(112), bottom: at(18) }} />
            <Img name="gift" size={z(34)} style={{ right: z(6), bottom: at(16), filter: 'hue-rotate(150deg)' }} />
          </>
        )}
        <div className={css.fly} style={{ top: narrow ? '11vh' : '17vh' }}>
          <div style={{ transform: `scale(${s})`, transformOrigin: '0 0' }}>
          <div className={css.flyBob} style={{ position: 'relative', width: 300, height: 90 }}>
            <svg width="300" height="90" style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
              <path d="M40,52 Q90,66 128,62" stroke="#6b3a1f" strokeWidth="1.4" fill="none" />
              <path d="M92,50 Q115,60 132,60" stroke="#6b3a1f" strokeWidth="1.4" fill="none" />
            </svg>
            <Img name="deer" size={64} style={{ position: 'absolute', left: 0, top: 6 }} />
            <Img name="deer" size={64} style={{ position: 'absolute', left: 56, top: 0 }} />
            <Img name="santa" size={62} style={{ position: 'absolute', left: 176, top: -6 }} />
            <Img name="gift" size={34} style={{ position: 'absolute', left: 240, top: 8 }} />
            <Sleigh width={160} style={{ position: 'absolute', left: 124, top: 12 }} />
          </div>
          </div>
        </div>
      </>
    );
  } else if (theme === 'newyear') {
    const balloons = [
      [6, 0, 0, 15],
      [18, 200, 5, 18],
      [82, 40, 9, 16],
      [93, 290, 2, 19],
      [70, 120, 12, 17],
    ];
    content = (
      <>
        {!narrow && (
          <>
            <Img name="popper" size={z(74)} style={{ left: z(14), bottom: at(6) }} />
            <Img name="popper" size={z(74)} style={{ right: z(14), bottom: at(6), transform: 'scaleX(-1)' }} />
          </>
        )}
        {balloons.map(([left, hue, delay, dur]) => (
          <Img key={left} name="balloon" size={z(70)} className={css.rise} style={{ left: `${left}%`, bottom: -90, filter: `hue-rotate(${hue}deg) drop-shadow(0 4px 4px rgba(0,0,0,0.15))`, '--delay': `${delay}s`, '--dur': `${dur}s` }} />
        ))}
      </>
    );
  }
  return (
    <div className={css.cast} aria-hidden="true" data-cast={theme}>
      {content}
    </div>
  );
}

/* ---------------------------------------------------------------- scene */

/** Phones and tablets (touch, or a narrow window): the scene moves this long after the app opens. */
export const PHONE_MOTION_MS = 8000;
export const phoneLike = () => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;

export default function Scene({ theme, pathname }) {
  const cfg = THEMES[theme];
  const canvasRef = useRef(null);
  const skyRef = useRef(null);
  const surfacesRef = useRef([]);

  // lets globals.css recolour the name for the day (Independence Day)
  useEffect(() => {
    if (!cfg) return undefined;
    document.documentElement.dataset.festival = theme;
    return () => {
      delete document.documentElement.dataset.festival;
    };
  }, [cfg, theme]);

  // Phones: the scene moves for the first seconds, then holds still (scene.module.css,
  // sky.js): endless motion kept phones busy at rest and made scrolling lag.
  useEffect(() => {
    if (!cfg || !phoneLike()) return undefined;
    const t = setTimeout(() => {
      document.documentElement.dataset.sceneStill = '1';
    }, PHONE_MOTION_MS);
    return () => {
      clearTimeout(t);
      delete document.documentElement.dataset.sceneStill;
    };
  }, [cfg]);

  useEffect(() => {
    if (!cfg?.sky) return undefined;
    let cancelled = false;
    let sky = null;
    Promise.resolve(buildSky(cfg.sky)).then((spec) => {
      if (cancelled || !canvasRef.current || !spec) return;
      sky = startSky(canvasRef.current, { ...spec, fireworks: cfg.fireworks }, { getSurfaces: () => surfacesRef.current });
      skyRef.current = sky;
    });
    return () => {
      cancelled = true;
      sky?.stop();
      skyRef.current = null;
    };
  }, [cfg]);

  if (!cfg) return null;
  return (
    <>
      {cfg.sky && <canvas ref={canvasRef} className={css.sky} aria-hidden="true" data-season={theme} />}
      <Settle cfg={cfg} theme={theme} pathname={pathname} surfacesRef={surfacesRef} />
      {cfg.cast && <Cast theme={theme} skyRef={skyRef} />}
    </>
  );
}
