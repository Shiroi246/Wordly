-- Shared, atomic budget for the opt-in passage-sense endpoint. Run before enabling it publicly.
begin;
create table if not exists public.wordly_sense_budget (
  scope text not null, day date not null, used integer not null default 0,
  primary key (scope, day), check (used >= 0)
);
alter table public.wordly_sense_budget enable row level security;
revoke all on public.wordly_sense_budget from public, anon, authenticated;
create or replace function public.wordly_reserve_sense_check()
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'UTC')::date; n integer;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  -- Global row first serializes reservations across server instances. Each check costs at most two model calls.
  insert into public.wordly_sense_budget(scope,day) values ('global',today) on conflict do nothing;
  update public.wordly_sense_budget set used=used+1 where scope='global' and day=today and used<500 returning used into n;
  if n is null then raise exception 'Daily allowance reached'; end if;
  insert into public.wordly_sense_budget(scope,day) values (uid::text,today) on conflict do nothing;
  n := null;
  update public.wordly_sense_budget set used=used+1 where scope=uid::text and day=today and used<30 returning used into n;
  if n is null then raise exception 'Personal allowance reached'; end if;
  return true;
end;
$$;
revoke all on function public.wordly_reserve_sense_check() from public, anon;
grant execute on function public.wordly_reserve_sense_check() to authenticated;
commit;
