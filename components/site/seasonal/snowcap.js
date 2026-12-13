'use client';

/**
 * Snow lying on the tops of letters, the way it settles on a shop sign: the
 * line of text is drawn off-screen with the page's own font, its top outline is
 * read pixel by pixel, and snow is laid along that outline: thick on flat tops
 * (the bar of a T, the top of an N), thin on round tops, none on steep sides,
 * rounded off at the edges of each letter. It builds up slowly.
 */

import { useEffect, useRef } from 'react';
import { rng } from './art';

const S = 2; // outline read at half-pixel steps

/** The characters of an element's first line (or all lines), with positions and fonts, in viewport coordinates. */
export function measureLine(el, { allLines = false } = {}) {
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const chars = [];
  const metrics = new Map();
  let lineTop = null;
  let box = null;
  let size = 0;
  outer: while (walk.nextNode()) {
    const node = walk.currentNode;
    const text = node.nodeValue;
    if (!text.trim()) continue;
    const cs = getComputedStyle(node.parentElement);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if (!metrics.has(font)) {
      const m = document.createElement('canvas').getContext('2d');
      m.font = font;
      const fm = m.measureText('Hxg');
      metrics.set(font, fm.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.9);
    }
    const ascent = metrics.get(font);
    size = Math.max(size, parseFloat(cs.fontSize));
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (!ch.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      lineTop ??= r.top;
      if (!allLines && r.top - lineTop > size * 0.5) break outer;
      chars.push({ ch, x: r.left, base: r.top + ascent, font });
      if (!box) box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      else {
        box.left = Math.min(box.left, r.left);
        box.right = Math.max(box.right, r.right);
        box.top = Math.min(box.top, r.top);
        box.bottom = Math.max(box.bottom, r.bottom);
      }
      if (chars.length > 160) break outer;
    }
  }
  if (!box) return null;
  return { chars, size, ...box };
}

/** How thick the snow gets on text of a given size. */
export const capDepth = (size) => Math.max(2.2, Math.min(9, size * 0.15));

function blur(a, r, mask) {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 1) {
    if (!mask[i]) continue;
    let s = 0;
    let n = 0;
    for (let k = -r; k <= r; k += 1) {
      const j = i + k;
      if (j < 0 || j >= a.length || !mask[j]) continue;
      s += a[j];
      n += 1;
    }
    out[i] = s / n;
  }
  return out;
}

/** Read the top outline of the text and work out the snow on it (half-pixel columns). */
function shape({ chars, w, h, size, seed }) {
  const W = Math.ceil(w * S);
  const H = Math.ceil(h * S);
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const o = off.getContext('2d', { willReadFrequently: true });
  o.scale(S, S);
  let font = '';
  for (const c of chars) {
    if (c.font !== font) {
      font = c.font;
      o.font = font;
    }
    o.fillText(c.ch, c.x, c.base);
  }
  const data = o.getImageData(0, 0, W, H).data;
  const top = new Float32Array(W).fill(NaN);
  for (let x = 0; x < W; x += 1) {
    for (let y = 0; y < H; y += 1) {
      if (data[(y * W + x) * 4 + 3] > 110) {
        top[x] = y / S;
        break;
      }
    }
  }
  // bridge hairline gaps (serifs, kerning) so snow can span them
  for (let x = 1; x < W; x += 1) {
    if (!Number.isNaN(top[x]) || Number.isNaN(top[x - 1])) continue;
    let e = x;
    while (e < W && Number.isNaN(top[e])) e += 1;
    if (e < W && e - x <= 3) for (let k = x; k < e; k += 1) top[k] = top[x - 1] + ((top[e] - top[x - 1]) * (k - x + 1)) / (e - x + 1);
    x = e;
  }
  const has = Uint8Array.from(top, (v) => (Number.isNaN(v) ? 0 : 1));
  const T = capDepth(size);
  const r = rng(seed);
  const p1 = r() * 6.28;
  const p2 = r() * 6.28;
  const depth = new Float32Array(W);
  let start = -1;
  for (let x = 0; x <= W; x += 1) {
    if (x < W && has[x]) {
      if (start < 0) start = x;
      continue;
    }
    if (start >= 0) {
      const end = x - 1;
      const len = end - start + 1;
      if (len >= 4) {
        for (let k = start; k <= end; k += 1) {
          const edge = Math.min(k - start, end - k) / S;
          const taper = Math.pow(Math.min(1, (edge + 0.4) / (T * 0.8)), 0.6);
          const a = top[Math.max(start, k - 4)];
          const b = top[Math.min(end, k + 4)];
          const slope = Math.abs(b - a) / (Math.min(end, k + 4) - Math.max(start, k - 4) || 1) * S;
          const flat = Math.max(0, Math.min(1, 1 - (slope - 0.3) / 1.1));
          const u = k / S;
          const noise = 0.74 + 0.16 * Math.sin(u * 0.23 + p1) + 0.1 * Math.sin(u * 0.61 + p2) + (r() - 0.5) * 0.06;
          depth[k] = T * taper * flat * noise;
        }
      }
      start = -1;
    }
  }
  const soft = blur(blur(depth, 3, has), 3, has);
  return { W, top, has, depth: soft };
}

function paint(canvas, sh, w, h, grown) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const { W, top, has, depth } = sh;
  const y = new Float32Array(W);
  for (let x = 0; x < W; x += 1) y[x] = top[x] - depth[x] * grown;
  const ys = blur(y, 2, has);
  let x = 0;
  while (x < W) {
    if (!has[x] || depth[x] * grown < 0.25) {
      x += 1;
      continue;
    }
    let e = x;
    let hi = Infinity;
    let lo = -Infinity;
    while (e < W && has[e] && depth[e] * grown >= 0.25) {
      hi = Math.min(hi, ys[e]);
      lo = Math.max(lo, top[e]);
      e += 1;
    }
    if (e - x >= 3) {
      ctx.beginPath();
      ctx.moveTo(x / S, top[x] + 0.7);
      for (let k = x; k < e; k += 1) ctx.lineTo(k / S, Math.min(ys[k], top[k] - 0.15));
      for (let k = e - 1; k >= x; k -= 1) ctx.lineTo(k / S, top[k] + 0.7);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, hi, 0, lo + 0.7);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#f7fafd');
      g.addColorStop(0.75, '#dbe5f0');
      g.addColorStop(1, '#b4c5da');
      ctx.save();
      ctx.shadowColor = 'rgba(24,44,74,0.38)';
      ctx.shadowBlur = 1.6;
      ctx.shadowOffsetY = 0.6;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      // a faint cool edge so the snow keeps its shape where it hangs over white paper
      ctx.beginPath();
      for (let k = x; k < e; k += 1) {
        const yy = Math.min(ys[k], top[k] - 0.15);
        if (k === x) ctx.moveTo(k / S, yy);
        else ctx.lineTo(k / S, yy);
      }
      ctx.strokeStyle = 'rgba(120,144,178,0.42)';
      ctx.lineWidth = 0.55;
      ctx.stroke();
    }
    x = e;
  }
}

const born = new Map(); // when each cap started to build, so a re-measure doesn't restart it

/** A canvas over a line of text with snow lying on its letters. */
export function SnowCap({ k, chars, w, h, size, seed = 1, grow = 22, delay = 0, style }) {
  const ref = useRef(null);
  const key = `${k}|${chars.length}|${Math.round(w)}`;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const sh = shape({ chars, w, h, size, seed });
    if (!born.has(k)) born.set(k, performance.now() + delay * 1000);
    let timer = 0;
    const step = () => {
      const t = (performance.now() - born.get(k)) / (grow * 1000);
      const grown = t <= 0 ? 0 : Math.min(1, 1 - Math.pow(1 - Math.min(1, t), 2.2)) * 0.92 + 0.08;
      paint(canvas, sh, w, h, t <= 0 ? 0 : grown);
      if (t < 1) timer = setTimeout(step, 450);
    };
    step();
    return () => clearTimeout(timer);
    // key covers chars, w and h; the rest are fixed per cap
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <canvas ref={ref} style={{ ...style, width: w, height: h }} aria-hidden="true" />;
}
