-- Beranda = ruang GLOBAL seluruh pengguna aktif Jumantik Warakas (tanpa batas tim/wilayah).
-- Sebelumnya hanya SELECT feed yang dibuka (20261209160739); profil penulis (profil_pengguna) serta
-- insert komentar/suka/bagikan/laporan masih terikat tim. Migrasi ini menyamakan semuanya.
-- Kolom team_id dipertahankan hanya sebagai catatan tim penulis (boleh NULL), bukan pembatas akses.

alter table public.feed_posts     alter column team_id drop not null;
alter table public.feed_comments  alter column team_id drop not null;
alter table public.feed_reactions alter column team_id drop not null;
alter table public.feed_shares    alter column team_id drop not null;
alter table public.feed_reports   alter column team_id drop not null;

create or replace function private.feed_is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
     and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.aktif);
$$;
revoke all on function private.feed_is_active_user() from public, anon;
grant execute on function private.feed_is_active_user() to authenticated;

-- Trigger identitas: tidak lagi mewajibkan tim; interaksi boleh lintas tim.
create or replace function private.feed_set_identity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_post_team bigint;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  if not private.feed_is_active_user() then raise exception 'Akun tidak aktif.' using errcode='42501'; end if;
  if tg_table_name='feed_posts' then
    if tg_op='INSERT' then new.author_id:=v_uid; new.team_id:=private.feed_team_id(v_uid);
    else
      if old.author_id<>v_uid and not coalesce(private.is_admin(),false) then raise exception 'Tidak dapat mengubah postingan pengguna lain.' using errcode='42501'; end if;
      new.author_id:=old.author_id; new.team_id:=old.team_id; new.edited_at:=now(); new.updated_at:=now();
    end if;
    return new;
  end if;
  select p.team_id into v_post_team from public.feed_posts p where p.id=new.post_id;
  if not exists(select 1 from public.feed_posts p where p.id=new.post_id) then
    raise exception 'Postingan tidak ditemukan.' using errcode='42501';
  end if;
  new.team_id:=v_post_team;
  if tg_table_name='feed_comments' then
    new.author_id:=v_uid;
    if new.parent_id is not null and not exists(select 1 from public.feed_comments c where c.id=new.parent_id and c.post_id=new.post_id) then
      raise exception 'Komentar induk tidak valid.' using errcode='22023';
    end if;
  elsif tg_table_name in ('feed_reactions','feed_shares') then new.user_id:=v_uid;
  elsif tg_table_name='feed_reports' then new.reporter_id:=v_uid;
  end if;
  return new;
end;
$$;

-- Kebijakan tulis: cukup pengguna aktif, bertindak atas nama dirinya sendiri.
drop policy if exists feed_posts_create_team on public.feed_posts;
create policy feed_posts_create_active on public.feed_posts for insert to authenticated
  with check (author_id=(select auth.uid()) and private.feed_is_active_user());
drop policy if exists feed_posts_edit_owner on public.feed_posts;
create policy feed_posts_edit_owner on public.feed_posts for update to authenticated
  using (author_id=(select auth.uid()) or coalesce(private.is_admin(),false))
  with check (author_id=(select auth.uid()) or coalesce(private.is_admin(),false));

drop policy if exists feed_comments_create_team on public.feed_comments;
create policy feed_comments_create_active on public.feed_comments for insert to authenticated
  with check (author_id=(select auth.uid()) and private.feed_is_active_user());
drop policy if exists feed_comments_edit_owner on public.feed_comments;
create policy feed_comments_edit_owner on public.feed_comments for update to authenticated
  using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));

drop policy if exists feed_reactions_create_self on public.feed_reactions;
create policy feed_reactions_create_self on public.feed_reactions for insert to authenticated
  with check (user_id=(select auth.uid()) and private.feed_is_active_user());

drop policy if exists feed_shares_create_self on public.feed_shares;
create policy feed_shares_create_self on public.feed_shares for insert to authenticated
  with check (user_id=(select auth.uid()) and private.feed_is_active_user());

drop policy if exists feed_reports_create_self on public.feed_reports;
create policy feed_reports_create_self on public.feed_reports for insert to authenticated
  with check (reporter_id=(select auth.uid()) and private.feed_is_active_user());

-- Profil publik (hanya data non-sensitif: nama, peran, foto, bio, status, wilayah). HP/alamat/NIK tidak ikut.
create or replace function private.profil_publik(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles; pk public.profile_kader; kw public.koordinator_wilayah; v_out jsonb;
begin
  select * into p from public.profiles where id=p_uid and aktif;
  if not found then return null; end if;
  v_out:=jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'foto_url',p.foto_url,'bio',p.bio);
  if p.role='kader' then
    select * into pk from public.profile_kader where profile_id=p_uid;
    v_out:=v_out||jsonb_build_object('foto_url',coalesce(p.foto_url,pk.foto_url),'bio',coalesce(p.bio,pk.bio),'status',pk.status,
      'wilayah',(select jsonb_build_object('kota',k.kota,'kecamatan',k.kecamatan,'kelurahan',k.nama,'rw',r.nomor,'rt',pk.rt,
        'rtrw',lpad(pk.rt::text,2,'0')||'/'||lpad(r.nomor::text,3,'0'))
        from public.rw r join public.kelurahan k on k.id=r.kelurahan_id where r.id=pk.rw_id));
  elsif p.role='koordinator' then
    select * into kw from public.koordinator_wilayah where profile_id=p_uid;
    v_out:=v_out||jsonb_build_object('wilayah',private.wilayah_koor(kw));
  end if;
  return v_out;
end;
$$;
revoke all on function private.profil_publik(uuid) from public, anon, authenticated;

create or replace function public.profil_pengguna(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  if p_uid is null then raise exception 'ID pengguna tidak valid.' using errcode='22023'; end if;
  if not private.feed_is_active_user() then raise exception 'Akun tidak aktif.' using errcode='42501'; end if;
  return private.profil_publik(p_uid);
end;
$$;

create or replace function public.profil_pengguna_banyak(p_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  if not private.feed_is_active_user() then raise exception 'Akun tidak aktif.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(x) from (
    select private.profil_publik(i) x from (select distinct unnest(p_ids[1:200]) i) d) s where x is not null),'[]'::jsonb);
end;
$$;

revoke all on function public.profil_pengguna(uuid) from public, anon;
revoke all on function public.profil_pengguna_banyak(uuid[]) from public, anon;
grant execute on function public.profil_pengguna(uuid) to authenticated;
grant execute on function public.profil_pengguna_banyak(uuid[]) to authenticated;
