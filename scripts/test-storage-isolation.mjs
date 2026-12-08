// Real local Storage API, actual JWTs and bytes. Never permits a cloud target.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json','utf8'))
assert.equal(new URL(config.API_URL).hostname,'127.0.0.1'); assert.equal(new URL(config.API_URL).port,'54321')
const options = { auth: { persistSession: false,autoRefreshToken: false } }
const admin = createClient(config.API_URL,config.SERVICE_ROLE_KEY,options), anon = createClient(config.API_URL,config.ANON_KEY,options)
const users = [], assets = [], results = []
const ok = result => { assert.equal(result.error,null); return result.data }
const denied = result => { assert.ok(result.error); assert.ok(['400','401','403','404'].includes(String(result.error.statusCode || result.error.status)), 'Expected an authorization/missing-resource denial, never a 5xx') }
const bytes = Buffer.from('Synthetic storage isolation bytes')
async function check(name,run) { try { await run(); results.push({ name,status: 'PASS' }) } catch(error) { results.push({ name,status: 'FAIL',reason: error.message.slice(0,300) }); process.exitCode = 1 } }
async function identity() {
 const email = `storage-${randomUUID()}@example.invalid`, password = randomUUID()
 const user = ok(await admin.auth.admin.createUser({ email,password,email_confirm: true })).user
 users.push(user.id)
 const client = createClient(config.API_URL,config.ANON_KEY,options)
 ok(await client.auth.signInWithPassword({ email,password }))
 return { id: user.id,client }
}
const form = randomUUID(), draft = randomUUID()
try {
 const owner = await identity(), other = await identity()
 ok(await admin.from('forms').insert([{ id: form,user_id: owner.id,title: 'Storage fixture',slug: randomUUID(),status: 'published' },{ id: draft,user_id: owner.id,title: 'Draft fixture',slug: randomUUID(),status: 'draft' }]))
 const path = `${form}/${randomUUID()}.txt`, avatar = `${owner.id}/${randomUUID()}.png`
 assets.push(['response-files',path],['avatars',avatar])
 await check('Public respondent can upload only into a real published form prefix',async()=>{
  ok(await anon.storage.from('response-files').upload(path,bytes,{ contentType: 'text/plain',upsert: false }))
  denied(await anon.storage.from('response-files').upload(`${draft}/rejected.txt`,bytes,{ contentType: 'text/plain' }))
  denied(await anon.storage.from('response-files').upload(`${randomUUID()}/rejected.txt`,bytes,{ contentType: 'text/plain' }))
 })
 await check('Private response bytes require owner access; foreign/anonymous reads are denied',async()=>{
  denied(await anon.storage.from('response-files').download(path))
  denied(await other.client.storage.from('response-files').download(path))
  const content = ok(await owner.client.storage.from('response-files').download(path))
  assert.deepEqual(Buffer.from(await content.arrayBuffer()),bytes)
 })
 await check('Respondents and foreign accounts cannot overwrite or delete response bytes',async()=>{
  denied(await anon.storage.from('response-files').upload(path,Buffer.from('forbidden'),{ contentType: 'text/plain',upsert: true }))
  denied(await other.client.storage.from('response-files').upload(path,Buffer.from('forbidden'),{ contentType: 'text/plain',upsert: true }))
  for (const client of [anon,other.client,owner.client]) assert.deepEqual(ok(await client.storage.from('response-files').remove([path])),[])
  assert.deepEqual(Buffer.from(await ok(await admin.storage.from('response-files').download(path)).arrayBuffer()),bytes)
 })
 await check('Profile image writes require own prefix and safe type/size configuration',async()=>{
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jp1sAAAAASUVORK5CYII=','base64')
  ok(await owner.client.storage.from('avatars').upload(avatar,png,{ contentType: 'image/png' }))
  denied(await other.client.storage.from('avatars').upload(`${owner.id}/${randomUUID()}.png`,png,{ contentType: 'image/png' }))
  denied(await anon.storage.from('avatars').upload(`${owner.id}/${randomUUID()}.png`,png,{ contentType: 'image/png' }))
  const badType = await owner.client.storage.from('avatars').upload(`${owner.id}/${randomUUID()}.html`,bytes,{ contentType: 'text/html' })
  assert.ok(badType.error); assert.equal(String(badType.error.statusCode || badType.error.status),'415')
  const bucket = ok(await admin.storage.getBucket('avatars')); assert.equal(bucket.file_size_limit,5242880)
 })
 await check('Public image bytes stay public while foreign mutations and metadata enumeration are denied',async()=>{
  const url = owner.client.storage.from('avatars').getPublicUrl(avatar).data.publicUrl
  const response = await fetch(url); assert.equal(response.status,200); await response.body?.cancel()
  assert.deepEqual(ok(await other.client.storage.from('avatars').list(owner.id)),[])
  assert.deepEqual(ok(await other.client.storage.from('avatars').remove([avatar])),[])
  denied(await other.client.storage.from('avatars').upload(avatar,bytes,{ contentType: 'image/png',upsert: true }))
  assert.equal(ok(await owner.client.storage.from('avatars').remove([avatar])).length,1)
 })
} catch(error) { results.push({ name: 'Storage setup',status: 'FAIL',reason: error.message.slice(0,300) }); process.exitCode = 1 }
finally {
 try { for (const [bucket,path] of assets) ok(await admin.storage.from(bucket).remove([path])); for (const id of users) ok(await admin.auth.admin.deleteUser(id)) }
 catch { results.push({ name: 'Owned storage fixture cleanup',status: 'FAIL' }); process.exitCode = 1 }
 await writeFile('coverage/formsetu-audit/storage-isolation-results.json',JSON.stringify(results,null,2))
 for (const row of results) console.log(JSON.stringify(row))
}
