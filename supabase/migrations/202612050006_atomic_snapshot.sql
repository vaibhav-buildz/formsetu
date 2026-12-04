begin;
create or replace function public.formsetu_save_snapshot(p_form_id uuid,p_form jsonb,p_questions jsonb,p_publish boolean)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare current_form public.forms; question jsonb; question_id uuid; saved_id uuid; ids uuid[] := '{}'; position integer := 0; next_settings jsonb; versions jsonb;
begin
  select * into current_form from public.forms where id=p_form_id and user_id=auth.uid() for update;
  if not found then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_publish and current_form.status='published' then raise exception 'Already published' using errcode='23505'; end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions)>200 or nullif(trim(p_form->>'title'),'') is null then raise exception 'Invalid snapshot' using errcode='22023'; end if;
  for question in select value from jsonb_array_elements(p_questions) loop
    question_id := coalesce((question->>'id')::uuid,gen_random_uuid());
    if question_id=any(ids) or question->>'type' not in ('short_text','long_text','multiple_choice','checkbox','dropdown','file_upload','signature','phone','slot_booking','section_break') then raise exception 'Invalid question' using errcode='22023'; end if;
    ids := array_append(ids,question_id);
    insert into public.questions(id,form_id,title,description,type,required,position,options,settings,rules)
    values(question_id,p_form_id,coalesce(question->>'title',''),coalesce(question->>'description',''),question->>'type',coalesce((question->>'required')::boolean,false),position,coalesce(question->'options','[]'),coalesce(question->'settings','{}'),coalesce(question->'rules','[]'))
    on conflict(id) do update set title=excluded.title,description=excluded.description,type=excluded.type,required=excluded.required,position=excluded.position,options=excluded.options,settings=excluded.settings,rules=excluded.rules
    where questions.form_id=p_form_id returning id into saved_id;
    if saved_id is null then raise exception 'Foreign question' using errcode='42501'; end if;
    position := position+1;
  end loop;
  delete from public.questions where form_id=p_form_id and not(id=any(ids));
  versions := coalesce(current_form.settings->'versions','[]');
  next_settings := coalesce(p_form->'settings',current_form.settings)-'versions';
  if p_publish then
    versions := versions || jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'versionNumber',jsonb_array_length(versions)+1,'publishedAt',now(),'title',p_form->>'title','questions',p_questions,'settings',next_settings));
  end if;
  update public.forms set title=p_form->>'title',slug=coalesce(p_form->>'slug',slug),status=case when p_publish then 'published' else 'draft' end,
    settings=next_settings || jsonb_build_object('versions',versions),
    updated_at=now() where id=p_form_id returning * into current_form;
  return to_jsonb(current_form);
end $$;
revoke all on function public.formsetu_save_snapshot(uuid,jsonb,jsonb,boolean) from public,anon;
grant execute on function public.formsetu_save_snapshot(uuid,jsonb,jsonb,boolean) to authenticated;
commit;
