create or replace function private.feed_can_access(p_team_id bigint)
returns boolean language sql stable security definer set search_path = '' as $function$
  select (select auth.uid()) is not null and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.aktif);
$function$;

drop policy if exists feed_media_read_team on storage.objects;
create policy feed_media_read_active_users on storage.objects for select to authenticated using (
 bucket_id='feed-media' and exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.aktif)
);

create or replace function private.trg_feed_post_publish_notification()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_nama text; v_isi text; v_url text; v_ids uuid[]; v_i integer; v_end integer;
begin
  select coalesce(nullif(btrim(p.nama), ''), 'Pengguna') into v_nama from public.profiles p where p.id = new.author_id and p.aktif;
  if v_nama is null then raise warning 'feed post notification: profil penulis tidak aktif untuk post %', new.id; return new; end if;
  v_isi := nullif(left(regexp_replace(btrim(coalesce(new.content, '')), '\s+', ' ', 'g'), 180), '');
  if v_isi is null then v_isi := 'Membagikan dokumentasi baru di Beranda.'; end if;
  v_url := './?p=beranda&post=' || new.id::text || '#/beranda?post=' || new.id::text;
  insert into public.inbox (user_id, jenis, tingkat, judul, isi, tautan, kunci, meta)
  select p.id, 'feed', 'info', left('Postingan baru dari ' || v_nama, 120), left(v_isi, 300), v_url,
         'feed-post:' || new.id::text, jsonb_build_object('post_id', new.id, 'author_id', new.author_id)
    from public.profiles p where p.aktif and p.role <> 'admin'
  on conflict (user_id, kunci) do nothing;
  select coalesce(array_agg(p.id order by p.id), '{}'::uuid[]) into v_ids from public.profiles p where p.aktif and p.role <> 'admin';
  if coalesce(cardinality(v_ids), 0) > 0 and private.push_aktif() then
    for v_i in 1..cardinality(v_ids) by 1000 loop
      v_end := least(v_i + 999, cardinality(v_ids));
      perform private.kirim_push(jsonb_build_object('tipe','feed','user_ids',to_jsonb(v_ids[v_i:v_end]),
        'id',new.id::text,'kunci','feed-post:' || new.id::text,'judul','Postingan baru dari ' || v_nama,
        'isi',v_isi,'url',v_url,'tingkat','info'));
    end loop;
  end if;
  return new;
exception when others then raise warning 'trg_feed_post_publish_notification gagal untuk post %: %', new.id, sqlerrm; return new;
end
$function$;

revoke all on function private.trg_feed_post_publish_notification() from public, anon, authenticated;
drop trigger if exists feed_posts_publish_notification on public.feed_posts;
create trigger feed_posts_publish_notification after insert on public.feed_posts for each row execute function private.trg_feed_post_publish_notification();
