-- High-priority cross-PWA hardening for Jumantik Warakas.
-- Additive and backward-compatible: no existing user data is deleted.

-- 1) Shared chat scope. Kader and their assigned coordinator share a team;
-- coordinators can contact their assigned cadres; admins can contact active users.
create or replace function private.chat_can_contact(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  with a as (
    select p.id, p.role, p.aktif,
      case when p.role='kader' then (select pk.koordinator_wilayah_id from public.profile_kader pk where pk.profile_id=p.id)
           when p.role='koordinator' then (select kw.id from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.status='Aktif')
           else null end as team_id
    from public.profiles p where p.id=p_a
  ), b as (
    select p.id, p.role, p.aktif,
      case when p.role='kader' then (select pk.koordinator_wilayah_id from public.profile_kader pk where pk.profile_id=p.id)
           when p.role='koordinator' then (select kw.id from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.status='Aktif')
           else null end as team_id
    from public.profiles p where p.id=p_b
  )
  select coalesce((select a.aktif and b.aktif and a.id<>b.id and (
    a.role='admin' or b.role='admin' or (a.team_id is not null and a.team_id=b.team_id)
  ) from a cross join b), false);
$$;
revoke all on function private.chat_can_contact(uuid,uuid) from public, anon;
grant execute on function private.chat_can_contact(uuid,uuid) to authenticated, service_role;

-- RLS remains the enforcement layer for direct authenticated clients.
drop policy if exists pesan_kirim on public.pesan;
create policy pesan_kirim on public.pesan for insert to authenticated
with check (dari=(select auth.uid()) and private.chat_can_contact((select auth.uid()), ke));
-- Prevent clients from changing arbitrary message fields; read receipts are set through RPC.
drop policy if exists pesan_tandai_dibaca on public.pesan;

create or replace function public.chat_contacts(p_uid uuid default auth.uid())
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_role text; v_team bigint; v_out jsonb;
begin
  if v_uid is null and coalesce(auth.role(),'') <> 'service_role' then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  if p_uid is null or (v_uid is not null and p_uid is distinct from v_uid) then
    raise exception 'Tidak berwenang.' using errcode='42501';
  end if;
  select role into v_role from public.profiles where id=p_uid and aktif;
  if not found then raise exception 'Profil tidak aktif.' using errcode='42501'; end if;
  if v_role='kader' then select koordinator_wilayah_id into v_team from public.profile_kader where profile_id=p_uid;
  elsif v_role='koordinator' then select id into v_team from public.koordinator_wilayah where profile_id=p_uid and status='Aktif'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nama',p.nama,'role',p.role,'foto_url',p.foto_url) order by p.nama),'[]'::jsonb)
    into v_out from public.profiles p
   where p.aktif and p.id<>p_uid and (
     v_role='admin' or p.role='admin' or
     (v_team is not null and (
       (p.role='kader' and exists(select 1 from public.profile_kader pk where pk.profile_id=p.id and pk.koordinator_wilayah_id=v_team))
       or (p.role='koordinator' and exists(select 1 from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.id=v_team and kw.status='Aktif'))
     ))
   );
  return v_out;
end $$;

create or replace function public.chat_thread(p_peer uuid, p_uid uuid default auth.uid())
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_name text; v_rows jsonb;
begin
  if v_uid is null and coalesce(auth.role(),'') <> 'service_role' then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  if p_uid is null or (v_uid is not null and p_uid is distinct from v_uid) then raise exception 'Tidak berwenang.' using errcode='42501'; end if;
  if not private.chat_can_contact(p_uid,p_peer) then raise exception 'Kontak tidak tersedia pada wilayah Anda.' using errcode='42501'; end if;
  select nama into v_name from public.profiles where id=p_peer and aktif;
  update public.pesan set dibaca_at=now() where dari=p_peer and ke=p_uid and dibaca_at is null;
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'dari_saya',m.dari=p_uid,'teks',m.teks,
      'waktu',to_char(m.dibuat_at at time zone 'Asia/Jakarta','HH24:MI')) order by m.dibuat_at,m.id),'[]'::jsonb)
    into v_rows from (select * from public.pesan where (dari=p_uid and ke=p_peer) or (dari=p_peer and ke=p_uid)
      order by dibuat_at desc,id desc limit 500) m;
  return jsonb_build_object('id',p_peer,'nama',v_name,'pesan',v_rows);
end $$;

create or replace function public.chat_send(p_peer uuid,p_teks text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_teks text:=btrim(coalesce(p_teks,'')); v_at timestamptz;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  if length(v_teks) not between 1 and 1000 then raise exception 'Pesan harus 1-1000 karakter.' using errcode='22023'; end if;
  if not private.chat_can_contact(v_uid,p_peer) then raise exception 'Kontak tidak tersedia pada wilayah Anda.' using errcode='42501'; end if;
  insert into public.pesan(dari,ke,teks) values(v_uid,p_peer,v_teks) returning dibuat_at into v_at;
  return jsonb_build_object('teks',v_teks,'waktu',to_char(v_at at time zone 'Asia/Jakarta','HH24:MI'));
end $$;

revoke all on function public.chat_contacts(uuid) from public,anon;
revoke all on function public.chat_thread(uuid,uuid) from public,anon;
revoke all on function public.chat_send(uuid,text) from public,anon;
grant execute on function public.chat_contacts(uuid),public.chat_thread(uuid,uuid),public.chat_send(uuid,text) to authenticated,service_role;

-- 2) Repair missing/incorrect feed_reports policies on the live database.
drop policy if exists feed_reports_create_self on public.feed_reports;
drop policy if exists feed_reports_read_owner_admin on public.feed_reports;
drop policy if exists feed_reports_update_admin on public.feed_reports;
create policy feed_reports_create_self on public.feed_reports for insert to authenticated
with check (reporter_id=(select auth.uid()) and private.feed_can_access(team_id));
create policy feed_reports_read_owner_admin on public.feed_reports for select to authenticated
using (reporter_id=(select auth.uid()) or coalesce(private.is_admin(),false));
create policy feed_reports_update_admin on public.feed_reports for update to authenticated
using (coalesce(private.is_admin(),false)) with check (coalesce(private.is_admin(),false));

-- 3) Cross-role assignment workflow. Existing task/report tables are retained.
create table if not exists public.tugas_penugasan (
  id uuid primary key default gen_random_uuid(),
  koordinator_wilayah_id bigint not null references public.koordinator_wilayah(id) on delete cascade,
  kader_id uuid not null references public.profiles(id) on delete cascade,
  dibuat_oleh uuid not null references public.profiles(id),
  judul text not null check (char_length(btrim(judul)) between 3 and 120),
  deskripsi text not null default '' check (char_length(deskripsi)<=2000),
  tenggat_at timestamptz,
  status text not null default 'assigned' check (status in ('assigned','accepted','in_progress','completed','cancelled')),
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now(),
  selesai_at timestamptz
);
create index if not exists tugas_penugasan_kader_status_idx on public.tugas_penugasan(kader_id,status,dibuat_at desc);
create index if not exists tugas_penugasan_team_created_idx on public.tugas_penugasan(koordinator_wilayah_id,dibuat_at desc);
alter table public.tugas_penugasan enable row level security;
drop policy if exists tugas_penugasan_select_scope on public.tugas_penugasan;
create policy tugas_penugasan_select_scope on public.tugas_penugasan for select to authenticated
using (
  kader_id=(select auth.uid()) or dibuat_oleh=(select auth.uid()) or
  exists(select 1 from public.koordinator_wilayah kw where kw.id=tugas_penugasan.koordinator_wilayah_id and kw.profile_id=(select auth.uid())) or
  coalesce(private.is_admin(),false)
);

create or replace function public.koor_tugas_buat(p_kader uuid,p_judul text,p_deskripsi text default '',p_tenggat timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=(select auth.uid()); v_team bigint; v_id uuid;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  select id into v_team from public.koordinator_wilayah where profile_id=v_uid and status='Aktif';
  if v_team is null then raise exception 'Hanya koordinator aktif yang dapat membuat tugas.' using errcode='42501'; end if;
  if not exists(select 1 from public.profile_kader pk join public.profiles p on p.id=pk.profile_id
    where pk.profile_id=p_kader and pk.koordinator_wilayah_id=v_team and p.aktif and coalesce(pk.status,'Aktif') not in ('Nonaktif','Menunggu Aktivasi')) then
    raise exception 'Kader bukan anggota aktif wilayah Anda.' using errcode='42501';
  end if;
  insert into public.tugas_penugasan(koordinator_wilayah_id,kader_id,dibuat_oleh,judul,deskripsi,tenggat_at)
  values(v_team,p_kader,v_uid,btrim(p_judul),coalesce(p_deskripsi,''),p_tenggat) returning id into v_id;
  return jsonb_build_object('id',v_id,'status','assigned');
end $$;

create or replace function public.tugas_penugasan_saya()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'judul',t.judul,'deskripsi',t.deskripsi,'status',t.status,
    'tenggat_at',t.tenggat_at,'dibuat_at',t.dibuat_at,'kader_id',t.kader_id,'kader_nama',pk.nama,
    'koordinator_nama',pc.nama) order by t.dibuat_at desc),'[]'::jsonb)
  from public.tugas_penugasan t
  left join public.profile_kader pk on pk.profile_id=t.kader_id
  left join public.profiles pc on pc.id=t.dibuat_oleh
  where t.kader_id=(select auth.uid()) or t.dibuat_oleh=(select auth.uid())
    or exists(select 1 from public.koordinator_wilayah kw where kw.id=t.koordinator_wilayah_id and kw.profile_id=(select auth.uid()))
    or coalesce(private.is_admin(),false);
$$;

create or replace function public.tugas_penugasan_status(p_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=(select auth.uid()); v_row public.tugas_penugasan%rowtype;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  if p_status not in ('accepted','in_progress','completed','cancelled') then raise exception 'Status tidak valid.' using errcode='22023'; end if;
  select * into v_row from public.tugas_penugasan where id=p_id for update;
  if not found then raise exception 'Tugas tidak ditemukan.' using errcode='P0002'; end if;
  if v_uid=v_row.kader_id then
    if p_status='cancelled' then raise exception 'Kader tidak dapat membatalkan penugasan.' using errcode='42501'; end if;
    if p_status='accepted' and v_row.status<>'assigned' then raise exception 'Status tugas sudah berubah.' using errcode='22023'; end if;
    if p_status='in_progress' and v_row.status not in ('accepted','in_progress') then raise exception 'Terima tugas terlebih dahulu.' using errcode='22023'; end if;
    if p_status='completed' and v_row.status not in ('accepted','in_progress') then raise exception 'Tugas belum dapat diselesaikan.' using errcode='22023'; end if;
  elsif v_uid=v_row.dibuat_oleh or coalesce(private.is_admin(),false) then
    if p_status not in ('cancelled','completed') then raise exception 'Koordinator hanya dapat membatalkan atau menyelesaikan tugas.' using errcode='42501'; end if;
  else raise exception 'Tidak berwenang mengubah tugas ini.' using errcode='42501'; end if;
  update public.tugas_penugasan set status=p_status,diubah_at=now(),selesai_at=case when p_status='completed' then now() else selesai_at end where id=p_id;
  return jsonb_build_object('id',p_id,'status',p_status);
end $$;
revoke all on function public.koor_tugas_buat(uuid,text,text,timestamptz) from public,anon;
revoke all on function public.tugas_penugasan_saya() from public,anon;
revoke all on function public.tugas_penugasan_status(uuid,text) from public,anon;
grant execute on function public.koor_tugas_buat(uuid,text,text,timestamptz),public.tugas_penugasan_saya(),public.tugas_penugasan_status(uuid,text) to authenticated;

-- 4) Unified operational report endpoint for all source types; no source data is copied.
create or replace function public.laporan_terpadu(p_tanggal date default current_date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid:=(select auth.uid()); v_role text; v_team bigint; v_out jsonb;
begin
  if v_uid is null then raise exception 'Sesi login tidak ditemukan.' using errcode='42501'; end if;
  select role into v_role from public.profiles where id=v_uid and aktif;
  if v_role='kader' then select koordinator_wilayah_id into v_team from public.profile_kader where profile_id=v_uid;
  elsif v_role='koordinator' then select id into v_team from public.koordinator_wilayah where profile_id=v_uid and status='Aktif'; end if;
  if v_role not in ('admin','koordinator') then raise exception 'Akses laporan terpadu tidak tersedia.' using errcode='42501'; end if;
  with rows as (
    select 'pemeriksaan'::text jenis,rp.id::text id,rp.kader_id,p.nama kader,r.nomor rw,rp.rt,rp.tanggal,
      jsonb_build_object('nama',rp.nama,'alamat',rp.alamat,'status',rp.st,'positif',rp.pos,'demam',rp.demam,'jentik',rp.pos_count) data
    from public.rumah_periksa rp join public.profiles p on p.id=rp.kader_id join public.rw r on r.id=rp.rw_id
    left join public.profile_kader pk on pk.profile_id=rp.kader_id
    where rp.tanggal=p_tanggal and rp.dihapus_at is null and (v_role='admin' or pk.koordinator_wilayah_id=v_team)
    union all
    select tl.jenis,tl.id::text,tl.kader_id,p.nama,r.nomor,tl.rt,tl.tanggal,coalesce(tl.d,'{}'::jsonb)
    from public.tugas_lapor tl join public.profiles p on p.id=tl.kader_id join public.rw r on r.id=tl.rw_id
    left join public.profile_kader pk on pk.profile_id=tl.kader_id
    where tl.tanggal=p_tanggal and (v_role='admin' or pk.koordinator_wilayah_id=v_team)
  )
  select jsonb_build_object('tanggal',p_tanggal,'total',count(*),'items',coalesce(jsonb_agg(jsonb_build_object(
    'jenis',jenis,'id',id,'kader_id',kader_id,'kader',kader,'rw',rw,'rt',rt,'tanggal',tanggal,'data',data
  ) order by jenis,kader,rw,rt),'[]'::jsonb)) into v_out from rows;
  return v_out;
end $$;
revoke all on function public.laporan_terpadu(date) from public,anon;
grant execute on function public.laporan_terpadu(date) to authenticated;


-- 5) Harden Admin's service-role messaging RPCs with the same relationship check.
create or replace function public.adm_pesan_kirim(p_uid uuid,p_id uuid,p_teks text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_teks text:=btrim(coalesce(p_teks,'')); v_at timestamptz;
begin
  if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then
    raise exception 'Akses admin tidak tersedia.' using errcode='42501';
  end if;
  if length(v_teks) not between 1 and 1000 then raise exception 'Pesan 1-1000 karakter.' using errcode='22023'; end if;
  if p_id=p_uid or not private.chat_can_contact(p_uid,p_id) then raise exception 'Percakapan tidak ditemukan.' using errcode='P0002'; end if;
  insert into public.pesan(dari,ke,teks) values(p_uid,p_id,v_teks) returning dibuat_at into v_at;
  return jsonb_build_object('teks',v_teks,'waktu',to_char(v_at at time zone 'Asia/Jakarta','HH24:MI'));
end $$;

create or replace function public.adm_pesan_get(p_uid uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_nama text;
begin
  if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then
    raise exception 'Akses admin tidak tersedia.' using errcode='42501';
  end if;
  if not private.chat_can_contact(p_uid,p_id) then raise exception 'Percakapan tidak ditemukan.' using errcode='P0002'; end if;
  select nama into v_nama from public.profiles where id=p_id and aktif;
  update public.pesan set dibaca_at=now() where dari=p_id and ke=p_uid and dibaca_at is null;
  return jsonb_build_object('id',p_id,'nama',v_nama,'pesan',coalesce((
    select jsonb_agg(jsonb_build_object('dari_saya',m.dari=p_uid,'teks',m.teks,
      'waktu',to_char(m.dibuat_at at time zone 'Asia/Jakarta','HH24:MI')) order by m.dibuat_at,m.id)
    from (select * from public.pesan where (dari=p_uid and ke=p_id) or (dari=p_id and ke=p_uid)
      order by dibuat_at desc,id desc limit 500) m),'[]'::jsonb));
end $$;

-- 6) Admin feed moderation/read API; service-role endpoint validates the admin UID.
create or replace function public.adm_feed_list(p_uid uuid,p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_out jsonb;
begin
  if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then raise exception 'Akses admin tidak tersedia.' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',x.id,'author_id',x.author_id,'author',x.author,'team_id',x.team_id,'content',x.content,'media_urls',x.media_urls,
    'created_at',x.created_at,'reports',x.reports,'report_status',x.report_status
  ) order by x.created_at desc),'[]'::jsonb) into v_out
  from (select fp.id,fp.author_id,p.nama author,fp.team_id,fp.content,fp.media_urls,fp.created_at,
    (select count(*) from public.feed_reports fr where fr.post_id=fp.id) reports,
    (select string_agg(distinct fr.status,',') from public.feed_reports fr where fr.post_id=fp.id) report_status
    from public.feed_posts fp join public.profiles p on p.id=fp.author_id
    order by fp.created_at desc limit greatest(1,least(coalesce(p_limit,50),100))) x;
  return v_out;
end $$;
create or replace function public.adm_feed_report_action(p_uid uuid,p_report uuid,p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then raise exception 'Akses admin tidak tersedia.' using errcode='42501'; end if;
  if p_status not in ('reviewed','dismissed','actioned') then raise exception 'Status moderasi tidak valid.' using errcode='22023'; end if;
  update public.feed_reports set status=p_status where id=p_report;
  get diagnostics v_count=row_count;
  if v_count=0 then raise exception 'Laporan konten tidak ditemukan.' using errcode='P0002'; end if;
  return jsonb_build_object('id',p_report,'status',p_status);
end $$;
revoke all on function public.adm_feed_list(uuid,integer),public.adm_feed_report_action(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.adm_feed_list(uuid,integer),public.adm_feed_report_action(uuid,uuid,text) to service_role;

-- 7) Retry failed sync events instead of permanently treating their log row as a duplicate.
create or replace function public.sync_log(p_dev text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid()); v_p public.profiles%rowtype; it jsonb;
  v_logid bigint; v_s bigint; v_t timestamptz; v_ev text; v_d jsonb;
  v_gagal boolean; v_retry boolean; v_ok int:=0; v_dup int:=0; v_err int:=0; v_skip int:=0;
begin
  if v_uid is null then raise exception 'Belum masuk' using errcode='28000'; end if;
  select * into v_p from public.profiles where id=v_uid and aktif and role='kader';
  if not found then raise exception 'Profil kader tidak ditemukan atau tidak aktif' using errcode='42501'; end if;
  if exists(select 1 from public.profile_kader pk where pk.profile_id=v_uid and pk.status='Nonaktif') then
    raise exception 'Akun kader telah dinonaktifkan oleh koordinator.' using errcode='42501';
  end if;
  if p_dev is null or length(p_dev) not between 4 and 64 then raise exception 'Perangkat tidak valid' using errcode='22023'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>500 then raise exception 'Daftar catatan tidak valid (maksimal 500)' using errcode='22023'; end if;
  for it in select e.value from jsonb_array_elements(p_items) with ordinality e(value,n)
    order by case when e.value->>'s' ~ '^[0-9]{1,15}$' then (e.value->>'s')::bigint end,e.n
  loop
    if it->>'u' is distinct from v_uid::text or not (coalesce(it->>'s','') ~ '^[0-9]{1,15}$'
      and coalesce(it->>'t','') ~ '^[0-9]{10,15}$' and coalesce(it->>'ev','')<>'') then
      v_skip:=v_skip+1; continue;
    end if;
    v_s:=(it->>'s')::bigint; v_t:=to_timestamp((it->>'t')::bigint/1000.0); v_ev:=left(it->>'ev',40); v_d:=it->'d';
    v_logid:=null; v_retry:=false;
    insert into public.jw_log(kader_id,dev,s,t,ev,d,h)
      values(v_uid,p_dev,v_s,v_t,v_ev,v_d,left(it->>'h',32))
      on conflict(kader_id,dev,s) do nothing returning id into v_logid;
    if v_logid is null then
      select id,(galat is not null) into v_logid,v_retry from public.jw_log where kader_id=v_uid and dev=p_dev and s=v_s;
      if v_logid is null or not v_retry then v_dup:=v_dup+1; continue; end if;
    end if;
    v_gagal:=false;
    begin
      if v_ev='house_add' then perform private.simpan_rumah(v_p,p_dev,v_d,v_t);
      elsif v_ev='house_edit' then perform private.simpan_rumah(v_p,p_dev,v_d->'neu',v_t);
      elsif v_ev='house_del' then update public.rumah_periksa set dihapus_at=now(),diubah_at=now()
        where kader_id=v_uid and client_id=(v_d->>'id')::bigint and dihapus_at is null;
      elsif v_ev in ('task_ulang','task_kasus','task_umum','task_kendala') then perform private.simpan_tugas(v_p,p_dev,substr(v_ev,6),v_d,v_t);
      elsif v_ev='photo' then insert into public.foto_bukti(id,kader_id,path,hash,dev,t,gps,via,w,h)
        values(left(v_d->>'id',40),v_uid,v_uid::text||'/'||left(v_d->>'id',40)||'.jpg',left(v_d->>'h',64),left(p_dev,64),
          to_timestamp(nullif(v_d->>'t','')::numeric/1000.0),v_d->'gps',v_d->>'via',nullif(v_d->>'w','')::int,nullif(v_d->>'hh','')::int)
        on conflict(kader_id,id) do nothing;
      end if;
    exception when others then v_gagal:=true;
    end;
    if v_gagal then update public.jw_log set galat='Gagal diproses (data tidak valid)' where id=v_logid; v_err:=v_err+1;
    else update public.jw_log set galat=null where id=v_logid; v_ok:=v_ok+1; end if;
  end loop;
  return jsonb_build_object('now',(extract(epoch from clock_timestamp())*1000)::bigint,
    'diterima',v_ok,'duplikat',v_dup,'galat',v_err,'dilewati',v_skip);
end $$;
revoke all on function public.sync_log(text,jsonb) from public,anon;
grant execute on function public.sync_log(text,jsonb) to authenticated;

