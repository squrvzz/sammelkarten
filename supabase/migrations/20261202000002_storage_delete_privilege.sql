-- Deletion is restricted to admins and editors by card_photos_delete RLS.
grant delete on storage.objects to authenticated;
