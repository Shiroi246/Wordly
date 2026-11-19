-- Run in SQL Editor after the migration; all simulated usage is rolled back.
begin;
do $$
begin
  if has_table_privilege('authenticated', 'public.wordly_sense_budget', 'SELECT')
    or has_table_privilege('anon', 'public.wordly_sense_budget', 'INSERT')
    or has_function_privilege('anon', 'public.wordly_reserve_sense_check()', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.wordly_reserve_sense_check()', 'EXECUTE') then
    raise exception 'Unexpected quota privileges';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000019',true);
insert into public.wordly_sense_budget(scope,day,used) values ('global',(now() at time zone 'UTC')::date,0)
on conflict (scope,day) do update set used=0;
set local role authenticated;
do $$
begin
  for i in 1..30 loop perform public.wordly_reserve_sense_check(); end loop;
  begin
    perform public.wordly_reserve_sense_check();
    raise exception 'Quota failed to reject';
  exception when others then
    if sqlerrm <> 'Personal allowance reached' then raise; end if;
  end;
end $$;
reset role;
do $$
begin
  if (select used from public.wordly_sense_budget where scope='global' and day=(now() at time zone 'UTC')::date) <> 30 then
    raise exception 'Rejected request did not roll back global counter';
  end if;
end $$;
update public.wordly_sense_budget set used=500 where scope='global' and day=(now() at time zone 'UTC')::date;
set local role authenticated;
do $$
begin
  begin
    perform public.wordly_reserve_sense_check();
    raise exception 'Global quota failed to reject';
  exception when others then
    if sqlerrm <> 'Daily allowance reached' then raise; end if;
  end;
end $$;
reset role;
rollback;
select 'PASS: privileges, per-user cap, global cap, rejected-request rollback' as result;
