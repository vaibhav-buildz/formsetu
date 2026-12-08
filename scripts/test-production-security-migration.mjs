// Schema-only production replica in a fresh LOCAL database. No production rows.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { buildReleaseBridge } from './build-release-bridge.mjs'
import { buildCutoverGuard } from './build-cutover-guard.mjs'
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json','utf8'))
assert.equal(new URL(config.API_URL).hostname,'127.0.0.1'); assert.equal(new URL(config.API_URL).port,'54321')
const docker = process.env.FORMSETU_DOCKER_PATH || (process.platform === 'win32' ? 'C:/Program Files/Docker/Docker/resources/bin/docker.exe' : 'docker')
const execute = promisify(execFile), container = 'supabase_db_formsetu'
const suffix = randomUUID().replaceAll('-',''), target = `formsetu_security_${suffix}`, dump = `/tmp/formsetu-security-${suffix}.dump`
const client = createClient(config.API_URL,config.SERVICE_ROLE_KEY,{ auth: { persistSession: false,autoRefreshToken: false } })
const users = [], results = []
let created = false
async function command(args) {
 try { return (await execute(docker,['--context','desktop-linux',...args],{ maxBuffer: 32 * 1024 * 1024,windowsHide: true })).stdout }
 catch (error) { await writeFile('coverage/formsetu-audit/security-migration-failure-private.log',`${error.stdout || ''}\n${error.stderr || ''}`); throw Error('Local SQL failed; inspect ignored security-migration-failure-private.log') }
}
const sql = query => command(['exec',container,'psql','-X','-qAt','-U','supabase_admin','-d',target,'-v','ON_ERROR_STOP=1','-c',query])
const as = (role,id,query) => sql(`begin; set local role ${role}; set local request.jwt.claim.sub='${id}'; ${query}; rollback;`)
const scalar = async query => (await sql(query)).trim()
const form = randomUUID(), question = randomUUID(), response = randomUUID()
async function verifyBridge(stage, legacyWrites = false) {
 const id = randomUUID(), booking = randomUUID(), attachment = randomUUID()
 const path = `${id}/fixture.txt`
 await sql(`insert into public.forms(id,user_id,title,slug,status) values('${id}','${users[0]}','Bridge fixture','${id}','published');
 insert into public.questions(id,form_id,title,type,position) values('${booking}','${id}','Booking','slot_booking',0),('${attachment}','${id}','Attachment','file_upload',1);
 insert into storage.objects(bucket_id,name,metadata) values('response-files','${path}','{"size":42}');`)
 const submit = (slot, file, key) => {
  const row = JSON.stringify({ form_id: id, answers: { [booking]: slot, [attachment]: file }, metadata: {} })
  return sql(`begin; set local role service_role;
   do $test$ begin perform public.formsetu_insert_response('${row}'::jsonb,'${key}');
     if current_setting('formsetu.bridge_submission',true) = 'on' then raise exception 'Bridge marker leaked'; end if;
   exception when unique_violation then
     if sqlerrm <> 'Booking unavailable' then raise; end if;
   when invalid_parameter_value then
     if sqlerrm <> 'Upload not found' then raise; end if;
   end $test$; commit;`)
 }
 await Promise.all([submit('2030-01-01 09:00',path,randomUUID()),submit('2030-01-01 09:00',path,randomUUID())])
 await submit('2030-01-01 10:00',`${id}/missing.txt`,randomUUID())
 assert.equal(await scalar(`select count(*) from public.responses where form_id='${id}'`),'1')
 assert.equal(await scalar(`select count(*) from public.formsetu_submission_keys where form_id='${id}'`),'1')
 assert.equal(await scalar(`select count(*) from public.file_uploads f join public.responses r on r.id=f.response_id where r.form_id='${id}' and f.storage_path='${path}' and f.file_size=42`),'1')
  if (legacyWrites) {
   const legacyId = randomUUID()
   const answers = JSON.stringify({ [attachment]: path })
   assert.equal((await as('service_role',users[0],`
    insert into public.responses(id,form_id,answers,metadata) values('${legacyId}','${id}','${answers}','{}');
    insert into public.file_uploads(response_id,question_id,storage_path) values('${legacyId}','${attachment}','${path}');
    select count(*) from public.file_uploads where response_id='${legacyId}'
   `)).trim(),'1')
  }
 results.push({ name: `${stage}: concurrent booking, attachment integrity and missing-file rollback`,status: 'PASS' })
}
try {
 for (let i=0;i<2;i++) {
  const result = await client.auth.admin.createUser({ email: `schema-${randomUUID()}@example.invalid`,password: randomUUID(),email_confirm: true })
  assert.equal(result.error,null); users.push(result.data.user.id)
 }
 await command(['exec',container,'pg_dump','-U','supabase_admin','-d','postgres','-Fc','-f',dump])
 await command(['exec',container,'createdb','-U','supabase_admin','--template=template0',target]); created = true
 await command(['exec',container,'pg_restore','-U','supabase_admin','-d',target,'--single-transaction','--exit-on-error',dump])
 await sql(`do $$ declare p record; begin
  for p in select * from pg_policies where schemaname='public' or (schemaname='storage' and tablename='objects') loop execute format('drop policy %I on %I.%I',p.policyname,p.schemaname,p.tablename); end loop;
  for p in select oid::regprocedure::text signature from pg_proc where pronamespace='public'::regnamespace and (proname like 'formsetu_%' or proname like 'test_%') loop execute 'drop function if exists '||p.signature||' cascade'; end loop;
 end $$;
 drop table if exists public.form_invitations,public.form_memberships,public.file_uploads,public.email_otp_verifications,public.questions,public.responses,public.org_profiles,public.profiles,public.formsetu_submission_keys,public.formsetu_rate_limits,public.forms cascade;`)
 await sql(await readFile('supabase/tests/production-contract.sql','utf8'))
 await sql(`insert into public.forms(id,user_id,title,slug,status) values('${form}','${users[0]}','Synthetic schema fixture','${suffix}','published');
 insert into public.questions(id,form_id,title,type,position) values('${question}','${form}','Test answer','short_text',0);
 insert into public.responses(id,form_id,answers,metadata) values('${response}','${form}','{}','{}');
 insert into public.email_otp_verifications(form_id,email,otp,expires_at) values('${form}','synthetic@example.invalid','synthetic-not-a-real-code',now()+interval '1 minute');
 insert into storage.buckets(id,name,public) values('signatures','signatures',true) on conflict(id) do update set public=true;
 update storage.buckets set public=true where id='certificates';
 insert into storage.objects(bucket_id,name,metadata) values('response-files','${form}/fixture.txt','{}');`)
 assert.equal((await as('anon',users[1],`select count(*) from public.email_otp_verifications where form_id='${form}'`)).trim(),'1')
 assert.equal((await as('anon',users[1],`select count(*) from public.forms where id='${form}'`)).trim(),'1')
 assert.equal((await as('anon',users[1],`select count(*) from storage.objects where bucket_id='response-files' and name='${form}/fixture.txt'`)).trim(),'1')
 results.push({ name: 'Schema-only replica reproduces legacy OTP, raw-form and private-file read gaps',status: 'PASS' })
 const migrations = (await readdir('supabase/migrations')).filter(name => name.endsWith('.sql')).sort()
 const expansion = [
  '202612040001_atomic_operations.sql',
  '202612040002_atomic_form_creation.sql',
  '202612050001_verification_rate_limits.sql',
  '202612050002_atomic_analytics.sql',
 ]
 assert.deepEqual(migrations.slice(0, expansion.length), expansion, 'Review expansion boundaries when migration order changes')
 const legacySurface = `select jsonb_build_object(
  'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p
    where schemaname='storage' or (schemaname='public' and tablename in ('forms','questions','responses','file_uploads','email_otp_verifications','org_profiles'))),
  'grants',(select jsonb_agg(jsonb_build_array(relname,relacl) order by relname) from pg_class
    where relnamespace='public'::regnamespace and relname in ('forms','questions','responses','file_uploads','email_otp_verifications','org_profiles')),
  'buckets',(select jsonb_agg(to_jsonb(b) order by id) from storage.buckets b))`
 const beforeExpand = JSON.parse(await sql(legacySurface))
 const apply = async name => sql(await readFile(`supabase/migrations/${name}`,'utf8'))
 for (const name of expansion) await apply(name)
 assert.deepEqual(JSON.parse(await sql(legacySurface)), beforeExpand)
 assert.equal((await as('anon',users[1],`select count(*) from public.forms where id='${form}'`)).trim(),'1')
 assert.equal((await as('anon',users[1],`select count(*) from public.questions where id='${question}'`)).trim(),'1')
 const legacyResponse = randomUUID()
 assert.equal((await as('service_role',users[0],`
  insert into public.responses(id,form_id,answers,metadata) values('${legacyResponse}','${form}','{}','{}');
  insert into public.file_uploads(response_id,question_id,storage_path) values('${legacyResponse}','${question}','${form}/fixture.txt');
  select count(*) from public.file_uploads where response_id='${legacyResponse}'
 `)).trim(),'1')
 assert.equal(await scalar("select count(*) from pg_trigger where tgrelid='public.responses'::regclass and tgname in ('formsetu_booking_guard','formsetu_upload_links');"),'0')
 results.push({ name: 'Four-file expansion preserves legacy policies, grants, buckets and submission path',status: 'PASS',migrationCount: expansion.length })
 await sql(await buildReleaseBridge())
 assert.deepEqual(JSON.parse(await sql(legacySurface)), beforeExpand)
 await verifyBridge('Stage 1 with bridge', true)
 await sql(buildCutoverGuard('enable'))
 await sql(`begin; set local session authorization postgres;
  update public.responses set metadata=metadata where false;
  update storage.objects set metadata=metadata where false;
  set local role service_role;
  do $$ begin
    update public.responses set metadata=metadata where false;
    raise exception 'Service role bypassed write guard';
  exception when object_not_in_prerequisite_state then
    if sqlerrm <> 'FormSetu maintenance in progress' then raise; end if;
  end $$; rollback;`)
 await sql(buildCutoverGuard('disable'))
 assert.equal(await scalar("select count(*) from pg_trigger where tgname='formsetu_cutover_write_guard'"),'0')
 assert.deepEqual(JSON.parse(await sql(legacySurface)), beforeExpand)
 results.push({ name: 'Cutover guard blocks service writes, allows migration administration, and restores original ACLs',status: 'PASS' })
 assert.equal((await as('authenticated',users[0],`select public.formsetu_save_snapshot('${form}','{"title":"Bridge draft"}','[{"id":"${question}","type":"short_text"}]',false)->>'status'`)).trim(),'draft')
 await sql(`insert into storage.objects(bucket_id,name,metadata) values('certificates','${form}/${response}.pdf','{}');`)
 assert.equal((await as('service_role',users[0],`select public.formsetu_attach_certificate('${response}','${form}/${response}.pdf')`)).trim(),'t')
 for (const name of migrations.slice(expansion.length)) await apply(name)
 const finalSurface = JSON.parse(await sql(legacySurface))
 await sql(buildCutoverGuard('enable'))
 await sql(`begin; ${buildCutoverGuard('extend')} commit;`)
 assert.equal(await scalar("select count(*) from pg_trigger where tgname='formsetu_cutover_write_guard' and tgrelid in ('public.profiles'::regclass,'public.form_memberships'::regclass,'public.form_invitations'::regclass)"),'3')
 await sql(buildCutoverGuard('disable'))
 assert.deepEqual(JSON.parse(await sql(legacySurface)), finalSurface)
 await verifyBridge('Final schema after bridge')
 assert.equal(await scalar("select has_table_privilege('anon','public.forms','select') or has_table_privilege('authenticated','public.email_otp_verifications','select') or has_table_privilege('anon','public.responses','insert');"),'f')
 assert.equal((await as('authenticated',users[0],`select count(*) from public.forms where id='${form}'`)).trim(),'1')
 assert.equal((await as('authenticated',users[1],`select count(*) from public.forms where id='${form}'`)).trim(),'0')
 assert.equal((await as('anon',users[1],`select count(*) from storage.objects where bucket_id='response-files' and name='${form}/fixture.txt'`)).trim(),'0')
 assert.equal((await as('authenticated',users[0],`select count(*) from storage.objects where bucket_id='response-files' and name='${form}/fixture.txt'`)).trim(),'1')
 assert.equal((await as('authenticated',users[1],`select count(*) from storage.objects where bucket_id='response-files' and name='${form}/fixture.txt'`)).trim(),'0')
 results.push({ name: 'Ordered migrations close raw-table/OTP/direct-insert leaks and isolate stored response files',status: 'PASS',migrationCount: migrations.length })
 assert.equal(await scalar("select count(*) from storage.buckets where id in ('certificates','signatures','response-files') and public;"),'0')
 assert.equal(await scalar("select count(*) from storage.buckets where id='avatars' and public and file_size_limit=5242880;"),'1')
 assert.equal((await as('authenticated',users[0],`insert into public.profiles(id,display_name) values('${users[0]}','Synthetic'); select count(*) from public.profiles where id='${users[0]}'`)).trim(),'1')
 assert.equal((await as('authenticated',users[1],`select count(*) from public.profiles where id='${users[0]}'`)).trim(),'0')
 assert.equal(await scalar("select convalidated from pg_constraint where conrelid='public.file_uploads'::regclass and conname='file_uploads_question_id_fkey';"),'t')
 results.push({ name: 'Profiles, private legacy signatures, avatar limits and missing question FK are provisioned safely',status: 'PASS' })
 const drift = await sql(`begin; create policy deliberate_test_drift on public.forms for select to authenticated using(true); set local role authenticated; set local request.jwt.claim.sub='${users[1]}'; select count(*) from public.forms where id='${form}'; rollback;`)
 assert.equal(drift.trim(),'0')
 results.push({ name: 'Restrictive ownership boundary withstands an additional permissive policy',status: 'PASS' })
 const formJSON = JSON.stringify({ user_id: users[0],title: 'RPC fixture',slug: randomUUID(),settings: {} })
 assert.equal((await as('authenticated',users[0],`select public.formsetu_create_form('${formJSON}'::jsonb,'[]'::jsonb)->>'title'`)).trim(),'RPC fixture')
 await as('authenticated',users[0],`select public.formsetu_reorder_questions('${form}',array['${question}'::uuid])`)
 const snapshot = JSON.stringify({ title: 'Snapshot fixture',settings: {} })
 const questions = JSON.stringify([{ id: question,title: 'Test answer',type: 'short_text',required: false,options: [],settings: {},rules: [] }])
 assert.equal((await as('authenticated',users[0],`select public.formsetu_save_snapshot('${form}','${snapshot}'::jsonb,'${questions}'::jsonb,false)->>'status'`)).trim(),'draft')
 const responseJSON = JSON.stringify({ form_id: form,answers: {},metadata: {} })
 assert.equal((await as('service_role',users[0],`select (public.formsetu_insert_response('${responseJSON}'::jsonb,'${randomUUID()}')->>'form_id')='${form}'`)).trim(),'t')
 assert.equal((await as('service_role',users[0],`select public.formsetu_record_event('${form}','${question}','question_viewed')`)).trim(),'t')
 assert.equal((await as('service_role',users[0],`select public.formsetu_take_rate_limit('fixture-${suffix}',3,600)`)).trim(),'t')
 assert.equal((await as('service_role',users[0],`select public.formsetu_attach_certificate('${response}','${form}/${response}.pdf')`)).trim(),'t')
 results.push({ name: 'All seven RPCs execute under intended roles on the actual production table contract',status: 'PASS' })
 const catalog = JSON.parse(await sql(await readFile('supabase/tests/release-catalog.sql','utf8')))
 await writeFile('coverage/formsetu-audit/production-replica-catalog.json',JSON.stringify(catalog,null,2))
} catch (error) { results.push({ name: 'Production-schema migration rehearsal',status: 'FAIL',reason: error.message.slice(0,300) }); process.exitCode = 1 }
finally {
 try {
  if (created) await command(['exec',container,'dropdb','-U','supabase_admin',target])
  await command(['exec',container,'rm','-f',dump])
  for (const id of users) assert.equal((await client.auth.admin.deleteUser(id)).error,null)
 } catch { results.push({ name: 'Owned scratch cleanup',status: 'FAIL' }); process.exitCode = 1 }
 await writeFile('coverage/formsetu-audit/production-security-migration-results.json',JSON.stringify(results,null,2))
 for (const result of results) console.log(JSON.stringify(result))
}
