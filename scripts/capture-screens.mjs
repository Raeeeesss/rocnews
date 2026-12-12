#!/usr/bin/env node
/**
 * Photographs real RocNews pages for the visitor front page (the product tour
 * and the hero picture) and saves them in public/images/screens/, with
 * lib/product-screens.js recording the date they were taken.
 *
 *   SCREENS_BASE=http://localhost:3400 SCREENS_EMAIL=… SCREENS_PASSWORD=… node scripts/capture-screens.mjs
 *
 * Run it against a server started with SHOW_PUBLISHER_IMAGES unset, so story
 * pictures are the freely licensed topic photos, not publishers' photos, and
 * sign in with a reader account (no staff menus in the pictures).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import sharp from 'sharp';

const base = process.env.SCREENS_BASE || 'http://localhost:3400';
const email = process.env.SCREENS_EMAIL;
const password = process.env.SCREENS_PASSWORD;
if (!email || !password) {
  console.error('Set SCREENS_EMAIL and SCREENS_PASSWORD for a reader account.');
  process.exit(1);
}
const OUT = 'public/images/screens';
mkdirSync(OUT, { recursive: true });

const DESKTOP = [
  ['front', '/'],
  ['latest', '/latest'],
  ['story', 'lead'],
  ['act-now', '/opportunities'],
  ['brief', '/brief'],
  ['company', '/topics/openai'],
  ['alerts', '/preferences'],
  ['tools', '/tools'],
  ['search', '/search?q=WhatsApp'],
];
const PHONE = [
  ['front', '/'],
  ['story', 'lead'],
  ['act-now', '/opportunities'],
];

const browser = await chromium.launch();
const shots = {};

let session = null; // cookies from the first sign-in, reused (sign-in attempts are rate-limited)
async function signedIn(ctxOptions) {
  // Notifications allowed, as for a reader who turned alerts on.
  const ctx = await browser.newContext({ ...ctxOptions, reducedMotion: 'reduce', permissions: ['notifications'], storageState: session || undefined });
  const page = await ctx.newPage();
  if (!session) {
    await page.goto(`${base}/signin`);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/signin'), { timeout: 30000 }).catch(async (e) => {
      console.error((await page.locator('main').innerText()).slice(0, 400));
      throw e;
    });
    session = await ctx.storageState();
  }
  return { ctx, page };
}

async function open(page, target) {
  if (target === 'lead') {
    await page.goto(`${base}/`, { waitUntil: 'networkidle' });
    const href = await page.locator('main a[href^="/story/"]').first().getAttribute('href');
    await page.goto(base + href, { waitUntil: 'networkidle' });
  } else {
    const res = await page.goto(base + target, { waitUntil: 'networkidle' });
    if (target === '/topics/openai' && res?.status() === 404) await page.goto(`${base}/topics`, { waitUntil: 'networkidle' });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
}

async function save(name, png, width) {
  const file = `${OUT}/${name}.webp`;
  const info = await sharp(png).resize({ width }).webp({ quality: 80 }).toFile(file);
  shots[name] = { src: `/images/screens/${name}.webp`, w: info.width, h: info.height };
  console.log(`ok ${name} ${info.width}×${info.height} ${(info.size / 1024).toFixed(0)} KB`);
}

{
  const { ctx, page } = await signedIn({ viewport: { width: 1280, height: 840 }, deviceScaleFactor: 2 });
  for (const [name, target] of DESKTOP) {
    await open(page, target);
    await save(name, await page.screenshot(), 1600);
  }
  await ctx.close();
}
{
  const { ctx, page } = await signedIn({ ...devices['Pixel 7'] });
  for (const [name, target] of PHONE) {
    await open(page, target);
    await save(`${name}-phone`, await page.screenshot(), 600);
  }
  await ctx.close();
}
await browser.close();

const captured = new Date().toISOString().slice(0, 10);
writeFileSync(
  'lib/product-screens.js',
  `/**
 * Real RocNews screens for the visitor front page, taken by
 * scripts/capture-screens.mjs. Headlines in them are from the day they were
 * taken, which the page says. Do not edit by hand.
 */
export const SCREENS_CAPTURED = '${captured}';
export const SCREENS = ${JSON.stringify(shots, null, 2)};
`,
);
console.log(`\n${Object.keys(shots).length} screens, captured ${captured}`);
