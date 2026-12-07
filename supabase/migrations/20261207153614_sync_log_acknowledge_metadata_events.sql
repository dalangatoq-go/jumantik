create or replace function public.sync_log(p_dev text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_p public.profiles%rowtype; it jsonb; v_logid bigint; v_s bigint; v_t timestamptz; v_ev text; v_d jsonb; v_gagal boolean; v_retry boolean; v_ok int:=0; v_dup int:=0; v_err int:=0; v_skip int:=0;
begin
 if v_uid is null then raise exception 'Belum masuk' using errcode='28000'; end if;
 select * into v_p from public.profiles where id=v_uid and aktif and role='kader';
 if not found then raise exception 'Profil kader tidak ditemukan atau tidak aktif' using errcode='42501'; end if;
 if exists(select 1 from public.profile_kader pk where pk.profile_id=v_uid and pk.status='Nonaktif') then raise exception 'Akun kader telah dinonaktifkan oleh koordinator.' using errcode='42501'; end if;
 if p_dev is null or length(p_dev) not between 4 and 64 then raise exception 'Perangkat tidak valid' using errcode='22023'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>500 then raise exception 'Daftar catatan tidak valid (maksimal 500)' using errcode='22023'; end if;
 for it in select e.value from jsonb_array_elements(p_items) with ordinality e(value,n) order by case when e.value->>'s' ~ '^[0-9]{1,15}$' then (e.value->>'s')::bigint end,e.n loop
  if it->>'u' is distinct from v_uid::text or not(coalesce(it->>'s','')~'^[0-9]{1,15}$' and coalesce(it->>'t','')~'^[0-9]{10,15}$' and coalesce(it->>'ev','')<>'') then v_skip:=v_skip+1; continue; end if;
  v_s:=(it->>'s')::bigint; v_t:=to_timestamp((it->>'t')::bigint/1000.0); v_ev:=left(it->>'ev',40); v_d:=it->'d'; v_logid:=null; v_retry:=false;
  insert into public.jw_log(kader_id,dev,s,t,ev,d,h) values(v_uid,p_dev,v_s,v_t,v_ev,v_d,left(it->>'h',32)) on conflict(kader_id,dev,s) do nothing returning id into v_logid;
  if v_logid is null then select id,(galat is not null) into v_logid,v_retry from public.jw_log where kader_id=v_uid and dev=p_dev and s=v_s; if v_logid is null or not v_retry then v_dup:=v_dup+1; continue; end if; end if;
  v_gagal:=false;
  begin
   if v_ev='house_add' then perform private.simpan_rumah(v_p,p_dev,v_d,v_t);
   elsif v_ev='house_edit' then perform private.simpan_rumah(v_p,p_dev,v_d->'neu',v_t);
   elsif v_ev='house_del' then update public.rumah_periksa set dihapus_at=now(),diubah_at=now() where kader_id=v_uid and client_id=(v_d->>'id')::bigint and dihapus_at is null;
   elsif v_ev in('task_ulang','task_kasus','task_umum','task_kendala') then perform private.simpan_tugas(v_p,p_dev,substr(v_ev,6),v_d,v_t);
   elsif v_ev='photo' then insert into public.foto_bukti(id,kader_id,path,hash,dev,t,gps,via,w,h) values(left(v_d->>'id',40),v_uid,v_uid::text||'/'||left(v_d->>'id',40)||'.jpg',left(v_d->>'h',64),left(p_dev,64),to_timestamp(nullif(v_d->>'t','')::numeric/1000.0),v_d->'gps',v_d->>'via',nullif(v_d->>'w','')::int,nullif(v_d->>'hh','')::int) on conflict(kader_id,id) do nothing;
   elsif v_ev='photo_del' then delete from public.foto_bukti where kader_id=v_uid and id=left(v_d->>'id',40);
   elsif v_ev in('clock_back','info_mg','login','logout','week_reset','app_installed','install_banner','install_tap','install_choice','perm','perm_popup','pwa_state') then null;
   else raise exception 'Jenis catatan tidak dikenali.' using errcode='22023';
   end if;
  exception when others then v_gagal:=true; end;
  if v_gagal then update public.jw_log set galat='Gagal diproses (data tidak valid)' where id=v_logid; v_err:=v_err+1;
  else update public.jw_log set galat=null where id=v_logid; v_ok:=v_ok+1; end if;
 end loop;
 return jsonb_build_object('now',(extract(epoch from clock_timestamp())*1000)::bigint,'diterima',v_ok,'duplikat',v_dup,'galat',v_err,'dilewati',v_skip);
end $$;
revoke all on function public.sync_log(text,jsonb) from public,anon;
grant execute on function public.sync_log(text,jsonb) to authenticated;
