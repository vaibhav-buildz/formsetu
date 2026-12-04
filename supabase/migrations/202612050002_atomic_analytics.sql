begin;
create or replace function public.formsetu_record_event(p_form_id uuid,p_question_id uuid,p_event text)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare current_settings jsonb; analytics jsonb; counts jsonb; field text;
begin
  field := case p_event when 'question_viewed' then 'views' when 'question_answered' then 'answers' when 'question_abandoned' then 'drops' end;
  if field is null then raise exception 'Invalid event' using errcode='22023'; end if;
  select settings into current_settings from public.forms where id=p_form_id and status='published' for update;
  if not found then return false; end if;
  if not exists(select 1 from public.questions where id=p_question_id and form_id=p_form_id) then return false; end if;
  analytics := coalesce(current_settings->'analytics','{}'::jsonb);
  counts := coalesce(analytics->'questions'->p_question_id::text,'{"views":0,"answers":0,"drops":0}'::jsonb);
  counts := jsonb_set(counts,array[field],to_jsonb(coalesce((counts->>field)::bigint,0)+1));
  analytics := jsonb_set(analytics,'{questions}',coalesce(analytics->'questions','{}'::jsonb) || jsonb_build_object(p_question_id::text,counts));
  update public.forms set settings=jsonb_set(current_settings,'{analytics}',analytics) where id=p_form_id;
  return true;
end $$;
revoke all on function public.formsetu_record_event(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.formsetu_record_event(uuid,uuid,text) to service_role;
commit;
