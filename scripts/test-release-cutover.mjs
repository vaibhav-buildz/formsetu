// Reproduce old-main write patterns against candidate migrations on local services.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json','utf8'))
assert.equal(new URL(config.API_URL).hostname,'127.0.0.1')
assert.equal(new URL(config.API_URL).port,'54321')
const client = createClient(config.API_URL,config.SERVICE_ROLE_KEY,{ auth: { persistSession: false,autoRefreshToken: false } })
const ok = result => { assert.equal(result.error,null); return result.data }
const results = []
const formId = randomUUID(), questionId = randomUUID()
const path = `${formId}/${randomUUID()}.txt`
let owner, certificatePath
try {
 owner = ok(await client.auth.admin.createUser({ email: `cutover-${randomUUID()}@example.invalid`,password: randomUUID(),email_confirm: true })).user.id
 ok(await client.from('forms').insert({ id: formId,user_id: owner,title: 'Cutover fixture',slug: randomUUID(),status: 'published',settings: { response_limit: 1 } }))
 ok(await client.from('questions').insert({ id: questionId,form_id: formId,title: 'Attachment',type: 'file_upload',position: 0 }))
 ok(await client.storage.from('response-files').upload(path,Buffer.from('synthetic attachment'),{ contentType: 'text/plain' }))
 const counts = await Promise.all([1,2].map(() => client.from('responses').select('id',{ count: 'exact',head: true }).eq('form_id',formId)))
 assert.ok(counts.every(result => !result.error && result.count === 0))
 const inserts = await Promise.all([1,2].map(() => client.from('responses').insert({ form_id: formId,answers: { [questionId]: path },metadata: {} }).select().single()))
 const responses = inserts.map(ok)
 assert.equal(ok(await client.from('responses').select('id').eq('form_id',formId)).length,2)
 results.push({ name: 'Old count-then-direct-insert path still exceeds quota under contention',status: 'PASS',hazardReproduced: true,candidateRpcRequired: true })
 ok(await client.from('file_uploads').insert({ response_id: responses[0].id,question_id: questionId,storage_path: path }))
 assert.equal(ok(await client.from('file_uploads').select('id').eq('response_id',responses[0].id).eq('question_id',questionId)).length,2)
 results.push({ name: 'Old manual metadata write duplicates the new upload-trigger row',status: 'PASS',hazardReproduced: true })
 certificatePath = `${formId}/${responses[0].id}.pdf`
 const bytes = Buffer.from('Synthetic certificate access fixture')
 ok(await client.storage.from('certificates').upload(certificatePath,bytes,{ contentType: 'application/pdf' }))
 const publicUrl = client.storage.from('certificates').getPublicUrl(certificatePath).data.publicUrl
 const denied = await fetch(publicUrl)
 assert.equal(denied.ok,false); await denied.body?.cancel()
 const signed = ok(await client.storage.from('certificates').createSignedUrl(certificatePath,30))
 const allowed = await fetch(signed.signedUrl)
 assert.equal(allowed.ok,true)
 assert.deepEqual(Buffer.from(await allowed.arrayBuffer()),bytes)
 results.push({ name: 'Old public certificate link fails while candidate signed download works',status: 'PASS',hazardReproduced: true })
} catch (error) {
 results.push({ name: 'Cutover compatibility evidence',status: 'FAIL',reason: error.message.slice(0,300) }); process.exitCode = 1
} finally {
 try {
  ok(await client.storage.from('response-files').remove([path]))
  if (certificatePath) ok(await client.storage.from('certificates').remove([certificatePath]))
  if (owner) ok(await client.auth.admin.deleteUser(owner))
 } catch { results.push({ name: 'Owned fixture cleanup',status: 'FAIL' }); process.exitCode = 1 }
 const evidence = { scope: 'Old local-main patterns on isolated candidate database; live deployed SHA unknown',databaseFirstApproved: false,results }
 await writeFile('coverage/formsetu-audit/cutover-compatibility-results.json',JSON.stringify(evidence,null,2))
 for (const result of results) console.log(JSON.stringify(result))
}
