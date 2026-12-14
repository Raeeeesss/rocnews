#!/usr/bin/env node
/**
 * Draws the RocNews app icon and writes every size the site uses:
 *   app/icon.svg (browser tab), app/apple-icon.png and public/icons/*.png.
 * The icon (chosen by the owner on 2026-12-14): a black tile with Roc in white
 * and NEWS in red letters below. Drawn here for RocNews; it is not, and must not
 * imitate, the Rocduert logo or any other brand's mark.
 *
 * The letters are Jost (SIL Open Font License 1.1), Medium for Roc at 168 px and
 * SemiBold for NEWS at 58 px with 20 px letter spacing, turned into outlines so
 * the icon looks the same everywhere and needs no font. Each word is centred on
 * its ink, Roc on baseline 270 and NEWS on baseline 360.
 *
 *   node scripts/gen-app-icons.mjs
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');

const INK = '#121212';
const WHITE = '#ffffff';
const RED = '#c0141b';
const ROC = 'M177.4 213.9L156.1 213.9L193.4 270L217.4 270L177.4 213.9ZM151.6 152.4L131.7 152.4L131.7 270L151.6 270L151.6 152.4ZM143.5 152.4L143.5 169.5L167.2 169.5Q174.1 169.5 179.1 171.9Q184.2 174.2 187.0 178.6Q189.9 183.0 189.9 189.4L189.9 189.4Q189.9 195.6 187.0 200.0Q184.2 204.5 179.1 206.7Q174.1 209.0 167.2 209.0L167.2 209.0L143.5 209.0L143.5 225.5L168.0 225.5Q181.0 225.5 190.4 220.9Q199.8 216.4 205.1 208.2Q210.4 199.9 210.4 188.9L210.4 188.9Q210.4 177.8 205.1 169.6Q199.8 161.5 190.4 156.9Q181.0 152.4 168.0 152.4L168.0 152.4L143.5 152.4ZM221.3 231.4L221.3 231.4Q221.3 243.1 226.8 252.3Q232.2 261.4 241.7 266.6Q251.2 271.7 263.0 271.7L263.0 271.7Q274.9 271.7 284.3 266.6Q293.7 261.4 299.2 252.3Q304.6 243.1 304.6 231.4L304.6 231.4Q304.6 219.4 299.2 210.4Q293.7 201.3 284.3 196.2Q274.9 191.0 263.0 191.0L263.0 191.0Q251.2 191.0 241.7 196.2Q232.2 201.3 226.8 210.4Q221.3 219.4 221.3 231.4ZM240.0 231.4L240.0 231.4Q240.0 224.1 243.0 218.6Q246.0 213.0 251.2 210.0Q256.4 207 263.0 207L263.0 207Q269.5 207 274.7 210.0Q279.9 213.0 283.0 218.6Q286.0 224.1 286.0 231.4L286.0 231.4Q286.0 238.6 283.0 244.0Q279.9 249.5 274.7 252.6Q269.5 255.7 263.0 255.7L263.0 255.7Q256.4 255.7 251.2 252.6Q246.0 249.5 243.0 244.0Q240.0 238.6 240.0 231.4ZM331.0 231.4L331.0 231.4Q331.0 224.1 334.2 218.6Q337.4 213.0 342.9 209.9Q348.3 206.7 355.1 206.7L355.1 206.7Q360.4 206.7 365.5 208.3Q370.5 210.0 374.5 213.0Q378.4 215.9 380.3 219.8L380.3 219.8L380.3 199.6Q376.2 195.7 369.3 193.4Q362.5 191.0 354.2 191.0L354.2 191.0Q342.5 191.0 333.0 196.2Q323.5 201.3 317.9 210.4Q312.4 219.4 312.4 231.4L312.4 231.4Q312.4 243.1 317.9 252.3Q323.5 261.4 333.0 266.6Q342.5 271.7 354.2 271.7L354.2 271.7Q362.5 271.7 369.3 269.3Q376.2 267.0 380.3 262.9L380.3 262.9L380.3 243.0Q378.4 246.6 374.5 249.6Q370.7 252.5 365.7 254.3Q360.8 256.1 355.1 256.1L355.1 256.1Q348.3 256.1 342.9 252.9Q337.4 249.7 334.2 244.1Q331.0 238.6 331.0 231.4Z';
const NEWS = 'M178.8 319.4L170.8 319.4L170.8 344.6L141.9 317.4L141.9 360L149.9 360L149.9 334.8L178.8 362.0L178.8 319.4ZM213.0 353.0L213.0 360L233.4 360L233.4 353.0L213.0 353.0ZM213.0 319.4L213.0 326.4L233.4 326.4L233.4 319.4L213.0 319.4ZM213.0 335.0L213.0 341.9L232.3 341.9L232.3 335.0L213.0 335.0ZM215.6 319.4L207.6 319.4L207.6 360L215.6 360L215.6 319.4ZM307.6 319.4L298.9 344.6L287.4 317.4L276.1 344.6L267.3 319.4L257.6 319.4L274.6 362.3L287.4 335.6L300.2 362.3L317.3 319.4L307.6 319.4ZM345.5 346.4L345.5 346.4L339.6 350.5Q341.0 353.4 343.3 355.8Q345.7 358.3 348.9 359.7Q352.1 361.1 355.9 361.1L355.9 361.1Q358.6 361.1 361.2 360.3Q363.7 359.4 365.7 357.8Q367.8 356.2 368.9 353.9Q370.1 351.6 370.1 348.6L370.1 348.6Q370.1 346.0 369.2 344.0Q368.4 342.0 366.9 340.5Q365.4 339.1 363.6 338.0Q361.8 337.0 359.8 336.3L359.8 336.3Q356.7 335.2 354.7 334.2Q352.7 333.2 351.7 332.1Q350.7 330.9 350.7 329.4L350.7 329.4Q350.7 327.9 351.9 326.8Q353.1 325.7 355.6 325.7L355.6 325.7Q357.4 325.7 358.9 326.4Q360.3 327.1 361.5 328.3Q362.6 329.5 363.4 330.9L363.4 330.9L369.9 327.3Q368.9 325.2 367.0 323.2Q365.1 321.2 362.3 319.9Q359.5 318.6 355.6 318.6L355.6 318.6Q351.8 318.6 348.8 320.0Q345.7 321.3 343.9 323.8Q342.2 326.4 342.2 329.8L342.2 329.8Q342.2 332.7 343.3 334.8Q344.4 336.9 346.1 338.3Q347.7 339.7 349.6 340.6Q351.5 341.5 353.0 342.0L353.0 342.0Q355.7 343.1 357.6 344.0Q359.5 344.9 360.4 346.0Q361.4 347.2 361.4 349.1L361.4 349.1Q361.4 351.3 359.8 352.6Q358.2 353.9 355.7 353.9L355.7 353.9Q353.6 353.9 351.7 352.9Q349.9 352.0 348.4 350.3Q346.8 348.6 345.5 346.4Z';

/** The artwork on a 512 grid; `scale` shrinks the words about the centre (maskable icons). */
function art({ scale = 1 } = {}) {
  const t = scale === 1 ? '' : ` transform="translate(256 256) scale(${scale}) translate(-256 -256)"`;
  return `<rect width="512" height="512" fill="${INK}"/>
<g${t}>
<path fill="${WHITE}" d="${ROC}"/>
<path fill="${RED}" d="${NEWS}"/>
</g>`;
}

/** Notification badge: Roc alone, white on transparent (Android tints it). */
const badge = `<path fill="#fff" transform="translate(256 256) scale(1.8) translate(-256 -212)" d="${ROC}"/>`;

const svg = (body, size = 512) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${body}</svg>`;

const OUT = [
  { file: 'public/icons/icon-192.png', size: 192, body: art() },
  { file: 'public/icons/icon-512.png', size: 512, body: art() },
  // Android crops maskable icons to a circle or squircle: keep the words well inside the safe zone.
  { file: 'public/icons/maskable-512.png', size: 512, body: art({ scale: 0.8 }) },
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
