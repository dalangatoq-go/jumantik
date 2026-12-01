create table if not exists public.feed_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  comment_id uuid references public.feed_comments(id) on delete cascade,
  kind text not null check (kind in ('like','comment','reply')),
  created_at timestamptz not null default now(), read_at timestamptz
);
create index if not exists feed_notifications_recipient_idx on public.feed_notifications(recipient_id,created_at desc);
alter table public.feed_notifications enable row level security;
drop policy if exists feed_notifications_read_self on public.feed_notifications;
create policy feed_notifications_read_self on public.feed_notifications for select to authenticated using (recipient_id=(select auth.uid()));
drop policy if exists feed_notifications_update_self on public.feed_notifications;
create policy feed_notifications_update_self on public.feed_notifications for update to authenticated using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()));
revoke all on public.feed_notifications from anon, public;
grant select on public.feed_notifications to authenticated;
grant update(read_at) on public.feed_notifications to authenticated;

create or replace function private.feed_notify_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_recipient uuid; v_kind text;
begin
  if tg_table_name='feed_reactions' then
    select author_id into v_recipient from public.feed_posts where id=new.post_id;
    if v_recipient is not null and v_recipient<>new.user_id then
      insert into public.feed_notifications(recipient_id,actor_id,post_id,kind) values(v_recipient,new.user_id,new.post_id,'like');
    end if;
  elsif tg_table_name='feed_comments' then
    if new.parent_id is not null then
      select author_id into v_recipient from public.feed_comments where id=new.parent_id;
      v_kind:='reply';
    else
      select author_id into v_recipient from public.feed_posts where id=new.post_id;
      v_kind:='comment';
    end if;
    if v_recipient is not null and v_recipient<>new.author_id then
      insert into public.feed_notifications(recipient_id,actor_id,post_id,comment_id,kind) values(v_recipient,new.author_id,new.post_id,new.id,v_kind);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists feed_reaction_notify on public.feed_reactions;
create trigger feed_reaction_notify after insert on public.feed_reactions for each row execute function private.feed_notify_activity();
drop trigger if exists feed_comment_notify on public.feed_comments;
create trigger feed_comment_notify after insert on public.feed_comments for each row execute function private.feed_notify_activity();

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='feed_notifications') then
    alter publication supabase_realtime add table public.feed_notifications;
  end if;
end $$;
