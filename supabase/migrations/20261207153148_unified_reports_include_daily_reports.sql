create or replace function public.laporan_terpadu(p_tanggal date default current_date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_role text; v_team bigint; v_out jsonb;
begin
 if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
 select role into v_role from public.profiles where id=v_uid and aktif;
 if v_role='kader' then select koordinator_wilayah_id into v_team from public.profile_kader where profile_id=v_uid;
 elsif v_role='koordinator' then select id into v_team from public.koordinator_wilayah where profile_id=v_uid and status='Aktif'; end if;
 if v_role not in('admin','koordinator') then raise exception 'Akses laporan tidak tersedia.' using errcode='42501'; end if;
 with rows as(
  select 'pemeriksaan'::text jenis,rp.id::text id,rp.kader_id,p.nama kader,r.nomor rw,rp.rt,rp.tanggal,jsonb_build_object('nama',rp.nama,'alamat',rp.alamat,'status',rp.st,'positif',rp.pos,'demam',rp.demam,'jentik',rp.pos_count) data
  from public.rumah_periksa rp join public.profiles p on p.id=rp.kader_id join public.rw r on r.id=rp.rw_id left join public.profile_kader pk on pk.profile_id=rp.kader_id
  where rp.tanggal=p_tanggal and rp.dihapus_at is null and (v_role='admin' or pk.koordinator_wilayah_id=v_team)
  union all
  select 'laporan_harian'::text,concat(h.kader_rw_id,':',h.tatanan_id),kr.kader_id,p.nama,r.nomor,pk.rt,h.tanggal,jsonb_build_object('tatanan_id',h.tatanan_id,'dikunjungi',h.jml_dikunjungi,'ada_jentik',h.jml_ada_jentik,'diterima_at',h.diterima_at)
  from public.laporan_harian h join public.kader_rw kr on kr.id=h.kader_rw_id join public.profiles p on p.id=kr.kader_id join public.rw r on r.id=kr.rw_id left join public.profile_kader pk on pk.profile_id=kr.kader_id
  where h.tanggal=p_tanggal and (v_role='admin' or pk.koordinator_wilayah_id=v_team)
  union all
  select tl.jenis,tl.id::text,tl.kader_id,p.nama,r.nomor,tl.rt,tl.tanggal,coalesce(tl.d,'{}'::jsonb)
  from public.tugas_lapor tl join public.profiles p on p.id=tl.kader_id join public.rw r on r.id=tl.rw_id left join public.profile_kader pk on pk.profile_id=tl.kader_id
  where tl.tanggal=p_tanggal and (v_role='admin' or pk.koordinator_wilayah_id=v_team)
 )
 select jsonb_build_object('tanggal',p_tanggal,'total',count(*),'items',coalesce(jsonb_agg(jsonb_build_object('jenis',jenis,'id',id,'kader_id',kader_id,'kader',kader,'rw',rw,'rt',rt,'tanggal',tanggal,'data',data) order by jenis,kader,rw,rt),'[]'::jsonb)) into v_out from rows;
 return v_out;
end $$;

create or replace function public.adm_laporan_terpadu(p_uid uuid,p_tanggal date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_out jsonb;
begin
 if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then raise exception 'Akses admin tidak tersedia.' using errcode='42501'; end if;
 with rows as(
  select 'pemeriksaan'::text jenis,rp.id::text id,rp.kader_id,p.nama kader,r.nomor rw,rp.rt,rp.tanggal,jsonb_build_object('nama',rp.nama,'alamat',rp.alamat,'status',rp.st,'positif',rp.pos,'demam',rp.demam,'jentik',rp.pos_count) data
  from public.rumah_periksa rp join public.profiles p on p.id=rp.kader_id join public.rw r on r.id=rp.rw_id where rp.tanggal=p_tanggal and rp.dihapus_at is null
  union all
  select 'laporan_harian'::text,concat(h.kader_rw_id,':',h.tatanan_id),kr.kader_id,p.nama,r.nomor,pk.rt,h.tanggal,jsonb_build_object('tatanan_id',h.tatanan_id,'dikunjungi',h.jml_dikunjungi,'ada_jentik',h.jml_ada_jentik,'diterima_at',h.diterima_at)
  from public.laporan_harian h join public.kader_rw kr on kr.id=h.kader_rw_id join public.profiles p on p.id=kr.kader_id join public.rw r on r.id=kr.rw_id left join public.profile_kader pk on pk.profile_id=kr.kader_id where h.tanggal=p_tanggal
  union all
  select tl.jenis,tl.id::text,tl.kader_id,p.nama,r.nomor,tl.rt,tl.tanggal,coalesce(tl.d,'{}'::jsonb) from public.tugas_lapor tl join public.profiles p on p.id=tl.kader_id join public.rw r on r.id=tl.rw_id where tl.tanggal=p_tanggal
 )
 select jsonb_build_object('tanggal',p_tanggal,'total',count(*),'items',coalesce(jsonb_agg(jsonb_build_object('jenis',jenis,'id',id,'kader_id',kader_id,'kader',kader,'rw',rw,'rt',rt,'tanggal',tanggal,'data',data) order by jenis,kader,rw,rt),'[]'::jsonb)) into v_out from rows;
 return v_out;
end $$;
revoke all on function public.adm_laporan_terpadu(uuid,date) from public,anon,authenticated;
grant execute on function public.adm_laporan_terpadu(uuid,date) to service_role;
