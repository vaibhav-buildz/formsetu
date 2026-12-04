begin;

-- Service-only functions preserve the existing schema and rows. Deployment must
-- first verify that the installed tables match the application's contracts.
create or replace function public.formsetu_insert_response(p_row jsonb)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare f public.forms; result public.responses; response_limit integer;
begin
  select * into f from public.forms where id = (p_row->>'form_id')::uuid for update;
  if not found or f.status <> 'published' then raise exception 'Form unavailable' using errcode = 'P0001'; end if;
  if nullif(f.settings->>'expires_at','') is not null and (f.settings->>'expires_at')::timestamptz <= now() then
    raise exception 'Form expired' using errcode = 'P0001';
  end if;
  if (f.settings->>'response_limit') ~ '^[0-9]+$' then
    response_limit := (f.settings->>'response_limit')::integer;
    if response_limit > 0 and (select count(*) from public.responses where form_id = f.id) >= response_limit then
      raise exception 'Response limit reached' using errcode = 'P0001';
    end if;
  end if;
  insert into public.responses(form_id, answers, metadata, respondent_email)
    values(f.id, p_row->'answers', coalesce(p_row->'metadata','{}'::jsonb), p_row->>'respondent_email') returning * into result;
  if p_row ? 'verification_method' and exists(select 1 from information_schema.columns where table_schema = 'public' and table_name = 'responses' and column_name = 'verification_method') then
    execute 'update public.responses set verification_method = $1 where id = $2'
      using p_row->>'verification_method', result.id;
    select * into result from public.responses where id = result.id;
  end if;
  return to_jsonb(result);
end $$;

create or replace function public.formsetu_reorder_questions(p_form_id uuid, p_ids uuid[])
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  perform 1 from public.forms where id = p_form_id and user_id = auth.uid() for update;
  if not found then raise exception 'Forbidden' using errcode = '42501'; end if;
  if cardinality(p_ids) <> (select count(*) from public.questions where form_id = p_form_id)
    or cardinality(p_ids) <> (select count(distinct id) from unnest(p_ids) id)
    or exists(select 1 from unnest(p_ids) id where not exists(select 1 from public.questions q where q.id = id and q.form_id = p_form_id)) then
    raise exception 'Question set mismatch' using errcode = '22023';
  end if;
  update public.questions q set position = ordered.ordinality - 1
    from unnest(p_ids) with ordinality ordered(id, ordinality)
    where q.id = ordered.id and q.form_id = p_form_id;
end $$;

revoke all on function public.formsetu_insert_response(jsonb) from public, anon, authenticated;
grant execute on function public.formsetu_insert_response(jsonb) to service_role;
revoke all on function public.formsetu_reorder_questions(uuid, uuid[]) from public, anon;
grant execute on function public.formsetu_reorder_questions(uuid, uuid[]) to authenticated;
commit;
