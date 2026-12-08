import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json','utf8'))
assert.equal(new URL(config.API_URL).origin,'http://127.0.0.1:54321')
const options = { auth: { persistSession: false,autoRefreshToken: false } }
const admin = createClient(config.API_URL,config.SERVICE_ROLE_KEY,options)
const anon = createClient(config.API_URL,config.ANON_KEY,options)
const ids = []
const ok = result => { assert.equal(result.error,null); return result.data }
const deny = result => assert.equal(result.error?.code,'42501')
async function identity() {
 const email = `${randomUUID()}@example.invalid`, password = randomUUID()
 const user = ok(await admin.auth.admin.createUser({ email,password,email_confirm:true })).user
 ids.push(user.id)
 const client = createClient(config.API_URL,config.ANON_KEY,options)
 ok(await client.auth.signInWithPassword({ email,password }))
 return { ...user,email,client,rpc: (action,args={}) => client.rpc('formsetu_collaboration',{action,args}) }
}
try {
 const [owner, editor, viewer, outsider] = await Promise.all(Array.from({length:4},identity))
 async function create(user) { return ok(await admin.from('forms').insert({ user_id:user.id,title:'Draft',slug:randomUUID(),settings:{password_hash:'synthetic-private'} }).select('id').single()).id }
 const formId = await create(owner), otherForm = await create(outsider)
 const foreignQuestion = ok(await admin.from('questions').insert({form_id:otherForm,title:'Other',type:'short_text',position:0}).select('id').single()).id
 const invite = async (user,role) => ok(await owner.rpc('invite',{formId,email:user.email,role})).code
 const editorCode = await invite(editor,'editor'), viewerCode = await invite(viewer,'viewer')
 deny(await outsider.rpc('accept',{code:editorCode}))
 const attempts = await Promise.all([editor.rpc('accept',{code:editorCode}),editor.rpc('accept',{code:editorCode})])
 assert.equal(attempts.filter(result=>!result.error).length,1)
 ok(await viewer.rpc('accept',{code:viewerCode}))
 const current = ok(await editor.rpc('read',{formId}))
 assert.equal(current.role,'editor'); assert.equal(current.settings,undefined)
 assert.equal(ok(await viewer.rpc('read',{formId})).role,'viewer')
 deny(await outsider.rpc('read',{formId})); deny(await editor.rpc('read',{formId:otherForm}))
 deny(await anon.rpc('formsetu_collaboration',{action:'read',args:{formId}}))
 deny(await editor.client.from('form_memberships').update({role:'editor'}).eq('form_id',formId))
 deny(await editor.rpc('invite',{formId,email:outsider.email,role:'editor'}))
 deny(await viewer.rpc('edit',{formId,title:'Forbidden',revision:current.revision}))
 deny(await editor.rpc('edit',{formId,title:'Forbidden',revision:current.revision,questionId:foreignQuestion,questionTitle:'Forbidden'}))
 ok(await editor.rpc('edit',{formId,title:'Edited',revision:current.revision}))
 assert.equal((await editor.rpc('edit',{formId,title:'Stale',revision:current.revision})).error?.code,'40001')
 assert.equal(ok(await owner.rpc('read',{formId})).title,'Edited')
 assert.equal((await owner.rpc('role',{formId,id:editor.id,role:'owner'})).error?.code,'22023')
 ok(await owner.rpc('role',{formId,id:editor.id,role:'viewer'}))
 deny(await editor.rpc('edit',{formId,title:'Forbidden'}))
 ok(await owner.rpc('remove',{formId,id:editor.id})); deny(await editor.rpc('read',{formId}))
 const revoked = await invite(outsider,'viewer')
 const entries = ok(await owner.rpc('manage',{formId})).invitations
 ok(await owner.rpc('revoke',{formId,id:entries[0].id})); deny(await outsider.rpc('accept',{code:revoked}))
 const expired = await invite(outsider,'viewer')
 ok(await admin.from('form_invitations').update({expires_at:'2000-01-01T00:00:00Z'}).eq('form_id',formId))
 deny(await outsider.rpc('accept',{code:expired}))
 console.log('PASS collaboration access, acceptance, replay, expiry, revocation, role changes and cross-form isolation')
} finally {
 for (const id of ids) ok(await admin.auth.admin.deleteUser(id))
}
