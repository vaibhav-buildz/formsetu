begin;
create table if not exists public.formsetu_rate_limits (
  key text primary key,
  window_started timestamptz not null default now(),
  hits integer not null default 1
);
alter table public.formsetu_rate_limits enable row level security;
revoke all on public.formsetu_rate_limits from public,anon,authenticated;
grant all on public.formsetu_rate_limits to service_role;
create or replace function public.formsetu_take_rate_limit(p_key text,p_limit integer,p_seconds integer)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare accepted integer;
begin
  if p_limit < 1 or p_seconds < 1 or length(p_key) > 200 then raise exception 'Invalid rate limit' using errcode='22023'; end if;
  delete from public.formsetu_rate_limits where window_started < now() - interval '1 day';
  insert into public.formsetu_rate_limits(key) values(p_key)
  on conflict(key) do update set
    hits=case when formsetu_rate_limits.window_started <= now()-make_interval(secs=>p_seconds) then 1 else formsetu_rate_limits.hits+1 end,
    window_started=case when formsetu_rate_limits.window_started <= now()-make_interval(secs=>p_seconds) then now() else formsetu_rate_limits.window_started end
  where formsetu_rate_limits.window_started <= now()-make_interval(secs=>p_seconds) or formsetu_rate_limits.hits < p_limit
  returning hits into accepted;
  return accepted is not null;
end $$;
revoke all on function public.formsetu_take_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.formsetu_take_rate_limit(text,integer,integer) to service_role;
commit;
