-- ─────────────────────────────────────────────────────────────────────────────
-- RocNews core schema (Postgres 15+; Supabase-compatible)
-- ─────────────────────────────────────────────────────────────────────────────

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- updated_at maintenance
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ── Taxonomy ────────────────────────────────────────────────────────────────
create table public.categories (
  slug text primary key,
  name text not null,
  parent_slug text references public.categories(slug),
  description text,
  sort_order int not null default 100
);

-- ── Identity & preferences ─────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text check (char_length(display_name) <= 80),
  role text not null default 'reader' check (role in ('reader', 'editor', 'admin')),
  country text default 'IN' check (char_length(country) <= 2),
  region text check (char_length(region) <= 80),
  language text not null default 'en' check (char_length(language) <= 8),
  career text check (char_length(career) <= 80),
  industry text check (char_length(industry) <= 80),
  startup_stage text check (startup_stage in ('idea', 'pre-seed', 'seed', 'series-a', 'growth', 'not-applicable')),
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create table public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preset text check (preset in ('developer', 'founder', 'rocduert', 'sports')),
  interests text[] not null default '{}',
  regions text[] not null default '{}',
  sports jsonb not null default '{}'::jsonb,
  opportunity_types text[] not null default '{}',
  india_eligible_only boolean not null default false,
  notification_frequency text not null default 'daily' check (notification_frequency in ('realtime', 'daily', 'weekly', 'off')),
  notify jsonb not null default '{"breaking":true,"opportunity_open":true,"deadline":true,"reopened":true,"status_change":true,"product_launch":false,"followed_entity":true,"sports":false,"policy":true}'::jsonb,
  email_digest boolean not null default false,
  deadline_reminder_days int[] not null default '{7,1}',
  updated_at timestamptz not null default now()
);
create trigger user_preferences_updated before update on public.user_preferences for each row execute function public.set_updated_at();

-- New auth user → profile + preferences (works on Supabase and standalone)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Sources & ingestion ────────────────────────────────────────────────────
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  publisher text not null,
  kind text not null check (kind in ('rss', 'atom', 'api_hn', 'api_arxiv', 'api_hf_papers', 'api_hf_models', 'api_github', 'api_football_data', 'api_cricketdata', 'manual')),
  feed_url text,
  homepage_url text,
  tier smallint not null check (tier between 1 and 4),
  default_category text not null references public.categories(slug),
  region text not null default 'global' check (region in ('global', 'india', 'kerala')),
  country text,
  language text not null default 'en',
  is_active boolean not null default true,
  fetch_interval_minutes int not null default 30 check (fetch_interval_minutes >= 5),
  attribution text,
  notes text,
  etag text,
  last_modified text,
  last_fetched_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  consecutive_failures int not null default 0,
  next_fetch_at timestamptz not null default now(),
  items_last_run int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sources_due_idx on public.sources (next_fetch_at) where is_active;
create trigger sources_updated before update on public.sources for each row execute function public.set_updated_at();

create table public.source_health_checks (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.sources(id) on delete cascade,
  checked_at timestamptz not null default now(),
  ok boolean not null,
  http_status int,
  duration_ms int,
  items_found int,
  items_new int,
  error text
);
create index source_health_checks_source_idx on public.source_health_checks (source_id, checked_at desc);

create table public.job_runs (
  id bigint generated always as identity primary key,
  job text not null,
  status text not null check (status in ('running', 'succeeded', 'failed', 'skipped')),
  trigger text not null default 'manual',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  error text
);
create index job_runs_job_idx on public.job_runs (job, started_at desc);

create table public.job_locks (
  job text primary key,
  locked_until timestamptz not null,
  owner text not null
);

-- ── Entities (companies, organisations, topics, teams, people…) ─────────────
create table public.entities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kind text not null check (kind in ('company', 'organisation', 'person', 'product', 'place', 'topic', 'team', 'competition')),
  description text,
  homepage_url text,
  aliases text[] not null default '{}',
  match_terms text[] not null default '{}',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entities_kind_idx on public.entities (kind);
create index entities_name_trgm on public.entities using gin (name extensions.gin_trgm_ops);
create trigger entities_updated before update on public.entities for each row execute function public.set_updated_at();

-- ── Stories ───────────────────────────────────────────────────────────────
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  headline text not null,
  title_norm text not null,
  dek text,
  excerpt text,
  excerpt_publisher text,
  what_happened text,
  why_it_matters text,
  who_affected text,
  whats_next text,
  limitations text,
  summary_method text not null default 'extractive' check (summary_method in ('extractive', 'ai', 'editor')),
  ai_model text,
  category text not null references public.categories(slug),
  regions text[] not null default '{global}',
  event_date date,
  first_published_at timestamptz not null,
  last_source_at timestamptz not null,
  last_verified_at timestamptz,
  verification_status text not null default 'single_source'
    check (verification_status in ('unverified', 'single_source', 'corroborated', 'primary_confirmed', 'disputed', 'corrected')),
  confidence text not null default 'medium' check (confidence in ('low', 'medium', 'high')),
  maturity text check (maturity in ('announced', 'private_preview', 'public_preview', 'beta', 'experimental', 'available', 'production', 'rumoured', 'unknown')),
  source_count int not null default 1,
  publisher_count int not null default 1,
  best_tier smallint not null default 2 check (best_tier between 1 and 4),
  importance numeric(7, 3) not null default 0,
  score_breakdown jsonb not null default '{}'::jsonb,
  signals text[] not null default '{}',
  is_breaking boolean not null default false,
  is_sponsored boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'hidden', 'retracted', 'merged')),
  merged_into uuid references public.stories(id),
  correction_note text,
  corrected_at timestamptz,
  needs_enrichment boolean not null default true,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(headline, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(dek, '') || ' ' || coalesce(why_it_matters, '') || ' ' || coalesce(what_happened, '')), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stories_published_idx on public.stories (first_published_at desc) where status = 'published';
create index stories_category_idx on public.stories (category, last_source_at desc) where status = 'published';
create index stories_importance_idx on public.stories (importance desc) where status = 'published';
create index stories_regions_idx on public.stories using gin (regions);
create index stories_search_idx on public.stories using gin (search_tsv);
create index stories_title_trgm on public.stories using gin (title_norm extensions.gin_trgm_ops);
create index stories_status_idx on public.stories (status, created_at desc);
create index stories_enrich_idx on public.stories (importance desc) where needs_enrichment and status = 'published';
create trigger stories_updated before update on public.stories for each row execute function public.set_updated_at();

create table public.raw_items (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.sources(id) on delete cascade,
  guid text not null,
  url text not null,
  url_hash text not null unique,
  title text not null,
  snippet text check (char_length(snippet) <= 800),
  author text,
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  story_id uuid references public.stories(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'clustered', 'discarded')),
  discard_reason text,
  meta jsonb not null default '{}'::jsonb,
  unique (source_id, guid)
);
create index raw_items_story_idx on public.raw_items (story_id);
create index raw_items_new_idx on public.raw_items (fetched_at) where status = 'new';
create index raw_items_fetched_idx on public.raw_items (fetched_at);

create table public.story_sources (
  story_id uuid not null references public.stories(id) on delete cascade,
  raw_item_id bigint not null references public.raw_items(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete cascade,
  url text not null,
  title text not null,
  publisher text not null,
  published_at timestamptz,
  tier smallint not null,
  is_primary boolean not null default false,
  role text not null default 'supporting' check (role in ('primary', 'supporting', 'discovery')),
  added_at timestamptz not null default now(),
  primary key (story_id, raw_item_id)
);
create index story_sources_source_idx on public.story_sources (source_id);

create table public.story_entities (
  story_id uuid not null references public.stories(id) on delete cascade,
  entity_id uuid not null references public.entities(id) on delete cascade,
  salience smallint not null default 1,
  primary key (story_id, entity_id)
);
create index story_entities_entity_idx on public.story_entities (entity_id);

create table public.story_versions (
  id bigint generated always as identity primary key,
  story_id uuid not null references public.stories(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  change_note text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (story_id, version)
);

-- ── Opportunities ─────────────────────────────────────────────────────────
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  organisation text not null,
  official_url text not null check (official_url ~ '^https?://'),
  application_url text check (application_url is null or application_url ~ '^https?://'),
  type text not null check (type in ('accelerator', 'incubator', 'grant', 'government_funding', 'fellowship', 'competition', 'hackathon', 'cloud_credits', 'ai_credits', 'saas_credits', 'discount', 'university', 'research_grant', 'corporate_program', 'scholarship', 'internship', 'other')),
  summary text,
  benefits text,
  benefit_value_usd numeric(14, 2),
  benefit_value_text text,
  duration_text text,
  announced_on date,
  opens_at timestamptz,
  is_rolling boolean not null default false,
  manual_status text not null default 'UNKNOWN' check (manual_status in ('OPEN', 'UPCOMING', 'LIMITED', 'PAUSED', 'FULL', 'CLOSED', 'UNKNOWN')),
  status_note text,
  last_effective_status text,
  geographic_eligibility text,
  countries text[] not null default '{}',
  india_eligible text not null default 'unknown' check (india_eligible in ('yes', 'no', 'partial', 'unknown')),
  kerala_specific boolean not null default false,
  company_age_max_years int,
  funding_requirements text,
  revenue_requirements text,
  team_requirements text,
  industry_restrictions text,
  required_documents text,
  terms_restrictions text,
  how_to_apply text,
  last_verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  confidence text not null default 'low' check (confidence in ('low', 'medium', 'high')),
  verification_notes text,
  page_hash text,
  page_checked_at timestamptz,
  page_changed_at timestamptz,
  page_check_error text,
  needs_review boolean not null default false,
  review_reason text,
  editorial_status text not null default 'draft' check (editorial_status in ('draft', 'published', 'archived')),
  tags text[] not null default '{}',
  is_sponsored boolean not null default false,
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(name, '') || ' ' || coalesce(organisation, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(benefits, '') || ' ' || coalesce(geographic_eligibility, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index opportunities_editorial_idx on public.opportunities (editorial_status, updated_at desc);
create index opportunities_search_idx on public.opportunities using gin (search_tsv);
create index opportunities_review_idx on public.opportunities (needs_review) where needs_review;
create trigger opportunities_updated before update on public.opportunities for each row execute function public.set_updated_at();

create table public.opportunity_deadlines (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  label text not null default 'Application deadline',
  due_at timestamptz not null,
  timezone text,
  notes text,
  created_at timestamptz not null default now()
);
create index opportunity_deadlines_idx on public.opportunity_deadlines (opportunity_id, due_at);
create index opportunity_deadlines_due_idx on public.opportunity_deadlines (due_at);

create table public.opportunity_status_history (
  id bigint generated always as identity primary key,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  from_status text,
  to_status text not null,
  reason text,
  source_url text,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);
create index opportunity_status_history_idx on public.opportunity_status_history (opportunity_id, changed_at desc);

create table public.opportunity_versions (
  id bigint generated always as identity primary key,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  version int not null,
  snapshot jsonb not null,
  change_summary text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (opportunity_id, version)
);

create table public.opportunity_page_snapshots (
  id bigint generated always as identity primary key,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  fetched_at timestamptz not null default now(),
  http_status int,
  hash text,
  text_excerpt text,
  signals text[] not null default '{}'
);
create index opportunity_page_snapshots_idx on public.opportunity_page_snapshots (opportunity_id, fetched_at desc);

create table public.opportunity_candidates (
  id uuid primary key default gen_random_uuid(),
  raw_item_id bigint references public.raw_items(id) on delete set null,
  story_id uuid references public.stories(id) on delete set null,
  title text not null,
  url text not null unique,
  publisher text,
  signals text[] not null default '{}',
  extracted jsonb not null default '{}'::jsonb,
  status text not null default 'new' check (status in ('new', 'accepted', 'dismissed')),
  opportunity_id uuid references public.opportunities(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index opportunity_candidates_status_idx on public.opportunity_candidates (status, created_at desc);

-- ── Discoveries: repos, models, papers, products ──────────────────────────
create table public.discoveries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('repo', 'model', 'space', 'paper', 'product', 'tool')),
  external_id text not null,
  source_id uuid references public.sources(id) on delete set null,
  title text not null,
  url text not null check (url ~ '^https?://'),
  description text,
  authors text,
  license text,
  maturity text not null default 'unknown' check (maturity in ('announced', 'private_preview', 'public_preview', 'beta', 'experimental', 'available', 'production', 'rumoured', 'unknown')),
  metrics jsonb not null default '{}'::jsonb,
  tags text[] not null default '{}',
  category text not null default 'tools' references public.categories(slug),
  published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  score numeric(9, 3) not null default 0,
  status text not null default 'published' check (status in ('published', 'hidden')),
  search_tsv tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B')
  ) stored,
  unique (kind, external_id)
);
create index discoveries_kind_idx on public.discoveries (kind, score desc) where status = 'published';
create index discoveries_seen_idx on public.discoveries (first_seen_at desc);
create index discoveries_search_idx on public.discoveries using gin (search_tsv);

-- ── Sports (licensed providers only) ──────────────────────────────────────
create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_id text not null,
  code text,
  name text not null,
  sport text not null check (sport in ('football', 'cricket', 'motorsport', 'tennis', 'basketball', 'badminton', 'athletics', 'esports', 'other')),
  area text,
  season text,
  updated_at timestamptz not null default now(),
  unique (provider, provider_id)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_id text not null,
  name text not null,
  short_name text,
  tla text,
  sport text not null,
  country text,
  entity_id uuid references public.entities(id) on delete set null,
  unique (provider, provider_id)
);

create table public.fixtures (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_id text not null,
  competition_id uuid references public.competitions(id) on delete cascade,
  sport text not null,
  home_team_id uuid references public.teams(id) on delete set null,
  away_team_id uuid references public.teams(id) on delete set null,
  home_name text not null,
  away_name text not null,
  starts_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'finished', 'postponed', 'cancelled', 'suspended', 'unknown')),
  home_score text,
  away_score text,
  result_text text,
  venue text,
  matchday int,
  stage text,
  last_synced_at timestamptz not null default now(),
  unique (provider, provider_id)
);
create index fixtures_time_idx on public.fixtures (starts_at);

create table public.standings (
  competition_id uuid not null references public.competitions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  position int not null,
  played int, won int, drawn int, lost int,
  goals_for int, goals_against int, points int,
  form text,
  updated_at timestamptz not null default now(),
  primary key (competition_id, team_id)
);

-- ── User data ─────────────────────────────────────────────────────────────
create table public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('story', 'opportunity', 'discovery')),
  item_id uuid not null,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id)
);
create index bookmarks_user_idx on public.bookmarks (user_id, created_at desc);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collections_user_idx on public.collections (user_id);
create trigger collections_updated before update on public.collections for each row execute function public.set_updated_at();

create table public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  item_type text not null check (item_type in ('story', 'opportunity', 'discovery')),
  item_id uuid not null,
  note text check (char_length(note) <= 2000),
  added_at timestamptz not null default now(),
  primary key (collection_id, item_type, item_id)
);

create table public.opportunity_tracking (
  user_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  stage text not null default 'interested' check (stage in ('interested', 'preparing', 'applied', 'accepted', 'rejected', 'withdrawn')),
  notes text check (char_length(notes) <= 4000),
  reminder_days int[] not null default '{7,1}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);
create index opportunity_tracking_opp_idx on public.opportunity_tracking (opportunity_id);
create trigger opportunity_tracking_updated before update on public.opportunity_tracking for each row execute function public.set_updated_at();

create table public.follows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  entity_id uuid not null references public.entities(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, entity_id)
);
create index follows_entity_idx on public.follows (entity_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('breaking', 'opportunity_open', 'deadline', 'reopened', 'status_change', 'product_launch', 'followed_entity', 'sports', 'policy', 'system')),
  title text not null,
  body text,
  url text,
  dedupe_key text not null,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- ── Daily briefs ──────────────────────────────────────────────────────────
create table public.daily_briefs (
  id uuid primary key default gen_random_uuid(),
  brief_date date not null,
  edition text not null default 'global',
  sections jsonb not null,
  story_ids uuid[] not null default '{}',
  method text not null default 'rules',
  generated_at timestamptz not null default now(),
  unique (brief_date, edition)
);

-- ── Editorial governance ──────────────────────────────────────────────────
create table public.editorial_reviews (
  id bigint generated always as identity primary key,
  item_type text not null,
  item_id uuid not null,
  action text not null,
  note text,
  reviewer_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index editorial_reviews_item_idx on public.editorial_reviews (item_type, item_id, created_at desc);

create table public.corrections_reports (
  id uuid primary key default gen_random_uuid(),
  item_type text check (item_type in ('story', 'opportunity', 'discovery', 'other')),
  item_id uuid,
  page_url text check (char_length(page_url) <= 500),
  kind text not null check (kind in ('correction', 'opportunity_update', 'takedown', 'general')),
  name text check (char_length(name) <= 120),
  email text check (char_length(email) <= 200),
  message text not null check (char_length(message) between 10 and 5000),
  user_id uuid references public.profiles(id) on delete set null,
  status text not null default 'new' check (status in ('new', 'triaged', 'resolved', 'rejected')),
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index corrections_reports_status_idx on public.corrections_reports (status, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_target_idx on public.audit_logs (target_type, target_id);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);
