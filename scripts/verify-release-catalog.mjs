// Inspect an administrator's private metadata export; never reads application rows.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const path = process.argv[2]
assert.ok(path, 'Pass a private JSON export from supabase/tests/release-catalog.sql')
const catalog = JSON.parse(await readFile(path, 'utf8'))
const failures = []
const check = (condition, message) => { if (!condition) failures.push(message) }
const tables = ['forms','questions','responses','profiles','org_profiles','file_uploads','email_otp_verifications','formsetu_submission_keys','formsetu_rate_limits']
for (const name of tables) check(catalog.tables?.some(t => t.schema === 'public' && t.name === name && t.rls), `Missing table/RLS: ${name}`)
const authenticated = new Set(['formsetu_create_form','formsetu_reorder_questions','formsetu_save_snapshot'])
const names = [...authenticated,'formsetu_insert_response','formsetu_take_rate_limit','formsetu_record_event','formsetu_attach_certificate']
for (const name of names) {
 const functions = catalog.functions?.filter(f => f.name === name) || []
 check(functions.length === 1, `Missing or overloaded RPC: ${name}`)
 for (const f of functions) {
  check(!f.securityDefiner, `Unexpected definer RPC: ${name}`)
  check(f.configuration?.some(c => /^search_path=public,\s*pg_temp$/.test(c)), `Unsafe search_path: ${name}`)
  check(!f.anonExecute, `Anonymous RPC execution: ${name}`)
  check(f.authenticatedExecute === authenticated.has(name), `Authenticated RPC privilege mismatch: ${name}`)
  check(f.serviceExecute, `Missing service-role execution: ${name}`)
 }
}
for (const name of ['response-files','certificates']) check(catalog.buckets?.some(b => b.id === name && b.public === false), `Missing/private bucket: ${name}`)
check(catalog.tables?.some(t => t.schema === 'storage' && t.name === 'objects' && t.rls), 'Storage object RLS disabled')
for (const c of catalog.constraints || []) check(c.validated, `Unvalidated constraint: ${c.name}`)
for (const failure of failures) console.error(failure)
console.log(JSON.stringify({ status: failures.length ? 'FAIL' : 'PASS', failures: failures.length, manualPolicyAndDataCompatibilityReviewRequired: true }))
if (failures.length) process.exitCode = 1
