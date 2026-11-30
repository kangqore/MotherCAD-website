-- MotherCAD community: following members ("Pages to follow"). Anyone can see who follows whom (counts on
-- profiles); members follow and unfollow only as themselves.
create table public.community_follows (
  follower_id uuid not null default auth.uid() references auth.users on delete cascade,
  followee_id uuid not null references auth.users on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index community_follows_followee on public.community_follows (followee_id);

alter table public.community_follows enable row level security;
create policy "follows: anyone reads" on public.community_follows for select to anon, authenticated using (true);
create policy "follows: follow as yourself" on public.community_follows for insert to authenticated with check ((select auth.uid()) = follower_id);
create policy "follows: unfollow as yourself" on public.community_follows for delete to authenticated using ((select auth.uid()) = follower_id);

revoke all on public.community_follows from anon, authenticated;
grant select on public.community_follows to anon, authenticated;
grant insert (followee_id), delete on public.community_follows to authenticated;
grant select, insert, update, delete on public.community_follows to service_role;
