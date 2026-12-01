create table public.printer_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) > 0),
  back_offset_x_mm numeric(6, 1) not null default 0,
  back_offset_y_mm numeric(6, 1) not null default 0,
  back_scale_percent numeric(5, 1) not null default 100,
  flip_edge text not null default 'long' check (flip_edge in ('long', 'short')),
  gap_mm numeric(5, 1) not null default 3 check (gap_mm between 0 and 3),
  constraint printer_profiles_offset_x_check check (back_offset_x_mm between -10 and 10),
  constraint printer_profiles_offset_y_check check (back_offset_y_mm between -10 and 10),
  constraint printer_profiles_scale_check check (back_scale_percent between 80 and 120)
);

alter table public.printer_profiles enable row level security;
revoke all on public.printer_profiles from anon;

create policy printer_profiles_select on public.printer_profiles
  for select to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor', 'viewer'));
create policy printer_profiles_insert on public.printer_profiles
  for insert to authenticated
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy printer_profiles_update on public.printer_profiles
  for update to authenticated
  using ((select public.current_app_role()) in ('admin', 'editor'))
  with check ((select public.current_app_role()) in ('admin', 'editor'));
create policy printer_profiles_delete on public.printer_profiles
  for delete to authenticated
  using ((select public.current_app_role()) = 'admin');
