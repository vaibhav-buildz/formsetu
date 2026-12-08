-- Run only after source credential rotation and strict TLS verification.
-- Returns counts and presence flags only. No account, answer, or object values.
begin transaction isolation level repeatable read read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'databaseBytes', pg_database_size(current_database()),
  'forms', (select count(*) from public.forms),
  'submissions', (select count(*) from public.responses),
  'authAccounts', (select count(*) from auth.users),
  'authIdentities', (select count(*) from auth.identities),
  'storageObjects', (select count(*) from storage.objects),
  'storageReportedBytes', (select coalesce(sum(case when metadata->>'size' ~ '^[0-9]{1,18}$' then (metadata->>'size')::bigint end), 0) from storage.objects),
  'storageObjectsWithoutValidSize', (select count(*) from storage.objects where (metadata->>'size' ~ '^[0-9]{1,18}$') is not true),
  'responseFileObjects', (select count(*) from storage.objects where bucket_id = 'response-files'),
  'submissionContentPresent', exists(select from public.responses where answers is not null and answers <> '{}'::jsonb),
  'respondentEmailPresent', exists(select from public.responses where nullif(respondent_email, '') is not null),
  'verificationRecordsPresent', exists(select from public.email_otp_verifications)
);
rollback;
