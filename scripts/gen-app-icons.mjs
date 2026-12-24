#!/usr/bin/env node
/**
 * Draws the RocNews app icon and writes every size the site uses:
 *   app/icon.svg, app/icon1.png and app/favicon.ico (browser tab, search results), app/apple-icon.png and public/icons/*.png.
 * The icon (asked for by the owner on 2026-12-16, from their own sample): a white tile
 * with a black R and a red N. Drawn here for RocNews; it is not, and must not imitate,
 * the Rocduert logo or any other brand's mark.
 *
 * The letters are Noto Serif Display Condensed Black (SIL Open Font License 1.1),
 * turned into outlines so the icon looks the same everywhere and needs no font:
 * cap height 210 on a 512 grid, centred, the N 8 px (0.04 of the cap height) after the R.
 *
 *   node scripts/gen-app-icons.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

const WHITE = '#ffffff';
const INK = '#121212';
const RED = '#c0141b';
const R = 'M150.6 361L55.9 361L55.9 358.1L65.9 358.1Q70.3 358.1 73.4 356.6Q76.5 355.1 78.1 351.4Q79.7 347.8 79.7 341.3L79.7 341.3L79.7 171Q79.7 164.2 78.0 160.6Q76.2 156.9 73.3 155.4Q70.3 153.9 65.9 153.9L65.9 153.9L55.9 153.9L55.9 151L149.7 151Q178.9 151 195.9 157.8Q213.0 164.5 220.5 177.0Q228.0 189.5 228.0 206.6L228.0 206.6Q228.0 223.4 222.7 234.2Q217.4 245.1 208.4 251.4Q199.4 257.8 187.7 261L187.7 261L220.9 322.5Q227.7 335.4 231.8 342.6Q235.9 349.8 238.4 353.1Q240.9 356.3 242.5 357.2Q244.2 358.1 245.3 358.1L245.3 358.1L245.9 358.1L245.9 361L233.0 361Q220.0 361 209.9 359.8Q199.7 358.6 192.4 355.6Q185.0 352.5 179.7 347.0Q174.4 341.6 170.6 333.4L170.6 333.4L138.6 263.1L131.8 263.1L131.8 341.3Q131.8 347.8 133.1 351.4Q134.4 355.1 137.2 356.6Q140.0 358.1 144.4 358.1L144.4 358.1L150.6 358.1L150.6 361ZM131.8 260.1L143.6 260.1Q154.2 260.1 160.5 254.7Q166.8 249.2 169.6 237.5Q172.4 225.7 172.4 206.6L172.4 206.6Q172.4 187.5 169.4 176Q166.5 164.5 160.0 159.2Q153.6 153.9 143.0 153.9L143.0 153.9L131.8 153.9L131.8 260.1Z';
const N = 'M320.8 361L254.3 361L254.3 358.1L269.6 358.1Q274.9 358.1 278.3 356.6Q281.7 355.1 283.3 351Q284.9 346.9 284.9 339.8L284.9 339.8L284.9 171Q284.9 164.2 283.4 160.6Q282.0 156.9 279.2 155.4Q276.4 153.9 272.0 153.9L272.0 153.9L254.3 153.9L254.3 151L332.0 151L420.2 307.5L420.2 171Q420.2 164.5 419.0 160.9Q417.8 157.2 415.1 155.6Q412.3 153.9 407.8 153.9L407.8 153.9L387.3 153.9L387.3 151L456.1 151L456.1 153.9L436.1 153.9Q431.7 153.9 428.9 155.6Q426.1 157.2 424.6 161.3Q423.1 165.4 423.1 172.2L423.1 172.2L423.1 361L398.1 361L287.8 165.7L287.8 339.8Q287.8 346.9 288.9 351Q289.9 355.1 292.7 356.6Q295.5 358.1 300.2 358.1L300.2 358.1L320.8 358.1L320.8 361Z';

/**
 * The artwork on a 512 grid. `scale` shrinks the letters about the centre (maskable icons);
 * `round` gives the tile rounded corners (browser tab only: phones round the corners themselves).
 */
function art({ scale = 1, round = 0 } = {}) {
  const t = scale === 1 ? '' : ` transform="translate(256 256) scale(${scale}) translate(-256 -256)"`;
  return `<rect width="512" height="512"${round ? ` rx="${round}"` : ''} fill="${WHITE}"/>
<g${t}>
<path fill="${INK}" d="${R}"/>
<path fill="${RED}" d="${N}"/>
</g>`;
}

/** Notification badge: RN, white on transparent (Android tints it). */
const badge = `<g fill="#fff" transform="translate(256 256) scale(1.2) translate(-256 -256)"><path d="${R}"/><path d="${N}"/></g>`;

const svg = (body, size = 512) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${body}</svg>`;

const TAB = art({ round: 96 });

const OUT = [
  { file: 'public/icons/icon-192.png', size: 192, body: art() },
  { file: 'public/icons/icon-512.png', size: 512, body: art() },
  // Android crops maskable icons to a circle or squircle: keep the letters well inside the safe zone.
  { file: 'public/icons/maskable-512.png', size: 512, body: art({ scale: 0.8 }) },
  { file: 'public/icons/apple-touch-icon.png', size: 180, body: art() },
  // Search results show the site icon from this one (Google asks for more than 48 px).
  { file: 'app/icon1.png', size: 192, body: art() },
  { file: 'app/apple-icon.png', size: 180, body: art() },
  { file: 'public/icons/badge-96.png', size: 96, body: badge, transparent: true },
];

/** favicon.ico: 16, 32 and 48 px PNGs inside one .ico file. */
function ico(pngs) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const dir = pngs.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size, 0);
    e.writeUInt8(size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([head, ...dir, ...pngs.map((p) => p.png)]);
}

const browser = await chromium.launch();
const shot = async (body, size, transparent, path) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0">${svg(body, size)}</body></html>`);
  const png = await page.locator('svg').screenshot({ path, omitBackground: Boolean(transparent) });
  await page.close();
  return png;
};
try {
  for (const o of OUT) {
    await shot(o.body, o.size, o.transparent, ROOT + o.file);
    console.log('wrote', o.file);
  }
  const pngs = [];
  for (const size of [16, 32, 48]) pngs.push({ size, png: await shot(TAB, size, true) });
  await writeFile(ROOT + 'app/favicon.ico', ico(pngs));
  console.log('wrote app/favicon.ico');
} finally {
  await browser.close();
}
await writeFile(ROOT + 'app/icon.svg', svg(TAB).replace(/ width="512" height="512"/, '') + '\n');
console.log('wrote app/icon.svg');
