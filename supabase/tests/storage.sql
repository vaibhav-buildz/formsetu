-- Disposable local stack only. These policies are fixtures, not production RLS evidence.
insert into storage.buckets(id,name,public,file_size_limit) values('response-files','response-files',false,5242880),('certificates','certificates',false,5242880),('avatars','avatars',true,5242880),('org-assets','org-assets',true,5242880)
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit;
create or replace function public.test_published_upload(path text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select 1 from public.forms where id::text=split_part(path,'/',1) and status='published');
$$;
create or replace function public.test_owner_upload(path text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select 1 from public.forms where id::text=split_part(path,'/',1) and user_id=auth.uid());
$$;
revoke all on function public.test_published_upload(text),public.test_owner_upload(text) from public;
grant execute on function public.test_published_upload(text),public.test_owner_upload(text) to anon,authenticated;
drop policy if exists test_public_upload on storage.objects;
create policy test_public_upload on storage.objects for insert to anon,authenticated with check(bucket_id='response-files' and public.test_published_upload(name));
drop policy if exists test_owner_download on storage.objects;
create policy test_owner_download on storage.objects for select to authenticated using(bucket_id='response-files' and public.test_owner_upload(name));
drop policy if exists test_profile_assets on storage.objects;
create policy test_profile_assets on storage.objects for all to authenticated using(bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text) with check(bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text);
