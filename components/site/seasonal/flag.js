/**
 * The national flag on a pole, waving: drawn flat once (correct 3:2 tricolour,
 * Ashoka Chakra in navy with 24 spokes) and then redrawn each frame in thin
 * vertical strips that ride a travelling wave, with light and shade on the folds.
 */

const SAFFRON = '#FF9933';
const WHITE = '#FFFFFF';
const GREEN = '#138808';
const NAVY = '#000080';

function flatFlag(w, h, scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const band = h / 3;
  g.fillStyle = SAFFRON;
  g.fillRect(0, 0, w, band);
  g.fillStyle = WHITE;
  g.fillRect(0, band, w, band);
  g.fillStyle = GREEN;
  g.fillRect(0, band * 2, w, band);

  // Ashoka Chakra: diameter about 3/4 of the white band
  const cx = w / 2;
  const cy = h / 2;
  const r = band * 0.375;
  g.strokeStyle = NAVY;
  g.fillStyle = NAVY;
  g.lineWidth = r * 0.1;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r * 0.17, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = r * 0.045;
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.17, cy + Math.sin(a) * r * 0.17);
    g.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
    g.stroke();
    // the small half-circles on the rim between spokes
    const b = a + Math.PI / 24;
    g.beginPath();
    g.arc(cx + Math.cos(b) * r * 0.93, cy + Math.sin(b) * r * 0.93, r * 0.035, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export function startFlag(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.width;
  const H = canvas.height;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const poleX = 12;
  const fw = 120;
  const fh = 80;
  const top = 10;
  const flat = flatFlag(fw, fh, dpr * 2);
  const k = flat.width / fw;
  const strip = 2;
  let raf = 0;
  let last = 0;

  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    if (document.hidden || now - last < 30) return;
    last = now;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);

    // pole with a little shine, gold finial, and a base
    const pole = ctx.createLinearGradient(poleX - 3, 0, poleX + 3, 0);
    pole.addColorStop(0, '#8a8f98');
    pole.addColorStop(0.45, '#f2f4f7');
    pole.addColorStop(1, '#6d727a');
    ctx.fillStyle = pole;
    ctx.fillRect(poleX - 2.5, top - 4, 5, H - top);
    ctx.fillStyle = '#d4a017';
    ctx.beginPath();
    ctx.arc(poleX, top - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();

    for (let x = 0; x < fw; x += strip) {
      const u = x / fw;
      const phase = u * 7.5 - t * 4.2;
      const amp = 2 + u * 7;
      const dy = Math.sin(phase) * amp + u * 4; // the free end droops a little
      const squash = 1 - u * 0.06 - Math.cos(phase) * 0.025 * u;
      const h = fh * squash;
      const y = top + dy + (fh - h) / 2;
      ctx.drawImage(flat, x * k, 0, strip * k, flat.height, poleX + 2 + x, y, strip + 0.6, h);
      // light on the crests, shade in the troughs
      const slope = Math.cos(phase);
      ctx.fillStyle = slope > 0 ? `rgba(255,255,255,${0.16 * slope * (0.3 + u)})` : `rgba(0,0,0,${-0.2 * slope * (0.3 + u)})`;
      ctx.fillRect(poleX + 2 + x, y, strip + 0.6, h);
    }
  };
  raf = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(raf);
}
