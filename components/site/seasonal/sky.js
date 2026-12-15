/**
 * The moving layer of the seasonal effects, drawn on one canvas: snow with
 * depth (far flakes small and soft, near ones large and out of focus), petals
 * and leaves that tumble in the wind, rain that splashes, confetti, embers,
 * twinkling stars and fireworks. Snow lands on the drifts the page shows
 * (surfaces come from the settle layer) instead of passing through them.
 */

const TAU = Math.PI * 2;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
const lerp = (a, b, t) => a + (b - a) * t;

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/* ------------------------------------------------------------- sprites */
// Painted once into small canvases, then drawn scaled every frame.

/** A clump of snow: soft white puffs with a cool shadow so it reads on white paper. */
export function snowClump() {
  const c = canvas(64);
  const g = c.getContext('2d');
  const puffs = Math.random() < 0.55 ? [[32, 32, rnd(16, 20)]] : Array.from({ length: Math.floor(rnd(3, 6)) }, () => [32 + rnd(-9, 9), 32 + rnd(-9, 9), rnd(8, 13)]);
  for (const [x, y, r] of puffs) {
    const s = g.createRadialGradient(x + 0.8, y + 2.2, 0, x + 0.8, y + 2.2, r * 1.15);
    s.addColorStop(0, 'rgba(58,82,118,0.46)');
    s.addColorStop(1, 'rgba(58,82,118,0)');
    g.fillStyle = s;
    g.beginPath();
    g.arc(x + 0.8, y + 2.2, r * 1.15, 0, TAU);
    g.fill();
  }
  for (const [x, y, r] of puffs) {
    const b = g.createRadialGradient(x - r * 0.25, y - r * 0.3, 0, x, y, r);
    b.addColorStop(0, 'rgba(255,255,255,1)');
    b.addColorStop(0.5, 'rgba(250,252,255,1)');
    b.addColorStop(0.76, 'rgba(208,221,238,0.96)');
    b.addColorStop(0.9, 'rgba(146,166,196,0.75)');
    b.addColorStop(1, 'rgba(146,166,196,0)');
    g.fillStyle = b;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  return c;
}

/** A six-armed snow crystal with side branches, white with a soft blue edge. */
export function snowCrystal() {
  const c = canvas(96);
  const g = c.getContext('2d');
  g.translate(48, 48);
  const arm = 38;
  const branches = [0.32, 0.52, 0.72].map((at) => [at, rnd(0.18, 0.34) * (1.1 - at)]);
  const path = () => {
    g.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      g.moveTo(0, 0);
      g.lineTo(ca * arm, sa * arm);
      for (const [at, len] of branches) {
        const bx = ca * arm * at;
        const by = sa * arm * at;
        for (const turn of [0.9, -0.9]) {
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(a + turn) * arm * len, by + Math.sin(a + turn) * arm * len);
        }
      }
    }
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(44,68,104,0.8)';
  g.shadowBlur = 2.5;
  g.shadowOffsetY = 1;
  g.strokeStyle = 'rgba(204,218,237,1)';
  g.lineWidth = 4;
  path();
  g.stroke();
  g.shadowColor = 'transparent';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  path();
  g.stroke();
  // little hexagonal plate in the middle
  g.fillStyle = 'rgba(214,228,244,0.95)';
  g.beginPath();
  for (let i = 0; i < 6; i += 1) g.lineTo(Math.cos((i * Math.PI) / 3) * 6, Math.sin((i * Math.PI) / 3) * 6);
  g.closePath();
  g.fill();
  return c;
}

/** An out-of-focus flake very close to the eye. */
export function snowBokeh() {
  const c = canvas(96);
  const g = c.getContext('2d');
  const b = g.createRadialGradient(46, 44, 0, 48, 48, 46);
  b.addColorStop(0, 'rgba(255,255,255,0.75)');
  b.addColorStop(0.62, 'rgba(244,248,253,0.62)');
  b.addColorStop(0.86, 'rgba(150,170,198,0.5)');
  b.addColorStop(1, 'rgba(176,194,218,0)');
  g.fillStyle = b;
  g.beginPath();
  g.arc(48, 48, 46, 0, TAU);
  g.fill();
  return c;
}

const FIREWORK_COLOURS = ['255,59,48', '255,183,3', '6,214,160', '17,138,178', '239,71,111', '155,93,229', '241,91,181', '212,160,23', '255,120,40'];

/**
 * Start drawing a spec on a canvas. Returns { stop, burst }.
 *
 * spec: {
 *   density, min, max      particles per screen area and limits
 *   mode: 'fall'|'rise'|'twinkle'
 *   wind                   base wind (px/s), gusts are added
 *   land                   snow settles on getSurfaces() lines
 *   splash                 rain splashes at the bottom and on surfaces
 *   fireworks              [minSeconds, maxSeconds] between bursts
 *   make(z)                a new particle at depth z (0 far … 1 near)
 * }
 */
export function startSky(canvasEl, spec, { getSurfaces } = {}) {
  const ctx = canvasEl.getContext('2d');
  if (!ctx) return { stop() {}, burst() {} };
  let w = 0;
  let h = 0;
  let dpr = 1;
  let frame = 0;
  let last = 0;
  let t = 0;
  let particles = [];
  const extras = []; // bursts, splashes, ripples, fireworks
  let gust = 0;
  let gustTarget = 0;
  let gustEnd = 0;
  let nextGust = rnd(6, 14);
  let nextFirework = spec.fireworks ? rnd(1.2, 3) : Infinity;
  // Phones and tablets: a quarter of the pixels, about half the flakes, 24 frames a
  // second, and the sky holds still while the reader touches or scrolls (it carries on
  // a moment after). Measured on a phone-speed test, the full scene took the page from
  // 18 to 7 frames a second; scrolling and taps must stay smooth.
  const lite = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  const minFrameMs = lite ? 40 : 0;
  // On phones the sky then fades away and stops for good (with Scene.js's PHONE_MOTION_MS):
  // even the light version kept a phone busy at rest and made scrolling lag.
  const liteRunMs = 8000;
  const liteFadeMs = 1500;
  let startedAt = 0;
  let finished = false;
  let stillUntil = 0;
  const holdStill = () => {
    stillUntil = performance.now() + 700;
  };

  const target = () => Math.round(Math.min(spec.max, Math.max(spec.min, (w * h) / spec.density)) * (lite ? 0.55 : 1));

  const spawn = (anywhere) => {
    const z = Math.pow(Math.random(), spec.depthBias ?? 1.6);
    const p = spec.make(z);
    p.z = z;
    p.x = rnd(-40, w + 40);
    if (spec.mode === 'twinkle') p.y = rnd(h * 0.04, h * (spec.band ?? 0.5));
    else if (anywhere) p.y = rnd(-h * 0.15, h);
    else p.y = spec.mode === 'rise' ? h + rnd(10, 80) : -rnd(10, 80);
    p.phase = rnd(0, TAU);
    p.rot = p.rot ?? rnd(0, TAU);
    p.vr = p.vr ?? 0;
    p.age = anywhere && spec.mode === 'twinkle' ? rnd(0, p.life ?? 4) : 0;
    p.landed = 0;
    return p;
  };

  const sortByDepth = () => particles.sort((a, b) => a.z - b.z);

  const resize = () => {
    dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvasEl.width = Math.round(w * dpr);
    canvasEl.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = target();
    if (particles.length > n) particles.length = n;
    while (particles.length < n) particles.push(spawn(true));
    sortByDepth();
  };

  const wind = () => (spec.wind ?? 0) + Math.sin(t * 0.21) * 9 + Math.sin(t * 0.57 + 1.3) * 5 + gust;

  function drawSprite(p, alpha) {
    const s = p.size;
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    if (p.rot) ctx.rotate(p.rot);
    if (p.tumble) ctx.scale(Math.cos(p.phase + t * p.tumble), Math.sin(p.phase * 0.7 + t * p.tumble * 0.6) * 0.35 + 0.65);
    const img = p.sprite;
    const ratio = img.height / img.width;
    ctx.drawImage(img, -s / 2, (-s * ratio) / 2, s, s * ratio);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawConfetti(p, alpha) {
    const flip = Math.cos(p.phase + t * p.flip);
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, flip);
    // the back of the paper is darker; metallic papers shine as they turn
    const light = 0.55 + 0.45 * Math.abs(flip);
    ctx.fillStyle = p.metal ? `rgba(${p.metal},${light.toFixed(2)})` : flip > 0 ? p.color : p.back;
    if (p.round) {
      ctx.beginPath();
      ctx.arc(0, 0, p.w * 0.6, 0, TAU);
      ctx.fill();
    } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function splashAt(x, y, ground) {
    for (let i = 0; i < 3; i += 1) extras.push({ type: 'drop', x, y, vx: rnd(-50, 50), vy: -rnd(50, 120), life: 0.4, age: 0 });
    if (ground) extras.push({ type: 'ripple', x, y, life: 0.7, age: 0, r: rnd(8, 16) });
  }

  function launchFirework() {
    const x = rnd(w * 0.12, w * 0.88);
    const y = rnd(h * 0.1, h * 0.42);
    const colour = pick(FIREWORK_COLOURS);
    const second = Math.random() < 0.4 ? pick(FIREWORK_COLOURS) : colour;
    extras.push({ type: 'rocket', x, y: y + rnd(140, 220), tx: x, ty: y, colour, second, age: 0, life: 0.65 });
  }

  function explode(x, y, colour, second) {
    const n = Math.round(rnd(60, 90));
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + rnd(-0.05, 0.05);
      const sp = rnd(70, 210);
      extras.push({ type: 'spark', x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, colour: i % 3 ? colour : second, life: rnd(1.1, 1.8), age: 0 });
    }
  }

  function burst(x, y, { angle = -Math.PI / 2, spread = 0.9, count = 60, make }) {
    for (let i = 0; i < count; i += 1) {
      const p = make(rnd(0.5, 1));
      const a = angle + rnd(-spread, spread);
      const sp = rnd(380, 900);
      Object.assign(p, { x, y, z: 1, phase: rnd(0, TAU), rot: rnd(0, TAU), bvx: Math.cos(a) * sp, bvy: Math.sin(a) * sp, burst: true, age: 0 });
      extras.push({ type: 'particle', p });
    }
  }

  const tick = (now) => {
    if (lite) {
      startedAt ||= now;
      const over = now - startedAt - liteRunMs;
      if (over >= liteFadeMs) {
        finished = true;
        frame = 0;
        ctx.clearRect(0, 0, w, h);
        canvasEl.style.opacity = '0';
        return;
      }
      canvasEl.style.opacity = over > 0 ? String(1 - over / liteFadeMs) : '';
    }
    // While the next page opens (components/site/NavProgress.js) the sky waits.
    if (document.documentElement.dataset.navigating || now < stillUntil) {
      last = 0;
      frame = requestAnimationFrame(tick);
      return;
    }
    if (minFrameMs && last && now - last < minFrameMs) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    t += dt;
    ctx.clearRect(0, 0, w, h);

    // gusts of wind come and go
    nextGust -= dt;
    if (nextGust <= 0) {
      gustTarget = rnd(28, 70) * (Math.random() < 0.7 ? Math.sign(spec.wind || 1) : -1);
      gustEnd = t + rnd(2.2, 3.8);
      nextGust = rnd(10, 22);
    }
    if (gustTarget && t > gustEnd) gustTarget = 0;
    gust += (gustTarget - gust) * Math.min(1, dt * 0.9);
    const wnd = wind();
    const surfaces = spec.land || spec.splash ? getSurfaces?.() || [] : [];
    const sy = window.scrollY;

    for (let i = 0; i < particles.length; i += 1) {
      let p = particles[i];
      if (p.landed) {
        p.landed -= dt;
        const a = Math.max(0, p.landed / 1.6) * p.alpha;
        if (p.landed <= 0) {
          particles[i] = spawn(false);
          continue;
        }
        drawSprite(p, a);
        continue;
      }
      const prevY = p.y;
      if (spec.mode === 'twinkle') {
        p.age += dt;
        p.y += p.vy * dt;
        p.x += (wnd * 0.15 + Math.sin(p.phase + t * 0.4) * p.sway) * dt;
        if (p.age > p.life) {
          particles[i] = spawn(false);
          continue;
        }
        const k = Math.sin((p.age / p.life) * Math.PI);
        const tw = 0.6 + 0.4 * Math.sin(p.phase + t * p.twinkle);
        drawSprite(p, p.alpha * k * tw);
        continue;
      }
      p.y += p.vy * dt;
      p.x += (wnd * (0.25 + p.z * 0.9) * (p.windy ?? 1) + Math.sin(p.phase + t * (p.swayFreq ?? 0.9)) * (p.sway ?? 0)) * dt + (p.vx ?? 0) * dt;
      p.rot += p.vr * dt;

      if (spec.land && p.z > 0.3 && p.vy > 0) {
        for (const s of surfaces) {
          const y = s.y - sy;
          if (prevY < y && p.y >= y && p.x >= s.x1 && p.x <= s.x2) {
            p.y = y - p.size * 0.25;
            p.landed = 1.6;
            break;
          }
        }
      }
      if (p.rain) {
        let hit = p.y > h - p.groundAt;
        if (!hit && spec.splash && p.z > 0.4) {
          for (const s of surfaces) {
            const y = s.y - sy;
            if (prevY < y && p.y >= y && p.x >= s.x1 && p.x <= s.x2) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          if (p.z > 0.35) splashAt(p.x, p.y, p.y > h - 40);
          particles[i] = p = spawn(false);
          continue;
        }
        const len = p.len;
        const dx = ((wnd * (0.25 + p.z * 0.9) + (p.vx ?? 0)) / p.vy) * len;
        ctx.globalAlpha = p.alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx, p.y - len);
        ctx.stroke();
        continue;
      }
      const gone = spec.mode === 'rise' ? p.y < -60 : p.y > h + 60;
      if (gone || p.x < -120 || p.x > w + 120) {
        particles[i] = spawn(false);
        continue;
      }
      if (p.confetti) drawConfetti(p, p.alpha);
      else {
        const a = p.flicker ? p.alpha * (0.55 + 0.45 * Math.sin(p.phase + t * p.flicker)) : p.alpha;
        drawSprite(p, a);
      }
    }

    // fireworks, bursts, splashes
    if (spec.fireworks) {
      nextFirework -= dt;
      if (nextFirework <= 0) {
        launchFirework();
        nextFirework = rnd(spec.fireworks[0], spec.fireworks[1]);
      }
    }
    for (let i = extras.length - 1; i >= 0; i -= 1) {
      const e = extras[i];
      e.age = (e.age ?? 0) + dt;
      if (e.type === 'particle') {
        const p = e.p;
        p.bvx *= 1 - Math.min(1, dt * 2.6);
        p.bvy = p.bvy * (1 - Math.min(1, dt * 2.6)) + 520 * dt;
        p.x += p.bvx * dt + Math.sin(p.phase + t) * (p.sway ?? 0) * dt + wnd * 0.6 * dt;
        p.y += p.bvy * dt + p.vy * dt * Math.min(1, e.age);
        p.rot += (p.vr ?? 2) * dt;
        if (p.y > h + 40) {
          extras.splice(i, 1);
          continue;
        }
        if (p.confetti) drawConfetti(p, p.alpha);
        else drawSprite(p, p.alpha);
        continue;
      }
      if (e.age >= e.life) {
        if (e.type === 'rocket') explode(e.tx, e.ty, e.colour, e.second);
        extras.splice(i, 1);
        continue;
      }
      const k = 1 - e.age / e.life;
      if (e.type === 'drop') {
        e.vy += 600 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        ctx.globalAlpha = 0.55 * k;
        ctx.fillStyle = 'rgb(110,132,160)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, 1.1, 0, TAU);
        ctx.fill();
      } else if (e.type === 'ripple') {
        ctx.globalAlpha = 0.35 * k;
        ctx.strokeStyle = 'rgb(110,132,160)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, e.r * (1 - k * 0.8) + 2, (e.r * (1 - k * 0.8) + 2) * 0.28, 0, 0, TAU);
        ctx.stroke();
      } else if (e.type === 'rocket') {
        const p = e.age / e.life;
        const y = lerp(e.y, e.ty, 1 - (1 - p) * (1 - p));
        ctx.globalAlpha = 0.9;
        const trail = ctx.createLinearGradient(e.x, y, e.x, y + 40);
        trail.addColorStop(0, `rgba(${e.colour},0.9)`);
        trail.addColorStop(1, `rgba(${e.colour},0)`);
        ctx.strokeStyle = trail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, y);
        ctx.lineTo(e.x + Math.sin(t * 20) * 1.5, y + 40);
        ctx.stroke();
      } else if (e.type === 'spark') {
        e.px = e.x;
        e.py = e.y;
        e.vx *= 1 - Math.min(1, dt * 1.6);
        e.vy = e.vy * (1 - Math.min(1, dt * 1.6)) + 90 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const flick = e.age > e.life * 0.6 ? 0.5 + 0.5 * Math.sin(e.age * 40 + e.x) : 1;
        ctx.globalAlpha = Math.min(1, k * 1.4) * flick;
        ctx.strokeStyle = `rgba(${e.colour},0.55)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(e.px - (e.x - e.px) * 3, e.py - (e.y - e.py) * 3);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.fillStyle = `rgb(${e.colour})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 1.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame || finished) return;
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
  if (lite) {
    window.addEventListener('touchstart', holdStill, { passive: true });
    window.addEventListener('touchmove', holdStill, { passive: true });
    window.addEventListener('scroll', holdStill, { passive: true });
  }
  if (!document.hidden) start();

  return {
    burst,
    stop() {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('touchstart', holdStill);
      window.removeEventListener('touchmove', holdStill);
      window.removeEventListener('scroll', holdStill);
      ctx.clearRect(0, 0, w, h);
    },
  };
}
