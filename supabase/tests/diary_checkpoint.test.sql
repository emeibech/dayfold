begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(28);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'diary-a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'diary-b@example.test');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000a';

set local dayfold.journal_a = '';
select set_config('dayfold.journal_a', public.provision_diary('Pacific/Pago_Pago')::text, true);

select isnt(current_setting('dayfold.journal_a'), '', 'provisioning returns a journal ID');
select is(public.provision_diary('UTC')::text, current_setting('dayfold.journal_a'),
  'repeat provisioning returns the same ID');

select is(public.create_diary_entry(
  '00000000-0000-4000-8000-000000000101', current_setting('dayfold.journal_a')::uuid,
  '2018-04-04', '  The first rain in weeks  ', 'quiet-joy'), 1,
  'an owner can create a backdated entry at version one');

select results_eq(
  $$select id, entry_date, sentence, moodlet_id, version
    from public.list_diary_entries(current_setting('dayfold.journal_a')::uuid)$$,
  $$values ('00000000-0000-4000-8000-000000000101'::uuid, '2018-04-04'::date,
    'The first rain in weeks'::text, 'quiet-joy'::text, 1)$$,
  'the owner sees the saved headline and the original diary date');

select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  '2018-04-04', 'Another headline')$$, '23505', null, 'a second live entry on the same day is rejected');

-- The session zone is a day ahead of the profile's zone. In the session
-- zone, this attempted write is for today; in the profile's zone it is tomorrow.
set local time zone 'Pacific/Apia';
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  (statement_timestamp() at time zone 'Pacific/Pago_Pago')::date + 1, 'Tomorrow')$$,
  '23514', 'Entry date cannot be in the future', 'date validation uses the profile zone');

select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  '2018-04-05', E'First line\nSecond line')$$, '23514', null, 'a multiline headline is rejected');
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  '2018-04-05', E' \t')$$, '23514', null, 'a blank headline is rejected');
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  '2018-04-05', repeat('x', 501))$$, '23514', null, 'a headline longer than 500 characters is rejected');

select is(public.create_diary_entry(
  '00000000-0000-4000-8000-000000000102', current_setting('dayfold.journal_a')::uuid,
  '2018-04-05', repeat('x', 500)), 1, 'a 500-character headline is accepted');
select is((select entry_date from public.list_diary_entries(
  current_setting('dayfold.journal_a')::uuid, p_limit => 1)), '2018-04-05'::date,
  'the timeline defaults to newest first');
select is((select entry_date from public.list_diary_entries(
  current_setting('dayfold.journal_a')::uuid, p_cursor => '2018-04-05', p_limit => 1)), '2018-04-04'::date,
  'the descending cursor excludes its boundary');
select is((select entry_date from public.list_diary_entries(
  current_setting('dayfold.journal_a')::uuid, 'asc', '2018-04-04', 1)), '2018-04-05'::date,
  'the ascending cursor excludes its boundary');
select throws_ok($$update diary.entries set sentence = 'Bypass the write operation'
  where id = '00000000-0000-4000-8000-000000000101'$$,
  '42501', null, 'an owner cannot write directly to the entries table');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000b';
select throws_ok($$select public.provision_diary('Not/A_Zone')$$,
  '23514', null, 'provisioning rejects an unknown time zone');
select set_config('dayfold.journal_b', public.provision_diary('UTC')::text, true);

select is_empty($$select * from public.list_diary_entries(current_setting('dayfold.journal_a')::uuid)$$,
  'account B cannot read the timeline even with account A’s journal ID');
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000103', current_setting('dayfold.journal_a')::uuid,
  '2018-04-06', 'Not my diary')$$, '42501', 'Journal not available', 'account B cannot write into account A’s journal');
select throws_ok($$select sentence from diary.entries where id = '00000000-0000-4000-8000-000000000101'$$,
  '42501', null, 'knowing the entry ID does not allow a direct table read');
select is(public.create_diary_entry(
  '00000000-0000-4000-8000-000000000103', current_setting('dayfold.journal_b')::uuid,
  '2018-04-04', 'My own headline'), 1, 'account B can use the same date in its own journal');

reset role;
set local role anon;
set local request.jwt.claim.sub = '';

select throws_ok($$select * from public.list_diary_entries(current_setting('dayfold.journal_a')::uuid)$$,
  '42501', null, 'signed-out users cannot call the timeline');
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000104', current_setting('dayfold.journal_a')::uuid,
  '2018-04-06', 'Signed-out write')$$, '42501', null, 'signed-out users cannot create an entry');
select throws_ok($$select public.provision_diary('UTC')$$, '42501', null,
  'signed-out users cannot provision a journal');

reset role;
select results_eq(
  $$select owner_id, title from diary.journals where is_default and owner_id in (
    '00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b') order by owner_id$$,
  $$values ('00000000-0000-4000-8000-00000000000a'::uuid, 'My Diary'::text),
    ('00000000-0000-4000-8000-00000000000b'::uuid, 'My Diary'::text)$$,
  'each account has exactly one default journal named My Diary');
select throws_ok($$update diary.journals set archived_at = now()
  where id = current_setting('dayfold.journal_a')::uuid$$,
  '23514', null, 'the default journal cannot be archived');

-- Fixture only: there is no client-facing delete operation in this checkpoint.
select throws_ok($$update diary.entries set deleted_at = now()
  where id = '00000000-0000-4000-8000-000000000101'$$,
  '23514', null, 'a tombstone cannot retain diary content');
update diary.entries set deleted_at = now(), entry_date = null, sentence = null, moodlet_id = null, version = 2
where id = '00000000-0000-4000-8000-000000000101';

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-00000000000a';
select is_empty($$select * from public.list_diary_entries(
    current_setting('dayfold.journal_a')::uuid, p_cursor => '2018-04-05')$$,
  'a tombstoned entry is absent from the timeline');
select throws_ok($$select public.create_diary_entry(
  '00000000-0000-4000-8000-000000000101', current_setting('dayfold.journal_a')::uuid,
  '2018-04-04', 'Stale create')$$, '23505', null, 'a retired entry ID cannot be recreated');
select is(public.create_diary_entry(
  '00000000-0000-4000-8000-000000000104', current_setting('dayfold.journal_a')::uuid,
  '2018-04-04', 'New entry on the freed date'), 1, 'a new ID can use the date freed by deletion');

reset role;
select * from finish();
rollback;