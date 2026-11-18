-- Run once in the Wordly project's Supabase SQL Editor. No existing learning data is deleted.
begin;
create table if not exists public.wordly_learning (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{"words":[],"passages":[]}'::jsonb,
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  constraint wordly_learning_shape check (
    jsonb_typeof(data) = 'object' and data ? 'words' and data ? 'passages'
    and jsonb_typeof(data->'words') = 'array' and jsonb_typeof(data->'passages') = 'array'
    and jsonb_array_length(data->'words') <= 5000
    and jsonb_array_length(data->'passages') <= 20
    and octet_length(data::text) <= 2000000
  )
);
alter table public.wordly_learning enable row level security;
revoke all on public.wordly_learning from anon, authenticated;
grant select on public.wordly_learning to authenticated;
drop policy if exists wordly_learning_read_own on public.wordly_learning;
create policy wordly_learning_read_own on public.wordly_learning for select to authenticated
  using ((select auth.uid()) = user_id);

-- Only this function can mutate data. The caller cannot supply an owner ID.
create or replace function public.wordly_save_learning(p_data jsonb, p_revision bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_revision bigint;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_revision is null or p_revision < 0 or p_data is null then raise exception 'Invalid input'; end if;
  insert into public.wordly_learning(user_id) values (v_user) on conflict do nothing;
  update public.wordly_learning
    set data = p_data, revision = revision + 1, updated_at = now()
    where user_id = v_user and revision = p_revision
    returning revision into v_revision;
  if v_revision is null then raise exception 'CONFLICT' using errcode = '40001'; end if;
  return v_revision;
end;
$$;
revoke all on function public.wordly_save_learning(jsonb,bigint) from public, anon;
grant execute on function public.wordly_save_learning(jsonb,bigint) to authenticated;
commit;
