create table public.shared_print_queue (
  id smallint primary key default 1 check (id = 1),
  entries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);

create trigger shared_print_queue_touch
  before update on public.shared_print_queue
  for each row execute function public.touch_row();

alter table public.shared_print_queue enable row level security;
revoke all on public.shared_print_queue from anon;
grant select, insert, update on public.shared_print_queue to authenticated;

create policy shared_print_queue_select_admin on public.shared_print_queue
  for select to authenticated
  using ((select public.current_app_role()) = 'admin');

create policy shared_print_queue_insert_admin on public.shared_print_queue
  for insert to authenticated
  with check ((select public.current_app_role()) = 'admin');

create policy shared_print_queue_update_admin on public.shared_print_queue
  for update to authenticated
  using ((select public.current_app_role()) = 'admin')
  with check ((select public.current_app_role()) = 'admin');
