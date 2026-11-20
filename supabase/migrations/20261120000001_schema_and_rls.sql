-- Lehrerkarten Builder: schema, helper functions and Row Level Security.
-- Every table in schema public has RLS enabled and explicit policies.

create type public.app_role as enum ('admin', 'editor', 'viewer');

-- ---------------------------------------------------------------- profiles
-- One row per auth user. There is NO sign-up trigger on purpose: only an admin
-- (service role, via /admin or scripts/create-admin.mjs) creates the profile row.
-- A user without a profile row (or with active = false) has no access at all.
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text,
  role         public.app_role not null default 'viewer',
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Role of the calling user, null when not logged in, without profile or deactivated.
-- SECURITY DEFINER so it can read profiles without recursing into profiles' own RLS.
create function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.active
$$;

revoke all on function public.current_app_role() from public, anon;
grant execute on function public.current_app_role() to authenticated;

-- ---------------------------------------------------------------- cards
create table public.cards (
  id          uuid primary key default gen_random_uuid(),
  number      integer not null check (number between 1 and 999),
  data        jsonb not null default '{}'::jsonb,
  photo_path  text,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index cards_number_key on public.cards (number);
create index cards_created_by_idx on public.cards (created_by);

-- ---------------------------------------------------------------- packs
create table public.packs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  data        jsonb not null default '{}'::jsonb,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index packs_created_by_idx on public.packs (created_by);

-- ---------------------------------------------------------------- settings
create table public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);

-- ---------------------------------------------------------------- triggers
create function public.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  if tg_table_name in ('cards', 'packs') then
    -- ownership and creation time can never be rewritten by an update
    new.created_by = old.created_by;
    new.created_at = old.created_at;
  end if;
  return new;
end
$$;

create trigger cards_touch    before update on public.cards    for each row execute function public.touch_row();
create trigger packs_touch    before update on public.packs    for each row execute function public.touch_row();
create trigger settings_touch before update on public.settings for each row execute function public.touch_row();

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.cards    enable row level security;
alter table public.packs    enable row level security;
alter table public.settings enable row level security;

-- no anonymous access to anything
revoke all on public.profiles, public.cards, public.packs, public.settings from anon;

-- profiles: everyone reads their own row, admins read and manage all rows
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_select_admin on public.profiles
  for select to authenticated
  using ((select public.current_app_role()) = 'admin');
create policy profiles_insert_admin on public.profiles
  for insert to authenticated
  with check ((select public.current_app_role()) = 'admin');
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using ((select public.current_app_role()) = 'admin')
  with check ((select public.current_app_role()) = 'admin');
create policy profiles_delete_admin on public.profiles
  for delete to authenticated
  using ((select public.current_app_role()) = 'admin');

-- cards: all roles read; admin + editor create and edit any card;
-- delete: admin any card, editor only own cards; viewer never writes
create policy cards_select on public.cards
  for select to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor', 'viewer'));
create policy cards_insert on public.cards
  for insert to authenticated
  with check (
    (select public.current_app_role()) in ('admin', 'editor')
    and created_by = (select auth.uid())
  );
create policy cards_update on public.cards
  for update to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor'))
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy cards_delete on public.cards
  for delete to authenticated
  using (
    (select public.current_app_role()) = 'admin'
    or ((select public.current_app_role()) = 'editor' and created_by = (select auth.uid()))
  );

-- packs: same rules as cards
create policy packs_select on public.packs
  for select to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor', 'viewer'));
create policy packs_insert on public.packs
  for insert to authenticated
  with check (
    (select public.current_app_role()) in ('admin', 'editor')
    and created_by = (select auth.uid())
  );
create policy packs_update on public.packs
  for update to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor'))
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy packs_delete on public.packs
  for delete to authenticated
  using (
    (select public.current_app_role()) = 'admin'
    or ((select public.current_app_role()) = 'editor' and created_by = (select auth.uid()))
  );

-- settings: all roles read, admin + editor write
create policy settings_select on public.settings
  for select to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor', 'viewer'));
create policy settings_insert on public.settings
  for insert to authenticated
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy settings_update on public.settings
  for update to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor'))
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy settings_delete on public.settings
  for delete to authenticated
  using ((select public.current_app_role()) = 'admin');
