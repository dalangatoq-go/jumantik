-- Keep community media private to the assigned coordinator team.
update storage.buckets set public=false where id='feed-media';
drop policy if exists feed_media_read_public on storage.objects;
drop policy if exists feed_media_read_team on storage.objects;
create policy feed_media_read_team on storage.objects
for select to authenticated
using (
  bucket_id='feed-media'
  and (
    coalesce(private.is_admin(),false)
    or private.feed_team_id((storage.foldername(name))[1]::uuid)=private.feed_team_id((select auth.uid()))
  )
);

comment on column public.feed_posts.media_urls is 'Storage object paths in private bucket feed-media; clients must create team-authorized signed URLs.';
