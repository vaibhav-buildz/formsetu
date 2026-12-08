import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

test('failed identity deletion leaves application rows untouched', async () => {
  let deletes = 0
  const exports = {}
  const owner = { auth: { getUser: async () => ({ data: { user: { id: 'owner', email: 'owner@example.invalid' } } }), signOut: async () => {} } }
  const admin = { from() { throw Error('Application data must not be deleted separately') }, auth: { admin: { deleteUser: async id => { assert.equal(id, 'owner'); deletes++; return { error: { message: 'Private backend details' } } } } } }
  vm.runInNewContext(ts.transpileModule(readFileSync('app/api/user/delete/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, process: { env: { SUPABASE_SERVICE_ROLE_KEY: 'test-only' } }, console: { error() {} },
    require: name => ({ '@supabase/ssr': { createServerClient: () => owner }, '@supabase/supabase-js': { createClient: () => admin }, 'next/headers': { cookies: async () => ({ getAll: () => [] }) }, 'next/server': { NextResponse: { json: Response.json } } })[name],
  })
  const result = await exports.POST(new Request('https://local/api', { method: 'POST', body: JSON.stringify({ confirmation: 'DELETE' }) }))
  assert.equal(result.status, 500)
  assert.equal(deletes, 1)
  assert.equal((await result.text()).includes('Private backend'), false)
})
