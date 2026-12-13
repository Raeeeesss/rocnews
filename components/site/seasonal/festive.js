'use client';

/*
 * Festival decorations that sit on the page itself, drawn for RocNews (no
 * falling particles, no props in the corners):
 *  - Onam: a flower pookalam laid petal by petal beside the masthead
 *  - Vishu: kanikkonna hanging from a branch along the top of the masthead
 *  - Eid: brass lanterns, a crescent and a star hanging in the masthead
 *  - Independence and Republic Day: tricolour cloth drapes with rosettes
 *  - Diwali: clay diyas with living flames standing on the masthead rule
 *  - Monsoon: rain drops gathering under the masthead rule and dripping
 *  - Summer: soft shadows of leaves moving in the breeze, warm light
 *  - Autumn: a few fallen maple leaves lying on the masthead rule
 */

import { useEffect, useId, useRef } from 'react';
import { rng } from './art';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------- pookalam */

// Real pookalam flowers: marigold, chethi, thumba, vadamalli, leaves, balsam.
const FLOWERS = {
  Y: [[255, 193, 7], [255, 179, 0], [255, 205, 50]],
  O: [[255, 143, 0], [245, 124, 0], [236, 104, 0]],
  R: [[198, 40, 40], [211, 47, 47], [176, 26, 26]],
  W: [[252, 249, 240], [242, 238, 224], [255, 255, 255]],
  P: [[123, 31, 162], [106, 27, 154], [142, 36, 170]],
  G: [[46, 125, 50], [56, 142, 60], [27, 94, 32]],
  K: [[236, 64, 122], [216, 27, 96], [240, 98, 146]],
};

/** Which flower lies at radius r (0 centre … 1 edge) and angle a, or null outside the design. */
export function pookalamAt(r, a) {
  const sector = (n) => {
    const s = TAU / n;
    const k = Math.floor(a / s);
    return [k, (a - k * s) / s];
  };
  if (r < 0.1) return r < 0.045 ? 'O' : 'Y';
  if (r < 0.3) {
    // eight petals, red and orange, on white thumba
    const [k, f] = sector(8);
    const half = Math.sin(Math.PI * Math.min(1, ((r - 0.1) / 0.2) * 1.12)) * 0.46 + 0.02;
    return Math.abs(f - 0.5) < half ? (k % 2 ? 'O' : 'R') : 'W';
  }
  if (r < 0.34) return 'P';
  if (r < 0.36) return 'W';
  if (r < 0.56) {
    // sixteen points, yellow and orange, on red
    const [k, f] = sector(16);
    return Math.abs(f - 0.5) < 0.5 * (1 - (r - 0.36) / 0.2) ? (k % 2 ? 'Y' : 'O') : 'R';
  }
  if (r < 0.6) return 'W';
  if (r < 0.78) {
    // twelve pink petals on marigold
    const [, f] = sector(12);
    return Math.abs(f - 0.5) < Math.sin((Math.PI * (r - 0.6)) / 0.18) * 0.34 ? 'K' : 'Y';
  }
  if (r < 0.83) return 'G';
  // a scalloped edge, outlined in red
  const [k, f] = sector(24);
  const edge = 0.83 + 0.17 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
  if (r > edge) return null;
  return edge - r < 0.035 ? 'R' : k % 2 ? 'Y' : 'O';
}

function pookalamPetals(R, seed) {
  const r = rng(seed);
  const sp = Math.max(1.1, R * 0.034);
  const out = [];
  for (let y = -R; y <= R; y += sp) {
    for (let x = -R; x <= R; x += sp) {
      const px = x + (r() - 0.5) * sp * 0.9;
      const py = y + (r() - 0.5) * sp * 0.9;
      const d = Math.hypot(px, py) / R;
      if (d > 1) continue;
      const key = pookalamAt(d, (Math.atan2(py, px) + Math.PI / 2 + TAU) % TAU);
      if (!key) continue;
      const base = FLOWERS[key][Math.floor(r() * 3)];
      const shade = 0.86 + r() * 0.22; // light and shade from petal to petal
      const leafy = key === 'G';
      const tiny = key === 'W';
      out.push({
        x: px,
        y: py,
        d: d + r() * 0.05,
        rx: sp * (leafy ? 1.05 : tiny ? 0.62 : 0.86),
        ry: sp * (leafy ? 0.36 : tiny ? 0.5 : 0.56),
        rot: r() * Math.PI,
        c: base.map((v) => Math.min(255, Math.round(v * shade))),
      });
    }
  }
  return out.sort((p, q) => p.d - q.d);
}

function drawPetal(ctx, p) {
  ctx.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, p.rot, 0, TAU);
  ctx.fill();
  if (p.rx > 1.3) {
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.rx * 0.15, p.y - p.ry * 0.2, p.rx * 0.5, p.ry * 0.32, p.rot, 0, TAU);
    ctx.fill();
  }
}

/** A pookalam seen from above, laid petal by petal from the centre outwards. */
export function Pookalam({ size, seed = 21, style }) {
  const ref = useRef(null);
  const S = Math.round(size * 1.3);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(S * dpr);
    cv.height = Math.round(S * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, (S * dpr) / 2, (S * dpr) / 2);
    const R = size / 2;
    const petals = pookalamPetals(R, seed);
    const finish = () => {
      // a little roundness, then a few loose petals on the paper around it
      const g = ctx.createRadialGradient(-R * 0.2, -R * 0.3, R * 0.1, 0, 0, R * 1.02);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(0.7, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(70,25,0,0.2)');
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = g;
      ctx.fillRect(-S / 2, -S / 2, S, S);
      ctx.globalCompositeOperation = 'source-over';
      const r = rng(seed + 7);
      const sp = Math.max(1.1, R * 0.034);
      for (let i = 0; i < 11; i += 1) {
        const a = r() * TAU;
        const d = R * (1.04 + r() * 0.16);
        const base = FLOWERS[['O', 'Y', 'R', 'K', 'W', 'O'][i % 6]][Math.floor(r() * 3)];
        drawPetal(ctx, { x: Math.cos(a) * d, y: Math.sin(a) * d, rx: sp * 1.5, ry: sp * 0.9, rot: r() * Math.PI, c: base });
      }
    };
    let i = 0;
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / 2400);
      const upto = Math.round((1 - (1 - p) ** 2) * petals.length);
      while (i < upto) drawPetal(ctx, petals[i++]);
      if (p < 1) raf = requestAnimationFrame(step);
      else finish();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [size, seed, S]);
  return <canvas ref={ref} width={S} height={S} style={{ width: S, height: S, display: 'block', filter: 'drop-shadow(0 1px 1.5px rgba(70,35,0,0.35))', ...style }} />;
}

/* ------------------------------------------------------------ kanikkonna */

function raceme(L, seed, fs) {
  const r = rng(seed);
  if (!(L > 0 && L < 2000 && fs > 0)) return { stem: [], flowers: [], buds: [] };
  const bend = (r() - 0.5) * 0.6;
  const at = (t) => [Math.sin(t * 2.2) * bend * L * 0.16, t * L];
  const stem = [];
  for (let t = 0; t <= 1.0001; t += 0.05) stem.push(at(t));
  const flowers = [];
  const buds = [];
  let t = 0.04;
  let side = r() < 0.5 ? -1 : 1;
  while (t < 1) {
    const [sx, sy] = at(t);
    const open = t < 0.68;
    const f = fs * (1 - t * 0.5) * (0.85 + r() * 0.3);
    const reach = open ? f * 0.85 : f * 0.45;
    const ang = side * (0.45 + r() * 0.55);
    const item = { sx, sy, fx: sx + Math.sin(ang) * reach, fy: sy + Math.cos(ang) * reach * 0.55 + f * 0.15, f, rot: r() * 72, squash: 0.55 + r() * 0.45, tilt: Math.round((r() - 0.5) * 70) };
    (open ? flowers : buds).push(item);
    side = -side;
    t += (open ? f * 0.62 : f * 0.42) / L;
  }
  return { stem, flowers, buds };
}

function KonnaFlower({ fl, ids }) {
  const { f } = fl;
  return (
    <g transform={`translate(${fl.fx.toFixed(1)} ${fl.fy.toFixed(1)}) rotate(${fl.tilt}) scale(${fl.squash.toFixed(2)} 1)`}>
      {[0, 1, 2, 3, 4].map((k) => (
        <ellipse key={k} cx="0" cy={(-f * 0.36).toFixed(2)} rx={(f * 0.3).toFixed(2)} ry={(f * 0.42).toFixed(2)} transform={`rotate(${k * 72 + fl.rot})`} fill={`url(#${ids.petal})`} stroke="#c99400" strokeWidth="0.35" strokeOpacity="0.7" />
      ))}
      <circle r={(f * 0.13).toFixed(2)} fill="#e0ad00" />
      {[-1, 0, 1].map((s) => (
        <path key={s} d={`M0,0 q${(s * f * 0.12).toFixed(2)},${(f * 0.3).toFixed(2)} ${(s * f * 0.06).toFixed(2)},${(f * 0.62).toFixed(2)}`} stroke="#8a6d0c" strokeWidth="0.5" fill="none" />
      ))}
    </g>
  );
}

function Leaf({ x, y, len, ang, seed }) {
  const r = rng(seed);
  const pairs = 4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${ang})`}>
      <path d={`M0,0 L${len},0`} stroke="#5d7f2e" strokeWidth="0.7" />
      {Array.from({ length: pairs }, (_, i) => {
        const px = (len * (i + 0.8)) / (pairs + 0.6);
        const l = len * 0.26 * (1 - i * 0.08);
        return [-1, 1].map((s) => (
          <ellipse key={`${i}${s}`} cx={px + l * 0.15} cy={s * l * 0.42} rx={l * 0.5} ry={l * 0.22} transform={`rotate(${s * (28 + r() * 10)} ${px} 0)`} fill={r() < 0.5 ? '#6f9a32' : '#7fae3c'} stroke="#4f7424" strokeWidth="0.3" />
        ));
      })}
    </g>
  );
}

/** A konna branch along the top of a masthead space, its golden flower chains hanging and swaying. */
export function KonnaBranch({ w, h, seed = 13, swayClass }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && w < 4000 && h > 0 && h < 1000)) return null;
  const ids = { petal: `kp${uid}`, bud: `kb${uid}`, bark: `kw${uid}` };
  const r = rng(seed);
  const fs = clamp(h * 0.11, 5.5, 11);
  const by = (x) => 3 + Math.sin((x / w) * Math.PI * 1.3 + seed) * 2.2;
  const n = clamp(Math.floor(w / 44), 2, 6);
  const chains = Array.from({ length: n }, (_, i) => {
    const x = (w * (i + 0.5)) / n + (r() - 0.5) * (w / n) * 0.4;
    const L = h * (0.5 + r() * 0.42) - 6;
    return { x, y: by(x), L, data: raceme(L, seed * 7 + i, fs), dur: (4.2 + r() * 2.2).toFixed(1), delay: (-r() * 5).toFixed(1) };
  });
  const top = [];
  const bottom = [];
  for (let x = -4; x <= w + 4; x += 6) {
    top.push(`${x.toFixed(1)},${(by(x) - 1.8 + (x / w) * 0.7).toFixed(1)}`);
    bottom.unshift(`${x.toFixed(1)},${(by(x) + 1.8 - (x / w) * 0.7).toFixed(1)}`);
  }
  return (
    <svg width={w} height={h} overflow="visible" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <radialGradient id={ids.petal} cx="0.5" cy="0.75" r="0.75">
          <stop offset="0" stopColor="#fff8b5" />
          <stop offset="0.55" stopColor="#ffe033" />
          <stop offset="1" stopColor="#f2b500" />
        </radialGradient>
        <radialGradient id={ids.bud} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#f6f7b0" />
          <stop offset="1" stopColor="#b9cf43" />
        </radialGradient>
        <linearGradient id={ids.bark} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6a4a" />
          <stop offset="1" stopColor="#4a3524" />
        </linearGradient>
      </defs>
      <Leaf x={w * 0.18} y={by(w * 0.18)} len={Math.min(34, h * 0.42)} ang={150} seed={seed + 1} />
      <Leaf x={w * 0.8} y={by(w * 0.8)} len={Math.min(30, h * 0.38)} ang={28} seed={seed + 2} />
      {chains.map((c, i) => (
        <g key={i} transform={`translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`}>
          <g className={swayClass} style={{ animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
            <path d={`M${c.data.stem.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`} stroke="#86b33a" strokeWidth="0.9" fill="none" />
            {[...c.data.flowers, ...c.data.buds].map((fl, j) => (
              <line key={`p${j}`} x1={fl.sx.toFixed(1)} y1={fl.sy.toFixed(1)} x2={fl.fx.toFixed(1)} y2={fl.fy.toFixed(1)} stroke="#9ccc65" strokeWidth="0.6" />
            ))}
            {c.data.buds.map((b, j) => (
              <circle key={`b${j}`} cx={b.fx.toFixed(1)} cy={b.fy.toFixed(1)} r={(b.f * 0.3).toFixed(2)} fill={`url(#${ids.bud})`} />
            ))}
            {c.data.flowers.map((fl, j) => (
              <KonnaFlower key={`f${j}`} fl={fl} ids={ids} />
            ))}
          </g>
        </g>
      ))}
      <polygon points={[...top, ...bottom].join(' ')} fill={`url(#${ids.bark})`} />
    </svg>
  );
}

/* ------------------------------------------------------------------ eid */

const GOLD = [
  ['0', '#6b4b0e'],
  ['0.3', '#d9b04a'],
  ['0.5', '#fff0b3'],
  ['0.72', '#c9982c'],
  ['1', '#5e420c'],
];

/** A brass lantern with coloured glass and a warm light inside, on a chain. */
export function Lantern({ w = 34, chain = 30, glowClass }) {
  const uid = useId().replace(/:/g, '');
  const gold = `lg${uid}`;
  const glass = `lc${uid}`;
  const h = (w / 40) * 86;
  return (
    <div style={{ position: 'relative', width: w, height: chain + h }}>
      <div className={glowClass} style={{ position: 'absolute', left: -w, top: chain + h * 0.18, width: w * 3, height: w * 3, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,183,77,0.42) 0%, rgba(255,152,0,0.12) 42%, rgba(255,152,0,0) 68%)' }} />
      <svg width={w} height={chain} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
        <line x1={w / 2} y1="0" x2={w / 2} y2={chain} stroke="#8c6a1c" strokeWidth="1.1" strokeDasharray="2.2 1.2" />
      </svg>
      <svg width={w} height={h} viewBox="0 0 40 86" style={{ position: 'absolute', left: 0, top: chain }} aria-hidden="true">
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="0">
            {GOLD.map(([o, c]) => (
              <stop key={o} offset={o} stopColor={c} />
            ))}
          </linearGradient>
          <radialGradient id={glass} cx="0.5" cy="0.55" r="0.62">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset="0.35" stopColor="#ffd36e" />
            <stop offset="0.75" stopColor="#f08a1c" />
            <stop offset="1" stopColor="#a8450a" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="3.2" r="2.6" fill="none" stroke={`url(#${gold})`} strokeWidth="1.3" />
        <path d="M20,5.6 L18.5,10.5 L21.5,10.5 Z" fill={`url(#${gold})`} />
        <path d="M9,21 C9,13.5 14.5,10.5 20,10 C25.5,10.5 31,13.5 31,21 Z" fill={`url(#${gold})`} />
        <path d="M12,17 C14,13.5 17,12.2 20,12" stroke="#fff6cc" strokeOpacity="0.6" strokeWidth="0.8" fill="none" />
        <rect x="7.5" y="21" width="25" height="3" fill={`url(#${gold})`} />
        <path d="M8,24 L32,24 L34.5,47 L31,68 L9,68 L5.5,47 Z" fill={`url(#${glass})`} />
        {/* side panels in coloured glass, turned away from the light */}
        <path d="M8,24 L13,24 L13,68 L9,68 L5.5,47 Z" fill="#00796b" fillOpacity="0.38" />
        <path d="M27,24 L32,24 L34.5,47 L31,68 L27,68 Z" fill="#b71c1c" fillOpacity="0.34" />
        {/* the brass lattice */}
        <g fill="none" stroke={`url(#${gold})`} strokeWidth="1.1">
          <path d="M8,24 L32,24 L34.5,47 L31,68 L9,68 L5.5,47 Z" />
          <path d="M13,24 L13,68 M27,24 L27,68 M5.5,47 L34.5,47" />
          <path d="M15.5,45 L15.5,33 Q15.5,27 20,26 Q24.5,27 24.5,33 L24.5,45" />
          <path d="M15.5,66 L15.5,55 Q15.5,50.5 20,49.5 Q24.5,50.5 24.5,55 L24.5,66" />
        </g>
        <path d="M20,36 l1.1,2.3 2.5,0.4 -1.8,1.8 0.4,2.5 -2.2,-1.2 -2.2,1.2 0.4,-2.5 -1.8,-1.8 2.5,-0.4 Z" fill="#fff4c2" fillOpacity="0.9" />
        <rect x="8" y="68" width="24" height="3" fill={`url(#${gold})`} />
        <path d="M11,71 C11,77.5 16.5,80.5 20,81 C23.5,80.5 29,77.5 29,71 Z" fill={`url(#${gold})`} />
        <circle cx="20" cy="83.4" r="2" fill={`url(#${gold})`} />
      </svg>
    </div>
  );
}

/** A gold crescent with a star, or an eight-point star, hanging on a thread. */
export function Charm({ what = 'crescent', size = 38, string = 20 }) {
  const uid = useId().replace(/:/g, '');
  const gold = `cg${uid}`;
  const mask = `cm${uid}`;
  return (
    <div style={{ position: 'relative', width: size, height: string + size }}>
      <svg width={size} height={string + 2} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
        <line x1={what === 'crescent' ? size * 0.36 : size / 2} y1="0" x2={what === 'crescent' ? size * 0.36 : size / 2} y2={string + 2} stroke="#a9852a" strokeWidth="0.9" />
      </svg>
      <svg width={size} height={size} viewBox="0 0 40 40" style={{ position: 'absolute', left: 0, top: string, filter: 'drop-shadow(0 0 4px rgba(255,196,80,0.65)) drop-shadow(0 1px 1px rgba(80,50,0,0.35))' }} aria-hidden="true">
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
            {GOLD.map(([o, c]) => (
              <stop key={o} offset={o} stopColor={c} />
            ))}
          </linearGradient>
          <mask id={mask}>
            <circle cx="18" cy="20" r="17" fill="#fff" />
            <circle cx="25" cy="17" r="14.5" fill="#000" />
          </mask>
        </defs>
        {what === 'crescent' ? (
          <>
            <circle cx="18" cy="20" r="17" fill={`url(#${gold})`} mask={`url(#${mask})`} />
            <path d="M30,22 l1.3,2.8 3,0.4 -2.2,2.1 0.5,3 -2.6,-1.4 -2.6,1.4 0.5,-3 -2.2,-2.1 3,-0.4 Z" fill={`url(#${gold})`} />
          </>
        ) : (
          <>
            <rect x="9" y="9" width="22" height="22" fill={`url(#${gold})`} />
            <rect x="9" y="9" width="22" height="22" fill={`url(#${gold})`} transform="rotate(45 20 20)" />
            <circle cx="20" cy="20" r="5.5" fill="#fff3c4" fillOpacity="0.85" />
          </>
        )}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------- tricolour drapes */

const SAFFRON = '#FF9933';
const GREEN = '#138808';
const NAVY = '#000080';

function Rosette({ x }) {
  return (
    <g transform={`translate(${x.toFixed(1)} 4)`}>
      <path d="M-1.5,5 L-5,19 L-2.6,17.6 L-1.4,19.8 Z" fill={SAFFRON} />
      <path d="M1.5,5 L5,19 L2.6,17.6 L1.4,19.8 Z" fill={GREEN} />
      <circle r="7.5" fill={SAFFRON} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * TAU;
        return <line key={i} x1={Math.cos(a) * 4.8} y1={Math.sin(a) * 4.8} x2={Math.cos(a) * 7.4} y2={Math.sin(a) * 7.4} stroke="#b35900" strokeOpacity="0.45" strokeWidth="0.6" />;
      })}
      <circle r="5" fill="#fff" stroke="#e5e5e5" strokeWidth="0.4" />
      <circle r="3.2" fill={GREEN} />
      <circle r="1.7" fill={NAVY} />
    </g>
  );
}

/** Tricolour cloth swagged along the top of the masthead, gathered with rosettes (none over the name). */
export function TricolourDrape({ w, depth = 24, avoid = null }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && w < 10000)) return null;
  const folds = `tf${uid}`;
  const segments = avoid ? [[0, avoid[0]], [avoid[1], w]].filter(([a, b]) => b - a > 50) : [[0, w]];
  const swags = [];
  const pins = [];
  for (const [a, b] of segments) {
    const n = Math.max(1, Math.round((b - a) / 120));
    const sw = (b - a) / n;
    for (let i = 0; i < n; i += 1) swags.push([a + i * sw, sw]);
    for (let i = 0; i <= n; i += 1) pins.push(a + i * sw);
  }
  const d0 = depth * 0.2;
  const band = (depth - d0) / 3;
  const curve = (x0, sw, k) => {
    const pts = [];
    for (let i = 0; i <= 20; i += 1) {
      const u = i / 20;
      pts.push([x0 + u * sw, 4 + Math.max(0, Math.sin(Math.PI * u)) ** 0.85 * (d0 + k * band)]);
    }
    return pts;
  };
  const shape = (top, bottom) => `M${top.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')} L${[...bottom].reverse().map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')} Z`;
  return (
    <svg width={w} height={depth + 26} aria-hidden="true" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 1.5px 1.2px rgba(0,0,0,0.22))' }}>
      <defs>
        <linearGradient id={folds} x1="0" y1="0" x2="1" y2="0">
          {Array.from({ length: 11 }, (_, i) => (
            <stop key={i} offset={(i / 10).toFixed(2)} stopColor="#000" stopOpacity={i === 0 || i === 10 ? 0.26 : i % 2 ? 0.02 : 0.13} />
          ))}
        </linearGradient>
      </defs>
      {swags.map(([x0, sw]) => {
        const c = [0, 1, 2, 3].map((k) => curve(x0, sw, k));
        return (
          <g key={x0}>
            <path d={shape(c[0], c[1])} fill={SAFFRON} />
            <path d={shape(c[1], c[2])} fill="#fff" />
            <path d={shape(c[2], c[3])} fill={GREEN} />
            <path d={shape(c[0], c[3])} fill={`url(#${folds})`} />
            <path d={`M${c[1].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`} stroke="#000" strokeOpacity="0.07" strokeWidth="0.6" fill="none" />
            <path d={`M${c[2].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`} stroke="#000" strokeOpacity="0.07" strokeWidth="0.6" fill="none" />
            <path d={`M${c[3].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`} stroke="#0b5c04" strokeWidth="0.9" fill="none" />
          </g>
        );
      })}
      {pins.map((x) => (
        <Rosette key={x} x={x} />
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------- diya */

/** A painted clay diya with a living flame and its warm glow. */
export function ClayDiya({ w = 30, flameClass, haloClass, delay = 0 }) {
  const uid = useId().replace(/:/g, '');
  const clay = `dc${uid}`;
  const oil = `do${uid}`;
  const fire = `df${uid}`;
  const h = (w / 62) * 64;
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <div className={haloClass} style={{ position: 'absolute', left: w * 0.25, top: -w * 0.42, width: w * 1.4, height: w * 1.4, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,196,90,0.5) 0%, rgba(255,160,40,0.16) 40%, rgba(255,160,40,0) 68%)', animationDelay: `${delay}s` }} />
      <svg width={w} height={h} viewBox="0 -20 62 64" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">
        <defs>
          <linearGradient id={clay} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dc7a3c" />
            <stop offset="0.45" stopColor="#b4521c" />
            <stop offset="1" stopColor="#6e280a" />
          </linearGradient>
          <linearGradient id={oil} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3a1804" />
            <stop offset="0.6" stopColor="#7a4a12" />
            <stop offset="1" stopColor="#3a1804" />
          </linearGradient>
          <radialGradient id={fire} cx="0.5" cy="0.78" r="0.7">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.25" stopColor="#fff3b0" />
            <stop offset="0.55" stopColor="#ffc107" />
            <stop offset="0.82" stopColor="#ff8f00" />
            <stop offset="1" stopColor="#ff6f00" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="30" cy="42.5" rx="22" ry="2" fill="#000" fillOpacity="0.16" />
        <path d="M3,24 Q5,41 28,42.5 Q47,42.5 54,30 L60,21.5 Q52,23 46,24 Z" fill={`url(#${clay})`} />
        <path d="M7,29 Q12,37 26,38.5" stroke="#ffd9b8" strokeOpacity="0.35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {[10, 15, 20, 25, 30, 35, 40, 45].map((x, i) => (
          <circle key={x} cx={x} cy={31.5 + Math.sin((i / 7) * Math.PI) * 3.2} r="1.05" fill="#f6dcae" />
        ))}
        <path d="M6,27.5 Q26,35 50,28" stroke="#f6dcae" strokeOpacity="0.8" strokeWidth="0.7" fill="none" />
        <path d="M3,24 Q25,19 46,24 Q25,28.5 3,24 Z" fill={`url(#${oil})`} />
        <path d="M46,24 Q52,23 60,21.5 Q53,25 47,25.2 Z" fill="#8a3a12" />
        <path d="M56.5,22.4 L57.6,19" stroke="#2b1a0e" strokeWidth="1.2" strokeLinecap="round" />
        <g transform="translate(57.8 19.6)">
          <g className={flameClass} style={{ animationDelay: `${delay}s` }}>
            <path d="M0,0 C-4.2,-2.8 -4.6,-9.5 0,-19 C4.6,-9.5 4.2,-2.8 0,0 Z" fill={`url(#${fire})`} />
            <ellipse cx="0" cy="-1.6" rx="1.5" ry="2" fill="#5c7cff" fillOpacity="0.45" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------- monsoon */

function Drop({ s = 1, body }) {
  // clear water: darker where it bends the light at the rim, a bright window
  // on top, and the light it gathers glowing at the bottom
  return (
    <g transform={`scale(${s})`}>
      <path d="M0,0 C-0.9,2 -3.6,5.6 -3.6,8.2 A3.6,3.6 0 0 0 3.6,8.2 C3.6,5.6 0.9,2 0,0 Z" fill={`url(#${body})`} />
      <path d="M0,0 C-0.9,2 -3.6,5.6 -3.6,8.2 A3.6,3.6 0 0 0 3.6,8.2 C3.6,5.6 0.9,2 0,0 Z" fill="none" stroke="rgba(52,78,112,0.5)" strokeWidth="0.35" />
      <path d="M-2.5,10 A2.9,2.9 0 0 0 2.5,10" stroke="#fff" strokeOpacity="0.9" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      <path d="M-1.8,4.6 Q-2.6,6.6 -2.1,8.4" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" fill="none" />
      <circle cx="-1.1" cy="7.4" r="0.45" fill="#fff" />
    </g>
  );
}

/** Rain drops gathering under the masthead rule, growing and dripping now and then. */
export function RainDrops({ w, seed = 23, dripClass }) {
  const uid = useId().replace(/:/g, '');
  const body = `rd${uid}`;
  const r = rng(seed);
  const n = clamp(Math.round(w / 70), 5, 22);
  const drops = Array.from({ length: n }, (_, i) => ({
    x: ((i + 0.15 + r() * 0.7) / n) * w,
    s: 1.05 + r() * 0.6,
    dur: (6 + r() * 7).toFixed(1),
    delay: (-r() * 12).toFixed(1),
    still: r() < 0.3,
  }));
  return (
    <svg width={w} height="64" aria-hidden="true" style={{ display: 'block', overflow: 'visible', filter: 'drop-shadow(0 1px 0.6px rgba(30,50,80,0.18))' }}>
      <defs>
        <radialGradient id={body} cx="0.42" cy="0.72" r="0.62">
          <stop offset="0" stopColor="#f4f8fc" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#b9cbe0" stopOpacity="0.45" />
          <stop offset="1" stopColor="#5a7799" stopOpacity="0.6" />
        </radialGradient>
      </defs>
      {drops.map((d, i) => (
        <g key={i} transform={`translate(${d.x.toFixed(1)} 0)`}>
          {d.still ? (
            <Drop s={d.s * 0.7} body={body} />
          ) : (
            <g className={dripClass} style={{ '--dur': `${d.dur}s`, '--delay': `${d.delay}s` }}>
              <Drop s={d.s} body={body} />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------- summer */

function leafSprite(size) {
  // a soft leaf shadow: drawn off-canvas so only its blurred shadow lands
  const c = document.createElement('canvas');
  const pad = Math.ceil(size * 0.4) + 4;
  c.width = size + pad * 2;
  c.height = size + pad * 2;
  const ctx = c.getContext('2d');
  ctx.shadowColor = 'rgb(38,52,30)';
  ctx.shadowBlur = size * 0.17;
  ctx.shadowOffsetX = 2000;
  ctx.translate(c.width / 2 - 2000, c.height / 2);
  ctx.beginPath();
  const l = size / 2;
  ctx.moveTo(0, -l);
  ctx.bezierCurveTo(l * 0.6, -l * 0.55, l * 0.55, l * 0.6, 0, l);
  ctx.bezierCurveTo(-l * 0.55, l * 0.6, -l * 0.6, -l * 0.55, 0, -l);
  ctx.fillStyle = '#000';
  ctx.fill();
  return c;
}

/** Shadows of leaves moving in a light breeze, with warm sunlight, in the top corner of the page. */
export function Dapple({ narrow }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const W = narrow ? 300 : 640;
    const H = narrow ? 240 : 480;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    const r = rng(41);
    const k = narrow ? 0.6 : 1;
    const sprites = [30, 42, 56].map((s) => leafSprite(Math.round(s * k)));
    const reach = Math.hypot(W, H);
    // a branch out of frame: twigs reach in from the corner, each carrying
    // leaves close along it, so their shadows overlap into one soft canopy
    const twigCount = narrow ? 4 : 6;
    const twigs = Array.from({ length: twigCount }, (_, i) => ({
      a: Math.PI * (0.55 + (i / twigCount) * 0.36 + r() * 0.05),
      len: reach * (0.3 + r() * 0.25),
      bend: (r() - 0.5) * 0.5,
      amp: (5 + r() * 5) * k,
      ph: r() * TAU,
      fq: 0.12 + r() * 0.08,
    }));
    const along = (tw, u, off) => {
      const a = tw.a + tw.bend * u;
      const d = tw.len * u;
      return [W + Math.cos(a) * d - Math.sin(a) * off, Math.sin(a) * d + Math.cos(a) * off, a];
    };
    const leaves = [];
    for (const tw of twigs) {
      const count = narrow ? 9 : 14;
      for (let i = 0; i < count; i += 1) {
        const u = 0.18 + (i / count) * 0.84;
        const side = i % 2 ? 1 : -1;
        const [x, y, a] = along(tw, u, side * (5 + r() * 12) * k);
        leaves.push({
          tw,
          x,
          y,
          u,
          rot: a + side * (0.5 + r() * 0.6),
          sprite: sprites[Math.floor(r() * 3)],
          flutter: (0.6 + r() * 1.6) * k,
          ph: r() * TAU,
          fq: 0.4 + r() * 0.5,
          alpha: (0.13 + r() * 0.08) * (1 - u * 0.4),
        });
      }
    }
    let raf = 0;
    let last = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 40) return;
      last = now;
      const t = now / 1000;
      const gust = 0.55 + 0.45 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 1);
      // how far each twig has swung, growing towards its tip
      const swing = (tw, u) => Math.sin(t * tw.fq * TAU + tw.ph) * tw.amp * gust * u;
      ctx.clearRect(0, 0, W, H);
      const sun = ctx.createRadialGradient(W, 0, 0, W, 0, reach * 0.75);
      sun.addColorStop(0, 'rgba(255,214,140,0.34)');
      sun.addColorStop(0.5, 'rgba(255,224,170,0.12)');
      sun.addColorStop(1, 'rgba(255,224,170,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);
      // the twigs' own soft shadows
      ctx.save();
      ctx.strokeStyle = 'rgba(38,52,30,0.05)';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3 * k;
      ctx.filter = 'blur(2px)';
      for (const tw of twigs) {
        ctx.beginPath();
        for (let i = 0; i <= 8; i += 1) {
          const [x, y] = along(tw, i / 8, 0);
          const s = swing(tw, i / 8);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x + s, y + s * 0.4);
        }
        ctx.stroke();
      }
      ctx.restore();
      for (const l of leaves) {
        const s = swing(l.tw, l.u);
        const f = Math.sin(t * l.fq * TAU + l.ph) * l.flutter * gust;
        ctx.save();
        ctx.globalAlpha = l.alpha;
        ctx.translate(l.x + s + f, l.y + s * 0.4);
        ctx.rotate(l.rot + f * 0.04);
        ctx.drawImage(l.sprite, -l.sprite.width / 2, -l.sprite.height / 2);
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [narrow]);
  const W = narrow ? 300 : 640;
  const H = narrow ? 240 : 480;
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', right: 0, top: 0, width: W, height: H, pointerEvents: 'none', zIndex: 46, mixBlendMode: 'multiply' }} />;
}

/* ---------------------------------------------------------------- autumn */

// rust, amber and a late red: the colours a maple turns as it falls
const LEAF_COLOURS = [
  ['#f2a93b', '#d9661c', '#8f3510'],
  ['#e8892a', '#b8451a', '#6e2410'],
  ['#d9542a', '#a32a1a', '#5e170e'],
];

/** The outline of a five-lobed maple leaf, toothed at the edges, in a 100x100 box. */
function mapleOutline(seed) {
  const r = rng(seed);
  const lobes = [
    [0, 46 + r() * 3, 26],
    [54, 39 + r() * 4, 24],
    [-54, 39 + r() * 4, 24],
    [112, 24 + r() * 3, 20],
    [-112, 24 + r() * 3, 20],
  ];
  const pts = [];
  for (let deg = -150; deg <= 150; deg += 2) {
    let rad = 12;
    for (const [a, len, half] of lobes) {
      const d = Math.abs(deg - a);
      if (d < half) rad = Math.max(rad, 12 + (len - 12) * Math.cos(((d / half) * Math.PI) / 2) ** 1.6);
    }
    // teeth along the edge, finer towards the sinuses
    const tooth = 1 - Math.abs(((deg / 9) % 1 + 1) % 1 - 0.5) * 2;
    rad *= 1 + 0.08 * tooth * Math.min(1, (rad - 12) / 10);
    const th = (deg * Math.PI) / 180;
    pts.push(`${(50 + Math.sin(th) * rad).toFixed(1)},${(56 - Math.cos(th) * rad).toFixed(1)}`);
  }
  return { d: `M50,63 L${pts.join(' L')} Z`, tips: lobes.map(([a, len]) => [50 + Math.sin((a * Math.PI) / 180) * len * 0.86, 56 - Math.cos((a * Math.PI) / 180) * len * 0.86]) };
}

/** A fallen maple leaf, drawn: coloured from its heart out, with veins and a stem. */
export function AutumnLeaf({ size = 30, tint = 0, seed = 1, style, className }) {
  const uid = useId().replace(/:/g, '');
  const fill = `al${uid}`;
  const [light, mid, dark] = LEAF_COLOURS[tint % LEAF_COLOURS.length];
  const { d, tips } = mapleOutline(seed);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={fill} cx="0.5" cy="0.55" r="0.55">
          <stop offset="0" stopColor={light} />
          <stop offset="0.6" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <path d="M50,60 Q51,78 47,94" stroke={dark} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d={d} fill={`url(#${fill})`} stroke={dark} strokeOpacity="0.55" strokeWidth="0.8" strokeLinejoin="round" />
      {tips.map(([x, y], i) => (
        <path key={i} d={`M50,58 Q${((50 + x) / 2 + (i % 2 ? 1.5 : -1.5)).toFixed(1)},${((58 + y) / 2).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`} stroke={light} strokeOpacity="0.6" strokeWidth={i === 0 ? 1.3 : 1} fill="none" strokeLinecap="round" />
      ))}
    </svg>
  );
}
