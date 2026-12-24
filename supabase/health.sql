-- The daily monitor only needs to verify the Data API can execute a query.
-- No table reads, elevated permissions, arguments, or stored monitoring data.
begin;
create function public.hb_daily_health()
returns integer
language sql stable security invoker
set search_path = ''
as $$ select 1 $$;
revoke execute on function public.hb_daily_health() from public, authenticated;
grant execute on function public.hb_daily_health() to anon;
commit;
