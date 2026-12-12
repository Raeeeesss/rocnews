#!/usr/bin/env node
/**
 * Downloads the icon each publisher serves on its own website (apple-touch-icon,
 * site icon or favicon) for every active source in db/seed/sources.js, and saves
 * a 160 × 160 PNG copy in public/images/sources/. Writes lib/source-logos.js,
 * which maps publisher name → picture. Run it again when sources change:
 *   node scripts/fetch-source-logos.mjs
 *
 * The icons are the publishers' own, unaltered except for resizing; they are
 * shown only to identify the sources RocNews checks (see the note on the page).
 * Everything is converted to PNG with sharp, so no fetched SVG or HTML is served.
 * When a site does not answer, the icon is taken from Google's favicon service,
 * which serves the same site icon.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { SOURCES } from '../db/seed/sources.js';

const OUT = 'public/images/sources';
const SIZE = 160;
const UA = 'Mozilla/5.0 (compatible; RocNewsBot/0.1; logo fetch)';

// Where to look for each publisher's icon: its main site rather than a blog sub-page.
const HOME = {
  'Amazon Web Services': 'https://aws.amazon.com/',
  Anthropic: 'https://www.anthropic.com/',
  Apple: 'https://www.apple.com/',
  'CISA (US Government)': 'https://www.cisa.gov/',
  Cloudflare: 'https://www.cloudflare.com/',
  GitHub: 'https://github.com/',
  Google: 'https://www.google.com/',
  'Hugging Face': 'https://huggingface.co/',
  Meta: 'https://about.meta.com/',
  Microsoft: 'https://www.microsoft.com/',
  NVIDIA: 'https://www.nvidia.com/',
  Notion: 'https://www.notion.com/',
  OpenAI: 'https://openai.com/',
  Samsung: 'https://www.samsung.com/',
  'Y Combinator': 'https://www.ycombinator.com/',
  'Hacker News (Y Combinator)': 'https://news.ycombinator.com/',
};

const slugify = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function get(url, accept = '*/*') {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

/** Icon links in a page, best first: apple-touch-icon, then sized icons, then SVG, then any icon. */
function iconLinks(html, base) {
  const links = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = (tag.match(/\brel=["']?([^"'>]+)/i) || [])[1]?.toLowerCase() || '';
    const href = (tag.match(/\bhref=["']?([^"' >]+)/i) || [])[1];
    if (!href || !/icon/.test(rel) || /mask-icon/.test(rel)) continue;
    const sizes = (tag.match(/\bsizes=["']?([^"'>]+)/i) || [])[1] || '';
    const size = Math.max(0, ...sizes.split(/\s+/).map((x) => Number(x.split('x')[0]) || 0));
    const svg = /\.svg(\?|$)/i.test(href) || /svg/.test(tag.match(/\btype=["']?([^"'>]+)/i)?.[1] || '');
    let score = size;
    if (rel.includes('apple-touch-icon')) score += 1000;
    if (svg) score += 500;
    try {
      links.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, score });
    } catch {
      /* bad href */
    }
  }
  return links.sort((a, b) => b.score - a.score).map((l) => l.url);
}

/** The largest PNG inside an .ico file (most modern favicons embed one). */
function pngFromIco(buf) {
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return null;
  const n = buf.readUInt16LE(4);
  let best = null;
  for (let i = 0; i < n; i++) {
    const e = 6 + i * 16;
    const w = buf[e] || 256;
    const size = buf.readUInt32LE(e + 8);
    const offset = buf.readUInt32LE(e + 12);
    const data = buf.subarray(offset, offset + size);
    if (data.subarray(0, 4).toString('hex') === '89504e47' && (!best || w > best.w)) best = { w, data };
  }
  return best?.data || null;
}

async function toPng(buf, url) {
  let input = buf;
  if (/\.ico(\?|$)/i.test(url) || (buf[0] === 0 && buf[2] === 1)) input = pngFromIco(buf);
  if (!input) throw new Error('ico without png');
  const img = sharp(input, { density: 300 });
  const meta = await img.metadata();
  if (!meta.width || meta.width < 32) throw new Error(`too small (${meta.width}px)`);
  return img
    .resize(SIZE, SIZE, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer()
    .then((png) => ({ png, width: meta.width }));
}

async function iconFor(publisher, homepage) {
  const site = HOME[publisher] || new URL(homepage).origin + '/';
  const tried = [];
  try {
    const html = await (await get(site, 'text/html')).text();
    tried.push(...iconLinks(html, site));
  } catch (e) {
    console.warn(`  page: ${e.message}`);
  }
  const origin = new URL(site).origin;
  tried.push(`${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`);
  for (const url of tried) {
    try {
      const buf = Buffer.from(await (await get(url, 'image/*')).arrayBuffer());
      const { png, width } = await toPng(buf, url);
      return { png, from: url, width };
    } catch {
      /* next candidate */
    }
  }
  const host = new URL(site).hostname;
  const g = `https://www.google.com/s2/favicons?domain=${host}&sz=128`;
  const buf = Buffer.from(await (await get(g, 'image/*')).arrayBuffer());
  const { png, width } = await toPng(buf, g);
  return { png, from: `${host} (via Google favicon service)`, width };
}

mkdirSync(OUT, { recursive: true });
const publishers = new Map();
for (const s of SOURCES) {
  // A YouTube channel's page would give YouTube's icon: such publishers need a HOME entry.
  if (s.kind === 'youtube' && !HOME[s.publisher]) continue;
  if (s.isActive !== false && !publishers.has(s.publisher)) publishers.set(s.publisher, s.homepageUrl);
}

const map = {};
for (const [publisher, homepage] of publishers) {
  const slug = slugify(publisher);
  try {
    const { png, from, width } = await iconFor(publisher, homepage);
    writeFileSync(`${OUT}/${slug}.png`, png);
    map[publisher] = { src: `/images/sources/${slug}.png`, from };
    console.log(`ok   ${publisher.padEnd(28)} ${String(width).padStart(4)}px  ${from}`);
  } catch (e) {
    console.log(`MISS ${publisher.padEnd(28)} ${e.message}`);
  }
}

const body = `/**
 * Publisher icons (public/images/sources), downloaded from each publisher's own
 * website by scripts/fetch-source-logos.mjs. Shown only to identify the sources
 * RocNews checks; the logos belong to their owners. Do not edit by hand.
 */
export const SOURCE_LOGOS = ${JSON.stringify(map, null, 2)};
`;
writeFileSync('lib/source-logos.js', body);
console.log(`\n${Object.keys(map).length} of ${publishers.size} publishers have an icon.`);
