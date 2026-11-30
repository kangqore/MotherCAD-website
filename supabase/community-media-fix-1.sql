-- Fix: members could not list or delete their own uploaded files (Supabase needs a "read" rule to
-- find a file before deleting it). Run once, after community-media.sql.
create policy "community media: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);
