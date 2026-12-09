create or replace function private.trg_pesan_push()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_nama text; v_url text; v_judul text; v_isi text;
begin
  select coalesce(nullif(btrim(nama), ''), 'Pengguna') into v_nama from public.profiles where id=new.dari;
  v_judul := left('Pesan baru dari ' || coalesce(v_nama, 'Pengguna'), 120);
  v_isi := left(coalesce(new.teks, 'Anda menerima pesan baru.'), 300);
  v_url := './?p=pesan&c=' || new.dari::text || '#/obrolan/' || new.dari::text;
  perform private.inbox_tambah(new.ke,'pesan','info',v_judul,v_isi,v_url,'ps:' || new.id::text,jsonb_build_object('pesan_id',new.id,'peer_id',new.dari));
  if private.push_aktif() and exists(select 1 from public.push_langganan where user_id=new.ke) then
    perform private.kirim_push(jsonb_build_object('tipe','pesan','id',new.id,'user_id',new.ke,'dari',new.dari,
      'kunci','ps:' || new.id::text,'url',v_url,'judul',v_judul,'isi',left(new.teks,140)));
  end if;
  return null;
exception when others then raise warning 'trg_pesan_push: %', sqlerrm; return null;
end
$function$;

create or replace function private.trg_notifikasi_push()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_ids uuid[]; v_tk text; v_k text := 'nf:' || new.id;
begin
  select coalesce(array_agg(p.id order by p.id), '{}'::uuid[]) into v_ids
    from public.profiles p where p.aktif and (
      p.role in ('admin','developer')
      or (p.role='koordinator' and (new.rw is null or exists (
        select 1 from public.koordinator_wilayah kw where kw.profile_id=p.id and kw.status='Aktif' and new.rw between kw.rw_dari and kw.rw_sampai)))
      or (p.role='kader' and (new.rw is null or exists (
        select 1 from public.profile_kader pk join public.rw r on r.id=pk.rw_id where pk.profile_id=p.id and pk.status='Aktif' and r.nomor=new.rw)))
    );
  if coalesce(cardinality(v_ids),0)=0 then return null; end if;
  v_tk := case new.tingkat when 'darurat' then 'alarm' when 'perhatian' then 'penting' else 'info' end;
  insert into public.inbox(user_id,jenis,tingkat,judul,isi,tautan,kunci,meta)
  select u,'sistem',v_tk,left(new.judul,120),left(coalesce(new.isi,''),300),'#/beranda?bell=1',v_k,jsonb_build_object('nid',new.id)
  from unnest(v_ids) u on conflict(user_id,kunci) do nothing;
  if private.push_aktif() then perform private.kirim_push(jsonb_build_object('tipe','notifikasi','user_ids',to_jsonb(v_ids),
    'id',new.id,'kunci',v_k,'tingkat',new.tingkat,'jenis',new.jenis,'rw',new.rw,'judul',new.judul,'isi',left(new.isi,300))); end if;
  return null;
exception when others then raise warning 'trg_notifikasi_push: %', sqlerrm; return null;
end
$function$;
