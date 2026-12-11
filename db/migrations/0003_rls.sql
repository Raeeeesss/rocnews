-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security & privileges.
-- The app performs user-scoped queries as role `authenticated` with JWT claims
-- set per transaction (lib/db withUser), so these policies are enforced for
-- every bookmark, collection, tracking, follow, notification and preference
-- read/write. Internal tables have RLS enabled with NO policies: only the
-- server's privileged connection (table owner / service role) can touch them.
-- ─────────────────────────────────────────────────────────────────────────────

-- Enable RLS everywhere.
do $$
declare t text;
begin
  foreach t in array array[
    'categories','profiles','user_preferences','sources','source_health_checks','job_runs','job_locks',
    'entities','stories','raw_items','story_sources','story_entities','story_versions',
    'opportunities','opportunity_deadlines','opportunity_status_history','opportunity_versions',
    'opportunity_page_snapshots','opportunity_candidates','discoveries','competitions','teams',
    'fixtures','standings','bookmarks','collections','collection_items','opportunity_tracking',
    'follows','notifications','daily_briefs','editorial_reviews','corrections_reports','audit_logs','rate_limits'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

grant usage on schema public to anon, authenticated;

-- Start from least privilege (Supabase grants broadly by default).
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ── Public, read-only content ────────────────────────────────────────────
grant select on public.categories, public.entities, public.stories, public.story_sources, public.story_entities,
  public.opportunities, public.opportunity_deadlines, public.opportunity_status_history, public.opportunity_view,
  public.discoveries, public.competitions, public.teams, public.fixtures, public.standings, public.daily_briefs
  to anon, authenticated;

-- Sources: expose only public descriptive columns (no error/etag internals).
grant select (id, slug, name, publisher, kind, homepage_url, tier, default_category, region, country, language, is_active, attribution)
  on public.sources to anon, authenticated;

create policy categories_public_read on public.categories for select to anon, authenticated using (true);
create policy entities_public_read on public.entities for select to anon, authenticated using (true);
create policy sources_public_read on public.sources for select to anon, authenticated using (true);
create policy stories_public_read on public.stories for select to anon, authenticated
  using (status = 'published' or public.is_staff());
create policy story_sources_public_read on public.story_sources for select to anon, authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (s.status = 'published' or public.is_staff())));
create policy story_entities_public_read on public.story_entities for select to anon, authenticated
  using (exists (select 1 from public.stories s where s.id = story_id and (s.status = 'published' or public.is_staff())));
create policy opportunities_public_read on public.opportunities for select to anon, authenticated
  using (editorial_status = 'published' or public.is_staff());
create policy opportunity_deadlines_public_read on public.opportunity_deadlines for select to anon, authenticated
  using (exists (select 1 from public.opportunities o where o.id = opportunity_id and (o.editorial_status = 'published' or public.is_staff())));
create policy opportunity_status_history_public_read on public.opportunity_status_history for select to anon, authenticated
  using (exists (select 1 from public.opportunities o where o.id = opportunity_id and (o.editorial_status = 'published' or public.is_staff())));
create policy discoveries_public_read on public.discoveries for select to anon, authenticated using (status = 'published');
create policy competitions_public_read on public.competitions for select to anon, authenticated using (true);
create policy teams_public_read on public.teams for select to anon, authenticated using (true);
create policy fixtures_public_read on public.fixtures for select to anon, authenticated using (true);
create policy standings_public_read on public.standings for select to anon, authenticated using (true);
create policy daily_briefs_public_read on public.daily_briefs for select to anon, authenticated using (true);

-- ── Profiles: own row only; `role` can never be self-assigned ─────────────
grant select on public.profiles to authenticated;
grant update (display_name, country, region, language, career, industry, startup_stage, onboarded) on public.profiles to authenticated;
create policy profiles_own_read on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ── Preferences ──────────────────────────────────────────────────────────
grant select, insert, update on public.user_preferences to authenticated;
create policy prefs_own_read on public.user_preferences for select to authenticated using (user_id = auth.uid());
create policy prefs_own_insert on public.user_preferences for insert to authenticated with check (user_id = auth.uid());
create policy prefs_own_update on public.user_preferences for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Owner-scoped user data ───────────────────────────────────────────────
grant select, insert, update, delete on public.bookmarks, public.collections, public.collection_items,
  public.opportunity_tracking, public.follows to authenticated;

create policy bookmarks_own on public.bookmarks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy collections_own on public.collections for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy collection_items_own on public.collection_items for all to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid()));
create policy tracking_own on public.opportunity_tracking for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy follows_own on public.follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Notifications: users read, mark read and delete their own; only the server creates them.
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_own_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_own_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- ── Corrections: anyone may submit, nobody may read others' reports ──────
grant insert (item_type, item_id, page_url, kind, name, email, message, user_id) on public.corrections_reports to anon, authenticated;
create policy corrections_insert on public.corrections_reports for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));

-- Internal tables (raw_items, job_*, source_health_checks, story_versions, opportunity_versions,
-- opportunity_page_snapshots, opportunity_candidates, editorial_reviews, audit_logs, rate_limits):
-- RLS enabled, no policies, no grants → inaccessible to anon/authenticated.

grant execute on function public.opportunity_effective_status(text, timestamptz, timestamptz, timestamptz, boolean, timestamptz) to anon, authenticated;
revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
