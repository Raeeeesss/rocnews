-- ─────────────────────────────────────────────────────────────────────────────
-- RocNews v2 (2026-12-11): IT/tech-only scope, paid subscriptions (Dodo
-- Payments as merchant of record), one active device per account, and web
-- push alerts.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Tech-only taxonomy ─────────────────────────────────────────────────
insert into public.categories (slug, name, description, sort_order) values
  ('ai', 'AI', 'Models, agents, AI products and the companies building them.', 10),
  ('developers', 'Developers', 'Languages, frameworks, APIs, cloud, open source and release notes.', 20),
  ('apps', 'Apps & Platforms', 'Features rolling out on WhatsApp, Android, iOS, Windows, browsers and social apps.', 30),
  ('devices', 'Devices', 'Phones, laptops, chips and gadgets.', 40),
  ('security', 'Security', 'Vulnerabilities, breaches, patches and advisories.', 50),
  ('startups', 'Startups', 'Funding, accelerators, programmes and founder news.', 60),
  ('tools', 'Launches & Tools', 'New products, developer tools and open-source projects.', 70),
  ('research', 'Research', 'AI and computer-science papers and lab results.', 80),
  ('industry', 'Tech Industry', 'Big Tech business, deals, layoffs, regulation and policy.', 90)
on conflict (slug) do update set name = excluded.name, description = excluded.description,
  sort_order = excluded.sort_order, parent_slug = null;

-- Remove non-tech content. Raw items and story links cascade from stories/sources.
update public.stories set merged_into = null where merged_into in (select id from public.stories where category in
  ('world', 'health', 'climate', 'sports', 'football', 'cricket', 'motorsport', 'tennis', 'more-sports'));
delete from public.stories where category in
  ('world', 'health', 'climate', 'sports', 'football', 'cricket', 'motorsport', 'tennis', 'more-sports');
update public.stories set category = 'industry' where category in ('technology', 'business', 'policy');
update public.discoveries set category = 'tools' where category not in
  ('ai', 'developers', 'apps', 'devices', 'security', 'startups', 'tools', 'research', 'industry');
update public.sources set default_category = 'industry' where default_category in ('technology', 'business', 'policy');
delete from public.sources where default_category in
  ('world', 'health', 'climate', 'sports', 'football', 'cricket', 'motorsport', 'tennis', 'more-sports');
delete from public.categories where slug not in
  ('ai', 'developers', 'apps', 'devices', 'security', 'startups', 'tools', 'research', 'industry');

-- Earlier briefs mixed world and sports coverage; they are rebuilt from tech stories.
delete from public.daily_briefs;

-- ── 2. Sports removed (tables were never populated without provider keys) ──
drop table if exists public.standings, public.fixtures, public.teams, public.competitions cascade;

alter table public.sources drop constraint if exists sources_kind_check;
delete from public.sources where kind in ('api_football_data', 'api_cricketdata');
alter table public.sources add constraint sources_kind_check
  check (kind in ('rss', 'atom', 'sitemap', 'api_hn', 'api_arxiv', 'api_hf_papers', 'api_hf_models', 'api_github', 'manual'));
-- Adapter settings, e.g. {"include": ["/news/"]} for a sitemap source.
alter table public.sources add column config jsonb not null default '{}'::jsonb;

-- Sitemap sources: pages already checked at a given lastmod, so a page is
-- fetched once per edit rather than on every run.
create table public.sitemap_seen (
  source_id uuid not null references public.sources(id) on delete cascade,
  url_hash text not null,
  lastmod timestamptz,
  checked_at timestamptz not null default now(),
  primary key (source_id, url_hash)
);
alter table public.sitemap_seen enable row level security;
revoke all on public.sitemap_seen from anon, authenticated;

-- ── 3. Preferences and alert settings ─────────────────────────────────────
alter table public.user_preferences drop constraint if exists user_preferences_preset_check;
update public.user_preferences set preset = null where preset not in ('developer', 'founder', 'ai', 'security');
alter table public.user_preferences add constraint user_preferences_preset_check
  check (preset in ('developer', 'founder', 'ai', 'security'));
alter table public.user_preferences drop column if exists sports;
alter table public.user_preferences
  add column alert_level text not null default 'actionable'
    check (alert_level in ('everything', 'important', 'actionable', 'off')),
  add column alert_categories text[] not null default '{}',
  add column alert_keywords text[] not null default '{}'
    check (cardinality(alert_keywords) <= 20);
-- Kerala is folded into India (the source registry is now national and global).
update public.user_preferences set regions = array(
  select distinct case when r = 'kerala' then 'india' else r end from unnest(regions) r)
  where 'kerala' = any(regions);
update public.stories set regions = array(
  select distinct case when r = 'kerala' then 'india' else r end from unnest(regions) r)
  where 'kerala' = any(regions);
update public.sources set region = 'india' where region = 'kerala';
update public.user_preferences set interests = array(
  select i from unnest(interests) i
  where i in ('ai', 'developers', 'apps', 'devices', 'security', 'startups', 'tools', 'research', 'industry'));

alter table public.notifications drop constraint if exists notifications_kind_check;
delete from public.notifications where kind in ('sports', 'policy');
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('breaking', 'actionable', 'opportunity_open', 'deadline', 'reopened', 'status_change',
                  'product_launch', 'followed_entity', 'keyword', 'system'));
alter table public.notifications add column pushed_at timestamptz;

-- ── 4. Subscriptions (written only by the server from verified webhooks) ──
create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  provider text not null default 'dodo' check (provider in ('dodo', 'manual')),
  customer_id text,
  subscription_id text unique,
  product_id text,
  plan text check (plan in ('monthly', 'yearly')),
  status text not null check (status in ('pending', 'active', 'past_due', 'on_hold', 'paused', 'cancelled', 'failed', 'expired')),
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated before update on public.subscriptions for each row execute function public.set_updated_at();

-- Access rule shared by SQL and lib/billing/access.js (keep them in step).
create or replace function public.subscription_grants_access(p_status text, p_period_end timestamptz)
returns boolean language sql stable as $$
  select p_status = 'active'
      or (p_status in ('cancelled', 'past_due', 'on_hold') and p_period_end is not null and p_period_end > now());
$$;

-- Webhook log: idempotency (webhook-id) and audit trail.
create table public.billing_events (
  id text primary key,
  type text not null,
  user_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);
create index billing_events_user_idx on public.billing_events (user_id, received_at desc);

-- ── 5. One active device per account ──────────────────────────────────────
create table public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text check (char_length(label) <= 120),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason text check (revoked_reason in ('new_device', 'signed_out', 'admin'))
);
create unique index user_devices_one_active on public.user_devices (user_id) where revoked_at is null;
create index user_devices_user_created_idx on public.user_devices (user_id, created_at desc);

-- ── 6. Web push subscriptions ─────────────────────────────────────────────
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_id uuid references public.user_devices(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  failures int not null default 0
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ── 7. Row Level Security ─────────────────────────────────────────────────
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security;
alter table public.user_devices enable row level security;
alter table public.push_subscriptions enable row level security;
revoke all on public.subscriptions, public.billing_events, public.user_devices, public.push_subscriptions from anon, authenticated;

-- Users may read their own subscription and devices; only the server writes them.
grant select on public.subscriptions to authenticated;
create policy subscriptions_own_read on public.subscriptions for select to authenticated using (user_id = auth.uid());
grant select (id, user_id, label, created_at, last_seen_at, revoked_at, revoked_reason) on public.user_devices to authenticated;
create policy user_devices_own_read on public.user_devices for select to authenticated using (user_id = auth.uid());

-- Push subscriptions: users may see and remove their own; the server adds them
-- (it binds each one to the account's active device).
grant select (id, user_id, device_id, user_agent, created_at, last_success_at), delete on public.push_subscriptions to authenticated;
create policy push_own_read on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_own_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- billing_events: no policies (server only).

-- user_preferences already has table-level select/insert/update for its owner (0003), covering the new alert columns.

-- ── 8. Billing and refund requests through the contact form ───────────────
alter table public.corrections_reports drop constraint if exists corrections_reports_kind_check;
alter table public.corrections_reports add constraint corrections_reports_kind_check
  check (kind in ('correction', 'opportunity_update', 'takedown', 'general', 'billing'));

-- ── 9. Push delivery state (server only) ──────────────────────────────────
-- story_cursor: newest story already considered for this reader's
-- "important"/"everything" pushes; last_push_at drives the grouping window.
create table public.push_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  story_cursor timestamptz,
  last_push_at timestamptz
);
alter table public.push_state enable row level security;
revoke all on public.push_state from anon, authenticated;

-- ── 10. Alert-type defaults for the new kinds ─────────────────────────────
-- Act-now and keyword alerts are on unless a reader turns them off; sports and
-- policy switches no longer exist. Existing choices are kept (right side wins).
alter table public.user_preferences alter column notify set default
  '{"actionable":true,"breaking":true,"followed_entity":true,"keyword":true,"product_launch":false,"opportunity_open":true,"deadline":true,"reopened":true,"status_change":true}'::jsonb;
update public.user_preferences
  set notify = '{"actionable":true,"keyword":true}'::jsonb || (notify - 'sports' - 'policy');
