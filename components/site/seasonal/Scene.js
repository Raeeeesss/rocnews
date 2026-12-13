'use client';

/**
 * Puts one theme on the page, in three parts:
 *  - sky:    what falls or rises (canvas, sky.js)
 *  - settle: what sits on the page itself — snow on the RocNews letters and
 *            on headlines and pictures, icicles, frost, rain beads, strands of
 *            lights or marigold across the top, lanterns hanging in the
 *            masthead's empty space (positioned over the real elements)
 *  - cast:   characters and props in the corners — Santa, the snowman,
 *            Maveli, diyas, the flag…
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import css from './scene.module.css';
import { autumnLeaf, ember, floret, glint, image, petal, pick, rnd, snowBokeh, snowClump, snowCrystal, startSky } from './sky';
import { Beads, Fanoos, Frost, Icicles, KonnaChain, Maveli, PaperBoat, Pookalam, Rangoli, Sleigh, SnowDrift, SnowMound, StarLantern, Strand, Uruli, rng } from './art';
import { startFlag } from './flag';
import { SnowCap, capDepth, measureLine } from './snowcap';

const pic = (name) => `/seasonal/${name}.webp`;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** What each theme shows. */
const THEMES = {
  winter: { sky: 'snow', snow: true, icicles: true },
  christmas: { sky: 'snow', snow: true, icicles: true, strand: 'lights', hang: 'stars' },
  newyear: { sky: 'confetti', fireworks: [2.2, 5] },
  republic: { sky: 'tricolour', strand: 'bunting' },
  independence: { sky: 'tricolour', strand: 'bunting' },
  summer: { sky: 'motes', hang: 'kite' },
  vishu: { sky: 'konna', hang: 'konna' },
  eid: { sky: 'glints', hang: 'eid' },
  monsoon: { sky: 'rain', beads: true },
  onam: { sky: 'petals', strand: 'marigold' },
  autumn: { sky: 'leaves', leaves: true },
  diwali: { sky: 'embers', strand: 'marigold', hang: 'kandil', fireworks: [4.5, 9] },
};

/* ------------------------------------------------------------------ sky */

function weighted(list) {
  const total = list.reduce((s, [, wgt]) => s + wgt, 0);
  return () => {
    let x = Math.random() * total;
    for (const [item, wgt] of list) {
      x -= wgt;
      if (x <= 0) return item;
    }
    return list[0][0];
  };
}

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

async function buildSky(kind) {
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
  if (kind === 'petals') {
    const [hibiscus, blossom] = await Promise.all([image(pic('hibiscus')), image(pic('blossom'))]);
    const next = weighted(
      [
        [petal('marigold', '#ffb703', '#e85d04'), 5],
        [petal('marigold', '#ffd166', '#f77f00'), 4],
        [petal('round', '#fff3b0', '#ffc300'), 3],
        [floret(4, ['#c1121f', '#ff5c5c'], '#ffd60a', 6.5, 7.5), 3],
        [floret(5, ['#ffffff', '#ffffff'], '#eeeeee', 4.6, 5.2, 'rgba(0,0,0,0.38)'), 2],
        [petal('hibiscus', '#ff4d6d', '#c9184a'), 2],
        [petal('leaf', '#74c69d', '#2d6a4f'), 1.4],
        [hibiscus, hibiscus ? 0.5 : 0],
        [blossom, blossom ? 0.5 : 0],
      ].filter(([s, wgt]) => s && wgt),
    );
    return {
      density: 15000,
      min: 22,
      max: 85,
      mode: 'fall',
      wind: 10,
      make(z) {
        const sprite = next();
        const whole = sprite === hibiscus || sprite === blossom;
        return { sprite, size: whole ? lerp(14, 24, z) : lerp(10, 21, z), vy: lerp(30, 68, z) * rnd(0.85, 1.15), sway: rnd(14, 36), swayFreq: rnd(0.5, 1.3), vr: rnd(-1.6, 1.6), tumble: whole ? 0 : rnd(1.2, 3), alpha: lerp(0.85, 1, z) };
      },
    };
  }
  if (kind === 'konna') {
    const next = weighted([
      [floret(5, ['#f2b705', '#fff176'], '#c97b00', 6.5, 7.5, 'rgba(120,70,0,0.35)', '#b5651d'), 5],
      [floret(5, ['#ffc300', '#fff3a0'], '#d18b00', 6, 7, 'rgba(120,70,0,0.35)', '#b5651d'), 3],
      [petal('round', '#fff59d', '#f9c80e'), 4],
      [petal('leaf', '#8bc34a', '#33691e'), 1],
    ]);
    return {
      density: 16000,
      min: 20,
      max: 80,
      mode: 'fall',
      wind: 10,
      make: (z) => ({ sprite: next(), size: lerp(9, 19, z), vy: lerp(28, 60, z) * rnd(0.85, 1.15), sway: rnd(12, 30), swayFreq: rnd(0.5, 1.2), vr: rnd(-1.4, 1.4), tumble: rnd(1, 2.6), alpha: lerp(0.85, 1, z) }),
    };
  }
  if (kind === 'leaves') {
    const maple = await image(pic('maple'));
    const next = weighted(
      [
        [autumnLeaf('#e76f51', '#9b2226'), 3],
        [autumnLeaf('#f4a261', '#bc6c25'), 3],
        [autumnLeaf('#e9c46a', '#a07800'), 2],
        [autumnLeaf('#d00000', '#6a040f'), 2],
        [autumnLeaf('#c89f6a', '#7f5539'), 2],
        [maple, maple ? 2 : 0],
      ].filter(([s, wgt]) => s && wgt),
    );
    return {
      density: 22000,
      min: 14,
      max: 55,
      mode: 'fall',
      wind: 22,
      make: (z) => ({ sprite: next(), size: lerp(14, 30, z), vy: lerp(30, 62, z) * rnd(0.85, 1.15), sway: rnd(20, 50), swayFreq: rnd(0.4, 1), vr: rnd(-1.8, 1.8), tumble: rnd(0.8, 2), windy: 1.5, alpha: 1 }),
    };
  }
  if (kind === 'tricolour') {
    const next = weighted([
      [petal('round', '#ffc285', '#ff8c1a'), 4],
      [petal('round', '#ffffff', '#ececec', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.22)'), 3],
      [petal('round', '#4fc24f', '#0b6e0b'), 4],
      [petal('marigold', '#ffb703', '#e85d04'), 2],
    ]);
    return {
      density: 15000,
      min: 22,
      max: 85,
      mode: 'fall',
      wind: 10,
      make: (z) => ({ sprite: next(), size: lerp(10, 20, z), vy: lerp(32, 66, z) * rnd(0.85, 1.15), sway: rnd(12, 32), swayFreq: rnd(0.5, 1.3), vr: rnd(-1.6, 1.6), tumble: rnd(1.2, 3), alpha: 1 }),
    };
  }
  if (kind === 'confetti') {
    return { density: 16000, min: 18, max: 80, mode: 'fall', wind: 8, make: () => confettiPiece() };
  }
  if (kind === 'glints') {
    const sprites = [glint('255,196,64'), glint('255,222,140'), glint('240,180,60')];
    return {
      density: 26000,
      min: 14,
      max: 46,
      mode: 'twinkle',
      band: 0.55,
      make: () => ({ sprite: pick(sprites), size: rnd(10, 26), vy: rnd(-2, 4), sway: rnd(2, 6), twinkle: rnd(1.5, 4), life: rnd(4, 9), alpha: rnd(0.75, 1) }),
    };
  }
  if (kind === 'embers') {
    const sprites = ['255,140,0', '255,190,40', '255,96,20'].map(ember);
    return {
      density: 24000,
      min: 16,
      max: 55,
      mode: 'rise',
      wind: 6,
      make: () => ({ sprite: pick(sprites), size: rnd(7, 15), vy: -rnd(30, 70), sway: rnd(8, 20), swayFreq: rnd(0.8, 1.8), flicker: rnd(4, 9), alpha: rnd(0.7, 1) }),
    };
  }
  if (kind === 'motes') {
    const sprite = ember('255,196,90');
    return {
      density: 30000,
      min: 12,
      max: 40,
      mode: 'rise',
      wind: 4,
      make: () => ({ sprite, size: rnd(5, 10), vy: -rnd(6, 16), sway: rnd(8, 18), swayFreq: rnd(0.3, 0.8), flicker: rnd(1, 3), alpha: rnd(0.35, 0.7) }),
    };
  }
  // rain
  return {
    density: 8500,
    min: 50,
    max: 170,
    mode: 'fall',
    wind: -50,
    splash: true,
    depthBias: 1.3,
    make: (z) => ({ rain: true, len: lerp(10, 26, z), width: lerp(0.6, 1.5, z), vy: lerp(480, 920, z), vx: -30, color: 'rgb(96,118,146)', alpha: lerp(0.18, 0.5, z), groundAt: rnd(0, 26) }),
  };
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
    if (mastRect) {
      items.push({ t: 'beads', k: 'bmast', layer: 'top', x: mastRect.left + sx, y: mastRect.bottom + sy - 12, w: mastRect.width, seed: 9 });
      surfaces.push({ x1: mastRect.left + sx, x2: mastRect.right + sx, y: mastRect.bottom + sy });
    }
    pictures.forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      items.push({ t: 'beads', k: `bimg${n}`, layer: 'main', x: r.left + sx, y: r.top + sy - 11, w: r.width, seed: 19 + n });
      surfaces.push({ x1: r.left + sx, x2: r.right + sx, y: r.top + sy });
    });
  }

  if (cfg.leaves) {
    const rest = (k, layer, x, y, n) => {
      const r = rng(seedFrom(k));
      for (let i = 0; i < n; i += 1) items.push({ t: 'leaf', k: `${k}-${i}`, layer, x: x + sx + r() * 40 - 20, y: y + sy - 12 - r() * 6, size: 22 + r() * 12, rot: r() * 120 - 60, hue: Math.round(r() * 50) });
    };
    if (mastRect) [0.18, 0.64, 0.86].forEach((u, i) => rest(`lm${i}`, 'top', mastRect.left + mastRect.width * u, mastRect.bottom, 1));
    pictures.slice(0, 6).forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      rest(`li${n}`, 'main', r.left + r.width * (0.15 + ((n * 37) % 60) / 100), r.top + 4, 1 + (n % 2));
    });
    headings.slice(0, 3).forEach((el) => {
      const n = nameOf(el);
      const r = el.getBoundingClientRect();
      rest(`lh${n}`, 'main', r.left + Math.min(r.width, 400) * 0.7, r.top + 6, 1);
    });
  }

  // strands across the top of the page
  if (cfg.strand && mastRect) {
    // smaller on phones, where the masthead is short
    const scale = mobile ? 0.62 : 1;
    const name = header.querySelector('a[aria-label="RocNews home"]')?.getBoundingClientRect();
    const avoid = name ? [(name.left - mastRect.left - 24) / scale, (name.right - mastRect.left + 24) / scale] : null;
    items.push({ t: 'strand', k: 'strand', layer: 'top', kind: cfg.strand, x: mastRect.left + sx, y: mastRect.top + sy, w: mastRect.width / scale, scale, avoid });
  }

  // lanterns and flowers hanging into the empty parts of the masthead
  if (cfg.hang && mastRect && !mobile) {
    const row = mast.firstElementChild;
    const [left, mid, right] = row ? row.children : [];
    if (left && mid && right) {
      const a = inkExtent(left);
      const b = mid.getBoundingClientRect();
      const c = inkExtent(right);
      const top = mastRect.top + sy;
      const room = mastRect.height - 10;
      const zones = [
        [a.right + 28, b.left - 28],
        [b.right + 28, c.left - 28],
      ].filter(([x1, x2]) => x2 - x1 > 60);
      zones.forEach(([x1, x2], zi) => {
        const zw = x2 - x1;
        const at = (u) => x1 + sx + zw * u;
        if (cfg.hang === 'stars' || cfg.hang === 'kandil') {
          const palette = cfg.hang === 'kandil' ? 'orange' : 'red';
          const size = zi === 1 ? 62 : 50;
          const string = clamp(room - size * 1.32 - 4, 6, 40);
          items.push({ t: 'star', k: `st${zi}`, layer: 'top', x: at(zi === 1 ? 0.55 : 0.4) - size / 2, y: top, size, string, palette, scale: (room / ((size * (100 + string + 32)) / 100)).toFixed(3) });
        } else if (cfg.hang === 'eid') {
          const list = zi === 0 ? ['fanoos', 'crescent'] : ['star', 'fanoos'];
          list.forEach((what, i) => {
            const u = (i + 0.5) / list.length;
            const drop = clamp(room * (i ? 0.45 : 0.62), 20, room);
            items.push({ t: 'eid', k: `e${zi}${i}`, layer: 'top', what, x: at(u), y: top, drop, room });
          });
        } else if (cfg.hang === 'kite') {
          if (zi === 1) items.push({ t: 'kite', k: 'kite', layer: 'top', x: at(0.55) - 28, y: top + 4, size: clamp(room - 30, 36, 60) });
        } else if (cfg.hang === 'konna') {
          const n = clamp(Math.floor(zw / 70), 1, 4);
          for (let i = 0; i < n; i += 1) {
            const len = room * (0.5 + ((i * 37 + zi * 17) % 40) / 100) - 24;
            items.push({ t: 'konna', k: `k${zi}${i}`, layer: 'top', x: at((i + 0.5) / n) - 22, y: top, len, seed: 13 + i + zi * 5 });
          }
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
    case 'leaf':
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={pic('maple')} alt="" width={it.size} height={it.size} className={css.fadeIn} style={{ ...pos, transform: `rotate(${it.rot}deg)`, filter: `hue-rotate(${it.hue}deg) saturate(0.9) drop-shadow(0 1px 1px rgba(0,0,0,0.25))`, '--grow': '8s' }} />;
    case 'strand':
      return (
        <div style={{ ...pos, transform: `scale(${it.scale})`, transformOrigin: '0 0' }}>
          <Strand kind={it.kind} w={it.w} avoid={it.avoid} twinkleClass={css.twinkle} flutterClass={css.flutter} swayClass={css.swayStrand} />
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
    case 'kite':
      // a kite high over the masthead, its string running down out of sight
      return (
        <div style={pos}>
          <svg width={it.size * 3} height={it.size * 2} style={{ position: 'absolute', left: -it.size * 2 + it.size * 0.45, top: it.size * 0.85 }} aria-hidden="true">
            <path d={`M${it.size * 2},0 C${it.size * 1.7},${it.size * 0.9} ${it.size},${it.size * 1.3} 0,${it.size * 2}`} stroke="rgba(80,80,80,0.5)" strokeWidth="0.8" fill="none" />
          </svg>
          <Img name="kite" size={it.size} className={css.kite} style={{ display: 'block', position: 'relative' }} />
        </div>
      );
    case 'konna':
      return (
        <div className={css.sway} style={{ ...pos, animationDuration: `${4 + (it.seed % 3)}s` }}>
          <KonnaChain length={it.len} seed={it.seed} />
        </div>
      );
    case 'eid': {
      if (it.what === 'fanoos') {
        const size = 34;
        const chain = clamp(it.drop - 40, 8, 60);
        return (
          <div className={css.sway} style={{ ...pos, left: it.x - size / 2, animationDuration: '6.5s' }}>
            <Fanoos size={size} chain={chain} glowClass={css.glow} />
          </div>
        );
      }
      const size = it.what === 'crescent' ? 40 : 30;
      const drop = clamp(it.drop - size, 8, it.room - size);
      return (
        <div className={css.sway} style={{ ...pos, left: it.x - size / 2, width: size, animationDuration: '5s' }}>
          <svg width={size} height={drop} aria-hidden="true" style={{ display: 'block' }}>
            <line x1={size / 2} y1="0" x2={size / 2} y2={drop} stroke="#b8902f" strokeWidth="1" />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pic(it.what === 'crescent' ? 'crescent' : 'star')} alt="" width={size} height={size} style={{ display: 'block', filter: 'drop-shadow(0 0 6px rgba(255,190,60,0.7))' }} />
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
    const schedule = (wait = 160) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(run);
      }, wait);
    };
    const soon = () => schedule();
    const onScroll = () => schedule(350);
    schedule();
    document.fonts?.ready?.then(soon);
    const later = [900, 2500, 6000].map((ms) => setTimeout(soon, ms));
    window.addEventListener('resize', soon);
    window.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null;
    const main = document.querySelector('main');
    if (ro && main) ro.observe(main);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      later.forEach(clearTimeout);
      window.removeEventListener('resize', soon);
      window.removeEventListener('scroll', onScroll);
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

function FlameGlow({ left = '60%', top = '-8%' }) {
  return (
    <span
      className={css.flame}
      style={{ position: 'absolute', left, top, width: '46%', height: '46%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,226,130,0.95), rgba(255,170,0,0.45) 38%, rgba(255,140,0,0) 70%)' }}
    />
  );
}

function Diya({ size, style }) {
  return (
    <div style={{ width: size, height: size, ...style }}>
      <Img name="diya" size={size} style={{ position: 'absolute', inset: 0, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.25))' }} />
      <FlameGlow />
    </div>
  );
}

function FlagPole({ scale }) {
  const ref = useRef(null);
  useEffect(() => (ref.current ? startFlag(ref.current) : undefined), []);
  return <canvas ref={ref} width={170} height={150} style={{ width: 170 * scale, height: 150 * scale, display: 'block' }} />;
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

  // New Year: party poppers fire confetti now and then
  useEffect(() => {
    if (theme !== 'newyear') return undefined;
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

  const snowman = (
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
        <div className={css.waddle} style={{ bottom: at(8) }}>
          <Img name="penguin" size={z(56)} className={css.rock} style={{ display: 'block' }} />
        </div>
        <div className={css.ski} style={{ bottom: at(12) }}>
          <Img name="skier" size={z(64)} style={{ display: 'block' }} />
        </div>
      </>
    );
  } else if (theme === 'christmas') {
    content = (
      <>
        {bank}
        {snowman}
        <div className={css.peek} style={{ right: z(128), bottom: at(10) }}>
          <Img name="santa" size={z(96)} style={{ display: 'block', filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.25))' }} />
        </div>
        <SnowMound w={z(250)} h={z(40)} seed={4} style={{ right: z(-14), bottom: b }} />
        <Img name="tree" size={z(124)} style={{ right: z(16), bottom: at(20), filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.2))' }} />
        <Img name="gift" size={z(44)} style={{ right: z(112), bottom: at(18) }} />
        <Img name="gift" size={z(34)} style={{ right: z(6), bottom: at(16), filter: 'hue-rotate(150deg)' }} />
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
        <Img name="popper" size={z(74)} style={{ left: z(14), bottom: at(6) }} />
        <Img name="popper" size={z(74)} style={{ right: z(14), bottom: at(6), transform: 'scaleX(-1)' }} />
        {balloons.map(([left, hue, delay, dur]) => (
          <Img key={left} name="balloon" size={z(70)} className={css.rise} style={{ left: `${left}%`, bottom: -90, filter: `hue-rotate(${hue}deg) drop-shadow(0 4px 4px rgba(0,0,0,0.15))`, '--delay': `${delay}s`, '--dur': `${dur}s` }} />
        ))}
      </>
    );
  } else if (theme === 'republic' || theme === 'independence') {
    content = (
      <div style={{ right: z(14), bottom: at(4) }}>
        <FlagPole scale={s} />
      </div>
    );
  } else if (theme === 'summer') {
    content = (
      <>
        <div className={css.flare} style={{ right: -330, top: -340, width: 680, height: 680, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,248,220,0.6) 0%, rgba(255,214,102,0.26) 14%, rgba(255,183,77,0.09) 34%, rgba(255,183,77,0) 60%)' }} />
        {[
          [300, 250, 60, 0.14],
          [450, 380, 30, 0.16],
          [590, 490, 96, 0.08],
        ].map(([r, t, size, a]) => (
          <div key={r} className={css.flare} style={{ right: r, top: t, width: size, height: size, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,200,120,${a}) 0%, rgba(255,160,90,${a * 0.6}) 55%, rgba(255,160,90,0) 72%)` }} />
        ))}
      </>
    );
  } else if (theme === 'vishu') {
    content = (
      <>
        <Diya size={z(56)} style={{ left: z(18), bottom: at(4) }} />
        <div style={{ right: z(12), bottom: at(2), width: z(180), height: z(120) }}>
          <Img name="banana" size={z(52)} style={{ position: 'absolute', left: z(18), bottom: z(34), transform: 'rotate(-18deg)' }} />
          <Img name="cucumber" size={z(66)} style={{ position: 'absolute', left: z(56), bottom: z(30), transform: 'rotate(8deg)' }} />
          <Img name="mango" size={z(48)} style={{ position: 'absolute', left: z(104), bottom: z(32) }} />
          <Img name="coconut" size={z(44)} style={{ position: 'absolute', left: z(136), bottom: z(28) }} />
          <Uruli width={z(180)} style={{ position: 'absolute', left: 0, bottom: 0 }} />
        </div>
        <Diya size={z(52)} style={{ right: z(200), bottom: at(4) }} />
      </>
    );
  } else if (theme === 'eid') {
    content = (
      <>
        <div style={{ left: z(18), bottom: at(4) }}>
          <Fanoos size={z(54)} chain={0} glowClass={css.glow} />
        </div>
        <div style={{ right: z(18), bottom: at(4) }}>
          <Fanoos size={z(54)} chain={0} glowClass={css.glow} />
        </div>
      </>
    );
  } else if (theme === 'monsoon') {
    content = (
      <>
        <div style={{ left: z(16), bottom: at(0), width: z(170), height: z(80) }}>
          <PaperBoat width={z(88)} className={css.roll} style={{ position: 'absolute', left: z(40), bottom: z(10) }} />
          <svg width={z(170)} height={z(22)} style={{ position: 'absolute', left: 0, bottom: 0, overflow: 'hidden' }} aria-hidden="true">
            <g className={css.waves}>
              <path d={`M0,${z(9)} ${'q10,-5 20,0 t20,0 '.repeat(6)}`} stroke="rgba(80,112,150,0.55)" strokeWidth="1.4" fill="none" />
              <path d={`M-10,${z(16)} ${'q10,-4 20,0 t20,0 '.repeat(6)}`} stroke="rgba(80,112,150,0.35)" strokeWidth="1.2" fill="none" />
            </g>
          </svg>
        </div>
        <Img name="umbrella" size={z(124)} className={css.bob} style={{ right: z(18), bottom: at(4), filter: 'drop-shadow(0 4px 4px rgba(0,0,0,0.2))' }} />
      </>
    );
  } else if (theme === 'onam') {
    content = (
      <>
        <div style={{ left: z(-6), bottom: `calc(${b} - ${z(6)}px)`, transform: 'perspective(700px) rotateX(58deg)', transformOrigin: '50% 100%' }}>
          <Pookalam size={z(220)} style={{ display: 'block', filter: 'drop-shadow(0 6px 6px rgba(0,0,0,0.25))' }} />
        </div>
        <div className={css.peek} style={{ right: z(10), bottom: b }}>
          <Maveli height={z(240)} armClass={css.wave} style={{ display: 'block', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.22))' }} />
        </div>
      </>
    );
  } else if (theme === 'diwali') {
    content = (
      <>
        <div style={{ left: z(-6), bottom: `calc(${b} - ${z(6)}px)`, transform: 'perspective(700px) rotateX(58deg)', transformOrigin: '50% 100%' }}>
          <Rangoli size={z(200)} style={{ display: 'block' }} />
        </div>
        {[16, 70, 124].map((x) => (
          <Diya key={`l${x}`} size={z(50)} style={{ left: z(x), bottom: at(6) }} />
        ))}
        {[16, 70, 124].map((x) => (
          <Diya key={`r${x}`} size={z(50)} style={{ right: z(x), bottom: at(6) }} />
        ))}
      </>
    );
  } else if (theme === 'autumn') {
    const pile = (side) => {
      const r = rng(side === 'left' ? 31 : 37);
      return Array.from({ length: 14 }, (_, i) => {
        const u = i / 13;
        const x = u * 150;
        const y = Math.sin(u * Math.PI) * 26 * r();
        return <Img key={`${side}${i}`} name="maple" size={z(26 + r() * 14)} style={{ [side]: z(x - 10), bottom: at(y - 4), transform: `rotate(${Math.round(r() * 160 - 80)}deg)`, filter: `hue-rotate(${Math.round(r() * 50)}deg) drop-shadow(0 1px 1px rgba(0,0,0,0.25))` }} />;
      });
    };
    content = (
      <>
        {pile('left')}
        {pile('right')}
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

export default function Scene({ theme, pathname }) {
  const cfg = THEMES[theme];
  const canvasRef = useRef(null);
  const skyRef = useRef(null);
  const surfacesRef = useRef([]);

  useEffect(() => {
    if (!cfg) return undefined;
    let cancelled = false;
    let sky = null;
    buildSky(cfg.sky).then((spec) => {
      if (cancelled || !canvasRef.current) return;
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
      <canvas ref={canvasRef} className={css.sky} aria-hidden="true" data-season={theme} />
      <Settle cfg={cfg} theme={theme} pathname={pathname} surfacesRef={surfacesRef} />
      <Cast theme={theme} skyRef={skyRef} />
    </>
  );
}
