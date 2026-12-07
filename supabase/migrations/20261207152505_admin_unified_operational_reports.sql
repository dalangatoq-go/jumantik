create or replace function public.adm_laporan_terpadu(p_uid uuid,p_tanggal date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_out jsonb;
begin
 if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then raise exception 'Akses admin tidak tersedia.' using errcode='42501'; end if;
 with rows as (
  select 'pemeriksaan'::text jenis,rp.id::text id,rp.kader_id,p.nama kader,r.nomor rw,rp.rt,rp.tanggal,
   jsonb_build_object('nama',rp.nama,'alamat',rp.alamat,'status',rp.st,'positif',rp.pos,'demam',rp.demam,'jentik',rp.pos_count) data
  from public.rumah_periksa rp join public.profiles p on p.id=rp.kader_id join public.rw r on r.id=rp.rw_id
  where rp.tanggal=p_tanggal and rp.dihapus_at is null
  union all
  select tl.jenis,tl.id::text,tl.kader_id,p.nama,r.nomor,tl.rt,tl.tanggal,coalesce(tl.d,'{}'::jsonb)
  from public.tugas_lapor tl join public.profiles p on p.id=tl.kader_id join public.rw r on r.id=tl.rw_id
  where tl.tanggal=p_tanggal
 )
 select jsonb_build_object('tanggal',p_tanggal,'total',count(*),'items',coalesce(jsonb_agg(jsonb_build_object(
  'jenis',jenis,'id',id,'kader_id',kader_id,'kader',kader,'rw',rw,'rt',rt,'tanggal',tanggal,'data',data
 ) order by jenis,kader,rw,rt),'[]'::jsonb)) into v_out from rows;
 return v_out;
end $$;
revoke all on function public.adm_laporan_terpadu(uuid,date) from public,anon,authenticated;
grant execute on function public.adm_laporan_terpadu(uuid,date) to service_role;
