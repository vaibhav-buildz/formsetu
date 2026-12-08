-- SELECT-only equivalent of release-preflight.sql, with extra data-risk counts.
-- PostgreSQL 16+; audited production is 17.6. No record contents are returned.
select jsonb_build_object(
 'missingColumns', (select coalesce(jsonb_agg(r.table_name||'.'||r.column_name),'[]'::jsonb) from (values
  ('forms','id','uuid'),('forms','user_id','uuid'),('forms','settings','jsonb'),
  ('questions','id','uuid'),('questions','form_id','uuid'),('questions','position','integer'),('questions','rules','jsonb'),
  ('responses','id','uuid'),('responses','form_id','uuid'),('responses','answers','jsonb'),('responses','metadata','jsonb'),
  ('file_uploads','response_id','uuid'),('file_uploads','question_id','uuid'),('file_uploads','storage_path','text'),
  ('email_otp_verifications','otp','text')
 ) r(table_name,column_name,data_type) where not exists(select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=r.table_name and c.column_name=r.column_name and c.data_type=r.data_type)),
 'invalidFormsJSON', (select count(*) from public.forms where jsonb_typeof(settings) is distinct from 'object'),
 'invalidResponsesJSON', (select count(*) from public.responses where jsonb_typeof(answers) is distinct from 'object' or jsonb_typeof(metadata) is distinct from 'object'),
 'invalidExpiry', (select count(*) from public.forms where nullif(settings->>'expires_at','') is not null and not pg_input_is_valid(settings->>'expires_at','timestamp with time zone')),
 'invalidQuota', (select count(*) from public.forms where nullif(settings->>'response_limit','') is not null and case when pg_input_is_valid(settings->>'response_limit','integer') then (settings->>'response_limit')::integer<0 else true end),
 'orphanUploadQuestions', (select count(*) from public.file_uploads f left join public.questions q on q.id=f.question_id where f.question_id is not null and q.id is null),
 'duplicateUploadReferences', (select count(*) from (select response_id,question_id from public.file_uploads where response_id is not null and question_id is not null group by response_id,question_id having count(*)>1) d),
 'duplicateBookingGroups', (select count(*) from (select r.form_id,q.id,r.answers->q.id::text from public.responses r join public.questions q on q.form_id=r.form_id and q.type='slot_booking' where r.answers->q.id::text is not null and r.answers->q.id::text not in ('null'::jsonb,'""'::jsonb) group by r.form_id,q.id,r.answers->q.id::text having count(*)>1) d)
);
