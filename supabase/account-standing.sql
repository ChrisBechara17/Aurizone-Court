-- ============================================================================
-- RizeON - account standing: admin exemption and unban
-- Safe to re-run. Run after post-lockdown-integrity.sql on a fresh project. On an
-- existing one run it BEFORE re-running harden-security.sql and
-- post-lockdown-integrity.sql, whose functions call account_strikes().
-- ============================================================================

-- Set when an admin unbans the player. The no-show stays in the history but no
-- longer counts as a strike.
alter table public.bookings add column if not exists strike_cleared_at timestamptz;

-- The one server-side definition of a strike. Mirrors computeStanding() in
-- src/utils/accountStanding.ts. Admins never collect strikes.
create or replace function public.account_strikes(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case
    when coalesce((select is_admin from public.users where id = p_user_id), false) then 0
    else (
      select count(*)::integer from public.bookings
      where user_id = p_user_id
        and no_show = true
        and status <> 'cancelled'
        and strike_cleared_at is null
    )
  end;
$$;

create or replace function public.secure_admin_restore_account(
  p_actor_user_id uuid,
  p_request_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_cached jsonb;
  v_cleared integer;
  v_notification_id uuid;
  v_response jsonb;
begin
  if not exists(select 1 from public.users where id = p_actor_user_id and is_admin) then
    raise exception 'ADMIN_REQUIRED: Admin access required.' using errcode = 'insufficient_privilege';
  end if;
  if p_request_id is null or p_user_id is null then
    raise exception 'INVALID_PAYLOAD: Missing request or player.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_actor_user_id::text || ':restore-account:' || p_request_id::text, 0));
  select response into v_cached from public.security_mutation_receipts
    where actor_user_id = p_actor_user_id and operation = 'admin.account.restore' and request_id = p_request_id;
  if found then return v_cached || jsonb_build_object('replayed', true); end if;

  -- Same lock as secure_create_court_bookings, so a booking sees one state.
  perform 1 from public.users where id = p_user_id for update;
  if not found then raise exception 'NOT_FOUND: Player not found.' using errcode = 'no_data_found'; end if;

  update public.bookings set strike_cleared_at = now()
    where user_id = p_user_id and no_show = true and status <> 'cancelled' and strike_cleared_at is null;
  get diagnostics v_cleared = row_count;
  if v_cleared = 0 then
    raise exception 'INVALID_STATE: This account has no strikes to clear.' using errcode = 'check_violation';
  end if;

  insert into public.user_notifications(user_id,title,message,type,related_entity_type,related_entity_id)
    values(p_user_id,'Account restored','Your no-show strikes were cleared. You can book again.','account_restored','user',p_user_id)
    returning id into v_notification_id;
  insert into public.admin_audit_logs(admin_user_id,action,entity_type,entity_id,summary,metadata)
    values(p_actor_user_id,'user.restore','user',p_user_id,'Unbanned player and cleared strikes',jsonb_build_object('strikes_cleared',v_cleared));
  v_response := jsonb_build_object('strikes_cleared',v_cleared,'notification_id',v_notification_id);
  insert into public.security_mutation_receipts(actor_user_id,operation,request_id,response)
    values(p_actor_user_id,'admin.account.restore',p_request_id,v_response);
  return v_response || jsonb_build_object('replayed', false);
end;
$$;

revoke all on function public.account_strikes(uuid) from public, anon, authenticated;
revoke all on function public.secure_admin_restore_account(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.account_strikes(uuid) to service_role;
grant execute on function public.secure_admin_restore_account(uuid,uuid,uuid) to service_role;

select public.mark_schema_migration('account-standing.sql', 'Admin strike exemption and unban');
