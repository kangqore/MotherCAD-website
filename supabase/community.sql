-- MotherCAD community: posts (questions, problems, feature requests, feedback, short posts),
-- answers/replies, and up/down votes. Anyone can read; signed-in MotherCAD accounts can write.
-- Run once on the accounts server (Supabase SQL editor, or `npx supabase db push --remote`).

-- ---------------------------------------------------------------- posts
create table public.community_posts (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null default auth.uid() references auth.users on delete cascade,
  author_name    text not null default '',            -- filled from profiles by a trigger
  type           text not null check (type in ('post', 'question', 'problem', 'feature', 'feedback')),
  title          text check (title is null or length(trim(title)) between 3 and 200),
  body           text not null check (length(trim(body)) between 1 and 10000),
  tags           text[] not null default '{}' check (cardinality(tags) <= 5),
  score          int not null default 0,              -- kept by triggers, never by users
  reply_count    int not null default 0,              -- kept by triggers
  accepted_reply uuid,                                -- the author marks the best answer
  created_at     timestamptz not null default now(),
  edited_at      timestamptz,
  -- short "post"s (X-style) need no title; everything else does
  constraint community_posts_title check (type = 'post' or title is not null)
);
create index community_posts_new on public.community_posts (created_at desc);
create index community_posts_type on public.community_posts (type, created_at desc);
create index community_posts_tags on public.community_posts using gin (tags);

-- ---------------------------------------------------------------- replies
create table public.community_replies (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.community_posts on delete cascade,
  author_id   uuid not null default auth.uid() references auth.users on delete cascade,
  author_name text not null default '',
  body        text not null check (length(trim(body)) between 1 and 10000),
  score       int not null default 0,
  created_at  timestamptz not null default now(),
  edited_at   timestamptz
);
create index community_replies_post on public.community_replies (post_id, created_at);

alter table public.community_posts
  add constraint community_posts_accepted foreign key (accepted_reply) references public.community_replies on delete set null;

-- ---------------------------------------------------------------- votes
create table public.community_votes (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  target_type text not null check (target_type in ('post', 'reply')),
  target_id   uuid not null,
  value       smallint not null check (value in (-1, 1)),
  created_at  timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- ---------------------------------------------------------------- security
alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;
alter table public.community_votes enable row level security;

create policy "posts: anyone reads" on public.community_posts for select to anon, authenticated using (true);
create policy "posts: write own" on public.community_posts for insert to authenticated with check ((select auth.uid()) = author_id);
create policy "posts: edit own" on public.community_posts for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
create policy "posts: delete own" on public.community_posts for delete to authenticated using ((select auth.uid()) = author_id);

create policy "replies: anyone reads" on public.community_replies for select to anon, authenticated using (true);
create policy "replies: write own" on public.community_replies for insert to authenticated with check ((select auth.uid()) = author_id);
create policy "replies: edit own" on public.community_replies for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
create policy "replies: delete own" on public.community_replies for delete to authenticated using ((select auth.uid()) = author_id);

create policy "votes: read own" on public.community_votes for select to authenticated using ((select auth.uid()) = user_id);
create policy "votes: cast own" on public.community_votes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "votes: change own" on public.community_votes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "votes: remove own" on public.community_votes for delete to authenticated using ((select auth.uid()) = user_id);

-- Users never write score, reply_count, author_name or dates themselves.
revoke all on public.community_posts, public.community_replies, public.community_votes from anon, authenticated;
grant select on public.community_posts, public.community_replies to anon, authenticated;
grant insert (type, title, body, tags) on public.community_posts to authenticated;
grant update (title, body, tags, accepted_reply) on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
grant insert (post_id, body) on public.community_replies to authenticated;
grant update (body) on public.community_replies to authenticated;
grant delete on public.community_replies to authenticated;
-- upsert (Prefer: resolution=merge-duplicates) sets every sent column, so all three need update rights
grant select, insert (target_type, target_id, value), update (target_type, target_id, value), delete on public.community_votes to authenticated;

-- ---------------------------------------------------------------- triggers
-- Author name comes from the profile, so nobody can post as someone else.
create function public.community_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.author_name := coalesce((select full_name from public.profiles where id = new.author_id), 'MotherCAD member');
  return new;
end $$;
create trigger community_posts_author before insert on public.community_posts
  for each row execute function public.community_author();
create trigger community_replies_author before insert on public.community_replies
  for each row execute function public.community_author();

create function public.community_edited() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- replies have no title, so look at it only for posts (plpgsql does not short-circuit "and")
  if new.body is distinct from old.body then
    new.edited_at := now();
  elsif tg_table_name = 'community_posts' then
    if new.title is distinct from old.title then
      new.edited_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger community_posts_edited before update on public.community_posts
  for each row execute function public.community_edited();
create trigger community_replies_edited before update on public.community_replies
  for each row execute function public.community_edited();

-- Only an answer to this post can be accepted.
create function public.community_check_accepted() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.accepted_reply is not null and not exists
     (select 1 from public.community_replies r where r.id = new.accepted_reply and r.post_id = new.id) then
    raise exception 'That answer belongs to another post';
  end if;
  return new;
end $$;
create trigger community_posts_accepted before update of accepted_reply on public.community_posts
  for each row execute function public.community_check_accepted();

create function public.community_reply_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_posts set reply_count = reply_count + 1 where id = new.post_id;
  else
    update public.community_posts set reply_count = greatest(reply_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
create trigger community_replies_count after insert or delete on public.community_replies
  for each row execute function public.community_reply_count();

create function public.community_score() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d int := coalesce(case when tg_op <> 'DELETE' then new.value end, 0) - coalesce(case when tg_op <> 'INSERT' then old.value end, 0);
  t text := coalesce(new.target_type, old.target_type);
  i uuid := coalesce(new.target_id, old.target_id);
begin
  if t = 'post' then
    update public.community_posts set score = score + d where id = i;
  else
    update public.community_replies set score = score + d where id = i;
  end if;
  return null;
end $$;
create trigger community_votes_score after insert or update or delete on public.community_votes
  for each row execute function public.community_score();
