-- Read-only prerequisites. A failure blocks rollout; never repairs production.
begin transaction read only;
do $$
declare item record;
begin
 for item in select * from (values
  ('forms','id','uuid'),('forms','user_id','uuid'),('forms','settings','jsonb'),
  ('questions','id','uuid'),('questions','form_id','uuid'),('questions','position','integer'),
  ('questions','rules','jsonb'),('responses','id','uuid'),('responses','form_id','uuid'),
  ('responses','answers','jsonb'),('responses','metadata','jsonb'),
  ('file_uploads','response_id','uuid'),('file_uploads','question_id','uuid'),
  ('file_uploads','storage_path','text'),('email_otp_verifications','otp','text')
 ) required(table_name,column_name,data_type)
 loop
  if not exists(select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=item.table_name and c.column_name=item.column_name and c.data_type=item.data_type) then
   raise exception 'Missing or incompatible column: %.% (%)',item.table_name,item.column_name,item.data_type;
  end if;
 end loop;
 if exists(select 1 from public.forms where jsonb_typeof(settings) is distinct from 'object') then
  raise exception 'Forms contain incompatible settings JSON; inspect privately before migration';
 end if;
 if exists(select 1 from public.responses where jsonb_typeof(answers) is distinct from 'object' or jsonb_typeof(metadata) is distinct from 'object') then
  raise exception 'Responses contain incompatible JSON; inspect privately before migration';
 end if;
end $$;
rollback;
