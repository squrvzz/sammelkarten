-- RLS test suite. Runs statements as anon and as each role (admin, editor, viewer,
-- deactivated editor, user without profile) and compares the outcome with what the
-- policies promise.
--
-- The test body runs in a subtransaction so fixtures are rolled back. Success is a NOTICE;
-- failures remain SQL errors and list the failing cases (name, expected, got).
--
-- Run:  psql "$DATABASE_URL" -f supabase/tests/rls.sql      (or paste into the SQL editor)

create temp table if not exists cases (n serial, name text, expect text, got text);
truncate cases;

-- Runs one statement as the given user/role. Returns 'rows:N' or 'err:SQLSTATE'.
create or replace function pg_temp.run_as(uid uuid, r text, stmt text) returns text
language plpgsql as $$
declare cnt int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', r)::text, true);
  perform set_config('role', r, true);
  begin
    execute stmt;
    get diagnostics cnt = row_count;
    perform set_config('role', 'none', true);
    return 'rows:' || cnt;
  exception when others then
    perform set_config('role', 'none', true);
    return 'err:' || sqlstate;
  end;
end $$;

-- Records one case: run `stmt` as uid/role and store expected vs. actual.
create or replace function pg_temp.t(name text, expect text, uid uuid, r text, stmt text) returns void
language sql as $$
  insert into cases (name, expect, got) values (name, expect, pg_temp.run_as(uid, r, stmt));
$$;

-- Scalar check as superuser (to verify side effects of earlier statements).
create or replace function pg_temp.chk(name text, expect text, stmt text) returns void
language plpgsql as $$
declare v text;
begin
  execute stmt into v;
  insert into cases (name, expect, got) values (name, expect, v);
end $$;

do $test$
declare
  a  uuid := '00000000-0000-0000-0000-0000000000a1';  -- admin
  e1 uuid := '00000000-0000-0000-0000-0000000000e1';  -- editor 1
  e2 uuid := '00000000-0000-0000-0000-0000000000e2';  -- editor 2
  v  uuid := '00000000-0000-0000-0000-0000000000b1';  -- viewer
  d  uuid := '00000000-0000-0000-0000-0000000000d1';  -- deactivated editor
  n  uuid := '00000000-0000-0000-0000-0000000000f1';  -- auth user without profile
  ncards int; npacks int; nprofiles int; nsettings int;
  bad text; total int;
begin
  begin
  select count(*) into ncards from public.cards;
  select count(*) into npacks from public.packs;
  select count(*) into nprofiles from public.profiles;
  select count(*) into nsettings from public.settings;

  -- ------------------------------------------------------------ fixtures
  insert into auth.users (id, aud, role, email) values
    (a,  'authenticated', 'authenticated', 'rls-admin@test.invalid'),
    (e1, 'authenticated', 'authenticated', 'rls-editor1@test.invalid'),
    (e2, 'authenticated', 'authenticated', 'rls-editor2@test.invalid'),
    (v,  'authenticated', 'authenticated', 'rls-viewer@test.invalid'),
    (d,  'authenticated', 'authenticated', 'rls-deactivated@test.invalid'),
    (n,  'authenticated', 'authenticated', 'rls-noprofile@test.invalid');
  insert into public.profiles (id, email, role, active) values
    (a,  'rls-admin@test.invalid',       'admin',  true),
    (e1, 'rls-editor1@test.invalid',     'editor', true),
    (e2, 'rls-editor2@test.invalid',     'editor', true),
    (v,  'rls-viewer@test.invalid',      'viewer', true),
    (d,  'rls-deactivated@test.invalid', 'editor', false);
  insert into public.cards (number, data, created_by) values
    (901, '{"name":"E1 Karte"}', e1),
    (902, '{"name":"E2 Karte"}', e2),
    (903, '{"name":"Admin Karte"}', a);
  insert into public.packs (name, created_by) values ('pack e1', e1), ('pack e2', e2);
  insert into public.print_jobs (id, owner_id, job)
    values ('00000000-0000-4000-8000-000000000001', e1, '{}');
  insert into storage.objects (bucket_id, name) values ('card-photos', 'test/fixture.jpg');

  -- ------------------------------------------------------------ structure
  perform pg_temp.chk('all public tables have RLS enabled', '0',
    $$select count(*)::text from pg_tables where schemaname = 'public' and not rowsecurity$$);
  perform pg_temp.chk('no public table without policies', '0',
    $$select count(*)::text from pg_tables t where t.schemaname = 'public'
      and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.tablename)$$);
  perform pg_temp.chk('storage.objects has RLS enabled', 'true',
    $$select relrowsecurity::text from pg_class where oid = 'storage.objects'::regclass$$);
  perform pg_temp.chk('bucket is private, 2 MB, jpeg/png only', '2097152|false|{image/jpeg,image/png}',
    $$select file_size_limit || '|' || public || '|' || allowed_mime_types::text from storage.buckets where id = 'card-photos'$$);
  perform pg_temp.chk('photo delete policy is limited to admins and editors', 'true',
    $$select exists (
      select 1 from pg_policies
      where schemaname = 'storage'
        and tablename = 'objects'
        and policyname = 'card_photos_delete'
        and cmd = 'DELETE'
        and roles @> array['authenticated']::name[]
        and qual ilike '%admin%'
        and qual ilike '%editor%'
    )::text$$);

  -- ------------------------------------------------------------ anon
  perform pg_temp.t('anon cannot read cards',    'err:42501', null, 'anon', 'select * from public.cards');
  perform pg_temp.t('anon cannot read profiles', 'err:42501', null, 'anon', 'select * from public.profiles');
  perform pg_temp.t('anon cannot read packs',    'err:42501', null, 'anon', 'select * from public.packs');
  perform pg_temp.t('anon cannot read settings', 'err:42501', null, 'anon', 'select * from public.settings');
  perform pg_temp.t('anon cannot read shared print queue', 'err:42501', null, 'anon', 'select * from public.shared_print_queue');
  perform pg_temp.t('anon cannot read editor access links', 'err:42501', null, 'anon', 'select * from public.editor_access_links');
  perform pg_temp.t('anon cannot read printer profiles', 'err:42501', null, 'anon', 'select * from public.printer_profiles');
  perform pg_temp.t('anon sees no photos',       'rows:0',    null, 'anon', $$select * from storage.objects where bucket_id = 'card-photos'$$);
  perform pg_temp.t('anon cannot call role helper', 'err:42501', null, 'anon', 'select public.current_app_role()');

  -- ------------------------------------------------------------ logged in but no profile
  perform pg_temp.t('no profile: no cards',    'rows:0',    n, 'authenticated', 'select * from public.cards');
  perform pg_temp.t('no profile: no settings', 'rows:0',    n, 'authenticated', 'select * from public.settings');
  perform pg_temp.t('no profile: no shared print queue', 'rows:0', n, 'authenticated', 'select * from public.shared_print_queue');
  perform pg_temp.t('no profile: cannot save shared print queue', 'err:42501', n, 'authenticated',
    $$insert into public.shared_print_queue (id, entries) values (1, '[]')$$);
  perform pg_temp.t('no profile: no printer profiles', 'rows:0', n, 'authenticated', 'select * from public.printer_profiles');
  perform pg_temp.t('no profile: no own profile row', 'rows:0', n, 'authenticated', 'select * from public.profiles');
  perform pg_temp.t('no profile: cannot insert card', 'err:42501', n, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (950, '{}', %L)$$, n));
  perform pg_temp.t('no profile: no photos',   'rows:0',    n, 'authenticated', $$select * from storage.objects where bucket_id = 'card-photos'$$);
  perform pg_temp.t('no profile: no print jobs', 'rows:0', n, 'authenticated', $$select * from public.print_jobs$$);
  perform pg_temp.t('no profile: cannot make itself admin', 'err:42501', n, 'authenticated',
    format($$insert into public.profiles (id, email, role) values (%L, 'x@test.invalid', 'admin')$$, n));

  -- ------------------------------------------------------------ deactivated editor
  perform pg_temp.t('deactivated: no cards',      'rows:0', d, 'authenticated', 'select * from public.cards');
  perform pg_temp.t('deactivated: cannot insert', 'err:42501', d, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (951, '{}', %L)$$, d));
  perform pg_temp.t('deactivated: cannot update', 'rows:0', d, 'authenticated', $$update public.cards set data = '{}' where number = 901$$);
  perform pg_temp.t('deactivated: cannot delete', 'rows:0', d, 'authenticated', $$delete from public.cards where number = 901$$);
  perform pg_temp.t('deactivated: no photos',     'rows:0', d, 'authenticated', $$select * from storage.objects where bucket_id = 'card-photos'$$);
  perform pg_temp.t('deactivated: no print jobs', 'rows:0', d, 'authenticated', $$select * from public.print_jobs$$);
  perform pg_temp.t('deactivated: no shared print queue', 'rows:0', d, 'authenticated', $$select * from public.shared_print_queue$$);
  perform pg_temp.t('deactivated: cannot save shared print queue', 'err:42501', d, 'authenticated',
    $$insert into public.shared_print_queue (id, entries) values (1, '[]')$$);

  -- ------------------------------------------------------------ viewer
  perform pg_temp.t('viewer reads all cards',  'rows:' || (ncards + 3), v, 'authenticated', 'select * from public.cards');
  perform pg_temp.t('viewer reads packs',      'rows:' || (npacks + 2), v, 'authenticated', 'select * from public.packs');
  perform pg_temp.t('viewer reads settings',   'rows:' || nsettings,    v, 'authenticated', 'select * from public.settings');
  perform pg_temp.t('viewer cannot read shared print queue', 'rows:0', v, 'authenticated', 'select * from public.shared_print_queue');
  perform pg_temp.t('viewer cannot save shared print queue', 'err:42501', v, 'authenticated',
    $$insert into public.shared_print_queue (id, entries) values (1, '[]')$$);
  perform pg_temp.t('viewer reads printer profiles', 'rows:0', v, 'authenticated', 'select * from public.printer_profiles');
  perform pg_temp.t('viewer cannot read another user print job', 'rows:0', v, 'authenticated',
    $$select * from public.print_jobs where owner_id = '00000000-0000-0000-0000-0000000000e1'$$);
  perform pg_temp.t('viewer inserts own print job', 'rows:1', v, 'authenticated',
    format($$insert into public.print_jobs (owner_id, job) values (%L, '{}')$$, v));
  perform pg_temp.t('viewer reads own print job', 'rows:1', v, 'authenticated',
    format($$select * from public.print_jobs where owner_id = %L$$, v));
  perform pg_temp.t('viewer deletes own print job', 'rows:1', v, 'authenticated',
    format($$delete from public.print_jobs where owner_id = %L$$, v));
  perform pg_temp.t('viewer sees only own profile', 'rows:1',           v, 'authenticated', 'select * from public.profiles');
  perform pg_temp.t('viewer cannot insert card', 'err:42501', v, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (952, '{}', %L)$$, v));
  perform pg_temp.t('viewer cannot update card', 'rows:0', v, 'authenticated', $$update public.cards set data = '{}' where number = 901$$);
  perform pg_temp.t('viewer cannot delete card', 'rows:0', v, 'authenticated', $$delete from public.cards where number = 901$$);
  perform pg_temp.t('viewer cannot insert pack', 'err:42501', v, 'authenticated',
    format($$insert into public.packs (name, created_by) values ('x', %L)$$, v));
  perform pg_temp.t('viewer cannot update pack', 'rows:0', v, 'authenticated', $$update public.packs set name = 'x'$$);
  perform pg_temp.t('viewer cannot delete pack', 'rows:0', v, 'authenticated', $$delete from public.packs$$);
  perform pg_temp.t('viewer cannot write settings', 'rows:0', v, 'authenticated', $$update public.settings set value = '{}'$$);
  perform pg_temp.t('viewer cannot insert settings', 'err:42501', v, 'authenticated', $$insert into public.settings (key, value) values ('v', '{}')$$);
  perform pg_temp.t('viewer cannot promote itself', 'rows:0', v, 'authenticated',
    format($$update public.profiles set role = 'admin' where id = %L$$, v));
  perform pg_temp.t('viewer can read photos (signed URLs)', 'rows:1', v, 'authenticated', $$select * from storage.objects where bucket_id = 'card-photos' and name = 'test/fixture.jpg'$$);
  perform pg_temp.t('viewer cannot upload photo', 'err:42501', v, 'authenticated', $$insert into storage.objects (bucket_id, name) values ('card-photos', 'v/x.jpg')$$);

  -- ------------------------------------------------------------ editor 1
  perform pg_temp.t('editor reads all cards', 'rows:' || (ncards + 3), e1, 'authenticated', 'select * from public.cards');
  perform pg_temp.t('editor sees only own profile', 'rows:1', e1, 'authenticated', 'select * from public.profiles');
  perform pg_temp.t('editor reads own print job', 'rows:1', e1, 'authenticated',
    format($$select * from public.print_jobs where owner_id = %L$$, e1));
  perform pg_temp.t('editor cannot read shared print queue', 'rows:0', e1, 'authenticated', 'select * from public.shared_print_queue');
  perform pg_temp.t('editor cannot save shared print queue', 'err:42501', e1, 'authenticated',
    $$insert into public.shared_print_queue (id, entries) values (1, '[]')$$);
  perform pg_temp.t('another editor cannot read print job', 'rows:0', e2, 'authenticated',
    format($$select * from public.print_jobs where owner_id = %L$$, e1));
  perform pg_temp.t('editor inserts own print job', 'rows:1', e1, 'authenticated',
    format($$insert into public.print_jobs (owner_id, job) values (%L, '{}')$$, e1));
  perform pg_temp.t('editor deletes own print job', 'rows:2', e1, 'authenticated',
    format($$delete from public.print_jobs where owner_id = %L$$, e1));
  perform pg_temp.t('editor inserts own card', 'rows:1', e1, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (904, '{}', %L)$$, e1));
  perform pg_temp.t('editor cannot insert card as someone else', 'err:42501', e1, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (905, '{}', %L)$$, e2));
  perform pg_temp.t('duplicate card number is rejected', 'err:23505', e1, 'authenticated',
    format($$insert into public.cards (number, data, created_by) values (904, '{}', %L)$$, e1));
  perform pg_temp.t('editor edits any card', 'rows:1', e1, 'authenticated', $$update public.cards set data = '{"name":"edited"}' where number = 902$$);
  perform pg_temp.t('editor tries to take over a card', 'rows:1', e1, 'authenticated',
    format($$update public.cards set created_by = %L where number = 902$$, e1));
  perform pg_temp.chk('...but created_by stays unchanged (trigger)', e2::text, $$select created_by::text from public.cards where number = 902$$);
  perform pg_temp.t('editor cannot delete foreign card', 'rows:0', e1, 'authenticated', $$delete from public.cards where number = 902$$);
  perform pg_temp.t('editor deletes own card', 'rows:1', e1, 'authenticated', $$delete from public.cards where number = 901$$);
  perform pg_temp.t('editor cannot change own role', 'rows:0', e1, 'authenticated',
    format($$update public.profiles set role = 'admin' where id = %L$$, e1));
  perform pg_temp.t('editor cannot create profiles', 'err:42501', e1, 'authenticated',
    format($$insert into public.profiles (id, email, role) values (%L, 'n@test.invalid', 'editor')$$, n));
  perform pg_temp.t('editor writes settings', 'rows:1', e1, 'authenticated', $$update public.settings set value = value where key = 'calculator'$$);
  perform pg_temp.t('editor inserts setting', 'rows:1', e1, 'authenticated', $$insert into public.settings (key, value) values ('rls-test', '{}')$$);
  perform pg_temp.t('editor inserts printer profile', 'rows:1', e1, 'authenticated',
    $$insert into public.printer_profiles (name) values ('rls-test-printer')$$);
  perform pg_temp.t('editor cannot delete settings', 'rows:0', e1, 'authenticated', $$delete from public.settings where key = 'rls-test'$$);
  perform pg_temp.t('editor inserts own pack', 'rows:1', e1, 'authenticated',
    format($$insert into public.packs (name, created_by) values ('mine', %L)$$, e1));
  perform pg_temp.t('editor edits any pack', 'rows:1', e1, 'authenticated', $$update public.packs set name = 'renamed' where name = 'pack e2'$$);
  perform pg_temp.t('editor cannot delete foreign pack', 'rows:0', e1, 'authenticated', $$delete from public.packs where name = 'renamed'$$);
  perform pg_temp.t('editor deletes own pack', 'rows:1', e1, 'authenticated', $$delete from public.packs where name = 'pack e1'$$);
  perform pg_temp.t('editor uploads photo', 'rows:1', e1, 'authenticated', $$insert into storage.objects (bucket_id, name) values ('card-photos', 'e1/x.jpg')$$);
  perform pg_temp.t('editor uploads to another bucket', 'err:42501', e1, 'authenticated', $$insert into storage.objects (bucket_id, name) values ('other', 'e1/x.jpg')$$);

  -- ------------------------------------------------------------ admin
  perform pg_temp.t('admin reads all profiles', 'rows:' || (nprofiles + 5), a, 'authenticated', 'select * from public.profiles');
  perform pg_temp.t('admin changes a role', 'rows:1', a, 'authenticated', format($$update public.profiles set role = 'editor' where id = %L$$, v));
  perform pg_temp.t('admin deactivates a user', 'rows:1', a, 'authenticated', format($$update public.profiles set active = false where id = %L$$, v));
  perform pg_temp.t('deactivated former viewer is locked out at once', 'rows:0', v, 'authenticated', 'select * from public.cards');
  perform pg_temp.t('admin creates a profile', 'rows:1', a, 'authenticated',
    format($$insert into public.profiles (id, email, role) values (%L, 'rls-noprofile@test.invalid', 'viewer')$$, n));
  perform pg_temp.t('admin saves shared print queue', 'rows:1', a, 'authenticated',
    $$insert into public.shared_print_queue (id, entries) values (1, '[]')$$);
  perform pg_temp.t('viewer cannot update shared print queue', 'rows:0', v, 'authenticated',
    $$update public.shared_print_queue set entries = '[]'$$);
  perform pg_temp.t('editor cannot update shared print queue', 'rows:0', e1, 'authenticated',
    $$update public.shared_print_queue set entries = '[]'$$);
  perform pg_temp.t('deactivated user cannot update shared print queue', 'rows:0', d, 'authenticated',
    $$update public.shared_print_queue set entries = '[]'$$);
  perform pg_temp.t('admin reads shared print queue', 'rows:1', a, 'authenticated',
    $$select * from public.shared_print_queue$$);
  perform pg_temp.t('admin updates shared print queue', 'rows:1', a, 'authenticated',
    $$update public.shared_print_queue set entries = '[{"cardId":"00000000-0000-4000-8000-000000000001","cardType":"special","copies":2}]'$$);
  perform pg_temp.t('admin deletes any card', 'rows:1', a, 'authenticated', $$delete from public.cards where number = 902$$);
  perform pg_temp.t('admin deletes any pack', 'rows:1', a, 'authenticated', $$delete from public.packs where name = 'renamed'$$);
  perform pg_temp.t('admin deletes settings', 'rows:1', a, 'authenticated', $$delete from public.settings where key = 'rls-test'$$);
  perform pg_temp.t('admin deletes printer profile', 'rows:1', a, 'authenticated',
    $$delete from public.printer_profiles where name = 'rls-test-printer'$$);

  -- ------------------------------------------------------------ report (always rolls back)
  select count(*) into total from cases;
  select string_agg(
    format(E'  - %s: expected %s, got %s', c.name, c.expect, coalesce(c.got, 'NULL')),
    E'\n' order by c.n
  )
    into bad from cases c where c.got is distinct from c.expect;
  if bad is null then
    raise exception using
      errcode = 'ZX001',
      message = format('RLS TESTS PASSED: %s/%s (fixtures rolled back)', total, total);
  else
    raise exception E'RLS TESTS FAILED:\n%', bad;
  end if;
  exception
    when sqlstate 'ZX001' then
      raise notice '%', sqlerrm;
  end;
end
$test$;
