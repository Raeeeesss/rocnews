-- ─────────────────────────────────────────────────────────────────────────────
-- 0010 — UPI payments in India through Cashfree (owner, 16 Dec 2026).
--
-- Readers in India pay ₹99 a month by UPI AutoPay or ₹999 a year in one UPI
-- payment, through Cashfree Payments. Their subscription rows say
-- provider = 'cashfree'. Readers elsewhere keep paying by card through Dodo.
-- Run this in the Supabase SQL editor BEFORE adding the Cashfree keys to Vercel.
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.subscriptions drop constraint if exists subscriptions_provider_check;
alter table public.subscriptions
  add constraint subscriptions_provider_check check (provider in ('dodo', 'manual', 'cashfree'));
