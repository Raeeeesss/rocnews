/** Small painting tools shared by the seasonal scenes (scenes.js). Canvas 2D only; no pictures are downloaded. */

export const TAU = Math.PI * 2;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Repeatable random numbers, so a skyline or a treeline is the same on every visit. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

const sprites = new Map();
function sprite(key, size, draw) {
  if (!sprites.has(key)) {
    const c = sheet(size, size);
    draw(c.getContext('2d'), size / 2);
    sprites.set(key, c);
  }
  return sprites.get(key);
}

/** Light falling off softly from a point. */
export const glow = (rgb) =>
  sprite(`glow${rgb}`, 128, (g, r) => {
    const f = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, a] of [[0, 1], [0.08, 0.72], [0.2, 0.36], [0.4, 0.13], [0.65, 0.035], [1, 0]]) f.addColorStop(at, `rgba(${rgb},${a})`);
    g.fillStyle = f;
    g.fillRect(0, 0, r * 2, r * 2);
  });

/** A light far out of focus, as a camera lens shows it: an even disc with a slightly brighter rim. */
export const bokeh = (rgb) =>
  sprite(`bokeh${rgb}`, 128, (g, r) => {
    const f = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, a] of [[0, 0.42], [0.7, 0.5], [0.86, 0.75], [0.93, 0.4], [1, 0]]) f.addColorStop(at, `rgba(${rgb},${a})`);
    g.fillStyle = f;
    g.fillRect(0, 0, r * 2, r * 2);
  });

/** One snowflake as the eye sees it at night: a small soft clump, never a drawn star. */
export const flake = (n) =>
  sprite(`flake${n}`, 64, (g, r) => {
    const rand = seeded(40 + n);
    for (let i = 0; i < 7; i += 1) {
      const a = rand() * TAU;
      const d = i ? rand() * r * 0.3 : 0;
      const s = r * (i ? 0.3 + rand() * 0.25 : 0.55);
      const x = r + Math.cos(a) * d;
      const y = r + Math.sin(a) * d;
      const f = g.createRadialGradient(x, y, 0, x, y, s);
      f.addColorStop(0, 'rgba(255,255,255,0.75)');
      f.addColorStop(0.5, 'rgba(246,250,255,0.4)');
      f.addColorStop(1, 'rgba(235,243,255,0)');
      g.fillStyle = f;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
  });

export function stamp(ctx, img, x, y, size, alpha = 1) {
  if (alpha <= 0.003) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}

export function gradient(ctx, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, colour]) => g.addColorStop(at, colour));
  return g;
}

/** A soft rolling edge (hills, snow, clouds) filled down to the bottom. */
export function hills(ctx, w, h, { y, rise, waves, seed, fill }) {
  const rand = seeded(seed);
  const parts = Array.from({ length: 4 }, (_, i) => [rand() * TAU, waves * (i + 1) * (0.7 + rand() * 0.6), 1 / (i + 1.4)]);
  ctx.beginPath();
  ctx.moveTo(0, h + 2);
  for (let x = 0; x <= w + 4; x += 4) {
    const n = parts.reduce((s, [p, f, a]) => s + Math.sin((x / w) * TAU * f + p) * a, 0);
    ctx.lineTo(x, y + n * rise * 0.5);
  }
  ctx.lineTo(w + 4, h + 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** A fir tree in outline: drooping, uneven boughs. */
export function fir(ctx, x, base, height, rand, colour, snow = 0) {
  const tiers = Math.max(6, Math.round(height / 5));
  const half = height * (0.2 + rand() * 0.05);
  const side = (dir) => {
    const pts = [];
    for (let i = 1; i <= tiers; i += 1) {
      const t = i / tiers;
      const reach = half * t ** 0.85 * (0.82 + rand() * 0.3);
      pts.push([x + dir * reach, base - height * (1 - t) * 0.97 + height * 0.02]);
      pts.push([x + dir * reach * 0.5, base - height * (1 - t) * 0.97 - height * 0.012]);
    }
    return pts;
  };
  const right = side(1);
  const left = side(-1);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, base - height);
  right.forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.lineTo(x, base + 2);
  left.reverse().forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  ctx.fill();
  if (snow) {
    ctx.strokeStyle = `rgba(226,238,255,${snow})`;
    ctx.lineWidth = Math.max(0.6, height * 0.012);
    for (const pts of [right, left.slice().reverse()]) {
      for (let i = 0; i + 1 < pts.length; i += 2) {
        if (rand() < 0.35) continue;
        ctx.beginPath();
        ctx.moveTo(...pts[i]);
        ctx.quadraticCurveTo((pts[i][0] + pts[i + 1][0]) / 2, pts[i + 1][1], pts[i + 1][0], pts[i + 1][1]);
        ctx.stroke();
      }
    }
  }
}

/** A coconut palm in outline, leaning, with feathered fronds. */
export function palm(ctx, x, base, height, lean, rand, colour) {
  const tx = x + lean;
  const ty = base - height;
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, height * 0.035);
  ctx.beginPath();
  ctx.moveTo(x, base + 2);
  ctx.quadraticCurveTo(x + lean * 0.2, base - height * 0.55, tx, ty);
  ctx.stroke();
  for (let i = 0; i < 11; i += 1) {
    const a = -Math.PI * (0.02 + (i / 10) * 0.96) + (rand() - 0.5) * 0.2;
    const len = height * (0.36 + rand() * 0.12);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.55 + len * 0.42;
    const cx = tx + Math.cos(a) * len * 0.55;
    const cy = ty + Math.sin(a) * len * 0.75;
    ctx.lineWidth = Math.max(0.6, height * 0.009);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.7, height * 0.013);
    for (let k = 2; k < 22; k += 1) {
      const t = k / 22;
      const px = (1 - t) ** 2 * tx + 2 * (1 - t) * t * cx + t * t * ex;
      const py = (1 - t) ** 2 * ty + 2 * (1 - t) * t * cy + t * t * ey;
      const drop = len * 0.2 * Math.sin(Math.PI * (0.15 + t * 0.8));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a) * drop * 0.5, py + drop);
      ctx.stroke();
    }
  }
}

/** Points along a cord hung between pegs. */
export function cord(w, pegs, y, sag) {
  const pts = [];
  const span = w / pegs;
  const steps = 24;
  for (let p = 0; p < pegs; p += 1) for (let i = 0; i < steps; i += 1) pts.push([span * (p + i / steps), y + sag * 4 * (i / steps) * (1 - i / steps)]);
  pts.push([w, y]);
  return pts;
}
