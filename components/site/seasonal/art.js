'use client';

/**
 * Drawings for the winter, Christmas and monsoon scenes, as SVG so they stay
 * sharp at any size: snow drifts and icicles, frost, rain beads, fairy lights,
 * star lanterns and Santa's sleigh. Festival decorations are in festive.js.
 * Shapes that should look hand-made come from a seeded random generator, so a
 * drift keeps its shape between renders.
 */

import { useId } from 'react';

const TAU = Math.PI * 2;

/** Small deterministic random generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

function useSvgId(prefix) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/** A smooth path through points (Catmull-Rom as cubic Béziers). */
function smooth(points) {
  let d = `M${f(points[0][0])},${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

/* ---------------------------------------------------------------- snow */

/** The outline of a snow drift sitting on a line: thick in the middle, thin at the ends, lumpy on top. */
function driftPath(w, h, seed, { taper = 0.35, overhang = 1.5, drips = 0 } = {}) {
  const r = rng(seed);
  const n = Math.max(4, Math.round(w / Math.max(3.5, Math.min(9, w / 16))));
  const p1 = r() * TAU;
  const p2 = r() * TAU;
  const f1 = 1.2 + r() * 1.6;
  const f2 = 3.5 + r() * 3;
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const u = i / n;
    const env = Math.pow(Math.sin(Math.PI * u), taper);
    const noise = 0.66 + 0.2 * Math.sin(f1 * TAU * u + p1) + 0.1 * Math.sin(f2 * TAU * u + p2) + (r() - 0.5) * 0.12;
    pts.push([u * w, h - Math.max(0.4, h * env * noise)]);
  }
  pts[0] = [0, h];
  pts[n] = [w, h];
  let d = smooth(pts);
  // the underside follows the edge it sits on, bulging a little over it
  if (drips) {
    const count = Math.max(1, Math.round((w / 60) * drips));
    const xs = Array.from({ length: count }, () => 0.1 + r() * 0.8).sort((a, b) => b - a);
    for (const u of xs) {
      const x = u * w;
      const dw = 2 + r() * 3;
      const dh = 2 + r() * 4;
      d += ` L${f(x + dw)},${f(h)} Q${f(x + dw)},${f(h + dh)} ${f(x)},${f(h + dh)} Q${f(x - dw)},${f(h + dh)} ${f(x - dw)},${f(h)}`;
    }
    d += ` L0,${f(h)} Z`;
  } else d += ` Q${f(w / 2)},${f(h + overhang)} 0,${f(h)} Z`;
  return d;
}

export function SnowDrift({ w, h, seed = 1, taper, drips = 0, className, style }) {
  const id = useSvgId('sd');
  const pad = drips ? 7 : 3;
  return (
    <svg width={w} height={h + pad} viewBox={`0 0 ${f(w)} ${f(h + pad)}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f6f9fc" />
          <stop offset="1" stopColor="#d6e1ee" />
        </linearGradient>
      </defs>
      <path d={driftPath(w, h, seed, { taper, drips })} fill={`url(#${id})`} />
    </svg>
  );
}

/** A mound of snow on the ground for a character to stand on. */
export function SnowMound({ w = 160, h = 40, seed = 3, className, style }) {
  const id = useSvgId('sm');
  const r = rng(seed);
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i += 1) {
    const u = i / n;
    const env = Math.pow(Math.sin(Math.PI * u), 0.7);
    pts.push([u * w, h - h * env * (0.78 + r() * 0.22)]);
  }
  pts[0] = [0, h];
  pts[n] = [w, h];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={id} x1="0.3" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#eef3f9" />
          <stop offset="1" stopColor="#cfdcea" />
        </linearGradient>
      </defs>
      <path d={`${smooth(pts)} Z`} fill={`url(#${id})`} />
    </svg>
  );
}

/** A row of icicles hanging from a line, a few of them dripping. */
export function Icicles({ w, seed = 5, maxLen = 16, className, style, dripClass }) {
  const id = useSvgId('ic');
  const r = rng(seed);
  const items = [];
  let x = 6 + r() * 30;
  while (x < w - 6) {
    const len = 4 + r() * (maxLen - 4);
    const wd = 2.4 + r() * 2.8;
    items.push({ x, len, wd, drip: r() < 0.12 });
    x += 7 + r() * (r() < 0.25 ? 60 : 22);
  }
  return (
    <svg width={w} height={maxLen + 40} viewBox={`0 0 ${w} ${maxLen + 40}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2f8ff" stopOpacity="0.98" />
          <stop offset="0.5" stopColor="#c9dcf0" stopOpacity="0.92" />
          <stop offset="1" stopColor="#93b4d8" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      {items.map((it, i) => (
        <g key={i}>
          <path
            d={`M${f(it.x - it.wd / 2)},0 Q${f(it.x - it.wd * 0.3)},${f(it.len * 0.55)} ${f(it.x)},${f(it.len)} Q${f(it.x + it.wd * 0.3)},${f(it.len * 0.55)} ${f(it.x + it.wd / 2)},0 Z`}
            fill={`url(#${id})`}
            stroke="rgba(92,124,168,0.75)"
            strokeWidth="0.7"
          />
          <path d={`M${f(it.x - it.wd * 0.18)},0.5 L${f(it.x - it.wd * 0.05)},${f(it.len * 0.6)}`} stroke="#fff" strokeWidth="0.8" strokeLinecap="round" />
          {it.drip && dripClass && (
            <ellipse cx={f(it.x)} cy={f(it.len + 1.5)} rx="1.1" ry="1.5" fill="rgba(160,190,225,0.9)" stroke="rgba(90,120,160,0.6)" strokeWidth="0.4" className={dripClass} style={{ animationDelay: `${(i * 1.7) % 9}s` }} />
          )}
        </g>
      ))}
    </svg>
  );
}

/** Frost creeping in from the corners of a picture. */
export function Frost({ w, h, seed = 7, className, style }) {
  const id = useSvgId('fr');
  const r = rng(seed);
  const strokes = [];
  const fern = (x, y, a, len, depth) => {
    if (depth > 3 || len < 3) return;
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    strokes.push(`M${f(x)},${f(y)} L${f(x2)},${f(y2)}`);
    const kids = 2 + Math.floor(r() * 2);
    for (let k = 1; k <= kids; k += 1) {
      const t = k / (kids + 1);
      const bx = x + (x2 - x) * t;
      const by = y + (y2 - y) * t;
      fern(bx, by, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), len * (0.35 + r() * 0.2), depth + 1);
    }
  };
  const reach = Math.min(w, h) * 0.32;
  const corners = [
    [0, 0, 0, Math.PI / 2],
    [w, 0, Math.PI / 2, Math.PI],
    [0, h, -Math.PI / 2, 0],
    [w, h, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i += 1) fern(cx, cy, a0 + (a1 - a0) * ((i + 0.5) / n) + (r() - 0.5) * 0.2, reach * (0.5 + r() * 0.5), 0);
  }
  const d = strokes.join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${f(w)} ${f(h)}`} className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}c`} cx="0" cy="0" r="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {corners.map(([cx, cy], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={reach * 1.25} ry={reach * 1.05} fill={`url(#${id}c)`} />
      ))}
      <path d={d} stroke="rgba(70,100,140,0.35)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d={d} stroke="rgba(255,255,255,0.95)" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Rain beads sitting on top of an edge; some run down it. */
export function Beads({ w, seed = 9, className, style, runClass }) {
  const id = useSvgId('rb');
  const r = rng(seed);
  const beads = [];
  let x = 4 + r() * 20;
  while (x < w - 4) {
    beads.push({ x, rx: 1.8 + r() * 2.6, run: r() < 0.15 });
    x += 10 + r() * 46;
  }
  return (
    <svg width={w} height={12} viewBox={`0 0 ${f(w)} 12`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id={id} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#c9d8ea" stopOpacity="0.35" />
          <stop offset="1" stopColor="#5b7ea6" stopOpacity="0.75" />
        </radialGradient>
      </defs>
      {beads.map((b, i) => {
        const ry = b.rx * 1.05;
        return (
          <g key={i} className={b.run ? runClass : undefined} style={b.run ? { animationDelay: `${(i * 2.3) % 11}s` } : undefined}>
            <path d={`M${f(b.x - b.rx)},12 A${f(b.rx)},${f(ry)} 0 0 1 ${f(b.x + b.rx)},12 Z`} fill={`url(#${id})`} stroke="rgba(70,100,140,0.45)" strokeWidth="0.5" />
            <ellipse cx={f(b.x - b.rx * 0.35)} cy={f(12 - ry * 0.6)} rx={f(b.rx * 0.28)} ry={f(ry * 0.22)} fill="#fff" opacity="0.95" />
          </g>
        );
      })}
    </svg>
  );
}

/* -------------------------------------------------------------- strands */

/** Points along a hanging swag (a quadratic curve), every `gap` px. */
function swagPoints(x0, x1, y, depth, gap) {
  const n = Math.max(2, Math.round((x1 - x0) / gap));
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const mx = (x0 + x1) / 2;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
    const yy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + depth * 2) + t * t * y;
    pts.push([x, yy, t]);
  }
  return pts;
}

const LIGHT_COLOURS = [
  ['#ff4d5a', '#ffd0d4'],
  ['#ffc300', '#fff1b8'],
  ['#2ec27e', '#c8f7dc'],
  ['#3a86ff', '#cfe0ff'],
  ['#ff70a6', '#ffd6e7'],
];

/** Fairy lights hung in swags across the top of the page (Christmas). */
export function Strand({ w, seed = 11, className, style, twinkleClass }) {
  const r = rng(seed);
  const swags = Math.max(2, Math.round(w / 230));
  const seg = w / swags;
  const depth = 12;
  const height = depth * 2 + 30;
  const parts = [];
  let k = 0;
  for (let s = 0; s < swags; s += 1) {
    const x0 = s * seg;
    const x1 = x0 + seg;
    const d0 = depth * (0.8 + r() * 0.35);
    const mx = (x0 + x1) / 2;
    parts.push(<path key={`w${s}`} d={`M${f(x0)},2 Q${f(mx)},${f(2 + d0 * 2)} ${f(x1)},2`} stroke="#1f3b2c" strokeWidth="1.3" fill="none" />);
    for (const [x, y, t] of swagPoints(x0, x1, 2, d0, 30)) {
      if (t === 0 || t === 1) continue;
      const [c, hi] = LIGHT_COLOURS[k % LIGHT_COLOURS.length];
      k += 1;
      const delay = `${(r() * 4).toFixed(2)}s`;
      const dur = `${(1.6 + r() * 2.2).toFixed(2)}s`;
      parts.push(
        <g key={`b${s}-${k}`} transform={`translate(${f(x)},${f(y)}) rotate(${f((r() - 0.5) * 24)})`}>
          <circle cy="9" r="10" fill={c} opacity="0.28" className={k % 3 === 0 ? twinkleClass : undefined} style={k % 3 === 0 ? { animationDelay: delay, animationDuration: dur } : { opacity: 0.2 }} />
          <rect x="-2" y="0" width="4" height="4.2" rx="0.8" fill="#24452f" />
          <ellipse cy="9" rx="3.4" ry="5.4" fill={c} />
          <ellipse cx="-1.1" cy="7.6" rx="1.1" ry="2.2" fill={hi} opacity="0.95" />
        </g>,
      );
    }
  }
  return (
    <svg width={w} height={height} viewBox={`0 0 ${f(w)} ${height}`} className={className} style={style} aria-hidden="true" overflow="visible">
      {parts}
    </svg>
  );
}

/* ------------------------------------------------------------- lanterns */

/** A five-pointed star lantern (Kerala Christmas nakshatram, or a Diwali akash kandil). */
export function StarLantern({ size = 80, string = 18, palette = 'red', className, style }) {
  const id = useSvgId('sl');
  const [light, dark, edge, glow] =
    palette === 'orange' ? ['#ffb627', '#e4720b', '#fff1a8', '#ffd166'] : ['#ef3b4d', '#b3122a', '#f6c445', '#ffd6a5'];
  const cx = 50;
  const cy = 50 + string;
  const R = 42;
  const rIn = 17;
  const pt = (rad, a) => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  const outer = Array.from({ length: 5 }, (_, i) => pt(R, -Math.PI / 2 + (i * TAU) / 5));
  const inner = Array.from({ length: 5 }, (_, i) => pt(rIn, -Math.PI / 2 + TAU / 10 + (i * TAU) / 5));
  const faces = [];
  for (let i = 0; i < 5; i += 1) {
    const o = outer[i];
    const iPrev = inner[(i + 4) % 5];
    const iNext = inner[i];
    faces.push(<path key={`a${i}`} d={`M${cx},${cy} L${f(iPrev[0])},${f(iPrev[1])} L${f(o[0])},${f(o[1])} Z`} fill={light} />);
    faces.push(<path key={`b${i}`} d={`M${cx},${cy} L${f(o[0])},${f(o[1])} L${f(iNext[0])},${f(iNext[1])} Z`} fill={dark} />);
  }
  const rim = `M${outer.map((o, i) => `${f(o[0])},${f(o[1])} L${f(inner[i][0])},${f(inner[i][1])}`).join(' L')} Z`;
  const tassel = (o, i) => (
    <g key={`t${i}`}>
      <path d={`M${f(o[0])},${f(o[1])} L${f(o[0])},${f(o[1] + 16)}`} stroke={edge} strokeWidth="1.2" />
      <circle cx={f(o[0])} cy={f(o[1] + 17)} r="2.4" fill={edge} />
      {[-3, -1.5, 0, 1.5, 3].map((dx) => (
        <path key={dx} d={`M${f(o[0])},${f(o[1] + 18)} L${f(o[0] + dx)},${f(o[1] + 30)}`} stroke={dark} strokeWidth="0.9" />
      ))}
    </g>
  );
  const h = 100 + string + 32;
  return (
    <svg width={size} height={(size * h) / 100} viewBox={`0 0 100 ${h}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e1" stopOpacity="0.95" />
          <stop offset="0.45" stopColor={glow} stopOpacity="0.45" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}h`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={glow} stopOpacity="0.3" />
          <stop offset="0.55" stopColor={glow} stopOpacity="0.1" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={`M${cx},0 L${cx},${f(outer[0][1])}`} stroke="#7a6a55" strokeWidth="1" />
      <circle cx={cx} cy={cy} r="64" fill={`url(#${id}h)`} />
      {faces}
      <path d={rim} fill="none" stroke={edge} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={cx} cy={cy} r="26" fill={`url(#${id})`} />
      {tassel(outer[2], 2)}
      {tassel(outer[3], 3)}
    </svg>
  );
}

/** Santa's sleigh, red and gold. */
export function Sleigh({ width = 150, className, style }) {
  const id = useSvgId('sg');
  return (
    <svg width={width} height={(width * 80) / 160} viewBox="0 0 160 80" className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f04a4f" />
          <stop offset="1" stopColor="#9d1218" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="1" stopColor="#c48a12" />
        </linearGradient>
      </defs>
      <path d="M150,72 L26,72 C14,72 8,64 12,56 C14,52 20,52 22,56" stroke={`url(#${id}g)`} strokeWidth="4" fill="none" strokeLinecap="round" />
      {[50, 90, 130].map((x) => (
        <path key={x} d={`M${x},72 L${x + 2},62`} stroke={`url(#${id}g)`} strokeWidth="3" />
      ))}
      <path d="M36,62 L144,62 C152,62 156,46 152,24 L138,24 C136,38 124,42 104,42 L66,42 C50,42 40,48 36,62 Z" fill={`url(#${id}r)`} />
      <path d="M36,62 L144,62" stroke={`url(#${id}g)`} strokeWidth="2.5" />
      <path d="M138,24 L152,24" stroke={`url(#${id}g)`} strokeWidth="3" strokeLinecap="round" />
      <path d="M48,54 q10,-10 22,-4 q-8,2 -10,8" stroke={`url(#${id}g)`} strokeWidth="2" fill="none" />
      <path d="M112,52 q12,-8 22,0" stroke={`url(#${id}g)`} strokeWidth="2" fill="none" />
      <path d="M66,46 L104,46" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
