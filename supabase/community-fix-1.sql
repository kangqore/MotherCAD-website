-- Fix: voting on answers failed ("record new has no field title"). Run once.
create or replace function public.community_edited() returns trigger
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
