import { decodeEntities } from '../text.js';

/**
 * Story pictures. Publishers attach an image to most feed items and set a
 * share image (og:image) on every article page; RocNews shows that picture,
 * credited to the publisher, and links to the original article.
 */

const MAX_URL = 1000;
// Things that are not a news picture: tracking pixels, logos, icons, avatars, blank placeholders.
const NOT_A_PICTURE = /(?:^|[\/_.-])(logo|logos|favicon|icon|icons|sprite|avatar|gravatar|placeholder|default[-_]?(?:image|img|thumb|og|share)?|blank|spacer|pixel|tracking|1x1|transparent)(?:[\/_.-]|$)|feedburner|doubleclick|\/ads?\/|\.svg(?:$|\?)|\.ico(?:$|\?)|share-default|fallback-image/i;

/**
 * A usable absolute https image URL, or null. Relative URLs resolve against
 * the article; plain http is upgraded (RocNews is served over https).
 */
export function cleanImageUrl(value, baseUrl) {
  if (!value || typeof value !== 'string') return null;
  const raw = decodeEntities(value.trim());
  if (!raw || raw.startsWith('data:') || raw.length > MAX_URL) return null;
  let u;
  try {
    u = new URL(raw, baseUrl || undefined);
  } catch {
    return null;
  }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:' || !u.hostname.includes('.')) return null;
  if (u.username || u.password) return null;
  const s = u.toString();
  if (s.length > MAX_URL) return null;
  if (NOT_A_PICTURE.test(u.pathname) || NOT_A_PICTURE.test(u.hostname)) return null;
  // Explicit tiny sizes in the query (?w=50, ?width=64, ?resize=60,60) are thumbnails or pixels.
  const w = Number(u.searchParams.get('w') || u.searchParams.get('width') || 0);
  if (w && w < 200) return null;
  return s;
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? m[1] ?? m[2] ?? m[3] : null;
}

/** The first real picture in a piece of feed HTML (description / content:encoded). */
export function firstImageInHtml(html, baseUrl) {
  const s = String(html || '');
  if (!s.includes('<img')) return null;
  for (const tag of s.match(/<img\b[^>]*>/gi) || []) {
    const width = Number(attr(tag, 'width') || 0);
    const height = Number(attr(tag, 'height') || 0);
    if ((width && width < 200) || (height && height < 100)) continue;
    const srcset = attr(tag, 'srcset');
    const fromSet = srcset ? srcset.split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean).pop() : null;
    const url = cleanImageUrl(attr(tag, 'src') || attr(tag, 'data-src') || fromSet, baseUrl);
    if (url) return url;
  }
  return null;
}

function metaTags(html) {
  return String(html || '').match(/<meta\b[^>]*>/gi) || [];
}

/**
 * The publisher's share image from an article page: og:image, then
 * twitter:image, then <link rel="image_src">, then JSON-LD "image".
 */
export function extractPageImage(html, pageUrl) {
  const h = String(html || '');
  const tags = metaTags(h);
  const find = (names) => {
    for (const tag of tags) {
      const key = (attr(tag, 'property') || attr(tag, 'name') || '').toLowerCase();
      if (names.includes(key)) {
        const url = cleanImageUrl(attr(tag, 'content'), pageUrl);
        if (url) return url;
      }
    }
    return null;
  };
  const og = find(['og:image:secure_url', 'og:image', 'og:image:url']);
  if (og) return og;
  const tw = find(['twitter:image', 'twitter:image:src']);
  if (tw) return tw;
  const link = (h.match(/<link\b[^>]*rel=["']image_src["'][^>]*>/i) || [])[0];
  if (link) {
    const url = cleanImageUrl(attr(link, 'href'), pageUrl);
    if (url) return url;
  }
  const ld = h.match(/"image"\s*:\s*(?:\[\s*)?(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/);
  return ld ? cleanImageUrl(ld[1].replace(/\\\//g, '/'), pageUrl) : null;
}

/**
 * A picture already used by two other stories is a publisher's generic share
 * banner (logo, stock header), not a photo of the news. The first time that is
 * seen, the address is remembered in generic_images and taken off the stories
 * that had it, so they fall back to a topic photo.
 * @param {import('postgres').Sql} sql
 * @param {string|null} url
 * @param {string|null} [exceptStoryId] the story being updated (not counted)
 */
export async function isGenericImage(sql, url, exceptStoryId = null) {
  if (!url) return false;
  const [known] = await sql`select 1 from generic_images where url = ${url}`;
  if (known) return true;
  const [{ n }] = await sql`
    select count(*)::int as n from stories
    where image_url = ${url} and image_kind in ('feed', 'page')
      and (${exceptStoryId}::uuid is null or id <> ${exceptStoryId}::uuid)`;
  if (n < 2) return false;
  await markGenericImage(sql, url, n + 1);
  return true;
}

async function markGenericImage(sql, url, stories) {
  await sql`
    insert into generic_images (url, stories) values (${url}, ${stories})
    on conflict (url) do update set stories = greatest(generic_images.stories, excluded.stories)`;
  await sql`
    update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null
    where image_url = ${url} and image_kind in ('feed', 'page')`;
}

/** Find pictures already on three or more stories and retire them (see isGenericImage). */
export async function sweepGenericImages(sql) {
  const dups = await sql`
    select image_url as url, count(*)::int as n from stories
    where image_url is not null and image_kind in ('feed', 'page')
    group by image_url having count(*) >= 3`;
  for (const d of dups) await markGenericImage(sql, d.url, d.n);
  return dups.length;
}
