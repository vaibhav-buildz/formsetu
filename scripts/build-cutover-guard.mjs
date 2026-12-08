import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const existing = {
  public: ['email_otp_verifications', 'file_uploads', 'forms', 'formsetu_rate_limits', 'formsetu_submission_keys', 'org_profiles', 'questions', 'responses'],
  auth: ['flow_state', 'identities', 'mfa_amr_claims', 'mfa_challenges', 'mfa_factors', 'one_time_tokens', 'refresh_tokens', 'sessions', 'users'],
  storage: ['buckets', 'objects', 's3_multipart_uploads', 's3_multipart_uploads_parts'],
}
const finalTables = { public: ['profiles', 'form_memberships', 'form_invitations'] }
const trigger = 'formsetu_cutover_write_guard'
const fn = 'formsetu_cutover.block_writes'
const names = tables => Object.entries(tables).flatMap(([schema, names]) => names.map(name => `${schema}.${name}`))

function enroll(tables) {
  return names(tables).map(table => `create trigger ${trigger} before insert or update or delete or truncate on ${table}
  for each statement execute function ${fn}();`).join('\n')
}

export function buildCutoverGuard(mode) {
  if (mode === 'enable') return `begin;
set local lock_timeout = '4s';
create schema formsetu_cutover;
revoke all on schema formsetu_cutover from public;
create function ${fn}() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if session_user = 'postgres' and current_user = 'postgres' then return null; end if;
  raise exception 'FormSetu maintenance in progress' using errcode = '55000';
end $$;
revoke all on function ${fn}() from public;
${enroll(existing)}
commit;`

  // Run in the same transaction that creates the final three tables.
  if (mode === 'extend') return enroll(finalTables)
  assert.equal(mode, 'disable', 'Use enable, extend, or disable')
  // Hosted postgres can create triggers on managed tables but cannot drop them
  // directly. Check every dependency before removing only our own function.
  const allowed = names(existing).concat(names(finalTables))
    .map(name => `coalesce(to_regclass('${name}'), 0::oid::regclass)`).join(', ')
  return `begin;
set local lock_timeout = '4s';
do $$ begin
  if exists (
    select 1 from pg_catalog.pg_depend d
    left join pg_catalog.pg_trigger t on d.classid = 'pg_catalog.pg_trigger'::regclass and d.objid = t.oid
    where d.refclassid = 'pg_catalog.pg_proc'::regclass and d.refobjid = '${fn}()'::regprocedure
      and (t.oid is null or t.tgname <> '${trigger}' or t.tgrelid not in (${allowed}))
  ) then raise exception 'Unexpected cutover guard dependency'; end if;
end $$;
drop function ${fn}() cascade;
drop schema formsetu_cutover;
commit;`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(`${buildCutoverGuard(process.argv[2])}\n`)
}
