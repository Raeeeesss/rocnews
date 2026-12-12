'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';

/**
 * A light seasonal layer over the page: snow in winter, petals at Onam, rain in
 * the monsoon and so on. The server picks the effect from today's date
 * (lib/seasons.js); this only draws it. It never takes clicks, stops while the
 * tab is hidden, and stays off for readers who ask for less motion or turn it
 * off in the footer. ?effect=<name> previews any effect; ?effect=off hides it.
 */

export const EFFECTS_KEY = 'rocnews:effects';
export const EFFECTS_EVENT = 'rocnews:effects';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/*
 * Each effect: how many particles per screen area, which way they move, and
 * how a new one looks. Colours are kept soft so text stays easy to read on the
 * white page.
 */
const SPECS = {
  snow: {
    density: 18000, min: 20, max: 80, dir: 'down',
    make: () => ({ kind: 'soft', size: rnd(2, 5.2), vy: rnd(20, 55), sway: rnd(8, 26), color: '150,174,208', alpha: rnd(0.5, 0.85) }),
  },
  christmas: {
    density: 22000, min: 16, max: 60, dir: 'down',
    make: () =>
      Math.random() < 0.78
        ? { kind: 'flake', size: rnd(4.5, 9), vy: rnd(16, 40), sway: rnd(8, 22), vr: rnd(-0.6, 0.6), color: `rgba(96,128,176,${rnd(0.45, 0.75).toFixed(2)})` }
        : { kind: 'star5', size: rnd(4, 6.5), vy: rnd(12, 26), sway: rnd(6, 14), vr: rnd(-0.8, 0.8), twinkle: rnd(1.5, 3), color: pick(['#d4a017', '#c9a227', '#c0141b']) },
  },
  confetti: {
    density: 26000, min: 14, max: 55, dir: 'down',
    make: () => ({ kind: 'rect', size: rnd(3, 5), vy: rnd(40, 85), sway: rnd(12, 30), vr: rnd(-3, 3), flip: rnd(2, 6), color: pick(['#d4a017', '#c0141b', '#1b4f8c', '#12683f', '#e0a800']) }),
  },
  tricolour: {
    density: 26000, min: 14, max: 55, dir: 'down',
    make: () => ({ kind: 'petal', size: rnd(4, 7), vy: rnd(30, 60), sway: rnd(10, 26), vr: rnd(-2, 2), flip: rnd(1.5, 4), color: pick(['#ff9933', '#ff9933', '#138808', '#138808', '#ffffff']) }),
  },
  petals: {
    density: 24000, min: 16, max: 60, dir: 'down',
    make: () => ({ kind: 'petal', size: rnd(5.5, 10), vy: rnd(26, 55), sway: rnd(12, 30), vr: rnd(-2, 2), flip: rnd(1.2, 3.5), color: pick(['#f28c28', '#f6b81b', '#e85d04', '#d6336c', '#c1121f', '#ffd166', '#ffffff']) }),
  },
  konna: {
    density: 26000, min: 14, max: 50, dir: 'down',
    make: () => ({ kind: 'flower', size: rnd(4.5, 7), vy: rnd(24, 48), sway: rnd(10, 24), vr: rnd(-1.5, 1.5), color: pick(['#f4c430', '#ffd60a', '#f2b705']) }),
  },
  stars: {
    density: 30000, min: 12, max: 45, dir: 'down',
    make: () => ({ kind: 'sparkle', size: rnd(4, 8), vy: rnd(4, 12), sway: rnd(3, 8), twinkle: rnd(1, 2.6), color: pick(['#c9a227', '#d4a017', '#b8860b']) }),
  },
  sparks: {
    density: 26000, min: 14, max: 55, dir: 'up',
    make: () => ({ kind: 'ember', size: rnd(1.4, 3), vy: -rnd(30, 70), sway: rnd(6, 18), twinkle: rnd(3, 7), color: pick(['232,93,4', '244,140,6', '250,163,7', '212,160,23']) }),
  },
  sun: {
    density: 34000, min: 10, max: 38, dir: 'up',
    make: () => ({ kind: 'dot', size: rnd(1.6, 4.2), vy: -rnd(8, 20), sway: rnd(6, 16), color: `rgba(245,158,11,${rnd(0.18, 0.38).toFixed(2)})` }),
  },
  rain: {
    density: 18000, min: 20, max: 80, dir: 'down',
    make: () => ({ kind: 'line', size: rnd(9, 18), vy: rnd(420, 640), vx: -rnd(40, 70), sway: 0, color: `rgba(100,116,139,${rnd(0.18, 0.32).toFixed(2)})` }),
  },
  leaves: {
    density: 30000, min: 10, max: 40, dir: 'down',
    make: () => ({ kind: 'leaf', size: rnd(6.5, 11), vy: rnd(22, 44), sway: rnd(16, 36), vr: rnd(-1.6, 1.6), flip: rnd(0.8, 2.2), color: pick(['#b45309', '#d97706', '#a16207', '#c2410c', '#9a3412']) }),
  },
};

export const EFFECT_NAMES = Object.keys(SPECS);

function spawn(spec, w, h, anywhere) {
  const p = spec.make();
  p.x = rnd(-20, w + 20);
  p.y = anywhere ? rnd(-h * 0.1, h) : spec.dir === 'up' ? h + rnd(10, 60) : -rnd(10, 60);
  p.vx ??= 0;
  p.rot = rnd(0, TAU);
  p.vr ??= 0;
  p.phase = rnd(0, TAU);
  return p;
}

function starPath(ctx, points, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / points - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function petalPath(ctx, s, wide) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * wide, 0, 0, s);
  ctx.quadraticCurveTo(-s * wide, 0, 0, -s);
  ctx.closePath();
}

function draw(ctx, p, t) {
  const s = p.size;
  ctx.save();
  ctx.translate(p.x, p.y);
  switch (p.kind) {
    case 'dot':
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, TAU);
      ctx.fill();
      break;
    case 'soft':
      // a snowflake with a faint halo, so it shows on the white page
      ctx.fillStyle = `rgba(${p.color},${(p.alpha * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(${p.color},${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, TAU);
      ctx.fill();
      break;
    case 'flake':
      ctx.rotate(p.rot);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        const c = Math.cos(a);
        const n = Math.sin(a);
        ctx.moveTo(0, 0);
        ctx.lineTo(c * s, n * s);
        // little side branches
        const bx = c * s * 0.55;
        const by = n * s * 0.55;
        const b = s * 0.3;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.7) * b, by + Math.sin(a + 0.7) * b);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.7) * b, by + Math.sin(a - 0.7) * b);
      }
      ctx.stroke();
      break;
    case 'star5':
      ctx.rotate(p.rot);
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(p.phase + t * p.twinkle);
      ctx.fillStyle = p.color;
      starPath(ctx, 5, s, s * 0.45);
      ctx.fill();
      break;
    case 'sparkle':
      ctx.globalAlpha = Math.max(0, 0.25 + 0.75 * Math.sin(p.phase + t * p.twinkle));
      ctx.fillStyle = p.color;
      starPath(ctx, 4, s, s * 0.22);
      ctx.fill();
      break;
    case 'rect':
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.phase + t * p.flip));
      ctx.fillStyle = p.color;
      ctx.fillRect(-s * 0.5, -s, s, s * 2);
      break;
    case 'petal':
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.phase + t * p.flip)));
      ctx.fillStyle = p.color;
      petalPath(ctx, s, 0.62);
      ctx.fill();
      if (p.color === '#ffffff') {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      break;
    case 'flower':
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      for (let i = 0; i < 5; i += 1) {
        const a = (i * TAU) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#b07d00';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, TAU);
      ctx.fill();
      break;
    case 'leaf':
      ctx.rotate(p.rot);
      ctx.scale(Math.cos(p.phase + t * p.flip), 1);
      ctx.fillStyle = p.color;
      petalPath(ctx, s, 0.9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(80,40,0,0.35)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.stroke();
      break;
    case 'ember': {
      const a = Math.max(0, 0.5 + 0.5 * Math.sin(p.phase + t * p.twinkle));
      ctx.fillStyle = `rgba(${p.color},${(0.16 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, s * 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(${p.color},${(0.5 + 0.45 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, TAU);
      ctx.fill();
      break;
    }
    case 'line':
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo((p.vx / p.vy) * s, s);
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

function run(canvas, spec) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0;
  let h = 0;
  let particles = [];
  let frame = 0;
  let last = 0;
  let t = 0;

  const target = () => Math.round(Math.min(spec.max, Math.max(spec.min, (w * h) / spec.density)));

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = target();
    if (particles.length > n) particles.length = n;
    while (particles.length < n) particles.push(spawn(spec, w, h, true));
  };

  const tick = (now) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    t += dt;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(p.phase + t * 0.9) * p.sway) * dt;
      p.rot += p.vr * dt;
      const gone = spec.dir === 'up' ? p.y < -30 : p.y > h + 30;
      if (gone || p.x < -60 || p.x > w + 60) particles[i] = spawn(spec, w, h, false);
      draw(ctx, particles[i], t);
    }
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());

  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  if (!document.hidden) start();

  return () => {
    stop();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    ctx.clearRect(0, 0, w, h);
  };
}

let memoryOff = false; // used when the browser keeps no storage (private mode)

/** Whether the reader has turned seasonal effects off (footer button). */
export function effectsOff() {
  try {
    return localStorage.getItem(EFFECTS_KEY) === 'off';
  } catch {
    return memoryOff;
  }
}

/** Remember the reader's choice on this device and tell the page. */
export function setEffectsOff(off) {
  memoryOff = off;
  try {
    if (off) localStorage.setItem(EFFECTS_KEY, 'off');
    else localStorage.removeItem(EFFECTS_KEY);
  } catch {
    // No storage: the choice lasts for this page.
  }
  window.dispatchEvent(new Event(EFFECTS_EVENT));
}

const REDUCED = '(prefers-reduced-motion: reduce)';

export function subscribeEffects(onChange) {
  const motion = window.matchMedia(REDUCED);
  window.addEventListener(EFFECTS_EVENT, onChange);
  window.addEventListener('storage', onChange);
  motion.addEventListener?.('change', onChange);
  return () => {
    window.removeEventListener(EFFECTS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
    motion.removeEventListener?.('change', onChange);
  };
}

export const prefersLessMotion = () => window.matchMedia(REDUCED).matches;

/** The effect to draw: preview parameter first, then the reader's choice and motion setting. */
function chosen(effect) {
  if (prefersLessMotion()) return null;
  const preview = new URLSearchParams(window.location.search).get('effect');
  if (preview === 'off') return null;
  if (preview && SPECS[preview]) return preview;
  if (effectsOff()) return null;
  return effect && SPECS[effect] ? effect : null;
}

export default function SeasonalEffects({ effect }) {
  const canvasRef = useRef(null);
  const pathname = usePathname();
  // Decided in the browser only (the server always renders nothing here).
  const active = useSyncExternalStore(subscribeEffects, () => chosen(effect), () => null);

  const hidden = !active || pathname?.startsWith('/admin');

  useEffect(() => {
    if (hidden || !canvasRef.current) return undefined;
    return run(canvasRef.current, SPECS[active]);
  }, [active, hidden]);

  if (hidden) return null;
  return (
    <>
      {active === 'sun' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed right-0 top-0 z-[45] h-[60vh] w-[60vw] max-w-[720px]"
          style={{ background: 'radial-gradient(circle at 100% 0%, rgba(253,186,116,0.22), rgba(253,224,71,0.08) 38%, transparent 70%)' }}
        />
      )}
      <canvas ref={canvasRef} aria-hidden="true" data-effect={active} className="pointer-events-none fixed inset-0 z-[45] h-full w-full" />
    </>
  );
}
