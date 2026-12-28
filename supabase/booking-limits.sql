-- ============================================================================
-- RizeON — player booking limits
-- Idempotent. Run after security-boundary.sql (any time after the README's
-- fresh-setup list; it does not touch pricing, so peak-pricing.sql stays last
-- for the pricing functions).
--
-- Stops one account from hoarding the shared court:
--   • max_active_bookings_per_player — upcoming confirmed court bookings a
--     player may hold at once (default 2). The court rules shown in the app
--     state this number, so change the rule text with it.
--   • booking_horizon_days — how far ahead a player may book (default 30; the
--     app's date picker shows 14 days).
-- Admin-owned bookings (coach sessions, special events) are exempt. Both values
-- live in app_settings so they can be changed without redeploying:
--   update public.app_settings set value = 3 where key = 'max_active_bookings_per_player';
-- ============================================================================

insert into public.app_settings (key, value)
values
  ('max_active_bookings_per_player', 2),
  ('booking_horizon_days', 30)
on conflict (key) do nothing;

create or replace function public.enforce_player_booking_limits()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_is_admin boolean;
  v_max_active integer;
  v_horizon_days integer;
  v_active integer;
begin
  if new.booking_type <> 'court' or new.status <> 'confirmed' then
    return new;
  end if;

  select is_admin into v_is_admin from public.users where id = new.user_id;
  if coalesce(v_is_admin, false) then
    return new;
  end if;

  select coalesce((select value::integer from public.app_settings where key = 'max_active_bookings_per_player'), 2),
         coalesce((select value::integer from public.app_settings where key = 'booking_horizon_days'), 30)
    into v_max_active, v_horizon_days;

  if new.start_time > now() + make_interval(days => v_horizon_days) then
    raise exception 'BOOKING_TOO_FAR_AHEAD: Bookings can only be made a limited number of days ahead.'
      using errcode = 'check_violation';
  end if;

  -- secure_create_court_bookings locks the player's profile row first, so
  -- concurrent requests for one player are serialized and this count is exact.
  -- Rows inserted earlier in the same request are visible here too.
  select count(*) into v_active
  from public.bookings
  where user_id = new.user_id
    and booking_type = 'court'
    and status = 'confirmed'
    and end_time > now();

  if v_active >= v_max_active then
    raise exception 'BOOKING_LIMIT_REACHED: Too many upcoming bookings on this account.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_player_booking_limits() from public, anon, authenticated;

drop trigger if exists trg_enforce_player_booking_limits on public.bookings;
create trigger trg_enforce_player_booking_limits
  before insert on public.bookings
  for each row
  execute function public.enforce_player_booking_limits();

select public.mark_schema_migration('booking-limits.sql', 'Player booking cap and horizon');
