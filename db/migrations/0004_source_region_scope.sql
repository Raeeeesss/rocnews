-- Region scope: 'section' feeds (e.g. a Kerala section) tag every item with the
-- source's region; 'mixed' feeds (an Indian outlet's top stories, which carry
-- world news too) tag the region only when the item itself mentions it.
alter table public.sources
  add column region_scope text not null default 'section' check (region_scope in ('section', 'mixed'));

grant select (region_scope) on public.sources to anon, authenticated;
