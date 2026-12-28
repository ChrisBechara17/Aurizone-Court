-- ============================================================================
-- RizeON - access hardening, December 2026
-- Safe to re-run. Changes permissions only; no booking or player data.
--
-- Supabase's default privileges give anon and authenticated ALL rights on every
-- new table and view. court_occupancy runs with its owner's rights, so those
-- leftover write grants bypassed the row-level security on public.bookings.
-- Run after booking-limits.sql, and again after any file that recreates
-- court_occupancy or re-applies policies.sql.
-- ============================================================================

begin;

-- 1) Availability is read-only, and only for signed-in users.
revoke all on public.court_occupancy from public, anon, authenticated;
grant select on public.court_occupancy to authenticated;

-- 2) Players read their own bookings; admins read all. Busy times come from
--    court_occupancy, so nobody else needs whole booking rows.
drop policy if exists "authenticated read all bookings" on public.bookings;

-- 3) Signed-out callers need no table access. Signed-in callers keep only what
--    the app uses.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, update, delete on public.schema_migrations from authenticated;
-- The app inserts a profile once, after sign-up, and never edits it directly.
revoke update, delete on public.users from authenticated;

-- 4) Internal and retired functions are not public API.
revoke execute on function public.app_setting_number(text, integer) from public, anon, authenticated;
revoke execute on function public.sync_booking_loyalty_transactions() from public, anon, authenticated;
revoke execute on function public.cleanup_stale_booking_reminders() from public, anon, authenticated;
revoke execute on function public.register_push_token(text, text, text) from public, anon, authenticated;
revoke execute on function public.deactivate_push_token(text) from public, anon, authenticated;
alter function public.reject_booking_on_block() set search_path = pg_catalog, public;

-- 5) New tables and views start without API write access. Grant it explicitly.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from authenticated;

select public.mark_schema_migration('access-hardening-2026-12.sql', 'Read-only availability and least-privilege grants');

commit;
