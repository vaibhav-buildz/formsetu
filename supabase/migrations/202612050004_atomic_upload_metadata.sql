begin;
create or replace function public.formsetu_link_uploads()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare question_id uuid; storage_path text; object_metadata jsonb;
begin
  for question_id in select id from public.questions where form_id=new.form_id and type='file_upload' loop
    storage_path := new.answers->>question_id::text;
    if nullif(storage_path,'') is null then continue; end if;
    if split_part(storage_path,'/',1) <> new.form_id::text or storage_path like '%..%' then
      raise exception 'Invalid upload reference' using errcode='22023';
    end if;
    select metadata into object_metadata from storage.objects where bucket_id='response-files' and name=storage_path;
    if not found then raise exception 'Upload not found' using errcode='22023'; end if;
    insert into public.file_uploads(response_id,question_id,storage_path,file_name,file_size)
    values(new.id,question_id,storage_path,regexp_replace(regexp_replace(storage_path,'^.*/',''),'^[0-9]+-',''),coalesce((object_metadata->>'size')::bigint,0));
  end loop;
  return new;
end $$;
revoke all on function public.formsetu_link_uploads() from public,anon,authenticated;
drop trigger if exists formsetu_upload_links on public.responses;
create trigger formsetu_upload_links after insert on public.responses for each row execute function public.formsetu_link_uploads();
commit;
