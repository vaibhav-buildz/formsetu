import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

test('public booking availability excludes private and non-booking answers', async () => {
  const calls = []
  const client = { from(table) {
    const filters = {}
    const chain = new Proxy({}, { get(_target, method) {
      if (method === 'then') return resolve => {
        calls.push({ table, filters })
        resolve({ data: table === 'forms' ? { id: 'fixture' } : table === 'questions' ? [{ id: 'booking' }] : [{ answers: { booking: '2026-12-04 9:00 AM - 9:30 AM', private: '2026-12-04 Private medical answer' } }], error: null })
      }
      return (...args) => { if (method === 'eq') filters[args[0]] = args[1]; return chain }
    } })
    return chain
  } }
  const exports = {}
  const source = readFileSync('app/api/forms/[id]/slots/route.ts', 'utf8')
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, URL, process: { env: {} }, console,
    require: name => name === 'next/server' ? { NextResponse: { json: Response.json } } : { createServerClient: () => client },
  })
  const response = await exports.GET(new Request('http://localhost/slots?date=2026-12-04'), { params: Promise.resolve({ id: 'fixture-slug' }) })
  assert.deepEqual(await response.json(), { bookedSlots: ['9:00 AM - 9:30 AM'] })
  assert.equal(calls[0].filters.status, 'published')
  assert.equal(calls[1].filters.type, 'slot_booking')
  assert.equal(calls[0].filters.slug, 'fixture-slug')
})
