-- Private bucket for card photos: max 2 MB, JPEG/PNG only, access via signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-photos', 'card-photos', false, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png'];

-- storage.objects already has RLS enabled by Supabase. Policies are tied to roles.
-- Read (needed to create signed URLs): every active role.
create policy card_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'card-photos'
    and (select public.current_app_role()) in ('admin', 'editor', 'viewer')
  );
-- Upload and replace: admin and editor.
create policy card_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'card-photos'
    and (select public.current_app_role()) in ('admin', 'editor')
  );
create policy card_photos_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'card-photos'
    and (select public.current_app_role()) in ('admin', 'editor')
  )
  with check (
    bucket_id = 'card-photos'
    and (select public.current_app_role()) in ('admin', 'editor')
  );
-- Delete: editors may edit every card, so they may also remove replaced photos.
create policy card_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'card-photos'
    and (select public.current_app_role()) in ('admin', 'editor')
  );
