-- Centralized Jumantik identity: safe to re-run; no operational records are deleted.
alter table public.profiles
  add column if not exists foto_url text,
  add column if not exists bio text;

-- Preserve existing Kader photo/bio data when the central columns are first introduced.
update public.profiles p
set foto_url=coalesce(p.foto_url,pk.foto_url), bio=coalesce(p.bio,pk.bio)
from public.profile_kader pk
where pk.profile_id=p.id and p.role='kader'
  and (p.foto_url is null or p.bio is null);

create or replace function private.sync_profile_identity_to_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role='kader' then
    update public.profile_kader
      set nama=new.nama, hp=new.hp, alamat=new.alamat,
          foto_url=new.foto_url, bio=new.bio, updated_at=now()
      where profile_id=new.id;
    update public.kader_rw set nama=new.nama where kader_id=new.id;
  elsif new.role='koordinator' then
    update public.koordinator_wilayah
      set nama=new.nama, telepon=new.hp, alamat=new.alamat, updated_at=now()
      where profile_id=new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_sync_role_identity on public.profiles;
create trigger profiles_sync_role_identity
after update of nama,hp,alamat,foto_url,bio on public.profiles
for each row
when (old.nama is distinct from new.nama
   or old.hp is distinct from new.hp
   or old.alamat is distinct from new.alamat
   or old.foto_url is distinct from new.foto_url
   or old.bio is distinct from new.bio)
execute function private.sync_profile_identity_to_role();

create or replace function public.profil_saya()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  p public.profiles;
  pk public.profile_kader;
  kw public.koordinator_wilayah;
  v_out jsonb;
begin
  if v_uid is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  select * into p from public.profiles where id=v_uid and aktif;
  if not found then raise exception 'Profil aktif tidak ditemukan.' using errcode='42501'; end if;
  v_out := jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'hp',p.hp,'alamat',p.alamat,
    'foto_url',p.foto_url,'bio',p.bio,'aktif',p.aktif);
  if p.role='kader' then
    select * into pk from public.profile_kader where profile_id=v_uid;
    if not found then raise exception 'Data kader tidak ditemukan.' using errcode='42501'; end if;
    v_out := v_out || jsonb_build_object(
      'status',pk.status,'email',pk.email,'nik',left(pk.nik,4)||'********'||right(pk.nik,4),
      'foto_url',coalesce(p.foto_url,pk.foto_url),'bio',coalesce(p.bio,pk.bio),
      'wilayah',(select jsonb_build_object('kota',k.kota,'kecamatan',k.kecamatan,'kelurahan',k.nama,
        'rw',r.nomor,'rt',pk.rt,'rtrw',lpad(pk.rt::text,2,'0')||'/'||lpad(r.nomor::text,3,'0'))
        from public.rw r join public.kelurahan k on k.id=r.kelurahan_id where r.id=pk.rw_id),
      'koordinator',(select jsonb_build_object('id',kw.profile_id,'nama',kw.nama,'telepon',kw.telepon)
        from public.koordinator_wilayah kw where kw.id=pk.koordinator_wilayah_id));
  elsif p.role='koordinator' then
    select * into kw from public.koordinator_wilayah where profile_id=v_uid;
    if found then v_out := v_out || jsonb_build_object('status',kw.status,'wilayah_kerja',private.wilayah_koor(kw)); end if;
  end if;
  return v_out;
end;
$$;

create or replace function public.profil_perbarui_pribadi(p_hp text,p_alamat text,p_bio text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_hp text := btrim(coalesce(p_hp,''));
  v_alamat text := btrim(coalesce(p_alamat,''));
  v_bio text := nullif(btrim(coalesce(p_bio,'')),'');
  v_role text;
begin
  if v_uid is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  select role into v_role from public.profiles where id=v_uid and aktif for update;
  if not found then raise exception 'Profil aktif tidak ditemukan.' using errcode='42501'; end if;
  if v_hp !~ '^(0|[+]62)8[0-9]{7,11}$' then raise exception 'Nomor HP tidak valid.' using errcode='22023'; end if;
  if length(v_alamat)<5 or length(v_alamat)>300 then raise exception 'Alamat minimal 5 dan maksimal 300 karakter.' using errcode='22023'; end if;
  if v_bio is not null and length(v_bio)>220 then raise exception 'Bio maksimal 220 karakter.' using errcode='22023'; end if;
  update public.profiles set hp=v_hp,alamat=v_alamat,bio=v_bio,updated_at=now() where id=v_uid;
  if v_role='kader' then
    update public.profile_kader set hp=v_hp,alamat=v_alamat,bio=v_bio,updated_at=now()
      where profile_id=v_uid and status<>'Nonaktif';
    if not found then raise exception 'Akses khusus kader aktif.' using errcode='42501'; end if;
  elsif v_role='koordinator' then
    update public.koordinator_wilayah set telepon=v_hp,alamat=v_alamat,updated_at=now() where profile_id=v_uid;
  end if;
  return public.profil_saya();
end;
$$;

create or replace function public.profil_foto_set(p_foto_url text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_url text := nullif(btrim(coalesce(p_foto_url,'')),'');
  v_prefix text;
begin
  if v_uid is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  v_prefix := 'https://wkldfxdehvqkxoyvwuzp.supabase.co/storage/v1/object/public/foto-profil/'||v_uid::text||'/';
  if v_url is null or length(v_url)>1000 or left(v_url,length(v_prefix))<>v_prefix then
    raise exception 'Alamat foto profil tidak valid.' using errcode='22023';
  end if;
  select role into v_role from public.profiles where id=v_uid and aktif for update;
  if not found then raise exception 'Profil aktif tidak ditemukan.' using errcode='42501'; end if;
  update public.profiles set foto_url=v_url,updated_at=now() where id=v_uid;
  if v_role='kader' then update public.profile_kader set foto_url=v_url,updated_at=now() where profile_id=v_uid; end if;
  return public.profil_saya();
end;
$$;

create or replace function public.profil_pengguna(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_caller uuid := (select auth.uid());
  v_role text;
  v_kw_id bigint;
  v_allowed boolean := false;
  p public.profiles;
  pk public.profile_kader;
  kw public.koordinator_wilayah;
  v_out jsonb;
begin
  if v_caller is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  if p_uid is null then raise exception 'ID pengguna tidak valid.' using errcode='22023'; end if;
  select role into v_role from public.profiles where id=v_caller and aktif;
  if v_caller=p_uid then v_allowed:=true;
  elsif v_role='kader' then
    select koordinator_wilayah_id into v_kw_id from public.profile_kader where profile_id=v_caller;
    v_allowed := exists(select 1 from public.profile_kader t where t.profile_id=p_uid and t.koordinator_wilayah_id=v_kw_id)
      or exists(select 1 from public.koordinator_wilayah k where k.id=v_kw_id and k.profile_id=p_uid);
  elsif v_role='koordinator' then
    select id into v_kw_id from public.koordinator_wilayah where profile_id=v_caller;
    v_allowed := exists(select 1 from public.profile_kader t where t.profile_id=p_uid and t.koordinator_wilayah_id=v_kw_id);
  elsif coalesce(private.is_admin(),false) then v_allowed:=true;
  end if;
  if not v_allowed then raise exception 'Anda tidak memiliki akses ke profil anggota ini.' using errcode='42501'; end if;
  select * into p from public.profiles where id=p_uid and aktif;
  if not found then return null; end if;
  v_out:=jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'foto_url',p.foto_url);
  if p.role='kader' then
    select * into pk from public.profile_kader where profile_id=p_uid;
    v_out:=v_out||jsonb_build_object('foto_url',coalesce(p.foto_url,pk.foto_url),'bio',coalesce(p.bio,pk.bio),'status',pk.status,
      'wilayah',(select jsonb_build_object('kota',k.kota,'kecamatan',k.kecamatan,'kelurahan',k.nama,'rw',r.nomor,'rt',pk.rt,
        'rtrw',lpad(pk.rt::text,2,'0')||'/'||lpad(r.nomor::text,3,'0'))
        from public.rw r join public.kelurahan k on k.id=r.kelurahan_id where r.id=pk.rw_id));
  elsif p.role='koordinator' then
    select * into kw from public.koordinator_wilayah where profile_id=p_uid;
    v_out:=v_out||jsonb_build_object('bio',p.bio,'wilayah',private.wilayah_koor(kw));
  end if;
  return v_out;
end;
$$;

create or replace function public.profil_daftar_anggota()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_kw_id bigint; v_role text; v_rows jsonb;
begin
  if v_uid is null then raise exception 'Belum masuk.' using errcode='42501'; end if;
  select role into v_role from public.profiles where id=v_uid and aktif;
  if v_role='kader' then select koordinator_wilayah_id into v_kw_id from public.profile_kader where profile_id=v_uid;
  elsif v_role='koordinator' then select id into v_kw_id from public.koordinator_wilayah where profile_id=v_uid;
  else raise exception 'Akses daftar anggota tidak tersedia.' using errcode='42501'; end if;
  if v_kw_id is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,
    'foto_url',coalesce(p.foto_url,pk.foto_url),'bio',coalesce(p.bio,pk.bio),'status',coalesce(pk.status,kw.status),
    'wilayah',case when pk.profile_id is not null then
      (select jsonb_build_object('kota',k.kota,'kecamatan',k.kecamatan,'kelurahan',k.nama,'rw',r.nomor,'rt',pk.rt,
        'rtrw',lpad(pk.rt::text,2,'0')||'/'||lpad(r.nomor::text,3,'0'))
       from public.rw r join public.kelurahan k on k.id=r.kelurahan_id where r.id=pk.rw_id)
      else private.wilayah_koor(kw) end) order by p.nama),'[]'::jsonb)
  into v_rows from public.profiles p
  left join public.profile_kader pk on pk.profile_id=p.id
  left join public.koordinator_wilayah kw on kw.profile_id=p.id
  where p.aktif and (p.id=(select profile_id from public.koordinator_wilayah where id=v_kw_id) or pk.koordinator_wilayah_id=v_kw_id);
  return v_rows;
end;
$$;

-- Keep the older profile RPC in sync for any other Kader client still calling it.
create or replace function public.kader_ubah_profil(p_hp text,p_alamat text,p_rt integer,p_bio text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_hp text:=btrim(coalesce(p_hp,''));
  v_alamat text:=btrim(coalesce(p_alamat,'')); v_bio text:=nullif(btrim(coalesce(p_bio,'')),'');
begin
  if not exists(select 1 from public.profile_kader where profile_id=v_uid and status<>'Nonaktif') then
    raise exception 'Akses khusus kader aktif.' using errcode='42501'; end if;
  if v_hp !~ '^(0|[+]62)8[0-9]{7,11}$' then raise exception 'Nomor HP tidak valid.' using errcode='22023'; end if;
  if length(v_alamat)<5 or length(v_alamat)>300 then raise exception 'Alamat minimal 5 karakter.' using errcode='22023'; end if;
  if p_rt is null or p_rt<1 or p_rt>99 then raise exception 'RT harus 1-99.' using errcode='22023'; end if;
  if v_bio is not null and length(v_bio)>200 then raise exception 'Bio maksimal 200 karakter.' using errcode='22023'; end if;
  update public.profiles set hp=v_hp,alamat=v_alamat,bio=v_bio,updated_at=now() where id=v_uid;
  update public.profile_kader set hp=v_hp,alamat=v_alamat,rt=p_rt,bio=v_bio,updated_at=now() where profile_id=v_uid;
  return public.akun_saya();
end;
$$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('foto-profil','foto-profil',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists foto_profil_baca_publik on storage.objects;
create policy foto_profil_baca_publik on storage.objects for select to public using(bucket_id='foto-profil');
drop policy if exists foto_profil_upload_milik_sendiri on storage.objects;
create policy foto_profil_upload_milik_sendiri on storage.objects for insert to authenticated
with check(bucket_id='foto-profil' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists foto_profil_update_milik_sendiri on storage.objects;
create policy foto_profil_update_milik_sendiri on storage.objects for update to authenticated
using(bucket_id='foto-profil' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='foto-profil' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists foto_profil_hapus_milik_sendiri on storage.objects;
create policy foto_profil_hapus_milik_sendiri on storage.objects for delete to authenticated
using(bucket_id='foto-profil' and (storage.foldername(name))[1]=(select auth.uid())::text);

revoke all on function public.profil_saya() from public,anon;
revoke all on function public.profil_perbarui_pribadi(text,text,text) from public,anon;
revoke all on function public.profil_foto_set(text) from public,anon;
revoke all on function public.profil_pengguna(uuid) from public,anon;
revoke all on function public.profil_daftar_anggota() from public,anon;
grant execute on function public.profil_saya() to authenticated;
grant execute on function public.profil_perbarui_pribadi(text,text,text) to authenticated;
grant execute on function public.profil_foto_set(text) to authenticated;
grant execute on function public.profil_pengguna(uuid) to authenticated;
grant execute on function public.profil_daftar_anggota() to authenticated;
