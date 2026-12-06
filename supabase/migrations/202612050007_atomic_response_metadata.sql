begin;
create or replace function public.formsetu_attach_certificate(p_response_id uuid,p_path text)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
  update public.responses set metadata=jsonb_set(coalesce(metadata,'{}'),'{certificate_path}',to_jsonb(p_path))
    where id=p_response_id and p_path=form_id::text || '/' || id::text || '.pdf'
    and exists(select 1 from storage.objects where bucket_id='certificates' and name=p_path);
  return found;
end $$;
revoke all on function public.formsetu_attach_certificate(uuid,text) from public,anon,authenticated;
grant execute on function public.formsetu_attach_certificate(uuid,text) to service_role;
commit;
