import { certificateDownload } from '../lib/certificate-access.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

function load(path, user) {
  let privilegedReads = 0
  const ownerClient = {
    auth: { getUser: async () => ({ data: { user } }) },
    from() {
      const chain = new Proxy({}, { get(_target, key) {
        if (key === 'then') return resolve => resolve({ data: { user_id: 'owner-a' } })
        return () => chain
      } })
      return chain
    },
  }
  const admin = { from() {
    privilegedReads++
    const chain = new Proxy({}, { get(_target, key) {
      if (key === 'then') return resolve => resolve({ data: { title: 'Fixture', settings: {}, questions: [] } })
      return () => chain
    } })
    return chain
  } }
  const exports = {}
  const imports = {
    '@/lib/certificate-access': { certificateDownload },
    'next/server': { NextResponse: { json: Response.json } },
    '@supabase/supabase-js': { createClient: () => admin },
    '@/lib/server-auth': { createAuthenticatedClient: async () => ownerClient },
    '@/lib/ai': { summarizeResponsesWithAI: async () => { throw Error('Unauthorized AI call') } },
  }
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, require: name => { assert.ok(name in imports); return imports[name] },
    process: { env: {} }, console,
  })
  return { invoke: () => exports.GET(new Request('http://localhost/test'), { params: Promise.resolve({ id: 'fixture' }) }), reads: () => privilegedReads }
}

for (const feature of ['analytics', 'ai-summary']) {
  test(`${feature} rejects anonymous and non-owner identities before privileged reads`, async () => {
    for (const user of [null, { id: 'owner-b' }]) {
      const route = load(`app/api/forms/[id]/${feature}/route.ts`, user)
      assert.equal((await route.invoke()).status, user ? 403 : 401)
      assert.equal(route.reads(), 0)
    }
  })
}

test('analytics owner reaches the projected response', async () => {
  const route = load('app/api/forms/[id]/analytics/route.ts', { id: 'owner-a' })
  const response = await route.invoke()
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { heatmap: [] })
})

test('portal explicit email cannot bypass session identity', async () => {
  for (const user of [null, { id: 'owner-a', email: 'owner-a@example.invalid' }]) {
    let reads = 0
    const client = { auth: { getUser: async () => ({ data: { user } }) } }
    const exports = {}
    const imports = {
      '@/lib/certificate-access': { certificateDownload },
    'next/server': { NextResponse: { json: Response.json } },
      '@supabase/ssr': { createServerClient: () => client },
      'next/headers': { cookies: async () => ({ getAll: () => [] }) },
      '@supabase/supabase-js': { createClient: () => ({ from() { reads++; throw Error('Forbidden query reached') } }) },
    }
    vm.runInNewContext(ts.transpileModule(readFileSync('app/api/portal/submissions/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
      exports, URL, require: name => { assert.ok(name in imports); return imports[name] }, process: { env: {} }, console,
    })
    const response = await exports.GET(new Request('http://localhost/api/portal/submissions?email=owner-b@example.invalid'))
    assert.equal(response.status, user ? 403 : 401)
    assert.equal(reads, 0)
  }
})
