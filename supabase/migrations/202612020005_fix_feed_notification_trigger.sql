-- Final trigger body: branch-specific NEW fields avoid resolving a missing record field.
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
