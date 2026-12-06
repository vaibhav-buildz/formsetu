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
  'responseFileObjects', (select count(*) from storage.objects where bucket_id = 'response-files'),
  'submissionContentPresent', exists(select from public.responses where answers is not null and answers <> '{}'::jsonb),
  'respondentEmailPresent', exists(select from public.responses where nullif(respondent_email, '') is not null),
  'verificationRecordsPresent', exists(select from public.email_otp_verifications)
);
rollback;
