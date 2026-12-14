import { getSql } from '../db/index.js';
import { shared } from './cache.js';

/** Latest videos from official channels (newest first). */
async function latestVideosNow({ limit = 12, days = 14 } = {}) {
  const sql = getSql();
  return sql`
    select v.id, v.video_id, v.channel, v.title, v.published_at, v.category, s.slug as story_slug
    from videos v left join stories s on s.id = v.story_id and s.status = 'published'
    where v.status = 'published' and v.published_at > now() - make_interval(days => ${days})
    order by v.published_at desc
    limit ${limit}`;
}

/** Videos matched to one story. */
async function videosForStoryNow(storyId, limit = 2) {
  const sql = getSql();
  return sql`
    select id, video_id, channel, title, published_at from videos
    where story_id = ${storyId} and status = 'published'
    order by published_at desc limit ${limit}`;
}

// Shared between readers (./cache.js): the same for everyone, a few seconds old at most.
export const latestVideos = shared(latestVideosNow, 'latestVideos');
export const videosForStory = shared(videosForStoryNow, 'videosForStory');
