begin;
create or replace function public.formsetu_create_form(p_form jsonb, p_questions jsonb default '[]')
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare result public.forms; question jsonb; question_position integer := 0; owner_id uuid;
begin
  owner_id := (p_form->>'user_id')::uuid;
  if auth.role() is distinct from 'service_role' and owner_id is distinct from auth.uid() then
    raise exception 'Forbidden' using errcode='42501';
  end if;
  if jsonb_typeof(p_questions) is distinct from 'array' then raise exception 'Invalid questions' using errcode='22023'; end if;
  if jsonb_array_length(p_questions) > 200 then raise exception 'Too many questions' using errcode='22023'; end if;
  insert into public.forms(user_id,title,description,slug,status,settings)
    values(owner_id,coalesce(p_form->>'title','Untitled Form'),coalesce(p_form->>'description',''),p_form->>'slug',coalesce(p_form->>'status','draft'),coalesce(p_form->'settings','{}')) returning * into result;
  for question in select value from jsonb_array_elements(p_questions) loop
    if nullif(question->>'type','') is null then raise exception 'Question type required' using errcode='22023'; end if;
    insert into public.questions(id,form_id,title,description,type,required,position,options,settings,rules)
      values(coalesce((question->>'id')::uuid,gen_random_uuid()),result.id,coalesce(question->>'title',''),coalesce(question->>'description',''),question->>'type',coalesce((question->>'required')::boolean,false),question_position,coalesce(question->'options','[]'),coalesce(question->'settings','{}'),coalesce(question->'rules','[]'));
    question_position := question_position + 1;
  end loop;
  return to_jsonb(result);
end $$;
revoke all on function public.formsetu_create_form(jsonb,jsonb) from public,anon;
grant execute on function public.formsetu_create_form(jsonb,jsonb) to authenticated,service_role;
commit;
