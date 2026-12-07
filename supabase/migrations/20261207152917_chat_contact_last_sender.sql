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
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'foto_url',p.foto_url,'pesan_terakhir',last_msg.teks,'waktu_terakhir',last_msg.dibuat_at,'pesan_dari_saya',last_msg.dari_saya,'belum_dibaca',coalesce(unread.total,0)) order by last_msg.dibuat_at desc nulls last,p.nama),'[]'::jsonb)
 into v_out from public.profiles p
 left join lateral (select m.teks,m.dibuat_at,(m.dari=p_uid) as dari_saya from public.pesan m where (m.dari=p_uid and m.ke=p.id) or (m.dari=p.id and m.ke=p_uid) order by m.dibuat_at desc,m.id desc limit 1) last_msg on true
 left join lateral (select count(*)::int total from public.pesan m where m.dari=p.id and m.ke=p_uid and m.dibaca_at is null) unread on true
 where p.aktif and p.id<>p_uid and (v_role='admin' or p.role='admin' or (v_team is not null and ((p.role='kader' and exists(select 1 from public.profile_kader pk where pk.profile_id=p.id and pk.koordinator_wilayah_id=v_team)) or (p.role='koordinator' and exists(select 1 from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.id=v_team and kw.status='Aktif')))));
 return v_out;
end $$;
