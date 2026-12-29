-- Clears old security logs every night so they can't fill the database.
-- Safe to re-run. Run after security-boundary.sql. Needs pg_cron.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('cleanup-security-logs', '40 2 * * *', 'select public.cleanup_security_rate_limits();');
  else
    raise notice 'pg_cron is not enabled: run cleanup_security_rate_limits() daily by hand.';
  end if;
end;
$$;

select public.mark_schema_migration('security-cleanup.sql', 'Nightly security log cleanup');
