create or replace function public.chat_contacts(p_uid uuid default auth.uid())
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_role text; v_team bigint; v_out jsonb;
begin
 if v_uid is null and coalesce(auth.role(),'')<>'service_role' then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
 if p_uid is null or (v_uid is not null and p_uid is distinct from v_uid) then raise exception 'Tidak berwenang.' using errcode='42501'; end if;
 select role into v_role from public.profiles where id=p_uid and aktif;
 if not found then raise exception 'Profil tidak aktif.' using errcode='42501'; end if;
 if v_role='kader' then select koordinator_wilayah_id into v_team from public.profile_kader where profile_id=p_uid;
 elsif v_role='koordinator' then select id into v_team from public.koordinator_wilayah where profile_id=p_uid and status='Aktif'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'foto_url',p.foto_url,'pesan_terakhir',last_msg.teks,'waktu_terakhir',last_msg.dibuat_at,'belum_dibaca',coalesce(unread.total,0)) order by last_msg.dibuat_at desc nulls last,p.nama),'[]'::jsonb)
 into v_out from public.profiles p
 left join lateral (select m.teks,m.dibuat_at from public.pesan m where (m.dari=p_uid and m.ke=p.id) or (m.dari=p.id and m.ke=p_uid) order by m.dibuat_at desc,m.id desc limit 1) last_msg on true
 left join lateral (select count(*)::int total from public.pesan m where m.dari=p.id and m.ke=p_uid and m.dibaca_at is null) unread on true
 where p.aktif and p.id<>p_uid and (v_role='admin' or p.role='admin' or (v_team is not null and ((p.role='kader' and exists(select 1 from public.profile_kader pk where pk.profile_id=p.id and pk.koordinator_wilayah_id=v_team)) or (p.role='koordinator' and exists(select 1 from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.id=v_team and kw.status='Aktif')))));
 return v_out;
end $$;

create or replace function public.koor_tugas_buat(p_kader uuid,p_judul text,p_deskripsi text default '',p_tenggat timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_team bigint; v_id uuid;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and aktif and role='koordinator') then raise exception 'Akun koordinator tidak aktif.' using errcode='42501'; end if;
 select id into v_team from public.koordinator_wilayah where profile_id=v_uid and status='Aktif';
 if v_team is null then raise exception 'Hanya koordinator aktif yang dapat membuat tugas.' using errcode='42501'; end if;
 if not exists(select 1 from public.profile_kader pk join public.profiles p on p.id=pk.profile_id where pk.profile_id=p_kader and pk.koordinator_wilayah_id=v_team and p.aktif and coalesce(pk.status,'Aktif')='Aktif') then raise exception 'Kader bukan anggota aktif wilayah Anda.' using errcode='42501'; end if;
 insert into public.tugas_penugasan(koordinator_wilayah_id,kader_id,dibuat_oleh,judul,deskripsi,tenggat_at) values(v_team,p_kader,v_uid,btrim(p_judul),coalesce(p_deskripsi,''),p_tenggat) returning id into v_id;
 return jsonb_build_object('id',v_id,'status','assigned');
end $$;

create or replace function public.tugas_penugasan_status(p_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_row public.tugas_penugasan%rowtype;
begin
 if v_uid is null or not exists(select 1 from public.profiles where id=v_uid and aktif) then raise exception 'Akun tidak aktif.' using errcode='42501'; end if;
 if p_status not in('accepted','in_progress','completed','cancelled') then raise exception 'Status tidak valid.' using errcode='22023'; end if;
 select * into v_row from public.tugas_penugasan where id=p_id for update;
 if not found then raise exception 'Tugas tidak ditemukan.' using errcode='P0002'; end if;
 if v_uid=v_row.kader_id then
  if p_status='cancelled' or (p_status='accepted' and v_row.status<>'assigned') or (p_status='in_progress' and v_row.status not in('accepted','in_progress')) or (p_status='completed' and v_row.status not in('accepted','in_progress')) then raise exception 'Perubahan status tugas tidak diizinkan.' using errcode='42501'; end if;
 elsif v_uid=v_row.dibuat_oleh or coalesce(private.is_admin(),false) then
  if p_status not in('cancelled','completed') then raise exception 'Perubahan status tidak diizinkan.' using errcode='42501'; end if;
 else raise exception 'Tidak berwenang.' using errcode='42501'; end if;
 update public.tugas_penugasan set status=p_status,diubah_at=now(),selesai_at=case when p_status='completed' then now() else selesai_at end where id=p_id;
 return jsonb_build_object('id',p_id,'status',p_status);
end $$;
