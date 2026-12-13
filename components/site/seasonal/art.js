'use client';

/**
 * Drawings for the seasonal layer, as SVG so they stay sharp at any size:
 * snow drifts and icicles, frost, rain beads, festival strands (fairy lights,
 * marigold thoranam, tricolour bunting), lanterns, konna chains, Maveli,
 * Santa's sleigh, pookalam, rangoli and a few props. Shapes that should look
 * hand-made come from a seeded random generator, so a drift keeps its shape
 * between renders.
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

/**
 * A strand hung across the top of the page: 'lights' (fairy lights),
 * 'marigold' (chendumalli thoranam with mango-leaf tassels) or 'bunting'
 * (tricolour pennants).
 */
export function Strand({ kind, w, seed = 11, avoid = null, className, style, twinkleClass, flutterClass, swayClass }) {
  const id = useSvgId('st');
  const r = rng(seed);
  const swags = Math.max(2, Math.round(w / (kind === 'bunting' ? 260 : 230)));
  const seg = w / swags;
  const depth = kind === 'bunting' ? 10 : 12;
  const height = depth * 2 + (kind === 'marigold' ? 46 : 30);
  const parts = [];
  let k = 0;
  for (let s = 0; s < swags; s += 1) {
    const x0 = s * seg;
    const x1 = x0 + seg;
    const d0 = depth * (0.8 + r() * 0.35);
    const mx = (x0 + x1) / 2;
    if (kind === 'lights') {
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
    } else if (kind === 'marigold') {
      for (const [x, y] of swagPoints(x0, x1, 4, d0, 9.5)) {
        parts.push(<use key={`m${s}-${k}`} href={`#${id}${k % 3 === 2 ? 'y' : 'o'}`} x={f(x)} y={f(y)} />);
        k += 1;
      }
      // mango-leaf tassel with a big flower at every joint (none over the RocNews name)
      if (s > 0 && !(avoid && x0 > avoid[0] && x0 < avoid[1]))
        parts.push(
          <g key={`t${s}`} transform={`translate(${f(x0)},4)`}>
            {/* the sway is a CSS transform, so it sits on an inner group and leaves the position alone */}
            <g className={swayClass} style={{ animationDelay: `${(-r() * 4).toFixed(2)}s` }}>
              {[-24, 0, 24].map((a) => (
                <use key={a} href={`#${id}l`} transform={`rotate(${a})`} />
              ))}
              <use href={`#${id}o`} transform="scale(1.35)" />
            </g>
          </g>,
        );
    } else {
      parts.push(<path key={`w${s}`} d={`M${f(x0)},2 Q${f(mx)},${f(2 + d0 * 2)} ${f(x1)},2`} stroke="#6d6d6d" strokeWidth="0.9" fill="none" />);
      for (const [x, y, t] of swagPoints(x0, x1, 2, d0, 27)) {
        if (t === 1) continue;
        const colour = ['#ff9933', '#ffffff', '#138808'][k % 3];
        k += 1;
        parts.push(
          <g key={`p${s}-${k}`} transform={`translate(${f(x)},${f(y)})`}>
            <path
              d="M-9,0 L9,0 L0,19 Z"
              fill={colour}
              stroke={colour === '#ffffff' ? '#cfcfcf' : 'rgba(0,0,0,0.15)'}
              strokeWidth="0.6"
              className={flutterClass}
              style={{ animationDelay: `${(r() * 2).toFixed(2)}s`, transformOrigin: '0 0' }}
            />
            <path d="M-9,0 L0,19 L0,0 Z" fill="rgba(0,0,0,0.07)" />
          </g>,
        );
      }
    }
  }
  return (
    <svg width={w} height={height} viewBox={`0 0 ${f(w)} ${height}`} className={className} style={style} aria-hidden="true" overflow="visible">
      {kind === 'marigold' && (
        <defs>
          <radialGradient id={`${id}go`} cx="0.38" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#ffd25e" />
            <stop offset="0.55" stopColor="#f58a07" />
            <stop offset="1" stopColor="#b84e00" />
          </radialGradient>
          <radialGradient id={`${id}gy`} cx="0.38" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#fff2a8" />
            <stop offset="0.55" stopColor="#ffc81a" />
            <stop offset="1" stopColor="#c98a00" />
          </radialGradient>
          <linearGradient id={`${id}gl`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5fbf4a" />
            <stop offset="1" stopColor="#1e6b2a" />
          </linearGradient>
          {['o', 'y'].map((c) => (
            <symbol key={c} id={`${id}${c}`} overflow="visible">
              <circle r="6" fill={`url(#${id}g${c})`} />
              {Array.from({ length: 9 }, (_, i) => {
                const a = (i / 9) * TAU;
                return <path key={i} d={`M${f(Math.cos(a) * 2.5)},${f(Math.sin(a) * 2.5)} Q${f(Math.cos(a + 0.3) * 5)},${f(Math.sin(a + 0.3) * 5)} ${f(Math.cos(a) * 6)},${f(Math.sin(a) * 6)}`} stroke="rgba(120,45,0,0.35)" strokeWidth="0.7" fill="none" />;
              })}
            </symbol>
          ))}
          <symbol id={`${id}l`} overflow="visible">
            <path d="M0,0 C-5,10 -5,24 0,36 C5,24 5,10 0,0 Z" fill={`url(#${id}gl)`} />
            <path d="M0,2 L0,34" stroke="rgba(255,255,255,0.45)" strokeWidth="0.7" />
          </symbol>
        </defs>
      )}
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
      </defs>
      <path d={`M${cx},0 L${cx},${f(outer[0][1])}`} stroke="#7a6a55" strokeWidth="1" />
      <circle cx={cx} cy={cy} r="58" fill={glow} opacity="0.16" />
      {faces}
      <path d={rim} fill="none" stroke={edge} strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={cx} cy={cy} r="26" fill={`url(#${id})`} />
      {tassel(outer[2], 2)}
      {tassel(outer[3], 3)}
    </svg>
  );
}

/** A brass Ramadan/Eid lantern (fanoos) on a chain, glowing from inside. */
export function Fanoos({ size = 46, chain = 24, className, style, glowClass }) {
  const id = useSvgId('fa');
  const h = 120 + chain;
  const top = chain;
  return (
    <svg width={size} height={(size * h) / 60} viewBox={`0 0 60 ${h}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8a6414" />
          <stop offset="0.35" stopColor="#f3d27a" />
          <stop offset="0.7" stopColor="#c9962e" />
          <stop offset="1" stopColor="#7a5610" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffb703" stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: Math.max(1, Math.round(chain / 6)) }, (_, i) => (
        <ellipse key={i} cx="30" cy={3 + i * 6} rx="1.8" ry="3" fill="none" stroke="#b8902f" strokeWidth="1.1" />
      ))}
      <circle cx="30" cy={top + 62} r="34" fill={`url(#${id}g)`} className={glowClass} />
      {/* crescent finial */}
      <path d={`M30,${top} a5,5 0 1 0 4,8 a4,4 0 1 1 -4,-8 Z`} fill="#e9c46a" />
      <path d={`M30,${top + 9} L30,${top + 15}`} stroke="#b8902f" strokeWidth="1.5" />
      {/* dome */}
      <path d={`M14,${top + 34} Q30,${top + 8} 46,${top + 34} Z`} fill={`url(#${id}b)`} />
      {[20, 26, 34, 40].map((x) => (
        <circle key={x} cx={x} cy={top + 27} r="1.1" fill="#fff4cf" opacity="0.9" />
      ))}
      <rect x="12" y={top + 33} width="36" height="5" rx="1.5" fill={`url(#${id}b)`} />
      {/* glass body: three panes */}
      <path d={`M14,${top + 38} L46,${top + 38} L42,${top + 86} L18,${top + 86} Z`} fill="#3a2a10" />
      <path d={`M16,${top + 40} L25,${top + 40} L24,${top + 84} L19.5,${top + 84} Z`} fill="#1e88e5" opacity="0.85" />
      <path d={`M26,${top + 40} L34,${top + 40} L34,${top + 84} L26,${top + 84} Z`} fill="#ffcf5c" />
      <path d={`M35,${top + 40} L44,${top + 40} L40.5,${top + 84} L36,${top + 84} Z`} fill="#2bb673" opacity="0.85" />
      <ellipse cx="30" cy={top + 62} rx="4" ry="9" fill="#fff8de" opacity="0.95" />
      {[48, 62, 76].map((y) => (
        <path key={y} d={`M15,${top + y} L45,${top + y}`} stroke="#c9962e" strokeWidth="1.2" />
      ))}
      <rect x="16" y={top + 86} width="28" height="5" rx="1.5" fill={`url(#${id}b)`} />
      <path d={`M18,${top + 91} L42,${top + 91} L30,${top + 108} Z`} fill={`url(#${id}b)`} />
      <circle cx="30" cy={top + 111} r="2.6" fill="#e9c46a" />
    </svg>
  );
}

/** A hanging chain of golden shower (Kani konna) flowers. */
export function KonnaChain({ length = 80, seed = 13, className, style }) {
  const id = useSvgId('kc');
  const r = rng(seed);
  const florets = [];
  const n = Math.round(length / 6.2);
  for (let i = 0; i < n; i += 1) {
    const t = i / n;
    const y = 10 + t * length;
    const x = 22 + Math.sin(t * 5 + seed) * 2.5 + (i % 2 ? -1 : 1) * (2 + r() * 3) * (1 - t * 0.6);
    florets.push({ x, y, s: 1.15 - t * 0.65 + r() * 0.12, rot: r() * 72 });
  }
  return (
    <svg width={44} height={length + 24} viewBox={`0 0 44 ${length + 24}`} className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id={`${id}p`} cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#fff3a0" />
          <stop offset="1" stopColor="#f2b705" />
        </radialGradient>
        <symbol id={`${id}f`} overflow="visible">
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * TAU - Math.PI / 2;
            return <ellipse key={i} cx={f(Math.cos(a) * 3.2)} cy={f(Math.sin(a) * 3.2)} rx="3" ry="2.5" transform={`rotate(${f((a * 180) / Math.PI)} ${f(Math.cos(a) * 3.2)} ${f(Math.sin(a) * 3.2)})`} fill={`url(#${id}p)`} stroke="rgba(160,100,0,0.35)" strokeWidth="0.4" />;
          })}
          <circle r="1.4" fill="#c97b00" />
        </symbol>
      </defs>
      <path d={`M22,0 Q${f(24 + r() * 4)},${f(length * 0.5)} 22,${f(length + 10)}`} stroke="#7d8f3a" strokeWidth="1" fill="none" />
      <path d="M22,4 C14,2 8,6 4,12 C12,12 18,10 22,4 Z" fill="#3f8f3a" />
      <path d="M22,6 C30,4 36,8 40,14 C32,14 26,12 22,6 Z" fill="#2f7a31" />
      {florets.map((fl, i) => (
        <use key={i} href={`#${id}f`} transform={`translate(${f(fl.x)},${f(fl.y)}) scale(${f(fl.s)}) rotate(${f(fl.rot)})`} />
      ))}
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={f(22 + (i - 1) * 2.2)} cy={f(length + 12 + i * 3)} rx="1.4" ry="2.2" fill="#d9c24a" />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------ characters */

/**
 * Maveli, the king of Onam: crown, moustache, round belly, gold jewellery, a
 * kasavu mundu and his palm-leaf umbrella (olakkuda). The waving arm carries
 * `armClass` so it can be animated.
 */
export function Maveli({ height = 220, className, style, armClass }) {
  const id = useSvgId('mv');
  return (
    <svg width={(height * 220) / 300} height={height} viewBox="0 0 220 300" className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id={`${id}skin`} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f0b98a" />
          <stop offset="0.55" stopColor="#d0905c" />
          <stop offset="1" stopColor="#a5663a" />
        </radialGradient>
        <radialGradient id={`${id}belly`} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#f2bd8f" />
          <stop offset="0.5" stopColor="#d69560" />
          <stop offset="1" stopColor="#9c5e33" />
        </radialGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.45" stopColor="#f2c230" />
          <stop offset="1" stopColor="#a8780c" />
        </linearGradient>
        <radialGradient id={`${id}umb`} cx="0.45" cy="0.2" r="0.9">
          <stop offset="0" stopColor="#f3d488" />
          <stop offset="0.5" stopColor="#c99a43" />
          <stop offset="1" stopColor="#7d561c" />
        </radialGradient>
        <linearGradient id={`${id}mundu`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e9dfc4" />
          <stop offset="0.45" stopColor="#fbf6e8" />
          <stop offset="1" stopColor="#ddd1b2" />
        </linearGradient>
      </defs>

      {/* umbrella stick, held in his left hand */}
      <path d="M128,52 L162,176" stroke="#6b4a1e" strokeWidth="4" strokeLinecap="round" />
      {/* olakkuda: woven palm-leaf canopy */}
      <g transform="rotate(10 120 40)">
        <path d="M22,64 Q120,-14 218,64 Q120,50 22,64 Z" fill={`url(#${id}umb)`} />
        {Array.from({ length: 15 }, (_, i) => {
          const t = i / 14;
          const x = 22 + t * 196;
          const y = 64 - Math.sin(t * Math.PI) * 9;
          return <path key={i} d={`M120,20 L${f(x)},${f(y)}`} stroke="rgba(96,62,18,0.45)" strokeWidth="1" />;
        })}
        {[0.35, 0.6, 0.82].map((k) => (
          <path key={k} d={`M${f(120 - 98 * k)},${f(64 - (64 - 20) * (1 - k) * 0.9 - 4)} Q120,${f(20 + (1 - k) * 4 + k * 26)} ${f(120 + 98 * k)},${f(64 - (64 - 20) * (1 - k) * 0.9 - 4)}`} stroke="rgba(255,236,170,0.45)" strokeWidth="1.2" fill="none" />
        ))}
        <path d="M22,64 Q120,50 218,64" stroke="#5e3f12" strokeWidth="3" fill="none" />
        <circle cx="120" cy="19" r="5" fill={`url(#${id}gold)`} />
      </g>

      {/* waving right arm (behind the body) */}
      <g className={armClass} style={{ transformOrigin: '62px 176px' }}>
        <path d="M62,176 C50,160 40,140 38,118" stroke={`url(#${id}skin)`} strokeWidth="17" strokeLinecap="round" fill="none" />
        <path d="M38,124 C36,112 36,102 38,94" stroke={`url(#${id}skin)`} strokeWidth="14" strokeLinecap="round" fill="none" />
        <rect x="40" y="140" width="18" height="6" rx="3" transform="rotate(-62 49 143)" fill={`url(#${id}gold)`} />
        <g transform="translate(38 86)">
          <ellipse rx="11" ry="12" fill="#d8996a" />
          {[-8, -3, 2, 7].map((x, i) => (
            <rect key={x} x={x - 2.2} y={-20 + Math.abs(i - 1.5) * 2} width="4.4" height="13" rx="2.2" fill="#d8996a" />
          ))}
          <rect x="9" y="-6" width="4.5" height="11" rx="2.2" transform="rotate(35 11 0)" fill="#d8996a" />
        </g>
      </g>

      {/* body and belly */}
      <path d="M58,176 C56,156 80,150 110,150 C140,150 164,156 162,176 C182,206 176,252 152,278 L68,278 C44,252 38,206 58,176 Z" fill={`url(#${id}belly)`} />
      <ellipse cx="96" cy="206" rx="26" ry="20" fill="#fff" opacity="0.12" />
      <path d="M104,236 q6,6 12,0" stroke="rgba(110,60,30,0.55)" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* left arm up to the umbrella stick */}
      <path d="M158,180 C170,170 176,160 166,148" stroke={`url(#${id}skin)`} strokeWidth="16" strokeLinecap="round" fill="none" />
      <rect x="160" y="160" width="17" height="6" rx="3" transform="rotate(-50 168 163)" fill={`url(#${id}gold)`} />
      <ellipse cx="160" cy="146" rx="10" ry="9" fill="#d8996a" />
      <path d="M152,141 q8,-3 15,2" stroke="#b97a4a" strokeWidth="2" fill="none" />

      {/* jewellery */}
      <path d="M80,156 Q110,184 140,156" stroke={`url(#${id}gold)`} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M74,160 Q110,206 146,160" stroke={`url(#${id}gold)`} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M110,183 l6,9 -6,10 -6,-10 Z" fill="#d62839" stroke={`url(#${id}gold)`} strokeWidth="1.5" />
      {[90, 100, 120, 130].map((x, i) => (
        <circle key={x} cx={x} cy={i < 2 ? 172 + i * 4 : 176 - (i - 2) * 4} r="2.2" fill="#2a9d8f" />
      ))}

      {/* golden waist belt and kasavu mundu */}
      <path d="M62,258 C90,266 130,266 158,258 L162,300 L58,300 Z" fill={`url(#${id}mundu)`} />
      <path d="M126,263 L130,300" stroke={`url(#${id}gold)`} strokeWidth="6" />
      <path d="M60,252 C90,262 130,262 160,252 L160,262 C130,272 90,272 60,262 Z" fill={`url(#${id}gold)`} />
      {[80, 110, 140].map((x) => (
        <circle key={x} cx={x} cy={x === 110 ? 265 : 263} r="3" fill="#d62839" />
      ))}

      {/* head */}
      <ellipse cx="110" cy="152" rx="20" ry="8" fill="#9c5e33" opacity="0.35" />
      <ellipse cx="110" cy="122" rx="30" ry="32" fill={`url(#${id}skin)`} />
      <circle cx="80" cy="128" r="6" fill="none" stroke={`url(#${id}gold)`} strokeWidth="3.5" />
      <circle cx="140" cy="128" r="6" fill="none" stroke={`url(#${id}gold)`} strokeWidth="3.5" />
      <ellipse cx="94" cy="132" rx="7" ry="4.5" fill="#e8796b" opacity="0.35" />
      <ellipse cx="126" cy="132" rx="7" ry="4.5" fill="#e8796b" opacity="0.35" />
      <path d="M89,110 q9,-6 18,-1" stroke="#1d140e" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <path d="M113,109 q9,-5 18,1" stroke="#1d140e" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <path d="M93,119 q6,-5 12,0" stroke="#2a1a10" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M115,119 q6,-5 12,0" stroke="#2a1a10" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M108,120 q-5,10 1,12 q6,1 7,-3" fill="#b9744a" />
      <path d="M100,141 q10,10 20,0 q-10,5 -20,0 Z" fill="#7a2a1c" />
      <path d="M103,142 q7,3 14,0" stroke="#fff" strokeWidth="1.6" fill="none" />
      {/* the famous moustache, curled up at both ends */}
      <path d="M110,134 C101,128 90,129 85,136 C82,141 87,145 91,141 C92,137 99,135 107,139 Z" fill="#1a1410" />
      <path d="M110,134 C119,128 130,129 135,136 C138,141 133,145 129,141 C128,137 121,135 113,139 Z" fill="#1a1410" />

      {/* crown (kireedam) */}
      <path d="M82,95 L138,95 L136,86 L84,86 Z" fill={`url(#${id}gold)`} />
      <path d="M86,86 L134,86 L128,72 L92,72 Z" fill={`url(#${id}gold)`} />
      <path d="M93,72 L127,72 L120,60 L100,60 Z" fill={`url(#${id}gold)`} />
      <path d="M101,60 L119,60 L110,46 Z" fill={`url(#${id}gold)`} />
      {[92, 101, 110, 119, 128].map((x) => (
        <circle key={x} cx={x} cy="90.5" r="2.4" fill={x === 110 ? '#d62839' : '#2a9d8f'} />
      ))}
      <circle cx="110" cy="79" r="3.6" fill="#d62839" stroke="#fff3b0" strokeWidth="0.8" />
      <circle cx="110" cy="66" r="2.4" fill="#2a9d8f" />
    </svg>
  );
}

/** Santa's sleigh seen from the side, facing left (Santa and the reindeer are added as pictures). */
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

/* ---------------------------------------------------------------- floors */

/** An Onam pookalam (flower carpet), seen from above. */
export function Pookalam({ size = 160, seed = 21, className, style }) {
  const id = useSvgId('pk');
  const r = rng(seed);
  const rings = [];
  const petalRing = (radius, count, colours, len, wid, key) => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * 360 + r() * 3;
      rings.push(<ellipse key={`${key}${i}`} cx={0} cy={-radius} rx={wid} ry={len} fill={colours[i % colours.length]} transform={`rotate(${f(a)})`} />);
    }
  };
  const dotRing = (radius, count, colour, dot, stroke, key) => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU + r() * 0.04;
      rings.push(<circle key={`${key}${i}`} cx={f(Math.cos(a) * radius)} cy={f(Math.sin(a) * radius)} r={dot} fill={colour} stroke={stroke} strokeWidth={stroke ? 0.4 : 0} />);
    }
  };
  // outside in: leaves, marigold, yellow, chethi red, thumba white, violet, star flower
  petalRing(92, 40, ['#2f7d32', '#3e9a3f'], 9, 3.6, 'g');
  petalRing(80, 72, ['#f77f00', '#f9844a', '#e85d04'], 6.5, 2.6, 'o');
  petalRing(68, 64, ['#ffd60a', '#ffc300'], 6, 2.5, 'y');
  dotRing(57, 46, '#c1121f', 2.6, null, 'r');
  dotRing(50, 54, '#ffffff', 1.9, 'rgba(0,0,0,0.25)', 'w');
  petalRing(40, 40, ['#7b2cbf', '#9d4edd'], 5, 2.2, 'v');
  for (let i = 0; i < 8; i += 1) {
    rings.push(<path key={`s${i}`} d="M0,-34 C10,-22 8,-10 0,-6 C-8,-10 -10,-22 0,-34 Z" fill={i % 2 ? '#ffb703' : '#fb5607'} transform={`rotate(${i * 45})`} />);
  }
  return (
    <svg width={size} height={size} viewBox="-100 -100 200 200" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="98" fill="#2a6e2d" />
      {rings}
      <circle r="9" fill="#d62839" />
      <circle r="4" fill="#ffd60a" />
      <circle r="98" fill={`url(#${id})`} />
    </svg>
  );
}

/** A Diwali rangoli in coloured powder, seen from above. */
export function Rangoli({ size = 150, className, style }) {
  const parts = [];
  for (let i = 0; i < 12; i += 1) {
    parts.push(<path key={`o${i}`} d="M0,-92 C18,-70 16,-48 0,-40 C-16,-48 -18,-70 0,-92 Z" fill={['#e0115f', '#ff8800', '#ffd000', '#1d4ed8', '#16a34a', '#9333ea'][i % 6]} stroke="#fff" strokeWidth="2" transform={`rotate(${i * 30})`} />);
  }
  for (let i = 0; i < 8; i += 1) {
    parts.push(<path key={`i${i}`} d="M0,-40 C12,-28 10,-16 0,-12 C-10,-16 -12,-28 0,-40 Z" fill={i % 2 ? '#ff4fa3' : '#ffb000'} stroke="#fff" strokeWidth="1.6" transform={`rotate(${i * 45 + 22.5})`} />);
  }
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * TAU;
    parts.push(<circle key={`d${i}`} cx={f(Math.cos(a) * 97)} cy={f(Math.sin(a) * 97)} r="2.6" fill="#fff" stroke="rgba(0,0,0,0.2)" strokeWidth="0.5" />);
  }
  return (
    <svg width={size} height={size} viewBox="-104 -104 208 208" className={className} style={style} aria-hidden="true">
      <circle r="100" fill="#7a1f5c" opacity="0.92" />
      <circle r="44" fill="#0e7490" />
      {parts}
      <circle r="10" fill="#ffd000" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/** A bronze uruli bowl for the Vishukkani. */
export function Uruli({ width = 150, className, style }) {
  const id = useSvgId('ur');
  return (
    <svg width={width} height={(width * 56) / 160} viewBox="0 0 160 56" className={className} style={style} aria-hidden="true" overflow="visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6e4a0e" />
          <stop offset="0.35" stopColor="#e6b94f" />
          <stop offset="0.7" stopColor="#b88424" />
          <stop offset="1" stopColor="#5e3d08" />
        </linearGradient>
      </defs>
      <path d="M6,14 C10,44 40,54 80,54 C120,54 150,44 154,14 Z" fill={`url(#${id})`} />
      <ellipse cx="80" cy="14" rx="76" ry="9" fill="#d9a441" stroke="#7a520f" strokeWidth="1.5" />
      <ellipse cx="80" cy="15" rx="66" ry="6" fill="#5a3a08" opacity="0.55" />
      <path d="M22,30 C40,40 120,40 138,30" stroke="rgba(255,240,190,0.5)" strokeWidth="2" fill="none" />
    </svg>
  );
}

/** A folded paper boat. */
export function PaperBoat({ width = 90, className, style }) {
  return (
    <svg width={width} height={(width * 60) / 100} viewBox="0 0 100 60" className={className} style={style} aria-hidden="true" overflow="visible">
      <path d="M6,32 L94,32 L78,50 L22,50 Z" fill="#e9edf2" stroke="#b9c3cf" strokeWidth="0.8" />
      <path d="M22,50 L78,50 L72,44 L28,44 Z" fill="#d6dde6" />
      <path d="M28,32 L50,4 L50,32 Z" fill="#ffffff" stroke="#c3ccd7" strokeWidth="0.8" />
      <path d="M50,4 L72,32 L50,32 Z" fill="#dfe5ec" stroke="#c3ccd7" strokeWidth="0.8" />
      <path d="M6,32 L28,32 L22,40 Z" fill="#f4f6f9" />
      <path d="M94,32 L72,32 L78,40 Z" fill="#cfd7e1" />
    </svg>
  );
}
