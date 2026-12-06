begin;

-- Service-only functions preserve the existing schema and rows. Deployment must
-- first verify that the installed tables match the application's contracts.
create table if not exists public.formsetu_submission_keys (
  form_id uuid not null references public.forms(id) on delete cascade,
  key text not null check(length(key) between 16 and 128),
  response_id uuid not null references public.responses(id) on delete cascade,
  request_hash text not null,
  primary key(form_id, key)
);
alter table public.formsetu_submission_keys enable row level security;
revoke all on public.formsetu_submission_keys from public, anon, authenticated;
grant all on public.formsetu_submission_keys to service_role;

create or replace function public.formsetu_insert_response(p_row jsonb, p_key text default null)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare f public.forms; result public.responses; response_limit integer; previous public.formsetu_submission_keys; request_hash text;
begin
  if jsonb_typeof(p_row->'answers') is distinct from 'object' then raise exception 'Invalid answers' using errcode='22023'; end if;
  select * into f from public.forms where id = (p_row->>'form_id')::uuid for update;
  if not found or f.status <> 'published' then raise exception 'Form unavailable' using errcode = 'P0001'; end if;
  if p_key is not null then
    if length(p_key) < 16 or length(p_key) > 128 then raise exception 'Invalid idempotency key' using errcode = '22023'; end if;
    request_hash := encode(sha256(convert_to((p_row - 'metadata')::text, 'UTF8')), 'hex');
    select * into previous from public.formsetu_submission_keys where form_id=f.id and key=p_key;
    if found then
      if previous.request_hash <> request_hash then raise exception 'Idempotency conflict' using errcode = '23505'; end if;
      select * into result from public.responses where id=previous.response_id;
      return to_jsonb(result) || jsonb_build_object('_replayed', true);
    end if;
  end if;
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
  if p_key is not null then insert into public.formsetu_submission_keys(form_id,key,response_id,request_hash) values(f.id,p_key,result.id,request_hash); end if;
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

revoke all on function public.formsetu_insert_response(jsonb,text) from public, anon, authenticated;
grant execute on function public.formsetu_insert_response(jsonb,text) to service_role;
revoke all on function public.formsetu_reorder_questions(uuid, uuid[]) from public, anon;
grant execute on function public.formsetu_reorder_questions(uuid, uuid[]) to authenticated;
commit;
