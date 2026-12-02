create table public.print_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  job jsonb not null,
  created_at timestamptz not null default now()
);

create index print_jobs_owner_created_at_idx on public.print_jobs (owner_id, created_at);

alter table public.print_jobs enable row level security;
revoke all on public.print_jobs from anon;
grant select, insert, delete on public.print_jobs to authenticated;

create policy print_jobs_select_own on public.print_jobs
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    and (select public.current_app_role()) in ('admin', 'editor', 'viewer')
  );

create policy print_jobs_insert_own on public.print_jobs
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select public.current_app_role()) in ('admin', 'editor', 'viewer')
  );

create policy print_jobs_delete_own on public.print_jobs
  for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and (select public.current_app_role()) in ('admin', 'editor', 'viewer')
  );
