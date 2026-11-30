-- MotherCAD community: usernames, anonymous mode, private profiles, company/designation and social links.
-- Run once, after community-profiles.sql.
--
-- Privacy is enforced here, not in the website:
--  * Other people read profiles only through the view community_public_profiles, which blanks what a member
--    chose to hide. The table itself is readable only by its owner (and MotherCAD's server).
--  * Anonymous: name, photo, banner, username and everything else are hidden from other members, and the
--    member's posts and replies show "Anonymous member". MotherCAD still knows who it is (author_id and the
--    private profile stay on the server).
--  * Private: other members see only the name, photo and username; bio, company, links etc. are hidden.
--  * Username: lower-case letters, digits and _ (3–20). The first choice is free; after that it can change
--    again only 90 days after the previous change.

alter table public.community_profiles
  add column username            text unique check (username is null or username ~ '^[a-z0-9_]{3,20}$'),
  add column username_changed_at timestamptz,
  add column anonymous           boolean not null default false,
  add column private             boolean not null default false,
  add column company             text not null default '' check (length(company) <= 60),
  add column designation         text not null default '' check (length(designation) <= 60),
  add column socials             jsonb not null default '{}'::jsonb
    check (jsonb_typeof(socials) = 'object' and length(socials::text) <= 1500);

grant insert (username, anonymous, private, company, designation, socials),
      update (username, anonymous, private, company, designation, socials)
  on public.community_profiles to authenticated;

-- only the owner reads the table directly; everyone else uses the view below
drop policy "community profiles: anyone reads" on public.community_profiles;
revoke select on public.community_profiles from anon;
create policy "community profiles: read own" on public.community_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

-- usernames: tidy, check reserved names, and allow a change only 90 days after the previous change
create function public.community_username_rules() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.username is not null then
    new.username := lower(trim(new.username));
    if new.username = '' then new.username := null; end if;
  end if;
  if new.username in ('admin', 'administrator', 'mothercad', 'kangqore', 'support', 'help', 'moderator', 'mod',
                      'staff', 'official', 'system', 'root', 'anonymous', 'null', 'undefined', 'me', 'settings') then
    raise exception 'That username is reserved. Choose another.';
  end if;
  if tg_op = 'UPDATE' and new.username is distinct from old.username then
    if old.username is not null and old.username_changed_at is not null
       and now() < old.username_changed_at + interval '90 days' then
      raise exception 'You can change your username again on %.', to_char(old.username_changed_at + interval '90 days', 'DD Mon YYYY');
    end if;
    new.username_changed_at := now();
  elsif tg_op = 'INSERT' and new.username is not null then
    new.username_changed_at := now();
  end if;
  return new;
end $$;
create trigger community_username_rules before insert or update on public.community_profiles
  for each row execute function public.community_username_rules();

-- what other people may see
create view public.community_public_profiles as
select
  p.user_id,
  p.anonymous,
  p.private,
  case when p.anonymous then null else pr.full_name end as full_name,
  case when p.anonymous then null else p.username end as username,
  case when p.anonymous then null else p.avatar_url end as avatar_url,
  case when p.anonymous or p.private then null else p.banner_url end as banner_url,
  case when p.anonymous or p.private then '' else p.bio end as bio,
  case when p.anonymous or p.private then '' else p.location end as location,
  case when p.anonymous or p.private then '' else p.website end as website,
  case when p.anonymous or p.private then '' else p.company end as company,
  case when p.anonymous or p.private then '' else p.designation end as designation,
  case when p.anonymous or p.private then '{}'::jsonb else p.socials end as socials,
  case when p.anonymous then null else (select u.created_at from auth.users u where u.id = p.user_id) end as joined_at
from public.community_profiles p
left join public.profiles pr on pr.id = p.user_id;
-- the view runs with its owner's rights (it reads the private profile for the name only, and blanks the rest)
alter view public.community_public_profiles owner to postgres;
grant select on public.community_public_profiles to anon, authenticated, service_role;

-- the name shown on posts and replies follows the anonymous switch
create or replace function public.community_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.community_profiles c where c.user_id = new.author_id and c.anonymous) then
    new.author_name := 'Anonymous member';
  else
    new.author_name := coalesce((select full_name from public.profiles where id = new.author_id), 'MotherCAD member');
  end if;
  return new;
end $$;

create or replace function public.community_rename_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.community_profiles c where c.user_id = new.id and c.anonymous) then return null; end if;
  update public.community_posts set author_name = new.full_name where author_id = new.id;
  update public.community_replies set author_name = new.full_name where author_id = new.id;
  return null;
end $$;

create function public.community_anonymous_switch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare shown text;
begin
  if tg_op = 'UPDATE' and new.anonymous is not distinct from old.anonymous then return null; end if;
  if not new.anonymous and tg_op = 'INSERT' then return null; end if;
  shown := case when new.anonymous then 'Anonymous member'
                else coalesce((select full_name from public.profiles where id = new.user_id), 'MotherCAD member') end;
  update public.community_posts set author_name = shown where author_id = new.user_id;
  update public.community_replies set author_name = shown where author_id = new.user_id;
  return null;
end $$;
create trigger community_anonymous_switch after insert or update of anonymous on public.community_profiles
  for each row execute function public.community_anonymous_switch();
