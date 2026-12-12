-- ─────────────────────────────────────────────────────────────────────────────
-- 0007 — Full story explainers and videos.
--
-- explainer: RocNews's own A-to-Z write-up of a story (key points, what it is,
--   how to get it, price and availability, background, timeline, FAQ…),
--   written by the AI from the reports RocNews matched. Original text only:
--   the reports themselves are never stored or shown in full.
-- videos: videos from companies' official YouTube channels, shown on the
--   front page and next to the story they belong to (embedded player).
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.stories
  add column if not exists explainer jsonb,
  add column if not exists explainer_at timestamptz,
  -- Set when a reader opens a story without an explainer, so it is written once.
  add column if not exists explainer_requested_at timestamptz;

alter table public.sources drop constraint if exists sources_kind_check;
alter table public.sources add constraint sources_kind_check
  check (kind in ('rss', 'atom', 'sitemap', 'youtube', 'api_hn', 'api_arxiv', 'api_hf_papers', 'api_hf_models', 'api_github', 'manual'));

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  -- The YouTube video id (11 characters).
  video_id text not null unique check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  source_id uuid references public.sources(id) on delete set null,
  channel text not null,
  title text not null check (char_length(title) <= 300),
  description text check (description is null or char_length(description) <= 600),
  published_at timestamptz not null,
  category text references public.categories(slug),
  -- The story this video belongs to, when RocNews matched one.
  story_id uuid references public.stories(id) on delete set null,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);
create index if not exists videos_published_idx on public.videos (published_at desc) where status = 'published';
create index if not exists videos_story_idx on public.videos (story_id) where story_id is not null;

-- Read through the server only (like subscriptions): no client access.
alter table public.videos enable row level security;
