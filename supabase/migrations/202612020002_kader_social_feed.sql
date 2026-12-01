-- Jumantik Warakas: social feed for Kader and their assigned coordinator team.
-- Applied to Supabase project wkldfxdehvqkxoyvwuzp.

create or replace function private.feed_team_id(p_uid uuid)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v_role text; v_team bigint;
begin
  if p_uid is null then return null; end if;
  select role into v_role from public.profiles where id=p_uid and aktif;
  if v_role='kader' then
    select koordinator_wilayah_id into v_team from public.profile_kader where profile_id=p_uid;
  elsif v_role='koordinator' then
    select id into v_team from public.koordinator_wilayah where profile_id=p_uid and status='Aktif';
  end if;
  return v_team;
end;
$$;

create or replace function private.feed_can_access(p_team_id bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
     and (coalesce(private.is_admin(),false)
          or private.feed_team_id((select auth.uid())) = p_team_id);
$$;

create table if not exists public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  team_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  content text not null default '', media_urls text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), edited_at timestamptz,
  constraint feed_posts_content_length check (char_length(content)<=5000),
  constraint feed_posts_media_limit check (cardinality(media_urls)<=4),
  constraint feed_posts_not_empty check (length(btrim(content))>0 or cardinality(media_urls)>0)
);

create table if not exists public.feed_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  team_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  parent_id uuid, content text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint feed_comments_content_length check (char_length(content) between 1 and 1000),
  constraint feed_comments_id_post_unique unique (id,post_id),
  constraint feed_comments_parent_same_post foreign key (parent_id,post_id)
    references public.feed_comments(id,post_id) on delete cascade
);

create table if not exists public.feed_reactions (
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  reaction text not null default 'like' check (reaction in ('like','love','care','wow','sad','angry')),
  created_at timestamptz not null default now(), primary key (post_id,user_id)
);

create table if not exists public.feed_shares (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.feed_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  team_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  reason text not null default 'other', details text,
  status text not null default 'open' check (status in ('open','reviewed','dismissed','actioned')),
  created_at timestamptz not null default now(), unique(post_id,reporter_id)
);

create index if not exists feed_posts_team_created_idx on public.feed_posts(team_id,created_at desc,id desc);
create index if not exists feed_comments_post_created_idx on public.feed_comments(post_id,created_at asc);
create index if not exists feed_reactions_post_idx on public.feed_reactions(post_id);
create index if not exists feed_shares_post_idx on public.feed_shares(post_id);
create index if not exists feed_reports_status_idx on public.feed_reports(status,created_at desc);

create or replace function private.feed_set_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_team bigint;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  v_team := private.feed_team_id(v_uid);
  if v_team is null then raise exception 'Akun tidak memiliki wilayah koordinasi aktif.' using errcode='42501'; end if;
  if tg_table_name='feed_posts' then
    if tg_op='INSERT' then new.author_id:=v_uid; new.team_id:=v_team;
    else
      if old.author_id<>v_uid and not coalesce(private.is_admin(),false) then raise exception 'Tidak dapat mengubah postingan pengguna lain.' using errcode='42501'; end if;
      new.author_id:=old.author_id; new.team_id:=old.team_id; new.edited_at:=now(); new.updated_at:=now();
    end if;
  elsif tg_table_name='feed_comments' then
    new.author_id:=v_uid; new.team_id:=v_team;
    if not exists(select 1 from public.feed_posts p where p.id=new.post_id and p.team_id=v_team) then
      raise exception 'Postingan tidak ditemukan pada wilayah Anda.' using errcode='42501';
    end if;
    if new.parent_id is not null and not exists(select 1 from public.feed_comments c where c.id=new.parent_id and c.post_id=new.post_id) then
      raise exception 'Komentar induk tidak valid.' using errcode='22023';
    end if;
  elsif tg_table_name='feed_reactions' then
    new.user_id:=v_uid; new.team_id:=v_team;
    if not exists(select 1 from public.feed_posts p where p.id=new.post_id and p.team_id=v_team) then
      raise exception 'Postingan tidak ditemukan pada wilayah Anda.' using errcode='42501';
    end if;
  elsif tg_table_name='feed_shares' then
    new.user_id:=v_uid; new.team_id:=v_team;
    if not exists(select 1 from public.feed_posts p where p.id=new.post_id and p.team_id=v_team) then
      raise exception 'Postingan tidak ditemukan pada wilayah Anda.' using errcode='42501';
    end if;
  elsif tg_table_name='feed_reports' then
    new.reporter_id:=v_uid; new.team_id:=v_team;
    if not exists(select 1 from public.feed_posts p where p.id=new.post_id and p.team_id=v_team) then
      raise exception 'Postingan tidak ditemukan pada wilayah Anda.' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists feed_posts_identity on public.feed_posts;
create trigger feed_posts_identity before insert or update on public.feed_posts for each row execute function private.feed_set_identity();
drop trigger if exists feed_comments_identity on public.feed_comments;
create trigger feed_comments_identity before insert on public.feed_comments for each row execute function private.feed_set_identity();
drop trigger if exists feed_reactions_identity on public.feed_reactions;
create trigger feed_reactions_identity before insert on public.feed_reactions for each row execute function private.feed_set_identity();
drop trigger if exists feed_shares_identity on public.feed_shares;
create trigger feed_shares_identity before insert on public.feed_shares for each row execute function private.feed_set_identity();
drop trigger if exists feed_reports_identity on public.feed_reports;
create trigger feed_reports_identity before insert on public.feed_reports for each row execute function private.feed_set_identity();

alter table public.feed_posts enable row level security;
alter table public.feed_comments enable row level security;
alter table public.feed_reactions enable row level security;
alter table public.feed_shares enable row level security;
alter table public.feed_reports enable row level security;

drop policy if exists feed_posts_read_team on public.feed_posts;
create policy feed_posts_read_team on public.feed_posts for select to authenticated using (private.feed_can_access(team_id));
drop policy if exists feed_posts_create_team on public.feed_posts;
create policy feed_posts_create_team on public.feed_posts for insert to authenticated with check (author_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));
drop policy if exists feed_posts_edit_owner on public.feed_posts;
create policy feed_posts_edit_owner on public.feed_posts for update to authenticated using (author_id=(select auth.uid()) or coalesce(private.is_admin(),false)) with check ((author_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid()))) or coalesce(private.is_admin(),false));
drop policy if exists feed_posts_delete_owner on public.feed_posts;
create policy feed_posts_delete_owner on public.feed_posts for delete to authenticated using (author_id=(select auth.uid()) or coalesce(private.is_admin(),false));

drop policy if exists feed_comments_read_team on public.feed_comments;
create policy feed_comments_read_team on public.feed_comments for select to authenticated using (private.feed_can_access(team_id));
drop policy if exists feed_comments_create_team on public.feed_comments;
create policy feed_comments_create_team on public.feed_comments for insert to authenticated with check (author_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));
drop policy if exists feed_comments_edit_owner on public.feed_comments;
create policy feed_comments_edit_owner on public.feed_comments for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));
drop policy if exists feed_comments_delete_owner on public.feed_comments;
create policy feed_comments_delete_owner on public.feed_comments for delete to authenticated using (author_id=(select auth.uid()) or coalesce(private.is_admin(),false));

drop policy if exists feed_reactions_read_team on public.feed_reactions;
create policy feed_reactions_read_team on public.feed_reactions for select to authenticated using (private.feed_can_access(team_id));
drop policy if exists feed_reactions_create_self on public.feed_reactions;
create policy feed_reactions_create_self on public.feed_reactions for insert to authenticated with check (user_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));
drop policy if exists feed_reactions_delete_self on public.feed_reactions;
create policy feed_reactions_delete_self on public.feed_reactions for delete to authenticated using (user_id=(select auth.uid()));

drop policy if exists feed_shares_read_team on public.feed_shares;
create policy feed_shares_read_team on public.feed_shares for select to authenticated using (private.feed_can_access(team_id));
drop policy if exists feed_shares_create_self on public.feed_shares;
create policy feed_shares_create_self on public.feed_shares for insert to authenticated with check (user_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));

drop policy if exists feed_reports_read_owner_admin on public.feed_reports;
create policy feed_reports_read_owner_admin on public.feed_reports for select to authenticated using (reporter_id=(select auth.uid()) or coalesce(private.is_admin(),false));
drop policy if exists feed_reports_create_self on public.feed_reports;
create policy feed_reports_create_self on public.feed_reports for insert to authenticated with check (reporter_id=(select auth.uid()) and team_id=private.feed_team_id((select auth.uid())));

grant usage on schema private to authenticated;
grant execute on function private.feed_team_id(uuid), private.feed_can_access(bigint) to authenticated;
grant select,insert,update,delete on public.feed_posts,public.feed_comments,public.feed_reactions,public.feed_shares,public.feed_reports to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('feed-media','feed-media',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=8388608,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists feed_media_read_public on storage.objects;
create policy feed_media_read_public on storage.objects for select to public using(bucket_id='feed-media');
drop policy if exists feed_media_upload_owner on storage.objects;
create policy feed_media_upload_owner on storage.objects for insert to authenticated with check(bucket_id='feed-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists feed_media_delete_owner on storage.objects;
create policy feed_media_delete_owner on storage.objects for delete to authenticated using(bucket_id='feed-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='feed_posts') then alter publication supabase_realtime add table public.feed_posts; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='feed_comments') then alter publication supabase_realtime add table public.feed_comments; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='feed_reactions') then alter publication supabase_realtime add table public.feed_reactions; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='feed_shares') then alter publication supabase_realtime add table public.feed_shares; end if;
  end if;
end $$;
