-- ============================================================================
-- RizeON - automatic session completion
-- Safe to re-run. Run after post-lockdown-integrity.sql.
--
-- Players are promised a completion bonus, but it was only paid when an admin
-- tapped Mark Completed. An hourly job now completes a session 24 hours after it
-- ends, unless it was cancelled or marked a no-show. An admin can still mark a
-- completed session as a no-show; secure_admin_booking_action takes the bonus back.
--
-- Only sessions that end after auto_complete_from are touched. It is set once, the
-- first time this file runs, so older sessions keep their balances.
-- ============================================================================

insert into public.app_config (key, value)
  values ('auto_complete_from', now()::text)
  on conflict (key) do nothing;

create or replace function public.complete_finished_sessions(p_limit integer default 200)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_from timestamptz;
  v_booking record;
  v_count integer := 0;
begin
  select value::timestamptz into v_from from public.app_config where key = 'auto_complete_from';
  if v_from is null then return 0; end if;

  for v_booking in
    select id, user_id from public.bookings
    where status = 'confirmed'
      and coalesce(no_show, false) = false
      and end_time > v_from
      and end_time <= now() - interval '24 hours'
    order by end_time
    limit greatest(1, least(p_limit, 1000))
    for update skip locked
  loop
    update public.bookings set status = 'completed', completed_at = now() where id = v_booking.id;
    -- One bonus per booking: the ledger is unique on (booking_id, type).
    insert into public.loyalty_transactions(user_id, booking_id, type, points, description)
      values (v_booking.user_id, v_booking.id, 'completion_bonus',
        public.app_setting_number('loyalty_completion_bonus', 5), 'Completed booking bonus')
      on conflict do nothing;
    v_count := v_count + 1;
  end loop;

  if v_count > 0 then
    insert into public.admin_audit_logs(admin_user_id, action, entity_type, entity_id, summary, metadata)
      values (null, 'booking.auto_complete', 'booking', null,
        'Automatically completed finished sessions', jsonb_build_object('count', v_count));
  end if;
  return v_count;
end;
$$;

revoke all on function public.complete_finished_sessions(integer) from public, anon, authenticated;

-- Scheduling the same job name again replaces it.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('complete-finished-sessions', '17 * * * *', 'select public.complete_finished_sessions();');
  else
    raise notice 'pg_cron is not enabled: schedule complete_finished_sessions() hourly by hand.';
  end if;
end;
$$;

select public.mark_schema_migration('auto-complete-sessions.sql', 'Automatic session completion');
