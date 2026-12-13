import { decodeEntities } from '../text.js';

/**
 * Story pictures. Publishers attach an image to most feed items and set a
 * share image (og:image) on every article page; RocNews shows that picture,
 * credited to the publisher, and links to the original article.
 */

const MAX_URL = 1000;
// Things that are not a news picture: tracking pixels, logos, icons, avatars, blank placeholders.
const NOT_A_PICTURE = /(?:^|[\/_.-])(logo|logos|favicon|icon|icons|sprite|avatar|gravatar|placeholder|default[-_]?(?:image|img|thumb|og|share)?|blank|spacer|pixel|tracking|1x1|transparent)(?:[\/_.-]|$)|feedburner|doubleclick|\/ads?\/|\.svg(?:$|\?)|\.ico(?:$|\?)|share-default|fallback-image/i;

// Picture servers that put the width in the address: ask for the large version.
const BBC_SIZE = /^(https:\/\/ichef\.bbci\.co\.uk\/(?:ace\/)?(?:standard|news|ws))\/\d{2,4}\//i;

/** The large version of a picture whose feed gives a small one (BBC sends 240 px). */
export function fullSizeImage(url) {
  if (!url) return url;
  return String(url).replace(BBC_SIZE, '$1/976/');
}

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
  return fullSizeImage(s);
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
 * The publisher's share pictures on an article page, best first: og:image,
 * twitter:image, <link rel="image_src">, then JSON-LD "image".
 */
export function sharePageImages(html, pageUrl) {
  const h = String(html || '');
  const out = [];
  const add = (value) => {
    const url = cleanImageUrl(value, pageUrl);
    if (url && !out.includes(url)) out.push(url);
  };
  const tags = metaTags(h);
  const pick = (names) => {
    for (const tag of tags) {
      const key = (attr(tag, 'property') || attr(tag, 'name') || '').toLowerCase();
      if (names.includes(key)) add(attr(tag, 'content'));
    }
  };
  pick(['og:image:secure_url', 'og:image', 'og:image:url']);
  pick(['twitter:image', 'twitter:image:src']);
  const link = (h.match(/<link\b[^>]*rel=["']image_src["'][^>]*>/i) || [])[0];
  if (link) add(attr(link, 'href'));
  for (const m of h.matchAll(/"image"\s*:\s*(?:\[\s*)?(?:\{[^}]*?"url"\s*:\s*)?"([^"]+)"/g)) {
    add(m[1].replace(/\\\//g, '/'));
    if (out.length >= 6) break;
  }
  return out;
}

/** The publisher's main share picture on an article page (see sharePageImages), or null. */
export function extractPageImage(html, pageUrl) {
  return sharePageImages(html, pageUrl)[0] || null;
}

// Pictures inside an article that show the writer, the site or other stories, not this news.
const NOT_THE_NEWS = /author|avatar|headshot|byline|profile|logo|badge|icon|emoji|sponsor|advert|banner|newsletter|related|promo|thumb/i;

/** The part of a page that holds the story itself: <article>, else <main>, else the body. */
function storyBody(html) {
  const h = String(html || '');
  const article = h.search(/<article\b/i);
  if (article >= 0) return h.slice(article);
  const main = h.search(/<main\b/i);
  return main >= 0 ? h.slice(main) : h;
}

/**
 * The first large photos inside the story on an article page: only captioned
 * photos (<figure> with a <figcaption>), as news photos are set, so writers'
 * photos, logos and pictures of other stories are left out. At most `max`.
 */
export function articleImages(html, pageUrl, max = 3) {
  const out = [];
  const figures = storyBody(html).match(/<figure\b[\s\S]*?<\/figure>/gi) || [];
  const tags = figures.filter((f) => /<figcaption\b/i.test(f)).map((f) => (f.match(/<img\b[^>]*>/i) || [])[0]).filter(Boolean);
  for (const tag of tags) {
    const width = Number(attr(tag, 'width') || 0);
    const height = Number(attr(tag, 'height') || 0);
    if ((width && width < 400) || (height && height < 200)) continue;
    const hint = `${attr(tag, 'class') || ''} ${attr(tag, 'alt') || ''} ${attr(tag, 'id') || ''}`;
    if (NOT_THE_NEWS.test(hint)) continue;
    const srcset = attr(tag, 'srcset') || attr(tag, 'data-srcset');
    const fromSet = srcset ? srcset.split(',').map((p) => p.trim().split(/\s+/)[0]).filter(Boolean).pop() : null;
    const url = cleanImageUrl(attr(tag, 'data-src') || attr(tag, 'src') || fromSet, pageUrl);
    if (!url || NOT_THE_NEWS.test(new URL(url).pathname) || out.includes(url)) continue;
    out.push(url);
    if (out.length >= max) break;
  }
  return out;
}

// Sites that sit behind links to many companies; a link there is not the company's own announcement.
const NOT_OFFICIAL = /(^|\.)(youtube\.com|youtu\.be|x\.com|twitter\.com|linkedin\.com|facebook\.com|instagram\.com|threads\.net|medium\.com|substack\.com|reddit\.com|wikipedia\.org)$/i;
// Pages of a company site that are not an announcement.
const NOT_AN_ANNOUNCEMENT = /^\/?(?:$|#|\?|(?:careers|jobs|pricing|login|signin|sign-in|signup|sign-up|legal|privacy|terms|contact|about|company|press-kit|brand|cookies?)(?:\/|$))/i;

/** A site's address without "www." (the part used to compare company sites). */
export function siteHost(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * Links in an article to the company's own announcement (for example a report on
 * Claude linking to anthropic.com/news/…). `hosts` are the companies' own sites.
 * At most `max`, first-mentioned first.
 */
export function officialLinks(html, pageUrl, hosts, max = 2) {
  const wanted = (hosts || []).filter((h) => h && !NOT_OFFICIAL.test(h));
  if (!wanted.length) return [];
  const own = siteHost(pageUrl);
  const out = [];
  for (const tag of storyBody(html).match(/<a\b[^>]*>/gi) || []) {
    let u;
    try {
      u = new URL(decodeEntities(attr(tag, 'href') || ''), pageUrl);
    } catch {
      continue;
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === own || !wanted.some((w) => host === w || host.endsWith(`.${w}`))) continue;
    if (NOT_AN_ANNOUNCEMENT.test(u.pathname) || /\.(?:pdf|zip|png|jpe?g|gif|webp|svg|mp4|mp3|csv|json|xml)$/i.test(u.pathname)) continue;
    u.protocol = 'https:';
    u.hash = '';
    const s = u.toString();
    if (!out.includes(s)) out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * One picture, one story. Two addresses are the same picture when only the
 * size differs: query string (?w=800) or a "-1024x576" size in the file name.
 */
export function imageKey(url) {
  try {
    const u = new URL(fullSizeImage(url));
    const path = u.pathname.replace(/-\d{2,4}x\d{2,4}(?=\.[a-z0-9]{3,4}$)/i, '');
    const hasFile = /\.[a-z0-9]{3,4}$/i.test(path);
    return `${u.hostname.toLowerCase()}${path}${hasFile ? '' : u.search}`;
  } catch {
    return String(url || '');
  }
}

/** A LIKE pattern that finds every stored size of the same picture (checked again with imageKey). */
function likeSameImage(url) {
  const stem = String(url).split('?')[0].replace(/(?:-\d{2,4}x\d{2,4})?\.[a-z0-9]{3,4}$/i, '');
  return `${stem.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/** Stories (other than `exceptStoryId`) that show this picture at any size. */
async function storiesUsing(sql, url, exceptStoryId = null) {
  const key = imageKey(url);
  const rows = await sql`
    select id, image_url, image_kind, image_credit from stories
    where image_url like ${likeSameImage(url)} escape '\\'
      and (${exceptStoryId}::uuid is null or id <> ${exceptStoryId}::uuid)`;
  return rows.filter((r) => imageKey(r.image_url) === key);
}

/**
 * Remember a picture so no story gets it again, and take it off the stories
 * that show it (except an editor's choice); those look for another picture.
 */
export async function retireImage(sql, url, { fromStories = true } = {}) {
  if (!url) return;
  await sql`
    insert into generic_images (url, stories) values (${imageKey(url)}, 1)
    on conflict (url) do update set stories = generic_images.stories + 1`;
  if (!fromStories) return;
  const ids = (await storiesUsing(sql, url)).filter((r) => r.image_kind !== 'editor').map((r) => r.id);
  if (ids.length) {
    await sql`
      update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null, image_checked_at = null
      where id in ${sql(ids)}`;
  }
}

/**
 * Whether a picture may go on a story. Every picture appears on one story only:
 *  - never a retired picture (a publisher's stock banner, or one a story used before);
 *  - never one another story already shows, at any size.
 * When the other story got it from the same publisher, it is that publisher's
 * stock picture rather than a photo of either story: it is taken off both and retired.
 * @param {import('postgres').Sql} sql
 * @param {string|null} url
 * @param {{storyId?: string|null, publisher?: string|null}} [opts] the story it is for, and who supplied it
 */
export async function imageAvailable(sql, url, { storyId = null, publisher = null } = {}) {
  if (!url) return false;
  const [retired] = await sql`select 1 from generic_images where url = ${url} or url = ${imageKey(url)} limit 1`;
  if (retired) return false;
  const users = await storiesUsing(sql, url, storyId);
  if (!users.length) return true;
  if (publisher && users.some((u) => u.image_kind !== 'editor' && sameName(u.image_credit, publisher))) await retireImage(sql, url);
  return false;
}

/**
 * Pictures that ended up on more than one story (from before this rule, or two
 * jobs at once): the earliest story keeps it (an editor's choice always stays);
 * the others look for a picture of their own. The same picture from the same
 * publisher on two stories is a stock picture: retired from all of them.
 * @returns {Promise<number>} how many shared pictures were sorted out
 */
export async function sweepSharedImages(sql) {
  const rows = await sql`
    select id, image_url, image_kind, image_credit from stories
    where image_url is not null
    order by (image_kind = 'editor') desc, first_published_at asc, id asc`;
  const groups = new Map();
  for (const r of rows) {
    const key = imageKey(r.image_url);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  let fixed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    fixed++;
    const auto = list.filter((r) => r.image_kind !== 'editor');
    const credits = auto.map((r) => String(r.image_credit || '').toLowerCase());
    if (new Set(credits).size < credits.length) {
      await retireImage(sql, list[0].image_url);
      continue;
    }
    const drop = list.slice(1).filter((r) => r.image_kind !== 'editor').map((r) => r.id);
    if (drop.length) {
      await sql`
        update stories set image_url = null, image_credit = null, image_kind = null, image_tier = null, image_checked_at = null
        where id in ${sql(drop)}`;
    }
  }
  return fixed;
}
