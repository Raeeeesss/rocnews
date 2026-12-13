import { showPublisherImages } from './env.js';
import { fullSizeImage } from './ingestion/images.js';

/**
 * Which picture a story shows: only a picture of its own news.
 *  - A picture an editor chose for the story (always shown).
 *  - The picture found with the news (the company's own, or the publisher's
 *    from its feed or article page), credited to them. Each picture is on one
 *    story only (lib/ingestion/images.js).
 * A story without one shows no picture: an unrelated stock photo tells the
 * reader nothing about the news (owner, 2026-12-13).
 */

/**
 * @param {{image_url?:string|null, image_credit?:string|null, image_kind?:string|null}} story
 * @returns {{src:string, credit:string}|null}
 */
export function storyImage(story) {
  if (!story?.image_url) return null;
  if (story.image_kind !== 'editor' && !showPublisherImages()) return null;
  return {
    src: fullSizeImage(story.image_url),
    credit: story.image_credit ? `Image: ${story.image_credit}` : 'Image: publisher',
  };
}

export const hasPicture = (story) => Boolean(storyImage(story));

/**
 * The list with a story that has a picture first, for places built around a big
 * picture (front-page lead, section lead). Only the first `within` stories are
 * considered, so the order of importance barely changes; otherwise unchanged.
 */
export function pictureFirst(list, within = 4) {
  if (!list?.length || hasPicture(list[0])) return list || [];
  const i = list.slice(0, within).findIndex(hasPicture);
  if (i <= 0) return list;
  return [list[i], ...list.slice(0, i), ...list.slice(i + 1)];
}
