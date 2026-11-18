-- Optional integration verification after the migration, in SQL Editor as postgres.
-- All test users and test learning data are rolled back. Sends no email.
begin;
insert into auth.users (id, email) values
  ('7fb104ae-529e-4d78-bc9e-493370abdaa1', 'wordly-test-a@example.invalid'),
  ('7fb104ae-529e-4d78-bc9e-493370abdaa2', 'wordly-test-b@example.invalid');
set local role authenticated;
set local request.jwt.claims = '{"sub":"7fb104ae-529e-4d78-bc9e-493370abdaa1","role":"authenticated"}';
select public.wordly_save_learning('{"words":[],"passages":[]}', 0);
do $$ begin
  if (select count(*) from public.wordly_learning) <> 1 then raise exception 'A cannot read own row'; end if;
  begin
    perform public.wordly_save_learning('{"words":[],"passages":[]}', 0);
    raise exception 'Stale revision was accepted';
  exception when serialization_failure then null; end;
  begin
    update public.wordly_learning set revision = 999;
    raise exception 'Direct write was accepted';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims = '{"sub":"7fb104ae-529e-4d78-bc9e-493370abdaa2","role":"authenticated"}';
do $$ begin
  if exists(select 1 from public.wordly_learning) then raise exception 'B can read A data'; end if;
end $$;
select public.wordly_save_learning('{"words":[],"passages":[]}', 0);
do $$ begin
  if (select count(*) from public.wordly_learning) <> 1 then raise exception 'B isolation failed'; end if;
  if exists(select 1 from public.wordly_learning where user_id <> auth.uid()) then raise exception 'Owner mismatch'; end if;
end $$;
set local role anon;
set local request.jwt.claims = '{}';
do $$ begin
  begin
    perform public.wordly_save_learning('{"words":[],"passages":[]}', 0);
    raise exception 'Anonymous mutation accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: owner isolation, anonymous access, direct writes, stale revision; fixtures rolled back' as result;
