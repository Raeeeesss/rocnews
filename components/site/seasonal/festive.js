'use client';

/*
 * Festival decorations, drawn for RocNews. Like the winter snow, each one
 * dresses the page itself (the name, the line under the masthead and the
 * pictures) the way people dress their homes for that day; nothing rains
 * down the page and nothing stands in the corners:
 *  - Onam: the pookalam beside the name grows a ring each day from Atham to
 *    Thiruvonam; pictures and the masthead line get a gold kasavu border
 *  - Vishu: kanikkonna on a branch in the masthead and a sprig on each picture
 *  - Eid: brass lanterns, a crescent and a star; gold mailanchi-style
 *    corners drawn onto the pictures; a band of eight-pointed stars
 *  - Independence Day: the name in saffron and green, a tricolour line with
 *    the Ashoka Chakra under the masthead, tricolour frames on pictures
 *  - Republic Day: the name and the pictures outlined in small lights, as
 *    Rashtrapati Bhavan is lit for Beating Retreat, and one flypast with
 *    tricolour smoke
 *  - Diwali: kandils, and clay diyas lined along the masthead line and the
 *    top edge of every picture, as on the parapets of a house
 *  - Monsoon: rain drops gathering under the masthead rule and on pictures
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

/**
 * How far the pookalam has grown on each of the ten days (Atham … Thiruvonam),
 * as a share of its full radius: one more ring of flowers each day.
 */
export const POOKALAM_RINGS = [0.3, 0.34, 0.36, 0.56, 0.6, 0.78, 0.83, 0.9, 0.95, 1];

function pookalamPetals(R, seed, upTo = 1) {
  const r = rng(seed);
  const sp = Math.max(1.1, R * 0.034);
  const out = [];
  for (let y = -R; y <= R; y += sp) {
    for (let x = -R; x <= R; x += sp) {
      const px = x + (r() - 0.5) * sp * 0.9;
      const py = y + (r() - 0.5) * sp * 0.9;
      const d = Math.hypot(px, py) / R;
      if (d > Math.min(1, upTo)) continue;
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

/**
 * A pookalam seen from above, laid petal by petal from the centre outwards.
 * grown: how far it has grown (POOKALAM_RINGS), 1 when finished.
 */
export function Pookalam({ size, seed = 21, grown = 1, style }) {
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
    const petals = pookalamPetals(R, seed, grown);
    const done = grown >= 1;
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
      if (!done) return;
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
  }, [size, seed, grown, S]);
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

/* ----------------------------------------------------- independence day */

const SAFFRON = '#FF9933';
const GREEN = '#138808';
const NAVY = '#0a1f8f';

/** The Ashoka Chakra: a navy wheel of 24 spokes, turning very slowly. */
function Chakra({ r, cx, cy, spinClass }) {
  const spokes = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * TAU;
    return `M0,0 L${(Math.cos(a) * r * 0.9).toFixed(2)},${(Math.sin(a) * r * 0.9).toFixed(2)}`;
  }).join(' ');
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={r + 2} fill="#fff" />
      <g className={spinClass}>
        <circle r={r} fill="none" stroke={NAVY} strokeWidth={(r * 0.14).toFixed(2)} />
        <path d={spokes} stroke={NAVY} strokeWidth={(r * 0.065).toFixed(2)} />
        <circle r={(r * 0.18).toFixed(2)} fill={NAVY} />
      </g>
    </g>
  );
}

/** The line under the masthead in saffron, white and green, the Chakra at its centre. */
export function TricolourRule({ w, chakraAt = 0.5, spinClass, className }) {
  if (!(w > 0 && w < 10000)) return null;
  const band = 2;
  const h = band * 3 + 8;
  const y = (h - band * 3) / 2;
  return (
    <svg width={w} height={h} aria-hidden="true" className={className} style={{ display: 'block', overflow: 'visible' }}>
      <rect x="0" y={y} width={w} height={band} fill={SAFFRON} />
      <rect x="0" y={y + band} width={w} height={band} fill="#fff" />
      <rect x="0" y={y + band * 2} width={w} height={band} fill={GREEN} />
      <Chakra r={6.5} cx={Math.round(w * chakraAt)} cy={h / 2} spinClass={spinClass} />
    </svg>
  );
}

/** A tricolour frame on a picture: saffron along the top, green along the bottom. */
export function TricolourFrame({ w, h, className, style }) {
  const t = Math.round(clamp(Math.min(w, h) * 0.012, 3, 4));
  return (
    <div
      className={className}
      style={{
        ...style,
        width: w,
        height: h,
        boxSizing: 'border-box',
        borderStyle: 'solid',
        borderWidth: t,
        borderImage: `linear-gradient(to bottom, ${SAFFRON} 0 33.4%, #ffffff 33.4% 66.6%, ${GREEN} 66.6% 100%) 1`,
        boxShadow: 'inset 0 0 0 0.6px rgba(0,0,0,0.14)',
      }}
    />
  );
}

/* --------------------------------------------------------- republic day */

const BULB = '#fff3c9';
const BULB_GLOW = '#ffad3b';

/**
 * Letters outlined in small warm bulbs, as the buildings on Raisina Hill are
 * for Beating Retreat. The letters come on one by one.
 */
export function BulbText({ chars, w, h, size, onClass, glowClass }) {
  const uid = useId().replace(/:/g, '');
  const bulb = clamp(size * 0.05, 1.4, 2.8);
  const gap = (bulb * 2.9).toFixed(2);
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', strokeDasharray: `0 ${gap}` };
  return (
    <svg width={w} height={h} aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <filter id={`bt${uid}`} x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation={(bulb * 0.6).toFixed(2)} />
        </filter>
      </defs>
      {chars.map((c, i) => (
        <g key={`${c.ch}${i}`} className={onClass} style={{ '--delay': `${(0.4 + i * 0.2).toFixed(2)}s` }}>
          <text x={c.x} y={c.base} style={{ font: c.font }} {...line} stroke={BULB_GLOW} strokeOpacity="0.55" strokeWidth={bulb * 2} filter={`url(#bt${uid})`} className={glowClass}>
            {c.ch}
          </text>
          <text x={c.x} y={c.base} style={{ font: c.font }} {...line} stroke="rgba(70,40,0,0.3)" strokeWidth={bulb + 0.8}>
            {c.ch}
          </text>
          <text x={c.x} y={c.base} style={{ font: c.font }} {...line} stroke={BULB} strokeWidth={bulb}>
            {c.ch}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** A picture outlined in small bulbs, switching on around the frame. */
export function BulbFrame({ w, h, sweepClass, glowClass, delay = 0 }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && h > 0 && w < 6000 && h < 6000)) return null;
  const inset = 5;
  const bulb = 2.6;
  const box = { x: inset, y: inset, width: w - inset * 2, height: h - inset * 2, fill: 'none', strokeLinecap: 'round', strokeDasharray: '0 9' };
  return (
    <svg width={w} height={h} aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <filter id={`bf${uid}`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
        <mask id={`bm${uid}`} maskUnits="userSpaceOnUse" x="-20" y="-20" width={w + 40} height={h + 40}>
          <rect {...box} strokeDasharray="100 100" pathLength="100" stroke="#fff" strokeWidth="16" className={sweepClass} style={{ animationDelay: `${delay}s` }} />
        </mask>
      </defs>
      <g mask={`url(#bm${uid})`}>
        <rect {...box} stroke={BULB_GLOW} strokeWidth={bulb * 2.8} filter={`url(#bf${uid})`} className={glowClass} />
        <rect {...box} stroke="rgba(70,40,0,0.5)" strokeWidth={bulb + 1.2} />
        <rect {...box} stroke={BULB} strokeWidth={bulb} />
      </g>
    </svg>
  );
}

/** A fighter seen from below, nose to the right. */
function Jet({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M26,7 L21,5.7 L15,5.4 L9,0.6 L6.4,0.6 L9.2,5.3 L3.6,5.6 L1.4,2.8 L0.2,2.8 L1,7 L0.2,11.2 L1.4,11.2 L3.6,8.4 L9.2,8.7 L6.4,13.4 L9,13.4 L15,8.6 L21,8.3 Z" fill="#4a535e" />
      <ellipse cx="18.5" cy="7" rx="3.2" ry="1.1" fill="#9fb1c4" />
    </g>
  );
}

const SMOKE = [SAFFRON, '#f3f5f7', GREEN];

/**
 * The Republic Day flypast: three jets cross the top of the page once,
 * leaving saffron, white and green smoke that spreads and fades.
 */
export function Flypast({ w, flyClass, trailClass, fadeClass }) {
  if (!(w > 0 && w < 10000)) return null;
  const k = 0.55; // jets drawn small, high above the name
  const rows = [0, 6, 12];
  return (
    <div style={{ position: 'relative', width: w, height: 20 }}>
      <div className={fadeClass} style={{ position: 'absolute', inset: 0 }}>
        {rows.map((y, i) => (
          <div
            key={y}
            className={trailClass}
            style={{
              position: 'absolute',
              left: 0,
              top: y + 7 * k - 1.5,
              width: w,
              height: 3,
              borderRadius: 2,
              background: `linear-gradient(to right, transparent, ${SMOKE[i]} 6%, ${SMOKE[i]})`,
              boxShadow: i === 1 ? '0 0 0 0.5px rgba(120,130,140,0.35)' : 'none',
              filter: 'blur(0.8px)',
              opacity: 0.85,
            }}
          />
        ))}
      </div>
      <svg className={flyClass} width="24" height="18" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', '--dist': `${w + 40}px` }} aria-hidden="true">
        <g transform={`scale(${k})`}>
          {rows.map((y, i) => (
            <Jet key={y} x={i === 1 ? 10 : 0} y={y / k} />
          ))}
        </g>
      </svg>
    </div>
  );
}

/* ----------------------------------------------------------------- onam */

const ZARI = [
  ['0', '#8f6210'],
  ['0.3', '#e2bb4f'],
  ['0.5', '#fff0b0'],
  ['0.7', '#cf9f2f'],
  ['1', '#8a5c0c'],
];

/** A gold kasavu border on a picture: a broad zari band and a fine line inside it. */
export function KasavuFrame({ w, h, className, style }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && h > 0 && w < 6000 && h < 6000)) return null;
  const o = clamp(Math.min(w, h) * 0.03, 5, 9);
  const band = clamp(Math.min(w, h) * 0.016, 2.4, 4.2);
  const gap = band * 0.8;
  return (
    <svg width={w} height={h} aria-hidden="true" className={className} style={{ display: 'block', filter: 'drop-shadow(0 0 0.8px rgba(60,35,0,0.55))', ...style }}>
      <defs>
        <linearGradient id={`kz${uid}`} x1="0" y1="0" x2="1" y2="1">
          {ZARI.map(([o2, c]) => (
            <stop key={o2} offset={o2} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect x={o} y={o} width={w - o * 2} height={h - o * 2} fill="none" stroke={`url(#kz${uid})`} strokeWidth={band} />
      <rect x={o + band / 2 + gap} y={o + band / 2 + gap} width={w - (o + band / 2 + gap) * 2} height={h - (o + band / 2 + gap) * 2} fill="none" stroke={`url(#kz${uid})`} strokeWidth="0.9" />
    </svg>
  );
}

/** The masthead line as the edge of a kasavu mundu: cream cloth, a gold band, a fine gold line. */
export function KasavuRule({ w, className }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && w < 10000)) return null;
  return (
    <svg width={w} height="10" aria-hidden="true" className={className} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`kr${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9781a" />
          <stop offset="0.45" stopColor="#f3d77e" />
          <stop offset="1" stopColor="#a9781a" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={w} height="10" fill="#f6eedb" />
      <rect x="0" y="2" width={w} height="3.6" fill={`url(#kr${uid})`} />
      <rect x="0" y="7.2" width={w} height="0.9" fill="#b98b25" />
    </svg>
  );
}

/* ------------------------------------------------------------------ eid */

/** An eight-pointed star (Rub el Hizb), as a polygon centred on 0,0. */
function star8(R, r) {
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU - Math.PI / 2;
    const d = i % 2 ? r : R;
    return `${(Math.cos(a) * d).toFixed(2)},${(Math.sin(a) * d).toFixed(2)}`;
  }).join(' ');
}

const almond = 'M0,0 Q3,-2.3 6.4,0 Q3,2.3 0,0 Z';

/**
 * A gold corner drawn onto a picture the way mailanchi is drawn on a hand:
 * curling vines, leaves and dots, with an eight-pointed star in the corner.
 */
export function Filigree({ size, turn = 0, drawClass, popClass, delay = 0 }) {
  const ink = '#e0b649';
  const under = 'rgba(45,25,0,0.55)';
  const vines = ['M4,44 L4,11 Q4,4 11,4 L44,4', 'M9,9 C19,11 26,18 25,28 C24.5,34 18,35 16.5,30.5 C15.5,27 19,25 21,27.5', 'M9,9 C11,19 18,26 28,25 C34,24.5 35,18 30.5,16.5 C27,15.5 25,19 27.5,21'];
  const leaves = [
    [15, 11.5, 18],
    [11.5, 15, 72],
    [27, 21, 60],
    [21, 27, 30],
  ];
  const dots = [
    [36, 8.5],
    [41, 8.5],
    [46, 8.5],
    [8.5, 36],
    [8.5, 41],
    [8.5, 46],
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden="true" style={{ display: 'block', overflow: 'visible', transform: `rotate(${turn}deg)` }}>
      {vines.map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke={under} strokeWidth="3" strokeLinecap="round" pathLength="1" className={drawClass} style={{ animationDelay: `${delay + i * 0.5}s` }} />
          <path d={d} fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" pathLength="1" className={drawClass} style={{ animationDelay: `${delay + i * 0.5}s` }} />
        </g>
      ))}
      <g className={popClass} style={{ animationDelay: `${delay + 1.8}s` }}>
        {leaves.map(([x, y, a]) => (
          <path key={`${x}${y}`} d={almond} transform={`translate(${x} ${y}) rotate(${a})`} fill={ink} stroke={under} strokeWidth="0.6" />
        ))}
        {dots.map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="1.15" fill={ink} stroke={under} strokeWidth="0.5" />
        ))}
        <polygon points={star8(4.6, 2.3)} transform="translate(9 9)" fill={ink} stroke={under} strokeWidth="0.6" />
      </g>
    </svg>
  );
}

/** The masthead line as a band of gold eight-pointed stars. */
export function StarBand({ w, className }) {
  const uid = useId().replace(/:/g, '');
  if (!(w > 0 && w < 10000)) return null;
  return (
    <svg width={w} height="14" aria-hidden="true" className={className} style={{ display: 'block' }}>
      <defs>
        <pattern id={`sb${uid}`} x="0" y="0" width="18" height="14" patternUnits="userSpaceOnUse">
          <polygon points={star8(4.8, 2.4)} transform="translate(9 7)" fill="#cfa33e" stroke="#7a5814" strokeWidth="0.5" />
          <rect x="-1.2" y="5.8" width="2.4" height="2.4" transform="rotate(45 0 7)" fill="#1d6b47" />
          <rect x="16.8" y="5.8" width="2.4" height="2.4" transform="rotate(45 18 7)" fill="#1d6b47" />
        </pattern>
      </defs>
      <rect x="0" y="0.6" width={w} height="0.8" fill="#b88d2c" />
      <rect x="0" y="12.6" width={w} height="0.8" fill="#b88d2c" />
      <rect x="0" y="0" width={w} height="14" fill={`url(#sb${uid})`} />
    </svg>
  );
}
