create schema diary;
revoke all on schema diary from public, anon, authenticated, service_role;

create function diary.is_time_zone(p_time_zone text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from pg_catalog.pg_timezone_names as zone
    where zone.name = p_time_zone
      and zone.name not like 'posix/%'
      and zone.name not like 'right/%'
      and zone.name not in ('posixrules', 'localtime', 'Factory')
  );
$$;

create table diary.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  time_zone text not null check (diary.is_time_zone(time_zone))
);

create table diary.journals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references diary.profiles (user_id) on delete cascade,
  title text not null check (title ~ '[^[:space:]]'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint default_journal_cannot_be_archived check (not is_default or archived_at is null)
);

create unique index journals_one_default_per_owner
  on diary.journals (owner_id) where is_default;

alter table diary.profiles enable row level security;
alter table diary.journals enable row level security;

create policy profiles_owner_read on diary.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy journals_owner_read on diary.journals for select to authenticated
  using (owner_id = (select auth.uid()));

revoke all on all tables in schema diary from public, anon, authenticated, service_role;

-- Provisioning is atomic and only the initial call sets the profile's time zone.
create function public.provision_diary(p_time_zone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_journal_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  insert into diary.profiles (user_id, time_zone)
  values (v_user_id, p_time_zone)
  on conflict (user_id) do nothing;

  insert into diary.journals (owner_id, title, is_default)
  values (v_user_id, 'My Diary', true)
  on conflict (owner_id) where is_default do nothing;

  select j.id into strict v_journal_id from diary.journals as j
    where j.owner_id = v_user_id and j.is_default;
  return v_journal_id;
end;
$$;

revoke all on function public.provision_diary(text) from public, anon, authenticated, service_role;
grant execute on function public.provision_diary(text) to authenticated;