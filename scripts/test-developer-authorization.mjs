import { validateSubmissionAnswers } from '../lib/form-validation.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import { z } from 'zod'

function load(path, records) {
  const filters = []
  const client = { from(table) {
    let key
    const chain = new Proxy({}, { get(_target, method) {
      if (method === 'then') return resolve => resolve({ data: table === 'forms' ? (key === undefined ? records[0] : records.filter(row => row.settings.developer_api_key === key)) : [], error: null })
      return (...args) => {
        if (method === 'eq') { filters.push(args); if (args[0] === 'settings->>developer_api_key') key = args[1] }
        return chain
      }
    } })
    return chain
  } }
  const exports = {}
  const imports = {
    '@/lib/form-validation': { validateSubmissionAnswers },
    '@/lib/webhook': { dispatchWebhook: () => { throw Error('Unauthorized webhook') } },
    'next/server': { NextResponse: { json: Response.json } },
    '@supabase/supabase-js': { createClient: () => client },
    nanoid: { nanoid: () => 'fixture' }, zod: { z },
    '@/lib/ai': { evaluateSpamScoreWithAI: async () => ({ isFlagged: false }) },
  }
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: name => { assert.ok(name in imports); return imports[name] }, process: { env: {} }, console, Map, Date, fetch })
  return { exports, filters }
}

test('developer form listing scopes every result to the supplied key and projects fields', async () => {
  const records = [
    { id: 'a', title: 'A', settings: { developer_api_key: 'key-a', webhookSecret: 'private' } },
    { id: 'b', title: 'B', settings: { developer_api_key: 'key-b' } },
  ]
  const { exports, filters } = load('app/api/v1/forms/route.ts', records)
  const response = await exports.GET(new Request('http://localhost/api/v1/forms', { headers: { 'x-api-key': 'key-a' } }))
  const body = await response.json()
  assert.equal(body.total, 1)
  assert.equal(body.forms[0].id, 'a')
  assert.equal(JSON.stringify(body).includes('private'), false)
  assert.deepEqual(filters, [['settings->>developer_api_key', 'key-a']])
})

test('developer submission prefix and derived keys cannot authorize another form', async () => {
  for (const key of ['blz_dev_arbitrary', 'blz_fixture']) {
    const { exports } = load('app/api/v1/forms/[id]/submissions/route.ts', [{ id: 'fixture', settings: { developer_api_key: 'actual-key' } }])
    const response = await exports.GET(new Request('http://localhost/api/v1/forms/fixture/submissions', { headers: { 'x-api-key': key } }), { params: Promise.resolve({ id: 'fixture' }) })
    assert.equal(response.status, 403)
  }
})
