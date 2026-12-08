create table public.editor_access_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label text not null check (length(btrim(label)) between 1 and 80),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table public.editor_access_links enable row level security;
revoke all on public.editor_access_links from public, anon, authenticated;
grant all on public.editor_access_links to service_role;

create policy editor_access_links_service_role on public.editor_access_links
  for all to service_role
  using (true)
  with check (true);
