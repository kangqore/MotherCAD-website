-- MotherCAD community: public profile extras (photo, banner, bio, location, website), like X.
-- The private account profile (email, phone, employee number…) stays in public.profiles, readable only by its
-- owner. These extras are public on purpose: they show on posts and profile pages. Run once.

create table public.community_profiles (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  avatar_url text check (avatar_url is null or length(avatar_url) <= 500),
  banner_url text check (banner_url is null or length(banner_url) <= 500),
  bio        text not null default '' check (length(bio) <= 160),
  location   text not null default '' check (length(location) <= 30),
  website    text not null default '' check (length(website) <= 100),
  updated_at timestamptz not null default now()
);

alter table public.community_profiles enable row level security;
create policy "community profiles: anyone reads" on public.community_profiles for select to anon, authenticated using (true);
create policy "community profiles: create own" on public.community_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "community profiles: edit own" on public.community_profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.community_profiles from anon, authenticated;
grant select on public.community_profiles to anon, authenticated;
grant insert (avatar_url, banner_url, bio, location, website), update (avatar_url, banner_url, bio, location, website)
  on public.community_profiles to authenticated;
grant select, insert, update, delete on public.community_profiles to service_role;

create function public.community_profiles_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger community_profiles_touch before update on public.community_profiles
  for each row execute function public.community_profiles_touch();

-- When someone changes their name (Edit profile, or My profile in the app), their community posts and
-- replies show the new name too.
create function public.community_rename_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.community_posts set author_name = new.full_name where author_id = new.id;
  update public.community_replies set author_name = new.full_name where author_id = new.id;
  return null;
end $$;
create trigger profiles_community_name after update of full_name on public.profiles
  for each row when (old.full_name is distinct from new.full_name)
  execute function public.community_rename_author();
