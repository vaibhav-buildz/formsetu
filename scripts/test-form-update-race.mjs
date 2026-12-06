import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

test('form updates compare settings and status before writing and return conflict on stale data', async () => {
  let state = { user_id: 'owner', settings: { theme: 'original' }, status: 'draft' }
  const client = { auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) }, from() {
    let mutation
    const filters = {}
    const chain = new Proxy({}, { get(_target, key) {
      if (key === 'then') return resolve => {
        if (!mutation) return resolve({ data: structuredClone(state), error: null })
        const matches = filters.user_id === 'owner' && filters.settings === JSON.stringify(state.settings) && filters.status === state.status
        if (matches) state = { ...state, ...mutation }
        resolve({ data: matches ? state : null, error: null })
      }
      return (...args) => { if (key === 'update') mutation = args[0]; if (key === 'eq') filters[args[0]] = args[1]; return chain }
    } })
    return chain
  } }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync('app/api/forms/[id]/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, process: { env: {} }, console, JSON,
    require: name => ({ '@supabase/ssr': { createServerClient: () => client }, '@supabase/supabase-js': { createClient: () => client }, 'next/headers': { cookies: async () => ({ getAll: () => [] }) }, 'next/server': { NextResponse: { json: Response.json } }, bcryptjs: {} })[name],
  })
  const responses = await Promise.all(['one', 'two'].map(theme => exports.PATCH(new Request('https://local/api', { method: 'PATCH', body: JSON.stringify({ settings: { theme } }) }), { params: Promise.resolve({ id: 'form' }) })))
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
  assert.ok(['one', 'two'].includes(state.settings.theme))
})
