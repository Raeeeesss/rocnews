-- ─────────────────────────────────────────────────────────────────────────────
-- Derived state. Opportunity status is COMPUTED at read time from deadlines so
-- an expired programme can never render as open, whatever the stored status.
-- Mirrors lib/opportunities/status.js; tests assert both agree.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.opportunity_effective_status(
  p_manual text,
  p_opens timestamptz,
  p_next_deadline timestamptz,
  p_last_deadline timestamptz,
  p_rolling boolean,
  p_now timestamptz default now()
) returns text
language sql immutable as $$
  select case
    -- Editor-confirmed terminal / blocking states always win.
    when p_manual in ('CLOSED', 'PAUSED', 'FULL') then p_manual
    -- Every known deadline has passed and it is not rolling → closed.
    when p_last_deadline is not null and p_last_deadline <= p_now
         and (p_next_deadline is null or p_next_deadline <= p_now)
         and not coalesce(p_rolling, false) then 'CLOSED'
    -- Not open yet.
    when p_opens is not null and p_opens > p_now then 'UPCOMING'
    when p_manual = 'UPCOMING' and p_opens is null then 'UPCOMING'
    -- Closing within 7 days.
    when p_next_deadline is not null and p_next_deadline > p_now
         and p_next_deadline <= p_now + interval '7 days' then 'DEADLINE SOON'
    when p_manual = 'LIMITED' then 'LIMITED'
    when p_manual in ('OPEN', 'UPCOMING') or coalesce(p_rolling, false) then 'OPEN'
    else 'UNKNOWN'
  end
$$;

create or replace view public.opportunity_view
with (security_invoker = true) as
select
  o.*,
  d.next_deadline_at,
  d.next_deadline_label,
  d.last_deadline_at,
  public.opportunity_effective_status(o.manual_status, o.opens_at, d.next_deadline_at, d.last_deadline_at, o.is_rolling) as status,
  (o.last_verified_at is null or o.last_verified_at < now() - interval '45 days') as verification_stale
from public.opportunities o
left join lateral (
  select
    min(od.due_at) filter (where od.due_at > now()) as next_deadline_at,
    (array_agg(od.label order by od.due_at) filter (where od.due_at > now()))[1] as next_deadline_label,
    max(od.due_at) as last_deadline_at
  from public.opportunity_deadlines od
  where od.opportunity_id = o.id
) d on true;

-- Role helpers for RLS (security definer so policies can read profiles).
create or replace function public.current_user_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('editor', 'admin') from public.profiles where id = auth.uid()), false)
$$;

-- Fixed-window rate limiter usable from any server instance.
create or replace function public.hit_rate_limit(p_key text, p_window_seconds int, p_max int)
returns boolean
language plpgsql as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;
  return v_count <= p_max;
end $$;
