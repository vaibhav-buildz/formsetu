begin;
-- Prepared from the authorized production catalog. Requires reviewed cutover;
-- private raw rows break old-main public reads. Never apply test fixtures here.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text
);
alter table public.profiles enable row level security;
alter table public.forms enable row level security;
alter table public.questions enable row level security;
alter table public.org_profiles enable row level security;
alter table public.responses enable row level security;
alter table public.file_uploads enable row level security;
alter table public.email_otp_verifications enable row level security;

revoke all on public.forms,public.questions,public.org_profiles,public.profiles from public,anon,authenticated;
grant select,insert,update,delete on public.forms,public.questions,public.org_profiles,public.profiles to authenticated;
grant all on public.forms,public.questions,public.org_profiles,public.profiles to service_role;
revoke all on public.responses,public.file_uploads,public.email_otp_verifications from public,anon,authenticated;
grant select on public.responses to authenticated;
grant all on public.responses,public.file_uploads,public.email_otp_verifications to service_role;

drop policy if exists "Anyone can view published forms" on public.forms;
drop policy if exists "Anyone can view questions of published forms" on public.questions;
drop policy if exists "Anyone can submit responses" on public.responses;
drop policy if exists "Anyone can upload files to responses" on public.file_uploads;
drop policy if exists "Form owners view file uploads" on public.file_uploads;
drop policy if exists "Anyone can insert OTP requests" on public.email_otp_verifications;
drop policy if exists "Anyone can read own OTP by email match" on public.email_otp_verifications;
drop policy if exists "Anyone can update own OTP" on public.email_otp_verifications;

-- Restrictive boundaries also cap any unanticipated permissive policy.
create policy formsetu_forms_boundary on public.forms as restrictive for all to anon,authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy formsetu_questions_boundary on public.questions as restrictive for all to anon,authenticated
  using(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid()))
  with check(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid()));
create policy formsetu_org_boundary on public.org_profiles as restrictive for all to anon,authenticated
  using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy formsetu_profiles_owner on public.profiles for all to authenticated
  using(id=auth.uid()) with check(id=auth.uid());
create policy formsetu_profiles_boundary on public.profiles as restrictive for all to anon,authenticated
  using(id=auth.uid()) with check(id=auth.uid());
create policy formsetu_responses_boundary on public.responses as restrictive for select to anon,authenticated
  using(exists(select 1 from public.forms f where f.id=form_id and f.user_id=auth.uid()));
create policy formsetu_responses_no_insert on public.responses as restrictive for insert to anon,authenticated with check(false);
create policy formsetu_responses_no_update on public.responses as restrictive for update to anon,authenticated using(false) with check(false);
create policy formsetu_responses_no_delete on public.responses as restrictive for delete to anon,authenticated using(false);
create policy formsetu_files_service_only on public.file_uploads as restrictive for all to anon,authenticated using(false) with check(false);
create policy formsetu_otp_service_only on public.email_otp_verifications as restrictive for all to anon,authenticated using(false) with check(false);

create index if not exists formsetu_forms_user_idx on public.forms(user_id);
create index if not exists formsetu_questions_form_idx on public.questions(form_id);
create index if not exists formsetu_responses_form_idx on public.responses(form_id);
create index if not exists formsetu_responses_email_idx on public.responses(respondent_email);
create index if not exists formsetu_otp_lookup_idx on public.email_otp_verifications(form_id,email);
create index if not exists formsetu_upload_response_idx on public.file_uploads(response_id);
create index if not exists formsetu_upload_question_idx on public.file_uploads(question_id);
do $$ begin
  if not exists(select 1 from pg_constraint where conrelid='public.file_uploads'::regclass and conname='file_uploads_question_id_fkey') then
    alter table public.file_uploads add constraint file_uploads_question_id_fkey foreign key(question_id) references public.questions(id) on delete cascade not valid;
  end if;
end $$;
alter table public.file_uploads validate constraint file_uploads_question_id_fkey;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict(id) do nothing;
update storage.buckets set file_size_limit=5242880,allowed_mime_types=array['image/png','image/jpeg','image/webp'] where id in ('avatars','org-assets');
update storage.buckets set public=false,file_size_limit=5242880 where id in ('response-files','certificates');
-- The application does not use the legacy signature bucket; its contents are sensitive.
update storage.buckets set public=false where id='signatures';

-- Boolean-only publication check is required after removing raw anonymous form reads.
create or replace function public.formsetu_can_upload_response(path text) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
  select path not like '%..%' and length(split_part(path,'/',2))>0 and exists(
    select 1 from public.forms f where f.id::text=split_part(path,'/',1) and f.status='published'
  );
$$;
create or replace function public.formsetu_owns_upload(path text) returns boolean
language plpgsql stable security invoker set search_path=public,pg_temp as $$
begin
  -- Anonymous roles have no raw forms grant. Return before preparing that query.
  if current_user <> 'authenticated' or auth.uid() is null then return false; end if;
  return exists(select 1 from public.forms f where f.id::text=split_part(path,'/',1) and f.user_id=auth.uid());
end;
$$;
revoke all on function public.formsetu_can_upload_response(text),public.formsetu_owns_upload(text) from public,anon,authenticated;
grant execute on function public.formsetu_can_upload_response(text) to anon,authenticated;
grant execute on function public.formsetu_owns_upload(text) to anon,authenticated;

drop policy if exists "Anyone can upload response files" on storage.objects;
drop policy if exists "Form owners can view response files" on storage.objects;
drop policy if exists "Public can view org assets" on storage.objects;
drop policy if exists "Users can upload own org assets" on storage.objects;
create policy formsetu_storage_read on storage.objects for select to anon,authenticated using(
  (bucket_id='response-files' and public.formsetu_owns_upload(name)) or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
create policy formsetu_storage_insert on storage.objects for insert to anon,authenticated with check(
  (bucket_id='response-files' and public.formsetu_can_upload_response(name)) or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
create policy formsetu_storage_update on storage.objects for update to authenticated using(
  bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text)
  with check(bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text);
create policy formsetu_storage_delete on storage.objects for delete to authenticated using(
  bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text);

-- Limit these boundaries to this application's buckets; do not alter other apps.
create policy formsetu_storage_read_boundary on storage.objects as restrictive for select to anon,authenticated using(
  bucket_id not in ('response-files','certificates','signatures','avatars','org-assets') or
  (bucket_id='response-files' and public.formsetu_owns_upload(name)) or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
create policy formsetu_storage_insert_boundary on storage.objects as restrictive for insert to anon,authenticated with check(
  bucket_id not in ('response-files','certificates','signatures','avatars','org-assets') or
  (bucket_id='response-files' and public.formsetu_can_upload_response(name)) or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
create policy formsetu_storage_update_boundary on storage.objects as restrictive for update to anon,authenticated using(
  bucket_id not in ('response-files','certificates','signatures','avatars','org-assets') or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text))
  with check(bucket_id not in ('response-files','certificates','signatures','avatars','org-assets') or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
create policy formsetu_storage_delete_boundary on storage.objects as restrictive for delete to anon,authenticated using(
  bucket_id not in ('response-files','certificates','signatures','avatars','org-assets') or
  (bucket_id in ('avatars','org-assets') and split_part(name,'/',1)=auth.uid()::text));
notify pgrst,'reload schema';
commit;
