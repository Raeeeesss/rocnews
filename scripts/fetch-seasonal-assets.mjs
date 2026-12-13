#!/usr/bin/env node
/**
 * Downloads the 3D pictures used by the seasonal effects (Santa, snowman,
 * diya, leaves…) from Microsoft's Fluent Emoji (MIT licence) and saves them as
 * small WebP files in public/seasonal/. Run again only to change the set:
 *   node scripts/fetch-seasonal-assets.mjs
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve(process.cwd(), 'public/seasonal');
const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';

// name → [Fluent asset path, output size in px]
const ASSETS = {
  santa: ['Santa claus/Light/3D/santa_claus_3d_light.png', 192],
  tree: ['Christmas tree/3D/christmas_tree_3d.png', 192],
  gift: ['Wrapped gift/3D/wrapped_gift_3d.png', 128],
  deer: ['Deer/3D/deer_3d.png', 160],
  snowman: ['Snowman/3D/snowman_3d.png', 192],
  penguin: ['Penguin/3D/penguin_3d.png', 128],
  skier: ['Skier/3D/skier_3d.png', 128],
  diya: ['Diya lamp/3D/diya_lamp_3d.png', 128],
  crescent: ['Crescent moon/3D/crescent_moon_3d.png', 128],
  star: ['Glowing star/3D/glowing_star_3d.png', 96],
  hibiscus: ['Hibiscus/3D/hibiscus_3d.png', 64],
  blossom: ['Blossom/3D/blossom_3d.png', 64],
  maple: ['Maple leaf/3D/maple_leaf_3d.png', 64],
  umbrella: ['Umbrella with rain drops/3D/umbrella_with_rain_drops_3d.png', 160],
  kite: ['Kite/3D/kite_3d.png', 128],
  mango: ['Mango/3D/mango_3d.png', 96],
  coconut: ['Coconut/3D/coconut_3d.png', 96],
  banana: ['Banana/3D/banana_3d.png', 96],
  cucumber: ['Cucumber/3D/cucumber_3d.png', 96],
  popper: ['Party popper/3D/party_popper_3d.png', 128],
  balloon: ['Balloon/3D/balloon_3d.png', 128],
};

await mkdir(OUT, { recursive: true });
for (const [name, [asset, size]] of Object.entries(ASSETS)) {
  const url = BASE + asset.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status} ${url}`);
  const png = Buffer.from(await res.arrayBuffer());
  const webp = await sharp(png).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 88, alphaQuality: 100 }).toBuffer();
  await writeFile(path.join(OUT, `${name}.webp`), webp);
  console.log(`${name}.webp ${(webp.length / 1024).toFixed(1)} KB`);
}

await writeFile(
  path.join(OUT, 'LICENSE-fluent-emoji.txt'),
  `Pictures in this folder come from Fluent Emoji by Microsoft
https://github.com/microsoft/fluentui-emoji

MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
);
console.log('done');
