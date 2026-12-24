/**
 * The seasonal scenes behind the RocNews name (and, on the day itself, on the
 * opening card). Each scene is { still(ctx), move(ctx, t, dt) }: `still` is
 * painted once, `move` every frame over it. Sizes are CSS pixels; `u` is the
 * scale of things (1 in a phone's masthead, larger on the opening card).
 * Everything stays in the scene: nothing is ever drawn over the news.
 */
import { TAU, bokeh, clamp, cord, fir, flake, glow, gradient, hills, lerp, palm, pick, rnd, seeded, stamp } from './paint';
import { SKIES } from './skies';

const WARM = '255,196,110';

/* ------------------------------------------------------------ shared parts */

/**
 * Snow with depth: many far specks, fewer near ones, a handful out of focus
 * close to the lens. One slow wind moves it all; each flake also wanders.
 */
function snowfall(w, h, u, amount = 1) {
  const n = Math.round(clamp((w * h) / 620 / u, 70, 420) * amount);
  const make = (anywhere) => {
    const z = Math.random() ** 2.1;
    const lens = z > 0.9;
    return {
      z,
      lens,
      img: flake(Math.floor(Math.random() * 5)),
      x: rnd(-30, w + 30),
      y: anywhere ? rnd(-10, h) : rnd(-30, -6),
      size: (lens ? rnd(11, 17) : lerp(1.7, 6.6, z)) * u,
      vy: lerp(9, 34, z) * rnd(0.85, 1.2) * u ** 0.7,
      alpha: lens ? rnd(0.22, 0.38) : lerp(0.45, 1, z ** 0.6),
      p1: rnd(0, TAU),
      p2: rnd(0, TAU),
      f1: rnd(0.35, 0.8),
      f2: rnd(1, 1.9),
    };
  };
  const all = Array.from({ length: n }, () => make(true));
  return (ctx, t, dt) => {
    const wind = Math.sin(t * 0.13) * 9 + Math.sin(t * 0.31 + 2) * 5 + 4;
    for (let i = 0; i < all.length; i += 1) {
      const f = all[i];
      const near = 0.35 + f.z;
      f.y += f.vy * dt;
      f.x += (wind * near + Math.sin(t * f.f1 + f.p1) * 7 * near + Math.sin(t * f.f2 + f.p2) * 2.5) * dt * u ** 0.6;
      if (f.y > h + 20) {
        all[i] = make(false);
        continue;
      }
      if (f.x > w + 34) f.x = -30;
      else if (f.x < -34) f.x = w + 30;
      stamp(ctx, f.img, f.x, f.y, f.size * 1.5, f.alpha);
    }
  };
}

/** Lights far behind, slowly breathing. */
function farLights(w, h, u, { colours, count, top = 0.1, bottom = 0.8, size = [8, 26], alpha = [0.08, 0.28] }) {
  const all = Array.from({ length: Math.round(count * clamp(w / 500, 0.8, 2.6)) }, () => ({
    img: bokeh(pick(colours)),
    x: rnd(0, w),
    y: h * rnd(top, bottom),
    s: rnd(...size) * u,
    a: rnd(...alpha),
    p: rnd(0, TAU),
    f: rnd(0.25, 0.7),
  }));
  return (ctx, t) => {
    ctx.globalCompositeOperation = 'lighter';
    for (const b of all) stamp(ctx, b.img, b.x + Math.sin(t * 0.08 + b.p) * 5, b.y, b.s, b.a * (0.65 + 0.35 * Math.sin(t * b.f + b.p)));
    ctx.globalCompositeOperation = 'source-over';
  };
}

function stars(w, h, u, { count = 60, bottom = 0.7, seed = 3 } = {}) {
  const rand = seeded(seed);
  const all = Array.from({ length: Math.round(count * clamp(w / 500, 0.8, 3)) }, () => ({ x: rand() * w, y: rand() * h * bottom, s: (1.2 + rand() ** 3 * 4) * u, p: rand() * TAU, f: 0.5 + rand() * 1.6 }));
  const img = glow('226,234,255');
  return (ctx, t) => {
    for (const s of all) stamp(ctx, img, s.x, s.y, s.s * 1.7, 0.5 + 0.4 * Math.sin(t * s.f + s.p));
  };
}

/** Petals that turn as they fall. */
function petals(w, h, u, { colours, count }) {
  const make = (anywhere) => ({ x: rnd(-20, w + 20), y: anywhere ? rnd(-10, h) : rnd(-30, -8), s: rnd(2.4, 4.6) * u, vy: rnd(9, 20) * u ** 0.7, c: pick(colours), r: rnd(0, TAU), vr: rnd(-0.9, 0.9), p: rnd(0, TAU), f: rnd(0.6, 1.3) });
  const all = Array.from({ length: Math.round(count * clamp(w / 500, 0.8, 3)) }, () => make(true));
  return (ctx, t, dt) => {
    for (let i = 0; i < all.length; i += 1) {
      const p = all[i];
      p.y += p.vy * dt;
      p.x += (6 + Math.sin(t * p.f + p.p) * 14) * dt;
      p.r += p.vr * dt;
      if (p.y > h + 12) all[i] = make(false);
      const turn = Math.cos(t * p.f * 1.6 + p.p);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.scale(1, 0.25 + Math.abs(turn) * 0.75);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = turn > 0 ? p.c[0] : p.c[1];
      ctx.beginPath();
      ctx.moveTo(-p.s, 0);
      ctx.bezierCurveTo(-p.s * 0.5, -p.s * 0.9, p.s * 0.7, -p.s * 0.8, p.s, 0);
      ctx.bezierCurveTo(p.s * 0.7, p.s * 0.8, -p.s * 0.5, p.s * 0.9, -p.s, 0);
      ctx.fill();
      ctx.restore();
    }
  };
}

/** Gold sparks drifting up. */
function embers(w, h, u, count, rgb = '255,190,90') {
  const make = (anywhere) => ({ x: rnd(0, w), y: anywhere ? rnd(0, h) : h + 6, s: rnd(1.6, 4) * u, v: rnd(6, 18) * u ** 0.7, p: rnd(0, TAU), f: rnd(1, 3) });
  const all = Array.from({ length: Math.round(count * clamp(w / 500, 0.8, 3)) }, () => make(true));
  const img = glow(rgb);
  return (ctx, t, dt) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < all.length; i += 1) {
      const e = all[i];
      e.y -= e.v * dt;
      if (e.y < -8) all[i] = make(false);
      stamp(ctx, img, e.x + Math.sin(t * 0.7 + e.p) * 6, e.y, e.s * 2.4, (0.35 + 0.5 * Math.abs(Math.sin(t * e.f + e.p))) * clamp(e.y / (h * 0.5), 0.2, 1));
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}

/** A string of small warm lights along the top. */
function fairyLights(w, h, u, colours) {
  const pegs = Math.max(2, Math.round(w / (230 * u)));
  const line = cord(w, pegs, 3 * u, Math.min(17 * u, h * 0.16));
  const bulbs = [];
  let gone = 6 * u;
  for (let i = 1; i < line.length; i += 1) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    gone += d;
    if (gone >= 17 * u) {
      gone = 0;
      bulbs.push({ x: x1, y: y1 + 3.4 * u, rgb: colours[bulbs.length % colours.length], p: rnd(0, TAU), f: rnd(0.5, 1.3) });
    }
  }
  return {
    still(ctx) {
      ctx.strokeStyle = 'rgba(10,18,16,0.9)';
      ctx.lineWidth = 1.1 * u;
      ctx.beginPath();
      line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.fillStyle = 'rgba(14,26,20,1)';
      bulbs.forEach((b) => ctx.fillRect(b.x - 0.9 * u, b.y - 3.6 * u, 1.8 * u, 2.4 * u));
    },
    move(ctx, t) {
      for (const b of bulbs) {
        const on = 0.72 + 0.28 * Math.sin(t * b.f + b.p);
        ctx.globalCompositeOperation = 'lighter';
        stamp(ctx, glow(b.rgb), b.x, b.y, 25 * u, 0.62 * on);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(${b.rgb},${0.75 + 0.25 * on})`;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, 1.5 * u, 2.1 * u, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255,250,236,${0.85 * on})`;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 0.2 * u, 0.7 * u, 1.1 * u, 0, 0, TAU);
        ctx.fill();
      }
    },
  };
}

function haze(ctx, rgb, x, y, w, h, a) {
  ctx.globalAlpha = a;
  ctx.drawImage(glow(rgb), x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

/** Fir woods in the distance and snow on the ground, meeting the white page below. */
function woods(ctx, w, h, u, { far, near, seed, lit }) {
  const rand = seeded(seed);
  const ground = h - Math.min(15 * u, h * 0.16);
  const tall = Math.min(h * 0.42, 74 * u);
  const row = (gap, size, colour, base, snow) => {
    for (let x = -8; x < w + 12; x += gap * (0.6 + rand() * 0.8)) {
      // lower in the middle, so the name stands in a clearing
      const side = Math.abs(x / w - 0.5) * 2;
      fir(ctx, x, base, size * (0.42 + 0.7 * side ** 1.3) * (0.75 + rand() * 0.45), rand, colour, snow);
    }
  };
  row(9 * u, tall * 0.72, far, ground + 2, 0);
  haze(ctx, '170,196,232', w / 2, ground, w * 1.5, tall * 0.9, 0.22);
  row(19 * u, tall, near, ground + 5 * u, 0.5);
  hills(ctx, w, h, { y: ground + 2 * u, rise: 5 * u, waves: clamp(w / 420, 1, 3), seed: seed + 1, fill: gradientBetween(ctx, ground - 3 * u, h, lit ? '#cfdcf2' : '#c3d4ee', '#ffffff') });
  hills(ctx, w, h, { y: ground + 8 * u, rise: 4 * u, waves: clamp(w / 300, 1, 4), seed: seed + 2, fill: gradientBetween(ctx, ground + 3 * u, h - u, '#e6eefb', '#ffffff') });
}

function gradientBetween(ctx, y1, y2, a, b) {
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

const all = (...parts) => (ctx, t, dt) => parts.forEach((p) => p(ctx, t, dt));
const sky = (ctx, w, h, id) => {
  ctx.fillStyle = gradient(ctx, h, SKIES[id]);
  ctx.fillRect(0, 0, w, h);
};

/* ----------------------------------------------------------------- scenes */

function winter(w, h, u) {
  const snow = snowfall(w, h, u, 1.2);
  const night = stars(w, h, u, { count: 26, bottom: 0.45 });
  return {
    still(ctx) {
      sky(ctx, w, h, 'winter');
      haze(ctx, '178,206,245', w * 0.5, h * 0.75, w * 1.2, h * 1.1, 0.4);
      woods(ctx, w, h, u, { far: '#3d5c86', near: '#1b3357', seed: 11 });
    },
    move: all(night, snow),
  };
}

function christmas(w, h, u) {
  const lights = fairyLights(w, h, u, [WARM, WARM, '255,96,84', WARM, '255,214,150', '96,214,140']);
  const back = farLights(w, h, u, { colours: [WARM, '255,150,90', '255,110,96', '255,220,160'], count: 15, top: 0.35, bottom: 0.82, size: [7, 24], alpha: [0.1, 0.3] });
  const snow = snowfall(w, h, u, 1.7);
  return {
    still(ctx) {
      sky(ctx, w, h, 'christmas');
      haze(ctx, '255,186,104', w * 0.5, h * 0.55, Math.min(w * 1.1, 620 * u), h * 1.25, 0.26);
      woods(ctx, w, h, u, { far: '#1d3b56', near: '#0a1c2f', seed: 24, lit: true });
      lights.still(ctx);
    },
    move: all(back, lights.move, snow),
  };
}

function newyear(w, h, u) {
  const twinkle = stars(w, h, u, { count: 34, bottom: 0.6 });
  const palette = [['255,214,130', '255,244,214'], ['255,120,130', '255,214,190'], ['130,200,255', '232,246,255'], ['190,150,255', '240,226,255'], ['140,235,190', '236,255,240']];
  const shells = [];
  let next = 0.2;
  let side = 0;
  const base = h - Math.min(9 * u, h * 0.1);
  const burst = (x, y) => {
    const [outer, inner] = pick(palette);
    const willow = Math.random() < 0.4;
    const reach = Math.min(h * 0.46, 84 * u) * rnd(0.75, 1.15);
    const n = Math.round(clamp(reach * 1.5, 64, 190));
    return {
      x,
      y,
      age: 0,
      life: willow ? 2.7 : 1.9,
      rgb: willow ? '255,206,120' : outer,
      core: inner,
      sparks: Array.from({ length: n }, () => {
        // even spread over a ball, seen flat
        const a = rnd(0, TAU);
        const z = rnd(-1, 1);
        const v = Math.sqrt(1 - z * z) * reach * rnd(0.92, 1.06);
        return { a, v, p: rnd(0, TAU), fade: rnd(0.75, 1) };
      }),
      willow,
    };
  };
  // where a spark is `age` seconds after the burst: air slows it, gravity pulls it down
  const at = (s, spark, age) => {
    const k = 1 - Math.exp(-age * 3.1);
    return [s.x + Math.cos(spark.a) * spark.v * k, s.y + Math.sin(spark.a) * spark.v * k + (s.willow ? 11 : 7) * u * age * age];
  };
  return {
    still(ctx) {
      sky(ctx, w, h, 'newyear');
      haze(ctx, '255,150,120', w * 0.5, h, w * 1.3, h * 0.9, 0.3);
      const rand = seeded(8);
      for (const [colour, size, gap, lit] of [['#1c2145', 0.2, 10, 0], ['#0a0d22', 0.15, 15, 0.42]]) {
        for (let x = -6; x < w; ) {
          const bw = (gap * (0.6 + rand() * 0.9)) * u;
          const bh = Math.min(h * size, 40 * u * (size / 0.2)) * (0.45 + rand() * 0.85);
          ctx.fillStyle = colour;
          ctx.fillRect(x, h - bh, bw + 0.5, bh + 1);
          if (rand() < 0.16) ctx.fillRect(x + bw / 2 - 0.4 * u, h - bh - 6 * u, 0.8 * u, 6 * u);
          if (lit) {
            for (let wy = h - bh + 2.4 * u; wy < h - 1; wy += 3 * u) {
              for (let wx = x + 1.8 * u; wx < x + bw - 1.6 * u; wx += 2.8 * u) {
                if (rand() > lit) continue;
                ctx.fillStyle = `rgba(255,${200 + rand() * 40},140,${0.35 + rand() * 0.5})`;
                ctx.fillRect(wx, wy, 1.05 * u, 1.3 * u);
              }
            }
          }
          x += bw + rand() * 1.5 * u;
        }
      }
    },
    move(ctx, t, dt) {
      twinkle(ctx, t);
      next -= dt;
      if (next <= 0 && shells.length < 6) {
        side = (side + 1) % 3;
        const wide = w > 700 * u;
        const x = w * [rnd(0.08, wide ? 0.32 : 0.28), rnd(wide ? 0.68 : 0.72, 0.92), rnd(0.35, 0.65)][side];
        shells.push({ rising: true, x: x + rnd(-14, 14) * u, tx: x, ty: h * rnd(0.2, 0.42), age: 0, up: rnd(0.7, 0.95) });
        next = rnd(0.55, 1.25);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = shells.length - 1; i >= 0; i -= 1) {
        const s = shells[i];
        s.age += dt;
        if (s.rising) {
          const k = clamp(s.age / s.up, 0, 1);
          const e = 1 - (1 - k) ** 2;
          const x = lerp(s.x, s.tx, e);
          const y = lerp(base, s.ty, e);
          for (let j = 0; j < 7; j += 1) stamp(ctx, glow('255,220,160'), x, y + j * 2.6 * u, (5 - j * 0.5) * u, (0.8 - j * 0.11) * (1 - k * 0.5));
          if (k >= 1) shells[i] = burst(s.tx, s.ty);
          continue;
        }
        const k = s.age / s.life;
        if (k >= 1) {
          shells.splice(i, 1);
          continue;
        }
        stamp(ctx, glow(s.core), s.x, s.y, 150 * u * (0.4 + k), 0.85 * Math.exp(-s.age * 7));
        stamp(ctx, glow(s.rgb), s.x, s.y, 190 * u, 0.2 * (1 - k) ** 2);
        const trail = s.willow ? 0.42 : 0.2;
        for (const spark of s.sparks) {
          const left = clamp(1 - k / spark.fade, 0, 1);
          if (left <= 0) continue;
          const [x, y] = at(s, spark, s.age);
          const [bx, by] = at(s, spark, Math.max(0, s.age - trail));
          const flicker = k > 0.45 ? 0.55 + 0.45 * Math.sin(s.age * 34 + spark.p) : 1;
          ctx.globalAlpha = left * 0.42 * flicker;
          ctx.strokeStyle = `rgb(${s.rgb})`;
          ctx.lineWidth = 0.6 * u;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(x, y);
          ctx.stroke();
          stamp(ctx, glow(k < 0.28 ? s.core : s.rgb), x, y, 3.9 * u, left * flicker);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}

/** Three bands of light, moving like silk in wind: saffron, white and green, in that order. */
function tricolour(id) {
  return (w, h, u) => {
    const bands = [['255,122,10', 0.25], ['236,238,248', 0.5], ['10,190,60', 0.75]];
    const threads = 15;
    const dust = embers(w, h, u, 12, '255,232,190');
    return {
      still(ctx) {
        sky(ctx, w, h, id);
      },
      move(ctx, t, dt) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = Math.max(1.1, (h * 0.17) / threads) * 1.35;
        const step = Math.max(8, w / 90);
        for (const [rgb, level] of bands) {
          // clear behind the name, bright towards both edges
          const g = ctx.createLinearGradient(0, 0, w, 0);
          for (const [at, a] of [[0, 0.6], [0.2, 0.46], [0.5, 0.15], [0.8, 0.46], [1, 0.6]]) g.addColorStop(at, `rgba(${rgb},${a})`);
          ctx.strokeStyle = g;
          for (let i = 0; i < threads; i += 1) {
            const d = i / (threads - 1) - 0.5;
            ctx.globalAlpha = 0.45 + 0.55 * Math.sin((i / (threads - 1)) * Math.PI);
            ctx.beginPath();
            for (let x = -step; x <= w + step; x += step) {
              const q = (x / w) * TAU;
              const twist = Math.cos(q * 0.62 + t * 0.32 + level * 2);
              const y = h * level + Math.sin(q * 0.8 + t * 0.42) * h * 0.085 + Math.sin(q * 1.7 - t * 0.27) * h * 0.03 + d * h * 0.21 * (0.45 + 0.55 * Math.abs(twist));
              if (x === -step) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        ctx.globalCompositeOperation = 'source-over';
        dust(ctx, t, dt);
      },
    };
  };
}

function vishu(w, h, u) {
  // kanikkonna: long hanging sprays of yellow flowers, thickest at the sides
  const sprays = [];
  const n = Math.round(clamp(w / (17 * u), 12, 70));
  const rand = seeded(31);
  for (let i = 0; i < n; i += 1) {
    const x = ((i + 0.2 + rand() * 0.6) / n) * w;
    const side = Math.abs(x / w - 0.5) * 2;
    const len = (h > 300 ? 150 * u : h * 0.36) * (0.14 + 0.8 * side ** 1.7) * (0.7 + rand() * 0.45);
    const flowers = Math.max(3, Math.round(len / (3.1 * u)));
    sprays.push({
      x,
      p: rand() * TAU,
      len,
      blooms: Array.from({ length: flowers * 2 }, (_, k) => {
        const at = (k + 0.5) / (flowers * 2);
        return { at, dx: (rand() - 0.5) * 8 * u * (1.15 - at * 0.75), s: (3.3 - at * 1.7) * u * (0.8 + rand() * 0.4), c: ['#ffd21f', '#ffe15a', '#f5b700', '#ffec8a'][Math.floor(rand() * 4)] };
      }),
    });
  }
  const sun = farLights(w, h, u, { colours: ['255,232,130', '220,240,140', '255,214,90'], count: 16, size: [10, 34], alpha: [0.08, 0.24] });
  const fall = petals(w, h, u, { colours: [['#ffdc3a', '#f2b600'], ['#ffe978', '#f7c524']], count: 13 });
  return {
    still(ctx) {
      sky(ctx, w, h, 'vishu');
      haze(ctx, '255,236,140', w * 0.5, h * 0.62, Math.min(w * 1.1, 640 * u), h * 1.4, 0.3);
    },
    move(ctx, t, dt) {
      sun(ctx, t);
      ctx.globalAlpha = 1;
      for (const s of sprays) {
        const sway = Math.sin(t * 0.7 + s.p) * 0.05 + Math.sin(t * 0.23 + s.x * 0.01) * 0.04;
        ctx.strokeStyle = 'rgba(120,150,50,0.8)';
        ctx.lineWidth = 0.7 * u;
        ctx.beginPath();
        ctx.moveTo(s.x, -2);
        ctx.quadraticCurveTo(s.x, s.len * 0.5, s.x + sway * s.len, s.len);
        ctx.stroke();
        for (const b of s.blooms) {
          const x = s.x + sway * s.len * b.at * b.at + b.dx;
          ctx.fillStyle = b.c;
          ctx.beginPath();
          ctx.ellipse(x, b.at * s.len, b.s * 0.62, b.s * 0.5, b.dx, 0, TAU);
          ctx.fill();
        }
      }
      fall(ctx, t, dt);
    },
  };
}

function lantern(ctx, x, top, s, light) {
  ctx.strokeStyle = 'rgba(214,176,98,0.75)';
  ctx.lineWidth = Math.max(0.6, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(x, -2);
  ctx.lineTo(x, top);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  stamp(ctx, glow('255,176,80'), x, top + s * 0.75, s * 4.4, 0.55 * light);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.24, top + s * 0.36);
    ctx.bezierCurveTo(x - s * 0.52, top + s * 0.6, x - s * 0.42, top + s * 1.0, x - s * 0.2, top + s * 1.16);
    ctx.lineTo(x + s * 0.2, top + s * 1.16);
    ctx.bezierCurveTo(x + s * 0.42, top + s * 1.0, x + s * 0.52, top + s * 0.6, x + s * 0.24, top + s * 0.36);
    ctx.closePath();
  };
  const g = ctx.createRadialGradient(x, top + s * 0.82, 0, x, top + s * 0.78, s * 0.55);
  g.addColorStop(0, `rgba(255,248,214,${0.75 + 0.25 * light})`);
  g.addColorStop(0.45, 'rgba(255,186,84,0.95)');
  g.addColorStop(1, 'rgba(176,84,22,0.95)');
  body();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#8a5a1c';
  ctx.lineWidth = Math.max(0.6, s * 0.045);
  ctx.stroke();
  for (const k of [-0.5, 0, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(x + s * 0.24 * k * 1.6, top + s * 0.36);
    ctx.quadraticCurveTo(x + s * 0.88 * k, top + s * 0.78, x + s * 0.2 * k * 1.6, top + s * 1.16);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8963e';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, top + s * 0.38);
  ctx.quadraticCurveTo(x - s * 0.18, top + s * 0.14, x, top);
  ctx.quadraticCurveTo(x + s * 0.18, top + s * 0.14, x + s * 0.3, top + s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - s * 0.24, top + s * 1.14, s * 0.48, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, top + s * 1.23);
  ctx.lineTo(x, top + s * 1.42);
  ctx.lineTo(x + s * 0.1, top + s * 1.23);
  ctx.fill();
}

function eid(w, h, u) {
  const night = stars(w, h, u, { count: 60, bottom: 0.8, seed: 6 });
  const wide = w > 640 * u;
  const hang = (wide ? [[0.05, 0.02], [0.2, 0.16], [0.28, 0.05], [0.8, 0.1], [0.95, 0.02]] : [[0.07, 0.02], [0.21, 0.1], [0.93, 0.02]]).map(([x, y], i) => ({ x: x * w, y: Math.min(y * h, 90 * u), s: (i % 2 ? 15 : 19) * u, p: i * 1.7 }));
  const moon = { x: w * (wide ? 0.71 : 0.75), y: Math.min(h * (wide ? 0.3 : 0.17), 78 * u), r: Math.min(h * (wide ? 0.13 : 0.1), 20 * u) };
  return {
    still(ctx) {
      sky(ctx, w, h, 'eid');
      haze(ctx, '120,190,190', w / 2, h, w * 1.3, h * 1.1, 0.3);
      haze(ctx, '255,240,206', moon.x, moon.y, moon.r * 9, moon.r * 9, 0.42);
      // a thin crescent: one disc with another taken out
      const d = 0.45;
      const r2 = 0.86;
      const open = Math.acos((1 + d * d - r2 * r2) / (2 * d));
      const inner = Math.PI - Math.acos((d * d + r2 * r2 - 1) / (2 * d * r2));
      ctx.save();
      ctx.translate(moon.x, moon.y);
      ctx.rotate(-0.45);
      ctx.scale(moon.r, moon.r);
      ctx.beginPath();
      ctx.arc(0, 0, 1, open, TAU - open);
      ctx.arc(d, 0, r2, TAU - inner, inner, true);
      ctx.closePath();
      ctx.fillStyle = gradientBetween(ctx, -1, 1, '#fff8e2', '#f2d79a');
      ctx.fill();
      ctx.restore();
      const base = h + 1;
      const k = Math.min(h * 0.3, 44 * u);
      const dome = (x, r, body) => {
        ctx.beginPath();
        ctx.moveTo(x - r, base);
        ctx.lineTo(x - r, base - body);
        ctx.bezierCurveTo(x - r * 1.25, base - body - r * 0.9, x - r * 0.3, base - body - r * 1.25, x, base - body - r * 1.75);
        ctx.bezierCurveTo(x + r * 0.3, base - body - r * 1.25, x + r * 1.25, base - body - r * 0.9, x + r, base - body);
        ctx.lineTo(x + r, base);
        ctx.fill();
      };
      const tower = (x, tall) => {
        ctx.fillRect(x - k * 0.04, base - tall, k * 0.08, tall);
        ctx.fillRect(x - k * 0.075, base - tall * 0.72, k * 0.15, k * 0.05);
        dome(x, k * 0.055, tall);
      };
      ctx.fillStyle = '#06222c';
      for (let x = -k; x < w + k * 2; x += k * 3.6) {
        dome(x + k * 1.2, k * 0.36, k * 0.2);
        dome(x + k * 0.62, k * 0.18, k * 0.18);
        dome(x + k * 1.78, k * 0.18, k * 0.18);
        tower(x + k * 0.25, k * 0.98);
        tower(x + k * 2.15, k * 0.98);
        ctx.fillRect(x + k * 0.25, base - k * 0.17, k * 1.9, k * 0.2);
        ctx.fillRect(x + k * 2.1, base - k * 0.08, k * 2, k * 0.1);
      }
    },
    move(ctx, t) {
      night(ctx, t);
      for (const l of hang) {
        ctx.save();
        ctx.translate(l.x, 0);
        ctx.rotate(Math.sin(t * 0.8 + l.p) * 0.03);
        lantern(ctx, 0, l.y, l.s, 0.85 + 0.1 * Math.sin(t * 5 + l.p) + 0.05 * Math.sin(t * 13 + l.p));
        ctx.restore();
      }
    },
  };
}

function monsoon(w, h, u) {
  const n = Math.round(clamp((w * h) / 700 / u, 60, 380));
  const make = () => {
    const z = Math.random();
    return { z, x: rnd(-20, w + 40), y: rnd(-h, h), len: lerp(5, 17, z) * u, v: lerp(190, 420, z) * u ** 0.6 };
  };
  const drops = Array.from({ length: n }, make);
  const rings = [];
  const ground = h - Math.min(13 * u, h * 0.13);
  return {
    still(ctx) {
      sky(ctx, w, h, 'monsoon');
      const rand = seeded(5);
      for (let i = 0; i < 16; i += 1) haze(ctx, i % 3 ? '150,176,184' : '38,60,70', rand() * w, rand() * h * 0.4, w * (0.3 + rand() * 0.4), h * (0.3 + rand() * 0.4), 0.2);
      hills(ctx, w, h, { y: ground - 13 * u, rise: 11 * u, waves: 1.4, seed: 4, fill: 'rgba(38,72,72,0.55)' });
      for (let x = 8 * u; x < w; x += rnd(34, 60) * u) if (Math.abs(x / w - 0.5) > 0.2) palm(ctx, x, ground + 1, Math.min(h * 0.4, 46 * u) * (0.6 + rand() * 0.5), (rand() - 0.35) * 14 * u, rand, 'rgba(15,42,42,0.85)');
      ctx.fillStyle = gradientBetween(ctx, ground, h, '#4f7a80', '#a9c4c8');
      ctx.fillRect(0, ground, w, h - ground + 1);
    },
    move(ctx, t, dt) {
      ctx.strokeStyle = '#dcecf2';
      ctx.lineCap = 'round';
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        d.y += d.v * dt;
        d.x -= d.v * 0.1 * dt;
        if (d.y > ground + (h - ground) * d.z) {
          if (rings.length < 26 && Math.random() < 0.3) rings.push({ x: d.x, y: Math.min(h - 1, d.y), age: 0, s: rnd(3, 7) * u });
          drops[i] = { ...make(), y: rnd(-h * 0.5, -10) };
          continue;
        }
        ctx.globalAlpha = lerp(0.12, 0.42, d.z);
        ctx.lineWidth = lerp(0.5, 1.1, d.z) * u ** 0.5;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.len * 0.1, d.y - d.len);
        ctx.stroke();
      }
      ctx.lineWidth = 0.8;
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const r = rings[i];
        r.age += dt * 1.7;
        if (r.age >= 1) {
          rings.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = (1 - r.age) * 0.7;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.s * r.age, r.s * r.age * 0.32, 0, 0, TAU);
        ctx.stroke();
      }
    },
  };
}

function onam(w, h, u) {
  const water = h - Math.min(25 * u, h * 0.24);
  const sunX = w * (h > 300 ? 0.5 : 0.3); // clear of the greeting
  const fall = petals(w, h, u, { colours: [['#ffb52e', '#e0761a'], ['#fff3dc', '#e9cfa4'], ['#ff7a4d', '#c9402a'], ['#ffd65a', '#eba21c']], count: 15 });
  const rand = seeded(17);
  const gleams = Array.from({ length: Math.round(clamp(w / 7, 50, 200)) }, () => ({ x: sunX + (rand() - 0.5) * w * (0.25 + rand() * 0.8), y: water + rand() ** 0.8 * (h - water), l: (5 + rand() * 16) * u, p: rand() * TAU, f: 0.6 + rand() * 1.6 }));
  const span = w + 120 * u;
  const boat = Math.min(74 * u, w * 0.24);
  return {
    still(ctx) {
      sky(ctx, w, h, 'onam');
      haze(ctx, '255,226,150', sunX, water, Math.min(w * 1.2, 640 * u), h * 1.7, 0.62);
      ctx.fillStyle = '#fff0c4';
      ctx.beginPath();
      ctx.arc(sunX, water, Math.min(h * 0.15, 21 * u), Math.PI, 0);
      ctx.fill();
      const r2 = seeded(9);
      hills(ctx, w, water, { y: water - 4 * u, rise: 5 * u, waves: 2, seed: 15, fill: 'rgba(96,34,30,0.75)' });
      for (let x = 6 * u; x < w; x += (17 + r2() * 24) * u) {
        const side = Math.abs(x / w - 0.5) * 2;
        if (side < 0.5) continue;
        palm(ctx, x, water + 1, Math.min(h * 0.62, 78 * u) * (0.4 + side * 0.55) * (0.75 + r2() * 0.35), (x < w / 2 ? 1 : -1) * (4 + r2() * 13) * u, r2, '#33120f');
      }
      ctx.fillStyle = gradientBetween(ctx, water, h, '#f0a04a', '#7a2a22');
      ctx.fillRect(0, water, w, h - water + 1);
    },
    move(ctx, t, dt) {
      ctx.strokeStyle = '#ffe6ac';
      ctx.lineCap = 'round';
      for (const g of gleams) {
        ctx.globalAlpha = clamp(0.14 + 0.5 * Math.sin(t * g.f + g.p), 0, 0.6) * (1 - Math.min(0.75, Math.abs(g.x - sunX) / (w * 0.7)));
        ctx.lineWidth = 0.9 * u;
        ctx.beginPath();
        ctx.moveTo(g.x - g.l / 2, g.y);
        ctx.lineTo(g.x + g.l / 2, g.y);
        ctx.stroke();
      }
      // a snake boat crossing slowly, its high stern behind
      const x = ((t * 7 * u + w * 0.12) % span) - 60 * u;
      const y = water + (h - water) * 0.42 + Math.sin(t * 0.9) * 0.6 * u;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#250b0a';
      ctx.beginPath();
      ctx.moveTo(x - boat * 0.52, y - 13 * u);
      ctx.quadraticCurveTo(x - boat * 0.43, y - 1.5 * u, x - boat * 0.25, y - 0.6 * u);
      ctx.lineTo(x + boat * 0.38, y - 0.6 * u);
      ctx.quadraticCurveTo(x + boat * 0.47, y - 1 * u, x + boat * 0.52, y - 4 * u);
      ctx.quadraticCurveTo(x + boat * 0.46, y + 2.4 * u, x + boat * 0.3, y + 2.6 * u);
      ctx.lineTo(x - boat * 0.26, y + 2.6 * u);
      ctx.quadraticCurveTo(x - boat * 0.46, y + 1.4 * u, x - boat * 0.52, y - 13 * u);
      ctx.fill();
      const stroke = Math.sin(t * 2.1);
      ctx.strokeStyle = '#250b0a';
      for (let i = 0; i < 9; i += 1) {
        const px = x - boat * 0.24 + (i / 8) * boat * 0.58;
        ctx.beginPath();
        ctx.arc(px, y - 5.2 * u, 1.05 * u, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 1.7 * u;
        ctx.beginPath();
        ctx.moveTo(px, y - 3.6 * u);
        ctx.lineTo(px - 0.4 * u, y - 0.4 * u);
        ctx.stroke();
        ctx.lineWidth = 0.6 * u;
        ctx.beginPath();
        ctx.moveTo(px + 0.4 * u, y - 3.4 * u);
        ctx.lineTo(px + (1.6 + stroke * 1.8) * u, y + 3.6 * u);
        ctx.stroke();
      }
      fall(ctx, t, dt);
    },
  };
}

function diwali(w, h, u) {
  const back = farLights(w, h, u, { colours: ['255,176,70', '255,120,70', '255,96,140', '255,214,120'], count: 20, top: 0.05, bottom: 0.75, size: [8, 32], alpha: [0.08, 0.27] });
  const sparks = embers(w, h, u, 22);
  const n = Math.max(5, Math.round(w / (47 * u)));
  const base = h - 5 * u;
  const lamps = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n) * w, s: (8.2 + (i % 2) * 1.4) * u, p: rnd(0, TAU) }));
  return {
    still(ctx) {
      sky(ctx, w, h, 'diwali');
      haze(ctx, '255,150,60', w / 2, h, w * 1.4, h * 1.1, 0.42);
      ctx.fillStyle = gradientBetween(ctx, base, h, '#4a1626', '#1d0714');
      ctx.fillRect(0, base, w, h);
      for (const { x, s } of lamps) {
        ctx.fillStyle = gradientBetween(ctx, base - s * 0.62, base + s * 0.1, '#d9743a', '#5e2412');
        ctx.beginPath();
        ctx.moveTo(x - s, base - s * 0.6);
        ctx.quadraticCurveTo(x - s * 0.7, base + s * 0.12, x, base + s * 0.12);
        ctx.quadraticCurveTo(x + s * 0.7, base + s * 0.12, x + s, base - s * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffca74';
        ctx.beginPath();
        ctx.ellipse(x, base - s * 0.6, s, s * 0.2, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#6b2a10';
        ctx.beginPath();
        ctx.ellipse(x, base - s * 0.57, s * 0.82, s * 0.13, 0, 0, TAU);
        ctx.fill();
      }
    },
    move(ctx, t, dt) {
      back(ctx, t);
      for (const { x, s, p } of lamps) {
        const live = 0.9 + 0.07 * Math.sin(t * 7 + p) + 0.05 * Math.sin(t * 17 + p * 3);
        const lean = (Math.sin(t * 1.3 + p) * 0.16 + Math.sin(t * 4.1 + p) * 0.07) * s;
        const foot = base - s * 0.55;
        const tip = foot - s * 1.75 * live;
        ctx.globalCompositeOperation = 'lighter';
        stamp(ctx, glow('255,160,60'), x, foot - s * 0.7, s * 8.5, 0.5 * live);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        for (const [k, stops] of [[1, [[0, 'rgba(255,120,30,0)'], [0.35, 'rgba(255,150,40,0.95)'], [1, 'rgba(255,196,80,0.95)']]], [0.6, [[0, 'rgba(255,232,150,0.4)'], [0.5, 'rgba(255,246,206,1)'], [1, 'rgba(255,224,140,0.9)']]]]) {
          const top = lerp(foot, tip, k === 1 ? 1 : 0.7);
          const g = ctx.createLinearGradient(0, top, 0, foot);
          stops.forEach(([at, c]) => g.addColorStop(at, c));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x, foot);
          ctx.bezierCurveTo(x - s * 0.55 * k, foot - s * 0.35, x - s * 0.22 * k + lean * 0.4, lerp(foot, top, 0.66), x + lean * k, top);
          ctx.bezierCurveTo(x + s * 0.24 * k + lean * 0.4, lerp(foot, top, 0.66), x + s * 0.55 * k, foot - s * 0.35, x, foot);
          ctx.fill();
        }
      }
      sparks(ctx, t, dt);
    },
  };
}

export const SCENES = {
  winter,
  christmas,
  newyear,
  republic: tricolour('republic'),
  vishu,
  eid,
  monsoon,
  independence: tricolour('independence'),
  onam,
  diwali,
};

/* ---------------------------------------------------------------- running */

/**
 * Runs a scene in a canvas that fills its parent. It never stops by itself, and
 * costs nothing while it cannot be seen: it waits while the masthead is
 * scrolled away, the tab is hidden or a page is loading. `calm` paints one
 * still picture (readers who ask for less motion).
 */
export function runScene(canvas, id, { calm = false, big = false } = {}) {
  const ctx = canvas.getContext('2d');
  let scene = null;
  let still = null;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let t = 0;
  let seen = true;

  const frame = (dt) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(still, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scene.move(ctx, t, dt);
  };
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    if (dt < 0.012) return; // 120 Hz screens: 60 is enough
    last = now;
    if (document.documentElement.dataset.navigating) return;
    t += dt;
    frame(dt);
  };
  const play = () => {
    cancelAnimationFrame(raf);
    if (calm || !seen || document.hidden || !scene) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const build = () => {
    const box = canvas.parentElement.getBoundingClientRect();
    const nw = Math.round(box.width);
    const nh = Math.round(box.height);
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw;
    h = nh;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const u = big ? clamp(Math.min(w / 260, h / 420), 1.4, 2.6) : clamp(h / 132, 0.8, 1.35);
    scene = SCENES[id](w, h, u);
    still = document.createElement('canvas');
    still.width = canvas.width;
    still.height = canvas.height;
    const s = still.getContext('2d');
    s.scale(dpr, dpr);
    scene.still(s);
    if (calm) t = 2;
    frame(0.016);
    play();
  };

  const size = new ResizeObserver(build);
  size.observe(canvas.parentElement);
  const view = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    play();
  });
  view.observe(canvas);
  document.addEventListener('visibilitychange', play);
  build();
  return () => {
    cancelAnimationFrame(raf);
    size.disconnect();
    view.disconnect();
    document.removeEventListener('visibilitychange', play);
  };
}
