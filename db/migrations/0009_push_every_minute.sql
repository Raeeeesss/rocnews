-- ─────────────────────────────────────────────────────────────────────────────
-- 0009 — Alerts every minute.
--
-- The news timer now calls /api/cron/tick every minute, and the push job first
-- asks whether any alert was created since its last run. This index keeps that
-- question to one quick lookup however many notifications are stored.
-- ─────────────────────────────────────────────────────────────────────────────
create index if not exists notifications_unpushed_idx
  on public.notifications (created_at) where pushed_at is null;
