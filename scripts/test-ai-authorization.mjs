import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

for (const route of ['audit', 'suggest-fields']) test(`${route} requires a session before calling the provider`, async () => {
  for (const user of [null, { id: 'owner' }]) {
    let calls = 0
    const exports = {}
    const provider = async () => { calls++; return [] }
    vm.runInNewContext(ts.transpileModule(readFileSync(`app/api/ai/${route}/route.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
      exports, TextEncoder, console,
      require: name => name === 'next/server' ? { NextResponse: { json: Response.json } } : name === '@/lib/server-auth' ? { createAuthenticatedClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }) } : { auditFormWithAI: provider, suggestNextFieldsWithAI: provider },
    })
    const response = await exports.POST(new Request('https://local/api', { method: 'POST', body: JSON.stringify({ questions: [], currentQuestionTitles: [] }) }))
    assert.equal(response.status, user ? 200 : 401)
    assert.equal(calls, user ? 1 : 0)
  }
})
