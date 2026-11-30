-- MotherCAD community: member-made communities (like subreddits), e.g. c/fiber-lasers, c/jewellery.
-- Anyone can read; signed-in members can start one, join and leave, and post inside the ones they joined.
-- Run once, after community.sql and community-media.sql.

create table public.community_groups (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  name         text not null check (length(trim(name)) between 3 and 60),
  description  text not null default '' check (length(description) <= 300),
  created_by   uuid not null default auth.uid() references auth.users on delete cascade,
  member_count int not null default 0,               -- kept by triggers
  created_at   timestamptz not null default now()
);
create index community_groups_popular on public.community_groups (member_count desc);

create table public.community_members (
  group_id  uuid not null references public.community_groups on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index community_members_user on public.community_members (user_id);

alter table public.community_posts add column group_id uuid references public.community_groups on delete set null;
create index community_posts_group on public.community_posts (group_id, created_at desc);

-- ---------------------------------------------------------------- security
alter table public.community_groups enable row level security;
alter table public.community_members enable row level security;

create policy "groups: anyone reads" on public.community_groups for select to anon, authenticated using (true);
create policy "groups: start own" on public.community_groups for insert to authenticated with check ((select auth.uid()) = created_by);
create policy "groups: edit own" on public.community_groups for update to authenticated
  using ((select auth.uid()) = created_by) with check ((select auth.uid()) = created_by);
create policy "groups: delete own" on public.community_groups for delete to authenticated using ((select auth.uid()) = created_by);

create policy "members: anyone reads" on public.community_members for select to anon, authenticated using (true);
create policy "members: join" on public.community_members for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "members: leave" on public.community_members for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.community_groups, public.community_members from anon, authenticated;
grant select on public.community_groups, public.community_members to anon, authenticated;
grant insert (slug, name, description) on public.community_groups to authenticated;
grant update (name, description) on public.community_groups to authenticated;
grant delete on public.community_groups to authenticated;
grant insert (group_id), delete on public.community_members to authenticated;

-- Posting into a community needs membership. (Posts outside any community stay open to every member.)
grant insert (group_id) on public.community_posts to authenticated;
drop policy "posts: write own" on public.community_posts;
create policy "posts: write own" on public.community_posts for insert to authenticated
  with check ((select auth.uid()) = author_id and (group_id is null or exists (
    select 1 from public.community_members m where m.group_id = community_posts.group_id and m.user_id = (select auth.uid()))));

-- ---------------------------------------------------------------- triggers
create function public.community_member_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_groups set member_count = member_count + 1 where id = new.group_id;
  else
    update public.community_groups set member_count = greatest(member_count - 1, 0) where id = old.group_id;
  end if;
  return null;
end $$;
create trigger community_members_count after insert or delete on public.community_members
  for each row execute function public.community_member_count();

-- whoever starts a community is its first member
create function public.community_group_founder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.community_members (group_id, user_id) values (new.id, new.created_by);
  return null;
end $$;
create trigger community_groups_founder after insert on public.community_groups
  for each row execute function public.community_group_founder();
