import { getSql } from '../db/index.js';

/** Latest videos from official channels (newest first). */
export async function latestVideos({ limit = 12, days = 14 } = {}) {
  const sql = getSql();
  return sql`
    select v.id, v.video_id, v.channel, v.title, v.published_at, v.category, s.slug as story_slug
    from videos v left join stories s on s.id = v.story_id and s.status = 'published'
    where v.status = 'published' and v.published_at > now() - make_interval(days => ${days})
    order by v.published_at desc
    limit ${limit}`;
}

/** Videos matched to one story. */
export async function videosForStory(storyId, limit = 2) {
  const sql = getSql();
  return sql`
    select id, video_id, channel, title, published_at from videos
    where story_id = ${storyId} and status = 'published'
    order by published_at desc limit ${limit}`;
}
