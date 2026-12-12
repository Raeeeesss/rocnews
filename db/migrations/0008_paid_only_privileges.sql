-- ─────────────────────────────────────────────────────────────────────────────
-- 0008 — Paid-only: nothing is readable without signing in.
--
-- 0003 let the `anon` role read published stories, opportunities and other
-- public content, from when RocNews was free to read. RocNews is now paid-only
-- and reads all of its data on the server (lib/db), never through Supabase's
-- public Data API, so anyone holding the public (publishable) key could read
-- what readers pay for. Take every privilege away from `anon`, now and for
-- tables created later.
--
-- Signed-in readers still use the `authenticated` role inside the server's own
-- transactions (lib/db withUser), so its grants stay. Switch the Supabase Data
-- API off as well (Project Settings → Data API), so no signed-in account can
-- query tables directly either: RocNews does not use it.
--
-- Safe to run more than once.
-- ─────────────────────────────────────────────────────────────────────────────

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;
