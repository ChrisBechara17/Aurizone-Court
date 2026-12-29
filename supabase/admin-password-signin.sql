-- ============================================================================
-- RizeON - admin sign-in without an authenticator app
-- Safe to re-run. Run after security-boundary.sql, together with redeploying
-- admin-bookings, admin-management and admin-notifications.
--
-- An admin account's password is now its only protection, so it must be strong
-- and unique. is_admin is still checked by the server on every admin request.
-- ============================================================================

drop policy if exists "aal2 admins read security events" on public.security_events;
drop policy if exists "admins read security events" on public.security_events;
create policy "admins read security events" on public.security_events
  for select using (public.is_admin());

select public.mark_schema_migration('admin-password-signin.sql', 'Admin sign-in without authenticator');
