import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { certificateDownload } from '../lib/certificate-access.ts'

const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json', 'utf8'))
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(config.API_URL).hostname), 'This test only permits the local disposable stack')
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, options)
const anonymous = createClient(config.API_URL, config.ANON_KEY, options)
const identities = []
const results = []
async function check(name, execute) {
  const start = performance.now()
  try { await execute(); results.push({ name, status: 'PASS', durationMs: performance.now() - start }) }
  catch (error) { results.push({ name, status: 'FAIL', reason: error.message.slice(0, 400) }); process.exitCode = 1 }
  console.log(`${results.at(-1).status} ${name}`)
}
async function identity() {
  const email = `isolated-${randomUUID()}@example.invalid`
  const password = `Fixture-${randomUUID()}`
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  assert.equal(error, null)
  identities.push(data.user.id)
  const client = createClient(config.API_URL, config.ANON_KEY, options)
  assert.equal((await client.auth.signInWithPassword({ email, password })).error, null)
  return { id: data.user.id, client }
}
try {
  const owner = await identity()
  const other = await identity()
  const { data: form, error } = await owner.client.from('forms').insert({ user_id: owner.id, title: 'Isolated integration', slug: randomUUID(), status: 'draft', settings: { response_limit: 2 } }).select().single()
  assert.equal(error, null)
  await check('two real identities authenticate and own separate sessions', async () => {
    assert.equal((await owner.client.auth.getUser()).data.user.id, owner.id)
    assert.equal((await other.client.auth.getUser()).data.user.id, other.id)
    assert.equal((await owner.client.auth.refreshSession()).error, null)
    assert.equal((await owner.client.auth.getUser()).data.user.id, owner.id)
  })
  await check('profile ownership and private verification tables enforce RLS', async () => {
    assert.equal((await owner.client.from('org_profiles').insert({ user_id: owner.id, org_name: 'Private owner organization' })).error, null)
    assert.equal((await owner.client.from('profiles').insert({ id: owner.id, display_name: 'Private owner profile' })).error, null)
    for (const [table, column] of [['org_profiles', 'user_id'], ['profiles', 'id']]) {
      assert.deepEqual((await other.client.from(table).select('*').eq(column, owner.id)).data, [])
      assert.deepEqual((await other.client.from(table).update(table === 'profiles' ? { display_name: 'Forbidden' } : { org_name: 'Forbidden' }).eq(column, owner.id).select()).data, [])
    }
    for (const client of [anonymous, owner.client, other.client]) {
      for (const table of ['email_otp_verifications', 'formsetu_submission_keys', 'formsetu_rate_limits', 'file_uploads']) {
        const result = await client.from(table).select('*').limit(1)
        if (result.error) assert.equal(result.error.code, '42501')
        else assert.deepEqual(result.data, [])
      }
    }
    assert.ok((await other.client.from('org_profiles').insert({ user_id: owner.id })).error)
  })
  await check('verification rate limits are atomic and inaccessible to respondents', async () => {
    const p_key = randomUUID()
    const attempts = await Promise.all(Array.from({ length: 10 }, () => admin.rpc('formsetu_take_rate_limit', { p_key, p_limit: 3, p_seconds: 60 })))
    assert.equal(attempts.filter(result => result.data === true).length, 3)
    assert.ok((await owner.client.rpc('formsetu_take_rate_limit', { p_key, p_limit: 1000, p_seconds: 1 })).error)
    await admin.from('formsetu_rate_limits').delete().eq('key', p_key)
  })
  await check('form and questions creation rolls back together on invalid child data', async () => {
    const slug = randomUUID()
    const failed = await owner.client.rpc('formsetu_create_form', {
      p_form: { user_id: owner.id, title: 'Rollback fixture', slug },
      p_questions: [{ type: 'short_text', title: 'Valid first question' }, { title: 'Missing type' }],
    })
    assert.ok(failed.error)
    assert.deepEqual((await owner.client.from('forms').select('id').eq('slug', slug)).data, [])
  })
  await check('atomic form creation enforces caller identity', async () => {
    const p_form = { user_id: owner.id, title: 'Atomic fixture', slug: randomUUID() }
    assert.ok((await other.client.rpc('formsetu_create_form', { p_form, p_questions: [] })).error)
    const created = await owner.client.rpc('formsetu_create_form', { p_form, p_questions: [{ type: 'short_text', title: 'Atomic question' }] })
    assert.equal(created.error, null)
    assert.equal((await owner.client.from('questions').select('id').eq('form_id', created.data.id)).data.length, 1)
    assert.equal((await owner.client.from('forms').delete().eq('id', created.data.id)).error, null)
  })
  await check('non-owner and anonymous cannot read private form rows', async () => {
    const hidden = await other.client.from('forms').select('*').eq('id', form.id)
    assert.equal(hidden.error, null); assert.deepEqual(hidden.data, [])
    const denied = await anonymous.from('forms').select('*').eq('id', form.id)
    assert.equal(denied.error?.code, '42501'); assert.equal(denied.data, null)
  })
  await check('non-owner cannot update or claim ownership', async () => {
    assert.deepEqual((await other.client.from('forms').update({ title: 'Forbidden' }).eq('id', form.id).select()).data, [])
    assert.ok((await other.client.from('forms').insert({ user_id: owner.id, slug: randomUUID() })).error)
    assert.equal((await owner.client.from('forms').select('title').eq('id', form.id).single()).data.title, 'Isolated integration')
  })
  const questionIds = [randomUUID(), randomUUID()]
  assert.equal((await owner.client.from('questions').insert(questionIds.map((id, position) => ({ id, form_id: form.id, type: 'short_text', title: `Question ${position}`, position })))).error, null)
  await check('atomic reorder applies complete order', async () => {
    assert.equal((await owner.client.rpc('formsetu_reorder_questions', { p_form_id: form.id, p_ids: [...questionIds].reverse() })).error, null)
    assert.deepEqual((await owner.client.from('questions').select('id').eq('form_id', form.id).order('position')).data.map(q => q.id), [...questionIds].reverse())
  })
  await check('invalid reorder rolls back all positions', async () => {
    assert.ok((await owner.client.rpc('formsetu_reorder_questions', { p_form_id: form.id, p_ids: [questionIds[0], questionIds[0]] })).error)
    assert.deepEqual((await owner.client.from('questions').select('id').eq('form_id', form.id).order('position')).data.map(q => q.id), [...questionIds].reverse())
    assert.ok((await other.client.rpc('formsetu_reorder_questions', { p_form_id: form.id, p_ids: questionIds })).error)
  })
  assert.equal((await owner.client.from('forms').update({ status: 'published' }).eq('id', form.id)).error, null)
  await check('published form raw metadata stays private under RLS', async () => {
    const hidden = await other.client.from('forms').select('*').eq('id', form.id)
    assert.equal(hidden.error, null); assert.deepEqual(hidden.data, [])
    const denied = await anonymous.from('forms').select('*').eq('id', form.id)
    assert.equal(denied.error?.code, '42501'); assert.equal(denied.data, null)
  })
  const p_row = { form_id: form.id, answers: { [questionIds[0]]: 'Synthetic' }, metadata: {}, respondent_email: null }
  await check('concurrent analytics increments preserve counts and unrelated settings', async () => {
    const payload = { p_form_id: form.id, p_question_id: questionIds[0], p_event: 'question_viewed' }
    const attempts = await Promise.all(Array.from({ length: 20 }, () => admin.rpc('formsetu_record_event', payload)))
    assert.ok(attempts.every(result => result.data === true && !result.error))
    const settings = (await admin.from('forms').select('settings').eq('id', form.id).single()).data.settings
    assert.equal(settings.analytics.questions[questionIds[0]].views, 20)
    assert.equal(settings.response_limit, 2)
    assert.equal((await admin.rpc('formsetu_record_event', { ...payload, p_question_id: randomUUID() })).data, false)
    assert.ok((await anonymous.rpc('formsetu_record_event', payload)).error)
    assert.ok((await admin.rpc('formsetu_record_event', { ...payload, p_event: '__proto__' })).error)
  })
  await check('public quota is serialized across concurrent transactions', async () => {
    const attempts = await Promise.all(Array.from({ length: 6 }, () => admin.rpc('formsetu_insert_response', { p_row, p_key: randomUUID() })))
    assert.equal(attempts.filter(result => !result.error).length, 2)
    assert.equal((await admin.from('responses').select('id', { count: 'exact' }).eq('form_id', form.id)).count, 2)
  })
  await check('anonymous and authenticated clients cannot invoke privileged insertion RPC', async () => {
    for (const client of [anonymous, owner.client, other.client]) assert.ok((await client.rpc('formsetu_insert_response', { p_row })).error)
  })
  await check('idempotent retry returns stored response even after quota is exhausted', async () => {
    await admin.from('responses').delete().eq('form_id', form.id)
    const p_key = randomUUID()
    const first = await admin.rpc('formsetu_insert_response', { p_row, p_key })
    assert.equal(first.error, null)
    await admin.rpc('formsetu_insert_response', { p_row, p_key: randomUUID() })
    const retry = await admin.rpc('formsetu_insert_response', { p_row, p_key })
    assert.equal(retry.error, null)
    assert.equal(retry.data.id, first.data.id)
    assert.equal(retry.data._replayed, true)
    assert.ok((await admin.rpc('formsetu_insert_response', { p_row: { ...p_row, answers: { changed: true } }, p_key })).error)
    assert.equal((await admin.from('responses').select('id', { count: 'exact' }).eq('form_id', form.id)).count, 2)
  })
  await check('response ownership is enforced across accounts', async () => {
    assert.equal((await owner.client.from('responses').select('id').eq('form_id', form.id)).data.length, 2)
    const hidden = await other.client.from('responses').select('*').eq('form_id', form.id)
    assert.equal(hidden.error, null); assert.deepEqual(hidden.data, [])
    const denied = await anonymous.from('responses').select('*').eq('form_id', form.id)
    assert.equal(denied.error?.code, '42501'); assert.equal(denied.data, null)
  })
  await check('expired forms reject new writes', async () => {
    assert.equal((await owner.client.from('forms').update({ settings: { expires_at: '2000-01-01T00:00:00Z' } }).eq('id', form.id)).error, null)
    assert.ok((await admin.rpc('formsetu_insert_response', { p_row })).error)
  })
  await check('form deletion cascades questions responses and retry keys', async () => {
    assert.equal((await owner.client.from('forms').delete().eq('id', form.id)).error, null)
    for (const table of ['questions', 'responses', 'formsetu_submission_keys']) assert.equal((await admin.from(table).select('*').eq('form_id', form.id)).data.length, 0)
  })
  await check('account deletion cascades owned data while preserving the other account', async () => {
    const disposable = await identity()
    const created = await disposable.client.from('forms').insert({ user_id: disposable.id, slug: randomUUID() }).select().single()
    assert.equal(created.error, null)
    assert.equal((await admin.auth.admin.deleteUser(disposable.id)).error, null)
    identities.splice(identities.indexOf(disposable.id), 1)
    assert.deepEqual((await admin.from('forms').select('id').eq('id', created.data.id)).data, [])
    assert.equal((await other.client.auth.getUser()).data.user.id, other.id)
  })
  await check('simultaneous booking attempts have one winner and retry remains idempotent', async () => {
    const created = await owner.client.from('forms').insert({ user_id: owner.id, slug: randomUUID(), status: 'published' }).select().single()
    assert.equal(created.error, null)
    const question = await owner.client.from('questions').insert({ form_id: created.data.id, type: 'slot_booking', title: 'Appointment' }).select().single()
    assert.equal(question.error, null)
    const p_row = { form_id: created.data.id, answers: { [question.data.id]: '2027-01-01 10:00' }, metadata: {} }
    const keys = Array.from({ length: 8 }, () => randomUUID())
    const attempts = await Promise.all(keys.map(p_key => admin.rpc('formsetu_insert_response', { p_row, p_key })))
    assert.equal(attempts.filter(result => !result.error).length, 1)
    assert.ok(attempts.filter(result => result.error).every(result => result.error.code === '23505'))
    const winner = attempts.findIndex(result => !result.error)
    assert.equal((await admin.rpc('formsetu_insert_response', { p_row, p_key: keys[winner] })).data._replayed, true)
    assert.equal((await owner.client.from('forms').delete().eq('id', created.data.id)).error, null)
  })
  await check('upload references and response rows commit together and reject foreign paths', async () => {
    const bucket = await admin.storage.getBucket('response-files')
    if (bucket.error) assert.equal((await admin.storage.createBucket('response-files', { public: false, fileSizeLimit: 5242880 })).error, null)
    const created = await owner.client.from('forms').insert({ user_id: owner.id, slug: randomUUID(), status: 'published' }).select().single()
    assert.equal(created.error, null)
    const question = await owner.client.from('questions').insert({ form_id: created.data.id, type: 'file_upload', title: 'File' }).select().single()
    assert.equal(question.error, null)
    const path = `${created.data.id}/${Date.now()}-synthetic.txt`
    try {
      assert.equal((await admin.storage.from('response-files').upload(path, Buffer.from('Synthetic local file'), { contentType: 'text/plain' })).error, null)
      for (const invalid of [`${created.data.id}/missing.txt`, `${randomUUID()}/foreign.txt`]) {
        assert.ok((await admin.rpc('formsetu_insert_response', { p_row: { form_id: created.data.id, answers: { [question.data.id]: invalid } } })).error)
        assert.deepEqual((await admin.from('responses').select('id').eq('form_id', created.data.id)).data, [])
      }
      const saved = await admin.rpc('formsetu_insert_response', { p_row: { form_id: created.data.id, answers: { [question.data.id]: path } } })
      assert.equal(saved.error, null)
      const linked = await admin.from('file_uploads').select('*').eq('response_id', saved.data.id).single()
      assert.equal(linked.error, null); assert.equal(linked.data.storage_path, path); assert.equal(linked.data.file_size, 20)
      assert.ok((await anonymous.storage.from('response-files').download(path)).error)
    } finally {
      await admin.storage.from('response-files').remove([path])
      await owner.client.from('forms').delete().eq('id', created.data.id)
    }
  })
  await check('private certificates reject public downloads and permit expiring signed access', async () => {
    const bucket = await admin.storage.getBucket('certificates')
    if (bucket.error) assert.equal((await admin.storage.createBucket('certificates', { public: false })).error, null)
    else assert.equal(bucket.data.public, false)
    const formId = randomUUID(), responseId = randomUUID()
    const path = `${formId}/${responseId}.pdf`
    try {
      assert.equal((await admin.storage.from('certificates').upload(path, Buffer.from('%PDF-1.4\nSynthetic local fixture'), { contentType: 'application/pdf' })).error, null)
      assert.ok((await anonymous.storage.from('certificates').download(path)).error)
      const publicUrl = admin.storage.from('certificates').getPublicUrl(path).data.publicUrl
      const denied = await fetch(publicUrl); assert.equal(denied.ok, false); await denied.body?.cancel()
      const signed = await certificateDownload(admin, formId, responseId, { certificate_path: path })
      assert.ok(signed)
      const downloaded = await fetch(signed)
      assert.equal(downloaded.status, 200); assert.ok((await downloaded.text()).startsWith('%PDF-1.4'))
    } finally { await admin.storage.from('certificates').remove([path]) }
  })
  await check('publish and restore snapshots are atomic and enforce ownership', async () => {
    const made = await owner.client.from('forms').insert({ user_id: owner.id, slug: randomUUID(), title: 'Before snapshot' }).select().single()
    assert.equal(made.error, null)
    const payload = { p_form_id: made.data.id, p_form: { title: 'Published snapshot', settings: { versions: [{ versionNumber: 1 }] } }, p_publish: true, p_questions: [{ id: randomUUID(), type: 'short_text', title: 'Saved' }] }
    assert.equal((await owner.client.rpc('formsetu_save_snapshot', payload)).error, null)
    const invalid = { ...payload, p_publish: false, p_form: { title: 'Must roll back' }, p_questions: [...payload.p_questions, { type: 'invalid' }] }
    assert.ok((await owner.client.rpc('formsetu_save_snapshot', invalid)).error)
    assert.equal((await owner.client.from('forms').select('title').eq('id', made.data.id).single()).data.title, 'Published snapshot')
    assert.equal((await owner.client.from('questions').select('id').eq('form_id', made.data.id)).data.length, 1)
    assert.ok((await other.client.rpc('formsetu_save_snapshot', payload)).error)
    const restored = await owner.client.rpc('formsetu_save_snapshot', { ...payload, p_publish: false, p_form: { title: 'Restored', settings: {} }, p_questions: [] })
    assert.equal(restored.error, null); assert.equal(restored.data.status, 'draft'); assert.equal(restored.data.settings.versions.length, 1)
    assert.deepEqual((await owner.client.from('questions').select('id').eq('form_id', made.data.id)).data, [])
    const concurrent = await Promise.all(Array.from({ length: 4 }, () => owner.client.rpc('formsetu_save_snapshot', payload)))
    assert.equal(concurrent.filter(result => !result.error).length, 1)
    const history = (await owner.client.from('forms').select('settings').eq('id', made.data.id).single()).data.settings.versions
    assert.equal(history.length, 2); assert.equal(history[1].versionNumber, 2)
    assert.equal('versions' in history[1].settings, false)
    await owner.client.from('forms').delete().eq('id', made.data.id)
  })
  await check('certificate metadata merges preserve concurrent approval decisions', async () => {
    const made = await owner.client.from('forms').insert({ user_id: owner.id, slug: randomUUID(), status: 'published' }).select().single()
    assert.equal(made.error, null)
    const initial = { approvals: { status: 'pending', currentStage: 1, history: [] } }
    const saved = await admin.rpc('formsetu_insert_response', { p_row: { form_id: made.data.id, answers: {}, metadata: initial } })
    assert.equal(saved.error, null)
    const path = `${made.data.id}/${saved.data.id}.pdf`
    try {
      assert.equal((await admin.storage.from('certificates').upload(path, Buffer.from('%PDF-1.4\nSynthetic'), { contentType: 'application/pdf' })).error, null)
      const [decision, linked] = await Promise.all([
        admin.from('responses').update({ metadata: { approvals: { ...initial.approvals, status: 'approved' } } }).eq('id', saved.data.id).eq('metadata', JSON.stringify(initial)).select('id').maybeSingle(),
        admin.rpc('formsetu_attach_certificate', { p_response_id: saved.data.id, p_path: path }),
      ])
      assert.equal(decision.error, null); assert.equal(linked.error, null); assert.equal(linked.data, true)
      const metadata = (await admin.from('responses').select('metadata').eq('id', saved.data.id).single()).data.metadata
      assert.equal(metadata.certificate_path, path)
      assert.equal(metadata.approvals.status, decision.data ? 'approved' : 'pending')
      assert.equal((await admin.rpc('formsetu_attach_certificate', { p_response_id: saved.data.id, p_path: 'foreign/private.pdf' })).data, false)
      assert.ok((await anonymous.rpc('formsetu_attach_certificate', { p_response_id: saved.data.id, p_path: path })).error)
    } finally {
      await admin.storage.from('certificates').remove([path])
      await owner.client.from('forms').delete().eq('id', made.data.id)
    }
  })
} catch (error) {
  results.push({ name: 'Integration setup', status: 'FAIL', reason: error.message.slice(0, 400) })
  process.exitCode = 1
} finally {
  for (const id of identities) {
    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) { results.push({ name: 'Disposable identity cleanup', status: 'FAIL' }); process.exitCode = 1 }
  }
  await writeFile('coverage/formsetu-audit/supabase-integration-results.json', JSON.stringify(results, null, 2))
}
