import assert from 'node:assert/strict'
import test from 'node:test'
import { certificateDownload } from '../lib/certificate-access.ts'

test('certificate links are short lived and scoped to the owned response path', async () => {
  const calls = []
  const client = { storage: { from(bucket) { assert.equal(bucket, 'certificates'); return { createSignedUrl: async (path, seconds) => { calls.push({ path, seconds }); return { data: { signedUrl: 'https://local/signed' }, error: null } } } } } }
  assert.equal(await certificateDownload(client, 'form', 'response', { certificate_path: 'other/private.pdf' }), null)
  assert.equal(calls.length, 0)
  assert.equal(await certificateDownload(client, 'form', 'response', { certificate_path: 'form/response.pdf' }), 'https://local/signed')
  assert.deepEqual(calls, [{ path: 'form/response.pdf', seconds: 3600 }])
  calls.length = 0
  await certificateDownload(client, 'form', 'response', { certificateUrl: 'https://untrusted.invalid/file' })
  assert.equal(calls[0].path, 'form/response.pdf')
})
