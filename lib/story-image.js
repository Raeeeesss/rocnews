import { TOPIC_PHOTOS } from './topic-photos.js';
import { showPublisherImages } from './env.js';

/**
 * Which picture a story shows.
 *  - A picture an editor chose for the story (always shown).
 *  - The publisher's own picture (from its feed or its article page), credited to it,
 *    when SHOW_PUBLISHER_IMAGES=true.
 *  - Otherwise a representative topic photo (freely licensed, from Wikimedia Commons),
 *    the same one for the same story every time.
 */

function hash(seed) {
  let h = 2166136261;
  for (const ch of String(seed || '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export function topicPhoto(category, seed) {
  const list = TOPIC_PHOTOS[category] || TOPIC_PHOTOS.industry;
  return list[hash(seed) % list.length];
}


/**
 * @param {{id?:string, slug?:string, category?:string, image_url?:string|null, image_credit?:string|null, image_kind?:string|null}} story
 * @returns {{src:string, fallback:string, representative:boolean, credit:string, photo:object|null}}
 */
export function storyImage(story) {
  const photo = topicPhoto(story?.category, story?.id || story?.slug);
  if (story?.image_url && (story.image_kind === 'editor' || showPublisherImages())) {
    return {
      src: story.image_url,
      fallback: photo.src,
      representative: false,
      credit: story.image_credit ? `Image: ${story.image_credit}` : 'Image: publisher',
      photo: null,
    };
  }
  return {
    src: photo.src,
    fallback: photo.src,
    representative: true,
    credit: `Representative image · ${photo.author} / Wikimedia Commons, ${photo.license}`,
    photo,
  };
}
