-- ─────────────────────────────────────────────────────────────────────────────
-- 0006 — Story images.
-- Every story shows a picture. In order of preference:
--   1. feed   — the image the publisher attached to the item in its feed
--   2. page   — the publisher's own share image (og:image) on the article page
--   3. editor — set or replaced by staff in the admin panel
-- Stories with neither show a representative topic photo chosen in the app
-- (public/images/topics), labelled as such; nothing is stored for those.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.raw_items
  add column if not exists image_url text check (image_url is null or char_length(image_url) <= 1000);

alter table public.stories
  add column if not exists image_url text check (image_url is null or char_length(image_url) <= 1000),
  add column if not exists image_credit text check (image_credit is null or char_length(image_credit) <= 120),
  add column if not exists image_kind text check (image_kind is null or image_kind in ('feed', 'page', 'editor')),
  add column if not exists image_tier smallint check (image_tier is null or image_tier between 1 and 4),
  -- When the article pages were last searched for a share image (null = not yet).
  add column if not exists image_checked_at timestamptz;

-- The image job looks for recent published stories still without a picture.
create index if not exists stories_image_pending_idx on public.stories (first_published_at desc)
  where image_url is null and image_checked_at is null and status = 'published';

-- One picture on several different stories is a publisher's generic share
-- banner (its logo or a stock header), not a photo of the news. Such addresses
-- are remembered here and never used again; those stories get a topic photo.
create index if not exists stories_image_url_idx on public.stories (image_url) where image_url is not null;

create table if not exists public.generic_images (
  url text primary key check (char_length(url) <= 1000),
  stories int not null default 0,
  first_seen_at timestamptz not null default now()
);
alter table public.generic_images enable row level security;
revoke all on public.generic_images from anon, authenticated;

-- stories already has a table-level select grant (0003), so the new columns are
-- readable under the same row policy; raw_items stays server-only.
