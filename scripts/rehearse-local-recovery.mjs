// Full local recovery only. No cloud URL, target database, or production switch.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const directory = 'coverage/formsetu-audit/recovery'
await mkdir(directory, { recursive: true })
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json', 'utf8'))
assert.equal(new URL(config.API_URL).hostname, '127.0.0.1', 'Only the disposable local stack is permitted')
assert.equal(new URL(config.API_URL).port, '54321')
const docker = process.env.FORMSETU_DOCKER_PATH || (process.platform === 'win32' ? 'C:/Program Files/Docker/Docker/resources/bin/docker.exe' : 'docker')
const execute = promisify(execFile)
const container = 'supabase_db_formsetu'
const suffix = randomUUID().replaceAll('-', '')
const target = `formsetu_recovery_${suffix}`
const archive = `/tmp/formsetu-recovery-${suffix}.dump`
const results = []
async function command(args) {
 try { return (await execute(docker, ['--context','desktop-linux',...args], { maxBuffer: 64 * 1024 * 1024, windowsHide: true })).stdout }
 catch (error) {
  await writeFile(`${directory}/failure-private.log`, `${error.stdout || ''}\n${error.stderr || ''}`)
  throw Error('Local recovery command failed; inspect ignored recovery/failure-private.log')
 }
}
const sql = (database, query) => command(['exec',container,'psql','-X','-qAt','-U','supabase_admin','-d',database,'-v','ON_ERROR_STOP=1','-c',query])
const canonical = value => Array.isArray(value) ? value.map(canonical).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key,canonical(value[key])])) : value
const digest = value => createHash('sha256').update(value).digest('hex')
const catalogSQL = await readFile('supabase/tests/release-catalog.sql', 'utf8')
const tableList = ['public.forms','public.questions','public.responses','public.profiles','public.org_profiles','public.file_uploads','public.email_otp_verifications','public.formsetu_submission_keys','public.formsetu_rate_limits','auth.users','auth.identities','storage.buckets','storage.objects']
async function fingerprint(database) {
 const data = {}
 for (const table of tableList) {
  const query = `select jsonb_build_object('rows',count(*),'sha256',encode(sha256(convert_to(coalesce(string_agg(row_data::text,E'\\n' order by row_data::text),''),'UTF8')),'hex')) from (select to_jsonb(t) row_data from ${table} t) rows;`
  data[table] = JSON.parse(await sql(database,query))
 }
 const metadata = JSON.parse(await sql(database,catalogSQL))
 // The destination database necessarily has a different name.
 for (const grant of metadata.grants || []) delete grant.table_catalog
 const ownership = JSON.parse(await sql(database,"select jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'owner',pg_get_userbyid(c.relowner),'acl',(select jsonb_agg(jsonb_build_object('grantor',pg_get_userbyid(a.grantor),'grantee',case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,'privilege',a.privilege_type,'grantable',a.is_grantable)) from aclexplode(c.relacl) a))) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','auth','storage') and c.relkind in ('r','S');"))
 const triggers = JSON.parse(await sql(database,"select jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,'definition',pg_get_triggerdef(t.oid),'enabled',t.tgenabled)) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname in ('public','auth','storage');"))
 const routines = JSON.parse(await sql(database,"select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,'config',p.proconfig,'definition',pg_get_functiondef(p.oid),'acl',(select jsonb_agg(jsonb_build_object('grantor',pg_get_userbyid(a.grantor),'grantee',case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,'privilege',a.privilege_type,'grantable',a.is_grantable)) from aclexplode(p.proacl) a))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','auth','storage') and p.prokind='f';"))
 return { data, metadata: canonical(metadata), ownership: canonical(ownership), triggers: canonical(triggers), routines: canonical(routines) }
}
const client = createClient(config.API_URL,config.SERVICE_ROLE_KEY,{ auth: { persistSession: false,autoRefreshToken: false } })
const formId = randomUUID(), questionId = randomUUID(), responseId = randomUUID()
const objectPath = `${formId}/${suffix}-recovery.txt`
const certificatePath = `${formId}/${responseId}.pdf`
const bytes = Buffer.from('Synthetic FormSetu recovery fixture. No personal data.')
let owner, targetCreated = false
const ok = (result) => { assert.equal(result.error,null); return result.data }
try {
 owner = ok(await client.auth.admin.createUser({ email: `recovery-${suffix}@example.invalid`,password: randomUUID(),email_confirm: true })).user.id
 ok(await client.from('forms').insert({ id: formId,user_id: owner,title: 'Recovery fixture',slug: suffix,status: 'published',settings: {} }))
 ok(await client.from('questions').insert({ id: questionId,form_id: formId,title: 'Synthetic attachment',type: 'file_upload',position: 0 }))
 ok(await client.storage.from('response-files').upload(objectPath,bytes,{ contentType: 'text/plain',upsert: false }))
 ok(await client.storage.from('certificates').upload(certificatePath,bytes,{ contentType: 'application/pdf',upsert: false }))
 ok(await client.rpc('formsetu_insert_response',{ p_row: { id: responseId,form_id: formId,answers: { [questionId]: objectPath },metadata: { syntheticRecovery: true } },p_key: suffix }))
 const before = await fingerprint('postgres')
 assert.ok(before.data['auth.users'].rows > 0 && before.data['public.responses'].rows > 0 && before.data['storage.objects'].rows >= 2)
 await command(['exec',container,'pg_dump','-U','supabase_admin','-d','postgres','-Fc','-f',archive])
 await command(['cp',`${container}:${archive}`,`${directory}/database.dump`])
 await command(['exec',container,'createdb','-U','supabase_admin','--template=template0',target]); targetCreated = true
 await command(['exec',container,'pg_restore','-U','supabase_admin','-d',target,'--single-transaction','--exit-on-error',archive])
 const after = await fingerprint(target)
 await writeFile(`${directory}/before-private.json`,JSON.stringify(before,null,2))
 await writeFile(`${directory}/after-private.json`,JSON.stringify(after,null,2))
 assert.deepEqual(after,before,'Restored data/catalog/owners/ACLs/triggers must match the source')
 results.push({ name: 'Full database restore preserves schema, data, functions, privileges, RLS and storage metadata',status: 'PASS',tablesCompared: tableList.length,archiveSha256: digest(await readFile(`${directory}/database.dump`)),catalogSha256: digest(JSON.stringify(after.metadata)) })
 const countAs = (role,subject) => sql(target,`begin; set local role ${role}; set local request.jwt.claim.sub='${subject}'; select count(*) from public.forms where id='${formId}'; rollback;`)
 assert.equal((await countAs('authenticated',owner)).trim(),'1')
 assert.equal((await countAs('authenticated',randomUUID())).trim(),'0')
 results.push({ name: 'Restored owner and cross-account RLS enforce actual role visibility',status: 'PASS' })
 await writeFile(`${directory}/catalog-restored.json`,JSON.stringify(after.metadata,null,2))
 for (const [bucket,path] of [['response-files',objectPath],['certificates',certificatePath]]) {
  const blob = ok(await client.storage.from(bucket).download(path))
  const content = Buffer.from(await blob.arrayBuffer())
  assert.equal(digest(content),digest(bytes))
  await writeFile(`${directory}/${bucket}-synthetic.bin`,content)
  assert.equal(digest(await readFile(`${directory}/${bucket}-synthetic.bin`)),digest(bytes))
 }
 results.push({ name: 'Separate synthetic Storage byte backups have verified SHA-256 readback',status: 'PASS',objectCount: 2,sha256: digest(bytes),restoredThroughTargetStorageAPI: false })
} catch (error) {
 await writeFile(`${directory}/verification-failure-private.log`,error.message)
 results.push({ name: 'Local recovery rehearsal',status: 'FAIL',reason: 'Inspect ignored recovery/verification-failure-private.log' }); process.exitCode = 1
} finally {
 try {
  if (targetCreated) await command(['exec',container,'dropdb','-U','supabase_admin',target])
  await command(['exec',container,'rm','-f',archive])
  ok(await client.storage.from('response-files').remove([objectPath]))
  ok(await client.storage.from('certificates').remove([certificatePath]))
  if (owner) ok(await client.auth.admin.deleteUser(owner))
 } catch { results.push({ name: 'Owned fixture cleanup',status: 'FAIL' }); process.exitCode = 1 }
 await writeFile(`${directory}/results.json`,JSON.stringify({ scope: 'Local same-cluster managed-administrator restore; not a hosted-project recovery certification',results },null,2))
 for (const result of results) console.log(JSON.stringify(result))
}
