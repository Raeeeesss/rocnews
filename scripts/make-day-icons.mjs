#!/usr/bin/env node
/**
 * Makes the notification icons for special days (lib/special-days.js): the
 * RocNews icon with a picture in the corner, saved in public/icons/days/.
 * Pictures are Microsoft's Fluent Emoji (MIT, see public/icons/days/LICENSE-fluent-emoji.txt);
 * the Indian flag is drawn here. Run again only to change the set:
 *   node scripts/make-day-icons.mjs
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';
const PICTURES = {
  christmas: 'Christmas tree/3D/christmas_tree_3d.png',
  newyear: 'Party popper/3D/party_popper_3d.png',
  womens: 'Purple heart/3D/purple_heart_3d.png',
  vishu: 'Blossom/3D/blossom_3d.png',
  earth: 'Globe showing europe-africa/3D/globe_showing_europe-africa_3d.png',
  labour: 'Hammer and wrench/3D/hammer_and_wrench_3d.png',
  eid: 'Crescent moon/3D/crescent_moon_3d.png',
  onam: 'Cherry blossom/3D/cherry_blossom_3d.png',
  programmers: 'Laptop/3D/laptop_3d.png',
  diwali: 'Diya lamp/3D/diya_lamp_3d.png',
};
const spokes = Array.from({ length: 24 }, (_, i) => `<line x1="75" y1="50" x2="75" y2="38" transform="rotate(${i * 15} 75 50)" stroke="#000080" stroke-width="0.8"/>`).join('');
const FLAG = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 100" width="150" height="100">
  <rect width="150" height="33.4" fill="#FF9933"/><rect y="33.3" width="150" height="33.4" fill="#fff"/><rect y="66.6" width="150" height="33.4" fill="#138808"/>
  <circle cx="75" cy="50" r="12.5" fill="none" stroke="#000080" stroke-width="2"/>${spokes}<circle cx="75" cy="50" r="2.4" fill="#000080"/>
  <rect x="0.5" y="0.5" width="149" height="99" fill="none" stroke="#c9c9c9"/></svg>`);

const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const logo = await sharp('public/icons/icon-512.png').resize(150, 150).png().toBuffer();
await mkdir('public/icons/days', { recursive: true });

async function make(id, picture) {
  const corner = await sharp(picture).resize(92, 92, { fit: 'contain', background: clear }).png().toBuffer();
  await sharp({ create: { width: 192, height: 192, channels: 4, background: '#ffffff' } })
    .composite([{ input: logo, left: 8, top: 0 }, { input: corner, left: 96, top: 96 }])
    .png({ palette: true })
    .toFile(`public/icons/days/${id}.png`);
  console.log(id);
}

for (const [id, asset] of Object.entries(PICTURES)) {
  const res = await fetch(BASE + asset.split('/').map(encodeURIComponent).join('/'));
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  await make(id, Buffer.from(await res.arrayBuffer()));
}
await make('republic', FLAG);
await make('independence', FLAG);
