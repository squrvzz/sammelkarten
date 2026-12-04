alter table public.printer_profiles
  add column back_scale_y_percent numeric(5, 1) not null default 100,
  add constraint printer_profiles_scale_y_check check (back_scale_y_percent between 80 and 120);
