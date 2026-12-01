-- Applied to project jumantik 2027 on 2026-12-01.
-- A coordinator-deactivated cadre must not be able to enter the operational PWA
-- or submit offline events after the role status has been changed to Nonaktif.

create or replace function public.kegiatan_saya()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    'id', p.id, 'nama', p.nama, 'role', p.role,
    'rt', coalesce(pk.rt, p.rt), 'rw', r.nomor,
    'rtrw', lpad(coalesce(pk.rt, p.rt)::text, 2, '0') || '/' || lpad(r.nomor::text, 3, '0'),
    'kel', k.nama, 'kec', k.kecamatan, 'kota', k.kota, 'alamat', p.alamat,
    'koor', coalesce(c.nama, kw.nama,
      (select c2.nama from public.profiles c2 where c2.rw_id = p.rw_id and c2.role = 'koordinator' and c2.aktif order by c2.created_at limit 1)),
    'koor_telepon', kw.telepon,
    'wilayah', case when kw.id is null then null else jsonb_build_object('rw_dari', kw.rw_dari, 'rw_sampai', kw.rw_sampai) end,
    'tgl', (now() at time zone 'Asia/Jakarta')::date,
    'mg', least(5, ceil(extract(day from (now() at time zone 'Asia/Jakarta')) / 7.0)::int)
  )
  from public.profiles p
  join public.rw r on r.id = p.rw_id
  join public.kelurahan k on k.id = r.kelurahan_id
  left join public.profile_kader pk on pk.profile_id = p.id
  left join public.koordinator_wilayah kw on kw.id = pk.koordinator_wilayah_id
  left join public.profiles c on c.id = coalesce(pk.koordinator_id, p.koordinator_id)
  where p.id = (select auth.uid())
    and p.aktif
    and not exists (
      select 1 from public.profile_kader blocked
      where blocked.profile_id = p.id and blocked.status = 'Nonaktif'
    );
$function$;

create or replace function public.sync_log(p_dev text, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_p public.profiles%rowtype;
  it jsonb;
  v_logid bigint;
  v_s bigint;
  v_t timestamptz;
  v_ev text;
  v_d jsonb;
  v_gagal boolean;
  v_ok int := 0;
  v_dup int := 0;
  v_err int := 0;
  v_skip int := 0;
begin
  if v_uid is null then raise exception 'Belum masuk' using errcode = '28000'; end if;
  select * into v_p from public.profiles where id = v_uid and aktif and role = 'kader';
  if not found then raise exception 'Profil kader tidak ditemukan atau tidak aktif' using errcode = '42501'; end if;
  if exists (select 1 from public.profile_kader pk where pk.profile_id = v_uid and pk.status = 'Nonaktif') then
    raise exception 'Akun kader telah dinonaktifkan oleh koordinator.' using errcode = '42501';
  end if;
  if p_dev is null or length(p_dev) not between 4 and 64 then raise exception 'Perangkat tidak valid' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 500 then
    raise exception 'Daftar catatan tidak valid (maksimal 500)' using errcode = '22023';
  end if;
  for it in
    select e.value from jsonb_array_elements(p_items) with ordinality as e(value, n)
    order by case when e.value ->> 's' ~ '^[0-9]{1,15}$' then (e.value ->> 's')::bigint end, e.n
  loop
    if it ->> 'u' is distinct from v_uid::text
       or not (coalesce(it ->> 's', '') ~ '^[0-9]{1,15}$'
               and coalesce(it ->> 't', '') ~ '^[0-9]{10,15}$'
               and coalesce(it ->> 'ev', '') <> '') then
      v_skip := v_skip + 1; continue;
    end if;
    v_s := (it ->> 's')::bigint;
    v_t := to_timestamp((it ->> 't')::bigint / 1000.0);
    v_ev := left(it ->> 'ev', 40);
    v_d := it -> 'd';
    v_logid := null;
    insert into public.jw_log (kader_id, dev, s, t, ev, d, h)
    values (v_uid, p_dev, v_s, v_t, v_ev, v_d, left(it ->> 'h', 32))
    on conflict (kader_id, dev, s) do nothing returning id into v_logid;
    if v_logid is null then v_dup := v_dup + 1; continue; end if;
    v_gagal := false;
    begin
      if v_ev = 'house_add' then
        perform private.simpan_rumah(v_p, p_dev, v_d, v_t);
      elsif v_ev = 'house_edit' then
        perform private.simpan_rumah(v_p, p_dev, v_d -> 'neu', v_t);
      elsif v_ev = 'house_del' then
        update public.rumah_periksa set dihapus_at = now(), diubah_at = now()
        where kader_id = v_uid and client_id = (v_d ->> 'id')::bigint and dihapus_at is null;
      elsif v_ev in ('task_ulang', 'task_kasus', 'task_umum', 'task_kendala') then
        perform private.simpan_tugas(v_p, p_dev, substr(v_ev, 6), v_d, v_t);
      elsif v_ev = 'photo' then
        insert into public.foto_bukti (id, kader_id, path, hash, dev, t, gps, via, w, h)
        values (
          left(v_d ->> 'id', 40), v_uid, v_uid::text || '/' || left(v_d ->> 'id', 40) || '.jpg',
          left(v_d ->> 'h', 64), left(p_dev, 64),
          to_timestamp(nullif(v_d ->> 't', '')::numeric / 1000.0),
          v_d -> 'gps', v_d ->> 'via', nullif(v_d ->> 'w', '')::int, nullif(v_d ->> 'hh', '')::int
        ) on conflict (kader_id, id) do nothing;
      end if;
    exception when others then v_gagal := true;
    end;
    if v_gagal then
      update public.jw_log set galat = 'Gagal diproses (data tidak valid)' where id = v_logid;
      v_err := v_err + 1;
    else v_ok := v_ok + 1;
    end if;
  end loop;
  return jsonb_build_object(
    'now', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'diterima', v_ok, 'duplikat', v_dup, 'galat', v_err, 'dilewati', v_skip
  );
end;
$function$;
