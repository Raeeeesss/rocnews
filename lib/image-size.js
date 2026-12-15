/**
 * Story pictures come full size from publishers (often 1–3 MB, 2000px wide) but
 * are shown at 100–700 px. Phones then download and decode far more than they
 * show, which makes pages slow and scrolling jerky. wsrv.nl, a free open-source
 * image service on Cloudflare's network, sends each picture at the width it is
 * shown, as WebP. `default=1` makes it send the original picture whenever it
 * cannot make a smaller one; StoryImage also falls back to the original.
 * Set NEXT_PUBLIC_IMAGE_RESIZE=off to show the originals.
 */
export const IMAGE_WIDTHS = [240, 360, 540, 720, 960, 1280];

const ON = process.env.NEXT_PUBLIC_IMAGE_RESIZE !== 'off';

export function resizedImage(src, width) {
  if (!ON || typeof src !== 'string' || !/^https?:\/\//i.test(src)) return src;
  return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&we&output=webp&q=76&default=1`;
}

/** srcSet for a picture, or undefined when resizing does not apply. */
export function resizedSrcSet(src, widths = IMAGE_WIDTHS) {
  if (resizedImage(src, widths[0]) === src) return undefined;
  return widths.map((w) => `${resizedImage(src, w)} ${w}w`).join(', ');
}
