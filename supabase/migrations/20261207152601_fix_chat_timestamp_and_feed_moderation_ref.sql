create or replace function public.chat_thread(p_peer uuid,p_uid uuid default auth.uid())
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=(select auth.uid()); v_name text; v_rows jsonb;
begin
 if v_uid is null and coalesce(auth.role(),'')<>'service_role' then raise exception 'Sesi tidak ditemukan.' using errcode='42501'; end if;
 if p_uid is null or (v_uid is not null and p_uid<>v_uid) then raise exception 'Tidak berwenang.' using errcode='42501'; end if;
 if not private.chat_can_contact(p_uid,p_peer) then raise exception 'Kontak tidak tersedia pada wilayah Anda.' using errcode='42501'; end if;
 select nama into v_name from public.profiles where id=p_peer and aktif;
 update public.pesan set dibaca_at=now() where dari=p_peer and ke=p_uid and dibaca_at is null;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'dari_saya',m.dari=p_uid,'teks',m.teks,'waktu',to_char(m.dibuat_at at time zone 'Asia/Jakarta','HH24:MI'),'waktu_iso',m.dibuat_at) order by m.dibuat_at,m.id),'[]'::jsonb)
 into v_rows from (select * from public.pesan where (dari=p_uid and ke=p_peer) or (dari=p_peer and ke=p_uid) order by dibuat_at desc,id desc limit 500) m;
 return jsonb_build_object('id',p_peer,'nama',v_name,'pesan',v_rows);
end $$;

create or replace function public.adm_feed_list(p_uid uuid,p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_out jsonb;
begin
 if not exists(select 1 from public.profiles where id=p_uid and aktif and role='admin') then raise exception 'Akses admin tidak tersedia.' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'author_id',x.author_id,'author',x.author,'team_id',x.team_id,'content',x.content,'media_urls',x.media_urls,'created_at',x.created_at,'reports',x.reports,'report_status',x.report_status,'report_id',x.report_id) order by x.created_at desc),'[]'::jsonb) into v_out
 from (select fp.id,fp.author_id,p.nama author,fp.team_id,fp.content,fp.media_urls,fp.created_at,
  (select count(*) from public.feed_reports fr where fr.post_id=fp.id) reports,
  (select string_agg(distinct fr.status,',') from public.feed_reports fr where fr.post_id=fp.id) report_status,
  (select fr.id from public.feed_reports fr where fr.post_id=fp.id order by fr.created_at desc limit 1) report_id
  from public.feed_posts fp join public.profiles p on p.id=fp.author_id order by fp.created_at desc limit greatest(1,least(coalesce(p_limit,50),100))) x;
 return v_out;
end $$;
revoke all on function public.adm_feed_list(uuid,integer) from public,anon,authenticated;
grant execute on function public.adm_feed_list(uuid,integer) to service_role;
