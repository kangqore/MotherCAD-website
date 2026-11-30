-- MotherCAD community: pictures and videos on posts. Run once, after community.sql.
-- Files go to a public storage bucket "community", each member writing only inside a folder named
-- after their own account id. Posts list their files in a "media" column (at most 4).

alter table public.community_posts
  add column media jsonb not null default '[]'::jsonb
  check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 4);

grant insert (media) on public.community_posts to authenticated;
grant update (media) on public.community_posts to authenticated;

-- Public bucket: anyone can view; 50 MB per file; pictures and common video formats only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', true, 52428800,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy "community media: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Supabase must be able to see a file to delete it, so members can also read their own folder.
create policy "community media: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "community media: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);
