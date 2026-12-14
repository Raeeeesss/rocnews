#!/usr/bin/env node
/**
 * Draws the RocNews app icon and writes every size the site uses:
 *   app/icon.svg (browser tab), app/apple-icon.png and public/icons/*.png.
 * The icon: a black serif R inside a square frame, its red leg breaking out
 * of the frame ("breaking news"). Drawn here for RocNews; it is not, and must
 * not imitate, the Rocduert logo.
 *
 *   node scripts/gen-app-icons.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

const PAPER = '#ffffff';
const INK = '#121212';
const RED = '#c0141b';
const LEG = 'M240 276h78l170 204h-82Z';
const R_BODY =
  'M160 136h124c50 0 78 28 78 70s-28 70-78 70h-56v64h20v20H140v-20h20V156h-20Z M228 174v64h50c24 0 36-12 36-32s-12-32-36-32Z';

/** The artwork on a 512 grid; `scale` shrinks it about the centre (maskable icons). */
function art({ scale = 1 } = {}) {
  const t = scale === 1 ? '' : ` transform="translate(256 256) scale(${scale}) translate(-256 -256)"`;
  return `<rect width="512" height="512" fill="${PAPER}"/>
<g${t}>
<rect x="64" y="64" width="384" height="384" fill="none" stroke="${INK}" stroke-width="26"/>
<path d="${LEG}" fill="${PAPER}" stroke="${PAPER}" stroke-width="22"/>
<path fill="${INK}" fill-rule="evenodd" d="${R_BODY}"/>
<path d="${LEG}" fill="${RED}"/>
</g>`;
}

/** Notification badge: the letter alone, white on transparent (Android tints it). */
const badge = `<path fill="#fff" fill-rule="evenodd" d="${R_BODY}"/><path d="${LEG}" fill="#fff"/>`;

const svg = (body, size = 512) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${body}</svg>`;

const OUT = [
  { file: 'public/icons/icon-192.png', size: 192, body: art() },
  { file: 'public/icons/icon-512.png', size: 512, body: art() },
  // Android crops maskable icons to a circle or squircle: keep the frame inside the safe zone.
  { file: 'public/icons/maskable-512.png', size: 512, body: art({ scale: 0.72 }) },
  { file: 'public/icons/apple-touch-icon.png', size: 180, body: art() },
  { file: 'app/apple-icon.png', size: 180, body: art() },
  { file: 'public/icons/badge-96.png', size: 96, body: badge, transparent: true },
];

const browser = await chromium.launch();
try {
  for (const o of OUT) {
    const page = await browser.newPage({ viewport: { width: o.size, height: o.size } });
    await page.setContent(`<html><body style="margin:0">${svg(o.body, o.size)}</body></html>`);
    await page.locator('svg').screenshot({ path: ROOT + o.file, omitBackground: Boolean(o.transparent) });
    await page.close();
    console.log('wrote', o.file);
  }
} finally {
  await browser.close();
}
await writeFile(ROOT + 'app/icon.svg', svg(art()).replace(/ width="512" height="512"/, '') + '\n');
console.log('wrote app/icon.svg');
