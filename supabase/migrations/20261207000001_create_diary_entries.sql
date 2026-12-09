create table diary.moodlets (
  id text primary key,
  label text not null,
  icon_key text not null,
  color_token text not null,
  sort_order integer not null unique
);

insert into diary.moodlets (id, label, icon_key, color_token, sort_order) values
  ('quiet-joy', 'Quiet joy', 'sun', 'gold', 1),
  ('restless', 'Restless', 'wind', 'orange', 2),
  ('heavy', 'Heavy', 'cloud', 'slate', 3),
  ('tender', 'Tender', 'heart', 'rose', 4),
  ('drained', 'Drained', 'battery-low', 'blue', 5),
  ('mixed', 'Mixed', 'layers', 'violet', 6);

create table diary.entries (
  id uuid primary key,
  journal_id uuid not null references diary.journals (id) on delete cascade,
  entry_date date,
  sentence text,
  moodlet_id text references diary.moodlets (id),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint entries_content_matches_liveness check (
    (deleted_at is not null and entry_date is null and sentence is null and moodlet_id is null)
    or
    (deleted_at is null and entry_date is not null and isfinite(entry_date)
      and sentence is not null and char_length(sentence) between 1 and 500
      and sentence !~ '^[[:space:]]|[[:space:]]$'
      and sentence !~ U&'[\000A\000B\000C\000D\0085\2028\2029]')
  )
);

create unique index entries_one_live_per_journal_day
  on diary.entries (journal_id, entry_date) where deleted_at is null;

alter table diary.moodlets enable row level security;
alter table diary.entries enable row level security;

create policy moodlets_signed_in_read on diary.moodlets for select to authenticated using (true);
create policy entries_owner_read on diary.entries for select to authenticated
  using (deleted_at is null and exists (
    select 1 from diary.journals as j where j.id = journal_id and j.owner_id = (select auth.uid())
  ));

revoke all on diary.moodlets, diary.entries from public, anon, authenticated, service_role;

create function diary.check_entry_date()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date;
begin
  if new.deleted_at is not null or new.entry_date is null then
    return new;
  end if;

  select (statement_timestamp() at time zone p.time_zone)::date into strict v_today
    from diary.journals as j
    join diary.profiles as p on p.user_id = j.owner_id
    where j.id = new.journal_id;

  if new.entry_date > v_today then
    raise exception 'Entry date cannot be in the future' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger entries_check_entry_date
before insert or update of entry_date, journal_id on diary.entries
for each row execute function diary.check_entry_date();

-- Check ownership inside these functions: the definer can bypass table RLS.
-- This checkpoint has no update/delete RPC; versioned sync will own those writes.
create function public.create_diary_entry(
  p_entry_id uuid,
  p_journal_id uuid,
  p_entry_date date,
  p_sentence text,
  p_moodlet_id text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_version integer;
begin
  if v_user_id is null or not exists (
    select 1 from diary.journals as j
    where j.id = p_journal_id and j.owner_id = v_user_id and j.archived_at is null
  ) then
    raise exception 'Journal not available' using errcode = '42501';
  end if;

  insert into diary.entries (id, journal_id, entry_date, sentence, moodlet_id)
  values (p_entry_id, p_journal_id, p_entry_date,
    regexp_replace(p_sentence, '^[[:space:]]+|[[:space:]]+$', '', 'g'), p_moodlet_id)
  returning version into v_version;
  return v_version;
end;
$$;

create function public.list_diary_entries(
  p_journal_id uuid,
  p_order text default 'desc',
  p_cursor date default null,
  p_limit integer default 30
)
returns table (id uuid, entry_date date, sentence text, moodlet_id text, version integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if p_order is null or p_order not in ('asc', 'desc') or p_limit is null or p_limit not between 1 and 100 then
    raise exception 'Invalid timeline pagination arguments' using errcode = '22023';
  end if;

  return query
    select e.id, e.entry_date, e.sentence, e.moodlet_id, e.version
    from diary.journals as j
    join diary.entries as e on e.journal_id = j.id
    where j.id = p_journal_id and j.owner_id = v_user_id and e.deleted_at is null
      and (p_cursor is null or (p_order = 'asc' and e.entry_date > p_cursor)
        or (p_order = 'desc' and e.entry_date < p_cursor))
    order by case when p_order = 'asc' then e.entry_date end asc,
      case when p_order = 'desc' then e.entry_date end desc
    limit p_limit;
end;
$$;

revoke all on function public.create_diary_entry(uuid, uuid, date, text, text) from public, anon, authenticated, service_role;
revoke all on function public.list_diary_entries(uuid, text, date, integer) from public, anon, authenticated, service_role;
grant execute on function public.create_diary_entry(uuid, uuid, date, text, text) to authenticated;
grant execute on function public.list_diary_entries(uuid, text, date, integer) to authenticated;